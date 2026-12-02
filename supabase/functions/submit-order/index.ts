// Deploy with: supabase functions deploy submit-order --no-verify-jwt
// The browser may send a publishable apikey, but never a service role key.
// Origin is not authentication. Without TURNSTILE_SECRET_KEY the only limits
// are the origin allowlist, field validation and the shared database rate limit.

const MAX_BODY_BYTES = 16 * 1024;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const NAME = /^[a-zA-Zа-яА-ЯіїєґІЇЄҐ'’\s-]{2,}$/u;
const NAME_LETTER = /[a-zA-Zа-яА-ЯіїєґІЇЄҐ]/u;
const DELIVERIES = ["відділення", "поштомат", "адреса"];
const PAYMENTS = ["накладений платіж", "передоплата на рахунок", "картка"];

type RecordValue = Record<string, unknown>;
type Config = {
  supabaseUrl: string;
  serviceKey: string;
  publishableKey: string;
  captchaEnabled: boolean;
  turnstileSecret: string;
  turnstileHostname: string;
};

class RequestError extends Error {
  constructor(readonly status: number, message: string) {
    super(message);
  }
}

function readEnv(name: string): string | undefined {
  try {
    return Deno.env.get(name);
  } catch {
    return undefined;
  }
}

function env(name: string): string {
  const value = readEnv(name);
  if (!value || value !== value.trim()) throw new Error("Invalid configuration");
  return value;
}

function optionalEnv(name: string): string {
  const value = readEnv(name);
  if (value === undefined) return "";
  if (value !== value.trim()) throw new Error("Invalid configuration");
  return value;
}

function shopOrigin(): string {
  const value = env("SHOP_ORIGIN");
  const url = new URL(value);
  if (
    url.origin !== value ||
    !(url.protocol === "https:" || (url.protocol === "http:" && url.hostname === "localhost"))
  ) throw new Error("Invalid configuration");
  return value;
}

function firstKey(...names: string[]): string {
  for (const name of names) {
    const value = optionalEnv(name);
    if (value === "") continue;
    if (!value.startsWith("{")) return value;
    // SUPABASE_SECRET_KEYS and SUPABASE_PUBLISHABLE_KEYS hold a JSON object keyed by name.
    let parsed: unknown;
    try { parsed = JSON.parse(value); } catch { continue; }
    if (typeof parsed !== "object" || parsed === null) continue;
    for (const candidate of Object.values(parsed)) {
      if (typeof candidate === "string" && candidate !== "") return candidate;
    }
  }
  return "";
}

function loadConfig(): Config {
  const supabaseUrl = env("SUPABASE_URL");
  const url = new URL(supabaseUrl);
  if (
    url.username || url.password || url.pathname !== "/" || url.search || url.hash ||
    !(url.protocol === "https:" || (url.protocol === "http:" && url.hostname === "localhost"))
  ) throw new Error("Invalid configuration");

  // Supabase is moving from the legacy anon/service_role pair to publishable/secret keys,
  // and injects both generations; prefer the legacy names and fall back to the JSON pairs.
  const serviceKey = firstKey("SUPABASE_SERVICE_ROLE_KEY", "SUPABASE_SECRET_KEYS");
  const publishableKey = firstKey("SUPABASE_ANON_KEY", "SUPABASE_PUBLISHABLE_KEY", "SUPABASE_PUBLISHABLE_KEYS");
  if (!serviceKey) throw new Error("Invalid configuration");

  const turnstileHostname = optionalEnv("TURNSTILE_HOSTNAME");
  const turnstileSecret = optionalEnv("TURNSTILE_SECRET_KEY");
  const captchaEnabled = turnstileHostname !== "" || turnstileSecret !== "";
  if (captchaEnabled && (turnstileHostname === "" || turnstileSecret === "")) throw new Error("Invalid configuration");
  if (captchaEnabled) {
    const hostUrl = new URL(`https://${turnstileHostname}`);
    if (
      hostUrl.hostname !== turnstileHostname || hostUrl.host !== turnstileHostname ||
      hostUrl.pathname !== "/" || hostUrl.username || hostUrl.password || hostUrl.search || hostUrl.hash
    ) throw new Error("Invalid configuration");
  }

  return {
    supabaseUrl: url.origin,
    serviceKey,
    publishableKey,
    captchaEnabled,
    turnstileSecret,
    turnstileHostname,
  };
}

function response(status: number, error: string, origin?: string): Response {
  const headers = new Headers({
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    "Vary": "Origin, Access-Control-Request-Method, Access-Control-Request-Headers",
  });
  if (origin) headers.set("Access-Control-Allow-Origin", origin);
  if (status === 405) headers.set("Allow", "GET, POST, OPTIONS");
  return new Response(JSON.stringify({ error }), { status, headers });
}

// The publishable key is a public client value; the owner app reads it here so
// that no key has to be committed to the repository.
function publicConfig(config: Config, origin: string): Response {
  return new Response(JSON.stringify({ publishableKey: config.publishableKey, captchaEnabled: config.captchaEnabled }), {
    status: 200,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Access-Control-Allow-Origin": origin,
      "Cache-Control": "no-store",
      "Vary": "Origin",
    },
  });
}

