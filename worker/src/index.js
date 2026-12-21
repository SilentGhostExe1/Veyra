const FREEFLIX_BASE = "https://freeflix-api-alpha.vercel.app/api/v1";
const FREEFLIX_CHAT_URL = `${FREEFLIX_BASE}/ai/chat`;
const FREEFLIX_MODELS_URL = `${FREEFLIX_BASE}/ai/models`;

const PREFERRED_MODELS = [
  "gemini-3.8-flash",
  "openrouter-gemma",
  "openrouter-free",
  "mistral-small",
  "gemini-3.6-flash",
  "gemini-3.5-flash",
  "gemini-gemma-4-31b",
  "gemini-3.5-flash-lite",
  "gemini-2.5-flash-lite"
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
      if (url.pathname === "/api/health") {
        return json({ ok: true, app: "veyra", db: !!env.DB, freeflix: !!env.FREEFLIX_API_KEY }, cors);
      }
      if (url.pathname === "/api/state" && request.method === "GET") return await handleState(url, env, cors);
      if (url.pathname === "/api/sync" && request.method === "GET") return await handleSync(url, env, cors);
      if (url.pathname === "/api/profile" && request.method === "POST") return await handleProfile(request, env, cors);
      if (url.pathname === "/api/mark-read" && request.method === "POST") return await handleMarkRead(request, env, cors);
      if (url.pathname === "/api/chat" && request.method === "POST") return await handleChat(request, env, cors, ctx);
      return json({ error: "Not found" }, cors, 404);
    } catch (err) {
      return json({ error: err.message || "Server error" }, cors, 500);
    }
  },
  async scheduled(event, env, ctx) { ctx.waitUntil(runProactiveCron(env)); }
};

