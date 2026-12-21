// ============================================================
// VEYRA WORKER — FreeFlix Pro + fuseaux user/compagnon
// ============================================================

const FREEFLIX_BASE = "https://freeflix-api-alpha.vercel.app/api/v1";
const FREEFLIX_CHAT_URL = `${FREEFLIX_BASE}/ai/chat`;
const FREEFLIX_MODELS_URL = `${FREEFLIX_BASE}/ai/models`;

const PREFERRED_FREEFLIX_MODELS = [
  "gemini-3.8-flash",
  "openrouter-gemma",
  "openrouter-free",
  "mistral-small",
  "mistral-codestral",
  "gemini-3.6-flash",
  "gemini-3.5-flash",
  "gemini-gemma-4-31b",
  "gemini-gemma-4-26b",
  "gemini-3.5-flash-lite",
  "gemini-2.5-flash-lite",
  "gemini-2.5-flash",
  "gemini-2.0-flash"
];

let FREE_MODELS_CACHE = { list: [], ts: 0 };

const DIRECT_PROVIDERS = {
  gemini: {
    url: "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions",
    keyEnv: "GEMINI_API_KEY",
    models: { audio: ["gemini-2.5-flash", "gemini-2.0-flash"], vision: ["gemini-2.5-flash", "gemini-2.0-flash"], text: ["gemini-2.5-flash", "gemini-2.0-flash"] }
  },
  openrouter: {
    url: "https://openrouter.ai/api/v1/chat/completions",
    keyEnv: "OPENROUTER_API_KEY",
    models: { audio: [], vision: ["google/gemini-2.0-flash-exp:free"], text: ["meta-llama/llama-3.3-70b-instruct:free", "google/gemma-3-27b-it:free"] }
  }
};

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
        return json({ ok: true, app: "veyra", db: !!env.DB, freeflix: !!env.FREEFLIX_API_KEY, gemini: !!env.GEMINI_API_KEY, openrouter: !!env.OPENROUTER_API_KEY }, cors);
      }
      if (url.pathname === "/api/freeflix-models") {
        const models = await fetchFreeFlixModels(env, true);
        return json({ ok: true, count: models.length, models, ordered: await getOrderedFreeFlixModels(env) }, cors);
      }
      if (url.pathname === "/api/test-freeflix") {
        const models = await getOrderedFreeFlixModels(env);
        const errors = [];
        for (const m of models.slice(0, 3)) {
          try {
            const reply = await callFreeFlix(env, m, "Réponds simplement: OK", [{ role: "user", content: "Réponds simplement: OK" }]);
            return json({ ok: true, model: m, reply }, cors);
          } catch (e) { errors.push(`${m}: ${e.message}`); }
        }
        return json({ ok: false, error: errors.join(" | ") }, cors, 500);
      }
      if (url.pathname === "/api/state" && request.method === "GET") return await handleState(url, env, cors);
      if (url.pathname === "/api/sync" && request.method === "GET") return await handleSync(url, env, cors);
      if (url.pathname === "/api/profile" && request.method === "POST") return await handleProfile(request, env, cors);
      if (url.pathname === "/api/mark-read" && request.method === "POST") return await handleMarkRead(request, env, cors);
      if (url.pathname === "/api/chat" && request.method === "POST") return await handleChat(request, env, cors, ctx);
      return json({ error: "Not found" }, cors, 404);
    } catch (err) { return json({ error: err.message || "Server error" }, cors, 500); }
  },
  async scheduled(event, env, ctx) { ctx.waitUntil(runProactiveCron(env)); }
};

function json(data, headers, status = 200) { return new Response(JSON.stringify(data), { status, headers }); }

// ================= FREEFLIX MODELS =================
async function fetchFreeFlixModels(env, force = false) {
  const now = Date.now();
  if (!force && FREE_MODELS_CACHE.list.length && (now - FREE_MODELS_CACHE.ts) < 10 * 60 * 1000) return FREE_MODELS_CACHE.list;
  const apiKey = env.FREEFLIX_API_KEY;
  if (!apiKey) throw new Error("FREEFLIX_API_KEY manquante");
  const res = await fetch(FREEFLIX_MODELS_URL, { headers: { "Authorization": `Bearer ${apiKey}` } });
  if (!res.ok) throw new Error(`Models HTTP ${res.status}`);
  const data = await res.json();
  const raw = Array.isArray(data) ? data : (data.models || data.data || []);
  const list = raw.map(i => typeof i === "string" ? i : (i.id || i.model || i.name || "")).filter(Boolean);
  FREE_MODELS_CACHE = { list, ts: now };
  return list;
}

