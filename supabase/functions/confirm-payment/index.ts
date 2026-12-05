// Stripe has been removed. This edge function is no longer active.

// @ts-ignore
const serve = (globalThis as any).Deno?.serve ?? ((handler: (req: Request) => Promise<Response>) => handler);

serve(async () => {
  return new Response(JSON.stringify({ error: "Stripe payments have been removed." }), {
    status: 410,
    headers: { "Content-Type": "application/json" },
  });
});
