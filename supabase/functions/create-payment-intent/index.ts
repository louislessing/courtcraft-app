import { serve } from "https://deno.land/std@0.192.0/http/server.ts";

serve(async () => {
  return new Response(JSON.stringify({ error: "Stripe payments have been removed." }), {
    status: 410,
    headers: { "Content-Type": "application/json" },
  });
});
