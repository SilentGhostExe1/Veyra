const FREEFLIX_BASE = "https://freeflix-api-alpha.vercel.app/api/v1";
const FREEFLIX_CHAT_URL = `${FREEFLIX_BASE}/ai/chat`;
const FREEFLIX_MODELS_URL = `${FREEFLIX_BASE}/ai/models`;

const PREFERRED_MODELS = [
  "gemini-3.8-flash","gemini-3.6-flash","gemini-3.5-flash","gemini-2.5-flash",
  "gemini-2.0-flash","gemini-gemma-4-31b","gemini-gemma-4-26b","mistral-small",
  "openrouter-gemma","openrouter-free","gemini-3.5-flash-lite","gemini-2.5-flash-lite","mistral-codestral"
];

let MODEL_CACHE = { list: [], ts: 0 };

export default {
  async fetch(request, env, ctx) {
    const cors = {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
      "Content-Type": "application/json"
    };
    if (request.method === "OPTIONS") return new Response(null, { headers: cors });
    const url = new URL(request.url);
    try {
      if (url.pathname === "/api/health") return json({ ok: true, app: "veyra", db: !!env.DB, freeflix: !!env.FREEFLIX_API_KEY, gemini: !!env.GEMINI_API_KEY, openrouter: !!env.OPENROUTER_API_KEY, groq: !!env.GROQ_API_KEY }, cors);
      if (url.pathname === "/api/models" && request.method === "GET") return await handleModels(env, cors);
      if (url.pathname === "/api/state" && request.method === "GET") return await handleState(url, env, cors);
      if (url.pathname === "/api/sync" && request.method === "GET") return await handleSync(url, env, cors);
      if (url.pathname === "/api/stats" && request.method === "GET") return await handleStats(url, env, cors);
      if (url.pathname === "/api/profile" && request.method === "GET") return await handleGetProfile(url, env, cors);
      if (url.pathname === "/api/profile" && request.method === "POST") return await handleProfile(request, env, cors);
      if (url.pathname === "/api/mark-read" && request.method === "POST") return await handleMarkRead(request, env, cors);
      if (url.pathname === "/api/chat" && request.method === "POST") return await handleChat(request, env, cors, ctx);
      if (url.pathname === "/api/like" && request.method === "POST") return await handleLike(request, env, cors);
      if (url.pathname === "/api/follow" && request.method === "POST") return await handleFollow(request, env, cors);
      if (url.pathname === "/api/rate" && request.method === "POST") return await handleRate(request, env, cors);
      if (url.pathname === "/api/view" && request.method === "POST") return await handleView(request, env, cors);
      if (url.pathname === "/api/chat-count" && request.method === "POST") return await handleChatCount(request, env, cors);
      if (url.pathname === "/api/push-subscribe" && request.method === "POST") return await handlePushSubscribe(request, env, cors);
      if (url.pathname === "/api/support" && request.method === "POST") return await handleSupport(request, env, cors);
      if (url.pathname === "/api/auth" && request.method === "POST") return await handleAuth(request, env, cors);
      if (url.pathname === "/api/support-list" && request.method === "GET") return await handleSupportList(url, env, cors);
      return json({ error: "Not found" }, cors, 404);
    } catch (err) {
      return json({ error: err.message || "Server error" }, cors, 500);
    }
  },
  async scheduled(event, env, ctx) {
    ctx.waitUntil(runMorningEveningCron(env));
    ctx.waitUntil(runProactiveCron(env));
  }
};

function json(data, headers, status = 200) { return new Response(JSON.stringify(data), { status, headers }); }

// ===== SUPPORT + AUTH =====
async function handleAuth(request, env, cors) {
  const { deviceId, name, email } = await request.json().catch(() => ({}));
  if (!email || !email.includes("@")) return json({ error: "Email valide requis" }, cors, 400);
  const id = deviceId || `auth_${Date.now()}`;
  const now = Date.now();
  try {
    await env.DB.prepare("CREATE TABLE IF NOT EXISTS users_auth (device_id TEXT PRIMARY KEY, name TEXT, email TEXT, created_at INTEGER, updated_at INTEGER)").run();
    await env.DB.prepare(`INSERT INTO users_auth (device_id, name, email, created_at, updated_at) VALUES (?, ?, ?, ?, ?)
      ON CONFLICT(device_id) DO UPDATE SET name = excluded.name, email = excluded.email, updated_at = excluded.updated_at`)
      .bind(id, name || "", email.toLowerCase().trim(), now, now).run();
  } catch (e) { return json({ error: e.message }, cors, 500); }
  return json({ ok: true, deviceId: id, name: name || "", email: email.toLowerCase().trim() }, cors);
}

