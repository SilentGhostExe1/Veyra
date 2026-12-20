const API = {
  get deviceId() {
    return Storage.getDeviceId();
  },

  get baseUrl() {
    return (CONFIG.API_BASE || "").replace(/\/+$/, "");
  },

  async syncProfile(profile, settings) {
    try {
      const res = await fetch(`${this.baseUrl}/api/profile`, {
        method: "POST",
        cache: "no-store",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          deviceId: this.deviceId,
          profile,
          settings
        })
      });
      return res.ok;
    } catch (e) {
      console.warn("syncProfile error:", e.message);
      return false;
    }
  },

  async chat({
    characterId,
    character,
    userMessage = "",
    media = null,
    profile = {},
    settings = {},
    relationship = {},
    proactive = false
  }) {
    let res;
    try {
      res = await fetch(`${this.baseUrl}/api/chat`, {
        method: "POST",
        cache: "no-store",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          deviceId: this.deviceId,
          characterId,
          character,
          userMessage,
          media,
          profile,
          settings,
          relationship,
          proactive
        })
      });
    } catch (networkErr) {
      throw new Error("Réseau / CORS : " + networkErr.message);
    }

    if (!res.ok) {
      const txt = await res.text().catch(() => "");
      throw new Error(`HTTP ${res.status} ${txt.slice(0, 140)}`);
    }

    return res.json();
  },

  async markRead(characterId) {
    try {
      await fetch(`${this.baseUrl}/api/mark-read`, {
        method: "POST",
        cache: "no-store",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          deviceId: this.deviceId,
          characterId
        })
      });
    } catch (e) {}
  },

  async syncConversation(characterId) {
    try {
      const res = await fetch(
        `${this.baseUrl}/api/sync?deviceId=${encodeURIComponent(this.deviceId)}&characterId=${encodeURIComponent(characterId)}`,
        { cache: "no-store" }
      );
      if (!res.ok) return null;
      return res.json();
    } catch (e) {
      return null;
    }
  },

  async fetchFullState() {
    try {
      const res = await fetch(
        `${this.baseUrl}/api/state?deviceId=${encodeURIComponent(this.deviceId)}`,
        { cache: "no-store" }
      );
      if (!res.ok) return null;
      return res.json();
    } catch (e) {
      return null;
    }
  }
};