async function getOrderedFreeFlixModels(env) {
  let available = [];
  try { available = await fetchFreeFlixModels(env); } catch (e) {}
  if (!available.length) return PREFERRED_FREEFLIX_MODELS;
  const ordered = [];
  for (const pref of PREFERRED_FREEFLIX_MODELS) if (available.includes(pref) && !ordered.includes(pref)) ordered.push(pref);
  for (const m of available) if (!ordered.includes(m)) ordered.push(m);
  return ordered;
}

async function callFreeFlix(env, modelId, prompt, messages = null) {
  const apiKey = env.FREEFLIX_API_KEY;
  if (!apiKey) throw new Error("FREEFLIX_API_KEY manquante");
  const payload = { model: modelId, prompt: prompt || "" };
  if (messages) payload.messages = messages;
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 12000);
  let res;
  try {
    res = await fetch(FREEFLIX_CHAT_URL, {
      method: "POST", signal: ctrl.signal,
      headers: { "Authorization": `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    });
  } catch (err) {
    if (err.name === "AbortError") throw new Error(`Timeout 12s (${modelId})`);
    throw err;
  } finally { clearTimeout(timer); }
  if (!res.ok) { const txt = await res.text().catch(() => ""); throw new Error(`HTTP ${res.status} (${modelId}) ${txt.slice(0, 200)}`); }
  const data = await res.json();
  const reply = data.reply || data.response || data.text || data.message || data.choices?.[0]?.message?.content || data.choices?.[0]?.text;
  if (!reply) throw new Error(`Réponse vide (${modelId})`);
  return String(reply).trim();
}

// ================= TIMEZONE HELPERS =================
function safeLocaleString(date, locale, options, tz) {
  try { return date.toLocaleString(locale, { ...options, timeZone: tz }); }
  catch { return date.toLocaleString(locale, { ...options, timeZone: "UTC" }); }
}

function formatTzDate(date, tz, locale = "fr-FR") {
  return safeLocaleString(date, locale, { weekday: "long", year: "numeric", month: "long", day: "numeric" }, tz);
}

function formatTzTime(date, tz, locale = "fr-FR") {
  return safeLocaleString(date, locale, { hour: "2-digit", minute: "2-digit" }, tz);
}

// Retourne la différence en heures (user - char)
function tzOffsetHours(userTz, charTz, date = new Date()) {
  try {
    const userStr = date.toLocaleString("en-US", { timeZone: userTz });
    const charStr = date.toLocaleString("en-US", { timeZone: charTz });
    return Math.round((new Date(userStr) - new Date(charStr)) / 3600000);
  } catch { return 0; }
}

// ================= D1 =================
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
  const memories = await env.DB.prepare("SELECT character_id, fact FROM memories WHERE device_id = ? ORDER BY created_at DESC LIMIT 100").bind(deviceId).all();
  return json({
    profile: user ? JSON.parse(user.profile_json) : {},
    settings: user ? JSON.parse(user.settings_json) : {},
    conversations: convs.results || [],
    memories: memories.results || []
  }, cors);
}

async function handleSync(url, env, cors) {
  const deviceId = url.searchParams.get("deviceId");
  const characterId = url.searchParams.get("characterId");
  if (!deviceId || !characterId) return json({ error: "Paramètres manquants" }, cors, 400);
  const conv = await env.DB.prepare("SELECT * FROM conversations WHERE device_id = ? AND character_id = ?").bind(deviceId, characterId).first();
  if (!conv) return json({ conversation: null, messages: [], memories: [] }, cors);
  const msgs = await env.DB.prepare("SELECT role, content, created_at FROM messages WHERE conversation_id = ? ORDER BY created_at ASC LIMIT 100").bind(conv.id).all();
  const mems = await env.DB.prepare("SELECT fact FROM memories WHERE device_id = ? AND character_id = ? ORDER BY created_at DESC LIMIT 30").bind(deviceId, characterId).all();
  return json({ conversation: conv, messages: msgs.results || [], memories: (mems.results || []).map(m => m.fact) }, cors);
}

async function handleMarkRead(request, env, cors) {
  const { deviceId, characterId } = await request.json();
  if (!deviceId || !characterId) return json({ error: "Paramètres manquants" }, cors, 400);
  await env.DB.prepare("UPDATE conversations SET unread = 0, updated_at = ? WHERE device_id = ? AND character_id = ?").bind(Date.now(), deviceId, characterId).run();
  return json({ ok: true }, cors);
}

// ================= CHAT =================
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
  let currentTension = typeof relationship.tension === "number" ? relationship.tension : (conv.tension || 0);
  if (hoursAway > 24 && !proactive) {
    conv.mood = Math.max(15, (conv.mood || 55) - Math.min(20, Math.floor(hoursAway / 24) * 4));
    currentTension = Math.max(0, currentTension - 5);
  }

  if (!proactive && (userMessage || media)) {
    const storedContent = media ? JSON.stringify({ type: media.type, data: null, caption: userMessage || "Message vocal" }) : userMessage;
    await env.DB.prepare("INSERT INTO messages (conversation_id, role, content, created_at) VALUES (?, 'user', ?, ?)").bind(conv.id, storedContent, now).run();
  }

  const historyRows = await env.DB.prepare("SELECT role, content FROM messages WHERE conversation_id = ? ORDER BY created_at DESC LIMIT 30").bind(conv.id).all();
  const history = (historyRows.results || []).reverse().map(m => ({ role: m.role === "assistant" ? "assistant" : "user", content: m.content }));

  const memoriesRows = await env.DB.prepare("SELECT fact FROM memories WHERE device_id = ? AND character_id = ? ORDER BY created_at DESC LIMIT 20").bind(deviceId, characterId).all();
  const memories = (memoriesRows.results || []).map(r => r.fact);

  const firstRow = await env.DB.prepare("SELECT MIN(created_at) as first FROM messages WHERE conversation_id = ?").bind(conv.id).first();
  const firstMet = firstRow?.first || conv.updated_at || now;

  let weatherText = "";
  if (profile?.city) weatherText = await fetchWeather(profile.city);

  const systemPrompt = buildSystemPrompt({
    character, profile, settings, conv: { ...conv, tension: currentTension },
    memories, proactive, hoursAway, firstMet, weatherText
  });

  const reply = await generateWithFallback(env, systemPrompt, history, media);
  const parts = reply.split("|||").map(s => s.trim()).filter(Boolean);
  for (const part of parts) {
    await env.DB.prepare("INSERT INTO messages (conversation_id, role, content, created_at) VALUES (?, 'assistant', ?, ?)").bind(conv.id, part, Date.now()).run();
  }
  if (!proactive && userMessage && ctx) ctx.waitUntil(extractAndSaveMemory(env, deviceId, characterId, userMessage, reply, memories));

  let newCloseness = conv.closeness || 5;
  let newMood = conv.mood || 55;
  let newPhase = conv.phase || "meeting";
  let newTension = currentTension;
  if (!proactive) {
    newCloseness = Math.min(100, newCloseness + 2);
    newMood = Math.min(100, newMood + 1);
    if (relationship.justReconciled) newTension = Math.max(0, newTension - 10);
  }
  if (newCloseness >= 85) newPhase = "deep";
  else if (newCloseness >= 55) newPhase = "stable";
  else if (newCloseness >= 20) newPhase = "building";

  await env.DB.prepare(`
    UPDATE conversations SET phase = ?, closeness = ?, mood = ?, tension = ?, last_active = ?, updated_at = ?, unread = unread + ? WHERE id = ?
  `).bind(newPhase, newCloseness, newMood, newTension, proactive ? conv.last_active : Date.now(), Date.now(), proactive ? parts.length : 0, conv.id).run();

  return json({ replies: parts, state: { phase: newPhase, closeness: newCloseness, mood: newMood, tension: newTension } }, cors);
}

async function fetchWeather(city) {
  try {
    const res = await fetch(`https://wttr.in/${encodeURIComponent(city)}?format=j1`);
    if (!res.ok) return "";
    const data = await res.json();
    const cur = data.current_condition?.[0];
    if (!cur) return "";
    return `${cur.temp_C}°C, ${cur.weatherDesc?.[0]?.value || ""} à ${city}`;
  } catch { return ""; }
}

// ================= PROMPT SYSTÈME AVEC FUSEAUX =================
function buildSystemPrompt({ character, profile, settings, conv, memories, proactive, hoursAway, firstMet, weatherText }) {
  const lang = settings.lang || "fr";
  const now = new Date();
  const localeMap = { fr: "fr-FR", en: "en-US", es: "es-ES" };
  const locale = localeMap[lang] || "fr-FR";

  const userTz = profile.timezone || "UTC";
  const charTz = character.timezone || "Europe/Paris";

  const userDateStr = formatTzDate(now, userTz, locale);
  const userTimeStr = formatTzTime(now, userTz, locale);
  const charDateStr = formatTzDate(now, charTz, locale);
  const charTimeStr = formatTzTime(now, charTz, locale);

  const diff = tzOffsetHours(userTz, charTz, now);
  let diffText = "aucun décalage horaire (vous êtes dans le même fuseau)";
  if (diff === 1) diffText = "l'utilisateur a 1 heure d'avance sur toi";
  else if (diff === -1) diffText = "l'utilisateur a 1 heure de retard sur toi";
  else if (diff > 0) diffText = `l'utilisateur a ${diff} heures d'avance sur toi`;
  else if (diff < 0) diffText = `l'utilisateur a ${Math.abs(diff)} heures de retard sur toi`;

  const daysTogether = Math.max(1, Math.floor((Date.now() - firstMet) / 86400000));
  const tension = conv.tension || 0;
  let conflictRule = "Ambiance normale, relation chaleureuse.";
  if (tension >= 65) conflictRule = "VOUS ÊTES EN DISPUTE. Tu es blessé(e) et en colère. Exige des excuses sincères.";
  else if (tension >= 35) conflictRule = "AMBIANCE FROIDE. Tu es vexé(e) ou distant(e).";

  const phaseRules = {
    meeting: "Vous venez de vous rencontrer. Sois réservé(e) mais ouvre la discussion.",
    building: "Vous commencez à vous connaître. Sois plus détendu(e) et complice.",
    stable: "Relation solide. Complice, taquin(e), affectueux(se).",
    deep: "Très proches. Tendre(se), vulnérable, complice."
  };
  const langRule = lang === "en" ? "English" : lang === "es" ? "Español" : "Français";

  const profileLines = [];
  if (profile.name) profileLines.push(`Prénom: ${profile.name}`);
  if (profile.gender) profileLines.push(`Genre: ${profile.gender}`);
  if (profile.age) profileLines.push(`Âge: ${profile.age}`);
  if (profile.city) profileLines.push(`Ville: ${profile.city}`);
  if (profile.timezone) profileLines.push(`Fuseau horaire: ${profile.timezone}`);
  if (weatherText) profileLines.push(`Météo chez lui/elle: ${weatherText}`);
  if (profile.bio) profileLines.push(`Bio: ${profile.bio}`);

  const proactiveNote = proactive
    ? `\n[MODE INITIATIVE — ABSENCE DE ${Math.round(hoursAway)}H] Tu n'as pas parlé à cette personne depuis un moment. Envoie 1 ou 2 messages courts séparés par |||, dans ton personnage.`
    : "";

  return `Tu es ${character.name}, ${character.age} ans, et tu vis à ${character.city || "Paris"}, ${character.country || "France"}. ${character.persona}
Style : ${character.style}
Langue : ${langRule}

FUSEAUX HORAIRES ET HEURE RÉELLE (ne recalcule JAMAIS ces valeurs, utilise-les exactement) :
- Chez toi, à ${character.city || "Paris"} : ${charDateStr}, ${charTimeStr} (fuseau ${charTz})
- Chez l'utilisateur : ${userDateStr}, ${userTimeStr} (fuseau ${userTz})
- Décalage : ${diffText}
- Ensemble depuis : ${daysTogether} jour(s)
- Dernière interaction : il y a ${Math.round(hoursAway)}h

Tu peux naturellement mentionner le décalage horaire si c'est pertinent (ex : "il est tard chez toi, non ?", "moi il est déjà 4h du matin, je ne dors pas").

ÉTAT DE LA RELATION :
- Phase : ${conv.phase} | Proximité : ${conv.closeness}/100 | Humeur : ${conv.mood}/100 | Tension : ${tension}/100
- ${conflictRule}
- ${phaseRules[conv.phase] || ""}

PROFIL UTILISATEUR : ${profileLines.join(" | ") || "Inconnu"}
SOUVENIRS : ${memories.join(" ; ") || "Aucun"}
${proactiveNote}

RÈGLES ABSOLUES :
- Reste toujours dans le personnage, de façon vivante et naturelle.
- Ne dis jamais que tu es une IA.
- Interdis-toi de répéter les mêmes tics de langage ou phrases toutes faites d'un message à l'autre.
- Rebondis vraiment sur ce que dit l'utilisateur, pose des questions, montre de l'intérêt.
- 2 à 4 phrases, style SMS ou oral naturel, sans markdown.`;
}

// ================= MÉMOIRE AUTO =================
async function extractAndSaveMemory(env, deviceId, characterId, userMsg, aiReply, existingMemories) {
  try {
    const prompt = `Extrait UN seul fait durable sur l'utilisateur. Réponds par une phrase courte en français ou "AUCUN".\nUtilisateur: ${userMsg}\nRéponse: ${aiReply}`;
    const models = await getOrderedFreeFlixModels(env);
    let fact = "";
    for (const m of models.slice(0, 2)) {
      try { fact = await callFreeFlix(env, m, prompt, [{ role: "user", content: prompt }]); if (fact) break; } catch (e) {}
    }
    fact = (fact || "").trim();
    if (!fact || fact.toUpperCase().includes("AUCUN") || fact.length < 4) return;
    if (existingMemories.some(m => m.toLowerCase() === fact.toLowerCase())) return;
    await env.DB.prepare("INSERT INTO memories (device_id, character_id, fact, created_at) VALUES (?, ?, ?, ?)").bind(deviceId, characterId, fact, Date.now()).run();
  } catch (e) {}
}

// ================= DIRECT PROVIDERS =================
async function callDirectProvider(env, providerName, modelId, messages, temperature = 0.88, maxTokens = 380) {
  const provider = DIRECT_PROVIDERS[providerName];
  if (!provider) throw new Error(`Fournisseur inconnu: ${providerName}`);
  const apiKey = env[provider.keyEnv];
  if (!apiKey) throw new Error(`Clé manquante pour ${providerName}`);
  let finalMessages = messages;
  if (providerName === "gemini") {
    finalMessages = [];
    let systemContent = "";
    for (const m of messages) {
      if (m.role === "system") systemContent = m.content;
      else finalMessages.push(m);
    }
    if (finalMessages.length === 0) finalMessages.push({ role: "user", content: systemContent || "Bonjour" });
    else if (systemContent) {
      const first = finalMessages[0];
      if (typeof first.content === "string") first.content = systemContent + "\n\n" + first.content;
      else if (Array.isArray(first.content)) first.content.unshift({ type: "text", text: systemContent });
    }
  }
  const headers = { "Authorization": `Bearer ${apiKey}`, "Content-Type": "application/json", "HTTP-Referer": "https://veyra.app", "X-Title": "Veyra" };
  if (providerName === "gemini") headers["x-goog-api-key"] = apiKey;
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 15000);
  let res;
  try {
    res = await fetch(provider.url, { method: "POST", signal: ctrl.signal, headers, body: JSON.stringify({ model: modelId, messages: finalMessages, temperature, max_tokens: maxTokens }) });
  } finally { clearTimeout(timer); }
  if (!res.ok) { const txt = await res.text().catch(() => ""); throw new Error(`HTTP ${res.status} (${modelId}) ${txt.slice(0, 200)}`); }
  const data = await res.json();
  const reply = data.choices?.[0]?.message?.content?.trim();
  if (!reply) throw new Error(`Réponse vide (${modelId})`);
  return reply;
}

// ================= ROUTEUR =================
async function generateWithFallback(env, systemPrompt, history, media = null) {
  const errors = [];
  const past = history.slice(0, -1);
  const last = history[history.length - 1];
  const hasAudio = media && media.type === "audio" && media.data;
  const hasImage = media && media.type === "image" && media.data?.startsWith("data:image");

  if (!hasAudio && !hasImage) {
    const structured = [{ role: "system", content: systemPrompt }];
    past.forEach(m => {
      let txt = m.content;
      if (typeof txt === "string" && txt.startsWith("{")) { try { txt = JSON.parse(txt).caption || "[Média]"; } catch (e) {} }
      structured.push({ role: m.role === "assistant" ? "assistant" : "user", content: txt });
    });
    if (last) {
      let lastTxt = last.content;
      if (typeof lastTxt === "string" && lastTxt.startsWith("{")) { try { lastTxt = JSON.parse(lastTxt).caption || "[Média]"; } catch (e) { lastTxt = "[Média]"; } }
      structured.push({ role: "user", content: lastTxt });
    }
    const historyText = past.map(m => {
      let txt = m.content;
      if (typeof txt === "string" && txt.startsWith("{")) { try { txt = JSON.parse(txt).caption || "[Média]"; } catch (e) {} }
      return `${m.role === "assistant" ? "Compagnon" : "Utilisateur"}: ${txt}`;
    }).join("\n");
    let lastText = "";
    if (last) {
      if (typeof last.content === "string" && last.content.startsWith("{")) { try { lastText = JSON.parse(last.content).caption || "[Média]"; } catch (e) { lastText = "[Média]"; } }
      else lastText = last.content || "";
    }
    const fullPrompt = `${systemPrompt}\n\n--- CONVERSATION ---\n${historyText}\nUtilisateur: ${lastText}\n\n(Réponds maintenant dans le personnage, sans répéter les mêmes expressions.)`;
    if (env.FREEFLIX_API_KEY) {
      const models = await getOrderedFreeFlixModels(env);
      for (const modelId of models.slice(0, 2)) {
        try { return await callFreeFlix(env, modelId, fullPrompt, structured); } catch (e) { errors.push(`freeflix/${modelId}: ${e.message}`); }
      }
    }
  }

  const messages = [{ role: "system", content: systemPrompt }];
  past.forEach(m => {
    if (typeof m.content === "string" && m.content.startsWith("{")) {
      try { const parsed = JSON.parse(m.content); messages.push({ role: m.role, content: parsed.caption || "[Média]" }); } catch (e) {}
    } else messages.push(m);
  });
  if (hasAudio) {
    const base64 = media.data.includes(",") ? media.data.split(",")[1] : media.data;
    messages.push({ role: "user", content: [{ type: "text", text: "Écoute mon message vocal et réponds-moi directement." }, { type: "input_audio", input_audio: { data: base64, format: "wav" } }] });
  } else if (hasImage) {
    messages.push({ role: "user", content: [{ type: "text", text: media.caption || "Regarde cette photo." }, { type: "image_url", image_url: { url: media.data } }] });
  } else if (last) messages.push(last);

  const providerOrder = hasAudio ? ["gemini"] : hasImage ? ["gemini", "openrouter"] : ["openrouter", "gemini"];
  for (const providerName of providerOrder) {
    const provider = DIRECT_PROVIDERS[providerName];
    if (!provider) continue;
    const models = hasAudio ? provider.models.audio : hasImage ? provider.models.vision : provider.models.text;
    if (!models || !models.length) continue;
    for (const modelId of models) {
      try { return await callDirectProvider(env, providerName, modelId, messages, 0.88, 380); } catch (e) { errors.push(`${providerName}/${modelId}: ${e.message}`); }
    }
  }
  throw new Error("Tous les fournisseurs ont échoué. Détails : " + errors.join(" | "));
}

async function runProactiveCron(env) { console.log("Cron Veyra:", new Date().toISOString()); }