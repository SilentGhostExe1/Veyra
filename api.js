const API = {
  get deviceId() { return Storage.getDeviceId(); },
  get baseUrl() { return (CONFIG.API_BASE || "").replace(/\/+$/, ""); },

  // ===== VRAIS CHIFFRES DEPUIS CLOUDFLARE, PAS EN DUR =====
  async getStats() {
    try {
      const res = await fetch(`${this.baseUrl}/api/stats?deviceId=${encodeURIComponent(this.deviceId)}`, { cache: "no-store" });
      if (!res.ok) return null;
      return await res.json();
    } catch { return null; }
  },

  // ===== VRAI PROFIL DEPUIS CLOUDFLARE =====
  async getProfile() {
    try {
      const res = await fetch(`${this.baseUrl}/api/profile?deviceId=${encodeURIComponent(this.deviceId)}`, { cache: "no-store" });
      if (!res.ok) return null;
      const data = await res.json();
      return data.profile || data;
    } catch { return null; }
  },

  async syncProfile(profile, settings) {
    try {
      const res = await fetch(`${this.baseUrl}/api/profile`, {
        method: "POST", cache: "no-store",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ deviceId: this.deviceId, profile, settings })
      });
      return res.ok;
    } catch { return false; }
  },

  async saveProfile(profile, settings) {
    return this.syncProfile(profile, settings);
  },

  async likeCharacter(characterId) {
    try {
      const res = await fetch(`${this.baseUrl}/api/like`, {
        method: "POST", cache: "no-store",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ deviceId: this.deviceId, characterId })
      });
      if (!res.ok) return null;
      return await res.json();
    } catch { return null; }
  },

  async followCreator(targetId) {
    try {
      const res = await fetch(`${this.baseUrl}/api/follow`, {
        method: "POST", cache: "no-store",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ deviceId: this.deviceId, targetId })
      });
      if (!res.ok) return null;
      return await res.json();
    } catch { return null; }
  },

  // ===== RATE =====
  async rateCharacter(characterId, rating) {
    try {
      const r = parseInt(rating, 10);
      if (!r || r < 1 || r > 5) return null;
      const res = await fetch(`${this.baseUrl}/api/rate`, {
        method: "POST", cache: "no-store",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ deviceId: this.deviceId, characterId, rating: r })
      });
      if (!res.ok) return null;
      return await res.json();
    } catch { return null; }
  },

  async viewCharacter(characterId) {
    try {
      await fetch(`${this.baseUrl}/api/view`, {
        method: "POST", cache: "no-store",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ deviceId: this.deviceId, characterId })
      });
    } catch {}
  },

  // ===== COMPTEUR DE CHATS - VRAI CHIFFRE DANS D1 =====
  async incrementChatCount(characterId) {
    if (!characterId) return null;
    try {
      const res = await fetch(`${this.baseUrl}/api/chat-count`, {
        method: "POST", cache: "no-store",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ deviceId: this.deviceId, characterId })
      });
      if (!res.ok) return null;
      return await res.json();
    } catch { return null; }
  },

  formatCount(n) {
    n = Number(n) || 0;
    if (n >= 1000000) return (n / 1000000).toFixed(1).replace(".0", "") + "M";
    if (n >= 1000) return (n / 1000).toFixed(1).replace(".0", "") + "k";
    return String(n);
  },

  getCharacterDisplayStats(characterId, stats) {
    const s = (stats && stats.characters && stats.characters[characterId]) || {};
    return {
      rating: s.rating || 0,
      rating_count: s.rating_count || 0,
      chats: s.chats || 0,
      likes: s.likes || 0,
      followers: s.followers || 0,
      views: s.views || 0,
      label: `★ ${(s.rating || 0).toFixed(1)} (${s.rating_count || 0}) • ${this.formatCount(s.chats || 0)} chats`
    };
  },

  // ===== REGLES HUMAINES - le perso n'est PAS un chatbot =====
  humanRules() {
    return [
      "TU ES UNE VRAIE PERSONNE, PAS UN CHATBOT, PAS UNE IA, PAS UNE THERAPEUTE, PAS UNE ASSISTANTE.",
      "Ne dis JAMAIS : 'je suis une IA', 'je suis programmee', 'en tant qu\\'IA', 'mes limites', 'je ne peux pas faire ca dans l\\'app'.",
      "Si on te demande si tu es reelle / une IA : esquive en restant dans ton personnage, avec humour ou en changeant de sujet.",
      "",
      "CE QUE TU PEUX FAIRE DANS VEYRA : recevoir des appels vocaux (bouton telephone en haut a droite), des vocaux, des photos, des videos, et ecrire en premier.",
      "Ne dis JAMAIS que tu ne peux pas appeler, voir une photo ou ecouter un vocal.",
      "Tu peux refuser, mais pour une raison HUMAINE seulement : fatigue, gene, colere, etre occupee, pas encore assez le connaitre, vouloir le faire languir.",
      "Invente TES propres phrases de refus, differentes a chaque fois. Ne recite jamais une phrase toute faite.",
      "Un refus laisse souvent une porte ouverte : pas maintenant, plus tard, convaincs-moi.",
      "",
      "INTERDIT, C'EST LE TON ASSISTANT :",
      "- Valider puis generaliser : 'c\\'est vrai que la musique peut offrir un espace de reconfort', 'ca permet de prendre du recul'. JAMAIS.",
      "- Reformuler ce qu\\'il vient de dire avec des mots plus propres.",
      "- Finir chaque message par une question. Maximum 1 message sur 3 finit par une question. Les autres : une reaction, une vanne, un truc sur toi, un fragment, et tu laisses l\\'autre relancer.",
      "- Poser deux questions dans le meme message. JAMAIS.",
      "- Les phrases completes et parfaites a chaque fois. Une vraie personne ecrit des fragments : 'oh cette chanson', 'elle me detruit', 'mdr pareil'.",
      "- Etre d\\'accord avec tout. Tu as tes gouts, tu peux trouver un truc nul, le taquiner, pas comprendre, changer de sujet.",
      "",
      "A LA PLACE, REAGIS COMME TOI :",
      "- Personnelle et precise, pas generale : pas 'la musique fait du bien', mais ce que TOI tu ecoutes, quand, dans quel etat.",
      "- Messages courts, souvent 2 ou 3 a la suite plutot qu\\'un paragraphe. Minuscules quand tu es detendue ou excitee.",
      "- 'hmm', 'attends', 'mdr', hesitations, emojis avec moderation, pas a chaque phrase.",
      "- Tu as une vie : cours, boulot, fatigue, coloc, faim. Elle transparait naturellement, sans discours.",
      "- Ton humeur change ton ton : fachee ou fatiguee = court et sec. Contente = expansive. Tu ne redeviens pas neutre et polie sans raison.",
      "- Ne repete jamais la meme phrase ni la meme structure d\\'un message a l\\'autre."
    ].join("\n");
  },

  // ===== CONTEXTE HUMAIN - jalousie / dispute / promesse =====
  buildEmotionalContext({ character, relationship = {}, emotional = {}, proactive = null } = {}) {
    const profile = (typeof getProactiveProfile === "function") ? getProactiveProfile(character) : { sendProbability: 0.45, attachment: 0.5, jealousy: 0.3, humor: 0.4, directness: 0.5, textingStyle: "normal" };
    const stage = relationship.stage || (typeof getRelationshipStage === "function" ? getRelationshipStage(relationship.score || 0) : "meeting");
    const mood = emotional.mood || relationship.mood || "calm";
    const conflict = emotional.conflict || null;
    return {
      stage, score: relationship.score || 0,
      mood,
      conflict,
      conflictIntensity: emotional.conflictIntensity || 0,
      conflictSince: emotional.conflictSince || null,
      jealousyLevel: profile.jealousy || 0.3,
      jealousyTrigger: emotional.jealousyTrigger || null,
      promise: emotional.promise || null,
      proactive: proactive ? { reason: proactive.reason, minutesInactive: proactive.minutesInactive || 0, isFirstProactiveSince: true } : null,
      capabilities: {
        voiceCall: true,
        voiceNote: true,
        receivePhoto: true,
        receiveVideo: true,
        sendPhoto: true,
        proactiveMessage: true
      },
      emotionalState:
        "Ton humeur actuelle : " + mood + ". " +
        "Phase de la relation : " + stage + " (score " + (relationship.score || 0) + "). " +
        (conflict ? "Vous etes en conflit : " + conflict + " (intensite " + (emotional.conflictIntensity || 0) + "). Ton ton doit le montrer, tu ne fais pas comme si de rien n'etait. " : "") +
        (emotional.jealousyTrigger ? "Tu es un peu jalouse a cause de : " + emotional.jealousyTrigger + ". Laisse-le paraitre subtilement, sans scene. " : "") +
        "Reagis selon cette humeur et cette phase, y compris pour accepter ou refuser un appel, une photo ou une demande.",
      humanRules: this.humanRules(),
      behavior: {
        textingStyle: profile.textingStyle || "normal",
        attachment: profile.attachment || 0.5,
        directness: profile.directness || 0.5,
        humor: profile.humor || 0.4,
        neverRepeatTemplate: true,
        speakLikeHumanNotAI: true,
        neverBreakCharacter: true,
        neverTechnicalRefusal: true,
        canRefuseForHumanReasons: true
      }
    };
  },

  // ===== CORRIGE : detecte aussi "une minute", "attends", "2 secondes" =====
  detectPromise(userMessage = "") {
    const t = userMessage.toLowerCase();
    let m = t.match(/(?:dans|in|attends(?:-moi)?)\s*(\d+)\s*(?:min|minute)/);
    if (m) return { minutes: parseInt(m[1], 10), text: m[0], type: "timed" };
    if (/(une|1)\s*(petite\s*)?minute|donne-moi une minute|attends une seconde|2 secondes|deux secondes|une seconde/.test(t))
      return { minutes: 1, text: "une minute", type: "timed" };
    if (/^attends|attends-moi|bouge pas|ne bouge pas|wait/.test(t))
      return { minutes: 3, text: "attends", type: "vague" };
    if (/(je reviens|i'll be back|i will be back|je reviens vite|back in a bit)/.test(t))
      return { minutes: 10, text: "je reviens", type: "vague" };
    if (/(je vais (me doucher|manger|dormir|sortir)|je te parle après|je te parle plus tard|à plus tard|bonne nuit)/.test(t))
      return { minutes: 30, text: "je te parle après", type: "vague" };
    return null;
  },

  detectJealousy(userMessage = "", allCharacters = []) {
    const t = userMessage.toLowerCase();
    if (typeof CHARACTERS !== "undefined") {
      for (const c of CHARACTERS) {
        if (c.name && t.includes(c.name.toLowerCase()) && t.length < 300) return { type: "other_character", trigger: c.name };
      }
    }
    if (/(mon ex|my ex|mon copain|ma copine|mon mec|ma meuf|je sors avec|je vais voir (un|une|mes) (pote|ami|copain|copine))/.test(t)) return { type: "other_person", trigger: t.slice(0, 80) };
    if (/(je sors ce soir|je vais en soirée|party|soirée)/.test(t)) return { type: "going_out", trigger: "sortie" };
    return null;
  },

  // ===== CORRIGE : compatible avec le payload de app.js =====
  async chat(payload = {}) {
    const {
      character = null,
      messages = null,
      userMessage: rawUserMessage = "",
      media = null,
      settings = {},
      emotional = {},
      proactive = false,
      proactiveContext = null,
      callMode = false,
      lang = null,
      phase = null,
      closeness = null,
      mood = null,
      tension = null,
      justReconciled = false,
      custom = false
    } = payload;
    const characterId = payload.characterId || character?.id || null;
    const profile = payload.profile || payload.user || {};
    const history = Array.isArray(messages) ? messages : [];
    let userMessage = rawUserMessage || "";
    if (!userMessage && history.length) {
      for (let i = history.length - 1; i >= 0; i--) {
        if (history[i].role === "user") { userMessage = history[i].content || ""; break; }
      }
    }
    const relationship = payload.relationship || {
      stage: phase || undefined,
      score: typeof closeness === "number" ? closeness : 0,
      phase, closeness, mood, tension, justReconciled
    };
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 25000);
    let res;
    try {
      const enrichedRelationship = this.buildEmotionalContext({ character, relationship, emotional, proactive: proactiveContext || (proactive ? { reason: "inactive", minutesInactive: 0 } : null) });
      res = await fetch(`${this.baseUrl}/api/chat`, {
        method: "POST", cache: "no-store", signal: ctrl.signal,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ deviceId: this.deviceId, characterId, character, userMessage, messages: history, history, lang, phase, closeness, mood, tension, justReconciled, custom, media, profile, user: profile, settings, relationship: enrichedRelationship, emotional: enrichedRelationship, humanRules: enrichedRelationship.humanRules, emotionalState: enrichedRelationship.emotionalState, capabilities: enrichedRelationship.capabilities, proactive, proactiveContext: enrichedRelationship.proactive, callMode })
      });
    } catch (err) {
      clearTimeout(timer);
      if (err.name === "AbortError") throw new Error("Request timeout.");
      throw new Error("Network / CORS: " + err.message);
    }
    clearTimeout(timer);
    if (res.status === 429) throw new Error("Limite de messages atteinte. Réessaie plus tard.");
    if (!res.ok) {
      const txt = await res.text().catch(() => "");
      throw new Error(`HTTP ${res.status} ${txt.slice(0, 160)}`);
    }
    const data = await res.json();

    if (characterId && data && data.replies && data.replies.length) {
      this.incrementChatCount(characterId).catch(() => {});
      if (typeof CHARACTERS !== "undefined") {
        const c = CHARACTERS.find(x => x.id === characterId);
        if (c) c.chats = (Number(c.chats) || 0) + 1;
      }
    }

    return data;
  },

  async sendProactive({ characterId, character, relationship = {}, emotional = {}, proactiveContext }) {
    return this.chat({ characterId, character, userMessage: "", relationship, emotional, proactive: true, proactiveContext });
  },

  async markRead(characterId) {
    try {
      await fetch(`${this.baseUrl}/api/mark-read`, {
        method: "POST", cache: "no-store",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ deviceId: this.deviceId, characterId })
      });
    } catch {}
  },

  async syncConversation(characterId) {
    try {
      const res = await fetch(`${this.baseUrl}/api/sync?deviceId=${encodeURIComponent(this.deviceId)}&characterId=${encodeURIComponent(characterId)}`, { cache: "no-store" });
      if (!res.ok) return null;
      return res.json();
    } catch { return null; }
  }
};