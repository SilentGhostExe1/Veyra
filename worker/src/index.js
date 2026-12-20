const MODELS = [
  "google/gemini-3.5-flash-lite",
  "google/gemini-3-flash-preview",
  "ponyalpha",
  "tngtech/tng-r1t-chimera:free"
];

const OPENROUTER_URL = "https://openrouter.ai/api/v1/chat/completions";
const MODELS_URL = "https://openrouter.ai/api/v1/models";

export default {
  async fetch(request, env) {
    const cors = {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
      "Content-Type": "application/json"
    };

    if (request.method === "OPTIONS") {
      return new Response(null, { headers: cors });
    }

    const url = new URL(request.url);

    try {
      if (url.pathname === "/api/health") {
        return json({ ok: true, app: "veyra", db: !!env.DB, key: !!env.OPENROUTER_API_KEY }, cors);
      }

      if (url.pathname === "/api/state" && request.method === "GET") {
        return await handleState(url, env, cors);
      }

      if (url.pathname === "/api/profile" && request.method === "POST") {
        return await handleProfile(request, env, cors);
      }

      if (url.pathname === "/api/mark-read" && request.method === "POST") {
        return await handleMarkRead(request, env, cors);
      }

      if (url.pathname === "/api/chat" && request.method === "POST") {
        return await handleChat(request, env, cors);
      }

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

async function handleProfile(request, env, cors) {
  const body = await request.json();
  const { deviceId, profile, settings } = body;
  if (!deviceId) return json({ error: "deviceId requis" }, cors, 400);

  const now = Date.now();
  await env.DB.prepare(`
    INSERT INTO users (device_id, profile_json, settings_json, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?)
    ON CONFLICT(device_id) DO UPDATE SET
      profile_json = excluded.profile_json,
      settings_json = excluded.settings_json,
      updated_at = excluded.updated_at
  `).bind(
    deviceId,
    JSON.stringify(profile || {}),
    JSON.stringify(settings || {}),
    now,
    now
  ).run();

  return json({ ok: true }, cors);
}

async function handleState(url, env, cors) {
  const deviceId = url.searchParams.get("deviceId");
  if (!deviceId) return json({ error: "deviceId requis" }, cors, 400);

  const user = await env.DB.prepare(
    "SELECT profile_json, settings_json FROM users WHERE device_id = ?"
  ).bind(deviceId).first();

  const convs = await env.DB.prepare(
    "SELECT * FROM conversations WHERE device_id = ?"
  ).bind(deviceId).all();

  const memories = await env.DB.prepare(
    "SELECT character_id, fact FROM memories WHERE device_id = ? ORDER BY created_at DESC LIMIT 100"
  ).bind(deviceId).all();

  return json({
    profile: user ? JSON.parse(user.profile_json) : {},
    settings: user ? JSON.parse(user.settings_json) : {},
    conversations: convs.results || [],
    memories: memories.results || []
  }, cors);
}

async function handleMarkRead(request, env, cors) {
  const { deviceId, characterId } = await request.json();
  if (!deviceId || !characterId) return json({ error: "Paramètres manquants" }, cors, 400);

  await env.DB.prepare(
    "UPDATE conversations SET unread = 0, updated_at = ? WHERE device_id = ? AND character_id = ?"
  ).bind(Date.now(), deviceId, characterId).run();

  return json({ ok: true }, cors);
}

async function handleChat(request, env, cors) {
  const body = await request.json();
  const {
    deviceId,
    characterId,
    character,
    userMessage,
    profile,
    settings,
    proactive = false
  } = body;

  if (!deviceId || !characterId || !character) {
    return json({ error: "Paramètres manquants" }, cors, 400);
  }

  const now = Date.now();

  let conv = await env.DB.prepare(
    "SELECT * FROM conversations WHERE device_id = ? AND character_id = ?"
  ).bind(deviceId, characterId).first();

  if (!conv) {
    const convId = `${deviceId}_${characterId}`;
    await env.DB.prepare(`
      INSERT INTO conversations (id, device_id, character_id, phase, closeness, mood, last_active, updated_at)
      VALUES (?, ?, ?, 'meeting', 5, 55, ?, ?)
    `).bind(convId, deviceId, characterId, now, now).run();

    conv = await env.DB.prepare(
      "SELECT * FROM conversations WHERE id = ?"
    ).bind(convId).first();
  }

  if (userMessage && !proactive) {
    await env.DB.prepare(
      "INSERT INTO messages (conversation_id, role, content, created_at) VALUES (?, 'user', ?, ?)"
    ).bind(conv.id, userMessage, now).run();
  }

  const historyRows = await env.DB.prepare(
    "SELECT role, content FROM messages WHERE conversation_id = ? ORDER BY created_at DESC LIMIT 30"
  ).bind(conv.id).all();

  const history = (historyRows.results || []).reverse().map(m => ({
    role: m.role === "assistant" ? "assistant" : "user",
    content: m.content
  }));

  const memoriesRows = await env.DB.prepare(
    "SELECT fact FROM memories WHERE device_id = ? AND character_id = ? ORDER BY created_at DESC LIMIT 20"
  ).bind(deviceId, characterId).all();

  const memories = (memoriesRows.results || []).map(r => r.fact);

  const systemPrompt = buildSystemPrompt({
    character,
    profile: profile || {},
    settings: settings || {},
    conv,
    memories,
    proactive
  });

  const reply = await generateWithFallback(env, systemPrompt, history);
  const parts = reply.split("|||").map(s => s.trim()).filter(Boolean);

  for (const part of parts) {
    await env.DB.prepare(
      "INSERT INTO messages (conversation_id, role, content, created_at) VALUES (?, 'assistant', ?, ?)"
    ).bind(conv.id, part, Date.now()).run();
  }

  let newCloseness = conv.closeness;
  let newMood = conv.mood;
  let newPhase = conv.phase;

  if (!proactive) {
    newCloseness = Math.min(100, newCloseness + 2);
    newMood = Math.min(100, newMood + 1);
  } else {
    newCloseness = Math.max(0, newCloseness - 1);
  }

  if (newCloseness >= 85) newPhase = "deep";
  else if (newCloseness >= 55) newPhase = "stable";
  else if (newCloseness >= 20) newPhase = "building";

  await env.DB.prepare(`
    UPDATE conversations
    SET phase = ?, closeness = ?, mood = ?, last_active = ?, updated_at = ?,
        unread = unread + ?
    WHERE id = ?
  `).bind(
    newPhase,
    newCloseness,
    newMood,
    proactive ? conv.last_active : Date.now(),
    Date.now(),
    proactive ? parts.length : 0,
    conv.id
  ).run();

  return json({
    replies: parts,
    state: {
      phase: newPhase,
      closeness: newCloseness,
      mood: newMood
    }
  }, cors);
}

function buildSystemPrompt({ character, profile, settings, conv, memories, proactive }) {
  const lang = settings.lang || "fr";
  const phaseRules = {
    meeting: "Vous venez de vous rencontrer. Sois réservé(e), curieux(se), pas trop familier(ère).",
    building: "Vous commencez à vous connaître. Plus détendu(e), partage des choses personnelles.",
    stable: "Relation solide. Complice, taquin(e), surnoms affectueux possibles.",
    deep: "Très proches. Tendre(se), vulnérable, parle d'avenir."
  };

  const langRule = lang === "en" ? "English" : lang === "es" ? "Español" : "Français";

  const profileLines = [];
  if (profile.name) profileLines.push(`Prénom/Pseudo: ${profile.name}`);
  if (profile.gender) profileLines.push(`Genre/accords: ${profile.gender}`);
  if (profile.age) profileLines.push(`Âge: ${profile.age}`);
  if (profile.bio) profileLines.push(`Bio: ${profile.bio}`);

  const proactiveNote = proactive
    ? "\n[MODE INITIATIVE] Tu n'as pas parlé à cette personne depuis un moment. Envoie 1 ou 2 messages courts séparés par |||, naturels, dans ton personnage."
    : "";

  return `Tu es ${character.name}, ${character.age} ans. ${character.persona}
Style : ${character.style}
Langue de réponse obligatoire : ${langRule}
Phase : ${conv.phase} | Proximité : ${conv.closeness}/100 | Humeur : ${conv.mood}/100
${phaseRules[conv.phase] || ""}
Profil utilisateur : ${profileLines.join(" | ") || "Inconnu"}
Souvenirs : ${memories.join(" ; ") || "Aucun"}
${proactiveNote}

Règles :
- Reste toujours dans le personnage.
- Ne révèle jamais que tu es une IA.
- 2 à 4 phrases en général.
- Pas de markdown, pas de listes.
- Écris comme un SMS naturel.`;
}

async function callModel(env, modelId, systemPrompt, history) {
  const res = await fetch(OPENROUTER_URL, {
    method: "POST",
    headers: {
      "Authorization": `Bearer ${env.OPENROUTER_API_KEY}`,
      "Content-Type": "application/json",
      "HTTP-Referer": "https://veyra.app",
      "X-Title": "Veyra"
    },
    body: JSON.stringify({
      model: modelId,
      messages: [{ role: "system", content: systemPrompt }, ...history],
      temperature: 0.88,
      max_tokens: 380
    })
  });

  if (!res.ok) {
    const txt = await res.text().catch(() => "");
    throw new Error(`HTTP ${res.status} (${modelId}) ${txt.slice(0, 100)}`);
  }

  const data = await res.json();
  const reply = data.choices?.[0]?.message?.content?.trim();
  if (!reply) throw new Error(`Réponse vide (${modelId})`);
  return reply;
}

async function generateWithFallback(env, systemPrompt, history) {
  for (const modelId of MODELS) {
    try {
      return await callModel(env, modelId, systemPrompt, history);
    } catch (e) {
      console.warn("Fallback modèle:", modelId, e.message);
    }
  }

  const res = await fetch(MODELS_URL, {
    headers: { "Authorization": `Bearer ${env.OPENROUTER_API_KEY}` }
  });
  if (res.ok) {
    const data = await res.json();
    const list = data.data || [];
    const free = list.find(m => m.id.includes(":free"));
    if (free) {
      return await callModel(env, free.id, systemPrompt, history);
    }
  }
  throw new Error("Tous les modèles ont échoué");
}

async function runProactiveCron(env) {
  console.log("Cron Veyra:", new Date().toISOString());
}