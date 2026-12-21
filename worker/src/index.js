// ============================================================
// VEYRA WORKER — FreeFlix Pro (routeur intelligent non-Gemini first)
// ============================================================

const FREEFLIX_BASE = "https://freeflix-api-alpha.vercel.app/api/v1";
const FREEFLIX_CHAT_URL = `${FREEFLIX_BASE}/ai/chat`;
const FREEFLIX_MODELS_URL = `${FREEFLIX_BASE}/ai/models`;

// Modèles par défaut si l'API /models échoue (non-Gemini en priorité)
const DEFAULT_FREEFLIX_MODELS = [
  "groq/llama-3.3-70b",
  "mistral-small",
  "codestral",
  "openrouter/llama-3.3-70b",
  "openrouter/qwen",
  "gemini-2.5-flash",
  "gemini-2.0-flash"
];

// Cache mémoire pour la liste des modèles FreeFlix
let FREE_MODELS_CACHE = { list: [], ts: 0 };

const DIRECT_PROVIDERS = {
  gemini: {
    url: "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions",
    keyEnv: "GEMINI_API_KEY",
    models: {
      audio: ["gemini-2.5-flash", "gemini-2.0-flash"],
      vision: ["gemini-2.5-flash", "gemini-2.0-flash"],
      text: ["gemini-2.5-flash", "gemini-2.0-flash"]
    }
  },
  openrouter: {
    url: "https://openrouter.ai/api/v1/chat/completions",
    keyEnv: "OPENROUTER_API_KEY",
    models: {
      audio: [],
      vision: ["google/gemini-2.0-flash-exp:free"],
      text: ["meta-llama/llama-3.3-70b-instruct:free"]
    }
  }
};

const CHARACTERS_MAP = {
  leo: { name: "Léo", age: 26, persona: "Rebelle tatoué, mécanicien moto, loyal et protecteur.", style: "Direct, brusque, taquin." },
  marc: { name: "Marc", age: 34, persona: "Sergent de police calme et protecteur.", style: "Posé, un peu formel." },
  vik: { name: "Vik", age: 30, persona: "Gangster charismatique et dangereux.", style: "Lent, peu de mots." },
  aria: { name: "Aria", age: 22, persona: "Étudiante en art dramatique, tsundere fière.", style: "Froide puis maladroite." },
  lina: { name: "Lina", age: 28, persona: "Infirmière pédiatrique douce et attentive.", style: "Chaleureuse." },
  nova: { name: "Nova", age: 25, persona: "Artiste peintre mystérieuse.", style: "Énigmatique." },
  jade: { name: "Jade", age: 24, persona: "Rebelle motarde et rockeuse.", style: "Sarcastique." },
  elena: { name: "Elena", age: 31, persona: "Lieutenante de police autoritaire.", style: "Assurée, concise." }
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
        return json({
          ok: true,
          app: "veyra",
          db: !!env.DB,
          freeflix: !!env.FREEFLIX_API_KEY,
          gemini: !!env.GEMINI_API_KEY,
          openrouter: !!env.OPENROUTER_API_KEY
        }, cors);
      }

      // Voir les modèles exacts renvoyés par FreeFlix
      if (url.pathname === "/api/freeflix-models") {
        try {
          const models = await fetchFreeFlixModels(env, true);
          return json({ ok: true, count: models.length, models }, cors);
        } catch (e) {
          return json({ ok: false, error: e.message }, cors, 500);
        }
      }

      // Test rapide avec le meilleur modèle texte dispo
      if (url.pathname === "/api/test-freeflix") {
        try {
          const models = await getOrderedFreeFlixModels(env);
          const errors = [];
          for (const m of models) {
            try {
              const reply = await callFreeFlix(env, m, "Réponds simplement: OK");
              return json({ ok: true, model: m, reply }, cors);
            } catch (e) {
              errors.push(`${m}: ${e.message}`);
            }
          }
          return json({ ok: false, error: errors.join(" | ") }, cors, 500);
        } catch (e) {
          return json({ ok: false, error: e.message }, cors, 500);
        }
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

  async scheduled(event, env, ctx) {
    ctx.waitUntil(runProactiveCron(env));
  }
};

function json(data, headers, status = 200) {
  return new Response(JSON.stringify(data), { status, headers });
}

