(() => {
  const K = "veyra_age_ok";
  let v; try { v = localStorage.getItem(K); } catch {}
  if (v === "1") return;
  const d = document.createElement("div");
  d.id = "age-gate";
  d.style.cssText = "position:fixed;inset:0;z-index:9999;background:#07050f;color:#fff;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;padding:28px;text-align:center";
  const block = () => { d.innerHTML = "<h2>Désolé</h2><p>Veyra est réservée aux 18 ans et plus.</p>"; };
  const save = x => { try { localStorage.setItem(K, x); } catch {} };
  d.innerHTML = '<h2>Veyra est réservée aux 18 ans et plus</h2><p>Les personnages sont des intelligences artificielles, pas de vraies personnes.</p><button class="btn-gradient">J’ai 18 ans ou plus</button><button class="btn-outline">J’ai moins de 18 ans</button><a href="confidentialite.html" style="color:#c084fc">Confidentialité</a>';
  const [yes, no] = d.querySelectorAll("button");
  yes.onclick = () => { save("1"); d.remove(); };
  no.onclick = () => { save("0"); block(); };
  if (v === "0") block();
  document.body.appendChild(d);
})();
