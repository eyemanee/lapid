// Lapid : services qui demandent une clé secrète (images, GIF, relais d'appels TURN).
// Les clés restent ici, côté serveur : ni le site, ni l'app, ni le dépôt ne les contiennent.
// Chaque appel exige un compte Lapid connecté (vérifié ci-dessous) et passe par une limite horaire.
//   GET  /lapid-tools/ice        -> { iceServers, relay }
//   GET  /lapid-tools/gif?q=...  -> { data: [...] }
//   POST /lapid-tools/image      -> { url }   (formulaire, champ « image »)
import { createClient } from "npm:@supabase/supabase-js@2";

const env = (k: string) => (Deno.env.get(k) ?? "").trim();
const sb = createClient(env("SUPABASE_URL"), env("SUPABASE_SERVICE_ROLE_KEY"), { auth: { persistSession: false, autoRefreshToken: false } });

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Max-Age": "86400",
};
const json = (o: unknown, status = 200) =>
  new Response(JSON.stringify(o), { status, headers: { ...CORS, "Content-Type": "application/json", "Cache-Control": "no-store" } });

// Appels autorisés par compte et par heure.
const MAX: Record<string, number> = { ice: 60, gif: 600, image: 80 };
const MAX_IMAGE = 32_000_000;

const kept = new Map<string, string>();
/** Secret Supabase en priorité, sinon clé gardée en base (table fermée au public). */
async function secret(name: string, key: string) {
  const e = env(name);
  if (e) return e;
  if (!kept.has(key)) {
    const { data } = await sb.rpc("lapid_secret", { p_key: key });
    if (!data) return "";
    kept.set(key, String(data));
  }
  return kept.get(key)!;
}

type Ice = { urls: string | string[]; username?: string; credential?: string };

async function ice() {
  const list: Ice[] = [
    { urls: ["stun:stun.l.google.com:19302", "stun:stun1.l.google.com:19302"] },
    { urls: "stun:stun.cloudflare.com:3478" },
  ];
  let relay = false;
  // Relais avec identifiant fixe (ExpressTURN, Metered, coturn...).
  const urls = env("TURN_URLS").split(/[\s,]+/).filter(Boolean).map((u) => (/^turns?:/.test(u) ? u : "turn:" + u));
  if (urls.length && env("TURN_USERNAME") && env("TURN_PASSWORD")) {
    const all = urls.flatMap((u) => (u.startsWith("turn:") && !u.includes("?") ? [u + "?transport=udp", u + "?transport=tcp"] : [u]));
    list.push({ urls: all, username: env("TURN_USERNAME"), credential: env("TURN_PASSWORD") });
    relay = true;
  }
  // Relais Cloudflare : identifiants temporaires, valables 12 heures.
  const id = env("CF_TURN_KEY_ID"), token = env("CF_TURN_TOKEN");
  if (id && token) {
    try {
      const r = await fetch(`https://rtc.live.cloudflare.com/v1/turn/keys/${encodeURIComponent(id)}/credentials/generate-ice-servers`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify({ ttl: 43200 }),
        signal: AbortSignal.timeout(4000),
      });
      const j = await r.json();
      const got = ([] as Ice[]).concat(j.iceServers ?? []).filter((s) => s.username && s.credential);
      if (!r.ok || !got.length) throw new Error("réponse " + r.status);
      // Le port 53 est bloqué par les navigateurs et ralentit la connexion.
      for (const s of got) list.push({ ...s, urls: ([] as string[]).concat(s.urls).filter((u) => !/:53(\?|$)/.test(u)) });
      relay = true;
    } catch (e) {
      console.warn("TURN Cloudflare :", e instanceof Error ? e.message : "erreur");
    }
  }
  return json({ iceServers: list, relay });
}

