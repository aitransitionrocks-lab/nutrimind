import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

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

    const body = await req.json();

    // Webhook payload from meals INSERT
    const record = body.record ?? body;
    const userId = record.user_id;
    const mealId = record.id;

    if (!userId) {
      return new Response(JSON.stringify({ error: "user_id required" }), { status: 400 });
    }

    // Load user preference
    const { data: user } = await supabase
      .from("users")
      .select("tracking_trigger_preference")
      .eq("id", userId)
      .single();

    if (!user) {
      return new Response(JSON.stringify({ error: "User not found" }), { status: 404 });
    }

    const pref = user.tracking_trigger_preference as {
      type: string;
      minutes?: number;
    };

    if (pref.type === "event_based") {
      const delayMinutes = pref.minutes ?? 60;
      const scheduledFor = new Date(Date.now() + delayMinutes * 60 * 1000).toISOString();

      await supabase.from("notifications").insert({
        user_id: userId,
        type: "wellbeing_reminder",
        meal_id: mealId,
        scheduled_for: scheduledFor,
        delivered: false,
        read: false,
      });
    }

    return new Response(JSON.stringify({ success: true }), {
      headers: { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    console.error("schedule-wellbeing-reminder error:", message);
    return new Response(
      JSON.stringify({ error: message }),
      { status: 500, headers: { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" } }
    );
  }
});
