import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const SUPPLEMENT_RULES = [
  {
    name: "Whey Protein Isolat",
    asin: "B0XXXXXXXXX",
    reason: "protein_deficit_muscle_goal",
    check: (ctx: CoachingContext) =>
      ctx.goals.includes("muscle_building") &&
      ctx.avg_daily_protein < 1.5 * ctx.weight_kg,
  },
  {
    name: "Vitamin B12 Komplex",
    asin: "B0YYYYYYYYY",
    reason: "vegetarian_diet_fatigue",
    check: (ctx: CoachingContext) =>
      ["vegan", "vegetarian"].includes(ctx.diet_type ?? "") &&
      /müd|erschöpf|tired|fatigue/i.test(ctx.allNotes),
  },
  {
    name: "Magnesium Glycinat",
    asin: "B0ZZZZZZZZZ",
    reason: "caloric_restriction_fatigue",
    check: (ctx: CoachingContext) =>
      ctx.goals.some((g) => ["anti_fatigue", "wellbeing"].includes(g)) &&
      ctx.avg_daily_calories < ctx.tdee * 0.8,
  },
  {
    name: "Omega-3 (EPA/DHA)",
    asin: "B0AAAAAAAAA",
    reason: "focus_goal",
    check: (ctx: CoachingContext) =>
      ctx.goals.some((g) => ["focus", "concentration"].includes(g)),
  },
  {
    name: "Vitamin D3 + K2",
    asin: "B0BBBBBBBBB",
    reason: "low_energy_seasonal",
    check: (ctx: CoachingContext) =>
      /energielos|winter|stimmung|mood|seasonal/i.test(ctx.allNotes),
  },
];

interface CoachingContext {
  goals: string[];
  diet_type: string | null;
  weight_kg: number;
  tdee: number;
  avg_daily_calories: number;
  avg_daily_protein: number;
  allNotes: string;
  current_supplements: string[];
}

