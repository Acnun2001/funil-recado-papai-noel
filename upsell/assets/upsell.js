/* Upsell Flagra do Noel: foto → revisar → Pix (Disrupty) → confirmado */
(function () {
  "use strict";

  // ===== CONFIGURAÇÃO =====
  var CONFIG = {
    precoCentavos: 1490,               // só exibição; o valor cobrado é definido na função do servidor
    precoDescontoCentavos: 790,        // oferta de desconto (link com ?oferta=desconto)
    prazoEntrega: "assim que ficar pronto",
    whatsapp: "",                      // número de VOCÊS que recebe a foto pelo WhatsApp, só dígitos com DDI (ex.: "5511999999999"). Vazio = cliente escolhe o contato na hora
    pixelId: "1693106755686196",       // Meta Pixel (deixe "" para desativar)
    intervaloStatusMs: 4000
  };

  var OFERTA = new URLSearchParams(location.search).get("oferta") === "desconto" ? "desconto" : "normal";
  if (OFERTA === "desconto") CONFIG.precoCentavos = CONFIG.precoDescontoCentavos;

  var STEPS = ["Foto", "Revisar", "Pagar", "Vídeo"];
  var KEY = "flagra-upsell:";
  var EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  var host = location.hostname;
  var LOCAL = host === "localhost" || host === "127.0.0.1" || host === "" || location.protocol === "file:";
  var TESTE = LOCAL && new URLSearchParams(location.search).has("teste"); // simula o Pix só em ambiente local

  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var brl = function (c) { return (c / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" }); };
  var dig = function (v) { return String(v || "").replace(/\D/g, ""); };

  function store(k, v) { try { v === null ? sessionStorage.removeItem(KEY + k) : sessionStorage.setItem(KEY + k, JSON.stringify(v)); } catch (e) {} }
  function load(k) { try { return JSON.parse(sessionStorage.getItem(KEY + k)); } catch (e) { return null; } }

  // ===== DADOS DO CLIENTE (vêm na URL da compra inicial) =====
  var PARAMS = {
    name: ["name", "nome", "customer_name", "cliente"],
    email: ["email", "e-mail", "customer_email"],
    phone: ["phone", "telefone", "whatsapp", "tel", "celular", "customer_phone"],
    document: ["document", "cpf", "doc", "documento", "customer_document"]
  };
  var TRACK = ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term", "src", "sck", "fbclid"];

  function lerUrl() {
    var q = new URLSearchParams(location.search);
    var veioNaUrl = Object.keys(PARAMS).some(function (c) { return PARAMS[c].some(function (p) { return q.has(p); }); });
    // nova compra chegando pela URL: não mistura com dados de uma visita anterior
    var cliente = veioNaUrl ? {} : (load("cliente") || {});
    if (veioNaUrl) { store("venda", null); store("concluido", null); }
    var tracking = load("tracking") || {};
    var mudou = false;
    Object.keys(PARAMS).forEach(function (campo) {
      PARAMS[campo].forEach(function (p) {
        if (q.has(p)) { if (q.get(p).trim()) cliente[campo] = q.get(p).trim(); q.delete(p); mudou = true; }
      });
    });
    TRACK.forEach(function (p) { if (q.get(p)) tracking[p] = q.get(p); });
    store("cliente", cliente);
    store("tracking", tracking);
    // tira os dados pessoais da barra de endereço (e do Pixel), mantendo UTMs
    if (mudou) {
      var s = q.toString();
      history.replaceState(null, "", location.pathname + (s ? "?" + s : "") + location.hash);
    }
    return { cliente: cliente, tracking: tracking };
  }

  var ini = lerUrl();
  var state = {
    step: 0,
    dica: "boa",
    foto: null,          // {blob, url, width, height}
    fotoDepois: false,   // cliente marcou que vai mandar a foto pelo WhatsApp
    cliente: ini.cliente,
    tracking: ini.tracking,
    venda: (function (v) { return v && v.oferta === OFERTA ? v : null; })(load("venda")), // Pix aberto da mesma oferta
    timer: null,
    carregando: false
  };

  // ===== META PIXEL =====
  function pixel() {
    if (!CONFIG.pixelId || LOCAL) return;
    /* eslint-disable */
    !function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');
    /* eslint-enable */
    var c = state.cliente, adv = {};
    if (c.email) adv.em = c.email.toLowerCase();
    if (c.phone) adv.ph = normTel(c.phone);
    window.fbq("init", CONFIG.pixelId, adv);
    window.fbq("track", "PageView");
    // ViewContent é disparado na página da oferta (oferta.js)
  }
  function track(ev, data, eventID) {
    if (window.fbq) window.fbq("track", ev, data || {}, eventID ? { eventID: String(eventID) } : undefined);
  }

  // ===== VALIDAÇÕES =====
  function normTel(v) {
    var d = dig(v);
    if (d.length >= 12 && d.indexOf("55") === 0) d = d.slice(2);
    return d;
  }
  function telValido(v) { var d = normTel(v); return d.length === 10 || d.length === 11; }
  function fmtTel(v) {
    var d = normTel(v);
    if (d.length === 11) return "(" + d.slice(0, 2) + ") " + d.slice(2, 7) + "-" + d.slice(7);
    if (d.length === 10) return "(" + d.slice(0, 2) + ") " + d.slice(2, 6) + "-" + d.slice(6);
    return v || "";
  }
  function cpfValido(v) {
    var c = dig(v);
    if (c.length === 14) return true; // CNPJ: deixa a Disrupty validar
    if (c.length !== 11 || /^(\d)\1+$/.test(c)) return false;
    for (var t = 9; t < 11; t++) {
      var s = 0;
      for (var i = 0; i < t; i++) s += +c[i] * (t + 1 - i);
      if (((s * 10) % 11) % 10 !== +c[t]) return false;
    }
    return true;
  }
  var VALIDA = {
    name: function (v) { return String(v || "").trim().length >= 3; },
    email: function (v) { return EMAIL_RE.test(String(v || "").trim()); },
    phone: telValido,
    document: cpfValido
  };
  function dadosOk() {
    return Object.keys(VALIDA).every(function (k) { return VALIDA[k](state.cliente[k]); });
  }

  // ===== NAVEGAÇÃO =====
  function renderStepper() {
    var idx = state.step;
    $("#stepper").hidden = idx === -1;
    $("#stepper").innerHTML = STEPS.map(function (t, i) {
      var cls = i < idx ? "done" : i === idx ? "on" : "";
      return '<li class="' + cls + '"' + (i === idx ? ' aria-current="step"' : "") + ">" + (i < idx ? "✓ " + t : i + 1 + " " + t) + "</li>";
    }).join("");
  }
  function irPara(step, push) {
    state.step = step;
    $$("section[data-step]").forEach(function (s) { s.hidden = String(s.dataset.step) !== String(step); });
    $("#btn-voltar").hidden = state.step === 3 || (step === 2 && !!state.venda);
    $$("[data-erro]").forEach(function (e) { e.hidden = true; });
    renderStepper();
    if (step === 1) renderRevisar();
    if (step === 2) renderPagar();
    var hash = { 1: "#revisar", 2: "#pagar", 3: "#pronto" }[step] || "";
    if (push !== false) history.pushState({ step: step }, "", location.pathname + location.search + hash);
    $("#topo").scrollIntoView({ block: "start" });
  }
  window.addEventListener("popstate", function (e) {
    var s = e.state && e.state.step != null ? e.state.step : 0;
    if (state.venda && s < 2) s = 2;          // Pix já gerado: não volta para editar
    if (s >= 1 && !state.foto && !state.fotoDepois && !state.venda) s = 0;
    irPara(s, false);
  });
  $("#btn-voltar").addEventListener("click", function () { state.step === 0 ? location.assign("../") : history.back(); });

  function erro(msg, escopo) {
    var el = $("[data-erro]", escopo || $('section[data-step="' + state.step + '"]'));
    if (!el) return;
    el.textContent = msg || "";
    el.hidden = !msg;
  }

  // ===== ETAPA 0: OFERTA + FOTO =====
  var DICAS = {
    boa: ["Celular na horizontal", "Ambiente com as luzes acesas", "Mostre bem o lugar do presente (árvore, sofá, mesa…)", "Câmera parada, na altura do peito"],
    evite: ["Pessoas ou animais na foto", "Foto escura ou contra a janela", "Close de um canto só", "Foto tremida ou com filtro"]
  };
  function renderDicas() {
    $$("[data-dica]").forEach(function (b) { b.setAttribute("aria-pressed", String(b.dataset.dica === state.dica)); });
    var ok = state.dica === "boa";
    $("#dicas").innerHTML = DICAS[state.dica].map(function (t) {
      return '<li><span class="mark ' + (ok ? "ok" : "no") + '">' + (ok ? "✓" : "✕") + "</span>" + t + "</li>";
    }).join("");
  }
  $$("[data-dica]").forEach(function (b) { b.addEventListener("click", function () { state.dica = b.dataset.dica; renderDicas(); }); });

  function iab() {
    var ua = navigator.userAgent || "";
    if (/Instagram/i.test(ua)) return "Instagram";
    if (/FBAN|FBAV|FB_IAB/i.test(ua)) return "Facebook";
    return null;
  }

  async function prepararFoto(file) {
    var bmp;
    try { bmp = await createImageBitmap(file, { imageOrientation: "from-image" }); }
    catch (e) { bmp = await new Promise(function (ok, no) { var i = new Image(); i.onload = function () { ok(i); }; i.onerror = no; i.src = URL.createObjectURL(file); }); }
    var w = bmp.width || bmp.naturalWidth, h = bmp.height || bmp.naturalHeight;
    var k = Math.min(1, 1600 / Math.max(w, h));
    var cv = document.createElement("canvas");
    cv.width = Math.round(w * k); cv.height = Math.round(h * k);
    cv.getContext("2d").drawImage(bmp, 0, 0, cv.width, cv.height);
    if (bmp.close) bmp.close();
    var blob = await new Promise(function (ok, no) { cv.toBlob(function (b) { b ? ok(b) : no(new Error("blob")); }, "image/jpeg", 0.86); });
    return { blob: blob, url: URL.createObjectURL(blob), width: cv.width, height: cv.height };
  }
  function miniatura(url) {
    return new Promise(function (ok) {
      var i = new Image();
      i.onload = function () {
        var k = Math.min(1, 360 / Math.max(i.naturalWidth, i.naturalHeight)), cv = document.createElement("canvas");
        cv.width = Math.round(i.naturalWidth * k); cv.height = Math.round(i.naturalHeight * k);
        cv.getContext("2d").drawImage(i, 0, 0, cv.width, cv.height);
        ok(cv.toDataURL("image/jpeg", 0.7));
      };
      i.onerror = function () { ok(""); };
      i.src = url;
    });
  }

  async function receberFoto(file) {
    if (!file) return;
    if (!/^image\//.test(file.type) && !/\.(heic|heif)$/i.test(file.name)) return erro("Escolha uma imagem da galeria ou tire uma foto.");
    carregandoFoto(true); erro("");
    try {
      if (state.foto) URL.revokeObjectURL(state.foto.url);
      state.foto = await prepararFoto(file);
      if (state.step === 0) {
        track("AddToCart", { content_name: "Upsell Noel entrando", currency: "BRL", value: CONFIG.precoCentavos / 100 });
        irPara(1);
      } else renderRevisar();
    } catch (e) {
      erro(iab() ? 'O navegador do ' + iab() + ' não abriu essa foto. Toque em ⋯ (no canto da tela) e escolha "Abrir no navegador".' : "Não conseguimos abrir essa foto. Tente outra ou tire uma nova.");
    } finally { carregandoFoto(false); }
  }
  function carregandoFoto(on) {
    $("#dz-texto").textContent = on ? "Preparando a foto…" : "Arraste a foto aqui ou escolha abaixo";
    $("#dz-icone").innerHTML = on ? '<span class="spinner" aria-label="Preparando a foto"></span>' : $("#dz-icone").dataset.svg;
    $("#btn-camera").disabled = $("#btn-galeria").disabled = on;
  }
  $("#dz-icone").dataset.svg = $("#dz-icone").innerHTML;

  // cliente prefere mandar a foto depois, pelo WhatsApp
  $("#btn-depois").addEventListener("click", function () {
    state.fotoDepois = true;
    track("AddToCart", { content_name: "Upsell Noel entrando (foto depois)", currency: "BRL", value: CONFIG.precoCentavos / 100 });
    irPara(1);
  });
  $("#btn-foto-agora").addEventListener("click", function () {
    state.fotoDepois = false;
    irPara(0);
  });
  function semFoto() {
    state.fotoDepois = true;
    $("#bloco-foto").hidden = true;
    $("#aviso-sem-foto").hidden = false;
  }
  function comFoto() {
    state.fotoDepois = false;
    $("#aviso-sem-foto").hidden = true;
    $("#bloco-foto").hidden = false;
  }

  ["#in-camera", "#in-galeria"].forEach(function (id) {
    $(id).addEventListener("change", function (e) { receberFoto(e.target.files && e.target.files[0]); e.target.value = ""; });
  });
  $("#btn-camera").addEventListener("click", function () { $("#in-camera").click(); });
  $("#btn-galeria").addEventListener("click", function () { $("#in-galeria").click(); });
  $("#btn-trocar").addEventListener("click", function () { $("#in-galeria").click(); });
  var dz = $("#dropzone");
  dz.addEventListener("click", function () { $("#in-galeria").click(); });
  dz.addEventListener("keydown", function (e) { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); $("#in-galeria").click(); } });
  dz.addEventListener("dragover", function (e) { e.preventDefault(); dz.classList.add("drag"); });
  dz.addEventListener("dragleave", function () { dz.classList.remove("drag"); });
  dz.addEventListener("drop", function (e) { e.preventDefault(); dz.classList.remove("drag"); receberFoto(e.dataTransfer.files && e.dataTransfer.files[0]); });


  // ===== ETAPA 1: REVISAR =====
  var CAMPOS = { name: "#c-nome", email: "#c-email", phone: "#c-tel", document: "#c-cpf" };
  function renderRevisar() {
    var f = state.foto;
    if (!f) { semFoto(); } else { comFoto(); }
    if (!f) { atualizarNota(); return; }
    $("#preview-img").src = f.url;
    var horiz = f.width >= f.height, res = Math.max(f.width, f.height) >= 1000;
    $("#checks-foto").innerHTML =
      '<li><span class="mark ' + (horiz ? "ok" : "no") + '">' + (horiz ? "✓" : "!") + "</span>" + (horiz ? "Foto na horizontal" : "Foto na vertical: funciona, mas na horizontal fica melhor") + "</li>" +
      '<li><span class="mark ' + (res ? "ok" : "no") + '">' + (res ? "✓" : "!") + "</span>" + (res ? "Boa resolução (" + f.width + " × " + f.height + ")" : "Foto pequena: o vídeo pode ficar menos nítido") + "</li>";

    // campos sempre visíveis, já preenchidos com os dados que vieram na URL
    var c = state.cliente;
    Object.keys(CAMPOS).forEach(function (k) {
      var inp = $(CAMPOS[k]);
      if (document.activeElement === inp) return;
      var v = c[k] || "";
      inp.value = k === "phone" ? fmtTel(v) : k === "document" ? fmtCpf(v) : v;
    });
    atualizarNota();
  }
  function fmtCpf(v) {
    var d = dig(v);
    if (d.length !== 11) return v || "";
    return d.slice(0, 3) + "." + d.slice(3, 6) + "." + d.slice(6, 9) + "-" + d.slice(9);
  }
  function lerCampos() {
    Object.keys(CAMPOS).forEach(function (k) { state.cliente[k] = $(CAMPOS[k]).value.trim(); });
    store("cliente", state.cliente);
  }
  function atualizarNota() {
    var local = $("#local").value.trim().length >= 3;
    var ok = local && dadosOkForm() && $("#consent").checked;
    $("#nota-revisar").textContent = !local ? "Conte onde o Noel deve deixar o presente."
      : !dadosOkForm() ? "Preencha os seus dados para continuar."
      : !$("#consent").checked ? "Marque a autorização para continuar."
      : semFotoTexto();
    $("#btn-continuar").disabled = !ok;
  }
  function dadosOkForm() {
    return Object.keys(CAMPOS).every(function (k) { return VALIDA[k]($(CAMPOS[k]).value); });
  }
  ["#local", "#crianca"].forEach(function (id) { $(id).addEventListener("input", atualizarNota); });
  // guarda o que a pessoa digita na hora (trocar a foto redesenha a tela e não pode apagar nada)
  Object.keys(CAMPOS).forEach(function (k) {
    $(CAMPOS[k]).addEventListener("input", function () { lerCampos(); atualizarNota(); });
  });
  $("#consent").addEventListener("change", atualizarNota);
  $("#c-cpf").addEventListener("input", function (e) {
    var d = dig(e.target.value).slice(0, 11);
    e.target.value = d.replace(/(\d{3})(\d)/, "$1.$2").replace(/(\d{3})(\d)/, "$1.$2").replace(/(\d{3})(\d{1,2})$/, "$1-$2");
  });
  Object.keys(CAMPOS).forEach(function (k) {
    $(CAMPOS[k]).addEventListener("blur", function (e) {
      var wrap = $('[data-campo="' + k + '"]'), bad = e.target.value.trim() !== "" && !VALIDA[k](e.target.value);
      $(".err", wrap).hidden = !bad;
      e.target.setAttribute("aria-invalid", String(bad));
    });
  });
  $("#local").addEventListener("blur", function () { $("#err-local").hidden = $("#local").value.trim().length >= 3; });
  function semFotoTexto() {
    return state.fotoDepois ? "Você combinou de mandar a foto pelo WhatsApp depois de pagar."
      : "Próximo passo: pagamento único de " + brl(CONFIG.precoCentavos) + " no Pix.";
  }
  function enviarFotoWhatsapp(vendaId) {
    var msg = "Oi! Acabei de pagar o Flagra do Noel" + (vendaId && vendaId !== "#" ? " (pedido " + vendaId + ")" : "") + " e vou mandar a foto do lugar do presente aqui. O lugar é: " + ((state.pedido || {}).local || "(vou dizer na sequência)");
    return CONFIG.whatsapp
      ? "https://wa.me/" + dig(CONFIG.whatsapp) + "?text=" + encodeURIComponent(msg)
      : "https://wa.me/?text=" + encodeURIComponent(msg);
  }
  function ajustarOk() {
    var depois = state.fotoDepois || !state.foto;
    $("#btn-zap-foto").hidden = !depois;
    $("#nota-zap-foto").hidden = !depois;
    if (depois) $("#btn-zap-foto").href = enviarFotoWhatsapp("#");
    $("#li-foto-ok").innerHTML = depois ? "Combinado: foto do lugar chega pelo WhatsApp" : "Foto e instruções recebidas";
  }
  $("#btn-continuar").addEventListener("click", function () {
    lerCampos();
    if (!dadosOk()) { atualizarNota(); return; }
    state.pedido = {
      local: $("#local").value.trim(),
      crianca: $("#crianca").value.trim()
    };
    irPara(2);
  });

  // ===== ETAPA 2: PAGAR =====
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function renderPagar() {
    var v = state.venda, p = state.pedido || (v && v.pedido) || {};
    var thumb = state.foto ? state.foto.url : (v && v.thumb) || "";
    $("#resumo-thumb").src = thumb || "data:image/svg+xml," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 80"><rect width="80" height="80" rx="10" fill="#efe6dc"/><text x="40" y="46" text-anchor="middle" font-size="30">📷</text></svg>');
    $("#resumo-lista").innerHTML =
      '<li><span class="mark ok">✓</span>O Noel entra e deixa o presente: ' + esc(p.local || "no lugar indicado") + "</li>" +
      '<li><span class="mark ok">✓</span>' + (p.crianca ? "Sussurra “Feliz Natal, " + esc(p.crianca) + "”" : "Faz “shhh” para ninguém contar") + "</li>" +
      '<li><span class="mark ok">✓</span>Entrega no WhatsApp ' + esc(fmtTel(state.cliente.phone)) + "</li>";
    var total = v && v.totalCents ? v.totalCents : CONFIG.precoCentavos;
    $("#resumo-total").textContent = brl(total);
    $("#resumo-taxa").hidden = !(total > CONFIG.precoCentavos);
    $("#resumo-taxa").textContent = "Inclui " + brl(total - CONFIG.precoCentavos) + " de taxa de processamento do Pix";
    $("#pix-gerar").hidden = !!v;
    $("#pix-box").hidden = !v;
    if (v) mostrarPix();
  }

  async function api(path, opts) {
    var r = await fetch(path, opts);
    var d = await r.json().catch(function () { return {}; });
    if (!r.ok) throw new Error(d.error || "Algo deu errado. Tente de novo.");
    return d;
  }

  async function gerarPix() {
    if (state.carregando) return;
    state.carregando = true;
    var btn = $("#btn-pix");
    btn.disabled = true;
    btn.innerHTML = '<span class="spinner" style="width:20px;height:20px;border-width:3px"></span> Gerando o Pix…';
    erro("");
    try {
      var c = state.cliente, p = state.pedido || {};
      var d;
      if (TESTE) {
        await new Promise(function (r) { setTimeout(r, 800); });
        d = { id: 999001, token: "teste", totalCents: CONFIG.precoCentavos + 99, pix: { key: "00020126580014BR.GOV.BCB.PIX0136teste-teste-teste-teste5204000053039865405" + (CONFIG.precoCentavos / 100).toFixed(2) + "5802BR6304ABCD", qr: "", expiresAt: new Date(Date.now() + 30 * 60000).toISOString() } };
      } else {
        d = await api("/api/pix", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ name: c.name, email: c.email, phone: normTel(c.phone), document: dig(c.document), tracking: state.tracking, oferta: OFERTA })
        });
      }
      state.venda = { id: d.id, token: d.token, totalCents: d.totalCents, pix: d.pix, pedido: p, oferta: OFERTA, criadoEm: Date.now() };
      state.venda.fotoDepois = state.fotoDepois || !state.foto;
      if (state.venda.fotoDepois) $("#btn-zap-foto").href = enviarFotoWhatsapp(d.id);
      state.venda.thumb = state.foto ? await miniatura(state.foto.url) : "";
      store("venda", state.venda);
      track("InitiateCheckout", { content_name: "Upsell Noel entrando", currency: "BRL", value: CONFIG.precoCentavos / 100, num_items: 1 }, d.id);
      enviarPedido(); // manda foto + instruções para você (Netlify Forms)
      $("#btn-voltar").hidden = true;
      renderPagar();
    } catch (e) {
      erro(e.message);
    } finally {
      state.carregando = false;
      btn.disabled = false;
      btn.innerHTML = "Gerar Pix de " + brl(CONFIG.precoCentavos);
    }
  }
  $("#btn-pix").addEventListener("click", gerarPix);

  function qrSrc(pix) {
    if (pix.qr) return /^data:/.test(pix.qr) ? pix.qr : "data:image/png;base64," + pix.qr;
    return "https://api.qrserver.com/v1/create-qr-code/?size=440x440&margin=0&data=" + encodeURIComponent(pix.key);
  }
  var validadeTimer = null;
  function mostrarPix() {
    var v = state.venda;
    $("#pix-qr").src = qrSrc(v.pix);
    $("#pix-codigo").value = v.pix.key;
    $("#pix-erro").hidden = true;
    $("#btn-novo-pix").hidden = true;
    clearInterval(validadeTimer);
    var tick = function () {
      if (!v.pix.expiresAt) { $("#pix-validade").textContent = ""; return; }
      var ms = new Date(v.pix.expiresAt).getTime() - Date.now();
      if (ms <= 0) {
        clearInterval(validadeTimer);
        $("#pix-validade").textContent = "Este Pix expirou.";
        $("#btn-novo-pix").hidden = false;
        return;
      }
      var m = Math.floor(ms / 60000), s = Math.floor((ms % 60000) / 1000);
      $("#pix-validade").textContent = "O código vale por mais " + m + ":" + String(s).padStart(2, "0");
    };
    tick();
    validadeTimer = setInterval(tick, 1000);
    iniciarStatus();
  }

  $("#btn-copiar").addEventListener("click", async function () {
    var txt = $("#pix-codigo").value, b = this;
    try { await navigator.clipboard.writeText(txt); }
    catch (e) { $("#pix-codigo").select(); document.execCommand("copy"); }
    b.textContent = "Código copiado ✓";
    setTimeout(function () { b.textContent = "Copiar código Pix"; }, 2500);
  });
  $("#btn-novo-pix").addEventListener("click", function () {
    pararStatus();
    state.venda = null; store("venda", null);
    if (!state.pedido) { irPara(state.foto ? 1 : 0); return; }
    renderPagar();
  });

  // ===== STATUS DO PAGAMENTO =====
  function pararStatus() { clearTimeout(state.timer); state.timer = null; }
  function iniciarStatus() { pararStatus(); checarStatus(); }
  async function checarStatus() {
    var v = state.venda;
    if (!v || state.step !== 2) return;
    try {
      var st;
      if (TESTE) st = Date.now() - v.criadoEm > 6000 ? "PAGO" : "PENDENTE";
      else st = (await api("/api/pix-status?id=" + encodeURIComponent(v.id) + "&t=" + encodeURIComponent(v.token))).status;
      if (st === "PAGO") return pago();
      if (["RECUSADO", "CANCELADO", "FALHA", "ESTORNADO"].indexOf(st) >= 0) {
        $("#pix-erro").textContent = "O pagamento não foi concluído. Gere um novo Pix para tentar de novo.";
        $("#pix-erro").hidden = false;
        $("#btn-novo-pix").hidden = false;
        return;
      }
    } catch (e) { /* rede instável: tenta de novo */ }
    state.timer = setTimeout(checarStatus, CONFIG.intervaloStatusMs);
  }
  document.addEventListener("visibilitychange", function () {
    if (document.visibilityState === "visible" && state.venda && state.step === 2) iniciarStatus();
  });

  function pago() {
    pararStatus();
    clearInterval(validadeTimer);
    var v = state.venda;
    // Purchase não é enviado aqui: a Disrupty já manda a compra para o Pixel (evita duplicar)
    enviarForm("upsell-pagos", {
      status: "PAGO",
      oferta: OFERTA === "desconto" ? "Desconto (R$ 7,90)" : "Normal",
      venda_id: v.id,
      valor: brl(v.totalCents || CONFIG.precoCentavos),
      nome_cliente: state.cliente.name,
      whatsapp: fmtTel(state.cliente.phone),
      local_presente: (v.pedido || {}).local || "",
      nome_crianca: (v.pedido || {}).crianca || "",
      foto_enviar: v.fotoDepois ? "sim (pelo WhatsApp)" : ""
    });
    ajustarOk();
    $("#ok-tel").textContent = fmtTel(state.cliente.phone);
    store("venda", null);
    store("concluido", { id: v.id, phone: state.cliente.phone });
    state.venda = null;
    irPara(3);
  }

  // ===== PEDIDO PARA VOCÊ (Netlify Forms) =====
  function enviarForm(nome, campos, arquivo) {
    if (TESTE || LOCAL) { console.info("[teste] formulário " + nome, campos); return Promise.resolve(); }
    var fd = new FormData();
    fd.append("form-name", nome);
    Object.keys(campos).forEach(function (k) { fd.append(k, campos[k] == null ? "" : String(campos[k])); });
    if (arquivo) fd.append("foto", arquivo, "foto-" + (campos.venda_id || "pedido") + ".jpg");
    var tentar = function (n) {
      return fetch(location.pathname, { method: "POST", body: fd }).then(function (r) { if (!r.ok) throw new Error(r.status); })
        .catch(function () { if (n > 0) return new Promise(function (ok) { setTimeout(ok, 1500); }).then(function () { return tentar(n - 1); }); });
    };
    return tentar(2);
  }
  function enviarPedido() {
    var v = state.venda, c = state.cliente, p = v.pedido || {};
    return enviarForm("upsell-pedidos", {
      status: "Pix gerado (aguardando pagamento)",
      oferta: OFERTA === "desconto" ? "Desconto (R$ 7,90)" : "Normal",
      venda_id: v.id,
      valor: brl(v.totalCents || CONFIG.precoCentavos),
      nome_cliente: c.name,
      email: c.email,
      whatsapp: fmtTel(c.phone),
      cpf: c.document,
      local_presente: p.local || "",
      nome_crianca: p.crianca || "",
      foto_enviar: state.fotoDepois ? "sim (pelo WhatsApp)" : "",
      utm: JSON.stringify(state.tracking || {})
    }, state.foto && state.foto.blob);
  }

  // ===== INÍCIO =====
  function iniciar() {
    $$("[data-preco]").forEach(function (el) { el.textContent = brl(CONFIG.precoCentavos); });
    $$("[data-prazo]").forEach(function (el) { el.textContent = CONFIG.prazoEntrega; });
    var nav = iab();
    if (nav) { $("#iab-nome").textContent = nav; $("#aviso-iab").hidden = false; }
    renderDicas();
    pixel();

    var feito = load("concluido");
    if (state.venda) {                // voltou do app do banco com o Pix em aberto
      if (state.venda.fotoDepois) semFoto();
      history.replaceState({ step: 2 }, "", location.pathname + location.search + "#pagar");
      irPara(2, false);
    } else if (feito && location.hash === "#pronto") {
      $("#ok-tel").textContent = fmtTel(feito.phone);
      irPara(3, false);
    } else {
      history.replaceState({ step: 0 }, "", location.pathname + location.search);
      irPara(0, false);
    }
    if (TESTE) console.info("[Flagra] modo teste: Pix simulado, aprovado em ~6s.");
  }
  iniciar();
})();
