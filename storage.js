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
      settings: { lang: "fr", proactiveEnabled: true, absenceThresholdHours: 3 },
      userProfile: { name: "", avatar: "", gender: "neutral", age: "", city: "", timezone: this.detectTimezone(), bio: "" },
      customCharacters: [],
      conversations: {}
    };
  },
  seedDemoIfFresh(state) {
    const now = Date.now();
    // Seed custom creations (Nova, Rex, Mia, Zeno) si vide
    if (!state.customCharacters || !state.customCharacters.length) {
      const all = window.CHARACTERS || [];
      state.customCharacters = ["nova", "rex", "mia", "zeno"]
        .map(id => all.find(c => c.id === id))
        .filter(Boolean)
        .map((c, i) => ({ ...c, isCustom: true, badge: c.badge, verified: c.verified }));
    }
    // Seed 3 conversations récentes (Luna 2 min, Kai 15 min, Mia 1h) si aucune
    if (!state.conversations || !Object.keys(state.conversations).length) {
      const all = window.CHARACTERS || [];
      const seed = [
        { id: "luna", mins: 2 },
        { id: "kai", mins: 15 },
        { id: "mia", mins: 60 }
      ];
      seed.forEach(({ id, mins }) => {
        const char = all.find(c => c.id === id);
        if (!char) return;
        const t = now - mins * 60000;
        const opening = char.opening?.[I18N.lang] || char.opening?.fr || "Hey!";
        state.conversations[id] = {
          messages: [{ role: "assistant", content: opening, t }],
          phase: "building", closeness: 42, mood: 68, tension: 0,
          justReconciled: false, lastActive: t, unread: 0
        };
      });
    }
    return state;
  },
  load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        const fresh = this.seedDemoIfFresh(this.defaultState());
        this.save(fresh);
        return fresh;
      }
      const parsed = JSON.parse(raw);
      const def = this.defaultState();
      const profile = { ...def.userProfile, ...(parsed.userProfile || {}) };
      if (!profile.timezone) profile.timezone = this.detectTimezone();
      const state = {
        settings: { ...def.settings, ...(parsed.settings || {}) },
        userProfile: profile,
        customCharacters: parsed.customCharacters || [],
        conversations: parsed.conversations || {}
      };
      if (!state.customCharacters.length && !state.conversations || !Object.keys(state.conversations).length) {
        this.seedDemoIfFresh(state);
        this.save(state);
      }
      return state;
    } catch { return this.seedDemoIfFresh(this.defaultState()); }
  },
  save(state) {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch {}
  },
  clear() {
    localStorage.removeItem(STORAGE_KEY);
  }
};