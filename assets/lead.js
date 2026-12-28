/* assets/lead.js — formulário de contato compartilhado (home + fichas de imóvel)
   Detecta sozinho o código do imóvel pela URL (/imovel/AR-XXXX/) quando existe.
   Envia para /api/lead. Não depende de nenhum outro script da página. */
/* Bandeiras e tradução (português, inglês, espanhol). A home já inclui o script direto. */
(function () {
  if (window.IDI || document.querySelector('script[src*="idiomas.js"]')) return;
  var s = document.createElement("script");
  s.src = "/assets/idiomas.js";
  document.head.appendChild(s);
})();

(function () {
  /* O CRM recebe sempre o título em português, mesmo com a página traduzida */
  function pt(el) { return (window.IDI ? IDI.original(el) : el.textContent).trim(); }
  function detectImovel() {
    var m = location.pathname.match(/\/imovel\/([A-Za-z0-9-]+)\/?/);
    if (!m) return { codigo: null, titulo: null };
    var codigo = m[1];
    var h1 = document.querySelector("h1");
    var titulo = h1 ? pt(h1) : document.title;
    return { codigo: codigo, titulo: titulo };
  }

  function getParam(name) {
    try {
      return new URLSearchParams(location.search).get(name) || "";
    } catch (e) {
      return "";
    }
  }

  function formHTML(imovel) {
    var introTitulo = imovel.codigo
      ? "Quero saber mais sobre este imóvel"
      : "Fale com Angelo Rabêlo";
    var introSub = imovel.codigo
      ? "Cód. " + imovel.codigo + ". Preencha e eu te chamo no WhatsApp."
      : "Deixe seus dados que eu retorno.";
    return (
      '<h2 class="lead-h">' + introTitulo + "</h2>" +
      '<p class="lead-sub">' + introSub + "</p>" +
      '<form class="lead-grid" novalidate>' +
      '<div class="lead-field full"><label for="lead-nome">Nome</label>' +
      '<input id="lead-nome" name="nome" type="text" autocomplete="name" required maxlength="200"></div>' +
      '<div class="lead-field"><label for="lead-telefone">WhatsApp / telefone</label>' +
      '<input id="lead-telefone" name="telefone" type="tel" autocomplete="tel" required placeholder="(81) 90000-0000" maxlength="40"></div>' +
      '<div class="lead-field"><label for="lead-email">E-mail (opcional)</label>' +
      '<input id="lead-email" name="email" type="email" autocomplete="email" maxlength="200"></div>' +
      '<div class="lead-field full"><label for="lead-mensagem">Mensagem</label>' +
      '<textarea id="lead-mensagem" name="mensagem" maxlength="2000" placeholder="' +
      (imovel.codigo ? "Quero agendar uma visita, saber mais sobre condições de pagamento..." : "Como posso te ajudar?") +
      '"></textarea></div>' +
      '<label class="lead-opt"><input type="checkbox" name="optInMarketing"> Quero receber novas oportunidades de imóveis pelo WhatsApp ou e-mail.</label>' +
      '<input class="lead-hp" type="text" name="website" tabindex="-1" autocomplete="off" aria-hidden="true">' +
      '<p class="lead-sub" style="grid-column:1/-1;margin:0;font-size:13px">Usamos seus dados só para responder ao contato. <a href="/politica-de-privacidade.html" style="color:inherit;text-decoration:underline">Política de Privacidade</a>.</p>' +
      '<button class="lead-submit" type="submit">Enviar</button>' +
      '<p class="lead-msg" role="status"></p>' +
      "</form>"
    );
  }

  function mount() {
    var host = document.getElementById("lead-form-mount");
    if (!host) {
      var cta = document.querySelector(".cta");
      if (!cta) return;
      host = document.createElement("div");
      host.id = "lead-form-mount";
      cta.parentNode.insertBefore(host, cta.nextSibling);
    }
    host.className = (host.className ? host.className + " " : "") + "lead-box";

    var imovel = detectImovel();
    host.innerHTML = formHTML(imovel);

    var form = host.querySelector("form");
    var msg = host.querySelector(".lead-msg");
    var btn = host.querySelector(".lead-submit");

    form.addEventListener("submit", function (ev) {
      ev.preventDefault();
      if (imovel.codigo) imovel = detectImovel();
      var idioma = window.IDI ? IDI.nome() : "";
      msg.className = "lead-msg";
      var fd = new FormData(form);
      var payload = {
        nome: fd.get("nome"),
        telefone: fd.get("telefone"),
        email: fd.get("email"),
        mensagem: (idioma ? "[Quer atendimento em " + idioma + "] " : "") + fd.get("mensagem"),
        optInMarketing: fd.get("optInMarketing") === "on",
        website: fd.get("website"),
        imovelCodigo: imovel.codigo,
        imovelTitulo: imovel.titulo,
        paginaOrigem: location.href,
        utmSource: getParam("utm_source"),
        utmCampaign: getParam("utm_campaign"),
      };
      btn.disabled = true;
      btn.textContent = "Enviando…";
      fetch("/api/lead", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      })
        .then(function (r) {
          return r.json().then(function (data) {
            return { ok: r.ok, data: data };
          });
        })
        .then(function (res) {
          if (res.ok && res.data.ok) {
            form.reset();
            msg.textContent = "Recebido! Vou te responder em breve — se preferir, fale agora mesmo pelo WhatsApp.";
            msg.className = "lead-msg show ok";
            if (typeof gtag === "function") {
              gtag("event", "lead_formulario", { codigo: imovel.codigo || "(geral)" });
            }
          } else {
            msg.textContent = (res.data && res.data.erro) || "Não foi possível enviar agora. Tente pelo WhatsApp.";
            msg.className = "lead-msg show err";
          }
        })
        .catch(function () {
          msg.textContent = "Sem conexão no momento. Tente novamente ou use o WhatsApp.";
          msg.className = "lead-msg show err";
        })
        .finally(function () {
          btn.disabled = false;
          btn.textContent = "Enviar";
        });
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", mount);
  } else {
    mount();
  }
})();

/* Botões "Enviar imóvel pelo WhatsApp" — nas fichas carrega assets/compartilhar.js
   (a home já inclui o script diretamente). */
(function () {
  if (window.RS || document.querySelector('script[src*="compartilhar.js"]')) return;
  var s = document.createElement("script");
  s.src = "/assets/compartilhar.js";
  s.defer = true;
  document.head.appendChild(s);
})();

/* Marca d'água na foto ampliada: acompanha o canto superior direito da foto, seja qual for o formato dela. */
window.marcaNaFoto = function (caixa, foto) {
  var m = document.createElement("img");
  m.className = "mk"; m.alt = ""; m.src = "/assets/site/marca-dagua.webp"; m.hidden = true;
  caixa.appendChild(m);
  function poe() {
    var f = foto.getBoundingClientRect(), c = caixa.getBoundingClientRect();
    if (!foto.naturalWidth || !f.width) { m.hidden = true; return; }
    var l = Math.min(f.width * .4, 300), dir = c.right - f.right + 12, topo = f.top - c.top + 12;
    var x = caixa.querySelector(".fx-x") || document.querySelector(".lb.open .lbclose");
    if (x) { /* não fica embaixo do botão de fechar */
      var b = x.getBoundingClientRect(), dl = f.right - 12, dt = f.top + 12;
      if (b.left < dl && b.right > dl - l && b.top < dt + l / 4 && b.bottom > dt) dir = c.right - b.left + 10;
    }
    m.style.width = l + "px"; m.style.right = dir + "px"; m.style.top = topo + "px"; m.hidden = false;
  }
  foto.addEventListener("load", poe); addEventListener("resize", poe);
  new MutationObserver(function () { if (!foto.complete) m.hidden = true; else poe(); }).observe(foto, { attributes: true, attributeFilter: ["src"] });
};
(function () { var c = document.querySelector(".lbw"), f = document.getElementById("lb-photo"); if (c && f) marcaNaFoto(c, f); })();

/* Melhorias das fichas /imovel/AR-XXXX/ — topo, galeria ampliável e barra de contato no celular. */
(function () {
  if (!/\/imovel\/AR-/i.test(location.pathname)) return;
  var s = document.createElement("script");
  s.src = "/assets/ficha.js";
  s.defer = true;
  document.head.appendChild(s);
})();

/* Vídeos dos Reels (home e fichas) — carrega assets/reels.js, que lê assets/reels/reels.json. */
(function () {
  if (window.__reelsSite || document.querySelector('script[src*="reels.js"]')) return;
  var s = document.createElement("script");
  s.src = "/assets/reels.js";
  s.defer = true;
  document.head.appendChild(s);
})();
