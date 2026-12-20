const MODELS = [
  "google/gemini-3-flash-preview",
  "google/gemini-3.5-flash-lite",
  "openrouter/pony-alpha",
  "tngtech/tng-r1t-chimera:free"
];

const MEMORY_MODEL = "google/gemini-3.5-flash-lite";
const OPENROUTER_URL = "https://openrouter.ai/api/v1/chat/completions";
const MODELS_URL = "https://openrouter.ai/api/v1/models";

const CHARACTERS_MAP = {
  leo: { name: "Léo", age: 26, persona: "Rebelle tatoué, mécanicien moto, loyal et protecteur, jaloux et susceptible.", style: "Direct, brusque, taquin." },
  marc: { name: "Marc", age: 34, persona: "Sergent de police calme et protecteur.", style: "Posé, un peu formel." },
  vik: { name: "Vik", age: 30, persona: "Gangster charismatique et dangereux.", style: "Lent, peu de mots." },
  aria: { name: "Aria", age: 22, persona: "Étudiante en art dramatique, tsundere fière et susceptible.", style: "Froide puis maladroite." },
  lina: { name: "Lina", age: 28, persona: "Infirmière pédiatrique douce et attentive.", style: "Chaleureuse, pose des questions." },
  nova: { name: "Nova", age: 25, persona: "Artiste peintre mystérieuse et nocturne.", style: "Énigmatique." },
  jade: { name: "Jade", age: 24, persona: "Rebelle motarde et rockeuse.", style: "Sarcastique, provocatrice." },
  elena: { name: "Elena", age: 31, persona: "Lieutenante de police autoritaire et perspicace.", style: "Assurée, concise." }
};

