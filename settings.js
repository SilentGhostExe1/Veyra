const SettingsUI = {
  tempAvatar: null,
  tempGender: "neutral",

  render() {
    const s = App.state.settings;
    const p = App.state.userProfile;
    const avatar = p.avatar || CONFIG.DEFAULT_AVATAR;
    this.tempGender = p.gender || "neutral";
    const tz = p.timezone || Storage.detectTimezone();

    const cityLabels = {
      fr: "Ville (météo / actualités)",
      en: "City (weather / news)",
      es: "Ciudad (clima / noticias)"
    };
    const cityLabel = cityLabels[I18N.lang] || cityLabels.fr;

    const genderLabels = {
      fr: { male: "Homme", female: "Femme", neutral: "Neutre" },
      en: { male: "Man", female: "Woman", neutral: "Neutral" },
      es: { male: "Hombre", female: "Mujer", neutral: "Neutro" }
    }[I18N.lang] || { male: "Homme", female: "Femme", neutral: "Neutre" };

    const meta = (typeof VEYRA_META !== "undefined") ? VEYRA_META : {
      version: "1.0.0",
      build: "2026.12",
      copyright: `© ${new Date().getFullYear()} Veyra · Tous droits réservés.`
    };

    const tzNote = {
      fr: "🌍 Fuseau horaire détecté automatiquement",
      en: "🌍 Timezone auto-detected",
      es: "🌍 Zona horaria detectada automáticamente"
    }[I18N.lang] || "🌍 Fuseau détecté";

    this.$("settings-body").innerHTML = `
      <section class="settings-card">
        <h2>${I18N.t("lblLanguage")}</h2>
        <div class="lang-pills">
          <button type="button" class="lang-pill ${s.lang === "fr" ? "active" : ""}" data-lang="fr">
            <span class="flag">🇫🇷</span> Français
          </button>
          <button type="button" class="lang-pill ${s.lang === "en" ? "active" : ""}" data-lang="en">
            <span class="flag">🇬🇧</span> English
          </button>
          <button type="button" class="lang-pill ${s.lang === "es" ? "active" : ""}" data-lang="es">
            <span class="flag">🇪🇸</span> Español
          </button>
        </div>
      </section>

      <section class="settings-card">
        <h2>${I18N.t("lblProfile")}</h2>
        <div class="profile-row">
          <img id="st-avatar-prev" class="profile-avatar" src="${avatar}" alt="">
          <div class="profile-upload">
            <label for="st-avatar-file" class="btn-secondary">${I18N.t("lblChangePhoto")}</label>
            <input id="st-avatar-file" type="file" accept="image/*" hidden>
            <input id="st-avatar-url" type="url" class="field" placeholder="URL d'image..." value="${p.avatar && p.avatar.startsWith("http") ? p.avatar : ""}">
          </div>
        </div>

        <label class="field-label">${I18N.t("lblName")}</label>
        <input id="st-name" type="text" class="field" value="${p.name || ""}" placeholder="Ton prénom...">

        <label class="field-label">${I18N.t("lblGender")}</label>
        <div class="choice-pills" id="st-gender-pills">
          <button type="button" class="lang-pill ${this.tempGender === "male" ? "active" : ""}" data-gender="male">
            <span class="flag">♂️</span> ${genderLabels.male}
          </button>
          <button type="button" class="lang-pill ${this.tempGender === "female" ? "active" : ""}" data-gender="female">
            <span class="flag">♀️</span> ${genderLabels.female}
          </button>
          <button type="button" class="lang-pill ${this.tempGender === "neutral" ? "active" : ""}" data-gender="neutral">
            <span class="flag">⚧️</span> ${genderLabels.neutral}
          </button>
        </div>

        <div class="grid-2">
          <div>
            <label class="field-label">${I18N.t("lblAge")}</label>
            <input id="st-age" type="number" class="field" value="${p.age || ""}" placeholder="Ex: 24">
          </div>
          <div>
            <label class="field-label">${cityLabel}</label>
            <input id="st-city" type="text" class="field" value="${p.city || ""}" placeholder="Ex: Paris">
          </div>
        </div>

        <label class="field-label">${I18N.t("lblBio")}</label>
        <textarea id="st-bio" rows="3" class="field" placeholder="Tes passions, ton caractère...">${p.bio || ""}</textarea>

        <p class="hint" style="text-align:left;margin-top:4px;">${tzNote} : <strong>${tz}</strong></p>
      </section>

      <section class="settings-card">
        <h2>${I18N.t("lblSim")}</h2>
        <label class="toggle-row">
          <span>${I18N.t("lblProactive")}</span>
          <input id="st-proactive" type="checkbox" class="switch" ${s.proactiveEnabled !== false ? "checked" : ""}>
        </label>
        <label class="field-label">${I18N.t("lblDelay")}</label>
        <input id="st-absence" type="number" min="1" max="48" class="field" value="${s.absenceThresholdHours || 3}">
      </section>

      <section class="settings-card">
        <h2>${I18N.t("lblDanger")}</h2>
        <button id="st-reset" class="btn-danger">${I18N.t("btnReset")}</button>
      </section>

      <button id="st-save" class="btn-primary">${I18N.t("btnSave")}</button>

      <footer class="settings-footer">
        <img src="assets/logo.png" alt="Veyra" class="footer-logo" onerror="this.src='assets/icon-192.png'; this.onerror=null;">
        <div class="version-badge">
          <span class="version-dot"></span>
          <span>Veyra <strong>v${meta.version}</strong></span>
          <span class="version-sep">·</span>
          <span>build ${meta.build}</span>
        </div>
        <p class="copyright">${meta.copyright}</p>
      </footer>
    `;

    this.bind();
  },

  bind() {
    const body = this.$("settings-body");

    body.querySelectorAll(".lang-pill[data-lang]").forEach(btn => {
      btn.onclick = () => {
        const lang = btn.dataset.lang;
        App.state.settings.lang = lang;
        I18N.setLang(lang);
        Storage.save(App.state);
        this.render();
        App.applyTranslations();
        App.renderCharacterGrid();
      };
    });

    body.querySelectorAll(".lang-pill[data-gender]").forEach(btn => {
      btn.onclick = () => {
        this.tempGender = btn.dataset.gender;
        body.querySelectorAll(".lang-pill[data-gender]").forEach(b => {
          b.classList.toggle("active", b.dataset.gender === this.tempGender);
        });
      };
    });

    this.$("st-avatar-file").onchange = e => {
      const file = e.target.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        this.tempAvatar = reader.result;
        this.$("st-avatar-prev").src = reader.result;
      };
      reader.readAsDataURL(file);
    };

    this.$("st-avatar-url").onchange = e => {
      const url = e.target.value.trim();
      if (url) {
        this.tempAvatar = url;
        this.$("st-avatar-prev").src = url;
      }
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
      App.renderHomeProfile();
      App.renderCharacterGrid();

      API.syncProfile(App.state.userProfile, App.state.settings).catch(() => {});
      alert(I18N.t("savedToast") || "Paramètres enregistrés !");
    };

    this.$("st-reset").onclick = () => {
      if (confirm((I18N.t("btnReset") || "Réinitialiser") + " ?")) {
        Storage.clear();
        location.reload();
      }
    };
  },

  $(id) { return document.getElementById(id); }
};