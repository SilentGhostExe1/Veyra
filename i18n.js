const I18N_DICT = {
  fr: {
    navHome: "Home", navChats: "Chats", navBonds: "Library", navSettings: "Profile",
    placeholderInput: "Type a message...",
    phases: { meeting: "Meeting", building: "Getting closer", stable: "Close", deep: "Deep bond" }
  },
  en: {
    navHome: "Home", navChats: "Chats", navBonds: "Library", navSettings: "Profile",
    placeholderInput: "Type a message...",
    phases: { meeting: "Meeting", building: "Getting closer", stable: "Close", deep: "Deep bond" }
  },
  es: {
    navHome: "Inicio", navChats: "Chats", navBonds: "Biblioteca", navSettings: "Perfil",
    placeholderInput: "Escribe un mensaje...",
    phases: { meeting: "Encuentro", building: "Conociéndose", stable: "Cómplices", deep: "Vínculo profundo" }
  }
};
const I18N = {
  lang: "fr",
  setLang(lang) { this.lang = I18N_DICT[lang] ? lang : "fr"; },
  t(key) { return I18N_DICT[this.lang]?.[key] ?? I18N_DICT.fr[key] ?? key; }
};