async function gif(url: URL) {
  const key = await secret("GIPHY_KEY", "giphy");
  if (!key) return json({ error: "GIF indisponibles" }, 503);
  const q = (url.searchParams.get("q") ?? "").trim().slice(0, 50);
  const p = new URLSearchParams({ api_key: key, limit: "24", rating: "pg-13" });
  if (q) { p.set("q", q); p.set("lang", url.searchParams.get("lang") === "en" ? "en" : "fr"); }
  const r = await fetch(`https://api.giphy.com/v1/gifs/${q ? "search" : "trending"}?${p}`, { signal: AbortSignal.timeout(8000) });
  if (!r.ok) return json({ error: "GIPHY indisponible" }, 502);
  const j = await r.json();
  // deno-lint-ignore no-explicit-any
  const data = (j.data ?? []).map((g: any) => ({ images: { fixed_width: { url: g.images?.fixed_width?.url }, original: { url: g.images?.original?.url } } }))
    .filter((g: { images: { fixed_width: { url?: string } } }) => g.images.fixed_width.url);
  return json({ data });
}

/** Reconnaît une image à ses premiers octets, sans croire le type annoncé. */
function isImage(b: Uint8Array) {
  const t = String.fromCharCode(...b.subarray(0, 12));
  return t.startsWith("\x89PNG") || t.startsWith("\xff\xd8\xff") || t.startsWith("GIF8") || t.startsWith("BM") ||
    (t.startsWith("RIFF") && t.slice(8) === "WEBP") || /^.{4}ftyp(heic|heix|mif1|avif)/s.test(t);
}

async function image(req: Request) {
  const key = await secret("IMGBB_API_KEY", "imgbb");
  if (!key) return json({ error: "Envoi d'images indisponible" }, 503);
  if (Number(req.headers.get("content-length") ?? 0) > MAX_IMAGE + 10_000) return json({ error: "Image trop lourde (32 Mo max)" }, 413);
  let f: FormDataEntryValue | null;
  try { f = (await req.formData()).get("image"); } catch { return json({ error: "Envoi invalide" }, 400); }
  if (!(f instanceof File)) return json({ error: "Aucune image reçue" }, 400);
  if (f.size > MAX_IMAGE) return json({ error: "Image trop lourde (32 Mo max)" }, 413);
  if (!isImage(new Uint8Array(await f.slice(0, 16).arrayBuffer()))) return json({ error: "Seules les images sont acceptées" }, 415);
  const out = new FormData();
  out.append("image", f, "image");
  const r = await fetch("https://api.imgbb.com/1/upload?key=" + encodeURIComponent(key), { method: "POST", body: out, signal: AbortSignal.timeout(60_000) });
  const j = await r.json().catch(() => null);
  if (!r.ok || !j?.data?.url) return json({ error: "L'hébergeur d'images a refusé l'envoi" }, 502);
  return json({ url: j.data.url });
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  const url = new URL(req.url);
  const kind = url.pathname.split("/").filter(Boolean).pop() ?? "";
  if (!Object.hasOwn(MAX, kind) || req.method !== (kind === "image" ? "POST" : "GET")) return json({ error: "Inconnu" }, 404);
  try {
    const jwt = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
    if (jwt.split(".").length !== 3) return json({ error: "Connexion requise" }, 401);
    const { data: { user }, error } = await sb.auth.getUser(jwt);
    if (error || !user) return json({ error: "Connexion requise" }, 401);
    const { data: ok, error: e2 } = await sb.rpc("lapid_api_hit", { p_user: user.id, p_kind: kind, p_max: MAX[kind] });
    if (e2) return json({ error: "Service indisponible" }, 503);
    if (!ok) return json({ error: "Trop de demandes, réessaie plus tard" }, 429);
    return kind === "ice" ? await ice() : kind === "gif" ? await gif(url) : await image(req);
  } catch (e) {
    // Le détail peut contenir une adresse avec une clé : il ne sort jamais d'ici.
    console.error(kind, e instanceof Error ? e.name : "erreur");
    return json({ error: "Service indisponible" }, 502);
  }
});