function object(value: unknown): RecordValue {
  if (value === null || typeof value !== "object" || Array.isArray(value)) {
    throw new RequestError(400, "Invalid request");
  }
  return value as RecordValue;
}

// Optional form fields may be absent or empty, but not null or another type.
function text(value: unknown, max: number, optional = false, multiline = false): string {
  if (value === undefined && optional) return "";
  if (typeof value !== "string" || value.length > max) {
    throw new RequestError(400, "Invalid request");
  }
  const cleaned = value.trim();
  const controls = multiline ? /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f-\u009f]/u : /[\u0000-\u001f\u007f-\u009f]/u;
  if ((!optional && !cleaned) || controls.test(value)) {
    throw new RequestError(400, "Invalid request");
  }
  // PostgreSQL jsonb cannot store unpaired UTF-16 surrogates.
  for (const character of value) {
    const code = character.codePointAt(0)!;
    if (code >= 0xd800 && code <= 0xdfff) throw new RequestError(400, "Invalid request");
  }
  return cleaned;
}

function validName(value: string): boolean {
  return NAME.test(value) && NAME_LETTER.test(value);
}

// "0XXXXXXXXX" and "+380XXXXXXXXX" are the same subscriber number.
function nationalPhone(value: string): string {
  return value.replace(/\D/g, "").replace(/^380/, "").replace(/^0/, "");
}

