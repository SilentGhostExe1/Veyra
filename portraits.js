// ===== portraits.js - VEYRA - VERSION IMAGES ANIME =====
// 1. Télécharge les images que je t'ai générées
// 2. Mets-les dans un dossier "images/" à côté de ton index.html
//    images/luna.jpg, images/kai.jpg, images/mia.jpg, etc.
// 3. Ce fichier fait juste le lien entre l'id et l'image

const PORTRAITS = {
  luna: "images/luna.jpg",
  kai: "images/kai.jpg",
  mia: "images/mia.jpg",
  zeno: "images/zeno.jpg",
  aria: "images/aria.jpg",
  leo: "images/leo.jpg",
  marc: "images/marc.jpg",
  nova: "images/nova.jpg",
  rex: "images/rex.jpg",
  jade: "images/jade.jpg",
  lina: "images/lina.jpg",
  vik: "images/vik.jpg",
  elena: "images/elena.jpg",
  kira: "images/kira.jpg",
  sofia: "images/sofia.jpg",
  alex: "images/alex.jpg",
  aether: "images/aether.jpg",
};

// Pour récupérer l'image d'un perso : getPortrait("luna")
function getPortrait(id) {
  return PORTRAITS[id] || "images/luna.jpg";
}

// Pour garder la compatibilité avec ton characters.js actuel
// Si tu as : image: makePortrait({...})
// Ça va maintenant retourner une vraie image
function makePortrait(cfg) {
  // Si tu passes directement un id : makePortrait("luna")
  if (typeof cfg === "string") {
    return getPortrait(cfg);
  }
  // Si tu passes un objet avec image ou id : { id: "luna" } ou { image: "images/luna.jpg" }
  if (cfg && cfg.image) return cfg.image;
  if (cfg && cfg.id) return getPortrait(cfg.id);
  if (cfg && cfg.src) return cfg.src;
  
  // Sinon image par défaut
  return "images/luna.jpg";
}

// Pour l'affichage dans les cartes / profil
function portraitImg(id, alt) {
  return `<img src="${getPortrait(id)}" alt="${alt || id}" style="width:100%;height:100%;object-fit:cover;display:block;">`;
}