/* assets/idiomas.js — site em português, inglês e espanhol.
   Mostra as bandeiras no topo e, em inglês ou espanhol, troca os textos na tela.
   Os textos ficam em assets/idiomas/{en,es}.json, gerados por ferramentas/idiomas/gerar.mjs.
   Frase sem tradução continua em português: um imóvel novo nunca quebra a página. */
(function (raiz) {
  var IDIOMAS = [["pt", "Português", ["br"]], ["en", "English", ["us"]], ["es", "Español", ["py", "es"]]];
  var D = {}, B = {}, lang = "pt";

  function chave(s) {
    return String(s).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\s+/g, " ").trim().replace(/^• ?/, "").replace(/\.$/, "");
  }
  /* 1.234,5 -> 1,234.5 só no inglês */
  function n(s) { return lang === "en" ? s.replace(/[.,]/g, function (c) { return c === "." ? "," : "."; }) : s; }
  function l(en, es) { return lang === "en" ? en : es; }
  function pl(q, en1, en2, es1, es2) { return q + " " + (+q === 1 ? l(en1, es1) : l(en2, es2)); }
  function suite(q, s) { return pl(q, "bedroom", "bedrooms", "dormitorio", "dormitorios") + ", " + s + " " + l("en suite", "en suite"); }

  var TIPOS = {
    "fazenda": ["ranch", "Estancia"], "sitio": ["small farm", "Finca"], "haras": ["horse farm", "Haras"], "chacara": ["country property", "Quinta"],
    "mini chacara": ["mini country property", "Miniquinta"], "casa": ["house", "Casa"], "casa nova": ["new house", "Casa nueva"], "casa em condominio": ["house in a gated community", "Casa en condominio"],
    "casa em condominio fechado": ["house in a gated community", "Casa en condominio cerrado"],
    "casa fora de condominio": ["house outside a gated community", "Casa fuera de condominio"], "casa nova em condominio": ["new house in a gated community", "Casa nueva en condominio"],
    "casa de alto padrao": ["high-end house", "Casa de alto nivel"], "casa de alto padrao em condominio": ["high-end house in a gated community", "Casa de alto nivel en condominio"],
    "casa de alto padrao com vista panoramica": ["high-end house with panoramic view", "Casa de alto nivel con vista panorámica"],
    "flat": ["flat", "Flat"], "flat garden": ["garden flat", "Flat garden"], "flat mobiliado": ["furnished flat", "Flat amueblado"], "flat em condominio": ["flat in a gated community", "Flat en condominio"],
    "apartamento": ["apartment", "Apartamento"], "apartamento em condominio": ["apartment in a gated community", "Apartamento en condominio"],
    "lote": ["lot", "Lote"], "lotes": ["lots", "Lotes"], "terreno": ["land", "Terreno"], "lote dentro de condominio": ["lot in a gated community", "Lote en condominio"], "lote em condominio": ["lot in a gated community", "Lote en condominio"],
    "lote fora de condominio": ["lot outside a gated community", "Lote fuera de condominio"], "area comercial": ["commercial land", "Área comercial"], "area": ["land", "Área"],
    "galpao": ["warehouse", "Galpón"], "predio comercial": ["commercial building", "Edificio comercial"], "imovel comercial": ["commercial property", "Inmueble comercial"],
    "imovel": ["property", "Inmueble"], "outro": ["other", "Otro"]
  };
  function maiuscula(s) { return s.charAt(0).toUpperCase() + s.slice(1); }
  function lugar(s) { return s.replace(/^Centro, /i, l("downtown ", "el centro de ")).replace(/^Zona rural, /i, l("the countryside, ", "zona rural, ")).replace(/\s*-\s*PE\b/g, "-PE"); }

  /* Títulos comuns: "Fazenda 230 ha à Venda em Bezerros/PE", "Casa em condomínio em Baviera, Gravatá" */
  function titulo(s) {
    var p = s.split(" "), k = p.length, tp, m;
    while (k > 0 && !(tp = TIPOS[chave(p.slice(0, k).join(" ").replace(/,$/, ""))])) k--;
    if (!tp) return "";
    var com = /,$/.test(p[k - 1]) ? "," : " ";
    m = (com + p.slice(k).join(" ")).match(/^(?: (?:com )?([\d.,]+) ?(ha|hectares|m²|quartos))?(?: (à venda|para alugar))?(?:,? (?:em|no|na|–|-)|,) ?(.+)$/i);
    if (!m) return "";
    var onde = lugar(m[4]), q = m[1] ? n(m[1]) : "", u = (m[2] || "").toLowerCase();
    if (/( em | com | à |\||\+| – )/i.test(m[4]) || !/^([A-ZÀ-Ú]|zona rural|boa viagem)/i.test(m[4])) return "";
    var venda = m[3] ? (/venda/i.test(m[3]) ? l(" for sale", " en venta") : l(" for rent", " en alquiler")) : "";
    if (lang === "en") return maiuscula((u === "quartos" ? q + "-bedroom " : u === "m²" ? q + " m² " : u ? q + "-hectare " : "") + tp[0] + venda + " in " + onde);
    return tp[1] + (u === "quartos" ? " de " + q + " dormitorios" : u ? " de " + q + " " + (u === "m²" ? u : "ha") : "") + venda + " en " + onde;
  }

  var R = [
    [/^(\d+) quartos?$/, function (m) { return pl(m[1], "bedroom", "bedrooms", "dormitorio", "dormitorios"); }],
    [/^(\d+) quartos?,? (?:sendo )?\(?(\d+) suítes?\)?$/, function (m) { return suite(m[1], m[2]); }],
    [/^(\d+) suítes?$/, function (m) { return pl(m[1], "suite", "suites", "suite", "suites"); }],
    [/^(\d+) vagas?(?: de garagem)?$/, function (m) { return pl(m[1], "parking space", "parking spaces", "cochera", "cocheras"); }],
    [/^(\d+) banheiros?$/, function (m) { return pl(m[1], "bathroom", "bathrooms", "baño", "baños"); }],
    [/^(\d+) banheiros? socia(?:l|is)$/, function (m) { return pl(m[1], "shared bathroom", "shared bathrooms", "baño social", "baños sociales"); }],
    [/^(\d+) imóve(?:l|is)$/, function (m) { return pl(m[1], "property", "properties", "inmueble", "inmuebles"); }],
    [/^(\d+) fotos$/, function (m) { return m[1] + l(" photos", " fotos"); }],
    [/^(\d+) de (\d+)$/, function (m) { return m[1] + l(" of ", " de ") + m[2]; }],
    [/^([\d.,]+) (?:ha|hectares?)$/, function (m) { return n(m[1]) + l(+m[1].replace(",", ".") === 1 ? " hectare" : " hectares", " ha"); }],
    [/^([\d.,]+) m²$/, function (m) { return n(m[1]) + " m²"; }],
    [/^([\d.,]+) m² (?:de área útil|úteis)$/, function (m) { return n(m[1]) + l(" m² of usable area", " m² de área útil"); }],
    [/^([\d.,]+) m² de área construída$/, function (m) { return n(m[1]) + l(" m² of built area", " m² de área construida"); }],
    [/^([\d.,]+) m² de área útil em terreno de ([\d.,]+) m²$/, function (m) { return n(m[1]) + l(" m² of usable area on a " + n(m[2]) + " m² lot", " m² de área útil en terreno de " + m[2] + " m²"); }],
    [/^([\d.,]+) m² de terreno$/, function (m) { return n(m[1]) + l(" m² of land", " m² de terreno"); }],
    [/^R\$ ?([\d.,]+)$/, function (m) { return "R$ " + n(m[1]); }],
    [/^R\$ ?([\d.,]+) ?(?:\/| por )mês$/, function (m) { return "R$ " + n(m[1]) + l(" per month", " por mes"); }],
    [/^R\$ ?([\d.,]+) ?(?:\/| por )diária$/, function (m) { return "R$ " + n(m[1]) + l(" per night", " por noche"); }],
    [/^Taxa de condomínio informada: (R\$ ?[\d.,]+) por mês$/, function (m) { return l("Stated condo fee: ", "Expensas informadas: ") + t(m[1]) + l(" per month", " por mes"); }],
    [/^IPTU informado: (R\$ ?[\d.,]+)(.*)$/, function (m) { return l("Stated property tax (IPTU): ", "Impuesto inmobiliario (IPTU) informado: ") + t(m[1]) + m[2].replace(/por ano/, l("per year", "por año")); }],
    [/^(Valor|Preço) (?:de|da|do|para) (venda|aluguel|diária|locação): (.+)$/, function (m) { return (m[2] === "venda" ? l("Sale price", "Valor de venta") : m[2] === "diária" ? l("Nightly rate", "Valor por noche") : l("Rent", "Valor de alquiler")) + ": " + t(m[3]); }],
    [/^Valor promocional: de (R\$ ?[\d.,]+) por (R\$ ?[\d.,]+) \(desconto de (R\$ ?[\d.,]+)\)$/, function (m) { return l("Promotional price: from " + t(m[1]) + " to " + t(m[2]) + " (discount of " + t(m[3]) + ")", "Valor promocional: de " + m[1] + " a " + m[2] + " (descuento de " + m[3] + ")"); }],
    [/^Valor promocional a partir de (R\$ ?[\d.,]+) \(antes, a partir de (R\$ ?[\d.,]+)\)$/, function (m) { return l("Promotional price starting from " + t(m[1]) + " (previously from " + t(m[2]) + ")", "Valor promocional a partir de " + m[1] + " (antes, a partir de " + m[2] + ")"); }],
    [/^Curral calçado · (\d+) animais$/, function (m) { return l("Paved corral for " + m[1] + " animals", "Corral empedrado para " + m[1] + " animales"); }],
    [/^Aluguel: (.+)$/, function (m) { return l("Rent: ", "Alquiler: ") + t(m[1]); }],
    [/^Cód\. ?(AR-\d+)$/, function (m) { return l("Code ", "Cód. ") + m[1]; }],
    [/^Para mais informações, fotos e agendamento de visita, entre em contato e informe o código (AR-\d+)\.?$/, function (m) { return l("For more information, photos and to schedule a visit, get in touch and mention code " + m[1] + ".", "Para más información, fotos y agendar una visita, póngase en contacto e informe el código " + m[1] + "."); }],
    [/^Ideal para: (.+)$/, function (m) { return l("Ideal for: ", "Ideal para: ") + t(m[1]); }],
    [/^Também conta com: (.+)$/, function (m) { return l("Also includes: ", "También cuenta con: ") + m[1].split(", ").map(function (x) { return t(x).toLowerCase(); }).join(", "); }],
    [/^Ver (\d+) imóve(?:l|is)$/, function (m) { return l("See ", "Ver ") + pl(m[1], "property", "properties", "inmueble", "inmuebles"); }],
    [/^Enviar os (\d+)$/, function (m) { return l("Send all " + m[1], "Enviar los " + m[1]); }],
    [/^(.+?),? (?:- )?foto (\d+)$/, function (m) { return t(m[1].replace(/ -$/, "")) + l(", photo ", ", foto ") + m[2]; }],
    [/^(.+), venda ou aluguel$/, function (m) { return t(m[1]) + l(", sale or rent", ", venta o alquiler"); }],
    [/^(.+), aluguel$/, function (m) { return t(m[1]) + l(", for rent", ", alquiler"); }],
    [/^Assistir ao vídeo: (.+)$/, function (m) { return l("Watch the video: ", "Ver el video: ") + t(m[1]); }],
    [/^(Quase )?([\d.,]+) km d[ea] (BR-\d+|PE-\d+)$/, function (m) { return m[1] ? l("Almost " + n(m[2]) + " km along the " + m[3], "Casi " + m[2] + " km sobre la " + m[3]) : l(n(m[2]) + " km from the " + m[3], "A " + m[2] + " km de la " + m[3]); }],
    [/^Às margens da (BR-\d+|PE-\d+)$/, function (m) { return l("Along the ", "Al borde de la ") + m[1]; }],
    [/^Cód\. (AR-\d+)\. Preencha e eu te chamo no WhatsApp\.$/, function (m) { return l("Code " + m[1] + ". Fill in the form and I will message you on WhatsApp.", "Cód. " + m[1] + ". Complete el formulario y le escribo por WhatsApp."); }],
    [/^O imóvel (AR-\d+) não está mais disponível\. .+$/, function (m) { return l("Property " + m[1] + " is no longer available. Message me on WhatsApp and I will show you similar options.", "El inmueble " + m[1] + " ya no está disponible. Escríbame por WhatsApp y le muestro opciones parecidas."); }],
    [/^Olá Angelo, tenho interesse no imóvel (AR-\d+) - (.+)$/, function (m) { return l("Hello Angelo, I am interested in property ", "Hola Angelo, me interesa el inmueble ") + m[1] + " - " + t(m[2]); }],
    [/^Olá Angelo, vi o (imóvel|vídeo do imóvel) (AR-\d+)(?: \((.+)\))? no site e quero mais informações\.$/, function (m) { var v = m[1] !== "imóvel", x = m[2] + (m[3] ? " (" + t(m[3]) + ")" : ""); return l("Hello Angelo, I saw " + (v ? "the video of " : "") + "property " + x + " on your website and would like more information.", "Hola Angelo, vi el " + (v ? "video del " : "") + "inmueble " + x + " en el sitio y quiero más información."); }],
    [/^Olá! Separei (\d+) imóveis para você 👇$/, function (m) { return l("Hello! I selected " + m[1] + " properties for you 👇", "¡Hola! Seleccioné " + m[1] + " inmuebles para usted 👇"); }]
  ];

  function t(s) { var r = lang === "pt" ? null : busca(s); return r === null ? (lang === "pt" ? s : String(s).replace(/\s+/g, " ").trim().replace(/^• ?/, "")) : r; }
  /* Devolve a tradução ou null */
  function busca(s) {
    var k = chave(s), x, i, m;
    if (!k) return null;
    if (Object.prototype.hasOwnProperty.call(D, k)) return D[k];
    if (TIPOS[k]) return maiuscula(TIPOS[k][lang === "en" ? 0 : 1]);
    var c = String(s).replace(/\s+/g, " ").trim().replace(/^• ?/, "");
    for (i = 0; i < R.length; i++) if ((m = c.match(R[i][0]))) return R[i][1](m);
    for (i = 0, x = [" | ", " · "]; i < 2; i++) if (c.indexOf(x[i]) > 0 && c.split(x[i]).some(function (y) { return busca(y) !== null; })) return c.split(x[i]).map(t).join(x[i]);
    if ((m = titulo(c.replace(/\.$/, "")))) return m;
    /* "Título em Cidade", usado no texto das fotos */
    if ((m = c.match(/^(.+) em ([^,]+)$/)) && (x = busca(m[1])) !== null) return x + l(" in ", " en ") + m[2];
    return null;
  }
  function texto(s) {
    var a = s.match(/^\s*/)[0], z = s.match(/\s*$/)[0];
    return a.length === s.length ? s : a + t(s) + z;
  }
  function linhas(s) { return s.split("\n").map(function (x) { return x.trim() ? (/^• /.test(x) ? "• " : "") + t(x) : x; }).join("\n"); }

  /* Mensagens de WhatsApp: mantém emoji, negrito, numeração e links */
  function mensagem(s, comIdioma) {
    if (lang === "pt") return s;
    return s.split("\n").map(function (x) {
      if (/^https?:/.test(x)) return comIdioma ? link(x) : x;
      if (t(x) !== x.trim()) return t(x);
      var m = x.match(/^((?:📍|🔑|💰|🏡|👉|📞)? ?[*_]?(?:\d+\) )?)(.*?)([*_]?)$/u);
      return m[1] + t(m[2]) + m[3];
    }).join("\n");
  }
  function link(u) { return lang === "pt" ? u : u + (u.indexOf("?") > 0 ? "&" : "?") + "lang=" + lang; }

  if (typeof module !== "undefined" && module.exports) {
    module.exports = { usar: function (g, d) { lang = g; D = d.frases; B = d.blocos; }, t: t, busca: busca, chave: chave, linhas: linhas, mensagem: mensagem };
    return;
  }

  /* ---------- navegador ---------- */
  if (raiz.IDI) return;
  var doc = document, html = doc.documentElement, GUARDA = "idioma";
  try {
    var q = new URLSearchParams(location.search).get("lang");
    if (/^(pt|en|es)$/.test(q || "")) { lang = q; localStorage.setItem(GUARDA, q); }
    else if (/^(en|es)$/.test(localStorage.getItem(GUARDA) || "")) lang = localStorage.getItem(GUARDA);
  } catch (e) {}

  var antes = new WeakMap(), depois = new WeakMap();
  function original(el) {
    if (!el) return "";
    var w = doc.createTreeWalker(el, 4), s = "", x;
    if (antes.has(el)) return antes.get(el);
    while ((x = w.nextNode())) s += antes.has(x) && depois.get(x) === x.nodeValue ? antes.get(x) : x.nodeValue;
    return s;
  }
  raiz.IDI = {
    get lang() { return lang; }, t: t, mensagem: mensagem, link: link, original: original,
    nome: function () { return lang === "en" ? "inglês" : lang === "es" ? "espanhol" : ""; }
  };

  var css = doc.createElement("style");
  css.textContent = "html body::before{display:none!important}" +
    ".idi{background:#1a2a1d;font:500 15px/1 Figtree,'Segoe UI',sans-serif;height:44px;position:relative}" +
    ".idi ul{list-style:none;margin:0 auto;padding:0 10px;max-width:1320px;height:44px;display:flex;justify-content:flex-end;gap:6px}" +
    ".idi li{margin:0;padding:0;display:flex}.idi a{display:flex;align-items:center;gap:7px;padding:0 10px;color:#fff;text-decoration:none;white-space:nowrap;border-bottom:3px solid transparent;border-top:3px solid transparent}" +
    ".idi a:hover{background:rgba(255,255,255,.1)}.idi a[aria-current]{border-bottom-color:#fff;font-weight:600}.idi a:focus-visible{outline:2px solid #fff;outline-offset:-4px}" +
    ".idi img{width:26px;height:18px;border-radius:2px;display:block;object-fit:cover}.idi img+img{margin-left:-3px}" +
    "#hdr{top:44px}#hdr.scrolled{top:0}" +
    ".idi-nota{background:#efeae0;border-radius:6px;padding:12px 14px;margin:0 0 16px;font-size:15px}" +
    "html.idi-espera body>*:not(.idi){visibility:hidden}" +
    "@media(max-width:700px){.idi ul{justify-content:space-between;gap:0;padding:0 2px}}" +
    "@media(max-width:374px){.idi{font-size:13px}.idi a{padding:0 6px;gap:5px}.idi img{width:22px;height:15px}}";
  doc.head.appendChild(css);

  function barra() {
    if (doc.querySelector(".idi")) return;
    var nav = doc.createElement("nav");
    nav.className = "idi"; nav.setAttribute("aria-label", l("Language", "Idioma"));
    nav.innerHTML = "<ul>" + IDIOMAS.map(function (i) {
      var p = new URLSearchParams(location.search); p.set("lang", i[0]);
      return '<li><a href="?' + String(p).replace(/&/g, "&amp;").replace(/"/g, "&quot;") + '" hreflang="' + (i[0] === "pt" ? "pt-BR" : i[0]) + '" lang="' + (i[0] === "pt" ? "pt-BR" : i[0]) + '" data-idi="' + i[0] + '"' + (i[0] === lang ? ' aria-current="true"' : "") + ">" +
        i[2].map(function (f) { return '<img src="/assets/idiomas/' + f + '.svg" alt="" width="26" height="18">'; }).join("") + "<span>" + i[1] + "</span></a></li>";
    }).join("") + "</ul>";
    nav.addEventListener("click", function (e) {
      var a = e.target.closest("a"); if (!a) return;
      try { localStorage.setItem(GUARDA, a.dataset.idi); } catch (x) {}
      if (raiz.gtag) gtag("event", "escolher_idioma", { idioma: a.dataset.idi });
    });
    if (/flex|grid/.test(getComputedStyle(doc.body).display)) nav.style.cssText = "position:absolute;top:0;left:0;right:0";
    doc.body.insertBefore(nav, doc.body.firstChild);
  }
  barra();
  if (lang === "pt") return;

  html.lang = lang; html.classList.add("idi-espera");
  var solta = function () { html.classList.remove("idi-espera"); };
  setTimeout(solta, 3000);

  var FORA = /^(SCRIPT|STYLE|TEXTAREA|NOSCRIPT)$/, ATR = ["alt", "aria-label", "title", "placeholder"];
  function no(x) {
    var p = x.parentNode; if (!p || FORA.test(p.nodeName) || (p.closest && p.closest(".idi,.idi-nota"))) return;
    var v = x.nodeValue; if (!/[A-Za-zÀ-ú]|R\$/.test(v) && !/m²/.test(v)) return;
    if (depois.get(x) === v) return;
    var r = p.id === "lb-desc" ? linhas(v) : texto(v);
    if (p.id === "lb-desc" || (p.closest && p.closest(".desc"))) nota(p, v);
    antes.set(x, v); depois.set(x, r);
    if (r !== v) x.nodeValue = r;
  }
  /* Anúncio novo, ainda sem tradução: avisa em vez de deixar a pessoa sem entender */
  function nota(p, v) {
    var caixa = p.id === "lb-desc" ? p : p.closest(".desc"), velha = caixa.previousElementSibling;
    var falta = v.split("\n").some(function (x) { return x.replace(/[^A-Za-zÀ-ú]/g, "").length > 45 && busca(x) === null; });
    var tem = velha && velha.classList.contains("idi-nota");
    if (p.id === "lb-desc" && tem && !falta) velha.remove();
    if (!falta || tem) return;
    var d = doc.createElement("p"); d.className = "idi-nota";
    d.textContent = l("Part of this description is still in Portuguese. Message me on WhatsApp and I will explain the details in English.", "Parte de esta descripción todavía está en portugués. Escríbame por WhatsApp y le explico los detalles en español.");
    caixa.parentNode.insertBefore(d, caixa);
  }
  function atributos(el) {
    ATR.forEach(function (a) {
      var v = el.getAttribute && el.getAttribute(a), k = "idi" + a.replace("-", "");
      if (!v || el[k] === v) return;
      var r = t(v); el[k] = r; if (r !== v) el.setAttribute(a, r);
    });
  }
  function bloco(el) {
    if (!el.children.length || antes.has(el)) return;
    var k = chave(el.textContent);
    if (Object.prototype.hasOwnProperty.call(B, k)) { antes.set(el, el.textContent); el.innerHTML = B[k]; [].forEach.call(el.querySelectorAll("*"), function (f) { antes.set(f, f.textContent); }); marca(el); }
  }
  function marca(el) { var w = doc.createTreeWalker(el, 4), x; while ((x = w.nextNode())) depois.set(x, x.nodeValue); }
  function passa(el) {
    if (el.nodeType === 3) return no(el);
    if (el.nodeType !== 1 || FORA.test(el.nodeName) && el.nodeName !== "TEXTAREA" || el.classList.contains("idi")) return;
    [].forEach.call(el.querySelectorAll("h1,h2,p,li"), bloco); if (/^(H1|H2|P|LI)$/.test(el.nodeName)) bloco(el);
    atributos(el); [].forEach.call(el.querySelectorAll("[alt],[aria-label],[title],[placeholder]"), atributos);
    var w = doc.createTreeWalker(el, 4), a = [], x; while ((x = w.nextNode())) a.push(x);
    a.forEach(no);
  }
  /* Links do WhatsApp: a mensagem pronta sai no idioma escolhido */
  function zap(e) {
    var a = e.target.closest && e.target.closest('a[href*="wa.me/"]'); if (!a || a.idiZap === a.href) return;
    try {
      var u = new URL(a.href), m = u.searchParams.get("text");
      if (m) a.href = u.origin + u.pathname + "?text=" + encodeURIComponent(mensagem(m, u.pathname === "/"));
      else if (u.pathname.length > 1) a.href = u.origin + u.pathname + "?text=" + encodeURIComponent(l("Hello Angelo, I came from your website.", "Hola Angelo, vengo de su sitio web."));
    } catch (x) {}
    a.idiZap = a.href;
  }
  ["pointerdown", "focusin", "click"].forEach(function (ev) { doc.addEventListener(ev, zap, true); });

  function comeca(d) {
    D = d.frases; B = d.blocos;
    var roda = function () { passa(doc.body); doc.title = t(doc.title); solta(); };
    new MutationObserver(function (l) {
      l.forEach(function (m) {
        if (m.type === "characterData") no(m.target);
        else if (m.type === "attributes") atributos(m.target);
        else [].forEach.call(m.addedNodes, passa);
      });
    }).observe(html, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATR });
    if (doc.readyState === "loading") doc.addEventListener("DOMContentLoaded", function () { setTimeout(roda, 0); }); else roda();
  }
  fetch("/assets/idiomas/" + lang + ".json").then(function (r) { if (!r.ok) throw 0; return r.json(); }).then(comeca).catch(function () { solta(); });
})(typeof window !== "undefined" ? window : globalThis);
