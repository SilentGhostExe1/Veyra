const App = {
  state: null,
  currentChar: null,
  busy: false,
  pendingMedia: null,
  voiceNoteRec: null,

  call: {
    active: false,
    startedAt: 0,
    timer: null,
    recognition: null,
    micEnabled: true,
    speakerEnabled: true,
    sending: false,
    ttsSpeaking: false
  },

  init() {
    this.state = Storage.load();
    I18N.setLang(this.state.settings.lang);

    this.applyTranslations();
    this.renderHomeProfile();
    this.renderCharacterGrid();
    this.bindEvents();
  },

  $(id) {
    return document.getElementById(id);
  },

  async ensureMicPermission() {
    try {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        return true;
      }
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      stream.getTracks().forEach(t => t.stop());
      return true;
    } catch (err) {
      alert("Micro refusé ou indisponible : " + (err.message || err.name));
      return false;
    }
  },

  switchTab(tab) {
    ["home", "chats", "bonds", "settings"].forEach(t => {
      const el = this.$(`tab-${t}`);
      if (el) el.classList.toggle("active", t === tab);
    });

    document.querySelectorAll(".nav-item").forEach(btn => {
      btn.classList.toggle("active", btn.dataset.tab === tab);
    });

    if (tab === "chats") this.renderChatsList();
    if (tab === "bonds") this.renderBondsList();
    if (tab === "settings") SettingsUI.render();
  },

  applyTranslations() {
    document.documentElement.lang = I18N.lang;
    document.querySelectorAll("[data-i18n]").forEach(el => {
      el.textContent = I18N.t(el.dataset.i18n);
    });
    if (this.$("home-subtitle")) this.$("home-subtitle").textContent = I18N.t("homeSubtitle");
    if (this.$("chats-title")) this.$("chats-title").textContent = I18N.t("chatsTitle");
    if (this.$("bonds-title")) this.$("bonds-title").textContent = I18N.t("bondsTitle");
    if (this.$("settings-title")) this.$("settings-title").textContent = I18N.t("settingsTitle");
    if (this.$("input")) this.$("input").placeholder = I18N.t("placeholderInput");
  },

  renderHomeProfile() {
    const box = this.$("home-user-avatar");
    if (!box) return;
    const p = this.state.userProfile;
    if (p.avatar) {
      box.innerHTML = `<img src="${p.avatar}" alt="">`;
    } else {
      box.textContent = (p.name || "V").slice(0, 1).toUpperCase();
    }
  },

  renderCharacterGrid() {
    const grid = this.$("character-grid");
    if (!grid) return;
    grid.innerHTML = "";

    CHARACTERS.forEach(char => {
      const conv = this.state.conversations[char.id];
      const unread = conv?.unread || 0;
      const card = document.createElement("div");
      card.className = "char-card";
      const tag = char.tagline[I18N.lang] || char.tagline.fr;

      card.innerHTML = `
        <img src="${char.image}" alt="${char.name}" loading="lazy">
        <div class="char-badge">${char.badge}</div>
        ${unread > 0 ? `<div class="char-unread">${unread}</div>` : ""}
        <div class="char-overlay">
          <div class="char-name">${char.name}</div>
          <div class="char-tag">${tag}</div>
        </div>
      `;
      card.onclick = () => this.openChat(char.id);
      grid.appendChild(card);
    });
  },

  renderChatsList() {
    const box = this.$("chats-list");
    if (!box) return;
    const convs = Object.entries(this.state.conversations || {});
    if (!convs.length) {
      box.innerHTML = `<div class="empty-state">${I18N.t("noChats")}</div>`;
      return;
    }
    box.innerHTML = "";
    convs.forEach(([charId, conv]) => {
      const char = CHARACTERS.find(c => c.id === charId);
      if (!char) return;
      const last = conv.messages?.[conv.messages.length - 1];
      const preview = last ? this.getPreviewText(last) : "";
      const card = document.createElement("div");
      card.className = "list-card";
      card.innerHTML = `
        <img class="list-avatar" src="${char.image}" alt="">
        <div class="list-info">
          <div class="list-name">${char.name}</div>
          <div class="list-preview">${this.escapeHtml(preview)}</div>
        </div>
        <div class="list-meta">${conv.closeness || 0}%</div>
      `;
      card.onclick = () => this.openChat(charId);
      box.appendChild(card);
    });
  },

  renderBondsList() {
    const box = this.$("bonds-list");
    if (!box) return;
    const convs = Object.entries(this.state.conversations || {});
    if (!convs.length) {
      box.innerHTML = `<div class="empty-state">${I18N.t("noBonds")}</div>`;
      return;
    }
    box.innerHTML = "";
    convs.forEach(([charId, conv]) => {
      const char = CHARACTERS.find(c => c.id === charId);
      if (!char) return;
      const phaseLabel = I18N.t("phases")[conv.phase] || conv.phase;
      const status = this.getConflictLabel(conv);
      const card = document.createElement("div");
      card.className = "list-card";
      card.innerHTML = `
        <img class="list-avatar" src="${char.image}" alt="">
        <div class="list-info">
          <div class="list-name">${char.name}</div>
          <div class="list-preview">${phaseLabel} · ${status}</div>
        </div>
        <div class="list-meta">${conv.closeness || 0}/100</div>
      `;
      card.onclick = () => this.openChat(charId);
      box.appendChild(card);
    });
  },

  getConflictLabel(conv) {
    if ((conv.tension || 0) >= 65) return "💔 Dispute";
    if ((conv.tension || 0) >= 35) return "😤 En froid";
    if (conv.justReconciled) return "🥰 Réconciliation";
    return "🙂 Normal";
  },

  getPreviewText(m) {
    if (!m || !m.content) return "";
    if (m.content.startsWith("{")) {
      try {
        const obj = JSON.parse(m.content);
        if (obj.type === "image") return obj.caption ? `📷 ${obj.caption}` : "📷 Photo";
        if (obj.type === "video") return obj.caption ? `🎥 ${obj.caption}` : "🎥 Vidéo";
      } catch (e) {}
    }
    return m.content;
  },

  async openChat(charId) {
    this.currentChar = CHARACTERS.find(c => c.id === charId);
    if (!this.currentChar) return;

    if (!this.state.conversations[charId]) {
      const opening = this.currentChar.opening[I18N.lang] || this.currentChar.opening.fr;
      this.state.conversations[charId] = {
        messages: [{ role: "assistant", content: opening, t: Date.now() }],
        phase: "meeting",
        closeness: 5,
        mood: 55,
        tension: 0,
        justReconciled: false,
        lastActive: Date.now(),
        unread: 0
      };
      Storage.save(this.state);
    }

    const conv = this.state.conversations[charId];
    if (typeof conv.closeness !== "number") conv.closeness = 5;
    if (typeof conv.mood !== "number") conv.mood = 55;
    if (typeof conv.tension !== "number") conv.tension = 0;
    if (typeof conv.unread !== "number") conv.unread = 0;

    this.$("chat-avatar").src = this.currentChar.image;
    this.$("chat-name").textContent = this.currentChar.name;
    this.$("screen-chat").classList.add("active");

    this.clearPendingMedia();
    this.renderMessages();
    this.updateRelationshipUI();

    conv.unread = 0;
    Storage.save(this.state);
    API.markRead(charId).catch(() => {});

    await this.syncMessagesFromServer(charId);
    await this.checkOfflineProactive();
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
        if (!seen.has(key)) {
          localMsgs.push({ role: m.role, content: m.content, t: m.created_at || Date.now() });
          seen.add(key);
          added = true;
        }
      });

      if (synced.conversation) {
        conv.phase = synced.conversation.phase || conv.phase;
        conv.closeness = synced.conversation.closeness ?? conv.closeness;
        conv.mood = synced.conversation.mood ?? conv.mood;
        if (typeof synced.conversation.tension === "number") conv.tension = synced.conversation.tension;
        if (synced.conversation.last_active) conv.lastActive = Math.max(conv.lastActive || 0, synced.conversation.last_active);
      }

      if (added) {
        conv.messages = localMsgs;
        Storage.save(this.state);
        this.renderMessages();
        this.updateRelationshipUI();
      }
    } catch (e) {}
  },

  renderMessages() {
    const box = this.$("messages");
    if (!box) return;
    box.innerHTML = "";
    const conv = this.state.conversations[this.currentChar.id];
    (conv.messages || []).forEach(m => this.appendMessageRow(m.role, m.content));
    this.scrollToBottom();
  },

  appendMessageRow(role, rawContent) {
    const box = this.$("messages");
    const row = document.createElement("div");
    row.className = `msg-row ${role === "user" ? "user" : "ai"}`;

    const userAvatar = this.state.userProfile.avatar || CONFIG.DEFAULT_AVATAR;
    const charAvatar = this.currentChar.image;

    const avatarImg = document.createElement("img");
    avatarImg.className = "msg-mini-avatar";
    avatarImg.src = role === "user" ? userAvatar : charAvatar;

    const bubble = document.createElement("div");
    bubble.className = "bubble";

    let parsed = null;
    if (typeof rawContent === "string" && rawContent.startsWith("{")) {
      try { parsed = JSON.parse(rawContent); } catch (e) {}
    }

    if (parsed && parsed.type === "image" && parsed.data) {
      const img = document.createElement("img");
      img.className = "msg-media";
      img.src = parsed.data;
      bubble.appendChild(img);
      if (parsed.caption) {
        const cap = document.createElement("div");
        cap.className = "bubble-caption";
        cap.textContent = parsed.caption;
        bubble.appendChild(cap);
      }
    } else if (parsed && parsed.type === "video" && parsed.thumbnail) {
      const img = document.createElement("img");
      img.className = "msg-media";
      img.src = parsed.thumbnail;
      bubble.appendChild(img);
      const cap = document.createElement("div");
      cap.className = "bubble-caption";
      cap.textContent = "🎥 " + (parsed.caption || "Vidéo envoyée");
      bubble.appendChild(cap);
    } else {
      const textDiv = document.createElement("div");
      textDiv.textContent = rawContent;
      bubble.appendChild(textDiv);

      if (role === "assistant") {
        const audioBtn = document.createElement("button");
        audioBtn.className = "bubble-audio-btn";
        audioBtn.textContent = "🔊 Écouter";
        audioBtn.onclick = () => this.speakText(rawContent, this.currentChar);
        bubble.appendChild(audioBtn);
      }
    }

    row.appendChild(avatarImg);
    row.appendChild(bubble);
    box.appendChild(row);
  },

  escapeHtml(str) {
    return String(str).replace(/[&<>"']/g, s => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    }[s]));
  },

  updateRelationshipUI() {
    const conv = this.state.conversations[this.currentChar.id];
    const phaseLabel = I18N.t("phases")[conv.phase] || conv.phase;
    this.$("rel-phase").textContent = `${this.currentChar.name} · ${phaseLabel}`;
    this.$("rel-fill").style.width = `${conv.closeness}%`;

    const mood = conv.mood || 55;
    const tension = conv.tension || 0;
    let icon = "🙂";
    if (tension >= 65) icon = "💔";
    else if (tension >= 35) icon = "😤";
    else if (mood >= 75) icon = "😍";
    else if (mood < 35) icon = "😢";
    this.$("rel-mood").textContent = icon;

    const banner = this.$("conflict-banner");
    if (!banner) return;
    if (tension >= 65) {
      banner.style.display = "block";
      banner.textContent = "💔 Dispute en cours — il/elle attend des excuses ou une explication sincère.";
    } else if (tension >= 35) {
      banner.style.display = "block";
      banner.textContent = "😤 Ambiance froide — sois plus doux(ce) ou clarifie les choses.";
    } else {
      banner.style.display = "none";
    }
  },

  detectUserEmotion(text) {
    const t = (text || "").toLowerCase();
    const apology = /(désol|pardon|excuse|navré|désolée|je m'en veux|désole)/.test(t);
    const love = /(je t'aime|t'es important|tu comptes|je tiens à toi|jtm|mon cœur|ma chérie|mon chéri)/.test(t);
    const aggressive = /(ferme-la|tais-toi|dégage|je te déteste|nulle|conne|idiot|stupide|fous-moi la paix)/.test(t);
    const dry = text.trim().length <= 4 || ["ok", "oui", "non", "salut", "mdr", "bof"].includes(text.trim());
    return { apology, love, aggressive, dry };
  },

  applyRelationshipDynamics(userText) {
    const conv = this.state.conversations[this.currentChar.id];
    const char = this.currentChar;
    const emo = this.detectUserEmotion(userText || "");

    conv.justReconciled = false;

    if (emo.aggressive) {
      conv.tension = Math.min(100, (conv.tension || 0) + 35 + Math.round((char.temper || 0.5) * 15));
      conv.mood = Math.max(10, (conv.mood || 55) - 15);
      conv.closeness = Math.max(0, (conv.closeness || 5) - 4);
    } else if (emo.dry && (conv.tension || 0) > 25) {
      conv.tension = Math.min(100, (conv.tension || 0) + 10);
      conv.mood = Math.max(15, (conv.mood || 55) - 5);
    }

    if (emo.apology || emo.love) {
      const wasTense = (conv.tension || 0) >= 30;
      conv.tension = Math.max(0, (conv.tension || 0) - (emo.apology ? 30 : 20));
      conv.mood = Math.min(100, (conv.mood || 55) + 8);
      conv.closeness = Math.min(100, (conv.closeness || 5) + 3);
      if (wasTense && conv.tension < 25) conv.justReconciled = true;
    }

    const roll = Math.random();
    if (roll < 0.07 && (conv.tension || 0) < 60) {
      conv.tension = Math.min(100, (conv.tension || 0) + 14);
    }

    this.updateRelationshipUI();
  },

  async checkOfflineProactive() {
    if (!this.state.settings.proactiveEnabled) return;
    if (this.busy || !this.currentChar) return;

    const conv = this.state.conversations[this.currentChar.id];
    const hours = (Date.now() - (conv.lastActive || Date.now())) / 3600000;
    const threshold = Number(this.state.settings.absenceThresholdHours) || 3;

    if (hours >= threshold && (conv.messages?.length || 0) >= 2) {
      this.busy = true;
      this.$("btn-send").disabled = true;
      const typing = this.showTyping();

      try {
        const res = await API.chat({
          characterId: this.currentChar.id,
          character: this.currentChar,
          userMessage: "",
          profile: this.state.userProfile,
          settings: this.state.settings,
          relationship: this.getRelationshipPayload(),
          proactive: true
        });
        typing.remove();
        this.applyServerReplies(res);
      } catch (e) {
        typing.remove();
        console.warn("Proactive error:", e.message);
      } finally {
        this.busy = false;
        this.$("btn-send").disabled = false;
      }
    }
  },

  getRelationshipPayload() {
    const conv = this.state.conversations[this.currentChar.id];
    return {
      phase: conv.phase,
      closeness: conv.closeness,
      mood: conv.mood,
      tension: conv.tension || 0,
      justReconciled: !!conv.justReconciled
    };
  },

  clearPendingMedia() {
    this.pendingMedia = null;
    const bar = this.$("media-preview-bar");
    const content = this.$("media-preview-content");
    const input = this.$("media-input");
    if (bar) bar.style.display = "none";
    if (content) content.innerHTML = "";
    if (input) input.value = "";
  },

  async handleMediaFile(file) {
    if (!file) return;
    const isImage = file.type.startsWith("image/");
    const isVideo = file.type.startsWith("video/");

    if (isImage) {
      const dataUrl = await this.compressImageFile(file, 512, 0.72);
      this.pendingMedia = { type: "image", data: dataUrl };
    } else if (isVideo) {
      const thumb = await this.extractVideoThumbnail(file);
      this.pendingMedia = { type: "video", thumbnail: thumb || "", filename: file.name };
    }

    const bar = this.$("media-preview-bar");
    const content = this.$("media-preview-content");
    bar.style.display = "flex";
    content.innerHTML = "";
    if (this.pendingMedia.type === "image") {
      const img = document.createElement("img");
      img.src = this.pendingMedia.data;
      content.appendChild(img);
      const span = document.createElement("span");
      span.textContent = "Photo prête à envoyer";
      content.appendChild(span);
    } else {
      if (this.pendingMedia.thumbnail) {
        const img = document.createElement("img");
        img.src = this.pendingMedia.thumbnail;
        content.appendChild(img);
      }
      const span = document.createElement("span");
      span.textContent = "Vidéo prête (image-clé envoyée)";
      content.appendChild(span);
    }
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
          const canvas = document.createElement("canvas");
          canvas.width = w; canvas.height = h;
          const ctx = canvas.getContext("2d");
          ctx.drawImage(img, 0, 0, w, h);
          resolve(canvas.toDataURL("image/jpeg", quality));
        };
        img.onerror = () => resolve(reader.result);
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
  },

  extractVideoThumbnail(file) {
    return new Promise(resolve => {
      const video = document.createElement("video");
      video.preload = "metadata";
      video.muted = true;
      video.playsInline = true;
      const url = URL.createObjectURL(file);
      video.src = url;
      video.onloadeddata = () => {
        video.currentTime = Math.min(0.5, video.duration / 3 || 0.1);
      };
      video.onseeked = () => {
        const canvas = document.createElement("canvas");
        const scale = Math.min(1, 512 / Math.max(video.videoWidth, video.videoHeight, 1));
        canvas.width = Math.max(1, Math.round(video.videoWidth * scale));
        canvas.height = Math.max(1, Math.round(video.videoHeight * scale));
        canvas.getContext("2d").drawImage(video, 0, 0, canvas.width, canvas.height);
        const dataUrl = canvas.toDataURL("image/jpeg", 0.65);
        URL.revokeObjectURL(url);
        resolve(dataUrl);
      };
      video.onerror = () => {
        URL.revokeObjectURL(url);
        resolve("");
      };
    });
  },

  async sendMessage(overrideText = null) {
    if (this.busy || !this.currentChar) return;
    const input = this.$("input");
    const text = overrideText !== null ? overrideText.trim() : input.value.trim();
    const media = this.pendingMedia;
    if (!text && !media) return;

    if (overrideText === null) {
      input.value = "";
      input.style.height = "auto";
    }
    this.clearPendingMedia();

    this.applyRelationshipDynamics(text);

    if (media) {
      const payload = {
        type: media.type,
        data: media.data || null,
        thumbnail: media.thumbnail || null,
        caption: text || ""
      };
      this.pushLocalMessage("user", JSON.stringify(payload));
    } else {
      this.pushLocalMessage("user", text);
    }

    this.busy = true;
    this.$("btn-send").disabled = true;
    const typing = this.showTyping();

    try {
      const res = await API.chat({
        characterId: this.currentChar.id,
        character: this.currentChar,
        userMessage: text,
        media: media ? {
          type: media.type,
          data: media.type === "image" ? media.data : media.thumbnail,
          caption: text
        } : null,
        profile: this.state.userProfile,
        settings: this.state.settings,
        relationship: this.getRelationshipPayload(),
        proactive: false
      });

      typing.remove();
      this.applyServerReplies(res);
    } catch (err) {
      typing.remove();
      console.error("Chat error:", err);
      this.pushLocalMessage("assistant", "⚠️ " + (err.message || "Erreur inconnue"));
    } finally {
      this.busy = false;
      this.$("btn-send").disabled = false;
    }
  },

  applyServerReplies(res) {
    const conv = this.state.conversations[this.currentChar.id];
    (res.replies || []).forEach(r => this.pushLocalMessage("assistant", r));

    if (res.state) {
      if (res.state.phase) conv.phase = res.state.phase;
      if (typeof res.state.closeness === "number") conv.closeness = res.state.closeness;
      if (typeof res.state.mood === "number") conv.mood = res.state.mood;
      if (typeof res.state.tension === "number") conv.tension = res.state.tension;
    }

    conv.lastActive = Date.now();
    this.updateRelationshipUI();
    Storage.save(this.state);

    if (this.call.active && this.call.speakerEnabled && res.replies?.length) {
      if (this.call.recognition) {
        try { this.call.recognition.abort(); } catch (e) {}
        this.call.recognition = null;
      }
      this.speakText(res.replies[res.replies.length - 1], this.currentChar, () => {
        if (this.call.active && this.call.micEnabled) {
          this.startSpeechRecognition();
        }
      });
    } else if (this.call.active && this.call.micEnabled && !this.call.recognition) {
      this.startSpeechRecognition();
    }
  },

  pushLocalMessage(role, text) {
    const conv = this.state.conversations[this.currentChar.id];
    conv.messages.push({ role, content: text, t: Date.now() });
    conv.lastActive = Date.now();
    this.appendMessageRow(role, text);
    this.scrollToBottom();
    Storage.save(this.state);
  },

  showTyping() {
    const box = this.$("messages");
    const row = document.createElement("div");
    row.className = "msg-row ai";
    row.innerHTML = `
      <img class="msg-mini-avatar" src="${this.currentChar.image}" alt="">
      <div class="bubble typing"><span></span><span></span><span></span></div>
    `;
    box.appendChild(row);
    this.scrollToBottom();
    return row;
  },

  scrollToBottom() {
    const box = this.$("messages");
    if (!box) return;
    setTimeout(() => { box.scrollTop = box.scrollHeight; }, 40);
  },

  speakText(text, character, onDone = null) {
    if (!("speechSynthesis" in window) || !text) {
      if (onDone) onDone();
      return;
    }
    try {
      window.speechSynthesis.cancel();
      const clean = text.replace(/[*_`~]/g, "");
      const utter = new SpeechSynthesisUtterance(clean);
      const langMap = { fr: "fr-FR", en: "en-US", es: "es-ES" };
      utter.lang = langMap[I18N.lang] || "fr-FR";
      utter.pitch = character?.voice?.pitch ?? 1;
      utter.rate = character?.voice?.rate ?? 1;

      if (this.call.active) this.call.ttsSpeaking = true;

      const finish = () => {
        if (this.call.active) this.call.ttsSpeaking = false;
        if (onDone) onDone();
      };

      utter.onend = finish;
      utter.onerror = finish;

      window.speechSynthesis.speak(utter);
    } catch (e) {
      if (this.call.active) this.call.ttsSpeaking = false;
      if (onDone) onDone();
    }
  },

  // ================= APPEL VOCAL =================
  async startVoiceCall() {
    if (!this.currentChar) return;

    const ok = await this.ensureMicPermission();
    if (!ok) return;

    this.call.active = true;
    this.call.startedAt = Date.now();
    this.call.micEnabled = true;
    this.call.speakerEnabled = true;
    this.call.sending = false;
    this.call.ttsSpeaking = false;

    this.$("call-avatar").src = this.currentChar.image;
    this.$("call-name").textContent = this.currentChar.name;
    this.$("call-status").textContent = "Connexion...";
    this.$("call-transcript").textContent = "";
    this.$("call-overlay").classList.add("active");

    if (this.call.timer) clearInterval(this.call.timer);
    this.call.timer = setInterval(() => {
      const s = Math.floor((Date.now() - this.call.startedAt) / 1000);
      const mm = String(Math.floor(s / 60)).padStart(2, "0");
      const ss = String(s % 60).padStart(2, "0");
      this.$("call-timer").textContent = `${mm}:${ss}`;
    }, 1000);

    const welcome = I18N.lang === "en"
      ? "Hey, I'm here."
      : I18N.lang === "es"
      ? "Hola, estoy aquí."
      : "Allô ? Je t'écoute.";

    this.$("call-transcript").textContent = welcome;

    // Attendre la fin de la voix d'accueil avant d'ouvrir le micro
    this.speakText(welcome, this.currentChar, () => {
      if (this.call.active && this.call.micEnabled) {
        this.$("call-status").textContent = "Appel vocal en cours...";
        this.startSpeechRecognition();
      }
    });

    // Filet de sécurité si TTS ne déclenche pas onend
    setTimeout(() => {
      if (this.call.active && this.call.micEnabled && !this.call.recognition && !this.call.ttsSpeaking) {
        this.$("call-status").textContent = "Appel vocal en cours...";
        this.startSpeechRecognition();
      }
    }, 2500);
  },

  startSpeechRecognition() {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) {
      this.$("call-status").textContent = "Reconnaissance vocale non supportée sur ce navigateur.";
      return;
    }

    if (this.call.ttsSpeaking) return;

    if (this.call.recognition) {
      try { this.call.recognition.abort(); } catch (e) {}
      this.call.recognition = null;
    }

    const rec = new SR();
    const langMap = { fr: "fr-FR", en: "en-US", es: "es-ES" };
    rec.lang = langMap[I18N.lang] || "fr-FR";
    rec.continuous = true;
    rec.interimResults = true;

    rec.onstart = () => {
      if (this.call.active) {
        this.$("call-status").textContent = "Appel vocal en cours...";
      }
    };

    rec.onresult = async (event) => {
      if (!this.call.active || !this.call.micEnabled || this.call.sending || this.busy || this.call.ttsSpeaking) return;

      let finalTranscript = "";
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const res = event.results[i];
        if (res.isFinal) {
          finalTranscript += res[0].transcript + " ";
        }
      }

      const transcript = finalTranscript.trim();
      if (!transcript) return;

      this.call.sending = true;
      this.$("call-transcript").textContent = `Toi : ${transcript}`;
      this.$("call-status").textContent = `${this.currentChar.name} réfléchit...`;

      await this.sendMessage(transcript);

      this.$("call-status").textContent = "Appel vocal en cours...";
      this.call.sending = false;
    };

    rec.onerror = (event) => {
      console.error("SpeechRecognition error:", event.error);
      if (this.call.active) {
        this.$("call-status").textContent = `Erreur micro : ${event.error}`;
      }
    };

    rec.onend = () => {
      if (this.call.active && this.call.micEnabled && !this.call.sending && !this.call.ttsSpeaking) {
        setTimeout(() => {
          if (this.call.active && this.call.micEnabled && !this.call.sending && !this.call.ttsSpeaking) {
            try { this.startSpeechRecognition(); } catch (e) {}
          }
        }, 800);
      }
    };

    this.call.recognition = rec;
    try {
      rec.start();
    } catch (e) {
      console.warn("Start recognition error:", e);
    }
  },

  endVoiceCall() {
    this.call.active = false;
    this.call.micEnabled = false;
    this.call.sending = false;
    this.call.ttsSpeaking = false;

    if (this.call.timer) {
      clearInterval(this.call.timer);
      this.call.timer = null;
    }
    if (this.call.recognition) {
      try { this.call.recognition.abort(); } catch (e) {}
      this.call.recognition = null;
    }
    if ("speechSynthesis" in window) window.speechSynthesis.cancel();
    this.$("call-overlay").classList.remove("active");
  },

  // ================= DICTÉE VOCALE (BOUTON 🎤) =================
  async startVoiceNote() {
    if (this.voiceNoteRec) {
      try { this.voiceNoteRec.stop(); } catch (e) {}
      this.voiceNoteRec = null;
      this.$("btn-mic").classList.remove("active");
      return;
    }

    const ok = await this.ensureMicPermission();
    if (!ok) return;

    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) {
      alert("La dictée vocale n'est pas supportée sur ce navigateur.");
      return;
    }

    const rec = new SR();
    const langMap = { fr: "fr-FR", en: "en-US", es: "es-ES" };
    rec.lang = langMap[I18N.lang] || "fr-FR";
    rec.continuous = false;
    rec.interimResults = true;

    this.$("btn-mic").classList.add("active");

    let finalText = "";

    rec.onresult = (e) => {
      let interim = "";
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const txt = e.results[i][0].transcript;
        if (e.results[i].isFinal) finalText += txt;
        else interim += txt;
      }
      const input = this.$("input");
      if (input) {
        input.value = (finalText + interim).trim();
        input.style.height = "auto";
        input.style.height = Math.min(input.scrollHeight, 110) + "px";
      }
    };

    rec.onerror = (event) => {
      console.warn("Dictée erreur:", event.error);
      this.$("btn-mic").classList.remove("active");
      this.voiceNoteRec = null;
    };

    rec.onend = async () => {
      this.$("btn-mic").classList.remove("active");
      this.voiceNoteRec = null;
      const text = finalText.trim() || (this.$("input").value || "").trim();
      if (text && !this.busy) {
        await this.sendMessage(text);
      }
    };

    this.voiceNoteRec = rec;
    try {
      rec.start();
    } catch (e) {
      this.$("btn-mic").classList.remove("active");
      this.voiceNoteRec = null;
    }
  },

  bindEvents() {
    document.querySelectorAll(".nav-item").forEach(btn => {
      btn.onclick = () => this.switchTab(btn.dataset.tab);
    });

    this.$("btn-back").onclick = () => {
      this.$("screen-chat").classList.remove("active");
      if (this.call.active) this.endVoiceCall();
      this.currentChar = null;
      this.renderCharacterGrid();
    };

    this.$("btn-send").onclick = () => this.sendMessage();

    this.$("input").addEventListener("input", e => {
      e.target.style.height = "auto";
      e.target.style.height = Math.min(e.target.scrollHeight, 110) + "px";
    });

    this.$("input").addEventListener("keydown", e => {
      if (e.key === "Enter" && !e.shiftKey) {
        e.preventDefault();
        this.sendMessage();
      }
    });

    this.$("btn-media").onclick = () => this.$("media-input").click();
    this.$("media-input").onchange = e => {
      const file = e.target.files?.[0];
      if (file) this.handleMediaFile(file);
    };
    this.$("btn-remove-media").onclick = () => this.clearPendingMedia();

    this.$("btn-mic").onclick = () => this.startVoiceNote();

    this.$("btn-call").onclick = () => this.startVoiceCall();
    this.$("btn-video-pro").onclick = () => alert("📹 L'appel vidéo est réservé à la version Pro de Veyra.");
    this.$("call-end").onclick = () => this.endVoiceCall();

    this.$("call-mic-toggle").onclick = () => {
      this.call.micEnabled = !this.call.micEnabled;
      this.$("call-mic-toggle").classList.toggle("active", this.call.micEnabled);
      if (!this.call.micEnabled && this.call.recognition) {
        try { this.call.recognition.abort(); } catch (e) {}
        this.call.recognition = null;
      } else if (this.call.micEnabled && this.call.active && !this.call.ttsSpeaking) {
        this.startSpeechRecognition();
      }
    };

    this.$("call-speaker-toggle").onclick = () => {
      this.call.speakerEnabled = !this.call.speakerEnabled;
      this.$("call-speaker-toggle").classList.toggle("active", this.call.speakerEnabled);
      if (!this.call.speakerEnabled && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
        this.call.ttsSpeaking = false;
      }
    };
  }
};

if (document.readyState === "loading") {
  window.addEventListener("DOMContentLoaded", () => App.init());
} else {
  App.init();
}