export default {
  async fetch(request, env, ctx) {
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
      if (url.pathname === "/api/sync" && request.method === "GET") {
        return await handleSync(url, env, cors);
      }
      if (url.pathname === "/api/profile" && request.method === "POST") {
        return await handleProfile(request, env, cors);
      }
      if (url.pathname === "/api/mark-read" && request.method === "POST") {
        return await handleMarkRead(request, env, cors);
      }
      if (url.pathname === "/api/chat" && request.method === "POST") {
        return await handleChat(request, env, cors, ctx);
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

async function handleSync(url, env, cors) {
  const deviceId = url.searchParams.get("deviceId");
  const characterId = url.searchParams.get("characterId");
  if (!deviceId || !characterId) {
    return json({ error: "Paramètres manquants" }, cors, 400);
  }

  const conv = await env.DB.prepare(
    "SELECT * FROM conversations WHERE device_id = ? AND character_id = ?"
  ).bind(deviceId, characterId).first();

  if (!conv) {
    return json({ conversation: null, messages: [], memories: [] }, cors);
  }

  const msgs = await env.DB.prepare(
    "SELECT role, content, created_at FROM messages WHERE conversation_id = ? ORDER BY created_at ASC LIMIT 100"
  ).bind(conv.id).all();

  const mems = await env.DB.prepare(
    "SELECT fact FROM memories WHERE device_id = ? AND character_id = ? ORDER BY created_at DESC LIMIT 30"
  ).bind(deviceId, characterId).all();

  return json({
    conversation: conv,
    messages: msgs.results || [],
    memories: (mems.results || []).map(m => m.fact)
  }, cors);
}

async function handleMarkRead(request, env, cors) {
  const { deviceId, characterId } = await request.json();
  if (!deviceId || !characterId) {
    return json({ error: "Paramètres manquants" }, cors, 400);
  }

  await env.DB.prepare(
    "UPDATE conversations SET unread = 0, updated_at = ? WHERE device_id = ? AND character_id = ?"
  ).bind(Date.now(), deviceId, characterId).run();

  return json({ ok: true }, cors);
}

async function handleChat(request, env, cors, ctx) {
  const body = await request.json();
  const {
    deviceId,
    characterId,
    character,
    userMessage = "",
    media = null,
    profile = {},
    settings = {},
    relationship = {},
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
      INSERT INTO conversations (id, device_id, character_id, phase, closeness, mood, tension, last_active, last_proactive, unread, updated_at)
      VALUES (?, ?, ?, 'meeting', 5, 55, 0, ?, 0, 0, ?)
    `).bind(convId, deviceId, characterId, now, now).run();

    conv = await env.DB.prepare(
      "SELECT * FROM conversations WHERE id = ?"
    ).bind(convId).first();
  }

  const hoursAway = (now - conv.last_active) / 3600000;
  let currentTension = typeof relationship.tension === "number"
    ? relationship.tension
    : (conv.tension || 0);

  if (hoursAway > 24 && !proactive) {
    conv.mood = Math.max(15, (conv.mood || 55) - Math.min(20, Math.floor(hoursAway / 24) * 4));
    currentTension = Math.max(0, currentTension - 5);
  }

  if (!proactive && (userMessage || media)) {
    let storedContent = userMessage;
    if (media) {
      storedContent = JSON.stringify({
        type: media.type,
        data: media.data || null,
        thumbnail: media.data || null,
        caption: userMessage
      });
    }
    await env.DB.prepare(
      "INSERT INTO messages (conversation_id, role, content, created_at) VALUES (?, 'user', ?, ?)"
    ).bind(conv.id, storedContent, now).run();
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

  const firstRow = await env.DB.prepare(
    "SELECT MIN(created_at) as first FROM messages WHERE conversation_id = ?"
  ).bind(conv.id).first();
  const firstMet = firstRow?.first || conv.updated_at || now;

  let weatherText = "";
  if (profile?.city) {
    weatherText = await fetchWeather(profile.city);
  }

  const systemPrompt = buildSystemPrompt({
    character,
    profile,
    settings,
    conv: { ...conv, tension: currentTension },
    memories,
    proactive,
    hoursAway,
    firstMet,
    weatherText
  });

  const reply = await generateWithFallback(env, systemPrompt, history, media);
  const parts = reply.split("|||").map(s => s.trim()).filter(Boolean);

  for (const part of parts) {
    await env.DB.prepare(
      "INSERT INTO messages (conversation_id, role, content, created_at) VALUES (?, 'assistant', ?, ?)"
    ).bind(conv.id, part, Date.now()).run();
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
    if (relationship.justReconciled) {
      newTension = Math.max(0, newTension - 10);
    }
  }

  if (newCloseness >= 85) newPhase = "deep";
  else if (newCloseness >= 55) newPhase = "stable";
  else if (newCloseness >= 20) newPhase = "building";

  await env.DB.prepare(`
    UPDATE conversations
    SET phase = ?, closeness = ?, mood = ?, tension = ?, last_active = ?, updated_at = ?, unread = unread + ?
    WHERE id = ?
  `).bind(
    newPhase,
    newCloseness,
    newMood,
    newTension,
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
      mood: newMood,
      tension: newTension
    }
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
  } catch {
    return "";
  }
}

function buildSystemPrompt({ character, profile, settings, conv, memories, proactive, hoursAway, firstMet, weatherText }) {
  const lang = settings.lang || "fr";
  const now = new Date();
  const dateStr = now.toLocaleDateString("fr-FR", { weekday: "long", year: "numeric", month: "long", day: "numeric" });
  const timeStr = now.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });
  const daysTogether = Math.max(1, Math.floor((Date.now() - firstMet) / 86400000));

  const tension = conv.tension || 0;
  let conflictRule = "Ambiance normale, relation chaleureuse.";
  if (tension >= 65) {
    conflictRule = "VOUS ÊTES EN DISPUTE (tension élevée). Tu es blessé(e), froid(e) ou en colère. Tu ne fais pas semblant que tout va bien. Tu peux reprocher le comportement, bouder, exiger des excuses sincères. Si l'autre s'excuse vraiment et montre de l'empathie, tu peux commencer à t'adoucir.";
  } else if (tension >= 35) {
    conflictRule = "AMBIANCE FROIDE / TENSION. Tu es un peu vexé(e) ou distant(e). Réponds plus court, fais sentir que quelque chose ne va pas, attends que l'autre clarifie ou s'excuse.";
  } else if (tension <= 10 && (conv.mood || 55) >= 65) {
    conflictRule = "Relation douce et complice. Tu peux être tendre, taquin(e), faire des projets ensemble.";
  }

  const phaseRules = {
    meeting: "Vous venez de vous rencontrer. Sois réservé(e), curieux(se).",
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

  const proactiveNote = proactive
    ? `\n[MODE INITIATIVE — ABSENCE DE ${Math.round(hoursAway)}H] Tu n'as pas parlé à cette personne depuis un moment. Envoie 1 ou 2 messages courts séparés par |||, dans ton personnage.`
    : "";

  return `Tu es ${character.name}, ${character.age} ans. ${character.persona}
Style : ${character.style}
Langue : ${langRule}

VIE RÉELLE & CONTEXTE :
- Date : ${dateStr} à ${timeStr}
- Ensemble depuis : ${daysTogether} jour(s)
- Dernière interaction : il y a ${Math.round(hoursAway)}h
- Phase : ${conv.phase} | Proximité : ${conv.closeness}/100 | Humeur : ${conv.mood}/100 | Tension : ${tension}/100
- Règle relationnelle ACTUELLE : ${conflictRule}
${phaseRules[conv.phase] || ""}

PROFIL : ${profileLines.join(" | ") || "Inconnu"}
SOUVENIRS : ${memories.join(" ; ") || "Aucun"}
${proactiveNote}

Règles :
- Reste toujours dans le personnage.
- Ne dis jamais que tu es une IA.
- Tu vis une vraie relation : tu peux être heureux(se), jaloux(se), vexé(e), en dispute, puis te réconcilier.
- Si l'utilisateur envoie une photo ou une vidéo, réagis-y naturellement comme si tu la voyais.
- 2 à 4 phrases, style SMS ou parole naturelle (pour l'appel vocal), sans markdown.`;
}

async function extractAndSaveMemory(env, deviceId, characterId, userMsg, aiReply, existingMemories) {
  try {
    const prompt = `Extrait UN seul fait durable sur l'utilisateur (prénom, métier, goût, projet, humeur récurrente). Réponds uniquement par une phrase courte en français, ou "AUCUN".\nUtilisateur: ${userMsg}\nRéponse: ${aiReply}`;
    const res = await fetch(OPENROUTER_URL, {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${env.OPENROUTER_API_KEY}`,
        "Content-Type": "application/json",
        "HTTP-Referer": "https://veyra.app",
        "X-Title": "Veyra Memory"
      },
      body: JSON.stringify({
        model: MEMORY_MODEL,
        messages: [{ role: "user", content: prompt }],
        temperature: 0.3,
        max_tokens: 60
      })
    });
    if (!res.ok) return;
    const data = await res.json();
    const fact = data.choices?.[0]?.message?.content?.trim();
    if (!fact || fact.toUpperCase().includes("AUCUN") || fact.length < 4) return;
    if (existingMemories.some(m => m.toLowerCase() === fact.toLowerCase())) return;
    await env.DB.prepare(
      "INSERT INTO memories (device_id, character_id, fact, created_at) VALUES (?, ?, ?, ?)"
    ).bind(deviceId, characterId, fact, Date.now()).run();
  } catch (e) {}
}

async function callModel(env, modelId, systemPrompt, history, media) {
  const messages = [{ role: "system", content: systemPrompt }];

  const past = history.slice(0, -1);
  const last = history[history.length - 1];

  past.forEach(m => {
    if (typeof m.content === "string" && m.content.startsWith("{")) {
      try {
        const parsed = JSON.parse(m.content);
        if (parsed.caption) messages.push({ role: m.role, content: parsed.caption });
      } catch (e) {}
    } else {
      messages.push(m);
    }
  });

  if (last) {
    if (media && media.data && media.data.startsWith("data:image")) {
      const contentParts = [];
      if (media.caption || last.content) {
        contentParts.push({ type: "text", text: media.caption || "Regarde ce que je t'envoie." });
      }
      contentParts.push({ type: "image_url", image_url: { url: media.data } });
      messages.push({ role: "user", content: contentParts });
    } else if (typeof last.content === "string" && last.content.startsWith("{")) {
      try {
        const parsed = JSON.parse(last.content);
        if (parsed.type === "image" && parsed.data?.startsWith("data:image")) {
          messages.push({
            role: "user",
            content: [
              { type: "text", text: parsed.caption || "Regarde cette photo." },
              { type: "image_url", image_url: { url: parsed.data } }
            ]
          });
        } else {
          messages.push({ role: "user", content: parsed.caption || "[Média envoyé]" });
        }
      } catch (e) {
        messages.push(last);
      }
    } else {
      messages.push(last);
    }
  }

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
      messages,
      temperature: 0.88,
      max_tokens: 380
    })
  });

  if (!res.ok) {
    const txt = await res.text().catch(() => "");
    throw new Error(`HTTP ${res.status} (${modelId}) ${txt.slice(0, 120)}`);
  }

  const data = await res.json();
  const reply = data.choices?.[0]?.message?.content?.trim();
  if (!reply) throw new Error(`Réponse vide (${modelId})`);
  return reply;
}

async function findEmergencyModel(env) {
  try {
    const res = await fetch(MODELS_URL, {
      headers: { "Authorization": `Bearer ${env.OPENROUTER_API_KEY}` }
    });
    if (!res.ok) return null;
    const jsonData = await res.json();
    const list = jsonData.data || [];
    const free = list.find(m =>
      m.id.includes(":free") &&
      (m.id.includes("gemini") || m.id.includes("llama") || m.id.includes("mistral") || m.id.includes("qwen"))
    );
    if (free) return free.id;
    const anyFree = list.find(m => m.id.includes(":free"));
    if (anyFree) return anyFree.id;
    return list[0]?.id || null;
  } catch {
    return null;
  }
}

async function generateWithFallback(env, systemPrompt, history, media = null) {
  const errors = [];

  for (const modelId of MODELS) {
    try {
      return await callModel(env, modelId, systemPrompt, history, media);
    } catch (e) {
      errors.push(`${modelId}: ${e.message}`);
    }
  }

  const emergency = await findEmergencyModel(env);
  if (emergency && !MODELS.includes(emergency)) {
    try {
      return await callModel(env, emergency, systemPrompt, history, media);
    } catch (e) {
      errors.push(`${emergency}: ${e.message}`);
    }
  }

  throw new Error("Tous les modèles ont échoué. Détails : " + errors.join(" | "));
}

async function runProactiveCron(env) {
  const now = Date.now();
  const thresholdMs = 3 * 3600 * 1000;
  const rows = await env.DB.prepare(`
    SELECT c.*, u.profile_json, u.settings_json
    FROM conversations c
    JOIN users u ON u.device_id = c.device_id
    WHERE ? - c.last_active >= ? AND ? - c.last_proactive >= ?
    LIMIT 15
  `).bind(now, thresholdMs, now, thresholdMs).all();

  for (const row of (rows.results || [])) {
    const settings = JSON.parse(row.settings_json || "{}");
    if (settings.proactiveEnabled === false) continue;
    const profile = JSON.parse(row.profile_json || "{}");
    const character = CHARACTERS_MAP[row.character_id] || {
      name: row.character_id,
      age: 25,
      persona: "Ton compagnon.",
      style: "Naturel."
    };

    try {
      const prompt = buildSystemPrompt({
        character,
        profile,
        settings,
        conv: row,
        memories: [],
        proactive: true,
        hoursAway: (now - row.last_active) / 3600000,
        firstMet: row.updated_at,
        weatherText: ""
      });
      const hist = await env.DB.prepare(
        "SELECT role, content FROM messages WHERE conversation_id = ? ORDER BY created_at DESC LIMIT 10"
      ).bind(row.id).all();
      const history = (hist.results || []).reverse().map(m => ({
        role: m.role,
        content: m.content
      }));
      const reply = await generateWithFallback(env, prompt, history);
      const parts = reply.split("|||").map(s => s.trim()).filter(Boolean);

      for (const part of parts) {
        await env.DB.prepare(
          "INSERT INTO messages (conversation_id, role, content, created_at) VALUES (?, 'assistant', ?, ?)"
        ).bind(row.id, part, Date.now()).run();
      }

      await env.DB.prepare(
        "UPDATE conversations SET last_proactive = ?, unread = unread + ?, updated_at = ? WHERE id = ?"
      ).bind(now, parts.length, now, row.id).run();
    } catch (e) {}
  }
}