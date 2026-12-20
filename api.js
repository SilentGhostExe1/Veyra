const API = {
  get deviceId() {
    return Storage.getDeviceId();
  },
  
  async syncProfile(profile, settings) {
    try {
      const res = await fetch(`${CONFIG.API_BASE}/api/profile`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ deviceId: this.deviceId, profile, settings })
      });
      return res.ok;
    } catch (e) { return false; }
  },
  
  async chat({ characterId, character, userMessage, media = null, profile, settings, relationship = {}, proactive = false }) {
    const res = await fetch(`${CONFIG.API_BASE}/api/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        deviceId: this.deviceId,
        characterId,
        character,
        userMessage: userMessage || "",
        media,
        profile,
        settings,
        relationship,
        proactive
      })
    });
    
    if (!res.ok) {
      const txt = await res.text().catch(() => "");
      throw new Error(`Erreur ${res.status} ${txt.slice(0, 100)}`);
    }
    return res.json();
  },
  
  async markRead(characterId) {
    try {
      await fetch(`${CONFIG.API_BASE}/api/mark-read`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ deviceId: this.deviceId, characterId })
      });
    } catch (e) {}
  },
  
  async syncConversation(characterId) {
    try {
      const res = await fetch(
        `${CONFIG.API_BASE}/api/sync?deviceId=${encodeURIComponent(this.deviceId)}&characterId=${encodeURIComponent(characterId)}`
      );
      if (!res.ok) return null;
      return res.json();
    } catch (e) { return null; }
  },
  
  async fetchFullState() {
    try {
      const res = await fetch(`${CONFIG.API_BASE}/api/state?deviceId=${encodeURIComponent(this.deviceId)}`);
      if (!res.ok) return null;
      return res.json();
    } catch (e) { return null; }
  }
};