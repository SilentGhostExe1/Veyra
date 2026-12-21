/* VEYRA — Explore enhancement. Loaded after app.js; leaves chat/settings logic intact. */
(() => {
  const copy = {
    fr:{eyebrow:"TON UNIVERS, TES RENCONTRES",title:"Des personnalités à découvrir.",desc:"Trouve un personnage qui correspond à ton humeur et lance une conversation.",discover:"À DÉCOUVRIR",heading:"Explore les personnages",search:"Rechercher un personnage...",all:"Tout",female:"Personnages féminins",male:"Personnages masculins",empty:"Aucun personnage ne correspond à ta recherche."},
    en:{eyebrow:"YOUR WORLD, YOUR DISCOVERIES",title:"Meet new personalities.",desc:"Find a character that matches your mood and start a conversation.",discover:"DISCOVER",heading:"Explore characters",search:"Search characters...",all:"All",female:"Female characters",male:"Male characters",empty:"No characters match your search."},
    es:{eyebrow:"TU MUNDO, TUS ENCUENTROS",title:"Personalidades por descubrir.",desc:"Encuentra un personaje que encaje con tu ánimo e inicia una conversación.",discover:"PARA DESCUBRIR",heading:"Explora personajes",search:"Buscar personajes...",all:"Todos",female:"Personajes femeninos",male:"Personajes masculinos",empty:"No hay personajes que coincidan con tu búsqueda."}
  };
  const lang = () => (window.I18N?.lang && copy[window.I18N.lang]) ? window.I18N.lang : "fr";
  const t = key => copy[lang()][key];
  const escapeText = value => String(value ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  function install() {
    if (!window.App || !window.CHARACTERS || document.getElementById("veyra-explore")) return;
    const home = document.getElementById("tab-home");
    const oldGrid = document.getElementById("character-grid");
    if (!home || !oldGrid) return;
    const main = document.createElement("main");
    main.className = "explore-main";
    main.id = "veyra-explore";
    main.innerHTML = `
      <section class="explore-intro">
        <div class="intro-copy">
          <span class="explore-eyebrow" data-explore="eyebrow"></span>
          <h2 data-explore="title"></h2><p data-explore="desc"></p>
        </div><div class="intro-orbit" aria-hidden="true"><span>✦</span><i></i></div>
      </section>
      <label class="explore-search"><span aria-hidden="true">⌕</span>
        <input id="veyra-character-search" type="search" autocomplete="off">
      </label>
      <div class="explore-section-heading"><div><span class="explore-eyebrow" data-explore="discover"></span><h2 data-explore="heading"></h2></div><span id="veyra-character-count" class="explore-count"></span></div>
      <div class="explore-filters" id="veyra-character-filters">
        <button type="button" class="explore-filter active" data-filter="all"></button>
        <button type="button" class="explore-filter" data-filter="female"></button>
        <button type="button" class="explore-filter" data-filter="male"></button>
      </div>
      <div id="character-grid" class="character-grid"></div>
      <p id="veyra-explore-empty" class="explore-empty" hidden></p>`;
    oldGrid.replaceWith(main);
    let query = "", filter = "all";
    const render = () => {
      const grid = document.getElementById("character-grid");
      if (!grid) return;
      const search = query.trim().toLocaleLowerCase(lang());
      const chars = CHARACTERS.filter(char => {
        const tagline = char.tagline?.[lang()] || char.tagline?.fr || "";
        const haystack = [char.name,char.badge,tagline,char.city,char.country].join(" ").toLocaleLowerCase(lang());
        return (!search || haystack.includes(search)) && (filter === "all" || char.gender === filter);
      });
      grid.replaceChildren();
      chars.forEach((char,index) => {
        const unread = App.state?.conversations?.[char.id]?.unread || 0;
        const card = document.createElement("button");
        card.type = "button"; card.className = "char-card";
        const img = document.createElement("img"); img.src = char.image; img.alt = char.name; img.loading = index < 4 ? "eager" : "lazy"; img.decoding = "async";
        const shade = document.createElement("span"); shade.className = "char-shade";
        const badge = document.createElement("span"); badge.className = "char-badge"; badge.textContent = char.badge || "Veyra";
        const overlay = document.createElement("span"); overlay.className = "char-overlay";
        const name = document.createElement("span"); name.className = "char-name"; name.textContent = char.name;
        const tag = document.createElement("span"); tag.className = "char-tag"; tag.textContent = char.tagline?.[lang()] || char.tagline?.fr || "";
        const location = document.createElement("span"); location.className = "char-location"; location.textContent = [char.flag,char.city].filter(Boolean).join(" ");
        overlay.append(name,tag,location);
        const open = document.createElement("span"); open.className = "char-open"; open.textContent = "↗"; open.setAttribute("aria-hidden","true");
        card.append(img,shade,badge,overlay,open);
        if (unread) { const u=document.createElement("span");u.className="char-unread";u.textContent=unread>9?"9+":String(unread);card.append(u); }
        card.addEventListener("click",()=>App.openChat(char.id));
        grid.append(card);
      });
      document.getElementById("veyra-character-count").textContent = String(chars.length);
      const empty = document.getElementById("veyra-explore-empty"); empty.hidden = chars.length !== 0; empty.textContent = t("empty");
    };
    const updateLabels = () => {
      document.querySelectorAll("[data-explore]").forEach(el => el.textContent = t(el.dataset.explore));
      const input=document.getElementById("veyra-character-search"); input.placeholder=t("search");
      const buttons=document.querySelectorAll("#veyra-character-filters button");
      ["all","female","male"].forEach((key,i)=>buttons[i].textContent=t(key));
      render();
    };
    document.getElementById("veyra-character-search").addEventListener("input",e=>{query=e.target.value;render();});
    document.getElementById("veyra-character-filters").addEventListener("click",e=>{
      const btn=e.target.closest("[data-filter]");if(!btn)return;
      filter=btn.dataset.filter;
      document.querySelectorAll("#veyra-character-filters button").forEach(b=>b.classList.toggle("active",b===btn));
      render();
    });
    App.renderCharacterGrid = render;
    updateLabels();
    const originalSetLang = window.I18N?.setLang;
    if (window.I18N && !window.I18N.__veyraExploreWrapped && typeof originalSetLang === "function") {
      window.I18N.setLang = function(value){const result=originalSetLang.call(this,value);updateLabels();return result;};
      window.I18N.__veyraExploreWrapped = true;
    }
    window.addEventListener("storage",render);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded",install,{once:true});
  else install();
  const retry = () => { if (!document.getElementById("veyra-explore")) install(); };
  setTimeout(retry,150);
})();