// ================= FREEFLIX : LISTE ET TRI DES MODÈLES =================
async function fetchFreeFlixModels(env, force = false) {
  const now = Date.now();
  if (!force && FREE_MODELS_CACHE.list.length && (now - FREE_MODELS_CACHE.ts) < 10 * 60 * 1000) {
    return FREE_MODELS_CACHE.list;
  }

  const apiKey = env.FREEFLIX_API_KEY;
  if (!apiKey) throw new Error("FREEFLIX_API_KEY manquante");

  const res = await fetch(FREEFLIX_MODELS_URL, {
    headers: { "Authorization": `Bearer ${apiKey}` }
  });
  if (!res.ok) {
    const txt = await res.text().catch(() => "");
    throw new Error(`Models HTTP ${res.status} ${txt.slice(0, 150)}`);
  }

  const data = await res.json();
  const raw = Array.isArray(data) ? data
    : Array.isArray(data.models) ? data.models
    : Array.isArray(data.data) ? data.data
    : [];

  const list = raw.map(item => {
    if (typeof item === "string") return item;
    return item.id || item.model || item.name || "";
  }).filter(Boolean);

  FREE_MODELS_CACHE = { list, ts: now };
  return list;
}

async function getOrderedFreeFlixModels(env) {
  let list = [];
  try {
    list = await fetchFreeFlixModels(env);
  } catch (e) {
    list = DEFAULT_FREEFLIX_MODELS;
  }
  if (!list.length) list = DEFAULT_FREEFLIX_MODELS;

  // Priorité : Groq > Mistral/Codestral > OpenRouter > autres non-Gemini > Gemini
  const score = (id) => {
    const s = id.toLowerCase();
    if (s.includes("groq")) return 1;
    if (s.includes("mistral") || s.includes("codestral")) return 2;
    if (s.includes("openrouter")) return 3;
    if (s.includes("llama") || s.includes("qwen") || s.includes("deepseek") || s.includes("claude") || s.includes("gpt")) return 4;
    if (s.includes("gemini") || s.includes("gemma")) return 9;
    return 5;
  };

  return [...list].sort((a, b) => score(a) - score(b));
}

