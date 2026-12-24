const STORAGE_KEY = "veyra_frontend_v3";
const DEVICE_KEY = "veyra_device_id";

const Storage = {
  getDeviceId() {
    let id = localStorage.getItem(DEVICE_KEY);
    if (!id) {
      id = "dev_" + Math.random().toString(36).slice(2) + Date.now().toString(36);
      localStorage.setItem(DEVICE_KEY, id);
    }
    return id;
  },
  detectTimezone() {
    try { return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC"; }
    catch { return "UTC"; }
  },
  defaultState() {
    return {
      settings: { lang: "fr", proactiveEnabled: false, absenceThresholdHours: 3 },
      userProfile: {
        name: "", handle: "", avatar: "", gender: "", age: "", city: "",
        timezone: this.detectTimezone(), bio: "",
        followers: 0, following: 0,
        isPro: false, subscription: "free", verified: false,
        joined: "Dec 2026", proactive: false, absence: 6
      },
      customCharacters: [],
      conversations: {},
      // FIX FOLLOW : ces 2 champs ne doivent JAMAIS être perdus au reload
      // C'est eux qui faisaient retomber Following à 0
      likedCharacters: [],
      followingCreators: []
    };
  },
  // PROD DIMANCHE : plus de fausses conversations, plus de faux persos
  // Avant, chaque nouvel utilisateur arrivait avec Luna / Kai / Mia déjà "parlés"
  // alors qu'il n'avait jamais écrit. C'est ce qui faisait halluciner le proactif.
  // Maintenant : 0 conversation au départ, l'utilisateur parle en premier.
  seedDemoIfFresh(state) {
    return state;
  },
  load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        const fresh = this.defaultState();
        this.save(fresh);
        return fresh;
      }
      const parsed = JSON.parse(raw);
      const def = this.defaultState();
      const profile = { ...def.userProfile, ...(parsed.userProfile || {}) };
      if (!profile.timezone) profile.timezone = this.detectTimezone();
      // FIX : on garde TOUS les champs, sinon Follow / Like disparaissent au refresh
      const state = {
        settings: { ...def.settings, ...(parsed.settings || {}) },
        userProfile: profile,
        customCharacters: parsed.customCharacters || [],
        conversations: parsed.conversations || {},
        likedCharacters: parsed.likedCharacters || [],
        followingCreators: parsed.followingCreators || []
      };
      // Si l'ancien state avait un following mais pas de liste, on reconstruit la liste
      // Sinon ton Following reste à 0 même si tu suis Veyra Studio
      if (state.userProfile.following > 0 && state.followingCreators.length === 0) {
        // On ne peut pas deviner qui tu suivais, on garde juste le chiffre
        // Pour ton compte à toi, fais 1x Unfollow / Follow pour resync
      }
      // FIX : on nettoie les fausses conversations seedées avant
      // Si une conversation n'a QUE des messages assistant (tu n'as jamais écrit),
      // on la supprime. Sinon le proactif croit que tu as déjà parlé à Luna / Kai / Mia.
      for (const [charId, conv] of Object.entries(state.conversations || {})) {
        const msgs = conv.messages || [];
        const hasUserMsg = msgs.some(m => m.role === "user");
        if (!hasUserMsg && msgs.length <= 1) {
          delete state.conversations[charId];
        }
      }
      return state;
    } catch {
      return this.defaultState();
    }
  },
  save(state) {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch {}
  },
  clear() {
    localStorage.removeItem(STORAGE_KEY);
    // On ne supprime PAS le deviceId au clear, sinon Follow / Stats repartent à 0
  }
};