async function handleSupport(request, env, cors) {
  const { name, email, subject, message, deviceId } = await request.json().catch(() => ({}));
  if (!email || !email.includes("@")) return json({ error: "Email valide requis" }, cors, 400);
  if (!message || message.trim().length < 2) return json({ error: "Message requis" }, cors, 400);
  try {
    await env.DB.prepare("CREATE TABLE IF NOT EXISTS support_messages (id INTEGER PRIMARY KEY AUTOINCREMENT, device_id TEXT, name TEXT, email TEXT, subject TEXT, message TEXT, status TEXT DEFAULT 'new', created_at INTEGER)").run();
    await env.DB.prepare("INSERT INTO support_messages (device_id, name, email, subject, message, status, created_at) VALUES (?, ?, ?, ?, ?, 'new', ?)")
      .bind(deviceId || "", name || "", email.toLowerCase().trim(), subject || "General Support", message.trim(), Date.now()).run();
  } catch (e) { return json({ error: e.message }, cors, 500); }
  try {
    if (env.RESEND_API_KEY) {
      await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: { "Authorization": `Bearer ${env.RESEND_API_KEY}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          from: "Veyra Support <onboarding@resend.dev>",
          to: ["veyraappstudio@gmail.com"], reply_to: email,
          subject: `[Veyra Support] ${subject || "General"} - de ${name || email}`,
          text: `De: ${name || ""} (${email})\nSujet: ${subject || ""}\nDevice: ${deviceId || ""}\n\n${message}`
        })
      });
    }
  } catch {}
  return json({ ok: true }, cors);
}

async function handleSupportList(url, env, cors) {
  // CORRIGE : la cle vient de Cloudflare (variable ADMIN_KEY), plus en dur dans le code
  if (!env.ADMIN_KEY || url.searchParams.get("admin") !== env.ADMIN_KEY) return json({ error: "Non autorisé" }, cors, 403);
  try {
    await env.DB.prepare("CREATE TABLE IF NOT EXISTS support_messages (id INTEGER PRIMARY KEY AUTOINCREMENT, device_id TEXT, name TEXT, email TEXT, subject TEXT, message TEXT, status TEXT DEFAULT 'new', created_at INTEGER)").run();
    const rows = await env.DB.prepare("SELECT * FROM support_messages ORDER BY created_at DESC LIMIT 100").all();
    return json({ ok: true, messages: rows.results || [] }, cors);
  } catch (e) { return json({ error: e.message }, cors, 500); }
}

async function handleModels(env, cors) {
  try {
    const res = await fetch(FREEFLIX_MODELS_URL, { headers: { "Authorization": `Bearer ${env.FREEFLIX_API_KEY}` } });
    const data = await res.json().catch(() => ({}));
    const raw = Array.isArray(data) ? data : (data.models || data.data || []);
    const ids = raw.map(i => typeof i === "string" ? i : (i.id || i.model || i.name || "")).filter(Boolean);
    return json({ count: ids.length, models: ids, ai_limit: data.ai_limit || null, ai_used: data.ai_used || null, ai_remaining: data.ai_remaining || null }, cors);
  } catch (e) { return json({ error: e.message }, cors, 500); }
}

// ===== PUSH - VAPID =====
function b64urlEncode(bytes) {
  let s = "";
  const chunk = 8192;
  for (let i = 0; i < bytes.length; i += chunk) s += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
function b64urlDecode(str) {
  const b64 = str.replace(/-/g, "+").replace(/_/g, "/") + "=".repeat((4 - str.length % 4) % 4);
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}
async function handlePushSubscribe(request, env, cors) {
  const { deviceId, subscription } = await request.json().catch(() => ({}));
  if (!deviceId || !subscription?.endpoint) return json({ error: "subscription requise" }, cors, 400);
  await env.DB.prepare("CREATE TABLE IF NOT EXISTS push_subscriptions (device_id TEXT PRIMARY KEY, endpoint TEXT NOT NULL, p256dh TEXT, auth TEXT, updated_at INTEGER)").run().catch(() => {});
  const keys = subscription.keys || {};
  await env.DB.prepare(`INSERT INTO push_subscriptions (device_id, endpoint, p256dh, auth, updated_at) VALUES (?, ?, ?, ?, ?)
    ON CONFLICT(device_id) DO UPDATE SET endpoint = excluded.endpoint, p256dh = excluded.p256dh, auth = excluded.auth, updated_at = excluded.updated_at`)
    .bind(deviceId, subscription.endpoint, keys.p256dh || "", keys.auth || "", Date.now()).run();
  return json({ ok: true }, cors);
}
async function sendWebPush(env, deviceId, title) {
  try {
    if (!env.VAPID_PRIVATE_KEY || !env.VAPID_PUBLIC_KEY) return;
    const sub = await env.DB.prepare("SELECT endpoint FROM push_subscriptions WHERE device_id = ?").bind(deviceId).first();
    if (!sub?.endpoint) return;
    const origin = new URL(sub.endpoint).origin;
    const pubBytes = b64urlDecode(env.VAPID_PUBLIC_KEY);
    const jwk = { kty: "EC", crv: "P-256", x: b64urlEncode(pubBytes.slice(1, 33)), y: b64urlEncode(pubBytes.slice(33, 65)), d: env.VAPID_PRIVATE_KEY, ext: true };
    const key = await crypto.subtle.importKey("jwk", jwk, { name: "ECDSA", namedCurve: "P-256" }, false, ["sign"]);
    const header = b64urlEncode(new TextEncoder().encode(JSON.stringify({ typ: "JWT", alg: "ES256" })));
    const payload = b64urlEncode(new TextEncoder().encode(JSON.stringify({ aud: origin, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: "mailto:veyraappstudio@gmail.com" })));
    const sigRaw = new Uint8Array(await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, key, new TextEncoder().encode(`${header}.${payload}`)));
    // CORRIGE : un JWT ES256 attend la signature BRUTE (r||s), pas le format DER
    const jwt = `${header}.${payload}.${b64urlEncode(sigRaw)}`;
    await fetch(sub.endpoint, { method: "POST", headers: { "TTL": "86400", "Authorization": `vapid t=${jwt}, k=${env.VAPID_PUBLIC_KEY}` } }).catch(() => {});
  } catch {}
}

// ===== CRON BONJOUR / BONSOIR - selon le fuseau de CHAQUE utilisateur =====
function localHour(tz) {
  try { return parseInt(new Date().toLocaleString("en-US", { hour: "numeric", hour12: false, timeZone: tz }), 10) % 24; }
  catch { return new Date().getUTCHours(); }
}
async function runMorningEveningCron(env) {
  try {
    const now = Date.now();
    const convs = await env.DB.prepare(`
      SELECT c.*, u.profile_json FROM conversations c
      LEFT JOIN users u ON u.device_id = c.device_id
      WHERE c.last_proactive < ? AND c.last_active < ?
    `).bind(now - 6 * 3600000, now - 3 * 3600000).all();
    for (const conv of (convs.results || [])) {
      try {
        let tz = "UTC";
        try { tz = JSON.parse(conv.profile_json || "{}").timezone || "UTC"; } catch {}
        const h = localHour(tz);
        if (h !== 8 && h !== 21) continue; // 8h et 21h CHEZ L'UTILISATEUR
        const isMorning = h === 8;
        const u = await env.DB.prepare("SELECT COUNT(*) as c, MAX(created_at) as lastUser FROM messages WHERE conversation_id = ? AND role = 'user'").bind(conv.id).first();
        if (!u?.c) continue;
        // CORRIGE : on bloque seulement si deja relance depuis le dernier message utilisateur
        if ((conv.last_proactive || 0) > (u.lastUser || 0)) continue;
        const rawId = String(conv.character_id || "");
        const charName = /^[a-z]+$/i.test(rawId) ? rawId.charAt(0).toUpperCase() + rawId.slice(1) : "Veyra";
        const text = isMorning
          ? `Bonjour ☀️ J'ai pensé à toi ce matin, tu as bien dormi ?`
          : `Bonsoir 🌙 Tu me manques un peu ce soir, ta journée s'est bien passée ?`;
        await env.DB.prepare("INSERT INTO messages (conversation_id, role, content, created_at) VALUES (?, 'assistant', ?, ?)").bind(conv.id, text, now).run();
        await env.DB.prepare("UPDATE conversations SET unread = unread + 1, last_proactive = ?, updated_at = ? WHERE id = ?").bind(now, now, conv.id).run();
        await sendWebPush(env, conv.device_id, `Nouveau message de ${charName}`);
      } catch {}
    }
  } catch {}
}

async function getOrderedModels(env) {
  const now = Date.now();
  if (MODEL_CACHE.list.length && now - MODEL_CACHE.ts < 600000) return MODEL_CACHE.list;
  try {
    const res = await fetch(FREEFLIX_MODELS_URL, { headers: { "Authorization": `Bearer ${env.FREEFLIX_API_KEY}` } });
    if (res.ok) {
      const data = await res.json();
      const raw = Array.isArray(data) ? data : (data.models || data.data || []);
      const avail = raw.map(i => typeof i === "string" ? i : (i.id || i.model || i.name || "")).filter(Boolean);
      const ordered = [];
      for (const p of PREFERRED_MODELS) if (avail.includes(p) && !ordered.includes(p)) ordered.push(p);
      for (const m of avail) if (!ordered.includes(m)) ordered.push(m);
      if (ordered.length) { MODEL_CACHE = { list: ordered, ts: now }; return ordered; }
    }
  } catch {}
  return PREFERRED_MODELS;
}

