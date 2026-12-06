/* Recado do Papai Noel — player (25/11/2026).
 * Monta o recado no navegador: cenas gravadas uma vez (vídeo ou foto) + falas em MP3 encaixadas
 * pelo Web Audio + desenhos por cima num canvas 1280x720 (livro mágico, conquistas, selo, neve).
 * Nada é gerado por pedido. Uso:
 *   RecadoNoel.criar(elementoPai, {crianca, dados, previa:true|false, aoFimPrevia:fn, aoFim:fn})
 *     .then(p => p.tocar())        // tocar() precisa vir de um clique (o navegador libera o som)
 */
(function () {
  'use strict';
  var W = 1280, H = 720;
  // Mídia sai do endereço do próprio script (recado.{domínio}), também dentro da página de venda do MuskPage.
  var BASE = (function () { try { return new URL(document.currentScript.src).origin; } catch (e) { return ''; } })();
  var cacheNomes = null;

  function slug(n) {
    return String(n || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z]+/g, '-').replace(/^-+|-+$/g, '');
  }
  function carregarNomes(dados) {
    if (!cacheNomes) cacheNomes = fetch(BASE + dados.voz + 'nomes.json', { cache: 'no-cache' }).then(function (r) { return r.ok ? r.json() : []; }).catch(function () { return []; });
    return cacheNomes;
  }
  /** Slug com voz gravada: nome inteiro, os 2 primeiros, o 1º. null = sem voz (fala "meu querido"). */
  function nomeComVoz(nome, lista) {
    var p = slug(nome).split('-'), tent = [p.join('-'), p.slice(0, 2).join('-'), p[0]];
    for (var i = 0; i < tent.length; i++) if (tent[i] && lista.indexOf(tent[i]) >= 0) return tent[i];
    return null;
  }
  function falado(nome, s) {   // o pedaço do nome que a voz diz (para o texto da tela casar)
    if (!s) return nome;
    var n = s.split('-').length;
    return String(nome).trim().split(/\s+/).slice(0, n).join(' ');
  }

  /* ───────── roteiro ───────── */
  function montarRoteiro(c, dados, s, previa) {
    var g = c.genero === 'f' ? 'f' : 'm';
    var ola = s ? 'nome/ola-' + s : 'falas/ola_' + g;
    var tchau = s ? 'nome/tchau-' + s : 'falas/tchau_' + g;
    var passos = [
      { cena: '02-vila', ov: 'titulo', falas: ['falas/hohoho'], antes: 1.6, depois: 0.8 },
      { cena: '01-noel-mesa', falas: [ola, 'falas/apresenta', 'falas/gravei'], depois: 0.6, fimPrevia: true },
    ];
    if (previa) return passos;
    var conq = (c.conquistas || []).filter(function (id) { return dados.conquistas.some(function (q) { return q.id === id; }); });
    var fConq = ['falas/duendes'];
    if (conq.length === 0) fConq.push('falas/generico');
    else { fConq.push('conq/' + conq[0] + '-1'); if (conq[1]) fConq.push('conq/' + conq[1] + '-2'); fConq.push('falas/orgulho'); }
    passos.push(
      { cena: '03-livro', falas: ['falas/livro'], depois: 0.3 },
      { cena: '03-livro', ov: 'livro', falas: ['falas/olha'], antes: 0.2, depois: 4.2 },
      { cena: '04-lista', ov: conq.length ? 'conquistas' : null, falas: fConq, depois: 0.8 },
      { cena: '05-duendes', ov: c.presente ? 'presente' : null, falas: c.presente ? ['falas/pedido', 'falas/oficina'] : ['falas/oficina_sem'], depois: 0.8 },
      { cena: '06-selo', ov: 'selo', falas: ['falas/noticia', 'falas/lista'], depois: 2.2 },
      { cena: '07-tchau', ov: 'fim', falas: ['falas/conselho_' + g, tchau], depois: 4 }
    );
    return passos;
  }

  /* ───────── carregamento ───────── */
  function carregarAudio(ctx, url) {
    return fetch(url).then(function (r) { if (!r.ok) throw new Error(url); return r.arrayBuffer(); })
      .then(function (b) { return new Promise(function (ok, erro) { ctx.decodeAudioData(b, ok, erro); }); });
  }
  function carregarCena(dados, id) {
    // vídeo (cenas/{id}.mp4) se existir; senão a foto (cenas/{id}.jpg) com zoom lento
    return new Promise(function (ok) {
      var v = document.createElement('video');
      v.muted = true; v.loop = true; v.playsInline = true; v.setAttribute('playsinline', ''); v.preload = 'auto'; v.crossOrigin = 'anonymous';
      var feito = false;
      function foto() {
        if (feito) return; feito = true;
        var im = new Image(); im.crossOrigin = 'anonymous';
        im.onload = function () { ok({ tipo: 'img', el: im }); };
        im.onerror = function () { ok(null); };
        im.src = BASE + dados.cenas + id + '.jpg';
      }
      v.onloadeddata = function () { if (feito) return; feito = true; ok({ tipo: 'video', el: v }); };
      v.onerror = foto;
      setTimeout(foto, 6000);
      v.src = BASE + dados.cenas + id + '.mp4';
    });
  }
  function carregarFoto(url) {
    return new Promise(function (ok) {
      if (!url) return ok(null);
      var im = new Image();
      im.onload = function () { ok(im); }; im.onerror = function () { ok(null); };
      im.src = url;
    });
  }

  /* ───────── desenho ───────── */
  function cover(g, el, ew, eh, zoom, dx) {
    var s = Math.max(W / ew, H / eh) * zoom, w = ew * s, h = eh * s;
    g.drawImage(el, (W - w) / 2 + (dx || 0), (H - h) / 2, w, h);
  }
  function txt(g, t, x, y, tam, fonte, cor, alinhar, sombra) {
    g.font = tam + 'px ' + fonte; g.textAlign = alinhar || 'center'; g.textBaseline = 'middle';
    if (sombra) { g.shadowColor = 'rgba(0,0,0,.55)'; g.shadowBlur = 14; }
    g.fillStyle = cor; g.fillText(t, x, y); g.shadowBlur = 0;
  }
  function caber(g, t, max, tam, fonte) {   // reduz a fonte até o texto caber
    g.font = tam + 'px ' + fonte;
    while (tam > 18 && g.measureText(t).width > max) { tam -= 2; g.font = tam + 'px ' + fonte; }
    return tam;
  }
  var ease = function (x) { x = Math.max(0, Math.min(1, x)); return 1 - Math.pow(1 - x, 3); };
  var mola = function (x) { x = Math.max(0, Math.min(1, x)); return 1 + 2.4 * Math.pow(x - 1, 3) + 1.4 * Math.pow(x - 1, 2); };

  function Neve(n) {
    this.f = [];
    for (var i = 0; i < n; i++) this.f.push({ x: Math.random() * W, y: Math.random() * H, r: 1 + Math.random() * 3.2, v: 18 + Math.random() * 40, o: Math.random() * 6 });
  }
  Neve.prototype.desenhar = function (g, t, dt) {
    g.fillStyle = 'rgba(255,255,255,.85)';
    this.f.forEach(function (p) {
      p.y += p.v * dt; if (p.y > H + 5) { p.y = -5; p.x = Math.random() * W; }
      g.beginPath(); g.arc(p.x + Math.sin(t * 0.8 + p.o) * 14, p.y, p.r, 0, 6.283); g.fill();
    });
  };

  function brilhos(g, cx, cy, raio, t, n) {
    for (var i = 0; i < n; i++) {
      var a = i * 2.39996 + t * 0.6, d = raio * (0.35 + 0.65 * ((i * 0.618) % 1));
      var x = cx + Math.cos(a) * d, y = cy + Math.sin(a) * d * 0.6, s = 2 + 3 * Math.abs(Math.sin(t * 3 + i));
      g.fillStyle = 'rgba(255,224,130,' + (0.4 + 0.5 * Math.abs(Math.sin(t * 2 + i))) + ')';
      g.beginPath(); g.moveTo(x, y - s * 2); g.lineTo(x + s * 0.5, y - s * 0.5); g.lineTo(x + s * 2, y); g.lineTo(x + s * 0.5, y + s * 0.5);
      g.lineTo(x, y + s * 2); g.lineTo(x - s * 0.5, y + s * 0.5); g.lineTo(x - s * 2, y); g.lineTo(x - s * 0.5, y - s * 0.5); g.fill();
    }
  }

  function papel(g, x, y, w, h) {
    var gr = g.createLinearGradient(x, y, x, y + h);
    gr.addColorStop(0, '#fbf3df'); gr.addColorStop(1, '#efdcb2');
    g.fillStyle = gr; g.shadowColor = 'rgba(0,0,0,.45)'; g.shadowBlur = 30; g.shadowOffsetY = 10;
    g.fillRect(x, y, w, h); g.shadowBlur = 0; g.shadowOffsetY = 0;
    g.strokeStyle = 'rgba(160,110,40,.55)'; g.lineWidth = 3; g.strokeRect(x + 10, y + 10, w - 20, h - 20);
  }

  /** Livro mágico: foto (ou estrela) na esquerda, nome escrito à mão na direita. */
  function livro(g, t, c, nomeTela, foto) {
    var a = ease(t / 0.8), cx = W / 2, cy = H / 2 + 10, w = 900 * (0.85 + 0.15 * a), h = 520 * (0.85 + 0.15 * a);
    g.save(); g.globalAlpha = a;
    g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(0, 0, W, H);
    var x = cx - w / 2, y = cy - h / 2;
    g.fillStyle = '#7a1414'; g.shadowColor = 'rgba(0,0,0,.6)'; g.shadowBlur = 40; g.fillRect(x - 18, y - 16, w + 36, h + 32); g.shadowBlur = 0;
    g.strokeStyle = '#d8b45a'; g.lineWidth = 4; g.strokeRect(x - 10, y - 8, w + 20, h + 16);
    papel(g, x, y, w / 2 - 4, h); papel(g, cx + 4, y, w / 2 - 4, h);
    var lw = w / 2 - 4, pcx = x + lw / 2, pcy = y + h / 2;
    // página esquerda
    if (foto) {
      var fw = lw * 0.62, fh = fw * 1.18, fx = pcx - fw / 2, fy = pcy - fh / 2 - 10;
      g.save(); g.translate(pcx, pcy); g.rotate(-0.04); g.translate(-pcx, -pcy);
      g.fillStyle = '#fff'; g.shadowColor = 'rgba(0,0,0,.35)'; g.shadowBlur = 16; g.fillRect(fx - 12, fy - 12, fw + 24, fh + 50); g.shadowBlur = 0;
      g.save(); g.beginPath(); g.rect(fx, fy, fw, fh); g.clip();
      var s = Math.max(fw / foto.width, fh / foto.height);
      g.drawImage(foto, fx + (fw - foto.width * s) / 2, fy + (fh - foto.height * s) / 2, foto.width * s, foto.height * s);
      g.restore(); g.strokeStyle = '#d8b45a'; g.lineWidth = 3; g.strokeRect(fx, fy, fw, fh);
      txt(g, '★ Polo Norte ★', pcx, fy + fh + 24, 22, '"Dancing Script", cursive', '#8a5a1a');
      g.restore();
    } else {
      g.save(); g.translate(pcx, pcy - 20); g.rotate(t * 0.3);
      g.fillStyle = '#e8b93c'; g.beginPath();
      for (var i = 0; i < 10; i++) { var r = i % 2 ? 48 : 110, an = i * Math.PI / 5 - Math.PI / 2; g.lineTo(Math.cos(an) * r, Math.sin(an) * r); }
      g.closePath(); g.shadowColor = 'rgba(255,200,80,.9)'; g.shadowBlur = 30; g.fill(); g.restore();
      txt(g, 'Lista do Papai Noel', pcx, pcy + 130, 30, '"Dancing Script", cursive', '#8a5a1a');
    }
    // página direita: nome escrito à mão
    var rx = cx + 4 + lw / 2;
    txt(g, 'Este ano, no meu livro:', rx, y + 80, 28, '"Dancing Script", cursive', '#7a4b12');
    var tam = caber(g, nomeTela, lw - 70, 92, '"Dancing Script", cursive');
    var prog = ease((t - 0.7) / 1.6);
    g.save(); g.beginPath(); g.rect(rx - lw / 2, 0, lw * prog, H); g.clip();
    txt(g, nomeTela, rx, pcy - 20, tam, '"Dancing Script", cursive', '#9b1c1c');
    g.restore();
    if (t > 2.2) {
      g.globalAlpha = a * ease((t - 2.2) / 0.6);
      if (c.idade) txt(g, c.idade + (c.idade === 1 ? ' aninho' : ' anos'), rx, pcy + 60, 34, '"Dancing Script", cursive', '#7a4b12');
      txt(g, 'Natal de ' + new Date().getFullYear(), rx, pcy + 120, 28, '"Dancing Script", cursive', '#7a4b12');
    }
    brilhos(g, cx, cy, 520, t, 26);
    g.restore();
  }

  function conquistas(g, t, c, dados) {
    var a = ease(t / 0.7), w = 560, h = 120 + 70 * c.conquistas.length, x = W - w - 60, y = 70 + (1 - a) * 40;
    g.save(); g.globalAlpha = a; papel(g, x, y, w, h);
    txt(g, 'Relatório dos duendes', x + w / 2, y + 52, 36, '"Dancing Script", cursive', '#7a4b12');
    c.conquistas.forEach(function (id, i) {
      var q = dados.conquistas.filter(function (z) { return z.id === id; })[0]; if (!q) return;
      var tt = ease((t - 1.2 - i * 2.4) / 0.5); if (tt <= 0) return;
      g.globalAlpha = a * tt;
      txt(g, '✔', x + 50, y + 120 + i * 70, 40, 'sans-serif', '#1f7a2e');
      var tm = caber(g, q.rotulo, w - 130, 34, '"Dancing Script", cursive');
      txt(g, q.rotulo, x + 90, y + 120 + i * 70, tm, '"Dancing Script", cursive', '#3b2a12', 'left');
    });
    g.restore();
  }

  function presente(g, t, c) {
    var a = ease(t / 0.7), w = 520, h = 190, x = 70, y = H - h - 70 + (1 - a) * 40;
    g.save(); g.globalAlpha = a; g.translate(x + w / 2, y + h / 2); g.rotate(-0.03); g.translate(-(x + w / 2), -(y + h / 2));
    papel(g, x, y, w, h);
    txt(g, 'Pedido de Natal', x + w / 2, y + 50, 30, '"Dancing Script", cursive', '#7a4b12');
    var tm = caber(g, c.presente, w - 70, 46, '"Dancing Script", cursive');
    txt(g, c.presente, x + w / 2, y + 120, tm, '"Dancing Script", cursive', '#9b1c1c');
    g.restore();
  }

  function selo(g, t, c) {
    var s = mola(t / 0.9), cx = W / 2, cy = H / 2, r = 190;
    g.save(); g.fillStyle = 'rgba(0,0,0,' + 0.4 * ease(t / 0.5) + ')'; g.fillRect(0, 0, W, H);
    g.translate(cx, cy); g.scale(s, s); g.rotate(-0.12 + 0.12 * ease(t / 0.9));
    var gr = g.createRadialGradient(-40, -50, 20, 0, 0, r);
    gr.addColorStop(0, '#fff1b8'); gr.addColorStop(0.55, '#e3b23c'); gr.addColorStop(1, '#a8741a');
    g.beginPath();
    for (var i = 0; i < 48; i++) { var rr = i % 2 ? r : r - 14, an = i * Math.PI / 24; g.lineTo(Math.cos(an) * rr, Math.sin(an) * rr); }
    g.closePath(); g.fillStyle = gr; g.shadowColor = 'rgba(255,210,90,.9)'; g.shadowBlur = 50; g.fill(); g.shadowBlur = 0;
    g.strokeStyle = '#8a5a12'; g.lineWidth = 3; g.beginPath(); g.arc(0, 0, r - 34, 0, 6.283); g.stroke();
    var bc = c.genero === 'f' ? 'BEM-COMPORTADA' : 'BEM-COMPORTADO';
    txt(g, bc, 0, -30, caber(g, bc, 270, 34, '"Mountains of Christmas", serif'), '"Mountains of Christmas", serif', '#5a1a0a');
    txt(g, '★ Natal ' + new Date().getFullYear() + ' ★', 0, 24, 30, '"Mountains of Christmas", serif', '#7a1414');
    txt(g, 'Polo Norte', 0, 70, 26, '"Dancing Script", cursive', '#5a3a0a');
    g.restore();
    if (t > 0.6) brilhos(g, cx, cy, 380, t, 30);
  }

  /* ───────── música (caixinha de música, "Noite Feliz", domínio público) ───────── */
  var MELODIA = [[67, 1.5], [69, .5], [67, 1], [64, 3], [67, 1.5], [69, .5], [67, 1], [64, 3], [74, 2], [74, 1], [71, 3], [72, 2], [72, 1], [67, 3],
    [69, 2], [69, 1], [72, 1.5], [71, .5], [69, 1], [67, 1.5], [69, .5], [67, 1], [64, 3], [69, 2], [69, 1], [72, 1.5], [71, .5], [69, 1],
    [67, 1.5], [69, .5], [67, 1], [64, 3], [74, 2], [74, 1], [77, 1.5], [74, .5], [71, 1], [72, 3], [76, 3], [72, 1], [67, 1], [64, 1], [67, 1.5], [65, .5], [62, 1], [60, 6]];
  function musica(ctx, destino, t0, dur) {
    var bpm = 0.42, t = t0, ganho = ctx.createGain(); ganho.gain.value = 0.05; ganho.connect(destino);
    while (t < t0 + dur) {
      for (var i = 0; i < MELODIA.length && t < t0 + dur; i++) {
        var f = 440 * Math.pow(2, (MELODIA[i][0] - 69) / 12), o = ctx.createOscillator(), e = ctx.createGain();
        o.type = 'sine'; o.frequency.value = f * 2; e.gain.setValueAtTime(0, t); e.gain.linearRampToValueAtTime(1, t + 0.01); e.gain.exponentialRampToValueAtTime(0.001, t + 1.6);
        o.connect(e); e.connect(ganho); o.start(t); o.stop(t + 1.7);
        t += MELODIA[i][1] * bpm;
      }
      t += 1.2;
    }
    return ganho;
  }

  /* ───────── player ───────── */
  function criar(pai, op) {
    var dados = op.dados, c = op.crianca;
    var cv = document.createElement('canvas'); cv.width = W; cv.height = H; cv.className = 'rn-canvas';
    pai.appendChild(cv);
    var g = cv.getContext('2d');
    var ctx = new (window.AudioContext || window.webkitAudioContext)();
    var saida = ctx.createGain(); saida.connect(ctx.destination);
    var neve = new Neve(110);
    var estado = { tocando: false, t0: 0, fim: 0, passos: [], cenas: {}, foto: null, nomeTela: c.nome, previa: !!op.previa };

    function quadroParado(msg) {
      g.fillStyle = '#0b1830'; g.fillRect(0, 0, W, H);
      var cen = estado.cenas['01-noel-mesa'] || estado.cenas['02-vila'];
      if (cen) { g.globalAlpha = 0.55; cover(g, cen.el, cen.el.videoWidth || cen.el.width, cen.el.videoHeight || cen.el.height, 1.02); g.globalAlpha = 1; }
      neve.desenhar(g, 0, 0);
      txt(g, 'Um recado do Polo Norte', W / 2, 120, 46, '"Mountains of Christmas", serif', '#ffe9a8', 'center', true);
      var tm = caber(g, 'para ' + estado.nomeTela, W - 200, 84, '"Dancing Script", cursive');
      txt(g, 'para ' + estado.nomeTela, W / 2, 205, tm, '"Dancing Script", cursive', '#ffffff', 'center', true);
      if (msg) txt(g, msg, W / 2, H - 90, 28, 'sans-serif', '#ffffff', 'center', true);
    }

    var pronto = Promise.all([
      carregarNomes(dados),
      document.fonts && document.fonts.load ? Promise.all([document.fonts.load('80px "Dancing Script"'), document.fonts.load('40px "Mountains of Christmas"')]).catch(function () {}) : null,
    ]).then(function (r) {
      var s = nomeComVoz(c.nome, r[0] || []);
      estado.nomeTela = falado(c.nome, s);
      estado.passos = montarRoteiro(c, dados, s, estado.previa);
      var ids = {}, urls = {};
      estado.passos.forEach(function (p) { ids[p.cena] = 1; p.falas.forEach(function (f) { urls[f] = 1; }); });
      quadroParado('Preparando a magia...');
      return Promise.all([
        Promise.all(Object.keys(ids).map(function (id) { return carregarCena(dados, id).then(function (x) { if (x) estado.cenas[id] = x; }); })),
        Promise.all(Object.keys(urls).map(function (f) {
          return carregarAudio(ctx, BASE + dados.voz + f + '.mp3').then(function (b) { urls[f] = b; }).catch(function () { urls[f] = null; });
        })),
        carregarFoto(c.foto).then(function (f) { estado.foto = f; }),
      ]).then(function () { estado.buffers = urls; quadroParado(''); });
    });

    function agendar() {
      var t = 0.4;   // tempo relativo ao início
      estado.passos.forEach(function (p) {
        p.ini = t; t += p.antes || 0.3; p.falaIni = t;
        p.falas.forEach(function (f) {
          var b = estado.buffers[f];
          if (b) { if (!estado.semSom) { var s = ctx.createBufferSource(); s.buffer = b; s.connect(saida); s.start(estado.t0 + t); } t += b.duration + 0.32; }
        });
        t += p.depois || 0.4; p.fim = t;
      });
      estado.fim = t;
      estado.musica = estado.semSom ? null : musica(ctx, saida, estado.t0, t + 1);
    }

    var anterior = null, ultimo = 0;
    function quadro() {
      if (!estado.tocando) return;
      var agora = relogio() - estado.t0, dt = Math.min(0.05, agora - ultimo); ultimo = agora;
      var i = 0; while (i < estado.passos.length - 1 && agora >= estado.passos[i].fim) i++;
      var p = estado.passos[i], tp = agora - p.ini;
      g.fillStyle = '#081426'; g.fillRect(0, 0, W, H);
      var cen = estado.cenas[p.cena];
      var desenharCena = function (cn, z, alfa) {
        if (!cn) return; g.globalAlpha = alfa;
        if (cn.tipo === 'video') cover(g, cn.el, cn.el.videoWidth, cn.el.videoHeight, 1.0);
        else cover(g, cn.el, cn.el.width, cn.el.height, 1.04 + 0.05 * z, -20 * z);
        g.globalAlpha = 1;
      };
      var prev = i > 0 ? estado.cenas[estado.passos[i - 1].cena] : null;
      if (prev && prev !== cen && tp < 0.7) desenharCena(prev, 1, 1);
      desenharCena(cen, Math.min(1, tp / Math.max(4, p.fim - p.ini)), prev && prev !== cen ? ease(tp / 0.7) : (i === 0 ? ease(tp / 1.2) : 1));
      // vinheta
      var vg = g.createRadialGradient(W / 2, H / 2, H * 0.35, W / 2, H / 2, H * 0.95);
      vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,.55)'); g.fillStyle = vg; g.fillRect(0, 0, W, H);
      neve.desenhar(g, agora, dt);
      if (p.ov === 'titulo') {
        var a = ease((tp - 0.3) / 1) * (1 - ease((tp - (p.fim - p.ini) + 0.6) / 0.6));
        g.globalAlpha = a;
        txt(g, 'Um recado do Polo Norte', W / 2, H / 2 - 50, 50, '"Mountains of Christmas", serif', '#ffe9a8', 'center', true);
        var tm = caber(g, 'para ' + estado.nomeTela, W - 200, 90, '"Dancing Script", cursive');
        txt(g, 'para ' + estado.nomeTela, W / 2, H / 2 + 40, tm, '"Dancing Script", cursive', '#ffffff', 'center', true);
        g.globalAlpha = 1;
      }
      if (p.ov === 'livro') livro(g, tp, c, estado.nomeTela, estado.foto);
      if (p.ov === 'conquistas') conquistas(g, tp, c, dados);
      if (p.ov === 'presente') presente(g, tp, c);
      if (p.ov === 'selo' && tp > (p.falaIni - p.ini) + 3.2) selo(g, tp - (p.falaIni - p.ini) - 3.2, c);
      if (p.ov === 'fim' && tp > 1) {
        g.globalAlpha = ease((tp - 1) / 1);
        var tf = caber(g, 'Feliz Natal, ' + estado.nomeTela + '!', W - 160, 86, '"Dancing Script", cursive');
        txt(g, 'Feliz Natal, ' + estado.nomeTela + '!', W / 2, 110, tf, '"Dancing Script", cursive', '#ffffff', 'center', true);
        g.globalAlpha = 1; brilhos(g, W / 2, 110, 420, tp, 18);
      }
      if (estado.previa) {   // marca d'água da prévia
        g.save(); g.globalAlpha = 0.22; g.translate(W / 2, H / 2); g.rotate(-0.35);
        for (var yy = -2; yy <= 2; yy++) for (var xx = -2; xx <= 2; xx++) txt(g, 'PRÉVIA', xx * 360, yy * 170, 64, 'sans-serif', '#ffffff');
        g.restore();
      }
      if (agora >= estado.fim) { parar(true); return; }
      requestAnimationFrame(quadro);
    }

    function parar(acabou) {
      estado.tocando = false;
      Object.keys(estado.cenas).forEach(function (k) { var x = estado.cenas[k]; if (x.tipo === 'video') x.el.pause(); });
      if (estado.musica) { try { estado.musica.gain.setTargetAtTime(0, ctx.currentTime, 0.3); } catch (e) {} }
      estado.musica = null;
      if (acabou) {
        if (estado.previa) { quadroParado(''); if (op.aoFimPrevia) op.aoFimPrevia(); }
        else if (op.aoFim) op.aoFim();
      }
    }

    // Relógio do Web Audio; se o navegador não liberar o som, segue no relógio da página (mudo),
    // senão a cena ficaria parada para sempre.
    function relogio() { return estado.semSom ? performance.now() / 1000 : ctx.currentTime; }
    function liberarSom() {
      if (ctx.state === 'running') return Promise.resolve();
      var r; try { r = ctx.resume(); } catch (e) { r = null; }
      return Promise.race([r || Promise.resolve(), new Promise(function (ok) { setTimeout(ok, 900); })]);
    }

    function tocar() {
      var som = liberarSom();
      return Promise.all([pronto, som]).then(function () {
        if (estado.tocando) return;
        estado.semSom = ctx.state !== 'running';
        Object.keys(estado.cenas).forEach(function (k) { var x = estado.cenas[k]; if (x.tipo === 'video') { x.el.currentTime = 0; x.el.play().catch(function () {}); } });
        if (estado.musica) { try { estado.musica.disconnect(); } catch (e) {} }
        estado.t0 = relogio() + 0.1; ultimo = 0;
        agendar(); estado.tocando = true; requestAnimationFrame(quadro);
      });
    }

    /** Grava o recado tocando (vídeo para baixar). Devolve Promise<Blob>. */
    function gravar() {
      var tipos = ['video/mp4;codecs=avc1,mp4a', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm'];
      var tipo = tipos.filter(function (x) { return window.MediaRecorder && MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported(x); })[0];
      if (!tipo || !cv.captureStream) return Promise.reject(new Error('Este navegador não grava vídeo. Tente no Chrome do computador ou do Android.'));
      var dest = ctx.createMediaStreamDestination(); saida.connect(dest);
      var fluxo = cv.captureStream(30); dest.stream.getAudioTracks().forEach(function (tr) { fluxo.addTrack(tr); });
      var rec = new MediaRecorder(fluxo, { mimeType: tipo, videoBitsPerSecond: 4000000 }), partes = [];
      rec.ondataavailable = function (e) { if (e.data && e.data.size) partes.push(e.data); };
      return new Promise(function (ok) {
        var fimAntigo = op.aoFim;
        op.aoFim = function () { setTimeout(function () { rec.stop(); }, 300); op.aoFim = fimAntigo; };
        rec.onstop = function () { saida.disconnect(dest); ok(new Blob(partes, { type: tipo.split(';')[0] })); if (fimAntigo) fimAntigo(); };
        rec.start(1000); tocar();
      });
    }

    return pronto.then(function () {
      return { tocar: tocar, parar: function () { parar(false); }, gravar: gravar, canvas: cv, duracao: function () { return estado.fim; }, nomeTela: estado.nomeTela };
    });
  }

  /** O nome tem voz gravada? (false = o Papai Noel diz "meu querido" e o nome só aparece escrito) */
  function temVoz(nome, dados) { return carregarNomes(dados).then(function (l) { return !!nomeComVoz(nome, l || []); }); }

  window.RecadoNoel = { criar: criar, slug: slug, temVoz: temVoz };
})();
