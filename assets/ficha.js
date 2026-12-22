/* assets/ficha.js — melhorias das fichas /imovel/AR-XXXX/ (carregado pelo lead.js):
   menu no topo, fotos que abrem em tela cheia e barra fixa de preço + WhatsApp no celular. */
(function () {
  var wrap = document.querySelector("body>.wrap"), topo = wrap && wrap.querySelector("header");
  if (!topo || document.querySelector(".fx-lb")) return;

  topo.querySelector(".marca").insertAdjacentHTML("afterend",
    '<nav class="fx-nav"><a href="/#imoveis">Imóveis</a><a href="/#servicos">Avaliação e PTAM</a><a href="/#sobre">Quem sou</a></nav>');

  /* "Consulte detalhes" não informa nada ao comprador */
  [].forEach.call(document.querySelectorAll(".feats li"), function (li) {
    if (/^consulte detalhes$/i.test(li.textContent.trim())) li.remove();
  });

  /* descrição sem emojis soltos no meio do texto */
  var desc = wrap.querySelector(".desc");
  if (desc && !desc.children.length) desc.textContent = desc.textContent.replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}\u{200D}]/gu, "").replace(/[ \t]{2,}/g, " ").trim();

  var preco = wrap.querySelector(".preco"), zap = topo.querySelector(".btn");
  if (preco && zap) {
    var bar = document.createElement("div");
    bar.className = "fx-bar";
    var b = document.createElement("b"), a = document.createElement("a");
    b.textContent = preco.textContent;
    a.textContent = "WhatsApp"; a.href = zap.href; a.target = "_blank"; a.rel = "noopener";
    a.onclick = function () { if (window.gtag) gtag("event", "clique_whatsapp", { origem: "ficha_barra" }); };
    bar.appendChild(b); bar.appendChild(a); document.body.appendChild(bar);
  }

  /* fotos do cadastro de AR-0125 em diante trazem uma faixa de telefones no rodapé */
  var cod = location.pathname.match(/AR-(\d+)/i);
  if (cod && +cod[1] >= 125) document.body.classList.add("fx-faixa");

  var fotos = [].slice.call(wrap.querySelectorAll("img.capa,.galeria img")), k = 0, foco, x0 = null;
  if (!fotos.length) return;
  var lb = document.createElement("div");
  lb.className = "fx-lb"; lb.setAttribute("role", "dialog"); lb.setAttribute("aria-label", "Fotos do imóvel");
  lb.innerHTML = '<img alt=""><button class="fx-p" aria-label="Foto anterior">‹</button><button class="fx-n" aria-label="Próxima foto">›</button><button class="fx-x" aria-label="Fechar">×</button><span></span>';
  document.body.appendChild(lb);
  function vai(n) { k = (n + fotos.length) % fotos.length; lb.querySelector("img").src = fotos[k].src; lb.querySelector("img").alt = fotos[k].alt; lb.querySelector("span").textContent = (k + 1) + " de " + fotos.length; }
  function abre(n) { foco = document.activeElement; vai(n); lb.classList.add("open"); document.body.style.overflow = "hidden"; lb.querySelector(".fx-x").focus(); }
  function fecha() { lb.classList.remove("open"); document.body.style.overflow = ""; if (foco) foco.focus(); }
  function tira(f) { var p = fotos.indexOf(f); if (p > -1 && !f.classList.contains("capa")) { fotos.splice(p, 1); f.parentNode.remove(); } }
  if (window.marcaNaFoto) marcaNaFoto(lb, lb.querySelector("img"));
  fotos.slice().forEach(function (f) {
    var q = document.createElement("span"); q.className = "mk-f"; f.parentNode.insertBefore(q, f); q.appendChild(f);
    f.classList.add("abre"); f.tabIndex = 0; f.setAttribute("role", "button");
    f.addEventListener("click", function () { abre(fotos.indexOf(f)); });
    f.addEventListener("keydown", function (e) { if (e.key === "Enter") abre(fotos.indexOf(f)); });
    f.addEventListener("error", function () { tira(f); });
    if (f.complete && !f.naturalWidth) tira(f);
  });
  lb.querySelector(".fx-p").onclick = function () { vai(k - 1); };
  lb.querySelector(".fx-n").onclick = function () { vai(k + 1); };
  lb.querySelector(".fx-x").onclick = fecha;
  lb.addEventListener("touchstart", function (e) { x0 = e.touches[0].clientX; }, { passive: true });
  lb.addEventListener("touchend", function (e) { if (x0 === null) return; var d = e.changedTouches[0].clientX - x0; if (Math.abs(d) > 45) vai(k + (d < 0 ? 1 : -1)); x0 = null; });
  document.addEventListener("keydown", function (e) {
    if (!lb.classList.contains("open")) return;
    if (e.key === "Escape") fecha(); else if (e.key === "ArrowRight") vai(k + 1); else if (e.key === "ArrowLeft") vai(k - 1);
  });
})();