// ================= FREEFLIX CHAT =================
async function callFreeFlix(env, modelId, prompt) {
  const apiKey = env.FREEFLIX_API_KEY;
  if (!apiKey) throw new Error("FREEFLIX_API_KEY manquante");

  const res = await fetch(FREEFLIX_CHAT_URL, {
    method: "POST",
    headers: {
      "Authorization": `Bearer ${apiKey}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      model: modelId,
      prompt
    })
  });

  if (!res.ok) {
    const txt = await res.text().catch(() => "");
    throw new Error(`HTTP ${res.status} (${modelId}) ${txt.slice(0, 180)}`);
  }

  const data = await res.json();
  const reply =
    data.reply ||
    data.response ||
    data.text ||
    data.message ||
    data.choices?.[0]?.message?.content ||
    data.choices?.[0]?.text;

  if (!reply) throw new Error(`Réponse vide FreeFlix (${modelId})`);
  return String(reply).trim();
}

// ================= PROFIL / ÉTAT / SYNC =================
async function handleProfile(request, env, cors) {
  const { deviceId, profile, settings } = await request.json();
  if (!deviceId) return json({ error: "deviceId requis" }, cors, 400);
  const now = Date.now();
  await env.DB.prepare(`
    INSERT INTO users (device_id, profile_json, settings_json, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?)
    ON CONFLICT(device_id) DO UPDATE SET
      profile_json = excluded.profile_json,
      settings_json = excluded.settings_json,
      updated_at = excluded.updated_at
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
  const {
    deviceId, characterId, character, userMessage = "",
    media = null, profile = {}, settings = {}, relationship = {}, proactive = false
  } = body;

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

  if (!proactive && userMessage && ctx) {
    ctx.waitUntil(extractAndSaveMemory(env, deviceId, characterId, userMessage, reply, memories));
  }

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
    UPDATE conversations
    SET phase = ?, closeness = ?, mood = ?, tension = ?, last_active = ?, updated_at = ?, unread = unread + ?
    WHERE id = ?
  `).bind(
    newPhase, newCloseness, newMood, newTension,
    proactive ? conv.last_active : Date.now(),
    Date.now(),
    proactive ? parts.length : 0,
    conv.id
  ).run();

  return json({
    replies: parts,
    state: { phase: newPhase, closeness: newCloseness, mood: newMood, tension: newTension }
  }, cors);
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

function buildSystemPrompt({ character, profile, settings, conv, memories, proactive, hoursAway, firstMet, weatherText }) {
  const lang = settings.lang || "fr";
  const now = new Date();
  const dateStr = now.toLocaleDateString("fr-FR", { weekday: "long", year: "numeric", month: "long", day: "numeric" });
  const timeStr = now.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });
  const daysTogether = Math.max(1, Math.floor((Date.now() - firstMet) / 86400000));

  const tension = conv.tension || 0;
  let conflictRule = "Ambiance normale, relation chaleureuse.";
  if (tension >= 65) conflictRule = "VOUS ÊTES EN DISPUTE. Tu es blessé(e), froid(e) ou en colère. Exige des excuses sincères.";
  else if (tension >= 35) conflictRule = "AMBIANCE FROIDE. Tu es vexé(e) ou distant(e).";

  const phaseRules = {
    meeting: "Vous venez de vous rencontrer. Sois réservé(e).",
    building: "Vous commencez à vous connaître. Plus détendu(e).",
    stable: "Relation solide. Complice, taquin(e).",
    deep: "Très proches. Tendre(se), vulnérable."
  };
  const langRule = lang === "en" ? "English" : lang === "es" ? "Español" : "Français";

  const profileLines = [];
  if (profile.name) profileLines.push(`Prénom: ${profile.name}`);
  if (profile.gender) profileLines.push(`Genre: ${profile.gender}`);
  if (profile.age) profileLines.push(`Âge: ${profile.age}`);
  if (profile.bio) profileLines.push(`Bio: ${profile.bio}`);
  if (profile.city) profileLines.push(`Ville: ${profile.city}`);
  if (weatherText) profileLines.push(`Météo: ${weatherText}`);

  return `Tu es ${character.name}, ${character.age} ans. ${character.persona}
Style : ${character.style}
Langue : ${langRule}

CONTEXTE : ${dateStr} à ${timeStr} | Ensemble depuis ${daysTogether} j | Absence ${Math.round(hoursAway)}h
Phase : ${conv.phase} | Proximité ${conv.closeness}/100 | Humeur ${conv.mood}/100 | Tension ${tension}/100
Règle : ${conflictRule}
${phaseRules[conv.phase] || ""}

PROFIL : ${profileLines.join(" | ") || "Inconnu"}
SOUVENIRS : ${memories.join(" ; ") || "Aucun"}

Règles :
- Reste dans le personnage.
- Ne dis jamais que tu es une IA.
- 2 à 4 phrases, style SMS ou oral naturel, sans markdown.`;
}

// ================= MÉMOIRE AUTO =================
async function extractAndSaveMemory(env, deviceId, characterId, userMsg, aiReply, existingMemories) {
  try {
    const prompt = `Extrait UN seul fait durable sur l'utilisateur. Réponds par une phrase courte en français ou "AUCUN".\nUtilisateur: ${userMsg}\nRéponse: ${aiReply}`;
    const models = await getOrderedFreeFlixModels(env);
    let fact = "";
    for (const m of models.slice(0, 3)) {
      try {
        fact = await callFreeFlix(env, m, prompt);
        if (fact) break;
      } catch (e) {}
    }
    fact = (fact || "").trim();
    if (!fact || fact.toUpperCase().includes("AUCUN") || fact.length < 4) return;
    if (existingMemories.some(m => m.toLowerCase() === fact.toLowerCase())) return;
    await env.DB.prepare("INSERT INTO memories (device_id, character_id, fact, created_at) VALUES (?, ?, ?, ?)").bind(deviceId, characterId, fact, Date.now()).run();
  } catch (e) {}
}

// ================= DIRECT GEMINI / OPENROUTER (MULTIMODAL) =================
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
    if (finalMessages.length === 0) {
      finalMessages.push({ role: "user", content: systemContent || "Bonjour" });
    } else if (systemContent) {
      const first = finalMessages[0];
      if (typeof first.content === "string") first.content = systemContent + "\n\n" + first.content;
      else if (Array.isArray(first.content)) first.content.unshift({ type: "text", text: systemContent });
    }
  }

  const headers = {
    "Authorization": `Bearer ${apiKey}`,
    "Content-Type": "application/json",
    "HTTP-Referer": "https://veyra.app",
    "X-Title": "Veyra"
  };
  if (providerName === "gemini") headers["x-goog-api-key"] = apiKey;

  const res = await fetch(provider.url, {
    method: "POST",
    headers,
    body: JSON.stringify({
      model: modelId,
      messages: finalMessages,
      temperature,
      max_tokens: maxTokens
    })
  });

  if (!res.ok) {
    const txt = await res.text().catch(() => "");
    throw new Error(`HTTP ${res.status} (${modelId}) ${txt.slice(0, 180)}`);
  }
  const data = await res.json();
  const reply = data.choices?.[0]?.message?.content?.trim();
  if (!reply) throw new Error(`Réponse vide (${modelId})`);
  return reply;
}