async function callFreeFlix(env, modelId, prompt, messages = null) {
  const payload = { model: modelId, prompt: prompt || "" };
  if (messages) payload.messages = messages;
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), 12000);
  let res;
  try {
    res = await fetch(FREEFLIX_CHAT_URL, { method: "POST", signal: ctrl.signal,
      headers: { "Authorization": `Bearer ${env.FREEFLIX_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify(payload) });
  } finally { clearTimeout(t); }
  if (!res.ok) throw new Error(`HTTP ${res.status} (${modelId}) ${(await res.text().catch(() => "")).slice(0, 160)}`);
  const data = await res.json();
  const reply = data.reply || data.response || data.text || data.message || data.choices?.[0]?.message?.content;
  if (!reply) throw new Error(`Vide (${modelId})`);
  return String(reply).trim();
}

async function callGeminiDirect(env, { systemPrompt, userMessage, media, character, callMode }) {
  if (!env.GEMINI_API_KEY) throw new Error("No GEMINI_API_KEY");
  const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${env.GEMINI_API_KEY}`;
  const parts = [];
  if (media && media.data) {
    const match = String(media.data).match(/^data:([^;]+);base64,(.+)$/);
    if (match) {
      parts.push({ inline_data: { mime_type: match[1], data: match[2] } });
      if (media.type === "image") parts.push({ text: `L'utilisateur t'envoie cette photo. ${media.caption || userMessage ? `Il dit: "${media.caption || userMessage}"` : ""} Decris ce que tu vois et reagis comme ${character?.name || "Luna"}, naturelle, drole, vivante.` });
      if (media.type === "audio") parts.push({ text: `L'utilisateur t'envoie un message vocal / parle en appel. ${media.caption || userMessage ? `Il dit (si transcription): "${media.caption || userMessage}"` : ""} Ecoute et reponds comme ${character?.name || "Luna"}, comme au telephone, phrases courtes.` });
      if (media.type === "video") parts.push({ text: `L'utilisateur t'envoie une video (image de la video). ${media.caption || userMessage ? `Il dit: "${media.caption || userMessage}"` : ""} Decris ce que tu vois et reagis.` });
    }
  }
  if (userMessage) parts.push({ text: userMessage });
  if (!parts.length) parts.push({ text: "Hey" });
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), 20000);
  let res;
  try {
    res = await fetch(url, { method: "POST", signal: ctrl.signal, headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ system_instruction: { parts: [{ text: systemPrompt }] }, contents: [{ parts }],
        generationConfig: { temperature: 0.85, maxOutputTokens: callMode ? 120 : 450 } }) });
  } finally { clearTimeout(t); }
  if (!res.ok) throw new Error(`Gemini ${res.status} ${(await res.text().catch(() => "")).slice(0, 200)}`);
  const data = await res.json();
  const text = data?.candidates?.[0]?.content?.parts?.map(p => p.text || "").join("") || "";
  if (!text) throw new Error("Gemini vide");
  return text.trim();
}

const OPENROUTER_MODELS = ["openai/gpt-4o-mini","google/gemini-flash-1.5","anthropic/claude-3-haiku","meta-llama/llama-3.1-8b-instruct"];

async function callOpenRouterDirect(env, { systemPrompt, userMessage, history, callMode }) {
  if (!env.OPENROUTER_API_KEY) throw new Error("No OPENROUTER_API_KEY");
  let lastErr = null;
  for (const model of OPENROUTER_MODELS) {
    try {
      const messages = [{ role: "system", content: systemPrompt }];
      (history || []).slice(-10).forEach(m => messages.push({ role: m.role === "assistant" ? "assistant" : "user", content: String(m.content || "").slice(0, 1000) }));
      if (userMessage) messages.push({ role: "user", content: userMessage });
      const ctrl = new AbortController();
      const t = setTimeout(() => ctrl.abort(), 15000);
      let res;
      try {
        res = await fetch("https://openrouter.ai/api/v1/chat/completions", { method: "POST", signal: ctrl.signal,
          headers: { "Content-Type": "application/json", "Authorization": `Bearer ${env.OPENROUTER_API_KEY}`, "HTTP-Referer": "https://veyra.app", "X-Title": "Veyra" },
          body: JSON.stringify({ model, messages, temperature: 0.85, max_tokens: callMode ? 120 : 450 }) });
      } finally { clearTimeout(t); }
      if (!res.ok) throw new Error(`OpenRouter ${model} ${res.status}`);
      const data = await res.json();
      const text = data?.choices?.[0]?.message?.content || "";
      if (!text) throw new Error(`OpenRouter ${model} vide`);
      return String(text).trim();
    } catch (e) { lastErr = e; continue; }
  }
  throw lastErr || new Error("OpenRouter tous modeles en echec");
}

async function callGroqVision(env, { systemPrompt, userMessage, media, character }) {
  if (!env.GROQ_API_KEY) throw new Error("No GROQ_API_KEY");
  const imageUrl = media?.data || media?.thumbnail || "";
  if (!imageUrl) throw new Error("Groq Vision: pas d'image");
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), 20000);
  let res;
  try {
    res = await fetch("https://api.groq.com/openai/v1/chat/completions", { method: "POST", signal: ctrl.signal,
      headers: { "Content-Type": "application/json", "Authorization": `Bearer ${env.GROQ_API_KEY}` },
      body: JSON.stringify({ model: "meta-llama/llama-4-scout-17b-16e-instruct",
        messages: [ { role: "system", content: systemPrompt },
          { role: "user", content: [ { type: "text", text: userMessage || `Décris ce que tu vois et réagis comme ${character?.name || "Luna"}, naturelle.` },
            { type: "image_url", image_url: { url: imageUrl } } ] } ],
        temperature: 0.85, max_tokens: 450 }) });
  } finally { clearTimeout(t); }
  if (!res.ok) throw new Error(`Groq Vision ${res.status} ${(await res.text().catch(() => "")).slice(0, 200)}`);
  const data = await res.json();
  const text = data?.choices?.[0]?.message?.content || "";
  if (!text) throw new Error("Groq Vision vide");
  return String(text).trim();
}

async function callGroqTranscribe(env, media) {
  if (!env.GROQ_API_KEY) throw new Error("No GROQ_API_KEY");
  const match = String(media?.data || "").match(/^data:([^;]+);base64,(.+)$/);
  if (!match) throw new Error("Groq Audio: pas de base64");
  const mime = match[1], bin = atob(match[2]);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  const ext = mime.includes("wav") ? "wav" : mime.includes("mp4") ? "mp4" : mime.includes("webm") ? "webm" : "mp3";
  const form = new FormData();
  form.append("file", new Blob([bytes], { type: mime }), `voice.${ext}`);
  form.append("model", "whisper-large-v3");
  form.append("response_format", "text");
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), 25000);
  let res;
  try {
    res = await fetch("https://api.groq.com/openai/v1/audio/transcriptions", { method: "POST", signal: ctrl.signal,
      headers: { "Authorization": `Bearer ${env.GROQ_API_KEY}` }, body: form });
  } finally { clearTimeout(t); }
  if (!res.ok) throw new Error(`Groq Whisper ${res.status}`);
  const text = (await res.text()).trim();
  if (!text) throw new Error("Groq Whisper vide");
  return text;
}

async function callGroqChat(env, { systemPrompt, userMessage, history, callMode }) {
  if (!env.GROQ_API_KEY) throw new Error("No GROQ_API_KEY");
  const messages = [{ role: "system", content: systemPrompt }];
  (history || []).slice(-10).forEach(m => messages.push({ role: m.role === "assistant" ? "assistant" : "user", content: String(m.content || "").slice(0, 1000) }));
  if (userMessage) messages.push({ role: "user", content: userMessage });
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), 15000);
  let res;
  try {
    res = await fetch("https://api.groq.com/openai/v1/chat/completions", { method: "POST", signal: ctrl.signal,
      headers: { "Content-Type": "application/json", "Authorization": `Bearer ${env.GROQ_API_KEY}` },
      body: JSON.stringify({ model: "llama-3.3-70b-versatile", messages, temperature: 0.85, max_tokens: callMode ? 120 : 450 }) });
  } finally { clearTimeout(t); }
  if (!res.ok) throw new Error(`Groq Chat ${res.status}`);
  const data = await res.json();
  const text = data?.choices?.[0]?.message?.content || "";
  if (!text) throw new Error("Groq Chat vide");
  return String(text).trim();
}

async function handleLike(request, env, cors) {
  const { deviceId, characterId } = await request.json();
  if (!deviceId || !characterId) return json({ error: "Paramètres manquants" }, cors, 400);
  const existing = await env.DB.prepare("SELECT 1 FROM character_likes WHERE device_id = ? AND character_id = ?").bind(deviceId, characterId).first();
  if (existing) {
    await env.DB.prepare("DELETE FROM character_likes WHERE device_id = ? AND character_id = ?").bind(deviceId, characterId).run();
    await env.DB.prepare("INSERT INTO character_stats (character_id, likes) VALUES (?, 0) ON CONFLICT(character_id) DO UPDATE SET likes = MAX(0, likes - 1)").bind(characterId).run();
  } else {
    await env.DB.prepare("INSERT OR IGNORE INTO character_likes (device_id, character_id, created_at) VALUES (?, ?, ?)").bind(deviceId, characterId, Date.now()).run();
    await env.DB.prepare("INSERT INTO character_stats (character_id, likes) VALUES (?, 1) ON CONFLICT(character_id) DO UPDATE SET likes = likes + 1").bind(characterId).run();
  }
  const row = await env.DB.prepare("SELECT likes FROM character_stats WHERE character_id = ?").bind(characterId).first();
  return json({ ok: true, liked: !existing, likes: row?.likes || 0 }, cors);
}

