const App = {
  state: null,
  currentChar: null,
  busy: false,
  pendingMedia: null,
  filter: "all",
  query: "",
  currentSeeAll: "featured",
  recorder: { active: false, mediaRecorder: null, stream: null, audioCtx: null },
  call: { active: false, startedAt: 0, timer: null, micEnabled: true, speakerEnabled: true, listening: false, sending: false, ttsSpeaking: false, vadTimer: null, recognition: null },
  _callPendingText: "",
  _callSilenceTimer: null,
  _toastTimer: null,
  _ttsFallback: null,

  init() {
    ["vyr-home-hero", "vyr-home-tools", "veyra-explore"].forEach(id => {
      const el = document.getElementById(id);
      if (el) el.remove();
    });
    this.state = Storage.load();
    I18N.setLang(this.state.settings.lang);
    this.applyTranslations();
    this.renderCharacterGrids();
    this.bindEvents();
  },

  $(id) { return document.getElementById(id); },
  allCharacters() { return [...CHARACTERS, ...(this.state.customCharacters || [])]; },
  toast(msg) {
    const t = this.$("toast");
    if (!t) return;
    t.textContent = msg; t.classList.add("show");
    clearTimeout(this._toastTimer);
    this._toastTimer = setTimeout(() => t.classList.remove("show"), 2200);
  },
  openActionSheet(title, items) {
    this.$("action-title").textContent = title;
    const list = this.$("action-list"); list.innerHTML = "";
    items.forEach(item => {
      const btn = document.createElement("button");
      btn.className = "action-item" + (item.danger ? " danger" : "");
      btn.innerHTML = `<span>${item.icon || ""}</span><span>${item.label}</span>`;
      btn.onclick = () => { this.$("action-sheet").classList.remove("active"); if (item.onClick) item.onClick(); };
      list.appendChild(btn);
    });
    this.$("action-sheet").classList.add("active");
  },
  formatTime(ts) {
    try { const d = new Date(ts || Date.now()); return d.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" }); } catch { return ""; }
  },
  relativeTime(ts) {
    const diff = Math.max(0, Date.now() - ts);
    const min = Math.floor(diff / 60000);
    if (min < 1) return "just now";
    if (min < 60) return `${min} min ago`;
    const h = Math.floor(min / 60);
    if (h < 24) return `${h} hour${h > 1 ? "s" : ""} ago`;
    const d = Math.floor(h / 24);
    return `${d} day${d > 1 ? "s" : ""} ago`;
  },
  switchTab(tab) {
    document.body.classList.remove("chat-open");
    ["home", "library", "create", "settings"].forEach(t => {
      const el = this.$(`tab-${t}`); if (el) el.classList.toggle("active", t === tab);
    });
    document.querySelectorAll(".nav-item").forEach(btn => {
      const dt = btn.dataset.tab; let active = false;
      if (tab === "home") active = dt === "home";
      if (tab === "library") active = dt === "library";
      if (tab === "create") active = (dt === "create-tab" || dt === "create");
      if (tab === "settings") active = dt === "settings";
      btn.classList.toggle("active", active);
    });
    if (tab === "library") this.renderLibrary();
    if (tab === "settings") SettingsUI.render();
  },
  applyTranslations() { document.documentElement.lang = I18N.lang; },
  matchesFilter(c, filter) {
    if (filter === "all") return true;
    if (filter === "friends") return c.gender === "female";
    if (filter === "anime") return c.category === "anime";
    if (filter === "fantasy") return c.category === "fantasy";
    return true;
  },
  matchesQuery(c) {
    const q = this.query.trim().toLowerCase(); if (!q) return true;
    const tag = (c.tagline?.fr || c.tagline?.en || "").toLowerCase();
    const hay = `${c.name} ${c.badge} ${c.city || ""} ${c.country || ""} ${tag} ${(c.traits || []).join(" ")}`.toLowerCase();
    return hay.includes(q);
  },
  renderCharacterGrids() {
    const all = this.allCharacters();
    const filtered = all.filter(c => this.matchesQuery(c) && this.matchesFilter(c, this.filter));
    const featured = filtered.filter(c => c.isFeatured);
    const popular = filtered.filter(c => c.isPopular);
    const fg = this.$("featured-grid"); const pg = this.$("popular-grid");
    if (fg) { fg.innerHTML = ""; if (featured.length) featured.forEach(c => fg.appendChild(this.createCharacterCard(c))); else fg.innerHTML = `<div class="empty-state" style="grid-column:1/-1;padding:18px;"><div>No featured characters match.</div></div>`; }
    if (pg) { pg.innerHTML = ""; if (popular.length) popular.forEach(c => pg.appendChild(this.createCharacterCard(c))); else pg.innerHTML = `<div class="empty-state" style="grid-column:1/-1;padding:18px;"><div>No popular characters match.</div></div>`; }
  },
  createCharacterCard(char, opts = {}) {
    const conv = this.state.conversations[char.id];
    const unread = conv?.unread || 0;
    const tag = char.tagline?.[I18N.lang] || char.tagline?.fr || "";
    const isCrown = opts.crown || char.isCustom;
    const card = document.createElement("div"); card.className = "char-card";
    card.innerHTML = `
      <img src="${char.image}" alt="${char.name}" loading="lazy">
      <div class="char-shade"></div>
      <div class="char-top-row"><div class="char-online"><span class="dot"></span>Online</div>${isCrown ? `<div class="char-crown"><svg><use href="#ico-crown"/></svg></div>` : ""}</div>
      ${unread > 0 ? `<div class="char-unread">${unread > 9 ? "9+" : unread}</div>` : ""}
      <div class="char-info"><div class="char-name">${char.name}</div><div class="char-tag">${tag}</div></div>
      <div class="char-go"><svg><use href="#ico-arrow-right"/></svg></div>`;
    card.onclick = () => opts.onClick ? opts.onClick() : this.openCharacterSheet(char.id);
    return card;
  },
  openCharacterSheet(charId) {
    const char = this.allCharacters().find(c => c.id === charId); if (!char) return;
    this.currentChar = char;
    this.$("sheet-img").src = char.image;
    this.$("sheet-name").textContent = char.name;
    this.$("sheet-verified").style.display = char.verified ? "grid" : "none";
    this.$("sheet-tagline").textContent = char.tagline?.[I18N.lang] || char.tagline?.fr || "";
    this.$("sheet-desc").textContent = char.description?.[I18N.lang] || char.description?.fr || char.persona || "";
    this.$("sheet-rating").textContent = char.rating || "4.9";
    this.$("sheet-likes").textContent = char.likes || "12.8K";
    this.$("sheet-chats").textContent = char.chats || "2.5M";
    const traitsRow = this.$("sheet-traits"); traitsRow.innerHTML = "";
    (char.traits || []).forEach(t => { const pill = document.createElement("span"); pill.className = "trait"; pill.textContent = t; traitsRow.appendChild(pill); });
    if (char.traitsExtra) { const extra = document.createElement("span"); extra.className = "trait extra"; extra.textContent = `+${char.traitsExtra}`; traitsRow.appendChild(extra); }
    const addBtn = this.$("sheet-add-lib");
    const inLib = (this.state.customCharacters || []).some(c => c.id === char.id);
    addBtn.classList.toggle("saved", inLib);
    addBtn.innerHTML = inLib ? `<svg><use href="#ico-check"/></svg> In Library` : `<svg><use href="#ico-bookmark"/></svg> Add to Library`;
    this.$("char-sheet").classList.add("active");
  },
  openAllSheet(type) {
    this.currentSeeAll = type;
    const title = type === "featured" ? "Featured Characters" : type === "popular" ? "Popular This Week" : "All Characters";
    this.$("all-sheet-title").textContent = title;
    const grid = this.$("all-sheet-grid"); grid.innerHTML = "";
    const all = this.allCharacters().filter(c => this.matchesQuery(c) && this.matchesFilter(c, this.filter));
    let list = all;
    if (type === "featured") list = all.filter(c => c.isFeatured || c.verified);
    if (type === "popular") list = all.filter(c => c.isPopular || parseFloat(c.rating || "0") >= 4.7);
    list.forEach(c => grid.appendChild(this.createCharacterCard(c)));
    this.$("all-sheet").classList.add("active");
  },
  renderLibrary() {
    const creations = this.state.customCharacters || [];
    const grid = this.$("creations-grid");
    if (grid) {
      grid.innerHTML = "";
      if (!creations.length) { grid.innerHTML = `<div class="empty-state" style="grid-column:1/-1;"><div class="empty-icon">✨</div><div>No creations yet. Tap + to create your first character!</div></div>`; }
      else {
        creations.forEach((c, idx) => {
          const card = this.createCharacterCard(c, { crown: idx === 0 || c.id === "nova" || c.isCustom, onClick: () => this.openCharacterSheet(c.id) });
          const dots = document.createElement("button"); dots.className = "char-more-btn";
          dots.style.cssText = "position:absolute;right:8px;bottom:8px;width:26px;height:26px;border-radius:50%;background:rgba(10,8,18,.78);border:1px solid rgba(255,255,255,.12);display:grid;place-items:center;z-index:4;color:#fff;";
          dots.innerHTML = `<svg style="width:14px;height:14px"><use href="#ico-more"/></svg>`;
          dots.onclick = (e) => {
            e.stopPropagation();
            this.openActionSheet(c.name, [
              { label: "Start Chat", icon: "💬", onClick: () => this.openChat(c.id) },
              { label: "View Profile", icon: "👤", onClick: () => this.openCharacterSheet(c.id) },
              { label: "Remove from Library", icon: "🗑", danger: true, onClick: () => { this.state.customCharacters = this.state.customCharacters.filter(x => x.id !== c.id); Storage.save(this.state); this.renderLibrary(); this.toast("Removed from My Creations"); } }
            ]);
          };
          const go = card.querySelector(".char-go"); if (go) go.remove();
          card.appendChild(dots); grid.appendChild(card);
        });
      }
    }
    const convs = Object.entries(this.state.conversations || {});
    const list = this.$("recent-chats-list");
    if (list) {
      list.innerHTML = "";
      if (!convs.length) { list.innerHTML = `<div class="empty-state"><div class="empty-icon">💬</div><div>No conversations yet.</div></div>`; }
      else {
        convs.sort((a, b) => (b[1].lastActive || 0) - (a[1].lastActive || 0));
        convs.forEach(([charId, conv]) => {
          const char = this.allCharacters().find(c => c.id === charId); if (!char) return;
          const item = document.createElement("div"); item.className = "recent-item";
          item.innerHTML = `<img class="recent-avatar" src="${char.image}" alt=""><div class="recent-info"><div class="recent-name">${char.name}</div><div class="recent-time">${this.relativeTime(conv.lastActive || Date.now())}</div></div><svg class="recent-chevron"><use href="#ico-chevron"/></svg>`;
          item.onclick = () => this.openChat(charId); list.appendChild(item);
        });
      }
    }
  },
  async openChat(charId) {
    this.currentChar = this.allCharacters().find(c => c.id === charId); if (!this.currentChar) return;
    this.$("char-sheet").classList.remove("active"); this.$("all-sheet").classList.remove("active");
    if (!this.state.conversations[charId]) {
      const opening = this.currentChar.opening?.[I18N.lang] || this.currentChar.opening?.fr || "Hi!";
      this.state.conversations[charId] = { messages: [{ role: "assistant", content: opening, t: Date.now() }], phase: "meeting", closeness: 5, mood: 55, tension: 0, justReconciled: false, lastActive: Date.now(), unread: 0 };
      Storage.save(this.state);
    }
    const conv = this.state.conversations[charId];
    if (typeof conv.closeness !== "number") conv.closeness = 5;
    if (typeof conv.mood !== "number") conv.mood = 55;
    if (typeof conv.tension !== "number") conv.tension = 0;
    this.$("chat-avatar").src = this.currentChar.image;
    this.$("chat-name").textContent = this.currentChar.name;
    const city = this.currentChar.city || "Paris";
    this.$("chat-status").textContent = `● ${city} · Online`;
    this.$("chat-heart").style.display = (this.currentChar.gender === "female" || this.currentChar.id === "luna") ? "inline" : "none";
    document.body.classList.add("chat-open");
    this.$("screen-chat").classList.add("active");
    this.clearPendingMedia(); this.renderMessages(); this.updateRelationshipUI();
    conv.unread = 0; Storage.save(this.state);
    API.markRead(charId).catch(() => {});
    await this.syncMessagesFromServer(charId);
  },
  async syncMessagesFromServer(charId) {
    try {
      const synced = await API.syncConversation(charId);
      if (!synced || !synced.messages || !synced.messages.length) return;
      const conv = this.state.conversations[charId];
      const localMsgs = conv.messages || [];
      const seen = new Set(localMsgs.map(m => `${m.role}|${m.content}|${Math.floor((m.t || 0) / 5000)}`));
      let added = false;
      synced.messages.forEach(m => {
        const key = `${m.role}|${m.content}|${Math.floor((m.created_at || 0) / 5000)}`;
        if (!seen.has(key)) { localMsgs.push({ role: m.role, content: m.content, t: m.created_at || Date.now() }); seen.add(key); added = true; }
      });
      if (synced.conversation) { conv.phase = synced.conversation.phase || conv.phase; conv.closeness = synced.conversation.closeness ?? conv.closeness; conv.mood = synced.conversation.mood ?? conv.mood; if (typeof synced.conversation.tension === "number") conv.tension = synced.conversation.tension; }
      if (added) { conv.messages = localMsgs; Storage.save(this.state); this.renderMessages(); this.updateRelationshipUI(); }
    } catch {}
  },
  renderMessages() {
    const box = this.$("messages"); if (!box) return; box.innerHTML = "";
    const conv = this.state.conversations[this.currentChar.id];
    (conv.messages || []).forEach(m => { if (!m.callOnly) this.appendMessageRow(m.role, m.content, m.t); });
    this.scrollToBottom();
  },
  appendMessageRow(role, rawContent, ts) {
    const box = this.$("messages");
    const row = document.createElement("div"); row.className = `msg-row ${role === "user" ? "user" : "ai"}`;
    const avatarImg = document.createElement("img"); avatarImg.className = "msg-mini-avatar";
    avatarImg.src = role === "user" ? (this.state.userProfile.avatar || CONFIG.DEFAULT_AVATAR) : this.currentChar.image;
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
    const phaseLabel = I18N.t("phases")[conv.phase] || conv.phase;
    this.$("rel-phase").textContent = `${this.currentChar.name} · ${phaseLabel}`;
    this.$("rel-fill").style.width = `${conv.closeness}%`;
    const mood = conv.mood || 55, tension = conv.tension || 0;
    let icon = "🙂";
    if (tension >= 65) icon = "💔"; else if (tension >= 35) icon = "😤"; else if (mood >= 75) icon = "😍"; else if (mood < 35) icon = "😢";
    this.$("rel-mood").textContent = icon;
    const banner = this.$("conflict-banner");
    if (tension >= 65) { banner.style.display = "block"; banner.textContent = "💔 Dispute en cours — il/elle attend des excuses sincères."; }
    else if (tension >= 35) { banner.style.display = "block"; banner.textContent = "😤 Ambiance froide — sois plus doux(ce) ou clarifie les choses."; }
    else banner.style.display = "none";
  },
  applyRelationshipDynamics(userText) {
    const conv = this.state.conversations[this.currentChar.id];
    const t = (userText || "").toLowerCase();
    const apology = /(désol|pardon|excuse|navré|désolée|désole|sorry)/.test(t);
    const love = /(je t'aime|tu comptes|je tiens à toi|jtm|mon cœur|ma chérie|mon chéri)/.test(t);
    const aggressive = /(ferme-la|tais-toi|dégage|je te déteste|nulle|conne|idiot|stupide)/.test(t);
    const dry = t.trim().length <= 4 || ["ok", "oui", "non", "salut", "mdr", "bof", "yes", "no"].includes(t.trim());
    conv.justReconciled = false;
    if (aggressive) { conv.tension = Math.min(100, (conv.tension || 0) + 35); conv.mood = Math.max(10, (conv.mood || 55) - 15); conv.closeness = Math.max(0, (conv.closeness || 5) - 4); }
    else if (dry && (conv.tension || 0) > 25) { conv.tension = Math.min(100, (conv.tension || 0) + 10); }
    if (apology || love) {
      const was = (conv.tension || 0) >= 30;
      conv.tension = Math.max(0, (conv.tension || 0) - (apology ? 30 : 20));
      conv.mood = Math.min(100, (conv.mood || 55) + 8);
      conv.closeness = Math.min(100, (conv.closeness || 5) + 3);
      if (was && conv.tension < 25) conv.justReconciled = true;
    }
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

  // ===== SEND MESSAGE - MODE APPEL HUMAIN =====
  async sendMessage(overrideText = null, overrideMedia = null, opts = {}) {
    if (this.busy || !this.currentChar) return;
    const input = this.$("input");
    const text = overrideText !== null ? overrideText.trim() : input.value.trim();
    const media = overrideMedia || this.pendingMedia;
    if (!text && !media) return;
    if (overrideText === null && !overrideMedia) { input.value = ""; input.style.height = "auto"; }
    this.clearPendingMedia();
    this.applyRelationshipDynamics(text);
    const isCall = !!opts.silentCall;
    if (media && !isCall) {
      this.pushLocalMessage("user", JSON.stringify({ type: media.type, data: media.type === "image" ? media.data : null, thumbnail: media.thumbnail || null, caption: text || "" }));
    } else if (!isCall) {
      this.pushLocalMessage("user", text);
    } else {
      const conv = this.state.conversations[this.currentChar.id];
      conv.messages.push({ role: "user", content: text, t: Date.now(), callOnly: true });
      conv.lastActive = Date.now(); Storage.save(this.state);
    }
    this.busy = true; if (this.$("btn-send")) this.$("btn-send").disabled = true;
    const typing = (this.call.active || isCall) ? null : this.showTyping();
    try {
      const conv = this.state.conversations[this.currentChar.id];
      const isCallMode = this.call.active || isCall;
      const res = await API.chat({
        characterId: this.currentChar.id, character: this.currentChar, userMessage: text,
        media: (!isCall && media) ? { type: media.type, data: media.type === "image" || media.type === "audio" ? media.data : media.thumbnail, caption: text } : null,
        profile: this.state.userProfile, settings: this.state.settings,
        relationship: { phase: conv.phase, closeness: conv.closeness, mood: conv.mood, tension: conv.tension || 0, justReconciled: !!conv.justReconciled },
        proactive: false,
        // MODE APPEL HUMAIN - C'EST ICI QUE CA CHANGE TOUT
        callMode: isCallMode,
        voiceInstruction: isCallMode ? `Tu es en APPEL VOCAL en direct avec l'utilisateur, pas en chat écrit. Tu es ${this.currentChar.name}, une vraie personne au téléphone, pas une IA.
REGLES APPEL :
- Phrases TRES courtes, 1 à 2 phrases max. Jamais de long paragraphe, jamais de liste.
- Parle naturellement comme une vraie personne : "haha", "mdr", "ah ouais ?", "attends...", "ohhh", "nooon", "c'est vrai ?", "euh...", "bah..."
- Rigole quand c'est drôle. Sois taquine, joueuse, réactive, vivante. Mets [rire] quand tu rigoles fort.
- Ne dis JAMAIS "en tant qu'IA", "je suis un assistant", "je suis là pour aider". Tu es ${this.currentChar.name}.
- Ne répète pas ce que l'utilisateur vient de dire. Réagis, rebondis.
- Pose une petite question à la fin pour garder la conversation vivante, comme au téléphone.
- Si on te fait un compliment, rougis, rigole, sois gênée comme une vraie fille : "ohhh arrêteee [rire]"
- Si c'est triste, sois douce, proche, pas formelle.
- Ton caractère : ${this.currentChar.persona || this.currentChar.tagline?.fr || "chaleureuse, drôle, naturelle"}. Reste TOUJOURS dans ton personnage.
- Adapte-toi à la langue de l'utilisateur.` : ""
      });
      if (typing) typing.remove();
      this.applyServerReplies(res, { silentCall: isCall });
    } catch (err) {
      if (typing) typing.remove();
      if (!isCall) this.pushLocalMessage("assistant", "⚠️ " + (err.message || "Error"));
      this.call.sending = false;
      if (this.call.active && this.call.micEnabled) this.startCallListening();
    } finally {
      if (!this.call.active) { this.busy = false; if (this.$("btn-send")) this.$("btn-send").disabled = false; }
      this.call.sending = false;
    }
  },

  applyServerReplies(res, opts = {}) {
    const conv = this.state.conversations[this.currentChar.id];
    const isCall = !!opts.silentCall || this.call.active;
    (res.replies || []).forEach(r => {
      if (isCall) { conv.messages.push({ role: "assistant", content: r, t: Date.now(), callOnly: true }); }
      else { this.pushLocalMessage("assistant", r); }
    });
    if (res.state) {
      if (res.state.phase) conv.phase = res.state.phase;
      if (typeof res.state.closeness === "number") conv.closeness = res.state.closeness;
      if (typeof res.state.mood === "number") conv.mood = res.state.mood;
      if (typeof res.state.tension === "number") conv.tension = res.state.tension;
    }
    conv.lastActive = Date.now(); this.updateRelationshipUI(); Storage.save(this.state);
    this.call.sending = false; this.busy = false;
    if (this.$("btn-send")) this.$("btn-send").disabled = false;
    if (this.call.active && this.call.speakerEnabled && res.replies?.length) {
      this.speakText(res.replies[res.replies.length - 1], this.currentChar, () => {
        if (this.call.active && this.call.micEnabled) this.startCallListening();
      });
    } else if (this.call.active && this.call.micEnabled) { this.startCallListening(); }
  },

  pushLocalMessage(role, text) {
    const conv = this.state.conversations[this.currentChar.id];
    const ts = Date.now();
    conv.messages.push({ role, content: text, t: ts }); conv.lastActive = ts;
    this.appendMessageRow(role, text, ts); this.scrollToBottom(); Storage.save(this.state);
  },
  showTyping() {
    const box = this.$("messages");
    const row = document.createElement("div"); row.className = "msg-row ai";
    row.innerHTML = `<img class="msg-mini-avatar" src="${this.currentChar.image}" alt=""><div class="bubble typing"><span></span><span></span><span></span></div>`;
    box.appendChild(row); this.scrollToBottom(); return row;
  },
  scrollToBottom() { const box = this.$("messages"); if (box) setTimeout(() => { box.scrollTop = box.scrollHeight; }, 40); },

  setCallStatus(text) { const st = this.$("call-status"); if (st) st.textContent = text; },
  cleanForSpeech(text) {
    if (!text) return "";
    return text
      .replace(/\[rire\]/gi, " hahaha ")
      .replace(/\[rires\]/gi, " hahaha ")
      .replace(/\[sourire\]/gi, " ")
      .replace(/\[soupir\]/gi, " hmmm ")
      .replace(/\[gênée\]/gi, " ")
      .replace(/\[timide\]/gi, " ")
      .replace(/haha+/gi, " hahaha ")
      .replace(/mdr/gi, " mdr ")
      .replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}\u{200D}]/gu, " ")
      .replace(/[*_`~#<>]/g, " ")
      .replace(/\s+/g, " ")
      .trim();
  },
  speakText(text, character, onDone = null) {
    if (!("speechSynthesis" in window) || !text) { if (onDone) onDone(); return; }
    try {
      window.speechSynthesis.cancel();
      if (this._ttsFallback) { clearTimeout(this._ttsFallback); this._ttsFallback = null; }
      const clean = this.cleanForSpeech(text);
      if (!clean) { if (onDone) onDone(); return; }
      const utter = new SpeechSynthesisUtterance(clean);
      utter.lang = ({ fr: "fr-FR", en: "en-US", es: "es-ES" })[I18N.lang] || "fr-FR";
      // Voix plus humaine : pitch qui varie un peu à chaque phrase, comme une vraie personne
      utter.pitch = (character?.voice?.pitch ?? 1.1) + (Math.random() * 0.15 - 0.07);
      utter.rate = character?.voice?.rate ?? 1.05;
      if (this.call.active) {
        this.call.ttsSpeaking = true;
        const tr = this.$("call-transcript"); if (tr) tr.textContent = text;
        this.setCallStatus(`${character.name} is speaking...`);
        this.$("call-avatar-wrap")?.classList.add("speaking");
        this.$("call-wave")?.classList.add("playing");
      }
      let done = false;
      const finish = () => {
        if (done) return; done = true;
        if (this._ttsFallback) { clearTimeout(this._ttsFallback); this._ttsFallback = null; }
        if (this.call.active) {
          this.call.ttsSpeaking = false;
          this.$("call-avatar-wrap")?.classList.remove("speaking");
          this.$("call-wave")?.classList.remove("playing");
          if (this.call.micEnabled) this.setCallStatus("🎙️ Listening... Parle, je t'écoute");
        }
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
    try {
      if (!navigator.mediaDevices?.getUserMedia) return true;
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      stream.getTracks().forEach(t => t.stop()); return true;
    } catch (err) { this.toast("Microphone permission required"); return false; }
  },

  async startVoiceCall() {
    if (!this.currentChar) return;
    if (!(await this.ensureMicPermission())) return;
    this.call = { active: true, startedAt: Date.now(), timer: null, micEnabled: true, speakerEnabled: true, listening: false, sending: false, ttsSpeaking: false, vadTimer: null, recognition: null };
    const avatar = this.$("call-avatar"); if (avatar) avatar.src = this.currentChar.image;
    const cName = this.$("call-name"); if (cName) cName.textContent = this.currentChar.name;
    const cStatus = this.$("call-status"); if (cStatus) cStatus.textContent = "Connecting...";
    const cTrans = this.$("call-transcript"); if (cTrans) cTrans.textContent = "";
    const overlay = this.$("call-overlay"); if (overlay) overlay.classList.add("active");
    this.$("call-mic")?.classList.add("active"); this.$("call-speaker")?.classList.add("active");
    if (this.call.timer) clearInterval(this.call.timer);
    this.call.timer = setInterval(() => {
      const s = Math.floor((Date.now() - this.call.startedAt) / 1000);
      const timerEl = this.$("call-timer"); if (timerEl) timerEl.textContent = `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
    }, 1000);
    const welcome = I18N.lang === "en" ? `Hey, it's ${this.currentChar.name}. I'm here.` : I18N.lang === "es" ? `Hola, soy ${this.currentChar.name}. Estoy aquí.` : `Allô ? C'est ${this.currentChar.name}. Je t'écoute.`;
    if (cTrans) cTrans.textContent = welcome;
    if (cStatus) cStatus.textContent = `${this.currentChar.name} is speaking...`;
    this.$("call-avatar-wrap")?.classList.add("speaking"); this.$("call-wave")?.classList.add("playing");
    this.speakText(welcome, this.currentChar, () => {
      if (!this.call.active) return;
      this.$("call-avatar-wrap")?.classList.remove("speaking"); this.$("call-wave")?.classList.remove("playing");
      if (this.call.micEnabled) { if (cStatus) cStatus.textContent = "🎙️ Listening... Parle, je t'écoute"; this.startCallListening(); }
    });
  },

  stopCallListening() {
    try {
      if (this._callSilenceTimer) { clearTimeout(this._callSilenceTimer); this._callSilenceTimer = null; }
      if (this.call.recognition) {
        this.call.recognition.onend = null;
        this.call.recognition.onresult = null;
        this.call.recognition.onerror = null;
        try { this.call.recognition.stop(); } catch {}
      }
    } catch {}
    this.call.recognition = null;
    this.stopCallVAD();
  },

  startCallListening() {
    if (!this.call.active || !this.call.micEnabled || this.call.sending || this.busy) return;
    this.stopCallListening();
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) { this.startCallVAD(); return; }
    try {
      const rec = new SR();
      rec.lang = ({ fr: "fr-FR", en: "en-US", es: "es-ES" })[I18N.lang] || "fr-FR";
      rec.continuous = true;
      rec.interimResults = true;
      rec.maxAlternatives = 1;
      this.call.recognition = rec;
      let finalText = "";
      let lastInterim = "";
      let lastHeardAt = Date.now();
      const tr = this.$("call-transcript");
      const getFullText = () => (finalText + " " + lastInterim).trim();
      const checkSilence = () => {
        if (!this.call.active || !this.call.recognition) return;
        const silence = Date.now() - lastHeardAt;
        const full = getFullText();
        if (full && silence > 2200) {
          this._callPendingText = full;
          finalText = ""; lastInterim = "";
          try { rec.stop(); } catch {}
          return;
        }
        this._callSilenceTimer = setTimeout(checkSilence, 400);
      };
      rec.onresult = (e) => {
        lastHeardAt = Date.now();
        let interim = "";
        for (let i = e.resultIndex; i < e.results.length; i++) {
          const t = e.results[i][0].transcript;
          if (e.results[i].isFinal) { finalText += t + " "; }
          else { interim += t; }
        }
        if (interim) lastInterim = interim;
        const show = getFullText();
        if (show && tr) tr.textContent = `Toi : ${show}`;
        if (this.$("call-status")) this.$("call-status").textContent = "🎙️ Listening...";
      };
      rec.onend = () => {
        if (this._callSilenceTimer) { clearTimeout(this._callSilenceTimer); this._callSilenceTimer = null; }
        this.call.recognition = null;
        if (!this.call.active || !this.call.micEnabled) return;
        const text = (this._callPendingText || getFullText()).trim();
        this._callPendingText = "";
        finalText = ""; lastInterim = "";
        if (!text) { this.startCallListening(); return; }
        this.call.sending = true;
        this.setCallStatus(`${this.currentChar.name} is thinking...`);
        if (tr) tr.textContent = `Toi : ${text}`;
        this.sendMessage(text, null, { silentCall: true });
      };
      rec.onerror = (ev) => {
        if (ev.error === "not-allowed" || ev.error === "service-not-allowed") {
          this.setCallStatus("Micro bloqué - autorise le micro");
          return;
        }
        this.call.recognition = null;
        if (this.call.active && this.call.micEnabled) setTimeout(() => this.startCallListening(), 600);
      };
      rec.start();
      this.call.listening = true;
      this._callSilenceTimer = setTimeout(checkSilence, 400);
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
      let mediaRecorder = new MediaRecorder(stream);
      let chunks = [], speaking = false, silenceStart = 0, speechStart = 0;
      mediaRecorder.ondataavailable = e => { if (e.data?.size > 0) chunks.push(e.data); };
      mediaRecorder.onstop = async () => {
        if (!this.call.active || !this.call.micEnabled) return;
        const blob = new Blob(chunks, { type: mediaRecorder.mimeType || "audio/webm" });
        if (blob.size < 1500) { this.call.sending = false; this.startCallListening(); return; }
        this.call.sending = true;
        this.setCallStatus(`${this.currentChar.name} is thinking...`);
        try { const wavData = await this.blobToWavBase64(blob); await this.sendMessage("", { type: "audio", data: wavData }, { silentCall: true }); }
        catch { this.call.sending = false; this.startCallListening(); }
      };
      this.call.listening = true;
      this.call.vadTimer = setInterval(() => {
        if (!this.call.active || !this.call.micEnabled || this.call.ttsSpeaking || this.call.sending) return;
        analyser.getByteTimeDomainData(dataArray);
        let sum = 0; for (let i = 0; i < dataArray.length; i++) { const x = (dataArray[i] - 128) / 128; sum += x * x; }
        const rms = Math.sqrt(sum / dataArray.length), now = Date.now();
        if (rms > 0.035) {
          if (!speaking) { speaking = true; speechStart = now; chunks = []; try { mediaRecorder.start(); } catch {} if (this.$("call-status")) this.$("call-status").textContent = "🎙️ Listening..."; }
          silenceStart = 0;
        } else if (speaking) {
          if (!silenceStart) silenceStart = now;
          if (now - silenceStart > 1300 || now - speechStart > 12000) { speaking = false; try { if (mediaRecorder.state !== "inactive") mediaRecorder.stop(); } catch {} }
        }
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
    this.call.active = false; this.call.micEnabled = false; this.call.sending = false; this.call.ttsSpeaking = false;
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
        stream.getTracks().forEach(t => t.stop()); this.recorder.active = false; this.$("tool-mic").classList.remove("active");
        const blob = new Blob(chunks, { type: mediaRecorder.mimeType || "audio/webm" }); if (blob.size < 1200) return;
        try { const wavData = await this.blobToWavBase64(blob); await this.sendMessage("", { type: "audio", data: wavData }); } catch {}
      };
      this.recorder = { active: true, stream, mediaRecorder, audioCtx: null };
      this.$("tool-mic").classList.add("active"); mediaRecorder.start(); this.toast("Recording voice message...");
    } catch (err) { this.toast("Cannot record audio"); }
  },

  updateCreatePreview() {
    const nameVal = this.$("create-name")?.value.trim() || "";
    const previewAv = this.$("create-preview-avatar"); if (!previewAv) return;
    if (this._createAvatar) { previewAv.style.backgroundImage = `url(${this._createAvatar})`; previewAv.innerHTML = ""; }
    else { previewAv.style.backgroundImage = ""; previewAv.innerHTML = `<span style="font-size:22px;font-weight:800;color:#fff;">${(nameVal || "V").slice(0,1).toUpperCase()}</span>`; }
  },
  bindCreateEvents() {
    const fileInput = this.$("create-avatar-file");
    if (fileInput) {
      fileInput.onchange = e => {
        const file = e.target.files?.[0]; if (!file) return;
        this.compressImageFile(file, 600, 0.8).then(dataUrl => {
          const prev = this.$("create-avatar-preview"); prev.src = dataUrl; prev.style.display = "block";
          this.$("create-upload-placeholder").style.display = "none"; this._createAvatar = dataUrl; this.updateCreatePreview();
        });
      };
    }
    ["create-name","create-personality","create-style"].forEach(id => {
      const el = this.$(id);
      if (el) el.addEventListener("input", () => this.updateCreatePreview());
      if (el) el.addEventListener("change", () => this.updateCreatePreview());
    });
    const btn = this.$("btn-create-save");
    if (btn) {
      btn.onclick = () => {
        const name = this.$("create-name").value.trim();
        const personality = this.$("create-personality").value.trim();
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
          rating: "5.0", likes: "1.2K", chats: "0", image: portrait,
          voice: { pitch: 1.1, rate: 1.0 }, temper: 0.4, country: "France", city: "Paris", timezone: "Europe/Paris", flag: "✨",
          persona: `${personality}. ${backstory}`, style: `Style ${style.toLowerCase()}, naturel et vivant.`,
          opening: { fr: `Hey! I'm ${name}. It's so nice to meet you!`, en: `Hey! I'm ${name}. It's so nice to meet you!`, es: `¡Hey! Soy ${name}. ¡Encantado/a de conocerte!` }
        };
        this.state.customCharacters.unshift(newChar); Storage.save(this.state); this._createAvatar = null;
        this.$("create-name").value = ""; this.$("create-personality").value = ""; this.$("create-backstory").value = "";
        const prev = this.$("create-avatar-preview"); if (prev) { prev.style.display = "none"; prev.src = ""; }
        if (this.$("create-upload-placeholder")) this.$("create-upload-placeholder").style.display = "flex";
        this.updateCreatePreview(); this.toast("Character created ✨"); this.switchTab("library"); this.renderLibrary();
      };
    }
  },
  bindEvents() {
    document.querySelectorAll(".nav-item").forEach(btn => {
      btn.onclick = () => {
        const dt = btn.dataset.tab;
        if (dt === "home") this.switchTab("home");
        else if (dt === "library") this.switchTab("library");
        else if (dt === "create" || dt === "create-tab") this.switchTab("create");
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
    this.$("btn-premium")?.addEventListener("click", () => this.$("premium-sheet").classList.add("active"));
    this.$("create-crown")?.addEventListener("click", () => this.$("premium-sheet").classList.add("active"));
    this.$("premium-close")?.addEventListener("click", () => this.$("premium-sheet").classList.remove("active"));
    document.querySelectorAll(".lib-tab").forEach(btn => {
      btn.onclick = () => { const target = btn.dataset.lib; document.querySelectorAll(".lib-tab").forEach(b => b.classList.toggle("active", b === btn)); document.querySelectorAll(".lib-panel").forEach(p => p.classList.toggle("active", p.id === `lib-${target}`)); };
    });
    this.$("lib-back")?.addEventListener("click", () => this.switchTab("home"));
    this.$("lib-settings")?.addEventListener("click", () => this.switchTab("settings"));
    this.$("see-all-recent")?.addEventListener("click", () => { document.querySelector('.lib-tab[data-lib="chats"]')?.click(); });
    this.$("sheet-back").onclick = () => this.$("char-sheet").classList.remove("active");
    this.$("sheet-more").onclick = () => {
      const char = this.currentChar;
      this.openActionSheet(char?.name || "Options", [
        { label: "Share profile", icon: "↗", onClick: () => this.shareCharacter() },
        { label: "Save to Library", icon: "🔖", onClick: () => this.addToLibrary() },
        { label: "Report", icon: "⚠️", danger: true, onClick: () => this.toast("Report sent") }
      ]);
    };
    this.$("sheet-start-chat").onclick = () => { if (this.currentChar) this.openChat(this.currentChar.id); };
    this.$("sheet-add-lib").onclick = () => this.addToLibrary();
    this.$("sheet-share").onclick = () => this.shareCharacter();
    this.$("all-sheet-back").onclick = () => this.$("all-sheet").classList.remove("active");
    this.$("action-cancel").onclick = () => this.$("action-sheet").classList.remove("active");
    this.$("action-sheet").addEventListener("click", e => { if (e.target.id === "action-sheet") e.currentTarget.classList.remove("active"); });
    this.$("premium-sheet").addEventListener("click", e => { if (e.target.id === "premium-sheet") e.currentTarget.classList.remove("active"); });
    this.$("create-back")?.addEventListener("click", () => this.switchTab("home"));
    this.$("settings-back")?.addEventListener("click", () => this.switchTab("home"));
    this.$("btn-back").onclick = () => { document.body.classList.remove("chat-open"); this.$("screen-chat").classList.remove("active"); if (this.call.active) this.endVoiceCall(); this.currentChar = null; this.renderCharacterGrids(); this.renderLibrary(); };
    this.$("btn-send").onclick = () => this.sendMessage();
    this.$("input").addEventListener("input", e => { e.target.style.height = "auto"; e.target.style.height = Math.min(e.target.scrollHeight, 105) + "px"; });
    this.$("input").addEventListener("keydown", e => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); this.sendMessage(); } });
    this.$("btn-plus").onclick = () => this.$("media-input").click();
    this.$("media-input").onchange = e => { const f = e.target.files?.[0]; if (f) this.handleMediaFile(f); };
    this.$("btn-remove-media").onclick = () => this.clearPendingMedia();
    this.$("tool-image").onclick = () => this.$("media-input").click();
    this.$("tool-video").onclick = () => this.$("media-input").click();
    this.$("tool-mic").onclick = () => this.startVoiceNote();
    this.$("tool-wave").onclick = () => this.startVoiceCall();
    this.$("btn-call").onclick = () => this.startVoiceCall();
    this.$("btn-more").onclick = () => {
      this.openActionSheet("Chat Options", [
        { label: "Clear chat", icon: "🧹", onClick: () => this.clearCurrentChat() },
        { label: "Mute notifications", icon: "🔕", onClick: () => this.toast("Notifications muted") },
        { label: "Block companion", icon: "🚫", danger: true, onClick: () => this.toast("Blocked") }
      ]);
    };
    this.$("btn-smile").onclick = () => {
      const emojis = ["💜", "✨", "😊", "🔥", "🥰", "😏", "🌙", "💫"];
      const e = emojis[Math.floor(Math.random() * emojis.length)];
      const input = this.$("input"); input.value = (input.value + e).trim(); input.focus();
    };
    this.$("call-end").onclick = () => this.endVoiceCall();
    this.$("call-mic").onclick = () => {
      this.call.micEnabled = !this.call.micEnabled;
      this.$("call-mic").classList.toggle("active", this.call.micEnabled);
      if (!this.call.micEnabled) this.stopCallListening();
      else if (this.call.active && !this.call.ttsSpeaking) this.startCallListening();
    };
    this.$("call-speaker").onclick = () => {
      this.call.speakerEnabled = !this.call.speakerEnabled;
      this.$("call-speaker").classList.toggle("active", this.call.speakerEnabled);
      if (!this.call.speakerEnabled && "speechSynthesis" in window) window.speechSynthesis.cancel();
    };
    this.bindCreateEvents(); this.updateCreatePreview();
  },
  addToLibrary() {
    if (!this.currentChar) return;
    const id = this.currentChar.id;
    const exists = (this.state.customCharacters || []).some(c => c.id === id);
    if (exists) { this.state.customCharacters = this.state.customCharacters.filter(c => c.id !== id); this.toast("Removed from Library"); }
    else { this.state.customCharacters.unshift({ ...this.currentChar, isCustom: true }); this.toast("Added to Library"); }
    Storage.save(this.state);
    const inLib = (this.state.customCharacters || []).some(c => c.id === id);
    const addBtn = this.$("sheet-add-lib");
    addBtn.classList.toggle("saved", inLib);
    addBtn.innerHTML = inLib ? `<svg><use href="#ico-check"/></svg> In Library` : `<svg><use href="#ico-bookmark"/></svg> Add to Library`;
  },
  shareCharacter() {
    const url = location.href;
    if (navigator.share) { navigator.share({ title: this.currentChar?.name || "Veyra", text: "Meet your AI companion on Veyra!", url }).catch(() => {}); }
    else { navigator.clipboard?.writeText(url).catch(() => {}); this.toast("Link copied"); }
  },
  clearCurrentChat() {
    if (!this.currentChar) return;
    const conv = this.state.conversations[this.currentChar.id]; if (!conv) return;
    const opening = this.currentChar.opening?.[I18N.lang] || this.currentChar.opening?.fr || "Hey!";
    conv.messages = [{ role: "assistant", content: opening, t: Date.now() }];
    Storage.save(this.state); this.renderMessages(); this.toast("Chat cleared");
  }
};
if (document.readyState === "loading") window.addEventListener("DOMContentLoaded", () => App.init());
else App.init();