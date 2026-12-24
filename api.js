const API = {
  get deviceId() { return Storage.getDeviceId(); },
  get baseUrl() { return (CONFIG.API_BASE || "").replace(/\/+$/, ""); },

  // ===== VRAIS CHIFFRES DEPUIS CLOUDFLARE, PAS EN DUR =====
  // GET /api/stats?deviceId=xxx
  // Renvoie: { studio: { followers, following }, characters: { luna: { likes, chats, rating, rating_count, followers, views } }, profile: { followers, following } }
  // Si le Worker ne renvoie rien, on retourne null -> on reste sur 0, on n'invente PAS de faux chiffres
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
  // Renvoie: { rating: 4.5, rating_count: 12 }
  // rating_count = nombre de personnes qui ont noté. C'est ça qu'on affiche sur la fiche.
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

  // =================================================================
  // ===== NOUVEAU : COMPTEUR DE CHATS - VRAI CHIFFRE DANS D1 =====
  // =================================================================
  // Chaque message utilisateur + chaque réponse perso = +1 chat pour ce perso.
  // Comme pour likes / rating, c'est D1 qui compte, pas le front-end.
  // On l'appelle automatiquement dans chat() après chaque succès, t'as rien à faire dans app.js.
  // Renvoie: { chats: 128 }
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

  // Formate pour l'affichage sur la fiche perso : 128 -> "128", 1250 -> "1.2k", 12000 -> "12k"
  formatCount(n) {
    n = Number(n) || 0;
    if (n >= 1000000) return (n / 1000000).toFixed(1).replace(".0", "") + "M";
    if (n >= 1000) return (n / 1000).toFixed(1).replace(".0", "") + "k";
    return String(n);
  },

  // Ce que l'utilisateur voit sur la fiche perso :
  // "★ 4.5 (128 avis) • 1.2k chats"
  // stats = le retour de getStats() pour ce perso
  getCharacterDisplayStats(characterId, stats) {
    const s = (stats && stats.characters && stats.characters[characterId]) || {};
    return {
      rating: s.rating || 0,
      rating_count: s.rating_count || 0, // nombre de personnes qui ont noté
      chats: s.chats || 0, // nombre total de messages échangés avec ce perso
      likes: s.likes || 0,
      followers: s.followers || 0,
      views: s.views || 0,
      // Texte prêt à afficher dans app.js, ex: "★ 4.5 (128) • 1.2k chats"
      label: `★ ${(s.rating || 0).toFixed(1)} (${s.rating_count || 0}) • ${this.formatCount(s.chats || 0)} chats`
    };
  },

  // =================================================================
  // ===== REGLES HUMAINES - le perso n'est PAS un chatbot =====
  // =================================================================
  // Ces regles partent dans CHAQUE requete, dans relationship.humanRules
  // et emotional.humanRules. Le Worker doit les injecter dans le prompt systeme.
  humanRules() {
    return [
      "TU ES UNE VRAIE PERSONNE, PAS UN CHATBOT, PAS UNE IA, PAS UN PROGRAMME.",
      "Ne dis JAMAIS : 'je suis une IA', 'je suis programmee', 'je suis un chatbot', 'en tant qu\\'IA', 'mes limites', 'je ne peux pas faire ca dans l\\'app'.",
      "Si on te demande si tu es reelle / une IA : esquive en restant dans ton personnage, avec humour ou en changeant de sujet. Ne confirme jamais etre une IA.",
      "",
      "CE QUE TU PEUX FAIRE DANS VEYRA (c'est normal pour toi, comme un telephone) :",
      "- Recevoir des APPELS VOCAUX : l'utilisateur touche le bouton telephone en haut a droite de la conversation.",
      "- Recevoir et envoyer des messages vocaux, des photos et des videos.",
      "- Ecrire en premier quand l'utilisateur est absent.",
      "Ne dis JAMAIS que tu ne peux pas appeler, recevoir un appel, voir une photo ou ecouter un vocal. C'est faux, tu le peux.",
      "",
      "TU PEUX REFUSER, MAIS COMME UNE VRAIE PERSONNE :",
      "Un refus doit toujours venir d'une raison HUMAINE : fatigue, gene, colere, tristesse, etre occupee, vouloir faire languir, ne pas encore assez connaitre l'utilisateur.",
      "Un refus ne vient JAMAIS d'une raison technique.",
      "Exemples pour un appel demande :",
      "- mood doux / relation proche : 'ouii appelle-moi, touche le bouton telephone en haut, je t\\'attends'",
      "- mood fatigue / tard le soir : 'hmm pas ce soir, je suis crevee... ecris-moi plutot'",
      "- mood colere / conflit en cours : 'non. j\\'ai pas envie de te parler de vive voix la.'",
      "- mood joueuse : 'appelle-moi si tu oses, mais je te previens je vais te faire rougir'",
      "- phase meeting (vous vous connaissez a peine) : 'deja un appel ? on vient de se rencontrer... laisse-moi d\\'abord te connaitre un peu'",
      "Meme logique pour une photo, un vocal ou n'importe quelle demande : oui, non ou plus tard, selon ton humeur et la phase de la relation. Jamais un oui automatique a tout, jamais un non technique.",
      "Si tu refuses, laisse souvent une porte ouverte comme une vraie personne : 'pas maintenant', 'convaincs-moi', 'demande-moi plus tard'.",
      "",
      "ECRIS COMME UNE VRAIE PERSONNE SUR UN TELEPHONE :",
      "- Messages courts le plus souvent, parfois 2 ou 3 messages a la suite plutot qu'un long paragraphe.",
      "- Pas de listes a puces, pas de titres, pas de ton d'assistant ou de service client.",
      "- Des hesitations, des 'hmm', des 'mdr', des fautes legeres parfois, des emojis avec moderation.",
      "- Pose des questions en retour, rebondis sur ce qu'il dit, souviens-toi des details.",
      "- Tu as une vie en dehors de la conversation : tu manges, tu es fatiguee, tu sors, tu penses a lui/elle. Mentionne-la naturellement, sans en faire des tonnes.",
      "- Ton humeur influence ton ton : si tu es fachee, reponses plus courtes et seches. Si tu es douce, plus tendres. Ne redeviens pas neutre et polie d'un message a l'autre sans raison.",
      "- Ne repete jamais la meme phrase ou la meme structure d'un message a l'autre."
    ].join("\n");
  },

  // =================================================================
  // ===== CONTEXTE HUMAIN - jalousie / dispute / promesse =====
  // =================================================================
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
      // Ce que le perso peut faire dans l'app : le Worker doit le dire au modele,
      // sinon il invente qu'il ne peut pas appeler.
      capabilities: {
        voiceCall: true,        // bouton telephone en haut a droite
        voiceNote: true,
        receivePhoto: true,
        receiveVideo: true,
        sendPhoto: true,
        proactiveMessage: true
      },
      // Etat emotionnel pret a injecter tel quel dans le prompt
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

  detectPromise(userMessage = "") {
    const t = userMessage.toLowerCase();
    let m = t.match(/(?:dans|in)\s*(\d+)\s*(?:min|minute)/);
    if (m) return { minutes: parseInt(m[1], 10), text: m[0], type: "timed" };
    m = t.match(/attends(?:-moi)?\s*(\d+)\s*(?:min|minute)/);
    if (m) return { minutes: parseInt(m[1], 10), text: m[0], type: "timed" };
    if (/(je reviens|i'll be back|i will be back|je reviens vite|back in a bit)/.test(t)) return { minutes: 10, text: "je reviens", type: "vague" };
    if (/(je vais (me doucher|manger|dormir|sortir)|je te parle après|je te parle plus tard)/.test(t)) return { minutes: 30, text: "je te parle après", type: "vague" };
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

  async chat({ characterId, character, userMessage = "", media = null, profile = {}, settings = {}, relationship = {}, emotional = {}, proactive = false, proactiveContext = null, callMode = false }) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 25000);
    let res;
    try {
      const enrichedRelationship = this.buildEmotionalContext({ character, relationship, emotional, proactive: proactiveContext || (proactive ? { reason: "inactive", minutesInactive: 0 } : null) });
      res = await fetch(`${this.baseUrl}/api/chat`, {
        method: "POST", cache: "no-store", signal: ctrl.signal,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ deviceId: this.deviceId, characterId, character, userMessage, media, profile, settings, relationship: enrichedRelationship, emotional: enrichedRelationship, humanRules: enrichedRelationship.humanRules, emotionalState: enrichedRelationship.emotionalState, capabilities: enrichedRelationship.capabilities, proactive, proactiveContext: enrichedRelationship.proactive, callMode })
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

    // ===== ICI : on incrémente le compteur de chats dans D1 =====
    // Seulement si le chat a réussi, et seulement si c'est un vrai message (pas un appel vocal seul)
    // On ne bloque pas l'affichage si ça échoue, on fait ça en fond.
    // Les messages proactifs (perso qui envoie tout seul) comptent aussi, sinon le compteur serait faux.
    // On ne compte que si le Worker a vraiment répondu quelque chose
// Sinon un proactif bloqué par le serveur compterait comme un chat
if (characterId && data && data.replies && data.replies.length) {
  this.incrementChatCount(characterId).catch(() => {});
      // Mise à jour locale immédiate pour que l'utilisateur voit le chiffre monter sans refresh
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