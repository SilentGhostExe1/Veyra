const API = {
  get deviceId() { return Storage.getDeviceId(); },
  get baseUrl() { return (CONFIG.API_BASE || "").replace(/\/+$/, ""); },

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

  async chat({ characterId, character, userMessage = "", media = null, profile = {}, settings = {}, relationship = {}, proactive = false }) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 25000);
    let res;
    try {
      res = await fetch(`${this.baseUrl}/api/chat`, {
        method: "POST", cache: "no-store", signal: ctrl.signal,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ deviceId: this.deviceId, characterId, character, userMessage, media, profile, settings, relationship, proactive })
      });
    } catch (err) {
      clearTimeout(timer);
      if (err.name === "AbortError") throw new Error("Request timeout.");
      throw new Error("Network / CORS: " + err.message);
    }
    clearTimeout(timer);
    if (!res.ok) {
      const txt = await res.text().catch(() => "");
      throw new Error(`HTTP ${res.status} ${txt.slice(0, 160)}`);
    }
    return res.json();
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