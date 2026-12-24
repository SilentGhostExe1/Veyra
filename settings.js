const SettingsUI = {
  tempAvatar: null, tempGender: "neutral",

  render() {
    const s = App.state.settings, p = App.state.userProfile;
    // Met à jour la valeur langue affichée dans la row Language
    const langLabel = { fr:"Français", en:"English", es:"Español", ht:"Kreyòl Ayisyen", pt:"Português", de:"Deutsch", it:"Italiano" }[localStorage.getItem("veyra_lang") || s.lang] || "English";
    const langEl = document.getElementById("settings-lang-value");
    if (langEl) langEl.textContent = langLabel;
    if (document.getElementById("settings-profile-name")) document.getElementById("settings-profile-name").textContent = p.name || "Veyra Studio";

    const avatar = p.avatar || CONFIG.DEFAULT_AVATAR;
    this.tempGender = p.gender || "neutral";
    const tz = p.timezone || Storage.detectTimezone();
    const meta = (typeof VEYRA_META !== "undefined") ? VEYRA_META : { version: "3.0.0", build: "2026.12", copyright: `© ${new Date().getFullYear()} Veyra` };

    // On ne touche PAS aux rows statiques en haut (Account / Preferences / Support).
    // On remplit seulement le bloc extra en bas de la page Settings.
    const extra = document.getElementById("settings-body-extra");
    if (!extra) return;

    extra.innerHTML = `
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
        <input id="st-name" type="text" class="field" value="${(p.name || "").replace(/"/g, "&quot;")}" placeholder="Your name...">
        <label class="field-label">Gender</label>
        <div class="choice-pills">
          <button type="button" class="lang-pill ${this.tempGender === "male" ? "active" : ""}" data-gender="male">♂️ Male</button>
          <button type="button" class="lang-pill ${this.tempGender === "female" ? "active" : ""}" data-gender="female">♀️ Female</button>
          <button type="button" class="lang-pill ${this.tempGender === "neutral" ? "active" : ""}" data-gender="neutral">⚧️ Neutral</button>
        </div>
        <div class="grid-2">
          <div><label class="field-label">Age</label><input id="st-age" type="number" class="field" value="${p.age || ""}" placeholder="24"></div>
          <div><label class="field-label">City</label><input id="st-city" type="text" class="field" value="${(p.city || "").replace(/"/g, "&quot;")}" placeholder="Paris"></div>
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
    if (!body) return;
    body.querySelectorAll(".lang-pill[data-gender]").forEach(btn => {
      btn.onclick = () => {
        this.tempGender = btn.dataset.gender;
        body.querySelectorAll(".lang-pill[data-gender]").forEach(b => b.classList.toggle("active", b.dataset.gender === this.tempGender));
      };
    });
    const fileEl = this.$("st-avatar-file");
    if (fileEl) {
      fileEl.onchange = e => {
        const file = e.target.files?.[0]; if (!file) return;
        const reader = new FileReader();
        reader.onload = () => { this.tempAvatar = reader.result; const prev = this.$("st-avatar-prev"); if (prev) prev.src = reader.result; };
        reader.readAsDataURL(file);
      };
    }
    const saveBtn = this.$("st-save");
    if (saveBtn) {
      saveBtn.onclick = () => {
        App.state.settings.lang = localStorage.getItem("veyra_lang") || I18N.lang;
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
        App.renderProfile();
        App.toast("Profile saved");
      };
    }
    const resetBtn = this.$("st-reset");
    if (resetBtn) {
      resetBtn.onclick = () => {
        App.openActionSheet("Reset all data?", [
          { label: "Erase everything", icon: "✕", danger: true, onClick: () => { Storage.clear(); location.reload(); } }
        ]);
      };
    }
  },

  $(id) { return document.getElementById(id); }
};