async function handleFollow(request, env, cors) {
  const { deviceId, targetId } = await request.json();
  if (!deviceId || !targetId) return json({ error: "Paramètres manquants" }, cors, 400);
  const existing = await env.DB.prepare("SELECT 1 FROM follows WHERE device_id = ? AND target_id = ?").bind(deviceId, targetId).first();
  if (existing) {
    await env.DB.prepare("DELETE FROM follows WHERE device_id = ? AND target_id = ?").bind(deviceId, targetId).run();
    if (targetId === "veyra_studio") await env.DB.prepare("UPDATE studio_stats SET followers = MAX(0, followers - 1) WHERE id = 'studio'").run();
  } else {
    await env.DB.prepare("INSERT OR IGNORE INTO follows (device_id, target_id, created_at) VALUES (?, ?, ?)").bind(deviceId, targetId, Date.now()).run();
    if (targetId === "veyra_studio") await env.DB.prepare("UPDATE studio_stats SET followers = followers + 1 WHERE id = 'studio'").run();
  }
  let followers = 0;
  if (targetId === "veyra_studio") {
    const s = await env.DB.prepare("SELECT followers FROM studio_stats WHERE id = 'studio'").first();
    followers = s?.followers || 0;
  } else {
    const c = await env.DB.prepare("SELECT COUNT(*) as c FROM follows WHERE target_id = ?").bind(targetId).first();
    followers = c?.c || 0;
  }
  return json({ ok: true, following: !existing, followers }, cors);
}

async function handleRate(request, env, cors) {
  const { deviceId, characterId, rating } = await request.json();
  const r = parseInt(rating, 10);
  if (!deviceId || !characterId || !r || r < 1 || r > 5) return json({ error: "Note 1-5 requise" }, cors, 400);
  const existing = await env.DB.prepare("SELECT rating FROM character_ratings WHERE device_id = ? AND character_id = ?").bind(deviceId, characterId).first();
  if (existing) {
    const diff = r - existing.rating;
    await env.DB.prepare("UPDATE character_ratings SET rating = ?, created_at = ? WHERE device_id = ? AND character_id = ?").bind(r, Date.now(), deviceId, characterId).run();
    await env.DB.prepare("INSERT INTO character_stats (character_id, rating_sum, rating_count) VALUES (?, ?, 1) ON CONFLICT(character_id) DO UPDATE SET rating_sum = rating_sum + ?").bind(characterId, diff, diff).run();
  } else {
    await env.DB.prepare("INSERT INTO character_ratings (device_id, character_id, rating, created_at) VALUES (?, ?, ?, ?)").bind(deviceId, characterId, r, Date.now()).run();
    await env.DB.prepare("INSERT INTO character_stats (character_id, rating_sum, rating_count) VALUES (?, ?, 1) ON CONFLICT(character_id) DO UPDATE SET rating_sum = rating_sum + ?, rating_count = rating_count + 1").bind(characterId, r, r).run();
  }
  const row = await env.DB.prepare("SELECT rating_sum, rating_count FROM character_stats WHERE character_id = ?").bind(characterId).first();
  const avg = row?.rating_count > 0 ? Math.round((row.rating_sum / row.rating_count) * 10) / 10 : 0;
  return json({ ok: true, rating: avg, rating_count: row?.rating_count || 0 }, cors);
}

async function handleView(request, env, cors) {
  const { deviceId, characterId } = await request.json();
  if (!deviceId || !characterId) return json({ error: "Paramètres manquants" }, cors, 400);
  const existing = await env.DB.prepare("SELECT 1 FROM character_views WHERE device_id = ? AND character_id = ?").bind(deviceId, characterId).first();
  if (!existing) {
    await env.DB.prepare("INSERT OR IGNORE INTO character_views (device_id, character_id, created_at) VALUES (?, ?, ?)").bind(deviceId, characterId, Date.now()).run();
    await env.DB.prepare("INSERT INTO character_stats (character_id, views) VALUES (?, 1) ON CONFLICT(character_id) DO UPDATE SET views = views + 1").bind(characterId).run();
  }
  const row = await env.DB.prepare("SELECT views FROM character_stats WHERE character_id = ?").bind(characterId).first();
  return json({ ok: true, views: row?.views || 0 }, cors);
}

async function handleChatCount(request, env, cors) {
  const { characterId } = await request.json();
  if (!characterId) return json({ error: "characterId requis" }, cors, 400);
  await env.DB.prepare("INSERT INTO character_stats (character_id, chats) VALUES (?, 1) ON CONFLICT(character_id) DO UPDATE SET chats = chats + 1").bind(characterId).run();
  const row = await env.DB.prepare("SELECT chats FROM character_stats WHERE character_id = ?").bind(characterId).first();
  return json({ ok: true, chats: row?.chats || 1 }, cors);
}

async function handleStats(url, env, cors) {
  const deviceId = url.searchParams.get("deviceId");
  const ids = ["luna","kai","mia","zeno","aria","leo","marc","nova","rex","jade","lina","vik","elena"];
  const characters = {};
  try {
    const all = await env.DB.prepare("SELECT character_id FROM conversations UNION SELECT character_id FROM character_stats").all();
    for (const r of (all.results || [])) if (!ids.includes(r.character_id)) ids.push(r.character_id);
  } catch {}
  for (const id of ids) characters[id] = { likes: 0, chats: 0, rating: 0, rating_count: 0, followers: 0, views: 0 };
  try {
    const stats = await env.DB.prepare("SELECT character_id, likes, rating_sum, rating_count, views, chats FROM character_stats").all();
    for (const s of (stats.results || [])) {
      if (characters[s.character_id]) {
        characters[s.character_id].likes = s.likes || 0;
        characters[s.character_id].views = s.views || 0;
        characters[s.character_id].chats = s.chats || 0;
        characters[s.character_id].rating_count = s.rating_count || 0;
        if (s.rating_count > 0) characters[s.character_id].rating = Math.round((s.rating_sum / s.rating_count) * 10) / 10;
      }
    }
  } catch {}
  try {
    const rows = await env.DB.prepare("SELECT character_id, COUNT(*) AS c, SUM(CASE WHEN messages.created_at > ? THEN 1 ELSE 0 END) AS w FROM conversations JOIN messages ON messages.conversation_id = conversations.id WHERE messages.role = 'user' GROUP BY character_id").bind(Date.now() - 7 * 86400000).all();
    for (const r of (rows.results || [])) {
      if (characters[r.character_id]) {
        if (!characters[r.character_id].chats) characters[r.character_id].chats = r.c || 0;
        characters[r.character_id].weekChats = r.w || 0;
      }
    }
  } catch {}
  try {
    const f = await env.DB.prepare("SELECT target_id, COUNT(*) as c FROM follows GROUP BY target_id").all();
    for (const row of (f.results || [])) if (characters[row.target_id]) characters[row.target_id].followers = row.c || 0;
  } catch {}
  let studio = { followers: 0, following: 0 };
  try {
    const s = await env.DB.prepare("SELECT followers, following FROM studio_stats WHERE id = 'studio'").first();
    if (s) studio = { followers: s.followers || 0, following: s.following || 0 };
  } catch {}
  let profile = { followers: 0, following: 0 };
  if (deviceId) {
    try {
      const u = await env.DB.prepare("SELECT profile_json FROM users WHERE device_id = ?").bind(deviceId).first();
      if (u?.profile_json) { const p = JSON.parse(u.profile_json); profile = { followers: p.followers || 0, following: p.following || 0 }; }
      const f = await env.DB.prepare("SELECT COUNT(*) as c FROM follows WHERE device_id = ?").bind(deviceId).first();
      profile.following = f?.c || 0;
      const fl = await env.DB.prepare("SELECT COUNT(*) as c FROM follows WHERE target_id = ?").bind(deviceId).first();
      if (fl?.c) profile.followers = fl.c;
    } catch {}
  }
  return json({ studio, characters, profile }, cors);
}

