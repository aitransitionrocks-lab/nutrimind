import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

// Called by pg_cron every minute to deliver pending notifications
Deno.serve(async () => {
  try {
    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    );

    const now = new Date().toISOString();

    // Find all pending notifications whose scheduled_for has passed
    const { data: pending, error } = await supabase
      .from("notifications")
      .select("id, user_id, meal_id")
      .eq("delivered", false)
      .lte("scheduled_for", now)
      .limit(100);

    if (error) throw error;

    if (!pending || pending.length === 0) {
      return new Response(JSON.stringify({ processed: 0 }), {
        headers: { "Content-Type": "application/json" },
      });
    }

    // Mark all as delivered (they become visible via Supabase Realtime)
    const ids = pending.map((n) => n.id);
    await supabase
      .from("notifications")
      .update({ delivered: true })
      .in("id", ids);

    return new Response(
      JSON.stringify({ processed: ids.length }),
      { headers: { "Content-Type": "application/json" } }
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    console.error("process-pending-notifications error:", message);
    return new Response(
      JSON.stringify({ error: message }),
      { status: 500, headers: { "Content-Type": "application/json" } }
    );
  }
});
