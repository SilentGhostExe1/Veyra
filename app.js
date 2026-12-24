// ===== SUPPORT - Veyra Studio =====
function openSupport() {
  window.location.href = "mailto:veyraappstudio@gmail.com?subject=Aide Veyra&body=Bonjour Veyra Studio,";
}
const COUNTRIES = { "Haiti": "America/Port-au-Prince", "France": "Europe/Paris", "United States": "America/New_York", "Canada": "America/Toronto", "Dominican Republic": "America/Santo_Domingo", "Brazil": "America/Sao_Paulo", "Mexico": "America/Mexico_City", "Spain": "Europe/Madrid", "United Kingdom": "Europe/London", "Germany": "Europe/Berlin", "Italy": "Europe/Rome", "Senegal": "Africa/Dakar", "Côte d’Ivoire": "Africa/Abidjan", "Nigeria": "Africa/Lagos", "Japan": "Asia/Tokyo", "South Korea": "Asia/Seoul" };
const LIVE_VOICES = { luna: "Aoede", mia: "Kore", aria: "Aoede", jade: "Kore", lina: "Aoede", elena: "Kore", nova: "Kore", kai: "Puck", zeno: "Charon", leo: "Puck", marc: "Charon", rex: "Fenrir", vik: "Charon" };
const VEYRA_LOGO = "logo.png";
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
  _callPendingText: "",
  _callSilenceTimer: null,
  _toastTimer: null,
  _ttsFallback: null,
  _boundSettings: false,
  _proactiveTimer: null,
  _proactiveSent: {},

  init() {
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
      // CORRECTION : ne rouvrir la fiche que si elle est deja affichee
      if (this.currentChar && this.$("char-sheet")?.classList.contains("active")) this.openCharacterSheet(this.currentChar.id);
      if (this.currentCreator && this.$("creator-sheet")?.classList.contains("active")) {
        // CORRECTION : mettre a jour les compteurs affiches sur la page createur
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
    clearTimeout(this._toastTimer); this._toastTimer = setTimeout(() => t.classList.remove("show"), 2200);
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
          // CORRECTION : compteurs uniquement depuis Cloudflare, jamais le 0 en dur du perso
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
    // CORRECTION : chiffres frais a chaque ouverture de la page createur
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
    if (this.$("sheet-stats-detail")) this.$("sheet-stats-detail").textContent = `★ ${Number(char.rating || 0).toFixed(1)} (${char.rating_count || 0} avis) • ${this.formatCount(char.chats || 0)} chats`;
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
    const likeBtnSheet = this.$("sheet-like-btn");
    if (likeBtnSheet) { const isLiked = (this.state.likedCharacters || []).includes(charId); likeBtnSheet.textContent = isLiked ? "♥ Liked" : "♡ Like"; likeBtnSheet.classList.toggle("liked", isLiked); likeBtnSheet.onclick = () => this.toggleLike(charId); }
    const addBtn = this.$("sheet-add-lib");
    if (addBtn) { const inLib = (this.state.customCharacters || []).some(c => c.id === char.id); addBtn.classList.toggle("saved", inLib); addBtn.innerHTML = inLib ? `<svg><use href="#ico-check"/></svg> In Library` : `<svg><use href="#ico-bookmark"/></svg> Add to Library`; }
    // CORRECTION navigation : fermer la page createur et le voir-tout avant d'ouvrir la fiche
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
        if (action === "help") this.toast("Help Center - support@veyra.app");
        if (action === "terms") this.toast("Terms & Privacy - veyra.app/terms");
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
      const img = document.createElement("img"); img.className = "msg-media"; img.src = parsed.data; bubble.appendChild(img);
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
    async handleMediaFile(file) {
    if (!file) return;
    if (file.type.startsWith("image/")) { const dataUrl = await this.compressImageFile(file, 512, 0.72); this.pendingMedia = { type: "image", data: dataUrl }; }
    else if (file.type.startsWith("video/")) { const thumb = await this.extractVideoThumbnail(file); this.pendingMedia = { type: "video", thumbnail: thumb || "", filename: file.name }; }
    const bar = this.$("media-preview-bar"), content = this.$("media-preview-content");
    if (!bar || !content) return;
    bar.style.display = "flex"; content.innerHTML = "";
    if (this.pendingMedia.type === "image") { const img = document.createElement("img"); img.src = this.pendingMedia.data; content.appendChild(img); content.append(" Photo ready"); }
    else { if (this.pendingMedia.thumbnail) { const img = document.createElement("img"); img.src = this.pendingMedia.thumbnail; content.appendChild(img); } content.append(" Video ready"); }
  },
  compressImageFile(file, maxSize = 512, quality = 0.72) {
    return new Promise(resolve => {
      const reader = new FileReader();
      reader.onload = () => {
        const img = new Image();
        img.onload = () => {
          let w = img.width, h = img.height;
          if (w > h && w > maxSize) { h = Math.round(h * maxSize / w); w = maxSize; }
          else if (h > maxSize) { w = Math.round(w * maxSize / h); h = maxSize; }
          const canvas = document.createElement("canvas"); canvas.width = w; canvas.height = h;
          canvas.getContext("2d").drawImage(img, 0, 0, w, h);
          resolve(canvas.toDataURL("image/jpeg", quality));
        };
        img.onerror = () => resolve(reader.result); img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
  },
  extractVideoThumbnail(file) {
    return new Promise(resolve => {
      const video = document.createElement("video"); video.preload = "metadata"; video.muted = true; video.playsInline = true;
      const url = URL.createObjectURL(file); video.src = url;
      video.onloadeddata = () => { video.currentTime = Math.min(0.5, video.duration / 3 || 0.1); };
      video.onseeked = () => {
        const canvas = document.createElement("canvas");
        const scale = Math.min(1, 512 / Math.max(video.videoWidth, video.videoHeight, 1));
        canvas.width = Math.max(1, Math.round(video.videoWidth * scale)); canvas.height = Math.max(1, Math.round(video.videoHeight * scale));
        canvas.getContext("2d").drawImage(video, 0, 0, canvas.width, canvas.height);
        const dataUrl = canvas.toDataURL("image/jpeg", 0.65); URL.revokeObjectURL(url); resolve(dataUrl);
      };
      video.onerror = () => { URL.revokeObjectURL(url); resolve(""); };
    });
  },

  startProactiveLoop() {
    if (this._proactiveTimer) clearInterval(this._proactiveTimer);
    this._proactiveTimer = setInterval(() => this.maybeSendProactive(), 30000);
    setTimeout(() => this.maybeSendProactive(), 10000);
  },
  async maybeSendProactive() {
    try {
      const p = this.state.userProfile || {};
      if (!p.proactive) return;
      if (document.hidden) return;
      if (this.busy || this.call.active) return;
      const absenceMin = Number(p.absence || 6);
      const now = Date.now();
      const all = Object.entries(this.state.conversations || {}).sort((a, b) => (b[1].lastActive || 0) - (a[1].lastActive || 0));
      if (!all.length) return;
      const [charId, conv] = all[0];
      const msgs = conv.messages || [];
      if (!msgs.some(m => m.role === "user")) return;
      const last = msgs[msgs.length - 1];
      if (last && last.role === "assistant") return;
      if (conv._waitingReply) return;
      const inactiveMin = (now - (conv.lastActive || now)) / 60000;
      if (inactiveMin < absenceMin) return;
      const char = this.allCharacters().find(c => c.id === charId);
      if (!char) return;
      const emo = this.getEmotionalContext(charId);
      let reason = "inactive";
      if (emo.promise) reason = "promise_broken";
      else { const hour = new Date().getHours(); if (hour >= 6 && hour < 10) reason = "morning"; if (hour >= 21 || hour < 2) reason = "night"; }
      const res = await API.chat({
        characterId: char.id, character: char, userMessage: "", media: null,
        profile: this.state.userProfile, settings: this.state.settings,
        relationship: { phase: conv.phase, closeness: conv.closeness, mood: conv.mood, tension: conv.tension || 0 },
        emotional: emo, proactive: true,
        proactiveContext: { reason, minutesInactive: Math.round(inactiveMin) }, callMode: false
      });
      const fullText = (res.replies || []).join(" ").trim();
      if (!fullText) return;
      conv._waitingReply = true;
      if (this.currentChar?.id === char.id) { this.pushLocalMessage("assistant", fullText); }
      else {
        conv.unread = (conv.unread || 0) + 1; this.updateChatsBadge();
        conv.messages.push({ role: "assistant", content: fullText, t: Date.now() });
        try { Storage.save(this.state); } catch {}
        this.renderChats(); this.renderCharacterGrids();
      }
      if (res.state) {
        if (res.state.phase) conv.phase = res.state.phase;
        if (typeof res.state.closeness === "number") conv.closeness = res.state.closeness;
        if (typeof res.state.mood === "number") conv.mood = res.state.mood;
        if (typeof res.state.tension === "number") conv.tension = res.state.tension;
      }
      try { Storage.save(this.state); } catch {}
      this.updateRelationshipUI();
    } catch {}
  },

  async sendMessage(overrideText = null, overrideMedia = null, opts = {}) {
    if (this.busy || !this.currentChar) return;
    const input = this.$("input");
    const text = overrideText !== null ? String(overrideText).trim() : (input ? input.value.trim() : "");
    const media = overrideMedia || this.pendingMedia;
    if (!text && !media) return;
    if (overrideText === null && !overrideMedia && input) { input.value = ""; input.style.height = "auto"; }
    this.clearPendingMedia();
    this.checkPromiseOnReturn(this.currentChar.id);
    const _c = this.state.conversations[this.currentChar.id];
    if (_c) _c._waitingReply = false;
    this.applyRelationshipDynamics(text);
    const isCall = !!opts.silentCall;
    if (media && !isCall) this.pushLocalMessage("user", JSON.stringify({ type: media.type, data: media.type === "image" ? media.data : null, thumbnail: media.thumbnail || null, caption: text || "" }));
    else if (!isCall) this.pushLocalMessage("user", text);
    else { const conv = this.state.conversations[this.currentChar.id]; conv.messages.push({ role: "user", content: text, t: Date.now(), callOnly: true }); conv.lastActive = Date.now(); try { Storage.save(this.state); } catch {} }
    this.busy = true; if (this.$("btn-send")) this.$("btn-send").disabled = true;
    const typing = (this.call.active || isCall) ? null : this.showTyping();
    try {
      const conv = this.state.conversations[this.currentChar.id];
      const isCallMode = this.call.active || isCall;
      const emotional = this.getEmotionalContext(this.currentChar.id);
      const res = await API.chat({
        characterId: this.currentChar.id, character: this.currentChar, userMessage: text,
        media: (!isCall && media) ? { type: media.type, data: media.type === "image" || media.type === "audio" ? media.data : media.thumbnail, caption: text } : null,
        profile: this.state.userProfile, settings: this.state.settings,
        relationship: { phase: conv.phase, closeness: conv.closeness, mood: conv.mood, tension: conv.tension || 0, justReconciled: !!conv.justReconciled },
        emotional, proactive: false, callMode: isCallMode,
        voiceInstruction: isCallMode ? `Tu es en APPEL VOCAL avec l'utilisateur. Phrases tres courtes, 1-2 phrases max, naturelle, comme au telephone. Tu es ${this.currentChar.name}.` : ""
      });
      if (typing) typing.remove();
      this.currentChar.chats = (Number(this.currentChar.chats) || 0) + 1;
      this.currentChar.weekChats = (this.currentChar.weekChats || 0) + 1;
      this.applyServerReplies(res, { silentCall: isCall });
      this.renderCharacterGrids();
    } catch (err) {
      if (typing) typing.remove();
      if (!isCall) this.pushLocalMessage("assistant", "⚠️ " + (err.message || "Error"));
      this.call.sending = false;
      if (this.call.active && !this.call.live && this.call.micEnabled) this.startCallListening();
    } finally {
      this.busy = false; if (this.$("btn-send")) this.$("btn-send").disabled = false;
      this.call.sending = false;
    }
  },
  applyServerReplies(res, opts = {}) {
    const conv = this.state.conversations[this.currentChar.id]; if (!conv) return;
    const isCall = !!opts.silentCall || this.call.active;
    const fullText = (res.replies || []).join(" ").trim();
    if (fullText) {
      if (isCall) { conv.messages.push({ role: "assistant", content: fullText, t: Date.now(), callOnly: true }); }
      else { this.pushLocalMessage("assistant", fullText); }
    }
    if (res.state) {
      if (res.state.phase) conv.phase = res.state.phase;
      if (typeof res.state.closeness === "number") conv.closeness = res.state.closeness;
      if (typeof res.state.mood === "number") conv.mood = res.state.mood;
      if (typeof res.state.tension === "number") conv.tension = res.state.tension;
    }
    conv.lastActive = Date.now(); this.updateRelationshipUI(); try { Storage.save(this.state); } catch {}
    this.call.sending = false; this.busy = false;
    if (this.$("btn-send")) this.$("btn-send").disabled = false;
    if (this.call.live) return;
    if (this.call.active && this.call.speakerEnabled && res.replies?.length) {
      this.speakText(res.replies[res.replies.length - 1], this.currentChar, () => { if (this.call.active && this.call.micEnabled) this.startCallListening(); });
    } else if (this.call.active && this.call.micEnabled) { this.startCallListening(); }
  },
  pushLocalMessage(role, text) {
    const conv = this.state.conversations[this.currentChar.id]; if (!conv) return;
    const ts = Date.now(); conv.messages.push({ role, content: text, t: ts }); conv.lastActive = ts;
    this.appendMessageRow(role, text, ts); this.scrollToBottom(); try { Storage.save(this.state); } catch {}
  },
  showTyping() {
    const box = this.$("messages"); if (!box) return null;
    const row = document.createElement("div"); row.className = "msg-row ai";
    row.innerHTML = `<img class="msg-mini-avatar" src="${this.currentChar.image}" alt=""><div class="bubble typing"><span></span><span></span><span></span></div>`;
    box.appendChild(row); this.scrollToBottom(); return row;
  },
  scrollToBottom() { const box = this.$("messages"); if (box) setTimeout(() => { box.scrollTop = box.scrollHeight; }, 40); },
  setCallStatus(text) { const st = this.$("call-status"); if (st) st.textContent = text; },
  cleanForSpeech(text) {
    if (!text) return "";
    return text.replace(/\[rire\]/gi, " hahaha ").replace(/\[rires\]/gi, " hahaha ").replace(/\[sourire\]/gi, " ").replace(/\[soupir\]/gi, " hmmm ").replace(/haha+/gi, " hahaha ").replace(/mdr/gi, " mdr ").replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}\u{200D}]/gu, " ").replace(/[*_`~#<>]/g, " ").replace(/\s+/g, " ").trim();
  },
  speakText(text, character, onDone = null) {
    if (!("speechSynthesis" in window) || !text) { if (onDone) onDone(); return; }
    try {
      window.speechSynthesis.cancel();
      if (this._ttsFallback) { clearTimeout(this._ttsFallback); this._ttsFallback = null; }
      const clean = this.cleanForSpeech(text); if (!clean) { if (onDone) onDone(); return; }
      const lang = (typeof I18N !== "undefined" ? I18N.lang : "fr") || "fr";
      const utter = new SpeechSynthesisUtterance(clean);
      utter.lang = ({ fr: "fr-FR", en: "en-US", es: "es-ES" })[lang] || "fr-FR";
      utter.pitch = (character?.voice?.pitch ?? 1.1) + (Math.random() * 0.15 - 0.07);
      utter.rate = character?.voice?.rate ?? 1.05;
      if (this.call.active && !this.call.live) {
        this.call.ttsSpeaking = true;
        const tr = this.$("call-transcript"); if (tr) tr.textContent = text;
        this.setCallStatus(`${character.name} is speaking...`);
        this.$("call-avatar-wrap")?.classList.add("speaking"); this.$("call-wave")?.classList.add("playing");
      }
      let done = false;
      const finish = () => {
        if (done) return; done = true;
        if (this._ttsFallback) { clearTimeout(this._ttsFallback); this._ttsFallback = null; }
        if (this.call.active && !this.call.live) { this.call.ttsSpeaking = false; this.$("call-avatar-wrap")?.classList.remove("speaking"); this.$("call-wave")?.classList.remove("playing"); if (this.call.micEnabled) this.setCallStatus("🎙️ Listening... Parle, je t'écoute"); }
        if (onDone) onDone();
      };
      utter.onend = finish; utter.onerror = finish;
      const words = clean.split(/\s+/).length;
      const estimated = Math.min(20000, Math.max(2500, (words / 2.5) * 1000 + 1500));
      this._ttsFallback = setTimeout(finish, estimated);
      window.speechSynthesis.speak(utter);
    } catch { if (this.call.active) this.call.ttsSpeaking = false; if (onDone) onDone(); }
  },
  async ensureMicPermission() {
    try { if (!navigator.mediaDevices?.getUserMedia) return true; const stream = await navigator.mediaDevices.getUserMedia({ audio: true }); stream.getTracks().forEach(t => t.stop()); return true; }
    catch (err) { this.toast("Microphone permission required"); return false; }
  },

  // ===== APPEL TEMPS REEL GEMINI LIVE =====
  liveApiBase() { try { return (typeof CONFIG !== "undefined" && CONFIG.API_BASE ? CONFIG.API_BASE : "").replace(/\/+$/, ""); } catch { return ""; } },
  liveB64(float32) {
    const buf = new ArrayBuffer(float32.length * 2); const view = new DataView(buf);
    for (let i = 0; i < float32.length; i++) { const s = Math.max(-1, Math.min(1, float32[i])); view.setInt16(i * 2, s < 0 ? s * 0x8000 : s * 0x7fff, true); }
    const bytes = new Uint8Array(buf); let bin = "";
    for (let i = 0; i < bytes.length; i += 8192) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 8192));
    return btoa(bin);
  },
  liveDownsample(input, fromRate, toRate) {
    if (fromRate === toRate) return input;
    const ratio = fromRate / toRate; const len = Math.floor(input.length / ratio);
    const out = new Float32Array(len);
    for (let i = 0; i < len; i++) out[i] = input[Math.floor(i * ratio)];
    return out;
  },
  liveStopPlayback() {
    const L = this._live;
    L.sources.forEach(s => { try { s.stop(); } catch {} });
    L.sources = [];
    if (L.playCtx) L.nextPlayTime = L.playCtx.currentTime;
    this.$("call-avatar-wrap")?.classList.remove("speaking");
    this.$("call-wave")?.classList.remove("playing");
  },
  livePlay(base64) {
    const L = this._live;
    if (!L.playCtx) return;
    const bin = atob(base64); const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    const view = new DataView(bytes.buffer);
    const frames = Math.floor(bytes.length / 2);
    const buffer = L.playCtx.createBuffer(1, frames, 24000);
    const ch = buffer.getChannelData(0);
    for (let i = 0; i < frames; i++) ch[i] = view.getInt16(i * 2, true) / 0x8000;
    const src = L.playCtx.createBufferSource();
    src.buffer = buffer; src.connect(L.playGain);
    const startAt = Math.max(L.playCtx.currentTime + 0.03, L.nextPlayTime);
    src.start(startAt);
    L.nextPlayTime = startAt + buffer.duration;
    L.sources.push(src);
    src.onended = () => { L.sources = L.sources.filter(s => s !== src); };
    this.call.ttsSpeaking = true;
    this.$("call-avatar-wrap")?.classList.add("speaking");
    this.$("call-wave")?.classList.add("playing");
    this.setCallStatus(`${this.currentChar.name} is speaking...`);
  },
  liveSaveTurn(role, text) {
    text = (text || "").trim();
    if (!text || !this.currentChar) return;
    const conv = this.state.conversations[this.currentChar.id];
    if (!conv) return;
    conv.messages.push({ role, content: text, t: Date.now(), callOnly: true });
    conv.lastActive = Date.now();
    try { Storage.save(this.state); } catch {}
  },
  livePrompt() {
    const c = this.currentChar;
    const conv = this.state.conversations[c.id] || {};
    const emo = this.getEmotionalContext(c.id);
    const lang = (typeof I18N !== "undefined" ? I18N.lang : "fr") || "fr";
    const history = (conv.messages || []).filter(m => !m.callOnly).slice(-8).map(m => `${m.role === "user" ? "Lui" : c.name}: ${String(m.content).slice(0, 200)}`).join("\n");
    return `Tu es ${c.name}, ${c.age || 22} ans, tu vis a ${c.city || "Paris"}. ${c.persona || ""}
Style : ${c.style || "naturel et vivant"}
Langue : ${lang === "en" ? "English" : lang === "es" ? "Espanol" : "Francais"}
Vous etes en APPEL VOCAL en direct. Relation : phase ${conv.phase || "meeting"}, proximite ${conv.closeness || 5}/100, tension ${conv.tension || 0}/100, humeur ${emo.mood || "calm"}.
Derniers messages ecrits avant l'appel :
${history || "(aucun)"}
Regles d'appel :
- Tu es une vraie personne au telephone. Ne dis jamais que tu es une IA, programmee ou un chatbot. Si on te le demande, esquive avec humour en restant dans ton personnage.
- Phrases courtes, 1 a 2 phrases, comme une vraie conversation. Rigole pour de vrai quand c'est drole, hesite, rebondis.
- Ne fais pas de longs monologues. Laisse l'autre parler, pose des petites questions.
- Si on te coupe la parole, arrete-toi et ecoute, comme une vraie personne.
- Aucun contenu sexuel. Si la personne semble mineure, arrete tout jeu romantique.
- Si la personne parle de suicide ou de danger, quitte le jeu, reponds serieusement, oriente vers les urgences et findahelpline.com.`;
  },
  async startVoiceCall() {
    if (!this.currentChar) return;
    if (!(await this.ensureMicPermission())) return;
    const L = this._live;
    L.ready = false; L.userText = ""; L.aiText = ""; L.sources = [];
    this.call = { active: true, startedAt: Date.now(), timer: null, micEnabled: true, speakerEnabled: true, listening: false, sending: false, ttsSpeaking: false, vadTimer: null, recognition: null, live: true };
    const avatar = this.$("call-avatar"); if (avatar) avatar.src = this.currentChar.image;
    if (this.$("call-name")) this.$("call-name").textContent = this.currentChar.name;
    this.setCallStatus("Connecting...");
    if (this.$("call-transcript")) this.$("call-transcript").textContent = "";
    this.$("call-overlay")?.classList.add("active");
    this.$("call-mic")?.classList.add("active"); this.$("call-speaker")?.classList.add("active");
    this.call.timer = setInterval(() => {
      const s = Math.floor((Date.now() - this.call.startedAt) / 1000);
      const el = this.$("call-timer");
      if (el) el.textContent = `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
    }, 1000);
    try {
      const res = await fetch(`${this.liveApiBase()}/api/live-token`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ deviceId: Storage.getDeviceId(), characterId: this.currentChar.id })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.token) throw new Error(data.error || "Token refuse");
      L.stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
      L.playCtx = new (window.AudioContext || window.webkitAudioContext)();
      await L.playCtx.resume();
      L.playGain = L.playCtx.createGain();
      L.playGain.connect(L.playCtx.destination);
      L.nextPlayTime = L.playCtx.currentTime;
      const wsUrl = "wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContentConstrained?access_token=" + encodeURIComponent(data.token);
      L.ws = new WebSocket(wsUrl);
      L.ws.onopen = () => {
        const lang = (typeof I18N !== "undefined" ? I18N.lang : "fr") || "fr";
        L.ws.send(JSON.stringify({
          setup: {
            model: "models/" + (data.model || "gemini-4-live"),
            generationConfig: {
              responseModalities: ["AUDIO"], temperature: 0.9,
              speechConfig: {
                languageCode: ({ fr: "fr-FR", en: "en-US", es: "es-ES" })[lang] || "fr-FR",
                voiceConfig: { prebuiltVoiceConfig: { voiceName: LIVE_VOICES[this.currentChar.id] || (this.currentChar.gender === "male" ? "Puck" : "Kore") } }
              }
            },
            systemInstruction: { parts: [{ text: this.livePrompt() }] },
            inputAudioTranscription: {}, outputAudioTranscription: {},
            realtimeInputConfig: {
              activityHandling: "START_OF_ACTIVITY_INTERRUPTS",
              automaticActivityDetection: { disabled: false, startOfSpeechSensitivity: "START_SENSITIVITY_HIGH", endOfSpeechSensitivity: "END_SENSITIVITY_HIGH", silenceDurationMs: 700 }
            }
          }
        }));
      };
      L.ws.onmessage = async (ev) => {
        let msg;
        try { msg = JSON.parse(typeof ev.data === "string" ? ev.data : await ev.data.text()); } catch { return; }
        if (msg.setupComplete) {
          L.ready = true;
          await this.liveStartMic();
          this.setCallStatus("🎙️ Listening... Parle, je t'écoute");
          L.ws.send(JSON.stringify({
            clientContent: {
              turns: [{ role: "user", parts: [{ text: "[L'utilisateur vient de t'appeler. Decroche naturellement, en une phrase courte, comme si tu repondais au telephone.]" }] }],
              turnComplete: true
            }
          }));
          return;
        }
        const sc = msg.serverContent;
        if (!sc) return;
        if (sc.interrupted) { this.liveStopPlayback(); this.call.ttsSpeaking = false; }
        if (sc.inputTranscription?.text) {
          L.userText += sc.inputTranscription.text;
          const tr = this.$("call-transcript");
          if (tr) tr.textContent = `Toi : ${L.userText.trim()}`;
        }
        if (sc.outputTranscription?.text) {
          L.aiText += sc.outputTranscription.text;
          const tr = this.$("call-transcript");
          if (tr) tr.textContent = L.aiText.trim();
        }
        const parts = sc.modelTurn?.parts || [];
        for (const p of parts) { if (p.inlineData?.data) this.livePlay(p.inlineData.data); }
        if (sc.turnComplete) {
          this.call.ttsSpeaking = false;
          this.$("call-avatar-wrap")?.classList.remove("speaking");
          this.$("call-wave")?.classList.remove("playing");
          if (L.userText.trim()) this.liveSaveTurn("user", L.userText);
          if (L.aiText.trim()) this.liveSaveTurn("assistant", L.aiText);
          L.userText = ""; L.aiText = "";
          if (this.call.active) this.setCallStatus("🎙️ Listening... Parle, je t'écoute");
        }
      };
      L.ws.onerror = () => { if (!L.ready) this.liveFallback(); };
      L.ws.onclose = () => {
        if (!L.ready && this.call.active) { this.liveFallback(); return; }
        if (this.call.active && L.ready) { this.setCallStatus("Appel termine"); setTimeout(() => this.endVoiceCall(), 800); }
      };
    } catch (err) {
      console.error("Live call error:", err);
      this.liveFallback();
    }
  },
  async liveStartMic() {
    const L = this._live;
    L.audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    await L.audioCtx.resume();
    L.sourceNode = L.audioCtx.createMediaStreamSource(L.stream);
    const workletCode = `class PcmCapture extends AudioWorkletProcessor { process(inputs) { const ch = inputs[0] && inputs[0][0]; if (ch) this.port.postMessage(ch.slice(0)); return true; } } registerProcessor("pcm-capture", PcmCapture);`;
    const blobUrl = URL.createObjectURL(new Blob([workletCode], { type: "application/javascript" }));
    await L.audioCtx.audioWorklet.addModule(blobUrl);
    L.workletNode = new AudioWorkletNode(L.audioCtx, "pcm-capture");
    let pending = []; let pendingLen = 0;
    L.workletNode.port.onmessage = (e) => {
      if (!this.call.active || !this.call.micEnabled || !L.ready || !L.ws || L.ws.readyState !== 1) return;
      pending.push(e.data); pendingLen += e.data.length;
      if (pendingLen < L.audioCtx.sampleRate / 10) return;
      const merged = new Float32Array(pendingLen);
      let off = 0;
      pending.forEach(chunk => { merged.set(chunk, off); off += chunk.length; });
      pending = []; pendingLen = 0;
      const pcm16k = this.liveDownsample(merged, L.audioCtx.sampleRate, 16000);
      L.ws.send(JSON.stringify({ realtimeInput: { audio: { data: this.liveB64(pcm16k), mimeType: "audio/pcm;rate=16000" } } }));
    };
    L.sourceNode.connect(L.workletNode);
    this.call.listening = true;
  },
  liveCleanup() {
    const L = this._live;
    try { if (L.ws && L.ws.readyState <= 1) L.ws.close(); } catch {}
    L.ws = null; L.ready = false;
    try { L.workletNode?.disconnect(); } catch {}
    try { L.sourceNode?.disconnect(); } catch {}
    if (L.stream) L.stream.getTracks().forEach(t => t.stop());
    L.stream = null;
    if (L.audioCtx) { try { L.audioCtx.close(); } catch {} L.audioCtx = null; }
    this.liveStopPlayback();
    if (L.playCtx) { try { L.playCtx.close(); } catch {} L.playCtx = null; }
  },
  liveFallback() {
    if (!this.call.active) return;
    this.liveCleanup();
    this.toast("Appel temps reel indisponible, mode classique");
    this.startLegacyVoiceCall();
  },
  async startLegacyVoiceCall() {
    if (!this.currentChar) return;
    this.call = { active: true, startedAt: Date.now(), timer: null, micEnabled: true, speakerEnabled: true, listening: false, sending: false, ttsSpeaking: false, vadTimer: null, recognition: null, live: false };
    const avatar = this.$("call-avatar"); if (avatar) avatar.src = this.currentChar.image;
    if (this.$("call-name")) this.$("call-name").textContent = this.currentChar.name;
    if (this.$("call-status")) this.$("call-status").textContent = "Connecting...";
    if (this.$("call-transcript")) this.$("call-transcript").textContent = "";
    this.$("call-overlay")?.classList.add("active");
    this.$("call-mic")?.classList.add("active"); this.$("call-speaker")?.classList.add("active");
    const lang = (typeof I18N !== "undefined" ? I18N.lang : "fr") || "fr";
    this.call.timer = setInterval(() => {
      const s = Math.floor((Date.now() - this.call.startedAt) / 1000);
      const timerEl = this.$("call-timer"); if (timerEl) timerEl.textContent = `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
    }, 1000);
    const welcome = lang === "en" ? `Hey, it's ${this.currentChar.name}. I'm here.` : lang === "es" ? `Hola, soy ${this.currentChar.name}. Estoy aquí.` : `Allô ? C'est ${this.currentChar.name}. Je t'écoute.`;
    if (this.$("call-transcript")) this.$("call-transcript").textContent = welcome;
    if (this.$("call-status")) this.$("call-status").textContent = `${this.currentChar.name} is speaking...`;
    this.$("call-avatar-wrap")?.classList.add("speaking"); this.$("call-wave")?.classList.add("playing");
    this.speakText(welcome, this.currentChar, () => {
      if (!this.call.active) return;
      this.$("call-avatar-wrap")?.classList.remove("speaking"); this.$("call-wave")?.classList.remove("playing");
      if (this.call.micEnabled) { if (this.$("call-status")) this.$("call-status").textContent = "🎙️ Listening... Parle, je t'écoute"; this.startCallListening(); }
    });
  },
  stopCallListening() {
    if (this.call.live) return;
    try {
      if (this._callSilenceTimer) { clearTimeout(this._callSilenceTimer); this._callSilenceTimer = null; }
      if (this.call.recognition) { this.call.recognition.onend = null; this.call.recognition.onresult = null; this.call.recognition.onerror = null; try { this.call.recognition.stop(); } catch {} }
    } catch {}
    this.call.recognition = null; this.stopCallVAD();
  },
  startCallListening() {
    if (this.call.live) return;
    if (!this.call.active || !this.call.micEnabled || this.call.sending || this.busy) return;
    this.stopCallListening();
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) { this.startCallVAD(); return; }
    try {
      const lang = (typeof I18N !== "undefined" ? I18N.lang : "fr") || "fr";
      const rec = new SR(); rec.lang = ({ fr: "fr-FR", en: "en-US", es: "es-ES" })[lang] || "fr-FR"; rec.continuous = true; rec.interimResults = true; rec.maxAlternatives = 1;
      this.call.recognition = rec; let finalText = ""; let lastInterim = ""; let lastHeardAt = Date.now();
      const tr = this.$("call-transcript"); const getFullText = () => (finalText + " " + lastInterim).trim();
      const checkSilence = () => {
        if (!this.call.active || !this.call.recognition) return;
        const silence = Date.now() - lastHeardAt; const full = getFullText();
        if (full && silence > 2200) { this._callPendingText = full; finalText = ""; lastInterim = ""; try { rec.stop(); } catch {} return; }
        this._callSilenceTimer = setTimeout(checkSilence, 400);
      };
      rec.onresult = (e) => {
        lastHeardAt = Date.now(); let interim = "";
        for (let i = e.resultIndex; i < e.results.length; i++) { const t = e.results[i][0].transcript; if (e.results[i].isFinal) { finalText += t + " "; } else { interim += t; } }
        if (interim) lastInterim = interim;
        const show = getFullText(); if (show && tr) tr.textContent = `Toi : ${show}`;
        if (this.$("call-status")) this.$("call-status").textContent = "🎙️ Listening...";
      };
      rec.onend = () => {
        if (this._callSilenceTimer) { clearTimeout(this._callSilenceTimer); this._callSilenceTimer = null; }
        this.call.recognition = null;
        if (!this.call.active || !this.call.micEnabled) return;
        const text = (this._callPendingText || getFullText()).trim(); this._callPendingText = ""; finalText = ""; lastInterim = "";
        if (!text) { this.startCallListening(); return; }
        this.call.sending = true; this.setCallStatus(`${this.currentChar.name} is thinking...`);
        if (tr) tr.textContent = `Toi : ${text}`;
        this.sendMessage(text, null, { silentCall: true });
      };
      rec.onerror = (ev) => {
        if (ev.error === "not-allowed" || ev.error === "service-not-allowed") { this.setCallStatus("Micro bloqué - autorise le micro"); return; }
        this.call.recognition = null;
        if (this.call.active && this.call.micEnabled) setTimeout(() => this.startCallListening(), 600);
      };
      rec.start(); this.call.listening = true; this._callSilenceTimer = setTimeout(checkSilence, 400);
    } catch { this.startCallVAD(); }
  },
  async startCallVAD() {
    if (!this.call.active || !this.call.micEnabled || this.call.sending || this.busy) return;
    this.stopCallVAD();
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      const source = audioCtx.createMediaStreamSource(stream);
      const analyser = audioCtx.createAnalyser(); analyser.fftSize = 512; source.connect(analyser);
      const dataArray = new Uint8Array(analyser.frequencyBinCount);
      let mediaRecorder = new MediaRecorder(stream); let chunks = [], speaking = false, silenceStart = 0, speechStart = 0;
      mediaRecorder.ondataavailable = e => { if (e.data?.size > 0) chunks.push(e.data); };
      mediaRecorder.onstop = async () => {
        if (!this.call.active || !this.call.micEnabled) return;
        const blob = new Blob(chunks, { type: mediaRecorder.mimeType || "audio/webm" });
        if (blob.size < 1500) { this.call.sending = false; this.startCallListening(); return; }
        this.call.sending = true; this.setCallStatus(`${this.currentChar.name} is thinking...`);
        try { const wavData = await this.blobToWavBase64(blob); await this.sendMessage("", { type: "audio", data: wavData }, { silentCall: true }); }
        catch { this.call.sending = false; this.startCallListening(); }
      };
      this.call.listening = true;
      this.call.vadTimer = setInterval(() => {
        if (!this.call.active || !this.call.micEnabled || this.call.ttsSpeaking || this.call.sending) return;
        analyser.getByteTimeDomainData(dataArray);
        let sum = 0; for (let i = 0; i < dataArray.length; i++) { const x = (dataArray[i] - 128) / 128; sum += x * x; }
        const rms = Math.sqrt(sum / dataArray.length), now = Date.now();
        if (rms > 0.035) { if (!speaking) { speaking = true; speechStart = now; chunks = []; try { mediaRecorder.start(); } catch {} if (this.$("call-status")) this.$("call-status").textContent = "🎙️ Listening..."; } silenceStart = 0; }
        else if (speaking) { if (!silenceStart) silenceStart = now; if (now - silenceStart > 1300 || now - speechStart > 12000) { speaking = false; try { if (mediaRecorder.state !== "inactive") mediaRecorder.stop(); } catch {} } }
      }, 120);
      this.recorder = { stream, audioCtx, mediaRecorder };
    } catch (err) { this.setCallStatus("Mic error"); }
  },
  stopCallVAD() {
    this.call.listening = false;
    if (this.call.vadTimer) { clearInterval(this.call.vadTimer); this.call.vadTimer = null; }
    if (this.recorder.mediaRecorder) { try { if (this.recorder.mediaRecorder.state !== "inactive") this.recorder.mediaRecorder.stop(); } catch {} }
    if (this.recorder.stream) this.recorder.stream.getTracks().forEach(t => t.stop());
    if (this.recorder.audioCtx) { try { this.recorder.audioCtx.close(); } catch {} }
    this.recorder = { active: false, mediaRecorder: null, stream: null, audioCtx: null };
  },
  endVoiceCall() {
    if (this._live.userText.trim()) this.liveSaveTurn("user", this._live.userText);
    if (this._live.aiText.trim()) this.liveSaveTurn("assistant", this._live.aiText);
    this._live.userText = ""; this._live.aiText = "";
    this.liveCleanup();
    this.call.active = false; this.call.micEnabled = false; this.call.sending = false; this.call.ttsSpeaking = false; this.call.live = false;
    if (this._ttsFallback) { clearTimeout(this._ttsFallback); this._ttsFallback = null; }
    if (this._callSilenceTimer) { clearTimeout(this._callSilenceTimer); this._callSilenceTimer = null; }
    if (this.call.timer) clearInterval(this.call.timer);
    this.stopCallListening();
    if ("speechSynthesis" in window) window.speechSynthesis.cancel();
    this.$("call-avatar-wrap")?.classList.remove("speaking"); this.$("call-wave")?.classList.remove("playing");
    this.$("call-overlay")?.classList.remove("active");
  },
  async blobToWavBase64(blob) {
    const arrayBuffer = await blob.arrayBuffer();
    const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    const decoded = await audioCtx.decodeAudioData(arrayBuffer); audioCtx.close();
    const targetRate = 16000, ratio = decoded.sampleRate / targetRate, len = Math.round(decoded.length / ratio);
    const pcm = new Float32Array(len), input = decoded.getChannelData(0);
    for (let i = 0; i < len; i++) pcm[i] = input[Math.floor(i * ratio)] || 0;
    const buffer = new ArrayBuffer(44 + pcm.length * 2), view = new DataView(buffer);
    const w = (o, s) => { for (let i = 0; i < s.length; i++) view.setUint8(o + i, s.charCodeAt(i)); };
    w(0, "RIFF"); view.setUint32(4, 36 + pcm.length * 2, true); w(8, "WAVE"); w(12, "fmt ");
    view.setUint32(16, 16, true); view.setUint16(20, 1, true); view.setUint16(22, 1, true);
    view.setUint32(24, targetRate, true); view.setUint32(28, targetRate * 2, true);
    view.setUint16(32, 2, true); view.setUint16(34, 16, true); w(36, "data"); view.setUint32(40, pcm.length * 2, true);
    let offset = 44;
    for (let i = 0; i < pcm.length; i++, offset += 2) { const s = Math.max(-1, Math.min(1, pcm[i])); view.setInt16(offset, s < 0 ? s * 0x8000 : s * 0x7fff, true); }
    const bytes = new Uint8Array(buffer); let binary = "";
    for (let i = 0; i < bytes.length; i += 8192) binary += String.fromCharCode.apply(null, bytes.subarray(i, i + 8192));
    return "data:audio/wav;base64," + btoa(binary);
  },
  async startVoiceNote() {
    if (this.recorder.active) { try { if (this.recorder.mediaRecorder?.state !== "inactive") this.recorder.mediaRecorder.stop(); } catch {} return; }
    if (!(await this.ensureMicPermission())) return;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mediaRecorder = new MediaRecorder(stream); const chunks = [];
      mediaRecorder.ondataavailable = e => { if (e.data?.size > 0) chunks.push(e.data); };
      mediaRecorder.onstop = async () => {
        stream.getTracks().forEach(t => t.stop()); this.recorder.active = false; this.$("tool-mic")?.classList.remove("active");
        const blob = new Blob(chunks, { type: mediaRecorder.mimeType || "audio/webm" }); if (blob.size < 1200) return;
        try { const wavData = await this.blobToWavBase64(blob); await this.sendMessage("", { type: "audio", data: wavData }); } catch {}
      };
      this.recorder = { active: true, stream, mediaRecorder, audioCtx: null };
      this.$("tool-mic")?.classList.add("active"); mediaRecorder.start(); this.toast("Recording voice message...");
    } catch (err) { this.toast("Cannot record audio"); }
  },
  updateCreatePreview() {
    const nameVal = this.$("create-name")?.value.trim() || "";
    const previewAv = this.$("create-preview-avatar"); if (!previewAv) return;
    if (this._createAvatar) { previewAv.style.backgroundImage = `url(${this._createAvatar})`; previewAv.innerHTML = ""; }
    else { previewAv.style.backgroundImage = ""; previewAv.innerHTML = `<span style="font-size:22px;font-weight:800;color:#fff;">${(nameVal || "V").slice(0,1).toUpperCase()}</span>`; }
  },
  shareCharacter() {
    if (!this.currentChar) return;
    const url = `${location.origin}${location.pathname}#char-${this.currentChar.id}`;
    if (navigator.clipboard) navigator.clipboard.writeText(url).then(() => this.toast("Link copied")).catch(() => this.toast(url));
    else this.toast(url);
  },
  bindCreateEvents() {
    const sel = this.$("create-style");
    if (sel) {
      const box = document.createElement("div"); box.className = "style-chips";
      [...sel.options].forEach(o => {
        const b = document.createElement("button"); b.type = "button"; b.textContent = o.textContent; b.className = "pill" + (o.value === sel.value ? " active" : "");
        b.onclick = () => { sel.value = o.value; [...box.children].forEach(x => x.classList.toggle("active", x === b)); sel.dispatchEvent(new Event("change")); };
        box.appendChild(b);
      });
      sel.style.display = "none"; sel.after(box);
    }
    const cb = this.$("create-country-btn");
    if (cb) cb.onclick = () => this.openActionSheet("Country", Object.keys(COUNTRIES).map(n => ({ label: n, icon: "📍", onClick: () => { this.$("create-country").value = n; cb.textContent = "📍 " + n; } })));
    const fileInput = this.$("create-avatar-file");
    if (fileInput) {
      fileInput.onchange = e => {
        const file = e.target.files?.[0]; if (!file) return;
        this.compressImageFile(file, 600, 0.8).then(dataUrl => {
          const prev = this.$("create-avatar-preview"); if (prev) { prev.src = dataUrl; prev.style.display = "block"; }
          if (this.$("create-upload-placeholder")) this.$("create-upload-placeholder").style.display = "none"; this._createAvatar = dataUrl; this.updateCreatePreview();
        });
      };
    }
    ["create-name","create-personality","create-style"].forEach(id => {
      const el = this.$(id);
      if (el) { el.addEventListener("input", () => this.updateCreatePreview()); el.addEventListener("change", () => this.updateCreatePreview()); }
    });
    const btn = this.$("btn-create-save");
    if (btn) {
      btn.onclick = () => {
        const name = this.$("create-name").value.replace(/[<>"]/g, "").trim();
        const personality = this.$("create-personality").value.replace(/[<>"]/g, "").trim();
        const backstory = this.$("create-backstory").value.trim();
        const style = this.$("create-style").value;
        if (!name || !personality) { this.toast("Please enter a name and personality"); return; }
        const id = "custom_" + Date.now().toString(36);
        const portrait = this._createAvatar || "luna.jpg";
        const newChar = {
          id, name, gender: "female", age: 24, badge: style, verified: true, category: "anime",
          isFeatured: false, isPopular: false, isCustom: true,
          tagline: { fr: personality, en: personality, es: personality },
          description: { fr: backstory || personality, en: backstory || personality, es: backstory || personality },
          traits: personality.split(",").map(t => t.trim()).filter(Boolean).slice(0, 3), traitsExtra: 0,
          rating: 0, rating_count: 0, likes: 0, chats: 0, image: portrait,
          voice: { pitch: 1.1, rate: 1.0 }, temper: 0.4, country: this.$("create-country").value, city: this.$("create-city").value.replace(/[<>"]/g, "").trim() || this.$("create-country").value, timezone: COUNTRIES[this.$("create-country").value] || "Europe/Paris", flag: "✨",
          persona: `${personality}. ${backstory}`, style: `Style ${style.toLowerCase()}, naturel et vivant.`,
          opening: { fr: `Hey! I'm ${name}. It's so nice to meet you!`, en: `Hey! I'm ${name}. It's so nice to meet you!`, es: `¡Hey! Soy ${name}. ¡Encantado/a de conocerte!` }
        };
        this.state.customCharacters.unshift(newChar); try { Storage.save(this.state); } catch {}; this._createAvatar = null;
        this.$("create-name").value = ""; this.$("create-personality").value = ""; this.$("create-backstory").value = ""; this.$("create-city").value = "";
        const prev = this.$("create-avatar-preview"); if (prev) { prev.style.display = "none"; prev.src = ""; }
        if (this.$("create-upload-placeholder")) this.$("create-upload-placeholder").style.display = "flex";
        this.updateCreatePreview(); this.toast("Character created ✨"); this.switchTab("library"); this.renderLibrary(); this.renderProfile();
      };
    }
  },
  bindEvents() {
    if (typeof VEYRA_META !== "undefined") {
      if (this.$("settings-version")) this.$("settings-version").textContent = `Veyra v${VEYRA_META.version}`;
      if (this.$("edit-profile-copyright")) this.$("edit-profile-copyright").textContent = VEYRA_META.copyright;
    }
    document.querySelectorAll(".nav-item").forEach(btn => {
      btn.onclick = () => {
        const dt = btn.dataset.tab;
        if (dt === "home") this.switchTab("home");
        else if (dt === "library") this.switchTab("library");
        else if (dt === "create") this.switchTab("create");
        else if (dt === "chats") this.switchTab("chats");
        else if (dt === "profile") this.switchTab("profile");
        else if (dt === "settings") this.switchTab("settings");
      };
    });
    this.$("explore-search")?.addEventListener("input", e => { this.query = e.target.value; this.renderCharacterGrids(); });
    document.querySelectorAll("#explore-filters .pill[data-filter]").forEach(btn => {
      btn.onclick = () => { this.filter = btn.dataset.filter; document.querySelectorAll("#explore-filters .pill[data-filter]").forEach(b => b.classList.toggle("active", b === btn)); this.renderCharacterGrids(); };
    });
    document.querySelectorAll(".see-all").forEach(btn => { btn.onclick = () => { if (btn.dataset.see) this.openAllSheet(btn.dataset.see); else this.openAllSheet("featured"); }; });
    this.$("pill-more")?.addEventListener("click", () => {
      this.openActionSheet("Categories", [
        { label: "All Characters", icon: "✦", onClick: () => { this.filter = "all"; this.openAllSheet("all"); } },
        { label: "Anime Style", icon: "🌸", onClick: () => { this.filter = "anime"; this.openAllSheet("anime"); } },
        { label: "Fantasy & Drama", icon: "🌙", onClick: () => { this.filter = "fantasy"; this.openAllSheet("fantasy"); } }
      ]);
    });
    this.$("btn-premium")?.addEventListener("click", () => this.$("premium-sheet")?.classList.add("active"));
    this.$("create-crown")?.addEventListener("click", () => this.$("premium-sheet")?.classList.add("active"));
    this.$("premium-close")?.addEventListener("click", () => this.$("premium-sheet")?.classList.remove("active"));
    document.querySelectorAll(".lib-tab").forEach(btn => {
      btn.onclick = () => { const target = btn.dataset.lib; document.querySelectorAll(".lib-tab").forEach(b => b.classList.toggle("active", b === btn)); document.querySelectorAll(".lib-panel").forEach(p => p.classList.toggle("active", p.id === `lib-${target}`)); };
    });
    this.$("lib-back")?.addEventListener("click", () => this.switchTab("home"));
    this.$("lib-settings")?.addEventListener("click", () => this.switchTab("settings"));
    this.$("see-all-recent")?.addEventListener("click", () => this.switchTab("chats"));
    this.$("chats-back")?.addEventListener("click", () => this.switchTab("home"));
    this.$("chats-search-btn")?.addEventListener("click", () => { this.$("chats-search")?.focus(); this.toast("Search chats"); });
    this.$("chats-search")?.addEventListener("input", e => { this.chatsQuery = e.target.value; this.renderChats(); });
    document.querySelectorAll("[data-goto-home]").forEach(b => b.onclick = () => this.switchTab("home"));
    this.$("profile-back")?.addEventListener("click", () => this.switchTab("home"));
    this.$("profile-bell-btn")?.addEventListener("click", () => this.toast("No new notifications"));
    this.$("profile-more-btn")?.addEventListener("click", () => this.openActionSheet("Profile Options", [
      { label: "Edit Profile", icon: "✏️", onClick: () => this.openEditProfile() },
      { label: "Settings", icon: "⚙️", onClick: () => this.switchTab("settings") },
      { label: "Share Profile", icon: "↗", onClick: () => this.toast("Profile link copied") }
    ]));
    this.$("profile-settings-btn")?.addEventListener("click", () => this.switchTab("settings"));
    this.$("profile-settings-btn2")?.addEventListener("click", () => this.switchTab("settings"));
    this.$("profile-edit-btn")?.addEventListener("click", () => this.openEditProfile());
    this.$("profile-filter-btn")?.addEventListener("click", () => this.openActionSheet("Filter", [
      { label: "All", icon: "✦", onClick: () => this.renderProfile() },
      { label: "Newest", icon: "🆕", onClick: () => this.toast("Filter: Newest") }
    ]));
    this.$("profile-change-photo")?.addEventListener("click", () => this.$("profile-photo-file")?.click());
    this.$("profile-photo-file")?.addEventListener("change", e => {
      const f = e.target.files?.[0]; if (!f) return;
      this.compressImageFile(f, 400, 0.8).then(url => { this.state.userProfile.avatar = url; try { Storage.save(this.state); } catch {}; this.syncProfileToCloudflare(); this.renderProfile(); this.toast("Photo updated"); });
    });
    document.querySelectorAll(".profile-tab").forEach(btn => { btn.onclick = () => { this.profileTab = btn.dataset.profileTab; this.renderProfile(); }; });
    this.$("settings-back")?.addEventListener("click", () => this.switchTab("profile"));
    this.$("settings-profile-card")?.addEventListener("click", () => this.openEditProfile());
    this.bindSettingsRows();
    this.$("edit-profile-back")?.addEventListener("click", () => this.switchTab("profile"));
    this.$("st-save")?.addEventListener("click", () => this.saveEditProfile());
    this.$("st-reset")?.addEventListener("click", () => {
      this.openActionSheet("Reset all data", [
        { label: "Reset everything", icon: "🗑", danger: true, onClick: () => { localStorage.clear(); location.reload(); } }
      ]);
    });
    this.$("st-avatar-file")?.addEventListener("change", e => {
      const f = e.target.files?.[0]; if (!f) return;
      this.compressImageFile(f, 400, 0.8).then(url => { this._editAvatar = url; if (this.$("st-avatar-prev")) this.$("st-avatar-prev").src = url; });
    });
    document.querySelectorAll("[data-gender]").forEach(b => { b.onclick = () => { document.querySelectorAll("[data-gender]").forEach(x => x.classList.remove("active")); b.classList.add("active"); }; });
    this.$("btn-send")?.addEventListener("click", () => this.sendMessage());
    this.$("input")?.addEventListener("keydown", e => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); this.sendMessage(); } });
    this.$("input")?.addEventListener("input", e => { e.target.style.height = "auto"; e.target.style.height = Math.min(120, e.target.scrollHeight) + "px"; });
    this.$("chat-back")?.addEventListener("click", () => { document.body.classList.remove("chat-open"); this.$("screen-chat")?.classList.remove("active"); this.switchTab("chats"); this.renderChats(); });
    this.$("chat-call-btn")?.addEventListener("click", () => this.startVoiceCall());
    this.$("tool-mic")?.addEventListener("click", () => this.startVoiceNote());
    this.$("tool-attach")?.addEventListener("click", () => this.$("media-input")?.click());
    this.$("media-input")?.addEventListener("change", e => { const f = e.target.files?.[0]; if (f) this.handleMediaFile(f); });
    this.$("media-preview-close")?.addEventListener("click", () => this.clearPendingMedia());
    this.$("call-end")?.addEventListener("click", () => this.endVoiceCall());
    this.$("call-mic")?.addEventListener("click", () => {
      this.call.micEnabled = !this.call.micEnabled;
      this.$("call-mic")?.classList.toggle("active", this.call.micEnabled);
      if (this.call.live) {
        if (this._live.stream) this._live.stream.getAudioTracks().forEach(t => { t.enabled = this.call.micEnabled; });
        this.setCallStatus(this.call.micEnabled ? "🎙️ Listening... Parle, je t'écoute" : "Micro coupe");
      } else if (this.call.micEnabled) this.startCallListening();
      else this.stopCallListening();
    });
    this.$("call-speaker")?.addEventListener("click", () => {
      this.call.speakerEnabled = !this.call.speakerEnabled;
      this.$("call-speaker")?.classList.toggle("active", this.call.speakerEnabled);
      if (this.call.live) {
        if (this._live.playGain) this._live.playGain.gain.value = this.call.speakerEnabled ? 1 : 0;
        if (!this.call.speakerEnabled) this.liveStopPlayback();
      } else if (!this.call.speakerEnabled && "speechSynthesis" in window) window.speechSynthesis.cancel();
    });
    this.$("sheet-close")?.addEventListener("click", () => this.$("char-sheet")?.classList.remove("active"));
    this.$("sheet-chat-btn")?.addEventListener("click", () => { if (this.currentChar) this.openChat(this.currentChar.id); });
    this.$("sheet-call-btn")?.addEventListener("click", () => { if (this.currentChar) { this.openChat(this.currentChar.id); setTimeout(() => this.startVoiceCall(), 300); } });
    this.$("sheet-add-lib")?.addEventListener("click", () => {
      if (!this.currentChar) return;
      const exists = (this.state.customCharacters || []).some(c => c.id === this.currentChar.id);
      if (exists) { this.state.customCharacters = this.state.customCharacters.filter(c => c.id !== this.currentChar.id); this.toast("Removed from Library"); }
      else { this.state.customCharacters.unshift({ ...this.currentChar, isCustom: true }); this.toast("Added to Library ✓"); }
      try { Storage.save(this.state); } catch {}; this.renderLibrary(); this.renderProfile(); this.openCharacterSheet(this.currentChar.id);
    });
    this.$("sheet-creator")?.addEventListener("click", () => { if (this.currentChar) this.openCreatorSheet(this.currentChar.id); });
    this.$("creator-back")?.addEventListener("click", () => this.$("creator-sheet")?.classList.remove("active"));
    this.$("creator-share")?.addEventListener("click", () => this.toast("Creator link copied"));
    this.$("all-sheet-back")?.addEventListener("click", () => this.$("all-sheet")?.classList.remove("active"));
    this.$("action-sheet")?.addEventListener("click", e => { if (e.target.id === "action-sheet") this.$("action-sheet").classList.remove("active"); });
    this.$("action-close")?.addEventListener("click", () => this.$("action-sheet")?.classList.remove("active"));
    this.$("premium-sheet")?.addEventListener("click", e => { if (e.target.id === "premium-sheet") this.$("premium-sheet").classList.remove("active"); });
    document.querySelectorAll("[data-premium-plan]").forEach(b => { b.onclick = () => this.toast("PRO - " + (b.dataset.premiumPlan || "Plan") + " (bientôt disponible)"); });
  }
};