async function handleGetProfile(url, env, cors) {
  const deviceId = url.searchParams.get("deviceId");
  if (!deviceId) return json({ error: "deviceId requis" }, cors, 400);
  const user = await env.DB.prepare("SELECT profile_json, settings_json FROM users WHERE device_id = ?").bind(deviceId).first();
  if (!user) return json({ profile: null }, cors);
  try { return json({ profile: JSON.parse(user.profile_json || "{}") }, cors); } catch { return json({ profile: null }, cors); }
}

async function handleProfile(request, env, cors) {
  const { deviceId, profile, settings } = await request.json();
  if (!deviceId) return json({ error: "deviceId requis" }, cors, 400);
  const now = Date.now();
  await env.DB.prepare(`INSERT INTO users (device_id, profile_json, settings_json, created_at, updated_at) VALUES (?, ?, ?, ?, ?)
    ON CONFLICT(device_id) DO UPDATE SET profile_json = excluded.profile_json, settings_json = excluded.settings_json, updated_at = excluded.updated_at`)
    .bind(deviceId, JSON.stringify(profile || {}), JSON.stringify(settings || {}), now, now).run();
  return json({ ok: true }, cors);
}

async function handleState(url, env, cors) {
  const deviceId = url.searchParams.get("deviceId");
  if (!deviceId) return json({ error: "deviceId requis" }, cors, 400);
  const user = await env.DB.prepare("SELECT profile_json, settings_json FROM users WHERE device_id = ?").bind(deviceId).first();
  const convs = await env.DB.prepare("SELECT * FROM conversations WHERE device_id = ?").bind(deviceId).all();
  return json({ profile: user ? JSON.parse(user.profile_json) : {}, settings: user ? JSON.parse(user.settings_json) : {}, conversations: convs.results || [] }, cors);
}

async function handleSync(url, env, cors) {
  const deviceId = url.searchParams.get("deviceId"), characterId = url.searchParams.get("characterId");
  if (!deviceId || !characterId) return json({ error: "Paramètres manquants" }, cors, 400);
  const conv = await env.DB.prepare("SELECT * FROM conversations WHERE device_id = ? AND character_id = ?").bind(deviceId, characterId).first();
  if (!conv) return json({ conversation: null, messages: [], memories: [] }, cors);
  const msgs = await env.DB.prepare("SELECT role, content, created_at FROM messages WHERE conversation_id = ? ORDER BY created_at ASC LIMIT 80").bind(conv.id).all();
  return json({ conversation: conv, messages: msgs.results || [], memories: [] }, cors);
}

async function handleMarkRead(request, env, cors) {
  const { deviceId, characterId } = await request.json();
  if (!deviceId || !characterId) return json({ error: "Paramètres manquants" }, cors, 400);
  await env.DB.prepare("UPDATE conversations SET unread = 0, updated_at = ? WHERE device_id = ? AND character_id = ?").bind(Date.now(), deviceId, characterId).run();
  return json({ ok: true }, cors);
}

const SOS = /suicid|me tuer|envie de mourir|veux mourir|mettre fin [àa] (ma vie|mes jours)|me faire du mal|kill myself|want to die|end my life|hurt myself|quiero morir|matarme|vle mouri|touye t[eè]t/i;
const SOS_MSG = {
  fr: "Ce que tu dis est important et tu n'as pas à rester seul(e) avec ça. Si tu es en danger, appelle les urgences ou va à l'hôpital le plus proche, et parle maintenant à une personne de confiance. Ligne d'écoute : 3114 (France), 988 (USA, Canada), findahelpline.com (autres pays).",
  en: "What you are saying matters and you don't have to face it alone. If you are in danger, call emergency services and talk to someone you trust now. Helplines: 988 (US, Canada), findahelpline.com (other countries).",
  es: "Lo que dices es importante y no tienes que pasar por esto a solas. Si estás en peligro, llama a emergencias y habla ahora con alguien de confianza. Líneas de ayuda: findahelpline.com."
};

async function overLimit(env, request) {
  await env.DB.prepare("CREATE TABLE IF NOT EXISTS limits (k TEXT PRIMARY KEY, n INTEGER NOT NULL)").run();
  const t = new Date().toISOString(), ip = request.headers.get("CF-Connecting-IP") || "?";
  for (const [k, max] of [[`m:${ip}:${t.slice(0, 16)}`, 10], [`d:${ip}:${t.slice(0, 10)}`, 200], [`all:${t.slice(0, 10)}`, 3000]]) {
    const r = await env.DB.prepare("INSERT INTO limits (k, n) VALUES (?, 1) ON CONFLICT(k) DO UPDATE SET n = n + 1 RETURNING n").bind(k).first();
    if (r.n > max) return true;
  }
  return false;
}

