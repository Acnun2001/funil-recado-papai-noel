/* Página da oferta (upsell): vídeo com som, passos e botões que levam ao funil da foto (criar/) */
(function () {
  "use strict";
  var PRECO_CENTAVOS = 790;
  var PRECO_DESCONTO_CENTAVOS = 490;  // oferta de desconto para quem clica em "Não, obrigado"
  var PIXEL_ID = "1693106755686196"; // Meta Pixel ("" desativa)

  var $ = function (s) { return document.querySelector(s); };
  var $$ = function (s) { return Array.prototype.slice.call(document.querySelectorAll(s)); };
  var LOCAL = /^(localhost|127\.0\.0\.1|)$/.test(location.hostname) || location.protocol === "file:";
  var PII = ["nome", "name", "cliente", "customer_name", "email", "e-mail", "customer_email", "telefone", "whatsapp", "phone", "tel", "celular", "customer_phone", "cpf", "document", "doc", "documento", "customer_document"];
  var TRACK = ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term", "fbclid", "src", "sck"];
  var atual = new URLSearchParams(location.search);
  var temPII = PII.some(function (k) { return atual.has(k); });
  var busca = location.search;
  try {
    if (temPII) sessionStorage.setItem("flagra-oferta:q", busca);
    else busca = sessionStorage.getItem("flagra-oferta:q") || busca;   // recarregou a página
  } catch (e) {}
  var q = new URLSearchParams(busca);
  // tira os dados pessoais da barra de endereço (e do Pixel), mantendo as UTMs
  if (temPII) {
    var limpa = new URLSearchParams();
    TRACK.forEach(function (k) { if (atual.get(k)) limpa.set(k, atual.get(k)); });
    var s = limpa.toString();
    history.replaceState(null, "", location.pathname + (s ? "?" + s : ""));
  }

  // preços
  var brl = function (c) { return (c / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" }); };
  $$("[data-preco]").forEach(function (el) { el.textContent = brl(PRECO_CENTAVOS); });
  $$("[data-preco-desconto]").forEach(function (el) { el.textContent = brl(PRECO_DESCONTO_CENTAVOS); });
  $$("[data-pct-desconto]").forEach(function (el) { el.textContent = Math.round((1 - PRECO_DESCONTO_CENTAVOS / PRECO_CENTAVOS) * 100) + "%"; });

  // primeiro nome do cliente (vem na URL da compra inicial)
  var nome = (q.get("nome") || q.get("name") || q.get("cliente") || q.get("customer_name") || "").trim().split(/\s+/)[0];
  [["#primeiro-nome", "#t-oferta"], ["#primeiro-nome-desconto", "#t-desconto"]].forEach(function (p) {
    if (nome) $(p[0]).textContent = nome.charAt(0).toUpperCase() + nome.slice(1).toLowerCase() + ", ";
    else $(p[1]).innerHTML = $(p[1]).innerHTML.replace("que tal", "Que tal");
  });

  // os botões levam ao funil com os mesmos parâmetros (dados do cliente + UTMs)
  function linkFunil(extra) {
    var p = new URLSearchParams(busca);
    p.delete("oferta");
    if (extra) p.set("oferta", extra);
    var s = p.toString();
    return "criar/" + (s ? "?" + s : "");
  }
  $$("[data-cta]").forEach(function (a) {
    a.href = linkFunil("");
    a.addEventListener("click", function () {
      if (window.fbq) window.fbq("trackCustom", "UpsellAceito");
    });
  });
  $$("[data-cta-desconto]").forEach(function (a) {
    a.href = linkFunil("desconto");
    a.addEventListener("click", function () {
      if (window.fbq) window.fbq("trackCustom", "DownsellAceito", { value: PRECO_DESCONTO_CENTAVOS / 100, currency: "BRL" });
    });
  });

  // vídeo com som: o navegador só deixa tocar som depois de um toque
  var video = $("#video-som"), btnSom = $("#btn-som");
  var jaOuviu = false;
  function alternarSom() {
    var ligar = video.muted;
    video.muted = !ligar;
    if (ligar && !jaOuviu) { video.currentTime = 0; jaOuviu = true; } // na primeira vez, recomeça para ouvir desde o início
    var p = video.play();
    if (p && p.catch) p.catch(function () {});
    btnSom.textContent = ligar ? "Desativar som" : "Ativar som";
    btnSom.setAttribute("aria-pressed", String(ligar));
  }
  btnSom.addEventListener("click", function (e) { e.stopPropagation(); alternarSom(); });
  video.addEventListener("click", alternarSom);

  // telas: oferta → (não) → popup → desconto → (não) → recusa
  function mostrar(tela) {
    var oferta = tela === "oferta";
    $("#oferta").hidden = $(".of-passos").hidden = $("#oferta-fim").hidden = !oferta;
    $("#desconto").hidden = tela !== "desconto";
    $("#recusa").hidden = tela !== "recusa";
    if (!oferta) { video.pause(); video.muted = true; btnSom.textContent = "Ativar som"; btnSom.setAttribute("aria-pressed", "false"); }
    $("#topo").scrollIntoView({ block: "start" });
  }
  $("#btn-recusar").addEventListener("click", function () {
    if (window.fbq) {
      window.fbq("trackCustom", "UpsellRecusado");
      window.fbq("trackCustom", "DownsellVisto", { value: PRECO_DESCONTO_CENTAVOS / 100, currency: "BRL" });
    }
    abrirPopup(); // popup com o desconto; "Quero" leva à tela do desconto
  });
  $("#btn-recusar-desconto").addEventListener("click", function () {
    if (window.fbq) window.fbq("trackCustom", "DownsellRecusado");
    // recusou o desconto: vai direto para o vídeo da primeira compra (código guardado pelo quiz)
    var r = "";
    try { r = localStorage.getItem("recado_r") || ""; } catch (e) {}
    if (/^[a-f0-9]{24}$/.test(r)) { setTimeout(function () { location.href = "/?r=" + r; }, 300); return; } // dá tempo do Pixel enviar
    mostrar("recusa"); // sem o código (outro aparelho/navegador): mostra a tela de agradecimento
  });
  $("#btn-reconsiderar").addEventListener("click", function () { mostrar("desconto"); });

  // popup da primeira recusa: segura a atenção antes da tela do desconto
  function abrirPopup() {
    var pop = $("#popup-recusa");
    pop.hidden = false;
    document.body.style.overflow = "hidden";
    function fechar() {
      pop.hidden = true;
      document.body.style.overflow = "";
      document.removeEventListener("keydown", fecharEsc);
      mostrar("desconto");
    }
    function fecharEsc(e) { if (e.key === "Escape") fechar(); }
    document.addEventListener("keydown", fecharEsc);
    ["#popup-fechar", "#popup-fechar-x", "#popup-fechar-btn"].forEach(function (id) {
      $(id).addEventListener("click", fechar);
    });
    $("#popup-quero").addEventListener("click", function () {
      if (window.fbq) window.fbq("trackCustom", "DownsellAceito", { value: PRECO_DESCONTO_CENTAVOS / 100, currency: "BRL" });
      pop.hidden = true;
      document.body.style.overflow = "";
      document.removeEventListener("keydown", fecharEsc);
      location.href = linkFunil("desconto");
    });
    $("#popup-fechar").addEventListener("click", fechar);
  }

  // Meta Pixel (sem dados pessoais na URL enviada)
  if (PIXEL_ID && !LOCAL) {
    /* eslint-disable */
    !function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');
    /* eslint-enable */
    var adv = {}, em = q.get("email"), ph = (q.get("telefone") || q.get("whatsapp") || q.get("phone") || "").replace(/\D/g, "");
    if (em) adv.em = em.toLowerCase();
    if (ph) adv.ph = ph;
    window.fbq("init", PIXEL_ID, adv);
    window.fbq("set", "autoConfig", false, PIXEL_ID);
    window.fbq("track", "PageView");
    window.fbq("track", "ViewContent", { content_name: "Upsell Noel entrando", currency: "BRL", value: PRECO_CENTAVOS / 100 });
  }
})();