function cleanOrder(value: unknown): RecordValue {
  const order = object(value);
  const customer = object(order.customer);
  const delivery = object(order.delivery);

  const firstName = text(customer.firstName, 80);
  const lastName = text(customer.lastName, 80);
  const middleName = text(customer.middleName, 80, true);
  const phone = text(customer.phone, 32);
  const phoneConfirm = text(customer.phoneConfirm, 32, true);
  const email = text(customer.email, 254, true);
  if (
    !validName(firstName) || !validName(lastName) || (middleName !== "" && !validName(middleName)) ||
    !/^(?:0\d{9}|\+?380\d{9})$/.test(phone.replace(/[\s()-]/g, "")) ||
    (email !== "" && !/^[^@\s]+@[^@\s]+\.[^@\s]{2,}$/u.test(email))
  ) throw new RequestError(400, "Invalid request");
  // The repeated number is never stored: it only proves the buyer typed it twice.
  if (phoneConfirm !== "" && nationalPhone(phoneConfirm) !== nationalPhone(phone)) {
    throw new RequestError(400, "Invalid request");
  }
  const phoneConfirmed = phoneConfirm !== "" && nationalPhone(phoneConfirm) === nationalPhone(phone);

  const type = text(delivery.type, 20);
  const city = text(delivery.city, 100);
  const dept = text(delivery.dept, 6, true);
  const street = text(delivery.street, 120, true);
  const house = text(delivery.house, 40, true);
  const flat = text(delivery.flat, 40, true);
  if (!DELIVERIES.includes(type) || city.length < 2) throw new RequestError(400, "Invalid request");
  if (type === "адреса") {
    if (street.length < 3 || house.length < 1) throw new RequestError(400, "Invalid request");
  } else if (!/^\d{1,6}$/.test(dept)) {
    throw new RequestError(400, "Invalid request");
  }

  const payment = text(order.payment, 40);
  const comment = text(order.comment, 1000, true, true);
  if (order.consent !== true || order.consentVersion !== "checkout-v1" || !PAYMENTS.includes(payment) || !Array.isArray(order.items) || order.items.length < 1 || order.items.length > 30) {
    throw new RequestError(400, "Invalid request");
  }
  const items = order.items.map((value: unknown) => {
    const item = object(value);
    const id = text(item.id, 100);
    const brand = text(item.brand, 100, true);
    const name = text(item.name, 200);
    const size = text(item.size, 100);
    const form = text(item.form, 100);
    if (typeof item.qty !== "number" || !Number.isInteger(item.qty) || item.qty < 1 || item.qty > 99) {
      throw new RequestError(400, "Invalid request");
    }
    return { id, brand, name, size, form, qty: item.qty };
  });

  return {
    customer: { firstName, lastName, middleName, phone, email },
    delivery: {
      type, city,
      dept: type === "адреса" ? "" : dept,
      street: type === "адреса" ? street : "",
      house: type === "адреса" ? house : "",
      flat: type === "адреса" ? flat : "",
    },
    payment, comment, consent: true, consentVersion: "checkout-v1", phoneConfirmed, items,
  };
}

async function readBody(request: Request): Promise<unknown> {
  const length = request.headers.get("content-length");
  if (length !== null) {
    if (!/^\d+$/.test(length)) throw new RequestError(400, "Invalid request");
    if (Number(length) > MAX_BODY_BYTES) throw new RequestError(413, "Request too large");
  }
  if (!request.body) throw new RequestError(400, "Invalid request");
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const deadline = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      reject(new RequestError(408, "Request timeout"));
      void reader.cancel().catch(() => {});
    }, 8000);
  });
  try {
    while (true) {
      const { done, value } = await Promise.race([reader.read(), deadline]);
      if (done) break;
      total += value.byteLength;
      if (total > MAX_BODY_BYTES) {
        void reader.cancel().catch(() => {});
        throw new RequestError(413, "Request too large");
      }
      chunks.push(value);
    }
  } finally {
    clearTimeout(timer);
    reader.releaseLock();
  }
  const bytes = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  try {
    return JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes));
  } catch {
    throw new RequestError(400, "Invalid request");
  }
}

async function verifyTurnstile(config: Config, token: string): Promise<void> {
  let result: RecordValue;
  try {
    const res = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ secret: config.turnstileSecret, response: token }),
      redirect: "error",
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) throw new Error("Verification unavailable");
    result = object(await res.json());
  } catch {
    throw new RequestError(502, "Service unavailable");
  }
  if (result.success !== true) {
    const codes = Array.isArray(result["error-codes"]) ? result["error-codes"] : [];
    if (codes.includes("missing-input-secret") || codes.includes("invalid-input-secret") || codes.includes("internal-error")) {
      throw new RequestError(503, "Service unavailable");
    }
    throw new RequestError(400, "Verification failed");
  }
  if (result.action !== "checkout" || result.hostname !== config.turnstileHostname) {
    throw new RequestError(400, "Verification failed");
  }
}