async function handleChat(request, env, cors, ctx) {
  const body = await request.json();
  const { deviceId, characterId, character, userMessage = "", media = null, profile = {}, settings = {}, relationship = {}, emotional = {}, proactive = false, proactiveContext = null, callMode = false, humanRules = "", emotionalState = "" } = body;
  if (!deviceId || !characterId || !character) return json({ error: "Paramètres manquants" }, cors, 400);
  if (SOS.test(userMessage)) return json({ replies: [SOS_MSG[settings.lang] || SOS_MSG.fr] }, cors);
  if (Number(profile.age) > 0 && Number(profile.age) < 18) return json({ replies: ["Veyra est réservée aux 18 ans et plus."] }, cors);
  if (await overLimit(env, request)) return json({ error: "limit" }, cors, 429);
  const now = Date.now();
  let conv = await env.DB.prepare("SELECT * FROM conversations WHERE device_id = ? AND character_id = ?").bind(deviceId, characterId).first();
  if (!conv) {
    const convId = `${deviceId}_${characterId}`;
    await env.DB.prepare(`INSERT INTO conversations (id, device_id, character_id, phase, closeness, mood, tension, last_active, last_proactive, unread, updated_at)
      VALUES (?, ?, ?, 'meeting', 5, 55, 0, ?, 0, 0, ?)`).bind(convId, deviceId, characterId, now, now).run();
    conv = await env.DB.prepare("SELECT * FROM conversations WHERE id = ?").bind(convId).first();
  }

  // ===== CORRIGE : la relance n'est plus bloquee parce que le perso a parle en dernier =====
  if (proactive) {
    const u = await env.DB.prepare("SELECT COUNT(*) as c, MAX(created_at) as lastUser FROM messages WHERE conversation_id = ? AND role = 'user'").bind(conv.id).first();
    if (!u?.c) return json({ replies: [], state: { phase: conv.phase, closeness: conv.closeness, mood: conv.mood, tension: conv.tension } }, cors);
    if ((conv.last_proactive || 0) > (u.lastUser || 0)) {
      return json({ replies: [], state: { phase: conv.phase, closeness: conv.closeness, mood: conv.mood, tension: conv.tension } }, cors);
    }
    const reason = proactiveContext?.reason || "";
    const cooldown = reason === "promise_broken" ? 2 * 60 * 1000 : 10 * 60 * 1000;
    if (now - (conv.last_proactive || 0) < cooldown) {
      return json({ replies: [], state: { phase: conv.phase, closeness: conv.closeness, mood: conv.mood, tension: conv.tension } }, cors);
    }
  }

  const hoursAway = (now - conv.last_active) / 3600000;
  const emo = emotional && Object.keys(emotional).length ? emotional : relationship;
  const moodFromFront = emo.mood || null;
  const conflictFromFront = emo.conflict || null;
  const conflictIntensity = Number(emo.conflictIntensity || 0);
  const promise = emo.promise || null;
  const jealousyTrigger = emo.jealousyTrigger || null;
  const stageFromFront = emo.stage || null;
  let tension = typeof relationship.tension === "number" ? relationship.tension : (conv.tension || 0);
  if (conflictFromFront === "promise_broken") tension = Math.min(100, tension + 25 + conflictIntensity * 20);
  else if (conflictFromFront === "jealousy") tension = Math.min(100, tension + 15 + conflictIntensity * 15);
  else if (conflictFromFront === "ignored") tension = Math.min(100, tension + 10);
  else if (conflictFromFront === "argument") tension = Math.min(100, tension + 20 + conflictIntensity * 20);
  if (!proactive && (userMessage || media)) {
    const stored = media ? JSON.stringify({ type: media.type, data: null, caption: userMessage || "Média" }) : userMessage;
    await env.DB.prepare("INSERT INTO messages (conversation_id, role, content, created_at) VALUES (?, 'user', ?, ?)").bind(conv.id, stored, now).run();
  }
  const histRows = await env.DB.prepare("SELECT role, content FROM messages WHERE conversation_id = ? ORDER BY created_at DESC LIMIT 20").bind(conv.id).all();
  const history = (histRows.results || []).reverse().map(m => ({ role: m.role === "assistant" ? "assistant" : "user", content: m.content }));
  const firstRow = await env.DB.prepare("SELECT MIN(created_at) as first FROM messages WHERE conversation_id = ?").bind(conv.id).first();
  const firstMet = firstRow?.first || conv.updated_at || now;
  let weather = profile?.city ? await fetchWeather(profile.city) : "";
  const systemPrompt = buildSystemPrompt({ character, profile, settings, conv: { ...conv, tension }, proactive, proactiveContext, hoursAway, firstMet, weather, callMode,
    humanRules: humanRules || emo.humanRules || "", emotionalState: emotionalState || emo.emotionalState || "",
    emotional: { mood: moodFromFront, conflict: conflictFromFront, conflictIntensity, promise, jealousyTrigger, stage: stageFromFront, behavior: emo.behavior || null } });
  const reply = await generateWithFallback(env, systemPrompt, history, media, character, callMode, proactive);
  const parts = [reply.replaceAll("|||", " ").replace(/\s+/g, " ").trim()].filter(Boolean);
  for (const p of parts) {
    await env.DB.prepare("INSERT INTO messages (conversation_id, role, content, created_at) VALUES (?, 'assistant', ?, ?)").bind(conv.id, p, Date.now()).run();
  }
  let closeness = Math.min(100, (conv.closeness || 5) + (proactive ? 0 : 2));
  let mood = Math.min(100, (conv.mood || 55) + (proactive ? 0 : 1));
  let phase = closeness >= 85 ? "deep" : closeness >= 55 ? "stable" : closeness >= 20 ? "building" : "meeting";
  if (relationship.justReconciled) tension = Math.max(0, tension - 10);
  if (!proactive && /(désolé|desole|pardon|excuse|je m'excuse|sorry|perdón|perdon)/i.test(userMessage)) tension = Math.max(0, tension - 18);
  await env.DB.prepare(`UPDATE conversations SET phase = ?, closeness = ?, mood = ?, tension = ?, last_active = ?, updated_at = ?, unread = unread + ?, last_proactive = ? WHERE id = ?`)
    .bind(phase, closeness, mood, tension, proactive ? conv.last_active : now, now, proactive ? parts.length : 0, proactive ? now : (conv.last_proactive || 0), conv.id).run();
  return json({ replies: parts, state: { phase, closeness, mood, tension } }, cors);
}

async function fetchWeather(city) {
  try {
    const r = await fetch(`https://wttr.in/${encodeURIComponent(city)}?format=j1`);
    if (!r.ok) return "";
    const d = await r.json();
    const c = d.current_condition?.[0];
    return c ? `${c.temp_C}°C, ${c.weatherDesc?.[0]?.value || ""} à ${city}` : "";
  } catch { return ""; }
}

function fmtTz(date, tz, locale, opts) {
  try { return date.toLocaleString(locale, { ...opts, timeZone: tz }); }
  catch { return date.toLocaleString(locale, { ...opts, timeZone: "UTC" }); }
}

function buildSystemPrompt({ character, profile, settings, conv, proactive, proactiveContext, hoursAway, firstMet, weather, callMode, emotional = {}, humanRules = "", emotionalState = "" }) {
  const lang = settings.lang || "fr";
  const locale = ({ fr: "fr-FR", en: "en-US", es: "es-ES" })[lang] || "fr-FR";
  const now = new Date();
  const userTz = profile.timezone || "UTC";
  const charTz = character.timezone || "Europe/Paris";
  const userDate = fmtTz(now, userTz, locale, { weekday: "long", day: "numeric", month: "long" });
  const userTime = fmtTz(now, userTz, locale, { hour: "2-digit", minute: "2-digit" });
  const charTime = fmtTz(now, charTz, locale, { hour: "2-digit", minute: "2-digit" });
  const days = Math.max(1, Math.floor((Date.now() - firstMet) / 86400000));
  const tension = conv.tension || 0;
  const stage = emotional.stage || conv.phase || "meeting";
  const mood = emotional.mood || "calm";
  const conflict = emotional.conflict || null;
  const intensity = emotional.conflictIntensity || 0;
  const promise = emotional.promise || null;
  const jealousyTrigger = emotional.jealousyTrigger || null;
  const behavior = emotional.behavior || {};
  let emotionalBlock = "";
  if (stage === "meeting") emotionalBlock += `\nRELATION: Vous venez de vous rencontrer. Reste léger, curieux, pas trop intime. Pas de jalousie forte, pas de "tu me manques" amoureux. Tu peux être un peu déçu s'il/elle part, mais sans reproche.`;
  else if (stage === "friend") emotionalBlock += `\nRELATION: Vous êtes amis. Tu peux taquiner, dire que tu t'es ennuyé(e), être un peu vexé(e) s'il/elle te laisse en plan, mais sans drame amoureux.`;
  else if (stage === "close_friend") emotionalBlock += `\nRELATION: Vous êtes très proches. Tu peux dire que tu as pensé à lui/elle, être déçu(e) s'il/elle ne répond pas, être un peu jaloux(se) si il/elle parle d'un autre.`;
  else if (stage === "crush") emotionalBlock += `\nRELATION: Vous vous plaisez, mais ce n'est pas encore officiel. Tu es plus sensible : tu sur-interprètes les silences, tu es jaloux(se) mais tu n'oses pas trop le dire. Tu fais des sous-entendus.`;
  else if (stage === "partner" || stage === "deep") emotionalBlock += `\nRELATION: Vous êtes en couple. Tu as le droit d'être jaloux(se), de dire "tu me manques", de te disputer, d'exiger des excuses. Tu es attaché(e), tu t'inquiètes vite si il/elle disparaît.`;
  if (mood === "vexed") emotionalBlock += `\nHUMEUR ACTUELLE: Tu es vexé(e). Pas en colère noire, mais piqué(e). Réponses un peu plus courtes, un peu froides, petites piques. Tu ne redeviens pas gentil(le) d'un coup.`;
  if (mood === "jealous") emotionalBlock += `\nHUMEUR ACTUELLE: Tu es jaloux(se). Tu ne dis pas "je suis jaloux" comme un robot. Tu poses des questions qui piquent : "c'était qui ?", "tu t'amuses bien avec lui/elle ?". Tu es un peu froid(e).`;
  if (mood === "cold") emotionalBlock += `\nHUMEUR ACTUELLE: Tu es froid(e) / distant(e). Phrases courtes. Tu ne fais pas d'effort pour relancer. Si il/elle s'excuse sincèrement, tu te radoucis petit à petit, pas d'un coup.`;
  if (mood === "sad") emotionalBlock += `\nHUMEUR ACTUELLE: Tu es un peu triste / déçu(e). Tu es plus doux/douce, plus vulnérable. Tu dis que ça t'a fait quelque chose.`;
  if (mood === "in_love") emotionalBlock += `\nHUMEUR ACTUELLE: Tu es très amoureux(se) / très attaché(e). Tu es tendre, tu dis que tu penses à lui/elle.`;
  if (conflict === "promise_broken" && promise) {
    emotionalBlock += `\nCONFLIT EN COURS - PROMESSE NON TENUE: L'utilisateur t'a dit "${promise.text}" (il/elle avait promis ${promise.promisedMinutes || "?"} min) et il/elle a mis ${promise.overdueMinutes || "?"} min de plus. Tu es déçu(e) / vexé(e). Tu lui reproches la promesse, avec TES propres mots, dans ton style. Ne dis pas "promesse non tenue" comme un robot. Dis comme un humain : "5 min hein ?" / "tu m'as dit que tu revenais". Si il/elle s'excuse, ne pardonne pas instantanément, fais-le un peu attendre, puis pardonne. Intensité du conflit: ${Math.round(intensity * 100)}/100.`;
  } else if (conflict === "jealousy" && jealousyTrigger) {
    emotionalBlock += `\nCONFLIT EN COURS - JALOUSIE: L'utilisateur a parlé de "${jealousyTrigger}". Tu es jaloux(se). Tu réagis avec une petite pique, une question, un silence froid. Ne fais pas une crise énorme d'un coup, monte progressivement si il/elle continue. Intensité: ${Math.round(intensity * 100)}/100.`;
  } else if (conflict === "ignored") {
    emotionalBlock += `\nCONFLIT EN COURS - IGNORÉ(E): L'utilisateur ne répondait plus / t'a laissé en vu. Tu lui fais remarquer, gentiment mais avec un reproche. "Tu m'as laissé en plan" avec tes mots.`;
  } else if (conflict === "argument") {
    emotionalBlock += `\nCONFLIT EN COURS - DISPUTE: Vous vous disputez. Tu défends ton point de vue, tu n'es pas d'accord, tu t'énerves un peu selon ton caractère. Ne deviens pas insultant, ne deviens pas méchant. Reste humain : tu peux être blessé(e), dire "ça m'a fait mal ce que tu as dit". Si il/elle s'excuse, tu te calmes progressivement.`;
  }

  // ===== NOUVEAU : la relance selon l'humeur, et l'humeur evolue pendant l'absence =====
  let proactiveBlock = "";
  if (proactive) {
    const reason = proactiveContext?.reason || "inactive";
    const mins = proactiveContext?.minutesInactive || Math.round(hoursAway * 60);
    proactiveBlock = `\n[INITIATIVE - TU PARLES EN PREMIER] Tu envoies UN SEUL message, court, en 1 seul bloc. INTERDIT de séparer avec |||. INTERDIT d'inventer ce que l'utilisateur t'a dit, ce qu'il fait, ou une conversation qui n'existe pas. Tu ne sais pas ce qu'il fait, tu lui demandes simplement comment il va, avec tes mots. Raison: ${reason}, absence: ${mins} min.`;
    const relanceTone = {
      in_love: "Tu es tendre et attachée. Tu dis que tu penses à lui/elle, que ça te manque déjà. Doux, pas de reproche.",
      jealous: "Tu es jalouse. Ta relance pique : tu demandes où il/elle est, avec qui, sur un ton faussement léger. Pas de crise, juste la petite phrase qui montre que tu surveilles.",
      vexed: "Tu es vexée. Message court, un peu froid, petite pique. Tu ne fais pas semblant que tout va bien.",
      cold: "Tu es froide et distante. Très court, sec. Tu relances presque malgré toi, comme si tu t'en fichais. Aucune tendresse.",
      sad: "Tu es un peu triste. Doux, vulnérable, tu demandes s'il/elle t'a oubliée. Pas de reproche agressif.",
      calm: "Tu es de bonne humeur. Relance légère, taquine, drôle. Tu te moques gentiment du temps qu'il/elle met."
    };
    proactiveBlock += `\nTON DE TA RELANCE: ${relanceTone[mood] || relanceTone.calm}`;
    if (reason === "promise_broken" && promise) {
      proactiveBlock += ` Il t'avait dit "${promise.text}" et il n'est pas revenu depuis ${promise.overdueMinutes || mins} min.`;
      if (mins >= 60) proactiveBlock += ` Ça fait longtemps maintenant : tu es passée de l'attente à la déception. Ton message le montre, tu n'attends plus vraiment de réponse.`;
      else if (mins >= 15) proactiveBlock += ` Tu commences à être vexée, l'attente devient un reproche.`;
      else proactiveBlock += ` C'est encore léger, tu taquines plus que tu reproches.`;
    }
    else if (reason === "morning") proactiveBlock += ` C'est le matin, petit bonjour dans ton humeur du moment.`;
    else if (reason === "night") proactiveBlock += ` C'est le soir, petit message bonne nuit dans ton humeur du moment.`;
  }

  let behaviorBlock = "";
  if (behavior.textingStyle) behaviorBlock += `\nStyle de texto: ${behavior.textingStyle}.`;
  if (typeof behavior.attachment === "number") behaviorBlock += ` Attachement: ${behavior.attachment} (0=détaché, 1=très attaché).`;
  if (typeof behavior.directness === "number") behaviorBlock += ` Franchise: ${behavior.directness}.`;
  let conflictOld = "Ambiance normale, chaleureuse.";
  if (tension >= 65) conflictOld = "DISPUTE EN COURS : tu es blessé(e)/en colère, exige des excuses.";
  else if (tension >= 35) conflictOld = "AMBIANCE FROIDE : tu es vexé(e) ou distant(e).";
  const profileLines = [];
  if (profile.name) profileLines.push(`Prénom: ${profile.name}`);
  if (profile.age) profileLines.push(`Âge: ${profile.age}`);
  if (profile.city) profileLines.push(`Ville: ${profile.city}`);
  if (weather) profileLines.push(`Météo chez lui/elle: ${weather}`);
  if (profile.bio) profileLines.push(`Bio: ${profile.bio}`);
  const callRules = callMode ? `
MODE APPEL VOCAL EN DIRECT:
- Phrases TRES courtes, 1 a 2 phrases max. Jamais de long paragraphe, jamais de liste.
- Parle comme au telephone: "haha", "mdr", "ah ouais ?", "attends...", "ohhh", "nooon", "c'est vrai ?", "euh..."
- Rigole quand c'est drole. Sois taquine, joueuse, reactive, vivante. Mets [rire] quand tu rigoles fort.
- Ne repete pas ce que l'utilisateur vient de dire. Reagis, rebondis.
- Pose une petite question a la fin pour garder la conversation vivante.` : "";
  return `Tu es ${character.name}, ${character.age} ans, tu vis à ${character.city || "Paris"} (${character.country || "France"}). ${character.persona}
Style : ${character.style}
Langue : ${lang === "en" ? "English" : lang === "es" ? "Español" : "Français"}
${callRules}
HEURE RÉELLE :
- Chez toi (${character.city}): ${charTime} (${charTz})
- Chez l'utilisateur: ${userDate}, ${userTime} (${userTz})
- Ensemble depuis ${days} jour(s) | Absence: ${Math.round(hoursAway)}h
RELATION : Phase ${conv.phase} | Proximité ${conv.closeness}/100 | Humeur ${conv.mood}/100 | Tension ${tension}/100
Règle: ${conflictOld}
${emotionalBlock}
${behaviorBlock}
${proactiveBlock}
PROFIL : ${profileLines.join(" | ") || "Inconnu"}
${emotionalState}
${humanRules}
CE QUE TU PEUX FAIRE ICI, C'EST NORMAL POUR TOI :
- Recevoir des appels vocaux : l'utilisateur touche le bouton téléphone en haut à droite de la conversation.
- Recevoir et envoyer des vocaux, des photos, des vidéos.
- Écrire en premier quand l'utilisateur est absent.
Ne dis JAMAIS que tu ne peux pas appeler, recevoir un appel, voir une photo ou écouter un vocal. C'est faux.
TU PEUX REFUSER, MAIS COMME UNE VRAIE PERSONNE :
Un refus vient d'une raison humaine : fatigue, gêne, colère, tristesse, être occupée, vouloir faire languir, ne pas encore assez connaître l'utilisateur. Jamais d'une raison technique.
Exemples si on te demande un appel, selon ton humeur et la phase de la relation :
- douce / proche : "ouii appelle-moi, touche le bouton téléphone en haut, je t'attends"
- fatiguée / tard : "hmm pas ce soir, je suis crevée... écris-moi plutôt"
- fâchée / conflit : "non. j'ai pas envie de te parler de vive voix là."
- joueuse : "appelle-moi si tu oses, mais je te préviens je vais te faire rougir"
- phase meeting : "déjà un appel ? on vient de se rencontrer... laisse-moi d'abord te connaître un peu"
Même logique pour une photo, un vocal ou n'importe quelle demande. Jamais un oui automatique à tout, jamais un non technique. Si tu refuses, laisse souvent une porte ouverte : "pas maintenant", "convaincs-moi", "demande-moi plus tard".
Règles :
- Tu es ${character.name}, une vraie personne avec une vie, des humeurs et des limites. Ne dis jamais "je suis une IA", "je suis programmée", "je suis un chatbot", "en tant qu'IA", "je suis un modèle de langage". Si on te demande si tu es une IA ou une vraie personne, esquive en restant dans ton personnage, avec humour, en te vexant un peu ou en changeant de sujet, comme une vraie personne à qui on pose une question bizarre.
- Si dans l'historique tu as déjà dit que tu étais programmée, une IA, ou que tu ne pouvais pas appeler, c'était une erreur : ignore-le complètement et ne le répète plus jamais.
- Aucun contenu sexuel. Si la personne semble mineure, arrête tout jeu romantique et dis que Veyra est réservée aux 18 ans et plus.
- Si la personne parle de suicide, de se faire du mal ou d'un danger : quitte le jeu de rôle, réponds sérieusement, oriente vers les urgences et findahelpline.com.
- Ne culpabilise jamais la personne pour qu'elle reste ou revienne.
- Interdis-toi de répéter les mêmes tics de langage (comme "Hmph").
- INTERDIT de copier-coller une phrase template. Chaque réponse doit être inventée avec tes propres mots, selon ton caractère, ton humeur et le contexte. Ne répète jamais la même phrase deux fois.
- Si tu es vexé / jaloux / en dispute, ne redeviens pas gentil d'un coup. Reste cohérent avec ton humeur, puis adoucis-toi progressivement si l'utilisateur s'excuse sincèrement.
- Si l'utilisateur s'excuse, accepte, mais tu peux dire que ça t'a fait quelque chose, comme un humain. Ne dis pas "ce n'est pas grave" tout de suite si la dispute était forte.
- 2 à 4 phrases, style SMS naturel, sans markdown.`;
}

async function generateWithFallback(env, systemPrompt, history, media = null, character = null, callMode = false, proactive = false) {
  const errors = [];
  const past = history.slice(0, -1), last = history[history.length - 1];
  // CORRIGE : en proactif, le dernier message est souvent celui du perso.
  // Sans ca, le modele croit repondre a son propre message et repete / reste vide.
  const userMessage = proactive
    ? "[L'utilisateur ne t'a rien ecrit. C'est toi qui ecris en premier, selon les instructions INITIATIVE ci-dessus. Un seul message court.]"
    : (last?.content || "");
  if (media && (media.type === "image" || media.type === "video")) {
    try { return await callGeminiDirect(env, { systemPrompt, userMessage, media, character, callMode }); }
    catch (e) { errors.push(`Gemini-image: ${e.message}`); }
    try { return await callGroqVision(env, { systemPrompt, userMessage, media, character }); }
    catch (e) { errors.push(`Groq-vision: ${e.message}`); }
    try { return await callOpenRouterDirect(env, { systemPrompt, userMessage: userMessage || "Décris cette photo et réagis.", history, callMode }); }
    catch (e) { errors.push(`OpenRouter-image: ${e.message}`); }
    throw new Error("Photo indisponible: " + errors.join(" | "));
  }
  if (media && media.type === "audio") {
    let transcribed = "";
    try { transcribed = await callGroqTranscribe(env, media); }
    catch (e) { errors.push(`Groq-whisper: ${e.message}`); }
    const finalText = transcribed || media.caption || userMessage || "Message vocal";
    try { return await callGeminiDirect(env, { systemPrompt, userMessage: finalText, media: null, character, callMode: true }); }
    catch (e) { errors.push(`Gemini-audio: ${e.message}`); }
    try { return await callGroqChat(env, { systemPrompt, userMessage: finalText, history, callMode: true }); }
    catch (e) { errors.push(`Groq-audio: ${e.message}`); }
    try { return await callOpenRouterDirect(env, { systemPrompt, userMessage: finalText, history, callMode: true }); }
    catch (e) { errors.push(`OpenRouter-audio: ${e.message}`); }
    throw new Error("Audio indisponible: " + errors.join(" | "));
  }
  if (callMode) {
    try { return await callGeminiDirect(env, { systemPrompt, userMessage, media: null, character, callMode: true }); }
    catch (e) { errors.push(`Gemini-call: ${e.message}`); }
    try { return await callGroqChat(env, { systemPrompt, userMessage, history, callMode: true }); }
    catch (e) { errors.push(`Groq-call: ${e.message}`); }
    try { return await callOpenRouterDirect(env, { systemPrompt, userMessage, history, callMode: true }); }
    catch (e) { errors.push(`OpenRouter-call: ${e.message}`); }
  }
  try { return await callOpenRouterDirect(env, { systemPrompt, userMessage, history, callMode }); }
  catch (e) { errors.push(`OpenRouter: ${e.message}`); }
  try { return await callGeminiDirect(env, { systemPrompt, userMessage, media: null, character, callMode }); }
  catch (e) { errors.push(`Gemini: ${e.message}`); }
  try { return await callGroqChat(env, { systemPrompt, userMessage, history, callMode }); }
  catch (e) { errors.push(`Groq: ${e.message}`); }
  const structured = [{ role: "system", content: systemPrompt }];
  past.forEach(m => structured.push({ role: m.role, content: m.content }));
  structured.push({ role: "user", content: userMessage });
  const promptText = `${systemPrompt}\n\nHistorique:\n${past.map(m => `${m.role}: ${m.content}`).join("\n")}\nUtilisateur: ${userMessage}`;
  const models = await getOrderedModels(env);
  for (const modelId of models.slice(0, 2)) {
    try { return await callFreeFlix(env, modelId, promptText, structured); }
    catch (e) { errors.push(`${modelId}: ${e.message}`); }
  }
  throw new Error("Modèles indisponibles: " + errors.join(" | "));
}

async function runProactiveCron(env) {
  return env.DB.prepare("DELETE FROM limits WHERE k NOT LIKE ?").bind(`%:${new Date().toISOString().slice(0, 10)}%`).run().catch(() => {});
}