const SettingsUI = {
  tempAvatar: null, tempGender: "neutral",

  render() {
    const s = App.state.settings, p = App.state.userProfile;
    const avatar = p.avatar || CONFIG.DEFAULT_AVATAR;
    this.tempGender = p.gender || "neutral";
    const tz = p.timezone || Storage.detectTimezone();
    const meta = (typeof VEYRA_META !== "undefined") ? VEYRA_META : { version: "3.0.0", build: "2026.12", copyright: `© ${new Date().getFullYear()} Veyra` };

    this.$("settings-body").innerHTML = `
      <section class="settings-card">
        <h2>Language</h2>
        <div class="lang-pills">
          <button type="button" class="lang-pill ${s.lang === "fr" ? "active" : ""}" data-lang="fr"><span>🇫🇷</span> Français</button>
          <button type="button" class="lang-pill ${s.lang === "en" ? "active" : ""}" data-lang="en"><span>🇬🇧</span> English</button>
          <button type="button" class="lang-pill ${s.lang === "es" ? "active" : ""}" data-lang="es"><span>🇪🇸</span> Español</button>
        </div>
      </section>

      <section class="settings-card">
        <h2>My Profile</h2>
        <div class="profile-row">
          <img id="st-avatar-prev" class="profile-avatar" src="${avatar}" alt="">
          <div class="profile-upload">
            <label for="st-avatar-file" class="btn-secondary">Change photo</label>
            <input id="st-avatar-file" type="file" accept="image/*" hidden>
          </div>
        </div>
        <label class="field-label">Name</label>
        <input id="st-name" type="text" class="field" value="${p.name || ""}" placeholder="Your name...">
        <label class="field-label">Gender</label>
        <div class="choice-pills">
          <button type="button" class="lang-pill ${this.tempGender === "male" ? "active" : ""}" data-gender="male">♂️ Male</button>
          <button type="button" class="lang-pill ${this.tempGender === "female" ? "active" : ""}" data-gender="female">♀️ Female</button>
          <button type="button" class="lang-pill ${this.tempGender === "neutral" ? "active" : ""}" data-gender="neutral">⚧️ Neutral</button>
        </div>
        <div class="grid-2">
          <div><label class="field-label">Age</label><input id="st-age" type="number" class="field" value="${p.age || ""}" placeholder="24"></div>
          <div><label class="field-label">City</label><input id="st-city" type="text" class="field" value="${p.city || ""}" placeholder="Paris"></div>
        </div>
        <label class="field-label">Bio</label>
        <textarea id="st-bio" rows="3" class="field" placeholder="Your passions...">${p.bio || ""}</textarea>
        <p class="hint">🌍 Timezone detected: <strong>${tz}</strong></p>
      </section>

      <section class="settings-card">
        <h2>Proactive Messages</h2>
        <label class="toggle-row"><span>Send messages while I'm away</span><input id="st-proactive" type="checkbox" class="switch" ${s.proactiveEnabled !== false ? "checked" : ""}></label>
        <label class="field-label">Inactivity delay (hours)</label>
        <input id="st-absence" type="number" min="1" max="48" class="field" value="${s.absenceThresholdHours || 3}">
      </section>

      <section class="settings-card">
        <h2>Danger Zone</h2>
        <button id="st-reset" class="btn-danger">Reset all data</button>
      </section>

      <button id="st-save" class="btn-gradient">Save changes</button>

      <footer class="settings-footer">
        <div class="version-badge"><span class="version-dot"></span><span>Veyra <b>v${meta.version}</b></span><span>· build ${meta.build}</span></div>
        <p class="copyright">${meta.copyright}</p>
      </footer>
    `;
    this.bind();
  },

  bind() {
    const body = this.$("settings-body");
    body.querySelectorAll(".lang-pill[data-lang]").forEach(btn => {
      btn.onclick = () => {
        App.state.settings.lang = btn.dataset.lang;
        I18N.setLang(btn.dataset.lang);
        Storage.save(App.state);
        this.render();
        App.applyTranslations();
      };
    });
    body.querySelectorAll(".lang-pill[data-gender]").forEach(btn => {
      btn.onclick = () => {
        this.tempGender = btn.dataset.gender;
        body.querySelectorAll(".lang-pill[data-gender]").forEach(b => b.classList.toggle("active", b.dataset.gender === this.tempGender));
      };
    });
    this.$("st-avatar-file").onchange = e => {
      const file = e.target.files?.[0]; if (!file) return;
      const reader = new FileReader();
      reader.onload = () => { this.tempAvatar = reader.result; this.$("st-avatar-prev").src = reader.result; };
      reader.readAsDataURL(file);
    };
    this.$("st-save").onclick = () => {
      App.state.settings.lang = I18N.lang;
      App.state.settings.proactiveEnabled = this.$("st-proactive").checked;
      App.state.settings.absenceThresholdHours = Number(this.$("st-absence").value) || 3;
      App.state.userProfile.name = this.$("st-name").value.trim();
      App.state.userProfile.gender = this.tempGender;
      App.state.userProfile.age = this.$("st-age").value.trim();
      App.state.userProfile.city = this.$("st-city").value.trim();
      App.state.userProfile.bio = this.$("st-bio").value.trim();
      App.state.userProfile.timezone = Storage.detectTimezone();
      if (this.tempAvatar) App.state.userProfile.avatar = this.tempAvatar;
      Storage.save(App.state);
      App.applyTranslations();
      API.syncProfile(App.state.userProfile, App.state.settings).catch(() => {});
      App.toast("Profile saved");
    };
    this.$("st-reset").onclick = () => {
      App.openActionSheet("Reset all data?", [
        { label: "Erase everything", icon: "✕", danger: true, onClick: () => { Storage.clear(); location.reload(); } }
      ]);
    };
  },

  $(id) { return document.getElementById(id); }
};