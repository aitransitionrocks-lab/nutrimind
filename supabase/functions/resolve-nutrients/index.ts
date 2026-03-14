import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { z } from "https://esm.sh/zod@3";

const InputSchema = z.object({
  ingredients: z.array(z.object({
    food_name: z.string().min(1),
    quantity_in_grams: z.number().int().min(1),
  })).min(1),
  image_url: z.string().optional(),
  raw_text_input: z.string().optional(),
});

const NUTRIENT_UNITS: Record<string, string> = {
  ENERC_KCAL: "kcal", PROCNT: "g", FAT: "g", FASAT: "g", CHOCDF: "g",
  FIBTG: "g", SUGAR: "g", NA: "mg", CA: "mg", FE: "mg", MG: "mg",
  K: "mg", VITC: "mg", VITB12: "µg", VITD: "IU", VITA_RAE: "µg", ZN: "mg",
};

const DIET_TO_EDAMAM: Record<string, string[]> = {
  vegan: ["vegan"], vegetarian: ["vegetarian"], pescatarian: ["pescatarian"],
  keto: ["keto-friendly"], paleo: ["paleo"],
};

const ALLERGY_TO_EDAMAM: Record<string, string[]> = {
  gluten: ["gluten-free"], lactose: ["dairy-free"],
  nuts: ["tree-nut-free", "peanut-free"], soy: ["soy-free"],
  shellfish: ["shellfish-free"], eggs: ["egg-free"],
};

function getHealthLabels(dietType: string | null, allergies: string[]): string[] {
  const labels: string[] = [];
  if (dietType && dietType in DIET_TO_EDAMAM) labels.push(...DIET_TO_EDAMAM[dietType]);
  for (const a of allergies) {
    if (a in ALLERGY_TO_EDAMAM) labels.push(...ALLERGY_TO_EDAMAM[a]);
  }
  return labels;
}

async function fetchEdamam(ingredient: string, healthLabels: string[]): Promise<Record<string, number> | null> {
  const appId = Deno.env.get("EDAMAM_APP_ID");
  const appKey = Deno.env.get("EDAMAM_APP_KEY");
  if (!appId || !appKey) throw new Error("Edamam credentials not configured");

  let url = `https://api.edamam.com/api/food-database/v2/parser?app_id=${appId}&app_key=${appKey}&ingr=${encodeURIComponent(ingredient)}&nutrition-type=cooking`;
  for (const label of healthLabels) {
    url += `&health=${label}`;
  }

  const response = await fetch(url);
  if (!response.ok) {
    if (response.status === 429) {
      await new Promise((r) => setTimeout(r, 1000));
      return fetchEdamam(ingredient, healthLabels);
    }
    return null;
  }

  const data = await response.json();
  const food = data.parsed?.[0]?.food ?? data.hints?.[0]?.food;
  return food?.nutrients ?? null;
}

function sleep(ms: number) {
  return new Promise((r) => setTimeout(r, ms));
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", {
      headers: {
        "Access-Control-Allow-Origin": "*",
        "Access-Control-Allow-Methods": "POST",
        "Access-Control-Allow-Headers": "authorization, content-type, x-client-info, apikey",
      },
    });
  }

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401 });
    }

    const supabaseAdmin = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    );

    const supabaseUser = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_ANON_KEY")!,
      { global: { headers: { Authorization: authHeader } } }
    );

    const { data: { user }, error: authError } = await supabaseUser.auth.getUser();
    if (authError || !user) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401 });
    }

    const body = await req.json();
    const input = InputSchema.parse(body);

    // Load user profile for diet filters
    const { data: profile } = await supabaseAdmin
      .from("users")
      .select("diet_type, allergies_exclusions")
      .eq("id", user.id)
      .single();

    const healthLabels = getHealthLabels(
      profile?.diet_type ?? null,
      profile?.allergies_exclusions ?? []
    );

    // Resolve each ingredient via Edamam
    const nutrientArrays: Array<Record<string, number>> = [];
    const unresolved: string[] = [];

    for (let i = 0; i < input.ingredients.length; i++) {
      const ing = input.ingredients[i];
      const queryString = `${ing.quantity_in_grams}g ${ing.food_name}`;

      const nutrients = await fetchEdamam(queryString, healthLabels);
      if (nutrients) {
        nutrientArrays.push(nutrients);
      } else {
        unresolved.push(ing.food_name);
      }

      // Throttle between calls
      if (i < input.ingredients.length - 1) {
        await sleep(100);
      }
    }

    // Aggregate nutrients
    const nutrientsTotal: Record<string, { quantity: number; unit: string }> = {};
    for (const nutrients of nutrientArrays) {
      for (const [key, value] of Object.entries(nutrients)) {
        if (!nutrientsTotal[key]) {
          nutrientsTotal[key] = { quantity: 0, unit: NUTRIENT_UNITS[key] ?? "g" };
        }
        nutrientsTotal[key].quantity += value;
      }
    }
    for (const key of Object.keys(nutrientsTotal)) {
      nutrientsTotal[key].quantity = Math.round(nutrientsTotal[key].quantity * 10) / 10;
    }

    // Convert ingredients to DB format
    const ingredientsAnalyzed = input.ingredients.map((i) => ({
      name: i.food_name,
      weight_g: i.quantity_in_grams,
    }));

    // Save meal to DB
    const { data: meal, error: insertError } = await supabaseAdmin
      .from("meals")
      .insert({
        user_id: user.id,
        image_url: input.image_url ?? null,
        raw_text_input: input.raw_text_input ?? null,
        ingredients_analyzed: ingredientsAnalyzed,
        nutrients_total: nutrientsTotal,
      })
      .select("id")
      .single();

    if (insertError) {
      throw new Error(`DB insert failed: ${insertError.message}`);
    }

    return new Response(
      JSON.stringify({
        meal_id: meal.id,
        nutrients_total: nutrientsTotal,
        unresolved,
      }),
      { headers: { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" } }
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    console.error("resolve-nutrients error:", message);
    return new Response(
      JSON.stringify({ error: "Nährwerte konnten nicht aufgelöst werden", details: message }),
      { status: 500, headers: { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" } }
    );
  }
});