async function saveOrder(config: Config, requestId: string, payload: RecordValue): Promise<void> {
  let res: Response;
  try {
    res = await fetch(`${config.supabaseUrl}/rest/v1/rpc/submit_order`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "apikey": config.serviceKey,
        "Authorization": `Bearer ${config.serviceKey}`,
      },
      body: JSON.stringify({ p_request_id: requestId, p_payload: payload }),
      redirect: "error",
      signal: AbortSignal.timeout(8000),
    });
  } catch {
    throw new RequestError(502, "Service unavailable");
  }

  let result: unknown;
  try {
    result = await res.json();
  } catch {
    if (res.status === 429) throw new RequestError(429, "Too many requests");
    throw new RequestError(502, "Service unavailable");
  }
  if (!res.ok) {
    if (res.status === 429) throw new RequestError(429, "Too many requests");
    const code = result !== null && typeof result === "object" && !Array.isArray(result)
      ? (result as RecordValue).code : undefined;
    if (code === "P0429") throw new RequestError(429, "Too many requests");
    if (code === "P0409") throw new RequestError(409, "Request conflict");
    if (code === "P0503") throw new RequestError(503, "Service unavailable");
    throw new RequestError(502, "Service unavailable");
  }
  if (typeof result !== "string" || !UUID.test(result) || result.toLowerCase() !== requestId.toLowerCase()) {
    throw new RequestError(502, "Service unavailable");
  }
}

async function handle(request: Request): Promise<Response> {
  let origin: string;
  let config: Config;
  try {
    origin = shopOrigin();
  } catch {
    return response(503, "Service unavailable");
  }
  if (request.headers.get("Origin") !== origin) return response(403, "Forbidden");
  try {
    config = loadConfig();
  } catch {
    return response(503, "Service unavailable", origin);
  }

  if (request.method === "OPTIONS") {
    const requestedHeaders = (request.headers.get("Access-Control-Request-Headers") || "")
      .split(",").map((value) => value.trim().toLowerCase()).filter(Boolean);
    const requestedMethod = request.headers.get("Access-Control-Request-Method");
    if (requestedMethod !== "POST" && requestedMethod !== "GET") {
      return response(403, "Forbidden", origin);
    }
    if (requestedHeaders.some((h) => h !== "content-type" && h !== "apikey")) {
      return response(403, "Forbidden", origin);
    }
    return new Response(null, {
      status: 204,
      headers: {
        "Access-Control-Allow-Origin": origin,
        "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
        "Access-Control-Allow-Headers": "Content-Type, apikey",
        "Access-Control-Max-Age": "600",
        "Cache-Control": "no-store",
        "Vary": "Origin, Access-Control-Request-Method, Access-Control-Request-Headers",
      },
    });
  }
  if (request.method === "GET") return publicConfig(config, origin);
  if (request.method !== "POST") return response(405, "Method not allowed", origin);
  if (!/^application\/json(?:\s*;\s*charset\s*=\s*(?:utf-8|"utf-8"))?\s*$/i.test(request.headers.get("Content-Type") || "")) {
    return response(415, "Unsupported media type", origin);
  }

  try {
    const body = object(await readBody(request));
    const requestId = body.requestId;
    if (typeof requestId !== "string" || !UUID.test(requestId)) throw new RequestError(400, "Invalid request");
    const order = cleanOrder(body.order);
    if (config.captchaEnabled) {
      const token = text(body.captchaToken, 2048);
      if (token !== body.captchaToken || /\s/u.test(token)) throw new RequestError(400, "Invalid request");
      await verifyTurnstile(config, token);
    }
    await saveOrder(config, requestId, order);
    return new Response(JSON.stringify({ id: requestId }), {
      status: 200,
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Access-Control-Allow-Origin": origin,
        "Cache-Control": "no-store",
        "Vary": "Origin, Access-Control-Request-Method, Access-Control-Request-Headers",
      },
    });
  } catch (error) {
    if (error instanceof RequestError) return response(error.status, error.message, origin);
    return response(502, "Service unavailable", origin);
  }
}

Deno.serve(handle);
