interface Env {
  DB: D1Database;
  IP_HASH_SALT: string;
}
type ThanksInput = { text: string; nick?: string; link?: string };
const json = (data: unknown, status = 200) => new Response(JSON.stringify(data), { status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" } });
async function hash(value: string) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return [...new Uint8Array(digest)].map(b => b.toString(16).padStart(2, "0")).join("");
}
async function rateLimit(request: Request, env: Env, bucket: string, max: number, seconds: number) {
  if (!env.IP_HASH_SALT || env.IP_HASH_SALT.length < 24) throw new Error("IP_HASH_SALT must be configured with at least 24 characters");
  const ipHash = await hash(`${env.IP_HASH_SALT}:${request.headers.get("CF-Connecting-IP") || "unknown"}`);
  const key = `${bucket}:${ipHash}`;
  const now = Math.floor(Date.now() / 1000);
  await env.DB.prepare(`INSERT INTO rate_limits (bucket_key,count,expires_at) VALUES (?,1,?) ON CONFLICT(bucket_key) DO UPDATE SET count=CASE WHEN rate_limits.expires_at<=? THEN 1 ELSE rate_limits.count+1 END, expires_at=CASE WHEN rate_limits.expires_at<=? THEN excluded.expires_at ELSE rate_limits.expires_at END`).bind(key,now+seconds,now,now).run();
  const row = await env.DB.prepare("SELECT count FROM rate_limits WHERE bucket_key=?").bind(key).first<{count:number}>();
  return (row?.count ?? max+1) <= max;
}
function validate(input: unknown): ThanksInput {
  if (!input || typeof input !== "object" || typeof (input as any).text !== "string") throw new Error("Напиши благодарность.");
  const raw = input as Record<string, unknown>, text = (raw.text as string).trim();
  const nick = typeof raw.nick === "string" ? raw.nick.trim() : "", link = typeof raw.link === "string" ? raw.link.trim() : "";
  if (!text) throw new Error("Напиши благодарность.");
  if (text.length > 200) throw new Error("Максимум 200 символов.");
  if (nick.length > 30) throw new Error("Ник должен быть не длиннее 30 символов.");
  if (link.length > 300) throw new Error("Ссылка должна быть не длиннее 300 символов.");
  if (link) { try { const u = new URL(link); if (!["http:","https:"].includes(u.protocol)) throw new Error(); } catch { throw new Error("Проверь ссылку: нужен адрес http:// или https://."); } }
  const normalized = text.toLowerCase().replace(/ё/g,"е");
  if (["хуй","пизд","еба","бля","муд"].some(w => normalized.includes(w))) throw new Error("Пожалуйста, переформулируй благодарность.");
  return { text, nick: nick || undefined, link: link || undefined };
}
async function api(request: Request, env: Env): Promise<Response> {
  const url = new URL(request.url), now = Math.floor(Date.now()/1000);
  if (url.pathname === "/api/thanks/list" && request.method === "GET") {
    await env.DB.prepare("DELETE FROM thanks WHERE forever=0 AND expires_at<=?").bind(now).run();
    await env.DB.prepare("DELETE FROM rate_limits WHERE expires_at<=?").bind(now).run();
    const sort = url.searchParams.get("sort") === "hearts" ? "hearts" : "new";
    const order = sort === "hearts" ? "hearts DESC,created_at DESC" : "created_at DESC";
    const rows = await env.DB.prepare(`SELECT id,text,nick,link,forever,created_at,hearts FROM thanks ORDER BY ${order} LIMIT 30`).all();
    return json({items: rows.results ?? [], nextCursor:null});
  }
  if (url.pathname === "/api/thanks" && request.method === "POST") {
    if (request.headers.get("Origin") !== url.origin) return json({error:"Недопустимый источник запроса."},403);
    if (!(await rateLimit(request,env,"free",5,600))) return json({error:"Слишком много попыток. Подожди немного."},429);
    try {
      const data = validate(await request.json()), id = crypto.randomUUID();
      await env.DB.prepare("INSERT INTO thanks (id,text,nick,link,forever,created_at,expires_at,hearts) VALUES (?,?,?,?,0,?,?,0)").bind(id,data.text,data.nick ?? null,data.link ?? null,now,now+86400).run();
      return json({id},201);
    } catch (e) { return json({error:e instanceof Error ? e.message : "Не удалось опубликовать благодарность."},400); }
  }
  if (url.pathname === "/api/thanks/heart" && request.method === "POST") {
    if (request.headers.get("Origin") !== url.origin) return json({error:"Недопустимый источник запроса."},403);
    if (!(await rateLimit(request,env,"heart",20,60))) return json({error:"Слишком много попыток. Подожди немного."},429);
    try {
      const body = await request.json() as {id?:unknown};
      if (typeof body.id !== "string" || body.id.length > 64) return json({error:"Запись не найдена."},400);
      const row = await env.DB.prepare("UPDATE thanks SET hearts=hearts+1 WHERE id=? AND (forever=1 OR expires_at>?) RETURNING hearts").bind(body.id,now).first<{hearts:number}>();
      if (!row) return json({error:"Запись уже исчезла."},404);
      return json({hearts:row.hearts});
    } catch { return json({error:"Не удалось поставить сердечко."},400); }
  }
  return json({error:"API route not found"},404);
}
export default {
  async fetch(request:Request,env:Env):Promise<Response> {
    if (new URL(request.url).pathname.startsWith("/api/")) {
      try { return await api(request,env); }
      catch { return json({error:"Сервис временно недоступен. Попробуй позже."},500); }
    }
    return env.ASSETS.fetch(request);
  }
};