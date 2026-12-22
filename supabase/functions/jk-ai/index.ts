// জীবনখাতা: ছবি পড়ার AI ফাংশন (Supabase Edge Function, নাম হবে jk-ai)
// API key শুধু Supabase-এর Secrets-এ থাকে, ব্রাউজারে কখনো যায় না।
// Secrets: ANTHROPIC_API_KEY (লাগবেই), ALLOWED_EMAIL (লাগবেই, কমা দিয়ে একাধিক), AI_MODEL (না দিলে claude-opus-5-6)
import Anthropic from "npm:@anthropic-ai/sdk@1.23.0";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const reply = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS, "Content-Type": "application/json" } });
const fail = (status: number, code: string) => reply(status, { error: code });

const TYPES = ["image/jpeg", "image/png", "image/webp"] as const;
type ImageType = (typeof TYPES)[number];
const MAX_IMAGES = 12, MAX_BYTES = 12_000_000, MAX_TEXT = 40_000;

// কে ডাকছে: টোকেনটা Supabase Auth নিজেই যাচাই করে
async function callerEmail(req: Request): Promise<string | null> {
  const auth = req.headers.get("Authorization") ?? "";
  const apikey = req.headers.get("apikey") ?? Deno.env.get("SUPABASE_ANON_KEY") ?? "";
  if (!auth) return null;
  const r = await fetch(`${Deno.env.get("SUPABASE_URL")}/auth/v1/user`, { headers: { Authorization: auth, apikey } });
  if (!r.ok) { await r.body?.cancel(); return null; }
  const u = await r.json();
  return u?.email && u?.email_confirmed_at ? String(u.email).toLowerCase() : null;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return fail(405, "method");
  try {
    const email = await callerEmail(req);
    if (!email) return fail(401, "login");
    // অ্যাপে যে কেউ অ্যাকাউন্ট খুলতে পারে, তাই তালিকার বাইরের কেউ যেন আপনার টাকায় AI চালাতে না পারে
    const allowed = (Deno.env.get("ALLOWED_EMAIL") ?? "").toLowerCase().split(",").map((s) => s.trim()).filter(Boolean);
    if (!allowed.length) return fail(500, "no_allowed_email");
    if (!allowed.includes(email)) return fail(403, "not_allowed");
    const apiKey = (Deno.env.get("ANTHROPIC_API_KEY") ?? "").trim();
    if (!apiKey) return fail(500, "no_key");

    const raw = await req.text();
    if (raw.length > MAX_BYTES) return fail(413, "too_big");
    const body = JSON.parse(raw);
    const images: { type: ImageType; data: string }[] = Array.isArray(body.images) ? body.images : [];
    const system = String(body.system ?? ""), text = String(body.text ?? "");
    if (!system || !body.schema || (!images.length && !text)) return fail(400, "empty");
    if (images.length > MAX_IMAGES || system.length + text.length > MAX_TEXT) return fail(413, "too_big");
    if (images.some((i) => !TYPES.includes(i?.type) || typeof i?.data !== "string")) return fail(400, "bad_image");

    const model = (Deno.env.get("AI_MODEL") ?? "").trim() || "claude-opus-5-6";
    const client = new Anthropic({ apiKey, maxRetries: 1, timeout: 140_000 });
    const msg = await client.beta.messages.create({
      model,
      max_tokens: 16000,
      system,
      messages: [{
        role: "user",
        content: [
          ...images.map((i) => ({ type: "image" as const, source: { type: "base64" as const, media_type: i.type, data: i.data } })),
          { type: "text" as const, text: text || "ছবিগুলো পড়ে হিসাব সাজাও।" },
        ],
      }],
      output_config: { effort: "medium", format: { type: "json_schema", schema: body.schema } },
      // নিরাপত্তা-ছাঁকনি ভুল করে আটকালে Anthropic নিজেই অন্য মডেলে চেষ্টা করে (Haiku-তে এই সুবিধা নেই)
      ...(model.includes("haiku") ? {} : { betas: ["server-side-fallback-2026-07-01"], fallbacks: "default" as const }),
    });
    if (msg.stop_reason === "max_tokens") return fail(422, "too_long");
    if (msg.stop_reason !== "end_turn") { console.error("stop", msg.stop_reason); return fail(422, "unreadable"); }
    const out = msg.content.filter((b) => b.type === "text").at(-1);
    if (!out || out.type !== "text") return fail(422, "unreadable");
    return reply(200, { result: JSON.parse(out.text) });
  } catch (e) {
    console.error(e instanceof Error ? e.message : e);
    if (e instanceof Anthropic.AuthenticationError || e instanceof Anthropic.PermissionDeniedError) return fail(502, "bad_key");
    if (e instanceof Anthropic.RateLimitError) return fail(429, "busy");
    if (e instanceof Anthropic.NotFoundError) return fail(502, "bad_model");
    if (e instanceof Anthropic.APIConnectionError) return fail(504, "busy");
    if (e instanceof Anthropic.APIError) {
      if (e.type === "billing_error") return fail(402, "no_credit");
      return fail(502, (e.status ?? 0) >= 500 ? "busy" : "ai_error");
    }
    if (e instanceof SyntaxError) return fail(422, "unreadable");
    return fail(500, "server");
  }
});