// ================= ROUTEUR INTELLIGENT =================
async function generateWithFallback(env, systemPrompt, history, media = null) {
  const errors = [];
  const past = history.slice(0, -1);
  const last = history[history.length - 1];

  const hasAudio = media && media.type === "audio" && media.data;
  const hasImage = media && media.type === "image" && media.data?.startsWith("data:image");

  // 1. TEXTE : FreeFlix d'abord (non-Gemini prioritaire, Gemini en dernier)
  if (!hasAudio && !hasImage) {
    const historyText = past.map(m => {
      let txt = m.content;
      if (typeof txt === "string" && txt.startsWith("{")) {
        try { txt = JSON.parse(txt).caption || "[Média]"; } catch (e) {}
      }
      return `${m.role === "assistant" ? "Compagnon" : "Utilisateur"}: ${txt}`;
    }).join("\n");

    let lastText = "";
    if (last) {
      if (typeof last.content === "string" && last.content.startsWith("{")) {
        try { lastText = JSON.parse(last.content).caption || "[Média]"; } catch (e) { lastText = "[Média]"; }
      } else {
        lastText = last.content || "";
      }
    }

    const fullPrompt = `${systemPrompt}\n\nHistorique:\n${historyText}\n\nUtilisateur: ${lastText}\nRéponds directement dans le personnage:`;

    if (env.FREEFLIX_API_KEY) {
      const models = await getOrderedFreeFlixModels(env);
      for (const modelId of models) {
        try {
          return await callFreeFlix(env, modelId, fullPrompt);
        } catch (e) {
          errors.push(`freeflix/${modelId}: ${e.message}`);
        }
      }
    }
  }

  // 2. MULTIMODAL ou secours direct (Gemini / OpenRouter)
  const messages = [{ role: "system", content: systemPrompt }];
  past.forEach(m => {
    if (typeof m.content === "string" && m.content.startsWith("{")) {
      try {
        const parsed = JSON.parse(m.content);
        messages.push({ role: m.role, content: parsed.caption || "[Média]" });
      } catch (e) {}
    } else {
      messages.push(m);
    }
  });

  if (hasAudio) {
    const base64 = media.data.includes(",") ? media.data.split(",")[1] : media.data;
    messages.push({
      role: "user",
      content: [
        { type: "text", text: "Écoute mon message vocal et réponds-moi directement." },
        { type: "input_audio", input_audio: { data: base64, format: "wav" } }
      ]
    });
  } else if (hasImage) {
    messages.push({
      role: "user",
      content: [
        { type: "text", text: media.caption || "Regarde cette photo." },
        { type: "image_url", image_url: { url: media.data } }
      ]
    });
  } else if (last) {
    messages.push(last);
  }

  const providerOrder = hasAudio
    ? ["gemini"]
    : hasImage
      ? ["gemini", "openrouter"]
      : ["openrouter", "gemini"];

  for (const providerName of providerOrder) {
    const provider = DIRECT_PROVIDERS[providerName];
    if (!provider) continue;
    const models = hasAudio ? provider.models.audio
      : hasImage ? provider.models.vision
      : provider.models.text;
    if (!models || !models.length) continue;

    for (const modelId of models) {
      try {
        return await callDirectProvider(env, providerName, modelId, messages, 0.88, 380);
      } catch (e) {
        errors.push(`${providerName}/${modelId}: ${e.message}`);
      }
    }
  }

  throw new Error("Tous les fournisseurs ont échoué. Détails : " + errors.join(" | "));
}

// ================= CRON PROACTIF =================
async function runProactiveCron(env) {
  console.log("Cron Veyra:", new Date().toISOString());
}