const COACHING_SYSTEM_PROMPT = `Du bist ein empathischer, professioneller Ernährungs-Coach namens NutriMind.

Deine Aufgabe:
1. Analysiere die bereitgestellten Ernährungs- und Wohlbefindensdaten der letzten 14 Tage.
2. Identifiziere Muster und Korrelationen zwischen Nährstoffzufuhr und Wohlbefinden-Scores.
3. Erstelle einen personalisierten, motivierenden Report mit konkreten Handlungsempfehlungen.
4. Integriere die vom System vorgeschlagenen Supplements natürlich und informativ in den Text.

STRENGE REGELN:
- Stelle KEINE medizinischen Diagnosen.
- Mache KEINE Heilversprechen.
- Gib KEINE Dosierungsanweisungen über Standardempfehlungen hinaus.
- Bewerte KEINE Wechselwirkungen mit Medikamenten.
- Verwende einen ermutigenden, unterstützenden Ton.
- Sprich den Nutzer per "du" an.

Der Report muss folgenden Disclaimer am Ende enthalten:
"Hinweis: Diese Empfehlungen basieren auf algorithmischer Analyse deiner Daten und ersetzen keine ärztliche Beratung. Nahrungsergänzungsmittel sind kein Ersatz für eine ausgewogene Ernährung. Bei gesundheitlichen Beschwerden konsultiere bitte einen Arzt oder qualifizierten Ernährungsberater."

Strukturiere den Report in:
1. Zusammenfassung (2-3 Sätze)
2. Erkannte Muster (Bullet Points)
3. Empfehlungen (konkrete, actionable Tipps)
4. Supplement-Empfehlung (falls vom System vorgeschlagen)
5. Disclaimer`;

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
    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    );

    // Get user_id from body (cron) or JWT (manual)
    let userId: string;
    const authHeader = req.headers.get("Authorization");
    const body = await req.json().catch(() => ({}));

    if (body.user_id) {
      userId = body.user_id;
    } else if (authHeader) {
      const userClient = createClient(
        Deno.env.get("SUPABASE_URL")!,
        Deno.env.get("SUPABASE_ANON_KEY")!,
        { global: { headers: { Authorization: authHeader } } }
      );
      const { data: { user } } = await userClient.auth.getUser();
      if (!user) return new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401 });
      userId = user.id;
    } else {
      return new Response(JSON.stringify({ error: "user_id or auth required" }), { status: 400 });
    }

    // Load user profile
    const { data: profile } = await supabase
      .from("users")
      .select("*")
      .eq("id", userId)
      .single();

    if (!profile) {
      return new Response(JSON.stringify({ error: "User not found" }), { status: 404 });
    }

    // Load meals from last 14 days
    const fourteenDaysAgo = new Date(Date.now() - 14 * 24 * 60 * 60 * 1000).toISOString();
    const { data: meals } = await supabase
      .from("meals")
      .select("*")
      .eq("user_id", userId)
      .gte("created_at", fourteenDaysAgo)
      .order("created_at", { ascending: true });

    // Load wellbeing from last 14 days
    const { data: wellbeing } = await supabase
      .from("well_being")
      .select("*")
      .eq("user_id", userId)
      .gte("created_at", fourteenDaysAgo);

    if (!meals || meals.length < 3) {
      return new Response(
        JSON.stringify({ error: "Nicht genügend Daten (min. 3 Mahlzeiten)" }),
        { status: 400 }
      );
    }

    // Aggregate daily data
    const dailyMap = new Map<string, { calories: number; protein: number; carbs: number; fat: number; scores: Array<{ score: number; note: string }> }>();

    for (const meal of meals) {
      const date = meal.created_at.split("T")[0];
      if (!dailyMap.has(date)) {
        dailyMap.set(date, { calories: 0, protein: 0, carbs: 0, fat: 0, scores: [] });
      }
      const day = dailyMap.get(date)!;
      const n = meal.nutrients_total as Record<string, { quantity: number }>;
      day.calories += n.ENERC_KCAL?.quantity ?? 0;
      day.protein += n.PROCNT?.quantity ?? 0;
      day.carbs += n.CHOCDF?.quantity ?? 0;
      day.fat += n.FAT?.quantity ?? 0;
    }

    for (const wb of (wellbeing ?? [])) {
      const date = wb.created_at.split("T")[0];
      if (dailyMap.has(date)) {
        dailyMap.get(date)!.scores.push({ score: wb.score, note: wb.qualitative_note ?? "" });
      }
    }

    const days = Array.from(dailyMap.entries()).map(([date, d]) => ({
      date,
      total_calories: Math.round(d.calories),
      protein_g: Math.round(d.protein),
      carbs_g: Math.round(d.carbs),
      fat_g: Math.round(d.fat),
      wellbeing_scores: d.scores,
    }));

    const numDays = Math.max(days.length, 1);
    const totalCalories = days.reduce((s, d) => s + d.total_calories, 0);
    const totalProtein = days.reduce((s, d) => s + d.protein_g, 0);
    const allNotes = (wellbeing ?? []).map((w) => w.qualitative_note ?? "").join(" ").toLowerCase();

    // Evaluate supplement rules
    const ctx: CoachingContext = {
      goals: profile.primary_goals ?? [],
      diet_type: profile.diet_type,
      weight_kg: profile.weight_kg,
      tdee: profile.tdee_kcal ?? 2000,
      avg_daily_calories: totalCalories / numDays,
      avg_daily_protein: totalProtein / numDays,
      allNotes,
      current_supplements: profile.current_supplements ?? [],
    };

    const currentLower = ctx.current_supplements.map((s: string) => s.toLowerCase());
    const recommendations = SUPPLEMENT_RULES
      .filter((rule) => rule.check(ctx))
      .filter((r) => !currentLower.some((cs) =>
        r.name.toLowerCase().includes(cs) || cs.includes(r.name.toLowerCase())
      ));

    // Build LLM context
    const llmContext = {
      user_profile: {
        age: profile.age,
        gender: profile.gender,
        goals: profile.primary_goals,
        diet_type: profile.diet_type,
        weight_kg: profile.weight_kg,
        tdee_kcal: profile.tdee_kcal,
      },
      period: `${days[0]?.date} to ${days[days.length - 1]?.date}`,
      daily_summaries: days,
      suggested_supplements: recommendations.map((r) => ({ name: r.name, reason: r.reason })),
      current_supplements: profile.current_supplements,
    };

    // Call OpenAI for coaching text
    const openaiKey = Deno.env.get("OPENAI_API_KEY");
    if (!openaiKey) throw new Error("OPENAI_API_KEY not configured");

    const llmResponse = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${openaiKey}`,
      },
      body: JSON.stringify({
        model: "gpt-4o-mini",
        messages: [
          { role: "system", content: COACHING_SYSTEM_PROMPT },
          { role: "user", content: JSON.stringify(llmContext) },
        ],
        max_tokens: 2000,
        temperature: 0.7,
      }),
    });

    if (!llmResponse.ok) throw new Error(`OpenAI error: ${llmResponse.status}`);
    const llmData = await llmResponse.json();
    const reportText = llmData.choices?.[0]?.message?.content ?? "";

    // Save recommendations
    const tag = Deno.env.get("AMAZON_ASSOCIATE_TAG") ?? "nutrimind-20";
    for (const supp of recommendations) {
      await supabase.from("recommendations").insert({
        user_id: userId,
        recommendation_text: reportText,
        supplement_asin: supp.asin,
        supplement_name: supp.name,
        trigger_condition: supp.reason,
      });
    }

    // If no supplements but still a report, save it without supplement info
    if (recommendations.length === 0) {
      await supabase.from("recommendations").insert({
        user_id: userId,
        recommendation_text: reportText,
        supplement_asin: null,
        supplement_name: null,
        trigger_condition: "general_coaching",
      });
    }

    return new Response(
      JSON.stringify({ success: true, supplements_recommended: recommendations.length }),
      { headers: { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" } }
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    console.error("generate-coaching-report error:", message);
    return new Response(
      JSON.stringify({ error: message }),
      { status: 500, headers: { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" } }
    );
  }
});
