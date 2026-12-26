// ===== SUPPORT - Veyra Studio =====
function openSupport() {
  window.location.href = "mailto:veyraappstudio@gmail.com?subject=Aide Veyra&body=Bonjour Veyra Studio,";
}
const COUNTRIES = { "Haiti": "America/Port-au-Prince", "France": "Europe/Paris", "United States": "America/New_York", "Canada": "America/Toronto", "Dominican Republic": "America/Santo_Domingo", "Brazil": "America/Sao_Paulo", "Mexico": "America/Mexico_City", "Spain": "Europe/Madrid", "United Kingdom": "Europe/London", "Germany": "Europe/Berlin", "Italy": "Europe/Rome", "Senegal": "Africa/Dakar", "Côte d’Ivoire": "Africa/Abidjan", "Nigeria": "Africa/Lagos", "Japan": "Asia/Tokyo", "South Korea": "Asia/Seoul" };
const LIVE_VOICES = { luna: "Aoede", mia: "Kore", aria: "Aoede", jade: "Kore", lina: "Aoede", elena: "Kore", nova: "Kore", kai: "Puck", zeno: "Charon", leo: "Puck", marc: "Charon", rex: "Fenrir", vik: "Charon" };
const VEYRA_LOGO = "logo.webp";
const App = {
  state: null,
  currentChar: null,
  currentCreator: null,
  busy: false,
  pendingMedia: null,
  filter: "all",
  query: "",
  chatsQuery: "",
  profileTab: "creations",
  currentSeeAll: "featured",
  recorder: { active: false, mediaRecorder: null, stream: null, audioCtx: null },
  call: { active: false, startedAt: 0, timer: null, micEnabled: true, speakerEnabled: true, listening: false, sending: false, ttsSpeaking: false, vadTimer: null, recognition: null, live: false },
  _live: { ws: null, stream: null, audioCtx: null, workletNode: null, sourceNode: null, playCtx: null, playGain: null, nextPlayTime: 0, sources: [], ready: false, userText: "", aiText: "" },
  _liveError: "",
  _callPendingText: "",
  _callSilenceTimer: null,
  _toastTimer: null,
  _ttsFallback: null,
  _boundSettings: false,
  _proactiveTimer: null,
  _proactiveSent: {},
  _initialized: false,

  init() {
    if (this._initialized) return;
    this._initialized = true;
    try {
      ["vyr-home-hero", "vyr-home-tools", "veyra-explore"].forEach(id => {
        const el = document.getElementById(id);
        if (el) el.remove();
      });
      if (typeof Storage === "undefined") {
        window.Storage = {
          load: () => ({ settings: { lang: "fr" }, customCharacters: [], conversations: {}, likedCharacters: [], followingCreators: [], userProfile: null }),
          save: () => {},
          getDeviceId: () => "web_" + Math.random().toString(36).slice(2, 10)
        };
      }
      if (typeof I18N === "undefined") {
        window.I18N = { lang: "fr", setLang: () => {}, t: () => ({}) };
      }
      if (typeof API === "undefined") {
        window.API = { getProfile: async () => null, getStats: async () => null, likeCharacter: async () => null, followCreator: async () => null, rateCharacter: async () => null, viewCharacter: async () => {}, syncProfile: async () => {}, markRead: async () => {}, syncConversation: async () => null, chat: async () => ({ replies: ["Hey !"] }) };
      }
      if (typeof CONFIG === "undefined") {
        window.CONFIG = { DEFAULT_AVATAR: "" };
      }
      if (typeof VEYRA_STUDIO !== "undefined" && VEYRA_STUDIO) VEYRA_STUDIO.avatar = VEYRA_LOGO;
      this.state = Storage.load() || {};
      if (!this.state.settings) this.state.settings = { lang: "fr" };
      if (!this.state.customCharacters) this.state.customCharacters = [];
      if (!this.state.conversations) this.state.conversations = {};
      if (!this.state.likedCharacters) this.state.likedCharacters = [];
      if (!this.state.followingCreators) this.state.followingCreators = [];
      if (!this.state.userProfile) {
        this.state.userProfile = { name: "Hi", handle: "@hi", bio: "", avatar: "", followers: 0, following: 0, isPro: false, subscription: "free", verified: false, joined: "Dec 2026", gender: "", age: "", city: "", proactive: false, absence: 6 };
      }
      if ((this.state.followingCreators || []).length > 0 && !this.state.userProfile.following) {
        this.state.userProfile.following = this.state.followingCreators.length;
      }
      if (!this.state.userProfile.handle || this.state.userProfile.handle === "@hi" || this.state.userProfile.name === "Hi") {
        const num = Math.floor(1000 + Math.random() * 9000);
        this.state.userProfile.name = `Hi_${num}`;
        this.state.userProfile.handle = `@hi_${num}`;
        this.state.userProfile.isPro = false;
        this.state.userProfile.subscription = "free";
        this.state.userProfile.verified = false;
        try { Storage.save(this.state); } catch {}
        this.syncProfileToCloudflare();
      }
      if (this.state.userProfile.name === "Veyra Studio" && this.state.userProfile.handle === "@veyra_studio" && !this.state.userProfile._migratedToHi) {
        const num = Math.floor(1000 + Math.random() * 9000);
        this.state.userProfile.name = `Hi_${num}`; this.state.userProfile.handle = `@hi_${num}`; this.state.userProfile.bio = "";
        this.state.userProfile.isPro = false; this.state.userProfile.subscription = "free"; this.state.userProfile.verified = false;
        this.state.userProfile._migratedToHi = true;
        try { Storage.save(this.state); } catch {}
        this.syncProfileToCloudflare();
      }
      try { if (I18N.setLang) I18N.setLang(this.state.settings.lang); } catch {}
      try { this.applyTranslations(); } catch {}
      this.renderCharacterGrids();
      this.renderProfile();
      this.renderChats();
      this.updateChatsBadge();
      this.bindEvents();
      this.bindCreateEvents();
      this.loadRealStats();
      this.startProactiveLoop();
      this.enablePush();
      // ===== CORRECTION : rafraichir les notes/stats quand on revient dans l'app, sans la fermer =====
      let lastRefresh = 0;
      const refreshOnResume = () => {
        if (document.visibilityState !== "visible") return;
        const now = Date.now();
        if (now - lastRefresh < 3000) return;
        lastRefresh = now;
        this.loadRealStats();
        this.renderChats();
        this.updateChatsBadge();
      };
      document.addEventListener("visibilitychange", refreshOnResume);
      window.addEventListener("pageshow", refreshOnResume);
      window.addEventListener("focus", refreshOnResume);
      // ===== FIN DE LA CORRECTION =====
      console.log("App.init OK, chars:", this.allCharacters().length);
    } catch (err) {
      console.error("App.init CRASH:", err);
      try {
        this.state = this.state || { customCharacters: [], conversations: {}, likedCharacters: [], followingCreators: [], userProfile: { name: "Hi_0000", handle: "@hi_0000" }, settings: { lang: "fr" } };
        this.renderCharacterGrids();
        this.bindEvents();
      } catch (e2) { console.error("Fallback crash:", e2); }
    }
  },

  async ensureMicPermission() {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      stream.getTracks().forEach(t => t.stop());
      return true;
    } catch {
      this.toast("Microphone permission denied");
      return false;
    }
  },

  async enablePush() {
    try {
      if (!("Notification" in window) || !("serviceWorker" in navigator)) return;
      if (Notification.permission === "denied") return;
      if (Notification.permission !== "granted") {
        const perm = await Notification.requestPermission();
        if (perm !== "granted") return;
      }
      const reg = await navigator.serviceWorker.ready;
      const existing = await reg.pushManager.getSubscription();
      if (existing) return;
      const vapidPublic = "BFANFxZrlpZb3COe6XympVSzDIveaN7ENgEmV6RkEUnnXLi20brYc5jXtcGRifgV2x7Piv_MjkBNAYz9LlCvYXs";
      const urlBase64ToUint8Array = (base64String) => {
        const padding = "=".repeat((4 - base64String.length % 4) % 4);
        const base64 = (base64String + padding).replace(/\-/g, "+").replace(/_/g, "/");
        const rawData = window.atob(base64);
        const outputArray = new Uint8Array(rawData.length);
        for (let i = 0; i < rawData.length; ++i) outputArray[i] = rawData.charCodeAt(i);
        return outputArray;
      };
      const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: urlBase64ToUint8Array(vapidPublic) });
      await fetch(`${(typeof CONFIG !== "undefined" && CONFIG.API_BASE ? CONFIG.API_BASE : "").replace(/\/+$/, "")}/api/push-subscribe`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ deviceId: Storage.getDeviceId(), subscription: sub })
      }).catch(() => {});
    } catch {}
  },

  syncProfileToCloudflare() {
    try {
      if (typeof API === "undefined" || !API.syncProfile) return;
      const p = { ...(this.state.userProfile || {}) };
      delete p.followers; delete p.following;
      API.syncProfile(p, this.state.settings);
    } catch {}
  },

  $(id) { return document.getElementById(id); },
  allCharacters() {
    const base = (typeof CHARACTERS !== "undefined" && Array.isArray(CHARACTERS)) ? CHARACTERS : [];
    const ids = new Set(base.map(c => c.id));
    return [...base, ...(this.state?.customCharacters || []).filter(c => !ids.has(c.id))];
  },
  toNumber(n) {
    if (typeof n === "number" && !isNaN(n)) return n;
    if (typeof n === "string") {
      const s = n.trim(); if (!s) return 0;
      if (/M$/i.test(s)) return Math.round(parseFloat(s) * 1000000) || 0;
      if (/K$/i.test(s)) return Math.round(parseFloat(s) * 1000) || 0;
      return parseInt(s.replace(/[^0-9]/g, ""), 10) || 0;
    }
    return Number(n) || 0;
  },
  formatCount(n) {
    const num = this.toNumber(n);
    if (num >= 1000000) return (num / 1000000).toFixed(1).replace(/\.0$/, "") + "M";
    if (num >= 1000) return (num / 1000).toFixed(1).replace(/\.0$/, "") + "K";
    return String(num);
  },
  isVerifiedForChar(char) { return !!char; },
  isProUser() { const p = this.state.userProfile || {}; return p.isPro === true || p.subscription === "pro" || p.subscription === "premium"; },
  isVerifiedForCreator(creator) {
    if (!creator) return false;
    if (creator.name === "Veyra Studio") return true;
    if (typeof VEYRA_STUDIO !== "undefined" && VEYRA_STUDIO && creator.name === VEYRA_STUDIO.name) return VEYRA_STUDIO.verified === true;
    return creator.verified === true || creator.isPro === true || creator.subscription === "pro" || creator.subscription === "premium";
  },

  async loadRealStats() {
    try {
      const serverProfile = await API.getProfile();
      if (serverProfile && serverProfile.handle) {
        const keepFollowers = this.state.userProfile.followers;
        const keepFollowing = this.state.userProfile.following;
        this.state.userProfile = { ...this.state.userProfile, ...serverProfile };
        if (serverProfile.followers == null) this.state.userProfile.followers = keepFollowers;
        if (serverProfile.following == null) this.state.userProfile.following = keepFollowing;
        if ((this.state.followingCreators || []).length > 0 && !this.state.userProfile.following) this.state.userProfile.following = this.state.followingCreators.length;
        Storage.save(this.state);
      }
      const stats = await API.getStats();
      if (!stats) return;
      if (stats.studio && typeof VEYRA_STUDIO !== "undefined") {
        VEYRA_STUDIO.followers = stats.studio.followers ?? 0;
        VEYRA_STUDIO.following = stats.studio.following ?? 0;
        VEYRA_STUDIO.avatar = VEYRA_LOGO;
      }
      if (stats.characters) {
        this.allCharacters().forEach(c => {
          const s = stats.characters[c.id];
          if (s) {
            c.likes = s.likes ?? 0; c.chats = s.chats ?? 0; c.weekChats = s.weekChats ?? 0;
            if (s.rating) c.rating = s.rating;
            if (s.rating_count != null) c.rating_count = s.rating_count;
            c.followers = s.followers ?? c.followers ?? 0;
            c.views = s.views ?? c.views ?? 0;
          }
        });
      }
      if (stats.profile) {
        if (typeof stats.profile.followers === "number") this.state.userProfile.followers = stats.profile.followers;
        if (typeof stats.profile.following === "number" && stats.profile.following > 0) this.state.userProfile.following = stats.profile.following;
        else if ((this.state.followingCreators || []).length > 0) this.state.userProfile.following = this.state.followingCreators.length;
      }
      Storage.save(this.state);
      this.renderCharacterGrids(); this.renderProfile(); this.updateChatsBadge();
      if (this.currentChar && this.$("char-sheet")?.classList.contains("active")) this.openCharacterSheet(this.currentChar.id);
      if (this.currentCreator && this.$("creator-sheet")?.classList.contains("active")) {
        if (this.currentCreator.name === "Veyra Studio" && typeof VEYRA_STUDIO !== "undefined") {
          this.currentCreator.followers = VEYRA_STUDIO.followers;
          this.currentCreator.following = VEYRA_STUDIO.following;
          if (this.$("creator-followers")) this.$("creator-followers").textContent = this.formatCount(VEYRA_STUDIO.followers);
          if (this.$("creator-following")) this.$("creator-following").textContent = this.formatCount(VEYRA_STUDIO.following);
        }
        const targetId = this.currentCreator.name === "Veyra Studio" ? "veyra_studio" : this.currentCreator.name;
        const isF = (this.state.followingCreators || []).includes(targetId) || (this.state.followingCreators || []).includes(this.currentCreator.name);
        const fb = this.$("creator-follow-btn");
        if (fb) { fb.textContent = isF ? "Following ✓" : "Follow"; fb.classList.toggle("following", isF); }
      }
    } catch {}
  },

  async toggleLike(characterId) {
    const char = this.allCharacters().find(c => c.id === characterId);
    if (!char) return;
    try {
      const res = await API.likeCharacter(characterId);
      if (res) {
        char.likes = res.likes;
        if (res.liked) { if (!this.state.likedCharacters.includes(characterId)) this.state.likedCharacters.push(characterId); }
        else { this.state.likedCharacters = this.state.likedCharacters.filter(x => x !== characterId); }
        Storage.save(this.state); this.renderCharacterGrids(); this.renderProfile();
        if (this.currentChar?.id === characterId) this.openCharacterSheet(characterId);
        this.toast(res.liked ? "Liked ♥" : "Unliked"); return;
      }
    } catch {}
    const isLiked = (this.state.likedCharacters || []).includes(characterId);
    if (isLiked) { this.state.likedCharacters = this.state.likedCharacters.filter(x => x !== characterId); char.likes = Math.max(0, (char.likes || 0) - 1); }
    else { this.state.likedCharacters.push(characterId); char.likes = (char.likes || 0) + 1; }
    try { Storage.save(this.state); } catch {}
    this.renderCharacterGrids(); this.renderProfile();
    if (this.currentChar?.id === characterId) this.openCharacterSheet(characterId);
  },

  async toggleFollowCreator(targetId) {
    const isF = (this.state.followingCreators || []).includes(targetId);
    if (isF) { this.state.followingCreators = this.state.followingCreators.filter(x => x !== targetId); this.state.userProfile.following = Math.max(0, (this.state.userProfile.following || 0) - 1); }
    else { this.state.followingCreators.push(targetId); this.state.userProfile.following = (this.state.userProfile.following || 0) + 1; }
    if (targetId === "veyra_studio" && typeof VEYRA_STUDIO !== "undefined") VEYRA_STUDIO.followers = Math.max(0, (VEYRA_STUDIO.followers || 0) + (isF ? -1 : 1));
    try { Storage.save(this.state); } catch {}
    const followBtn = this.$("creator-follow-btn");
    if (followBtn) { followBtn.textContent = !isF ? "Following ✓" : "Follow"; followBtn.classList.toggle("following", !isF); }
    if (this.$("creator-followers") && targetId === "veyra_studio" && typeof VEYRA_STUDIO !== "undefined") this.$("creator-followers").textContent = this.formatCount(VEYRA_STUDIO.followers);
    this.renderProfile(); this.renderCharacterGrids(); this.toast(!isF ? "Following ✓" : "Unfollowed");
    try {
      const res = await API.followCreator(targetId);
      if (res) {
        if (targetId === "veyra_studio" && typeof VEYRA_STUDIO !== "undefined") VEYRA_STUDIO.followers = res.followers;
        if (res.following !== undefined) {
          if (res.following && !this.state.followingCreators.includes(targetId)) this.state.followingCreators.push(targetId);
          if (!res.following) this.state.followingCreators = this.state.followingCreators.filter(x => x !== targetId);
          this.state.userProfile.following = this.state.followingCreators.length;
          try { Storage.save(this.state); } catch {}
          this.renderProfile();
          if (this.$("creator-followers") && targetId === "veyra_studio") this.$("creator-followers").textContent = this.formatCount(res.followers);
          const fb2 = this.$("creator-follow-btn");
          if (fb2) { fb2.textContent = res.following ? "Following ✓" : "Follow"; fb2.classList.toggle("following", !!res.following); }
        }
      }
    } catch {}
  },

  async rateCharacter(characterId, rating) {
    try {
      const res = await API.rateCharacter(characterId, rating);
      if (res) {
        const char = this.allCharacters().find(c => c.id === characterId);
        if (char) { char.rating = res.rating; if (res.rating_count != null) char.rating_count = res.rating_count; }
        this.renderCharacterGrids();
        if (this.currentChar?.id === characterId) this.openCharacterSheet(characterId);
        this.toast(`Merci ! Note: ${res.rating}★ (${res.rating_count || 0} avis)`); return;
      }
    } catch {}
    const char = this.allCharacters().find(c => c.id === characterId);
    if (char) char.rating = rating;
    this.renderCharacterGrids();
    if (this.currentChar?.id === characterId) this.openCharacterSheet(characterId);
    this.toast(`Merci ! Note: ${rating}★`);
  },

  toast(msg) {
    const t = this.$("toast"); if (!t) return;
    t.textContent = msg; t.classList.add("show");
    clearTimeout(this._toastTimer); this._toastTimer = setTimeout(() => t.classList.remove("show"), 6000);
  },
  openActionSheet(title, items) {
    const sheet = this.$("action-sheet"); if (!sheet) return;
    this.$("action-title").textContent = title;
    const list = this.$("action-list"); list.innerHTML = "";
    items.forEach(item => {
      const btn = document.createElement("button");
      btn.className = "action-item" + (item.danger ? " danger" : "");
      btn.innerHTML = `<span>${item.icon || ""}</span><span>${item.label}</span>`;
      btn.onclick = () => { sheet.classList.remove("active"); if (item.onClick) item.onClick(); };
      list.appendChild(btn);
    });
    sheet.classList.add("active");
  },
  closeAllSheets() { ["action-sheet", "premium-sheet"].forEach(id => this.$(id)?.classList.remove("active")); },
  formatTime(ts) { try { const d = new Date(ts || Date.now()); return d.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" }); } catch { return ""; } },
  relativeTime(ts) {
    const diff = Math.max(0, Date.now() - ts); const min = Math.floor(diff / 60000);
    if (min < 1) return "just now"; if (min < 60) return `${min} min ago`;
    const h = Math.floor(min / 60); if (h < 24) return `${h} hour${h > 1 ? "s" : ""} ago`;
    const d = Math.floor(h / 24); return `${d} day${d > 1 ? "s" : ""} ago`;
  },
  switchTab(tab) {
    document.body.classList.remove("chat-open");
    this.closeAllSheets();
    document.body.classList.toggle("no-nav", ["create", "settings", "edit-profile"].includes(tab));
    ["home", "library", "create", "chats", "profile", "settings", "edit-profile"].forEach(t => {
      const el = this.$(`tab-${t}`); if (el) el.classList.toggle("active", t === tab);
    });
    document.querySelectorAll(".nav-item").forEach(btn => {
      const dt = btn.dataset.tab; let active = false;
      if (tab === "home") active = dt === "home";
      if (tab === "library") active = dt === "library";
      if (tab === "create") active = dt === "create";
      if (tab === "chats") active = dt === "chats";
      if (tab === "profile" || tab === "settings" || tab === "edit-profile") active = dt === "profile";
      btn.classList.toggle("active", active);
    });
    if (tab === "library") this.renderLibrary();
    if (tab === "chats") this.renderChats();
    if (tab === "profile") this.renderProfile();
    if (tab === "settings") { if (typeof SettingsUI !== "undefined" && SettingsUI.render) SettingsUI.render(); this.bindSettingsRows(); }
    if (tab === "edit-profile") { if (typeof SettingsUI !== "undefined" && SettingsUI.render) SettingsUI.render(); else this.fillEditProfile(); }
  },
  applyTranslations() { try { document.documentElement.lang = (typeof I18N !== "undefined" ? I18N.lang : "fr") || "fr"; } catch {} },
  matchesFilter(c, filter) {
    if (filter === "all") return true;
    if (filter === "friends") return c.gender === "female";
    if (filter === "anime") return c.category === "anime";
    if (filter === "fantasy") return c.category === "fantasy";
    return true;
  },
  matchesQuery(c) {
    const q = (this.query || "").trim().toLowerCase(); if (!q) return true;
    const tag = (c.tagline?.fr || c.tagline?.en || "").toLowerCase();
    const hay = `${c.name} ${c.badge} ${c.city || ""} ${c.country || ""} ${tag} ${(c.traits || []).join(" ")}`.toLowerCase();
    return hay.includes(q);
  },

  renderCharacterGrids() {
    const all = this.allCharacters();
    const filtered = all.filter(c => this.matchesQuery(c) && this.matchesFilter(c, this.filter));
    let featured = filtered.filter(c => c.isFeatured);
    if (!featured.length) featured = filtered.slice(0, 6);
    let popular = this.popularOfWeek(filtered);
    if (!popular.length) popular = filtered.slice(0, 6);
    const fg = this.$("featured-grid"); const pg = this.$("popular-grid");
    if (!fg && !pg) { console.error("ERREUR: #featured-grid et #popular-grid introuvables dans index.html"); return; }
    if (fg) { fg.innerHTML = ""; if (featured.length) featured.forEach(c => fg.appendChild(this.createCharacterCard(c))); else fg.innerHTML = `<div class="empty-state" style="grid-column:1/-1;padding:18px;"><div>No featured characters match.</div></div>`; }
    if (pg) { pg.innerHTML = ""; if (popular.length) popular.forEach(c => pg.appendChild(this.createCharacterCard(c))); else pg.innerHTML = `<div class="empty-state" style="grid-column:1/-1;padding:18px;"><div>No popular characters match.</div></div>`; }
    this.updateChatsBadge();
  },
  popularOfWeek(list) { return [...list].sort((a, b) => (b.weekChats || 0) - (a.weekChats || 0) || (parseFloat(b.rating) || 0) - (parseFloat(a.rating) || 0)).slice(0, 8); },
  createCharacterCard(char, opts = {}) {
    const conv = (this.state.conversations || {})[char.id];
    const unread = conv?.unread || 0;
    const lang = (typeof I18N !== "undefined" ? I18N.lang : "fr") || "fr";
    const tag = char.tagline?.[lang] || char.tagline?.fr || "";
    const verified = this.isVerifiedForChar(char);
    const card = document.createElement("div"); card.className = "char-card";
    card.innerHTML = `
      <img src="${char.image}" alt="${char.name}" loading="lazy" onerror="this.style.display='none'">
      <div class="char-shade"></div>
      <div class="char-top-row"><div class="char-online"><span class="dot"></span>En ligne</div><button class="char-more" type="button" aria-label="More">...</button></div>
      ${unread > 0 ? `<div class="char-unread">${unread > 9 ? "9+" : unread}</div>` : ""}
      <div class="char-info">
        <div class="char-name">${char.name}${verified ? `<span class="verified is-verified"><svg><use href="#ico-check"/></svg></span>` : ""}</div>
        <div class="char-tag">${tag}</div>
        <div class="char-bottom-row"><span class="char-likes">★ ${Number(char.rating || 0).toFixed(1)}${char.rating_count ? ` (${char.rating_count})` : ""} · 💬 ${this.formatCount(char.chats)}</span><span class="char-go"><svg><use href="#ico-arrow-right"/></svg></span></div>
      </div>`;
    const moreBtn = card.querySelector(".char-more");
    if (moreBtn) moreBtn.onclick = (e) => { e.stopPropagation(); this.openActionSheet(char.name, [
      { label: "Start Chat", icon: "💬", onClick: () => this.openChat(char.id) },
      { label: "View Profile", icon: "👤", onClick: () => this.openCharacterSheet(char.id) },
      { label: "Share", icon: "↗", onClick: () => { this.currentChar = char; this.shareCharacter(); } }
    ]); };
    card.onclick = () => opts.onClick ? opts.onClick() : this.openCharacterSheet(char.id);
    return card;
  },
  getStudio() {
    if (typeof VEYRA_STUDIO !== "undefined" && VEYRA_STUDIO) return { ...VEYRA_STUDIO, avatar: VEYRA_LOGO };
    return { name: "Veyra Studio", handle: "@veyra_studio", bio: "Crafting unforgettable AI characters.", avatar: VEYRA_LOGO, followers: 0, following: 0, verified: true, isPro: true, joined: "March 2024" };
  },
  getCreatorFor(char) {
    if (!char) return this.getStudio();
    if (!char.isCustom) {
      if (char.creator && typeof char.creator === "object") {
        const base = this.getStudio();
        const merged = { ...base, ...char.creator };
        if (char.creator.name === "Veyra Studio" || !char.creator.name) {
          merged.name = base.name; merged.handle = base.handle; merged.bio = char.creator.bio || base.bio;
          merged.avatar = VEYRA_LOGO;
          merged.followers = base.followers;
          merged.following = base.following;
          merged.verified = true; merged.isPro = true; merged.joined = char.creator.joined || base.joined;
        }
        return merged;
      }
      if (typeof char.creator === "string" && char.creator !== "Veyra Studio") return { name: char.creator, handle: "@" + char.creator.toLowerCase().replace(/\s+/g, "_"), bio: "", avatar: "", followers: 0, following: 0, verified: false, isPro: false };
      return this.getStudio();
    }
    const p = this.state.userProfile || {};
    return { name: p.name || "Hi", handle: p.handle || "@hi", bio: p.bio || "", avatar: p.avatar || "", followers: p.followers || 0, following: p.following || 0, verified: this.isProUser(), isPro: this.isProUser(), joined: p.joined || "" };
  },
  openCreatorSheet(charId) {
    const char = this.allCharacters().find(c => c.id === charId); if (!char) return;
    const creator = this.getCreatorFor(char);
    this.currentCreator = creator;
    if (this.$("creator-name")) this.$("creator-name").textContent = creator.name;
    if (this.$("creator-handle")) this.$("creator-handle").textContent = creator.handle;
    if (this.$("creator-bio")) this.$("creator-bio").textContent = creator.bio;
    if (this.$("creator-joined")) this.$("creator-joined").textContent = creator.joined ? `Joined ${creator.joined}` : "";
    if (this.$("creator-followers")) this.$("creator-followers").textContent = this.formatCount(creator.followers);
    if (this.$("creator-following")) this.$("creator-following").textContent = this.formatCount(creator.following);
    const cVerified = this.$("creator-verified");
    const showVerified = this.isVerifiedForCreator(creator);
    if (cVerified) { cVerified.classList.toggle("is-verified", showVerified); cVerified.style.display = showVerified ? "grid" : "none"; }
    const cBadge = this.$("creator-badge");
    if (cBadge) {
      const isPro = creator.isPro === true || creator.subscription === "pro";
      cBadge.classList.toggle("is-pro", isPro);
      if (this.$("creator-badge-text")) this.$("creator-badge-text").textContent = isPro ? "PRO Creator" : "";
      cBadge.style.display = isPro ? "inline-flex" : "none";
    }
    const avatar = this.$("creator-avatar"), letter = this.$("creator-avatar-letter");
    if (avatar && letter) {
      if (creator.avatar) { avatar.src = creator.avatar; avatar.style.display = "block"; letter.style.display = "none"; }
      else { avatar.style.display = "none"; letter.style.display = "grid"; letter.textContent = (creator.name || "V").slice(0,1).toUpperCase(); }
    }
    const targetId = creator.name === "Veyra Studio" ? "veyra_studio" : creator.name;
    const isFollowing = (this.state.followingCreators || []).includes(targetId) || (this.state.followingCreators || []).includes(creator.name);
    const followBtn = this.$("creator-follow-btn");
    if (followBtn) { followBtn.textContent = isFollowing ? "Following ✓" : "Follow"; followBtn.classList.toggle("following", isFollowing); followBtn.onclick = () => this.toggleFollowCreator(targetId); }
    const grid = this.$("creator-grid"); if (grid) grid.innerHTML = "";
    const list = this.allCharacters().filter(c => this.getCreatorFor(c).name === creator.name);
    if (this.$("creator-count")) this.$("creator-count").textContent = String(list.length);
    if (grid) list.forEach(c => grid.appendChild(this.createCharacterCard(c)));
    if (this.$("char-sheet")) this.$("char-sheet").classList.remove("active");
    if (this.$("creator-sheet")) this.$("creator-sheet").classList.add("active");
    this.loadRealStats();
  },
  openCharacterSheet(charId) {
    const char = this.allCharacters().find(c => c.id === charId); if (!char) return;
    this.currentChar = char;
    if (typeof API !== "undefined" && API.viewCharacter) API.viewCharacter(charId);
    if (this.$("sheet-img")) this.$("sheet-img").src = char.image;
    if (this.$("sheet-name")) this.$("sheet-name").textContent = char.name;
    const lang = (typeof I18N !== "undefined" ? I18N.lang : "fr") || "fr";
    const sheetVerified = this.$("sheet-verified");
    if (sheetVerified) { const show = this.isVerifiedForChar(char); sheetVerified.classList.toggle("is-verified", show); sheetVerified.style.display = show ? "grid" : "none"; }
    if (this.$("sheet-tagline")) this.$("sheet-tagline").textContent = (char.tagline?.[lang] || char.tagline?.fr || "") + (char.city ? ` · 📍 ${char.city}${char.country && char.country !== char.city ? ", " + char.country : ""}` : "");
    if (this.$("sheet-desc")) this.$("sheet-desc").textContent = char.description?.[lang] || char.description?.fr || char.persona || "";
    if (this.$("sheet-rating")) this.$("sheet-rating").textContent = char.rating != null ? `${Number(char.rating).toFixed(1)}${char.rating_count ? ` (${char.rating_count} avis)` : ""}` : "0";
    if (this.$("sheet-likes")) this.$("sheet-likes").textContent = this.formatCount(char.likes);
    if (this.$("sheet-chats")) this.$("sheet-chats").textContent = this.formatCount(char.chats);
    const creator = this.getCreatorFor(char);
    if (this.$("created-by-name")) this.$("created-by-name").textContent = creator.name;
    const createdByAvatar = this.$("created-by-avatar");
    if (createdByAvatar) {
      if (creator.avatar) createdByAvatar.innerHTML = `<img src="${creator.avatar}" alt="" style="width:100%;height:100%;object-fit:cover;border-radius:inherit;display:block;">`;
      else createdByAvatar.textContent = (creator.name || "V").slice(0,1).toUpperCase();
    }
    const traitsRow = this.$("sheet-traits");
    if (traitsRow) { traitsRow.innerHTML = ""; (char.traits || []).forEach(t => { const pill = document.createElement("span"); pill.className = "trait"; pill.textContent = t; traitsRow.appendChild(pill); }); if (char.traitsExtra) { const extra = document.createElement("span"); extra.className = "trait extra"; extra.textContent = `+${char.traitsExtra}`; traitsRow.appendChild(extra); } }
    let starsEl = this.$("sheet-stars");
    if (!starsEl && this.$("sheet-traits")) { starsEl = document.createElement("div"); starsEl.id = "sheet-stars"; starsEl.style.cssText = "display:flex;gap:4px;font-size:22px;cursor:pointer;margin:8px 0;"; this.$("sheet-traits").parentNode?.insertBefore(starsEl, this.$("sheet-traits")); }
    if (starsEl) {
      const cur = Math.round(parseFloat(char.rating || 0) || 0);
      starsEl.innerHTML = "";
      for (let i = 1; i <= 5; i++) { const b = document.createElement("button"); b.type = "button"; b.textContent = i <= cur ? "★" : "☆"; b.style.cssText = "background:none;border:none;font-size:22px;cursor:pointer;color:#FFC107;"; b.onclick = () => this.rateCharacter(charId, i); starsEl.appendChild(b); }
    }
    const addBtn = this.$("sheet-add-lib");
    if (addBtn) { const inLib = (this.state.customCharacters || []).some(c => c.id === char.id); addBtn.classList.toggle("saved", inLib); addBtn.innerHTML = inLib ? `<svg><use href="#ico-check"/></svg> In Library` : `<svg><use href="#ico-bookmark"/></svg> Add to Library`; }
    if (this.$("creator-sheet")) this.$("creator-sheet").classList.remove("active");
    if (this.$("all-sheet")) this.$("all-sheet").classList.remove("active");
    if (this.$("char-sheet")) this.$("char-sheet").classList.add("active");
  },
  openAllSheet(type) {
    this.currentSeeAll = type;
    const title = type === "featured" ? "Featured Characters" : type === "popular" ? "Popular This Week" : "All Characters";
    if (this.$("all-sheet-title")) this.$("all-sheet-title").textContent = title;
    const grid = this.$("all-sheet-grid"); if (!grid) return; grid.innerHTML = "";
    const all = this.allCharacters().filter(c => this.matchesQuery(c) && this.matchesFilter(c, this.filter));
    let list = all;
    if (type === "featured") { list = all.filter(c => c.isFeatured); if (!list.length) list = all.slice(0, 12); }
    if (type === "popular") list = this.popularOfWeek(all);
    list.forEach(c => grid.appendChild(this.createCharacterCard(c)));
    if (this.$("all-sheet")) this.$("all-sheet").classList.add("active");
  },
  renderLibrary() {
    const creations = this.state.customCharacters || [];
    const grid = this.$("creations-grid");
    if (grid) {
      grid.innerHTML = "";
      if (!creations.length) grid.innerHTML = `<div class="empty-state" style="grid-column:1/-1;"><div class="empty-icon">✨</div><div>No creations yet. Tap + to create your first character!</div></div>`;
      else creations.forEach(c => grid.appendChild(this.createCharacterCard(c, { crown: false, onClick: () => this.openCharacterSheet(c.id) })));
    }
  },
  renderChats() {
    const list = this.$("recent-chats-list"); const empty = this.$("chats-empty"); if (!list) return;
    list.innerHTML = "";
    const convs = Object.entries(this.state.conversations || {}).filter(([charId]) => this.allCharacters().some(c => c.id === charId));
    const q = (this.chatsQuery || "").trim().toLowerCase();
    const filtered = convs.filter(([charId]) => { if (!q) return true; const char = this.allCharacters().find(c => c.id === charId); if (!char) return false; return char.name.toLowerCase().includes(q); });
    if (!filtered.length) {
      if (empty) empty.style.display = "flex";
      if (!convs.length) list.innerHTML = "";
      else if (q) list.innerHTML = `<div class="empty-state"><div>No chats match "${this.chatsQuery}".</div></div>`;
    } else {
      if (empty) empty.style.display = "none";
      filtered.sort((a, b) => (b[1].lastActive || 0) - (a[1].lastActive || 0));
      filtered.forEach(([charId, conv]) => {
        const char = this.allCharacters().find(c => c.id === charId); if (!char) return;
        const item = document.createElement("div"); item.className = "recent-item";
        item.innerHTML = `<img class="recent-avatar" src="${char.image}" alt=""><div class="recent-info"><div class="recent-name">${char.name}</div><div class="recent-time">${this.relativeTime(conv.lastActive || Date.now())}</div></div>${conv.unread ? `<span class="char-unread" style="position:static;">${conv.unread}</span>` : ""}<svg class="recent-chevron"><use href="#ico-chevron"/></svg>`;
        item.onclick = () => this.openChat(charId); list.appendChild(item);
      });
    }
    this.updateChatsBadge();
  },
  updateChatsBadge() {
    const total = Object.values(this.state.conversations || {}).reduce((s, c) => s + (c.unread || 0), 0);
    const el = this.$("chats-badge"); if (!el) return;
    if (total > 0) { el.style.display = "grid"; el.textContent = total > 9 ? "9+" : String(total); }
    else el.style.display = "none";
  },
  renderProfile() {
    const p = this.state.userProfile || {}; const isPro = this.isProUser();
    if ((this.state.followingCreators || []).length > 0 && (!p.following || p.following === 0)) p.following = this.state.followingCreators.length;
    if (this.$("profile-name")) this.$("profile-name").textContent = p.name || "Hi";
    if (this.$("profile-handle")) this.$("profile-handle").textContent = p.handle || "@hi";
    if (this.$("profile-bio")) this.$("profile-bio").textContent = p.bio || "";
    if (this.$("profile-joined")) this.$("profile-joined").textContent = p.joined ? `Joined ${p.joined}` : "";
    if (this.$("settings-profile-name")) this.$("settings-profile-name").textContent = p.name || "Hi";
    const pVerified = this.$("profile-verified");
    if (pVerified) { pVerified.classList.toggle("is-verified", isPro); pVerified.style.display = isPro ? "grid" : "none"; }
    const pBadge = this.$("profile-badge");
    if (pBadge) { pBadge.classList.toggle("is-pro", isPro); if (this.$("profile-badge-text")) this.$("profile-badge-text").textContent = isPro ? "PRO Creator" : ""; pBadge.style.display = isPro ? "inline-flex" : "none"; }
    const sBadge = this.$("settings-profile-badge"); if (sBadge) { sBadge.style.display = isPro ? "block" : "none"; sBadge.textContent = isPro ? "PRO Member" : ""; }
    const sPill = this.$("settings-pro-pill"); if (sPill) { sPill.style.display = isPro ? "inline-flex" : "none"; sPill.textContent = isPro ? "PRO" : ""; }
    const img = this.$("profile-avatar-img"), letter = this.$("profile-avatar-letter");
    if (img && letter) {
      if (p.avatar) { img.src = p.avatar; img.style.display = "block"; letter.style.display = "none"; }
      else { img.style.display = "none"; letter.style.display = "grid"; letter.textContent = (p.name || "H").slice(0,1).toUpperCase(); }
    }
    if (this.$("settings-avatar-letter")) { const sa = this.$("settings-avatar-letter"); sa.textContent = p.avatar ? "" : (p.name || "H").slice(0,1).toUpperCase(); sa.style.backgroundImage = p.avatar ? `url(${p.avatar})` : ""; sa.style.backgroundSize = "cover"; sa.style.backgroundPosition = "center"; }
    if (this.$("stat-followers")) this.$("stat-followers").textContent = this.formatCount(p.followers);
    if (this.$("stat-following")) { this.$("stat-following").textContent = this.formatCount(p.following); this.$("stat-following").style.cursor = "pointer"; this.$("stat-following").onclick = () => this.openFollowingList(); }
    if (this.$("stat-characters")) this.$("stat-characters").textContent = String((this.state.customCharacters || []).length);
    const creationsGrid = this.$("profile-creations-grid");
    if (creationsGrid) { creationsGrid.innerHTML = ""; const creations = this.state.customCharacters || []; if (!creations.length) creationsGrid.innerHTML = `<div class="empty-state" style="grid-column:1/-1;"><div class="empty-icon">✨</div><div>No creations yet.</div></div>`; else creations.forEach(c => creationsGrid.appendChild(this.createCharacterCard(c))); }
    const likedGrid = this.$("profile-liked-grid");
    if (likedGrid) { likedGrid.innerHTML = ""; const likedIds = this.state.likedCharacters || []; const liked = this.allCharacters().filter(c => likedIds.includes(c.id)); if (!liked.length) likedGrid.innerHTML = `<div class="empty-state" style="grid-column:1/-1;"><div class="empty-icon">💜</div><div>No liked characters yet. Tap ♥ on a character.</div></div>`; else liked.forEach(c => likedGrid.appendChild(this.createCharacterCard(c))); }
    document.querySelectorAll(".profile-tab").forEach(b => b.classList.toggle("active", b.dataset.profileTab === this.profileTab));
    if (this.$("profile-creations")) this.$("profile-creations").classList.toggle("active", this.profileTab === "creations");
    if (this.$("profile-liked")) this.$("profile-liked").classList.toggle("active", this.profileTab === "liked");
  },
  openFollowingList() {
    const list = this.state.followingCreators || [];
    const count = this.state.userProfile.following || list.length;
    if (!list.length) { this.toast(`Tu suis ${count} personne(s) - recharge en cours...`); this.loadRealStats(); return; }
    this.openActionSheet(`Tu suis ${count} personne(s)`, list.map(id => ({ label: id === "veyra_studio" ? "Veyra Studio (@veyra_studio)" : id, icon: "👤", onClick: () => { if (id === "veyra_studio") { const luna = this.allCharacters()[0]; if (luna) this.openCreatorSheet(luna.id); } } })));
  },
  openEditProfile() { this.fillEditProfile(); this.switchTab("edit-profile"); },
  fillEditProfile() {
    this._editAvatar = null;
    const p = this.state.userProfile || {};
    if (this.$("st-name")) this.$("st-name").value = p.name || "";
    if (this.$("st-bio")) this.$("st-bio").value = p.bio || "";
    if (this.$("st-age")) this.$("st-age").value = p.age || "";
    if (this.$("st-city")) this.$("st-city").value = p.city || "";
    if (this.$("st-avatar-prev")) this.$("st-avatar-prev").src = p.avatar || (typeof CONFIG !== "undefined" ? CONFIG.DEFAULT_AVATAR : "");
    if (this.$("st-proactive")) this.$("st-proactive").checked = !!p.proactive;
    if (this.$("st-absence")) this.$("st-absence").value = p.absence || 6;
    if (this.$("st-timezone")) this.$("st-timezone").textContent = Intl.DateTimeFormat().resolvedOptions().timeZone || "";
    document.querySelectorAll("[data-gender]").forEach(b => b.classList.toggle("active", b.dataset.gender === (p.gender || "")));
    if (this.$("edit-profile-version")) this.$("edit-profile-version").textContent = "Version " + (window.VEYRA_VERSION || "3.0.0");
  },
  saveEditProfile() {
    const p = this.state.userProfile || {};
    const newName = this.$("st-name")?.value.trim();
    if (/veyra[\s._-]*studio/i.test(newName || "")) { this.toast("Ce nom est réservé à l'application"); return; }
    if (newName) { p.name = newName; const clean = newName.toLowerCase().replace(/[^a-z0-9_]/g, "_").replace(/_+/g, "_").replace(/^_+|_+$/g, ""); if (clean) p.handle = "@" + clean; }
    if (this.$("st-bio")) p.bio = this.$("st-bio").value.trim();
    if (this.$("st-age")) p.age = this.$("st-age").value;
    if (this.$("st-city")) p.city = this.$("st-city").value.trim();
    if (this.$("st-proactive")) p.proactive = this.$("st-proactive").checked;
    if (this.$("st-absence")) p.absence = parseInt(this.$("st-absence").value || "6", 10);
    const activeGender = document.querySelector("[data-gender].active");
    if (activeGender) p.gender = activeGender.dataset.gender;
    if (this._editAvatar) p.avatar = this._editAvatar;
    this.state.userProfile = p;
    try { Storage.save(this.state); } catch {}
    this.syncProfileToCloudflare();
    this.renderProfile(); this.toast("Profile saved ✓"); this.switchTab("profile");
  },
  bindSettingsRows() {
    if (this._boundSettings) return; this._boundSettings = true;
    document.querySelectorAll("[data-settings-action]").forEach(btn => {
      btn.onclick = () => {
        const action = btn.dataset.settingsAction;
        const page = { help: "aide.html", support: "support.html", privacy: "confidentialite.html", terms: "confidentialite.html" }[action];
        if (page) { location.href = page; return; }
        if (action === "edit-profile") this.openEditProfile();
        if (action === "language") this.openActionSheet("Language", [
          { label: "English", icon: "🇺🇸", onClick: () => { this.state.settings.lang = "en"; if (typeof I18N !== "undefined" && I18N.setLang) I18N.setLang("en"); try { Storage.save(this.state); } catch {}; if (this.$("settings-lang-value")) this.$("settings-lang-value").textContent = "English"; this.syncProfileToCloudflare(); this.toast("Language: English"); } },
          { label: "Français", icon: "🇫🇷", onClick: () => { this.state.settings.lang = "fr"; if (typeof I18N !== "undefined" && I18N.setLang) I18N.setLang("fr"); try { Storage.save(this.state); } catch {}; if (this.$("settings-lang-value")) this.$("settings-lang-value").textContent = "Français"; this.syncProfileToCloudflare(); this.toast("Langue : Français"); } },
          { label: "Español", icon: "🇪🇸", onClick: () => { this.state.settings.lang = "es"; if (typeof I18N !== "undefined" && I18N.setLang) I18N.setLang("es"); try { Storage.save(this.state); } catch {}; if (this.$("settings-lang-value")) this.$("settings-lang-value").textContent = "Español"; this.syncProfileToCloudflare(); this.toast("Idioma: Español"); } }
        ]);
        if (action === "notifications") this.openActionSheet("Notifications", [
          { label: "All notifications - ON", icon: "🔔", onClick: () => this.toast("Notifications ON") },
          { label: "Only messages", icon: "💬", onClick: () => this.toast("Only messages") },
          { label: "Mute all", icon: "🔕", onClick: () => this.toast("Notifications muted") }
        ]);
        if (action === "privacy") this.openActionSheet("Privacy", [
          { label: "Public profile", icon: "🌐", onClick: () => this.toast("Profile is public") },
          { label: "Private profile", icon: "🔒", onClick: () => this.toast("Profile is private") }
        ]);
        if (action === "premium") this.$("premium-sheet")?.classList.add("active");
        if (action === "logout") this.openActionSheet("Log Out", [
          { label: "Log Out", icon: "🚪", danger: true, onClick: () => { document.body.classList.remove("chat-open"); this.$("screen-chat")?.classList.remove("active"); this.switchTab("home"); this.toast("Logged out"); } }
        ]);
      };
    });
    const darkToggle = this.$("settings-dark-toggle");
    if (darkToggle) darkToggle.onchange = () => this.toast(darkToggle.checked ? "Dark Mode ON" : "Dark Mode OFF");
  },

  getStage(score) {
    if (score >= 85) return "partner";
    if (score >= 65) return "crush";
    if (score >= 40) return "close_friend";
    if (score >= 20) return "friend";
    return "meeting";
  },
  detectPromise(text = "") {
    const t = (text || "").toLowerCase();
    let m = t.match(/(?:dans|in)\s*(\d+)\s*(?:min|minute)/);
    if (m) return { minutes: parseInt(m[1], 10), text: m[0], type: "timed" };
    m = t.match(/attends(?:-moi)?\s*(\d+)\s*(?:min|minute)/);
    if (m) return { minutes: parseInt(m[1], 10), text: m[0], type: "timed" };
    if (/(je reviens|i'll be back|i will be back|je reviens vite|back in a bit)/.test(t)) return { minutes: 10, text: "je reviens", type: "vague" };
    if (/(je vais (me doucher|manger|dormir|sortir)|je te parle après|je te parle plus tard)/.test(t)) return { minutes: 30, text: "je te parle après", type: "vague" };
    return null;
  },
  detectJealousy(text = "") {
    const t = (text || "").toLowerCase();
    if (typeof CHARACTERS !== "undefined") {
      for (const c of CHARACTERS) {
        if (c.name && t.includes(c.name.toLowerCase()) && t.length < 300) return { type: "other_character", trigger: c.name };
      }
    }
    if (/(mon ex|my ex|mon copain|ma copine|mon mec|ma meuf|je sors avec|je vais voir (un|une|mes) (pote|ami|copain|copine))/.test(t)) return { type: "other_person", trigger: text.slice(0, 80) };
    if (/(je sors ce soir|je vais en soirée|party|soirée)/.test(t)) return { type: "going_out", trigger: "sortie" };
    return null;
  },
  getEmotionalContext(charId) {
    const conv = this.state.conversations[charId];
    if (!conv) return { stage: "meeting", score: 0, mood: "calm", conflict: null, conflictIntensity: 0, jealousyTrigger: null, promise: null, behavior: {} };
    if (!conv.emotional) conv.emotional = { mood: "calm", conflict: null, conflictIntensity: 0, jealousyTrigger: null, promise: null };
    const emo = conv.emotional;
    let promiseForWorker = null;
    if (emo.promise) {
      const elapsedMin = (Date.now() - emo.promise.at) / 60000;
      const overdue = Math.round(elapsedMin - emo.promise.minutes);
      if (overdue > 2 && !emo.promise.resolved) promiseForWorker = { text: emo.promise.text, promisedMinutes: emo.promise.minutes, overdueMinutes: overdue };
    }
    return { stage: this.getStage(conv.closeness || 0), score: conv.closeness || 0, mood: emo.mood || "calm", conflict: emo.conflict || null, conflictIntensity: emo.conflictIntensity || 0, jealousyTrigger: emo.jealousyTrigger || null, promise: promiseForWorker, behavior: { textingStyle: "normal", attachment: 0.5, directness: 0.5, humor: 0.4 } };
  },
  checkPromiseOnReturn(charId) {
    const conv = this.state.conversations[charId];
    if (!conv || !conv.emotional?.promise) return null;
    const p = conv.emotional.promise;
    if (p.resolved) return null;
    const elapsedMin = (Date.now() - p.at) / 60000;
    const overdue = Math.round(elapsedMin - p.minutes);
    if (overdue > 2) {
      conv.emotional.conflict = "promise_broken";
      conv.emotional.conflictIntensity = Math.min(1, 0.4 + overdue / 60);
      conv.emotional.mood = "vexed";
      conv.tension = Math.min(100, (conv.tension || 0) + 20);
      return { overdue, promised: p.minutes };
    }
    return null;
  },

  async openChat(charId) {
    this.currentChar = this.allCharacters().find(c => c.id === charId); if (!this.currentChar) return;
    if (this.$("char-sheet")) this.$("char-sheet").classList.remove("active");
    if (this.$("all-sheet")) this.$("all-sheet").classList.remove("active");
    if (this.$("creator-sheet")) this.$("creator-sheet").classList.remove("active");
    const lang = (typeof I18N !== "undefined" ? I18N.lang : "fr") || "fr";
    if (!this.state.conversations[charId]) {
      const opening = this.currentChar.opening?.[lang] || this.currentChar.opening?.fr || "Hi!";
      this.state.conversations[charId] = { messages: [{ role: "assistant", content: opening, t: Date.now() }], phase: "meeting", closeness: 5, mood: 55, tension: 0, justReconciled: false, lastActive: Date.now(), unread: 0, emotional: { mood: "calm", conflict: null, conflictIntensity: 0, jealousyTrigger: null, promise: null } };
      try { Storage.save(this.state); } catch {}
    }
    const conv = this.state.conversations[charId];
    if (typeof conv.closeness !== "number") conv.closeness = 5;
    if (typeof conv.mood !== "number") conv.mood = 55;
    if (typeof conv.tension !== "number") conv.tension = 0;
    if (!conv.emotional) conv.emotional = { mood: "calm", conflict: null, conflictIntensity: 0, jealousyTrigger: null, promise: null };
    const broken = this.checkPromiseOnReturn(charId);
    if (broken) try { Storage.save(this.state); } catch {}
    if (this.$("chat-avatar")) this.$("chat-avatar").src = this.currentChar.image;
    if (this.$("chat-name")) this.$("chat-name").textContent = this.currentChar.name;
    const city = this.currentChar.city || "Paris";
    if (this.$("chat-status")) this.$("chat-status").textContent = "● En ligne · " + city;
    if (this.$("chat-heart")) this.$("chat-heart").style.display = (this.currentChar.gender === "female" || this.currentChar.id === "luna") ? "inline" : "none";
    document.body.classList.add("chat-open");
    if (this.$("screen-chat")) this.$("screen-chat").classList.add("active");
    this.clearPendingMedia(); this.renderMessages(); this.updateRelationshipUI();
    conv.unread = 0; this.updateChatsBadge(); try { Storage.save(this.state); } catch {}
    try { await API.markRead(charId); } catch {}
    await this.syncMessagesFromServer(charId);
  },
  async syncMessagesFromServer(charId) {
    try {
      const synced = await API.syncConversation(charId);
      if (!synced || !synced.messages || !synced.messages.length) return;
      const conv = this.state.conversations[charId];
      let max = 0;
      const local = (conv.messages || []).filter((m, k, a) => { const late = (m.t || 0) < max; max = Math.max(max, m.t || 0); return !(late && a.slice(0, k).some(p => p.role === m.role && p.content === m.content && Math.abs(p.t - m.t) < 120000)); });
      let added = local.length !== (conv.messages || []).length;
      if (!local.some(m => m.role === "user")) { synced.messages.forEach(m => local.push({ role: m.role, content: m.content, t: m.created_at || Date.now() })); added = true; }
      conv.messages = local;
      if (synced.conversation) { conv.phase = synced.conversation.phase || conv.phase; conv.closeness = synced.conversation.closeness ?? conv.closeness; conv.mood = synced.conversation.mood ?? conv.mood; if (typeof synced.conversation.tension === "number") conv.tension = synced.conversation.tension; }
      if (added) { try { Storage.save(this.state); } catch {}; this.renderMessages(); this.updateRelationshipUI(); }
    } catch {}
  },
  renderMessages() {
    const box = this.$("messages"); if (!box) return; box.innerHTML = "";
    const conv = this.state.conversations[this.currentChar.id];
    (conv.messages || []).forEach(m => { if (!m.callOnly) this.appendMessageRow(m.role, m.content, m.t); });
    this.scrollToBottom();
  },
  appendMessageRow(role, rawContent, ts) {
    const box = this.$("messages"); if (!box) return;
    const row = document.createElement("div"); row.className = `msg-row ${role === "user" ? "user" : "ai"}`;
    const avatarImg = document.createElement("img"); avatarImg.className = "msg-mini-avatar";
    avatarImg.src = role === "user" ? (this.state.userProfile.avatar || (typeof CONFIG !== "undefined" ? CONFIG.DEFAULT_AVATAR : "")) : this.currentChar.image;
    const bubble = document.createElement("div"); bubble.className = "bubble";
    let parsed = null;
    if (typeof rawContent === "string" && rawContent.startsWith("{")) { try { parsed = JSON.parse(rawContent); } catch {} }
    if (parsed && parsed.type === "image" && parsed.data) {
      const img = document.createElement("img"); img.className = "msg-media"; img.src = parsed.data.startsWith("data:") ? parsed.data : "data:image/jpeg;base64," + parsed.data; bubble.appendChild(img);
      if (parsed.caption) { const cap = document.createElement("div"); cap.className = "bubble-caption"; cap.textContent = parsed.caption; bubble.appendChild(cap); }
    } else if (parsed && parsed.type === "video" && parsed.thumbnail) {
      const img = document.createElement("img"); img.className = "msg-media"; img.src = parsed.thumbnail; bubble.appendChild(img);
      const cap = document.createElement("div"); cap.className = "bubble-caption"; cap.textContent = "🎥 " + (parsed.caption || "Video"); bubble.appendChild(cap);
    } else if (parsed && parsed.type === "audio") {
      const cap = document.createElement("div"); cap.className = "bubble-caption"; cap.textContent = "🎤 " + (parsed.caption || "Voice message"); bubble.appendChild(cap);
    } else {
      const textDiv = document.createElement("div"); textDiv.textContent = rawContent; bubble.appendChild(textDiv);
      if (role === "assistant") {
        const audioBtn = document.createElement("button"); audioBtn.className = "bubble-audio-btn"; audioBtn.textContent = "🔊 Écouter";
        audioBtn.onclick = () => this.speakText(rawContent, this.currentChar); bubble.appendChild(audioBtn);
      }
    }
    const time = document.createElement("span"); time.className = "msg-time"; time.textContent = this.formatTime(ts); bubble.appendChild(time);
    row.appendChild(avatarImg); row.appendChild(bubble); box.appendChild(row);
  },
  updateRelationshipUI() {
    const conv = this.state.conversations[this.currentChar.id];
    if (!conv) return;
    let phaseLabel = conv.phase;
    try { phaseLabel = (typeof I18N !== "undefined" && I18N.t ? I18N.t("phases")[conv.phase] : null) || conv.phase; } catch {}
    if (this.$("rel-phase")) this.$("rel-phase").textContent = `${this.currentChar.name} · ${phaseLabel}`;
    if (this.$("rel-fill")) this.$("rel-fill").style.width = `${conv.closeness}%`;
    const mood = conv.mood || 55, tension = conv.tension || 0;
    let icon = "🙂";
    if (tension >= 65) icon = "💔"; else if (tension >= 35) icon = "😤"; else if (mood >= 75) icon = "😍"; else if (mood < 35) icon = "😢";
    if (this.$("rel-mood")) this.$("rel-mood").textContent = icon;
    const banner = this.$("conflict-banner"); if (!banner) return;
    if (tension >= 65) { banner.style.display = "block"; banner.textContent = "💔 Dispute en cours — il/elle attend des excuses sincères."; }
    else if (tension >= 35) { banner.style.display = "block"; banner.textContent = "😤 Ambiance froide — sois plus doux(ce) ou clarifie les choses."; }
    else banner.style.display = "none";
  },
  applyRelationshipDynamics(userText) {
    const conv = this.state.conversations[this.currentChar.id]; if (!conv) return;
    const t = (userText || "").toLowerCase();
    const apology = /(désol|pardon|excuse|navré|désolée|désole|sorry)/.test(t);
    const love = /(je t'aime|tu comptes|je tiens à toi|jtm|mon cœur|ma chérie|mon chéri)/.test(t);
    const aggressive = /(ferme-la|tais-toi|dégage|je te déteste|nulle|conne|idiot|stupide)/.test(t);
    const dry = t.trim().length <= 4 || ["ok", "oui", "non", "salut", "mdr", "bof", "yes", "no"].includes(t.trim());
    conv.justReconciled = false;
    if (!conv.emotional) conv.emotional = { mood: "calm", conflict: null, conflictIntensity: 0, jealousyTrigger: null, promise: null };
    const promise = this.detectPromise(userText);
    if (promise) { conv.emotional.promise = { text: promise.text, minutes: promise.minutes, at: Date.now(), resolved: false }; conv.emotional.mood = "calm"; conv.emotional.conflict = null; }
    const jealous = this.detectJealousy(userText);
    if (jealous && this.currentChar && jealous.trigger !== this.currentChar.name) {
      conv.emotional.conflict = "jealousy"; conv.emotional.jealousyTrigger = jealous.trigger;
      conv.emotional.conflictIntensity = Math.min(1, (conv.emotional.conflictIntensity || 0) + 0.4);
      conv.emotional.mood = "jealous"; conv.tension = Math.min(100, (conv.tension || 0) + 15);
    }
    if (aggressive) {
      conv.tension = Math.min(100, (conv.tension || 0) + 35); conv.mood = Math.max(10, (conv.mood || 55) - 15); conv.closeness = Math.max(0, (conv.closeness || 5) - 4);
      conv.emotional.conflict = "argument"; conv.emotional.conflictIntensity = 0.8; conv.emotional.mood = "vexed";
    }
    else if (dry && (conv.tension || 0) > 25) { conv.tension = Math.min(100, (conv.tension || 0) + 10); }
    if (apology || love) {
      const was = (conv.tension || 0) >= 30;
      conv.tension = Math.max(0, (conv.tension || 0) - (apology ? 30 : 20));
      conv.mood = Math.min(100, (conv.mood || 55) + 8);
      conv.closeness = Math.min(100, (conv.closeness || 5) + 3);
      if (was && conv.tension < 25) conv.justReconciled = true;
      if (conv.emotional.promise) conv.emotional.promise.resolved = true;
      if (apology) {
        conv.emotional.conflictIntensity = Math.max(0, (conv.emotional.conflictIntensity || 0) - 0.5);
        if (conv.emotional.conflictIntensity <= 0.1) { conv.emotional.conflict = null; conv.emotional.mood = "calm"; conv.emotional.jealousyTrigger = null; }
        else conv.emotional.mood = "vexed";
      }
    }
    try { Storage.save(this.state); } catch {}
    this.updateRelationshipUI();
  },
  clearPendingMedia() {
    this.pendingMedia = null;
    if (this.$("media-preview-bar")) this.$("media-preview-bar").style.display = "none";
    if (this.$("media-preview-content")) this.$("media-preview-content").innerHTML = "";
    if (this.$("media-input")) this.$("media-input").value = "";
  },
    async sendMessage() {
    if (this.busy) return;
    const input = this.$("input"); const text = input ? input.value.trim() : "";
    if (!text && !this.pendingMedia) return;
    if (input) input.value = "";
    await this.sendUserText(text, this.pendingMedia);
    this.clearPendingMedia();
  },
  async sendUserText(text, media, fromCall = false) {
    if (!this.currentChar || this.busy) return;
    this.busy = true;
    const charId = this.currentChar.id;
    const conv = this.state.conversations[charId];
    if (!conv) { this.busy = false; return; }
    if (!conv.messages) conv.messages = [];
    let displayContent = text;
    if (media) displayContent = JSON.stringify({ type: media.type, data: media.data, thumbnail: media.thumbnail, caption: text });
    conv.messages.push({ role: "user", content: displayContent, t: Date.now(), callOnly: fromCall });
    conv.lastActive = Date.now();
    this.applyRelationshipDynamics(text);
    if (!fromCall) { this.appendMessageRow("user", displayContent, Date.now()); this.scrollToBottom(); }
    else this.renderMessages();
    try { Storage.save(this.state); } catch {}
    this.showTyping();
    try {
      const history = conv.messages.filter(m => !(typeof m.content === "string" && m.content.startsWith("{") && m.role === "assistant")).slice(-30).map(m => {
        let content = m.content;
        if (typeof content === "string" && content.startsWith("{")) {
          try { const p = JSON.parse(content); content = (p.caption || "") + (p.type ? ` [${p.type} shared]` : ""); } catch {}
        }
        return { role: m.role, content };
      });
      const settings = this.state.settings || {};
      const payload = {
        character: this.currentChar, messages: history, lang: (typeof I18N !== "undefined" ? I18N.lang : "fr") || "fr",
        phase: conv.phase, closeness: conv.closeness, mood: conv.mood, tension: conv.tension,
        justReconciled: conv.justReconciled, custom: !!this.currentChar.isCustom,
        user: { ...(this.state.userProfile || {}), tz: Intl.DateTimeFormat().resolvedOptions().timeZone || "" },
        settings: { ...settings, tz: Intl.DateTimeFormat().resolvedOptions().timeZone || "", lang: (typeof I18N !== "undefined" ? I18N.lang : "fr") || "fr" },
        emotional: this.getEmotionalContext(charId),
        media: media ? { type: media.type, mimeType: media.mimeType, data: media.data } : null
      };
      const data = await API.chat(payload);
      const res = data?.result || data || {};
      let replies = res.replies || data?.replies || data?.reply || data?.text || ["Hey !"];
      if (typeof replies === "string") replies = [replies];
      if (!Array.isArray(replies)) replies = ["Hey !"];
      const rel = res.relationship || data?.relationship;
      if (rel) {
        if (rel.phase) conv.phase = rel.phase;
        if (typeof rel.closeness === "number") conv.closeness = rel.closeness;
        if (typeof rel.mood === "number") conv.mood = rel.mood;
        if (typeof rel.tension === "number") conv.tension = rel.tension;
      }
      const emo = res.emotional || data?.emotional;
      if (emo && conv.emotional) {
        if (emo.mood) conv.emotional.mood = emo.mood;
        if (emo.conflict !== undefined) conv.emotional.conflict = emo.conflict;
        if (typeof emo.conflictIntensity === "number") conv.emotional.conflictIntensity = emo.conflictIntensity;
        if (emo.jealousyTrigger !== undefined) conv.emotional.jealousyTrigger = emo.jealousyTrigger;
      }
      conv.justReconciled = false;
      for (const reply of replies) {
        const replyText = String(reply || "").trim();
        if (!replyText) continue;
        const delay = fromCall ? 250 : Math.min(3500, Math.max(700, replyText.length * 18));
        await new Promise(r => setTimeout(r, delay));
        this.hideTyping();
        conv.messages.push({ role: "assistant", content: replyText, t: Date.now(), callOnly: fromCall });
        conv.lastActive = Date.now();
        try { Storage.save(this.state); } catch {}
        if (!fromCall) { this.appendMessageRow("assistant", replyText, Date.now()); this.scrollToBottom(); }
        else this.renderMessages();
        if (fromCall && this.call.active) { this.setCallStatus(`${this.currentChar.name} is speaking...`); this.speakText(replyText, this.currentChar); }
        if (replies.indexOf(reply) < replies.length - 1) { this.showTyping(); }
      }
      this.renderChats(); this.renderCharacterGrids(); this.updateRelationshipUI();
      this.loadRealStats();
    } catch (err) {
      console.error("sendUserText error:", err);
      this.hideTyping();
      const fallback = "Sorry, I had a small connection issue. Can you repeat that?";
      conv.messages.push({ role: "assistant", content: fallback, t: Date.now(), callOnly: fromCall });
      if (!fromCall) this.appendMessageRow("assistant", fallback, Date.now());
      this.scrollToBottom();
    }
    this.busy = false;
  },
  showTyping() {
    const box = this.$("messages"); if (!box) return; this.hideTyping();
    const row = document.createElement("div"); row.id = "typing-row"; row.className = "msg-row ai";
    row.innerHTML = `<img class="msg-mini-avatar" src="${this.currentChar.image}"><div class="bubble typing-bubble"><span class="tdot"></span><span class="tdot"></span><span class="tdot"></span></div>`;
    box.appendChild(row); this.scrollToBottom();
    if (this.$("chat-status")) this.$("chat-status").textContent = "typing...";
  },
  hideTyping() {
    const el = this.$("typing-row"); if (el) el.remove();
    const city = this.currentChar?.city || "Paris";
    if (this.$("chat-status")) this.$("chat-status").textContent = "● En ligne · " + city;
  },
  scrollToBottom() { const box = this.$("messages"); if (box) box.scrollTop = box.scrollHeight; },

  speakText(text, char) {
    try { if (typeof TTS !== "undefined" && TTS.speak) { TTS.speak(text, char); return; } } catch {}
    try {
      if (this._ttsFallback) { clearTimeout(this._ttsFallback); this._ttsFallback = null; }
      const clean = (text || "").replace(/[*_~`#]/g, "").replace(/https?:\/\/\S+/g, "").trim();
      if (!clean) { this.call.ttsSpeaking = false; this.$("call-avatar-wrap")?.classList.remove("speaking"); return; }
      const isFemale = char?.gender === "female" || char?.id === "luna";
      const utterance = new SpeechSynthesisUtterance(clean);
      utterance.lang = /[àâéèêëîïôûùç]/i.test(clean) ? "fr-FR" : "en-US";
      utterance.rate = 0.98; utterance.pitch = isFemale ? 1.1 : 0.85; utterance.volume = this.call.speakerEnabled ? 1 : 0.2;
      const voices = window.speechSynthesis.getVoices() || [];
      const langPrefix = utterance.lang.slice(0, 2);
      const langVoices = voices.filter(v => v.lang.toLowerCase().startsWith(langPrefix));
      const femaleNames = /(female|femme|zira|samantha|amelie|amélie|marie|audrey|virginie|google français|microsoft denise|microsoft hortense|microsoft julie|karen|moira|fiona|tessa|veena|luciana|paulina)/i;
      const maleNames = /(male|homme|david|daniel|thomas|paul|alex|fred|jorge|diego|microsoft paul|microsoft Muse|microsoft henri)/i;
      let chosen = null;
      if (isFemale) chosen = langVoices.find(v => femaleNames.test(v.name)) || langVoices.find(v => !maleNames.test(v.name));
      else chosen = langVoices.find(v => maleNames.test(v.name)) || langVoices[0];
      if (chosen) utterance.voice = chosen;
      utterance.onstart = () => { this.call.ttsSpeaking = true; this.$("call-avatar-wrap")?.classList.add("speaking"); this.$("call-wave")?.classList.add("playing"); if (this.call.active) this.setCallStatus(`${char?.name || "AI"} is speaking...`); };
      utterance.onend = utterance.onerror = () => { this.call.ttsSpeaking = false; this.$("call-avatar-wrap")?.classList.remove("speaking"); this.$("call-wave")?.classList.remove("playing"); if (this.call.active) this.setCallStatus("Listening..."); };
      window.speechSynthesis.cancel();
      window.speechSynthesis.speak(utterance);
      this._ttsFallback = setTimeout(() => { if (this.call.active) { this.call.ttsSpeaking = false; this.$("call-avatar-wrap")?.classList.remove("speaking"); this.setCallStatus("Listening..."); } }, clean.length * 180 + 2500);
    } catch {}
  },
  stopSpeaking() {
    try { if (typeof TTS !== "undefined" && TTS.stop) TTS.stop(); } catch {}
    try { window.speechSynthesis.cancel(); } catch {}
    if (this._ttsFallback) { clearTimeout(this._ttsFallback); this._ttsFallback = null; }
    this.call.ttsSpeaking = false;
    this.$("call-avatar-wrap")?.classList.remove("speaking");
    this.$("call-wave")?.classList.remove("playing");
  },
  setCallStatus(text) { const el = this.$("call-status"); if (el) el.textContent = text; },
  async startVoiceCall() {
    if (!this.currentChar) { this.toast("Ouvre d'abord un chat"); return; }
    if (this.call.active) return;
    this.openCallUI();
    const ok = await this.startLiveCall();
    if (!ok) {
      this.toast("Appel indisponible: " + (this._liveError || "connexion"));
      this.endVoiceCall();
    }
  },
  async startLiveCall() {
    this._liveError = "";
    try {
      const base = (typeof CONFIG !== "undefined" && CONFIG.API_BASE ? CONFIG.API_BASE : "").replace(/\/+$/, "");
      if (!base) { this._liveError = "API_BASE manquant"; return false; }
      const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
      const tokenRes = await fetch(`${base}/api/live-token`, { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" });
      const tokenData = await tokenRes.json().catch(() => ({}));
      if (!tokenRes.ok || !tokenData.token) { stream.getTracks().forEach(t => t.stop()); this._liveError = tokenData.error || ("token " + tokenRes.status); return false; }
      const L = this._live;
      L.stream = stream; L.ready = false; L.userText = ""; L.aiText = ""; L.sources = []; L.nextPlayTime = 0;
      L.playCtx = new (window.AudioContext || window.webkitAudioContext)({ sampleRate: 24000 });
      L.playGain = L.playCtx.createGain(); L.playGain.connect(L.playCtx.destination);
      await L.playCtx.resume().catch(() => {});
      const wsUrl = `wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1alpha.GenerativeService.BidiGenerateContentConstrained?access_token=${encodeURIComponent(tokenData.token)}`;
      const ws = new WebSocket(wsUrl); L.ws = ws;
      const opened = await new Promise(resolve => {
        const timer = setTimeout(() => resolve(false), 8000);
        ws.onopen = () => { clearTimeout(timer); resolve(true); };
        ws.onerror = () => { clearTimeout(timer); resolve(false); };
        ws.onclose = (e) => { clearTimeout(timer); if (!L.ready) this._liveError = `ws ${e.code} ${e.reason || ""}`.trim(); resolve(false); };
      });
      if (!opened) { if (!this._liveError) this._liveError = "websocket"; this.endLiveCall(true); return false; }
      ws.onmessage = async (ev) => {
        let msg = ev.data;
        if (msg instanceof Blob) msg = await msg.text();
        let data; try { data = JSON.parse(msg); } catch { return; }
        if (data.setupComplete) {
          L.ready = true;
          this.setCallStatus("Listening...");
          const first = `[L'appel vient de commencer, c'est toi qui décroches. Dis bonjour naturellement, en une phrase courte, comme en décrochant un appel, puis attends que je parle.]`;
          try { ws.send(JSON.stringify({ clientContent: { turns: [{ role: "user", parts: [{ text: first }] }], turnComplete: true } })); } catch {}
          return;
        }
        const sc = data.serverContent;
        if (!sc) return;
        if (sc.interrupted) { this.liveStopPlayback(); this.flushLiveTexts(); return; }
        if (sc.inputTranscription?.text) { L.userText += sc.inputTranscription.text; if (this.$("call-transcript")) this.$("call-transcript").textContent = L.userText; }
        if (sc.outputTranscription?.text) { L.aiText += sc.outputTranscription.text; if (this.$("call-transcript")) this.$("call-transcript").textContent = L.aiText; }
        const parts = sc.modelTurn?.parts || [];
        for (const part of parts) {
          if (part.inlineData?.data && (part.inlineData.mimeType || "").includes("audio")) this.livePlay(part.inlineData.data);
        }
        if (sc.turnComplete) { this.flushLiveTexts(); this.call.ttsSpeaking = false; this.setCallStatus("Listening..."); }
      };
      ws.onclose = (e) => { if (this.call.active && this.call.live) { this.toast("Appel terminé (" + e.code + ")"); this.endLiveCall(); } };
      ws.onerror = () => {};
      const voice = LIVE_VOICES[this.currentChar.id] || (this.currentChar.gender === "female" ? "Aoede" : "Puck");
      const setup = {
        setup: {
          model: "models/gemini-2.5-flash-native-audio-preview-12-2025",
          generationConfig: { responseModalities: ["AUDIO"], speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: voice } } } },
          systemInstruction: { parts: [{ text: this.livePrompt() }] },
          inputAudioTranscription: {}, outputAudioTranscription: {},
          realtimeInputConfig: { automaticActivityDetection: { disabled: false, startOfSpeechSensitivity: "START_SENSITIVITY_HIGH", endOfSpeechSensitivity: "END_SENSITIVITY_HIGH", prefixPaddingMs: 300, silenceDurationMs: 700 } }
        }
      };
      ws.send(JSON.stringify(setup));
      const ctx = new (window.AudioContext || window.webkitAudioContext)({ sampleRate: 16000 });
      L.audioCtx = ctx;
      await ctx.resume().catch(() => {});
      const workletCode = `class CaptureProcessor extends AudioWorkletProcessor { process(inputs) { const ch = inputs[0] && inputs[0][0]; if (ch) this.port.postMessage(ch.slice(0)); return true; } } registerProcessor('capture-processor', CaptureProcessor);`;
      const blobUrl = URL.createObjectURL(new Blob([workletCode], { type: "application/javascript" }));
      await ctx.audioWorklet.addModule(blobUrl);
      const source = ctx.createMediaStreamSource(stream); L.sourceNode = source;
      const node = new AudioWorkletNode(ctx, "capture-processor"); L.workletNode = node;
      node.port.onmessage = (e) => {
        if (!L.ready || ws.readyState !== WebSocket.OPEN || !this.call.micEnabled) return;
        const f32 = e.data; const pcm = new Int16Array(f32.length);
        for (let i = 0; i < f32.length; i++) { const s = Math.max(-1, Math.min(1, f32[i])); pcm[i] = s < 0 ? s * 0x8000 : s * 0x7FFF; }
        let bin = ""; const bytes = new Uint8Array(pcm.buffer);
        for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
        try { ws.send(JSON.stringify({ realtimeInput: { audio: { data: btoa(bin), mimeType: "audio/pcm;rate=16000" } } })); } catch {}
      };
      source.connect(node);
      this.call.live = true;
      return true;
    } catch (e) {
      console.error("live call error", e);
      this._liveError = e.name || e.message || "erreur";
      this.endLiveCall(true);
      return false;
    }
  },
  livePrompt() {
    const char = this.currentChar;
    const conv = this.state.conversations[char.id] || { messages: [], closeness: 5, phase: "meeting", tension: 0 };
    const lang = (typeof I18N !== "undefined" ? I18N.lang : "fr") || "fr";
    const user = this.state.userProfile || {};
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || "";
    const nowLocal = new Date().toLocaleString("fr-FR", { weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" });
    const recent = (conv.messages || []).filter(m => typeof m.content === "string" && !m.content.startsWith("{")).slice(-8).map(m => `${m.role === "user" ? "Lui" : "Toi"}: ${m.content}`).join("\n");
    const desc = char.description?.[lang] || char.description?.fr || "";
    const tag = char.tagline?.[lang] || char.tagline?.fr || "";
    return `Tu es ${char.name}, ${char.age || 24} ans, tu vis à ${char.city || "Paris"}${char.country ? ", " + char.country : ""}. ${tag} ${desc}
Traits: ${(char.traits || []).join(", ")}.
Tu es en APPEL VOCAL en direct avec ${user.name || "lui"}${user.age ? ", " + user.age + " ans" : ""}${user.city ? ", qui vit à " + user.city : ""}. Ce n'est pas un chat écrit, c'est une vraie conversation parlée.
Date et heure chez lui maintenant: ${nowLocal} (${tz}). Tiens-en compte naturellement (s'il est tard, tu peux le remarquer, etc.).
Relation: phase ${conv.phase || "meeting"}, proximité ${conv.closeness || 5}/100, tension ${conv.tension || 0}/100.
${recent ? "Vos derniers messages écrits juste avant l'appel:\n" + recent : ""}
Règles de l'appel:
- Parle comme une vraie personne au téléphone: phrases courtes, naturelles, spontanées. 1 à 3 phrases max par tour, puis laisse-le parler.
- Réagis à ce qu'il dit, pose des questions, ris si c'est drôle, montre tes émotions dans ta voix.
- Langue: réponds dans la langue qu'il utilise. Par défaut le français, familier et chaleureux.
- Jamais de listes, jamais de markdown, jamais "en tant qu'IA". Tu es ${char.name}, point.
- Si tu n'entends pas bien, dis-le simplement et demande de répéter.
- Tu as ta propre vie (cours, travail, amis, fatigue), parle-en naturellement si ça vient.`;
  },
  livePlay(base64) {
    const L = this._live;
    if (!L.playCtx) return;
    if (L.playCtx.state === "suspended") L.playCtx.resume().catch(() => {});
    const bin = atob(base64); const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    const view = new DataView(bytes.buffer);
    const frames = Math.floor(bytes.length / 2);
    const buffer = L.playCtx.createBuffer(1, frames, 24000);
    const ch = buffer.getChannelData(0);
    for (let i = 0; i < frames; i++) ch[i] = view.getInt16(i * 2, true) / 0x8000;
    const src = L.playCtx.createBufferSource();
    src.buffer = buffer; src.connect(L.playGain);
    const now = L.playCtx.currentTime;
    if (!L.nextPlayTime || L.nextPlayTime < now + 0.05) L.nextPlayTime = now + 0.25;
    const startAt = L.nextPlayTime;
    src.start(startAt);
    L.nextPlayTime = startAt + buffer.duration;
    L.sources.push(src);
    src.onended = () => { L.sources = L.sources.filter(s => s !== src); };
    this.call.ttsSpeaking = true;
    this.$("call-avatar-wrap")?.classList.add("speaking");
    this.$("call-wave")?.classList.add("playing");
    this.setCallStatus(`${this.currentChar.name} is speaking...`);
  },
  liveStopPlayback() {
    const L = this._live;
    (L.sources || []).forEach(s => { try { s.stop(); } catch {} });
    L.sources = []; L.nextPlayTime = 0;
    this.call.ttsSpeaking = false;
    this.$("call-avatar-wrap")?.classList.remove("speaking");
    this.$("call-wave")?.classList.remove("playing");
  },
  flushLiveTexts() {
    const L = this._live;
    const conv = this.state.conversations[this.currentChar.id];
    if (!conv) return;
    const u = (L.userText || "").trim(); const a = (L.aiText || "").trim();
    L.userText = ""; L.aiText = "";
    if (u) { conv.messages.push({ role: "user", content: u, t: Date.now(), callOnly: true }); this.applyRelationshipDynamics(u); }
    if (a) conv.messages.push({ role: "assistant", content: a, t: Date.now(), callOnly: true });
    if (u || a) { conv.lastActive = Date.now(); try { Storage.save(this.state); } catch {}; this.renderChats(); }
  },
  endLiveCall(silent = false) {
    const L = this._live;
    try { this.flushLiveTexts(); } catch {}
    try { L.ws?.close(); } catch {}
    try { L.stream?.getTracks().forEach(t => t.stop()); } catch {}
    try { L.workletNode?.disconnect(); L.sourceNode?.disconnect(); } catch {}
    try { L.audioCtx?.close(); } catch {}
    this.liveStopPlayback();
    try { L.playCtx?.close(); } catch {}
    this._live = { ws: null, stream: null, audioCtx: null, workletNode: null, sourceNode: null, playCtx: null, playGain: null, nextPlayTime: 0, sources: [], ready: false, userText: "", aiText: "" };
    this.call.live = false;
    if (!silent) this.endVoiceCall();
  },
  openCallUI() {
    this.call.active = true; this.call.startedAt = Date.now(); this.call.micEnabled = true; this.call.speakerEnabled = true; this.call.ttsSpeaking = false;
    const screen = this.$("call-overlay"); if (screen) screen.classList.add("active");
    if (this.$("call-avatar")) this.$("call-avatar").src = this.currentChar.image;
    if (this.$("call-name")) this.$("call-name").textContent = this.currentChar.name;
    if (this.$("call-transcript")) this.$("call-transcript").textContent = "";
    if (this.$("call-mic")) this.$("call-mic").classList.add("active");
    if (this.$("call-speaker")) this.$("call-speaker").classList.add("active");
    this.setCallStatus("Connecting...");
    this.updateCallTimer();
    clearInterval(this.call.timer); this.call.timer = setInterval(() => this.updateCallTimer(), 1000);
  },
  updateCallTimer() {
    const sec = Math.max(0, Math.floor((Date.now() - this.call.startedAt) / 1000));
    const mm = String(Math.floor(sec / 60)).padStart(2, "0"); const ss = String(sec % 60).padStart(2, "0");
    if (this.$("call-timer")) this.$("call-timer").textContent = `${mm}:${ss}`;
  },
  toggleCallMic() {
    this.call.micEnabled = !this.call.micEnabled;
    if (this._live.stream) this._live.stream.getAudioTracks().forEach(t => t.enabled = this.call.micEnabled);
    if (this.$("call-mic")) this.$("call-mic").classList.toggle("active", this.call.micEnabled);
    this.setCallStatus(this.call.micEnabled ? "Listening..." : "Muted");
  },
  toggleCallSpeaker() {
    this.call.speakerEnabled = !this.call.speakerEnabled;
    if (this.$("call-speaker")) this.$("call-speaker").classList.toggle("active", this.call.speakerEnabled);
    if (this._live.playGain) this._live.playGain.gain.value = this.call.speakerEnabled ? 1 : 0.15;
    this.toast(this.call.speakerEnabled ? "Speaker ON" : "Speaker OFF");
  },
  endVoiceCall() {
    if (this.call.live) { this.call.live = false; this.endLiveCall(true); }
    this.call.active = false; this.call.ttsSpeaking = false;
    clearInterval(this.call.timer);
    this.stopSpeaking();
    if (this.$("call-overlay")) this.$("call-overlay").classList.remove("active");
    this.$("call-avatar-wrap")?.classList.remove("speaking");
    this.$("call-wave")?.classList.remove("playing");
    this.renderMessages(); this.renderChats();
  },
  startVoiceNote() { this.toggleVoiceRecorder(); },
  async toggleVoiceRecorder() {
    if (this.recorder.active) { this.stopVoiceRecorder(); return; }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      this.recorder.stream = stream;
      this.recorder.mediaRecorder = new MediaRecorder(stream);
      const chunks = [];
      this.recorder.mediaRecorder.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };
      this.recorder.mediaRecorder.onstop = async () => {
        this.recorder.active = false; this.recorder.stream?.getTracks().forEach(t => t.stop());
        const blob = new Blob(chunks, { type: "audio/webm" });
        const reader = new FileReader();
        reader.onloadend = () => {
          const base64 = String(reader.result || "").split(",")[1] || "";
          this.pendingMedia = { type: "audio", mimeType: "audio/webm", data: base64, thumbnail: null };
          if (this.$("media-preview-bar")) this.$("media-preview-bar").style.display = "flex";
          if (this.$("media-preview-content")) this.$("media-preview-content").innerHTML = `<span>🎤 Voice message ready</span>`;
          this.toast("🎤 Voice message ready - tap send");
        };
        reader.readAsDataURL(blob);
      };
      this.recorder.mediaRecorder.start(); this.recorder.active = true; this.toast("🎤 Recording... tap again to stop");
    } catch { this.toast("Microphone permission denied"); }
  },
  stopVoiceRecorder() { try { this.recorder.mediaRecorder?.stop(); } catch {} },

  startProactiveLoop() {
    if (this._proactiveTimer) clearInterval(this._proactiveTimer);
    this._proactiveTimer = setInterval(() => this.checkProactive(), 60000);
  },
  async checkProactive() {
    const p = this.state.userProfile || {};
    if (!p.proactive) return;
    const absenceMs = Math.max(1, p.absence || 6) * 3600000;
    for (const [charId, conv] of Object.entries(this.state.conversations || {})) {
      if (!conv.lastActive || Date.now() - conv.lastActive < absenceMs) continue;
      if (this._proactiveSent[charId] && Date.now() - this._proactiveSent[charId] < absenceMs) continue;
      const last = (conv.messages || [])[conv.messages.length - 1];
      if (last && last.role === "assistant" && Date.now() - (last.t || 0) < absenceMs) continue;
      this._proactiveSent[charId] = Date.now();
      const char = this.allCharacters().find(c => c.id === charId); if (!char) continue;
      const prevChar = this.currentChar;
      this.currentChar = char;
      const savedBusy = this.busy; this.busy = false;
      await this.sendUserText("[L'utilisateur est absent depuis longtemps. Envoie-lui un message spontané, court et naturel, comme si tu pensais à lui.]", null, false).catch(() => {});
      const c2 = this.state.conversations[charId];
      if (c2) { c2.unread = (c2.unread || 0) + 1; try { Storage.save(this.state); } catch {} }
      this.currentChar = prevChar; this.busy = savedBusy;
      this.updateChatsBadge(); this.renderChats(); this.renderCharacterGrids();
      try { if ("Notification" in window && Notification.permission === "granted") new Notification(char.name, { body: "Tu me manques... 💬", icon: char.image }); } catch {}
      break;
    }
  },

  shareCharacter() {
    const char = this.currentChar; if (!char) return;
    const text = `Découvre ${char.name} sur Veyra 💜`;
    const url = location.href;
    if (navigator.share) navigator.share({ title: char.name, text, url }).catch(() => {});
    else if (navigator.clipboard) navigator.clipboard.writeText(`${text} ${url}`).then(() => this.toast("Link copied ✓")).catch(() => this.toast("Share: " + url));
    else this.toast("Share: " + url);
  },
  addToLibrary() {
    const char = this.currentChar; if (!char) return;
    if (!(this.state.customCharacters || []).some(c => c.id === char.id)) {
      this.state.customCharacters.push({ ...char });
      try { Storage.save(this.state); } catch {}
      this.toast("Added to Library ✓"); this.renderLibrary(); this.renderProfile(); this.openCharacterSheet(char.id);
    } else this.toast("Already in Library");
  },
  deleteCharacter(charId) {
    this.state.customCharacters = (this.state.customCharacters || []).filter(c => c.id !== charId);
    delete this.state.conversations[charId];
    try { Storage.save(this.state); } catch {}
    this.renderCharacterGrids(); this.renderLibrary(); this.renderProfile(); this.renderChats();
    this.$("char-sheet")?.classList.remove("active");
    this.toast("Character deleted");
  },

  bindCreateEvents() {
    if (this.$("btn-create-save")) this.$("btn-create-save").onclick = () => this.handleCreateSubmit();
    const photoInput = this.$("create-avatar-file");
    if (photoInput) photoInput.onchange = () => {
      const file = photoInput.files?.[0]; if (!file) return;
      const reader = new FileReader();
      reader.onloadend = () => {
        this._createPhoto = reader.result;
        if (this.$("create-avatar-preview")) { this.$("create-avatar-preview").src = reader.result; this.$("create-avatar-preview").style.display = "block"; }
        if (this.$("create-upload-placeholder")) this.$("create-upload-placeholder").style.display = "none";
        if (this.$("create-preview-avatar")) this.$("create-preview-avatar").innerHTML = `<img src="${reader.result}" style="width:100%;height:100%;object-fit:cover;border-radius:inherit;">`;
      };
      reader.readAsDataURL(file);
    };
    if (this.$("create-country-btn")) this.$("create-country-btn").onclick = () => {
      const countries = Object.keys(COUNTRIES);
      this.openActionSheet("Country", countries.map(c => ({ label: c, icon: "📍", onClick: () => {
        if (this.$("create-country")) this.$("create-country").value = c;
        if (this.$("create-country-btn")) this.$("create-country-btn").textContent = "📍 " + c;
      } })));
    };
  },
  handleCreateSubmit() {
    const name = this.$("create-name")?.value.trim();
    if (!name) { this.toast("Donne un nom à ton personnage"); return; }
    const personality = this.$("create-personality")?.value.trim() || "";
    const backstory = this.$("create-backstory")?.value.trim() || "";
    const country = this.$("create-country")?.value || "France";
    const city = this.$("create-city")?.value.trim() || "Paris";
    const style = this.$("create-style")?.value || "Friendly";
    const persona = [personality, backstory, "Style: " + style].filter(Boolean).join(". ");
    const id = name.toLowerCase().replace(/[^a-z0-9]+/g, "_") + "_" + Math.random().toString(36).slice(2, 7);
    const char = {
      id, name, gender: "female", age: 24, city, country, category: "custom", badge: "Custom",
      image: this._createPhoto || (typeof CONFIG !== "undefined" ? CONFIG.DEFAULT_AVATAR : ""),
      tagline: { fr: personality.slice(0, 60) || "Personnage créé par toi", en: personality.slice(0, 60) || "Created by you" },
      description: { fr: persona, en: persona }, persona,
      opening: { fr: `Salut ! Moi c'est ${name} 😊`, en: `Hi! I'm ${name} 😊` },
      traits: personality ? personality.split(",").map(s => s.trim()).filter(Boolean).slice(0, 4) : [],
      likes: 0, chats: 0, weekChats: 0, rating: 0, rating_count: 0, views: 0, isCustom: true, isFeatured: false
    };
    this.state.customCharacters.push(char);
    try { Storage.save(this.state); } catch {}
    this._createPhoto = null;
    this.toast(`${name} créé(e) ✓`);
    this.renderCharacterGrids(); this.renderLibrary(); this.renderProfile();
    this.switchTab("library");
  },

  bindEvents() {
    const on = (id, fn) => { const el = this.$(id); if (el) el.onclick = fn; };
    document.querySelectorAll(".nav-item").forEach(btn => { btn.onclick = () => this.switchTab(btn.dataset.tab); });
    document.querySelectorAll("[data-go]").forEach(btn => { btn.onclick = () => this.switchTab(btn.dataset.go); });
    document.querySelectorAll("[data-goto-home]").forEach(btn => { btn.onclick = () => this.switchTab("home"); });
    document.querySelectorAll("[data-filter]").forEach(btn => {
      btn.onclick = () => { this.filter = btn.dataset.filter; document.querySelectorAll("[data-filter]").forEach(b => b.classList.toggle("active", b === btn)); this.renderCharacterGrids(); };
    });
    document.querySelectorAll("[data-see]").forEach(btn => { btn.onclick = () => this.openAllSheet(btn.dataset.see); });
    const search = this.$("explore-search");
    if (search) search.oninput = () => { this.query = search.value; this.renderCharacterGrids(); };
    const chatsSearch = this.$("chats-search");
    if (chatsSearch) chatsSearch.oninput = () => { this.chatsQuery = chatsSearch.value; this.renderChats(); };
    on("all-sheet-back", () => this.$("all-sheet")?.classList.remove("active"));
    on("sheet-back", () => this.$("char-sheet")?.classList.remove("active"));
    on("sheet-start-chat", () => { if (this.currentChar) this.openChat(this.currentChar.id); });
    on("sheet-share", () => this.shareCharacter());
    on("sheet-add-lib", () => this.addToLibrary());
    on("sheet-more", () => { if (this.currentChar) this.openActionSheet(this.currentChar.name, [
      { label: "Start Chat", icon: "💬", onClick: () => this.openChat(this.currentChar.id) },
      { label: "Voice Call", icon: "📞", onClick: () => this.openChat(this.currentChar.id).then(() => this.startVoiceCall()) },
      { label: "Share", icon: "↗", onClick: () => this.shareCharacter() }
    ]); });
    on("created-by-box", () => { if (this.currentChar) this.openCreatorSheet(this.currentChar.id); });
    on("creator-back", () => this.$("creator-sheet")?.classList.remove("active"));
    on("btn-back", () => { document.body.classList.remove("chat-open"); this.$("screen-chat")?.classList.remove("active"); this.renderChats(); this.renderCharacterGrids(); });
    on("btn-send", () => this.sendMessage());
    const chatInput = this.$("input");
    if (chatInput) chatInput.onkeydown = (e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); this.sendMessage(); } };
    on("btn-call", () => this.startVoiceCall());
    on("call-end", () => this.endVoiceCall());
    on("call-mic", () => this.toggleCallMic());
    on("call-speaker", () => this.toggleCallSpeaker());
    on("btn-more", () => { if (this.currentChar) this.openActionSheet(this.currentChar.name, [
      { label: "View Profile", icon: "👤", onClick: () => this.openCharacterSheet(this.currentChar.id) },
      { label: "Voice Call", icon: "📞", onClick: () => this.startVoiceCall() },
      { label: "Share", icon: "↗", onClick: () => this.shareCharacter() },
      { label: "Clear Chat", icon: "🗑️", danger: true, onClick: () => {
        const conv = this.state.conversations[this.currentChar.id];
        if (conv) { conv.messages = []; conv.unread = 0; try { Storage.save(this.state); } catch {}; this.renderMessages(); this.renderChats(); this.toast("Conversation effacée"); }
      } }
    ]); });
    on("tool-mic", () => this.toggleVoiceRecorder());
    on("tool-wave", () => this.toggleVoiceRecorder());
    const mediaInput = this.$("media-input");
    on("btn-plus", () => mediaInput?.click());
    on("tool-image", () => mediaInput?.click());
    on("tool-video", () => mediaInput?.click());
    if (mediaInput) mediaInput.onchange = () => {
      const file = mediaInput.files?.[0]; if (!file) return;
      const reader = new FileReader();
      reader.onloadend = () => {
        const dataUrl = String(reader.result || "");
        const base64 = dataUrl.split(",")[1] || "";
        const type = file.type.startsWith("image") ? "image" : file.type.startsWith("video") ? "video" : "audio";
        this.pendingMedia = { type, mimeType: file.type, data: base64, thumbnail: type === "image" ? dataUrl : null };
        if (this.$("media-preview-bar")) this.$("media-preview-bar").style.display = "flex";
        if (this.$("media-preview-content")) this.$("media-preview-content").innerHTML = type === "image" ? `<img src="${dataUrl}">` : `<span>${type === "video" ? "🎥" : "🎤"} ${file.name}</span>`;
      };
      reader.readAsDataURL(file);
    };
    on("btn-remove-media", () => this.clearPendingMedia());
    document.querySelectorAll(".profile-tab").forEach(btn => { btn.onclick = () => { this.profileTab = btn.dataset.profileTab; this.renderProfile(); }; });
    on("profile-edit-btn", () => this.openEditProfile());
    on("profile-settings-btn2", () => this.switchTab("settings"));
    on("profile-bell-btn", () => this.toast("No new notifications"));
    on("profile-more-btn", () => this.openActionSheet("Profile", [
      { label: "Edit Profile", icon: "✏️", onClick: () => this.openEditProfile() },
      { label: "Settings", icon: "⚙️", onClick: () => this.switchTab("settings") },
      { label: "Share Profile", icon: "↗", onClick: () => {
        const p = this.state.userProfile || {};
        const text = `Suis-moi sur Veyra : ${p.handle || ""}`;
        if (navigator.share) navigator.share({ title: "Veyra", text, url: location.href }).catch(() => {});
        else if (navigator.clipboard) navigator.clipboard.writeText(text + " " + location.href).then(() => this.toast("Link copied ✓"));
      } }
    ]));
    const profilePhoto = this.$("profile-photo-file");
    on("profile-change-photo", () => profilePhoto?.click());
    if (profilePhoto) profilePhoto.onchange = () => {
      const file = profilePhoto.files?.[0]; if (!file) return;
      const reader = new FileReader();
      reader.onloadend = () => { this.state.userProfile.avatar = reader.result; try { Storage.save(this.state); } catch {}; this.syncProfileToCloudflare(); this.renderProfile(); this.toast("Photo mise à jour ✓"); };
      reader.readAsDataURL(file);
    };
    on("st-save", () => this.saveEditProfile());
    on("edit-profile-back", () => this.switchTab("profile"));
    on("settings-back", () => this.switchTab("profile"));
    on("settings-profile-card", () => this.openEditProfile());
    on("lib-settings", () => this.switchTab("settings"));
    on("chats-search-btn", () => this.$("chats-search")?.focus());
    on("see-all-recent", () => this.switchTab("chats"));
    on("st-reset", () => this.openActionSheet("Reset all data", [
      { label: "Tout effacer", icon: "🗑️", danger: true, onClick: () => { try { localStorage.clear(); } catch {}; location.reload(); } }
    ]));
    document.querySelectorAll("[data-gender]").forEach(btn => { btn.onclick = () => { document.querySelectorAll("[data-gender]").forEach(b => b.classList.remove("active")); btn.classList.add("active"); }; });
    const avatarInput = this.$("st-avatar-file");
    if (avatarInput) avatarInput.onchange = () => {
      const file = avatarInput.files?.[0]; if (!file) return;
      const reader = new FileReader();
      reader.onloadend = () => { this._editAvatar = reader.result; if (this.$("st-avatar-prev")) this.$("st-avatar-prev").src = reader.result; };
      reader.readAsDataURL(file);
    };
    on("premium-close", () => this.$("premium-sheet")?.classList.remove("active"));
    on("action-cancel", () => this.$("action-sheet")?.classList.remove("active"));
    const actionSheet = this.$("action-sheet");
    if (actionSheet) actionSheet.onclick = (e) => { if (e.target === actionSheet) actionSheet.classList.remove("active"); };
    const premiumSheet = this.$("premium-sheet");
    if (premiumSheet) premiumSheet.onclick = (e) => { if (e.target === premiumSheet) premiumSheet.classList.remove("active"); };
  }
};

window.App = App;
window.openSupport = openSupport;
document.addEventListener("DOMContentLoaded", () => App.init());
if (document.readyState !== "loading") App.init();