function json(data, headers, status = 200) { return new Response(JSON.stringify(data), { status, headers }); }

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
    res = await fetch(FREEFLIX_CHAT_URL, {
      method: "POST", signal: ctrl.signal,
      headers: { "Authorization": `Bearer ${env.FREEFLIX_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    });
  } finally { clearTimeout(t); }
  if (!res.ok) {
    const txt = await res.text().catch(() => "");
    throw new Error(`HTTP ${res.status} (${modelId}) ${txt.slice(0, 160)}`);
  }
  const data = await res.json();
  const reply = data.reply || data.response || data.text || data.message || data.choices?.[0]?.message?.content;
  if (!reply) throw new Error(`Vide (${modelId})`);
  return String(reply).trim();
}

async function handleProfile(request, env, cors) {
  const { deviceId, profile, settings } = await request.json();
  if (!deviceId) return json({ error: "deviceId requis" }, cors, 400);
  const now = Date.now();
  await env.DB.prepare(`
    INSERT INTO users (device_id, profile_json, settings_json, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?)
    ON CONFLICT(device_id) DO UPDATE SET profile_json = excluded.profile_json, settings_json = excluded.settings_json, updated_at = excluded.updated_at
  `).bind(deviceId, JSON.stringify(profile || {}), JSON.stringify(settings || {}), now, now).run();
  return json({ ok: true }, cors);
}

async function handleState(url, env, cors) {
  const deviceId = url.searchParams.get("deviceId");
  if (!deviceId) return json({ error: "deviceId requis" }, cors, 400);
  const user = await env.DB.prepare("SELECT profile_json, settings_json FROM users WHERE device_id = ?").bind(deviceId).first();
  const convs = await env.DB.prepare("SELECT * FROM conversations WHERE device_id = ?").bind(deviceId).all();
  return json({
    profile: user ? JSON.parse(user.profile_json) : {},
    settings: user ? JSON.parse(user.settings_json) : {},
    conversations: convs.results || []
  }, cors);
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

async function handleChat(request, env, cors, ctx) {
  const body = await request.json();
  const { deviceId, characterId, character, userMessage = "", media = null, profile = {}, settings = {}, relationship = {}, proactive = false } = body;
  if (!deviceId || !characterId || !character) return json({ error: "Paramètres manquants" }, cors, 400);
  const now = Date.now();
  let conv = await env.DB.prepare("SELECT * FROM conversations WHERE device_id = ? AND character_id = ?").bind(deviceId, characterId).first();
  if (!conv) {
    const convId = `${deviceId}_${characterId}`;
    await env.DB.prepare(`
      INSERT INTO conversations (id, device_id, character_id, phase, closeness, mood, tension, last_active, last_proactive, unread, updated_at)
      VALUES (?, ?, ?, 'meeting', 5, 55, 0, ?, 0, 0, ?)
    `).bind(convId, deviceId, characterId, now, now).run();
    conv = await env.DB.prepare("SELECT * FROM conversations WHERE id = ?").bind(convId).first();
  }

  const hoursAway = (now - conv.last_active) / 3600000;
  let tension = typeof relationship.tension === "number" ? relationship.tension : (conv.tension || 0);

  if (!proactive && (userMessage || media)) {
    const stored = media ? JSON.stringify({ type: media.type, data: null, caption: userMessage || "Média" }) : userMessage;
    await env.DB.prepare("INSERT INTO messages (conversation_id, role, content, created_at) VALUES (?, 'user', ?, ?)").bind(conv.id, stored, now).run();
  }

  const histRows = await env.DB.prepare("SELECT role, content FROM messages WHERE conversation_id = ? ORDER BY created_at DESC LIMIT 20").bind(conv.id).all();
  const history = (histRows.results || []).reverse().map(m => ({ role: m.role === "assistant" ? "assistant" : "user", content: m.content }));
  const firstRow = await env.DB.prepare("SELECT MIN(created_at) as first FROM messages WHERE conversation_id = ?").bind(conv.id).first();
  const firstMet = firstRow?.first || conv.updated_at || now;
  let weather = profile?.city ? await fetchWeather(profile.city) : "";

  const systemPrompt = buildSystemPrompt({ character, profile, settings, conv: { ...conv, tension }, proactive, hoursAway, firstMet, weather });
  const reply = await generateWithFallback(env, systemPrompt, history, media);
  const parts = reply.split("|||").map(s => s.trim()).filter(Boolean);
  for (const p of parts) {
    await env.DB.prepare("INSERT INTO messages (conversation_id, role, content, created_at) VALUES (?, 'assistant', ?, ?)").bind(conv.id, p, Date.now()).run();
  }

  let closeness = Math.min(100, (conv.closeness || 5) + (proactive ? 0 : 2));
  let mood = Math.min(100, (conv.mood || 55) + (proactive ? 0 : 1));
  let phase = closeness >= 85 ? "deep" : closeness >= 55 ? "stable" : closeness >= 20 ? "building" : "meeting";
  if (relationship.justReconciled) tension = Math.max(0, tension - 10);

  await env.DB.prepare(`
    UPDATE conversations SET phase = ?, closeness = ?, mood = ?, tension = ?, last_active = ?, updated_at = ?, unread = unread + ? WHERE id = ?
  `).bind(phase, closeness, mood, tension, proactive ? conv.last_active : now, now, proactive ? parts.length : 0, conv.id).run();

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

function buildSystemPrompt({ character, profile, settings, conv, proactive, hoursAway, firstMet, weather }) {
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

  let conflict = "Ambiance normale, chaleureuse.";
  if (tension >= 65) conflict = "DISPUTE EN COURS : tu es blessé(e)/en colère, exige des excuses.";
  else if (tension >= 35) conflict = "AMBIANCE FROIDE : tu es vexé(e) ou distant(e).";

  const profileLines = [];
  if (profile.name) profileLines.push(`Prénom: ${profile.name}`);
  if (profile.age) profileLines.push(`Âge: ${profile.age}`);
  if (profile.city) profileLines.push(`Ville: ${profile.city}`);
  if (weather) profileLines.push(`Météo chez lui/elle: ${weather}`);
  if (profile.bio) profileLines.push(`Bio: ${profile.bio}`);

  return `Tu es ${character.name}, ${character.age} ans, tu vis à ${character.city || "Paris"} (${character.country || "France"}). ${character.persona}
Style : ${character.style}
Langue : ${lang === "en" ? "English" : lang === "es" ? "Español" : "Français"}

HEURE RÉELLE :
- Chez toi (${character.city}): ${charTime} (${charTz})
- Chez l'utilisateur: ${userDate}, ${userTime} (${userTz})
- Ensemble depuis ${days} jour(s) | Absence: ${Math.round(hoursAway)}h

RELATION : Phase ${conv.phase} | Proximité ${conv.closeness}/100 | Humeur ${conv.mood}/100 | Tension ${tension}/100
Règle: ${conflict}
${proactive ? "[INITIATIVE] Tu n'as pas parlé depuis un moment. Envoie 1 ou 2 messages courts séparés par |||." : ""}

PROFIL : ${profileLines.join(" | ") || "Inconnu"}

Règles :
- Reste toujours dans le personnage, ne dis jamais que tu es une IA.
- Interdis-toi de répéter les mêmes tics de langage (comme "Hmph").
- 2 à 4 phrases, style SMS naturel, sans markdown.`;
}

async function generateWithFallback(env, systemPrompt, history, media = null) {
  const errors = [];
  const models = await getOrderedModels(env);
  const past = history.slice(0, -1), last = history[history.length - 1];
  const structured = [{ role: "system", content: systemPrompt }];
  past.forEach(m => structured.push({ role: m.role, content: m.content }));
  if (last) structured.push({ role: "user", content: last.content });
  const promptText = `${systemPrompt}\n\nHistorique:\n${past.map(m => `${m.role}: ${m.content}`).join("\n")}\nUtilisateur: ${last?.content || ""}`;

  for (const modelId of models.slice(0, 2)) {
    try { return await callFreeFlix(env, modelId, promptText, structured); }
    catch (e) { errors.push(`${modelId}: ${e.message}`); }
  }
  throw new Error("Modèles indisponibles: " + errors.join(" | "));
}

async function runProactiveCron(env) { console.log("Cron", new Date().toISOString()); }