const STORAGE_KEY = "veyra_frontend_v1";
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
  
  defaultState() {
    return {
      settings: {
        lang: "fr",
        proactiveEnabled: true,
        absenceThresholdHours: 3
      },
      userProfile: {
        name: "",
        avatar: "",
        gender: "neutral",
        age: "",
        city: "",
        bio: ""
      },
      conversations: {}
    };
  },
  
  load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return this.defaultState();
      const parsed = JSON.parse(raw);
      const def = this.defaultState();
      return {
        settings: { ...def.settings, ...(parsed.settings || {}) },
        userProfile: { ...def.userProfile, ...(parsed.userProfile || {}) },
        conversations: parsed.conversations || {}
      };
    } catch (e) {
      return this.defaultState();
    }
  },
  
  save(state) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (e) {}
  },
  
  clear() {
    localStorage.removeItem(STORAGE_KEY);
  }
};