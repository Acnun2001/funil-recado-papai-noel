/* Recado do Papai Noel — player vertical (quiz, 26/11/2026).
 * Cenas reais do Flow (Papai Noel realista, 720x1280, mudas) + som pelo Web Audio:
 *   - cenas em que ele fala (boca sincronizada): o áudio da própria cena, em v2/audio/{cena}.mp3;
 *   - o NOME: só a palavra ("Davi!") na voz do Papai Noel, encaixada depois de uma frase fixa, sempre numa
 *     cena animada em que a boca não aparece: envelope do Polo Norte, close da cartinha, página do Livro Mágico
 *     e certificado (decisão do dono, 26/11: "sem mostrar ele abrir a boca").
 * Nada é gerado por pedido. Uso:
 *   RecadoNoel2.criar(pai, {crianca, dados, previa, aoFimPrevia, aoFim}).then(p => p.tocar())  // tocar() num clique
 */
(function () {
  'use strict';
  var W = 720, H = 1280;
  // Fonte legível para criança (pedido do dono, 26/11): Baloo 2 em tudo; o clima de Natal vem das cores e enfeites.
  var SCRIPT = '600 "Baloo 2", system-ui, sans-serif', TITULO = '800 "Baloo 2", system-ui, sans-serif';
  // Caminhos "/media/..." saem do endereço do próprio script (recado.{domínio}), também quando o player
  // roda na página de venda do MuskPage (outro subdomínio).
  var ORIGEM = (function () { try { return new URL(document.currentScript.src).origin; } catch (e) { return ''; } })();
  function u(p) { return p && p.charAt(0) === '/' && p.charAt(1) !== '/' ? ORIGEM + p : p; }
  var cacheNomes = null;
  // A CDN guarda cada MP3 por 7 dias. Trocou o áudio de um nome que já existia? Some 1 aqui (e no ?v= do player2.js em
  // video.html): senão a página continua tocando o antigo. A gravação sempre busca o arquivo de agora.
  var VOZ_NOME_V = 2;
  // Gravação do servidor (30/11/2026): sem a lista de nomes ou sem o áudio do nome, o vídeo NÃO sai (antes saía sem falar o
  // nome e parecia certo). O gravador tenta de novo. Nome que não tem voz no banco continua gravando normalmente.
  var GRAVANDO = /[?&]gravar=1/.test(location.search), faltou = '';

  function slug(n) {
    return String(n || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  }
  function cfg(dados) { return dados.v2 || { cenas: '/media/recado/v2/', voz: '/media/recado/voz2/' }; }
  function carregarNomes(dados) {
    // Falha ao baixar a lista NÃO fica guardada: senão a sessão inteira sai com "minha querida" (28/11/2026).
    // /api/nomes = banco do deploy + nomes gerados depois pela VPS; se falhar, o nomes.json da mídia.
    function lista(url) { return fetch(url, { cache: 'no-cache' }).then(function (r) { if (!r.ok) throw r; return r.json(); }).then(function (l) { if (!l || !l.length) throw l; return l; }); }
    // gravação: lista sempre fresca (29/11/2026: voz nova dispara a regravação na hora e o /api/nomes em cache de 2 min saía sem o nome)
    if (!cacheNomes) cacheNomes = lista(u('/api/nomes' + (GRAVANDO ? '?t=' + Date.now() : '')))
      .catch(function (e) { if (GRAVANDO) return lista(u('/api/nomes?t=' + Date.now() + 'b')); throw e; })
      .catch(function () { if (GRAVANDO) { faltou = 'lista de nomes'; return []; } return lista(u(cfg(dados).voz + 'nomes.json')); })
      .catch(function () { cacheNomes = null; return []; });
    return cacheNomes;
  }
  /** Chave de pronúncia: grafias que soam igual caem na mesma voz (Sofhya/Sophia/Sofia, Isabella/Isabela, Kauã/Cauã).
   *  Usada só quando a grafia exata não está no banco (28/11/2026: "Sofhya" saiu "minha querida"). */
  function fone(s) {
    return String(s).split('-').map(function (w) {
      w = w.replace(/ph/g, 'f').replace(/th/g, 't').replace(/y/g, 'i').replace(/w/g, 'v').replace(/k/g, 'c')
           .replace(/^h/, '').replace(/([^cln])h/g, '$1');
      return w.replace(/(.)\1+/g, '$1');
    }).join('-');
  }
  /** Slug com voz: nome inteiro, os 2 primeiros, o 1º (cada um pela grafia exata, depois pela pronúncia).
   *  null = sem voz ("meu querido" e o nome escrito). */
  function nomeComVoz(nome, lista) {
    var p = slug(nome).split('-'), tent = [p.join('-'), p.slice(0, 2).join('-'), p[0]], fl = null;
    for (var i = 0; i < tent.length; i++) {
      if (!tent[i]) continue;
      if (lista.indexOf(tent[i]) >= 0) return tent[i];
      if (!fl) fl = lista.map(fone);
      var j = fl.indexOf(fone(tent[i]));
      if (j >= 0) return lista[j];
    }
    return null;
  }
  function falado(nome, s) {
    if (!s) return String(nome).trim().split(/\s+/)[0];
    return String(nome).trim().split(/\s+/).slice(0, s.split('-').length).join(' ');
  }

  /* ───────── roteiro ─────────
   * v = cena de vídeo; cena:true = toca o áudio da própria cena; motion = cena animada (sem vídeo);
   * falas = MP3 em sequência; tempos[] = quando cada fala começa (para o texto entrar junto com a voz). */
  var ESPECIAL = { 'aa1a7310:Pérola': 'especial/aa1a7310-0' };
  // Fala do presente gravada para um pedido (29/11/2026, exceção autorizada pelo dono): a mãe do Davi Lucca queria que o Papai
  // Noel dissesse "boneco do Minecraft". Mesma voz, mesmo começo da fala padrão; troca só 'falas/presente' deste pedido.
  var PRESENTE_FALA = { 'dea85f50:Davi Lucca Nicolay': 'especial/dea85f50-presente', '76f78ea2:Davi Lucca Nicolay': 'especial/dea85f50-presente', 'd772ed6e:Sofia': 'especial/d772ed6e-presente' };
  function roteiro(c, dados, s, previa, curto) {
    var g = c.genero === 'f' ? 'f' : 'm';
    var NOME = s ? 'nome/' + s : 'falas/' + (g === 'f' ? 'querida' : 'querido');
    // Regra do encaixe: a frase de entrada e o nome ficam GRUDADOS (0,12 s), e o nome sempre cai numa tela em que a
    // boca não aparece (carta, livro, certificado). A cena do Papai Noel que antecede o nome é cortada quando a frase acaba.
    var passos = [
      { v: 's0-cartinha', cena: true },
      { motion: 'carta', falas: [{ f: 'falas/cartinha_pre', min: 0.25 }, { f: NOME, antes: 0.1 }], depois: 1.0 },
      { v: 's3-duendes', cena: true, fimPrevia: true },
    ];
    if (previa) return passos;   // prévia: cartinha → nome na carta → mensagem especial → cadeado
    if (curto) {   // Recadinho (plano básico do quiz, 27/11/2026): a abertura + tchau com "Feliz Natal, {nome}!"
      // curto === 2 (30/11/2026, aprovado pelo dono): o s3 dizia "tenho uma mensagem muito especial só pra você" e o Papai Noel
      // já se despedia; os clientes achavam que o vídeo tinha cortado. O novo tira a promessa e fecha o recado. Vídeo gravado
      // antes continua no roteiro antigo (recado_curto_novo, no servidor), para o link e o arquivo serem iguais.
      if (curto === 2) {
        passos[2] = { v: 's3-duendes-curto', cena: true };
        passos.push({ v: 's6-orgulho', cena: true }, { v: 's8-oficina', cena: true });
      }
      passos.push({ v: 's9-tchau', cena: true },
        { v: 's9-tchau', congelar: true, falas: [{ f: 'falas/feliz_natal_pre', min: 0.4 }, { f: NOME, antes: 0.1 }], ov: 'feliz', depois: 2.5 });
      return passos;
    }
    // Roteiro ESPECIAL (29/11/2026, exceção autorizada pelo dono, só este pedido): o pai (Leandro) mandou o texto do Papai Noel
    // para a Pérola. A voz foi gerada no mesmo timbre e cortada em 4 partes (voz2/especial/); o resto do vídeo é o de sempre.
    var esp = ESPECIAL[(new URLSearchParams(location.search).get('r') || '').slice(0, 8) + ':' + String(c.nome || '').normalize('NFC').trim()];
    if (esp) {
      // cena feita no Flow na casa deles (aparador → porta com o guarda-chuva → saindo de fininho), com a 1ª parte da fala por cima
      passos.splice(2, 0, { v: 'esp-' + esp.split('/')[1].slice(0, 8), falas: [{ f: esp + '-1', antes: 0.3 }], depois: 0.3 });
      var fLv = [{ f: 'falas/livro', min: 0.3 }, { f: NOME, antes: 0.1 }];
      if (c.idade >= 1 && c.idade <= 12) fLv.push('falas/idade_pre', 'idade/' + c.idade);
      fLv.push({ f: esp + '-2', antes: 0.5 });
      passos.push(
        { v: 's4-livro', mudo: true, dur: 1.4 },
        { motion: 'livro', falas: fLv, depois: 1.0 },
        { v: 's7-escrevendo', mudo: true, dur: 1.4 },
        { motion: 'presente', falas: [esp + '-3', { f: esp + '-4', antes: 0.4 }], antes: 0.3, depois: 1.2, min: 6 },
        { v: 's9-tchau', cena: true },
        { v: 's9-tchau', congelar: true, falas: [{ f: 'falas/certificado', min: 0.6 }, { f: 'falas/feliz_natal_pre', antes: 0.25 }, { f: NOME, antes: 0.1 }], ov: 'certificado', depois: 2.5 }
      );
      return passos;
    }
    var conq = (c.conquistas || []).filter(function (id) { return (dados.conquistas || []).some(function (q) { return q.id === id; }); }).slice(0, 2);
    var fLivro = [{ f: 'falas/livro', min: 0.3 }, { f: NOME, antes: 0.1 }];
    if (c.idade >= 1 && c.idade <= 12) fLivro.push('falas/idade_pre', 'idade/' + c.idade);
    var fLista = conq.length ? ['falas/lista', 'conq/' + conq[0] + '-1'].concat(conq[1] ? ['conq/' + conq[1] + '-2'] : []) : ['falas/lista_generico'];
    passos.push(
      { v: 's4-livro', mudo: true, dur: 1.4 },
      { motion: 'livro', falas: fLivro, depois: 1.2 },
      { v: 's5-lista', mudo: true, dur: 1.4 },
      { motion: 'lista', falas: fLista, conq: conq, antes: 0.3, depois: 0.9 },
      { v: 's6-orgulho', cena: true },
      { v: 's7-escrevendo', mudo: true, dur: 1.4 },
      { motion: 'presente', falas: [PRESENTE_FALA[(new URLSearchParams(location.search).get('r') || '').slice(0, 8) + ':' + String(c.nome || '').normalize('NFC').trim()] || (c.presente_modo === 'surpresa' ? 'falas/presente_surpresa' : c.presente || c.brinquedo ? 'falas/presente' : 'falas/presente_sem')], antes: 0.3, depois: 1.4, min: 6 }
    );
    var achar = function (lista, id) { return (dados[lista] || []).filter(function (z) { return z.id === id; })[0]; };
    // combinados do ano que vem (até 3 desde 28/11/2026): cada um escrito num papel, com o ✔ no fim
    var combs = (c.combinados && c.combinados.length ? c.combinados : c.combinado ? [c.combinado] : []).filter(function (id) { return achar('combinados', id); }).slice(0, 3);
    if (combs.length) passos.push({ v: 's5-lista', mudo: true, dur: 1.2 });
    combs.forEach(function (id, k) { passos.push({ motion: 'combinado', falas: ['comb/' + id + (k ? '-2' : '')], comb: achar('combinados', id), antes: k ? 0.2 : 0.3, depois: k === combs.length - 1 ? 1.3 : 0.8 }); });
    passos.push({ v: 's8-oficina', cena: true });
    if (c.remetente && achar('remetentes', c.remetente))   // quem escreveu para o Papai Noel (e manda um abraço)
      passos.push({ motion: 'remetente', fundo: 's8-oficina', falas: ['quem/' + c.remetente], rem: achar('remetentes', c.remetente), antes: 0.3, depois: 1.0 });
    passos.push(
      { v: 's9-tchau', cena: true },
      { v: 's9-tchau', congelar: true, falas: [{ f: 'falas/certificado', min: 0.6 }, { f: 'falas/feliz_natal_pre', antes: 0.25 }, { f: NOME, antes: 0.1 }], ov: 'certificado', depois: 2.5 }
    );
    return passos;
  }

  /* ───────── carregamento ───────── */
  function audio(ctx, url) {
    return fetch(u(url)).then(function (r) { if (!r.ok) throw new Error(url); return r.arrayBuffer(); })
      .then(function (b) { return new Promise(function (ok, erro) { ctx.decodeAudioData(b, ok, erro); }); })
      .catch(function () { return null; });
  }
  function video(url) {
    var v = document.createElement('video');
    v.muted = true; v.defaultMuted = true; v.playsInline = true; v.setAttribute('playsinline', ''); v.setAttribute('webkit-playsinline', ''); v.setAttribute('muted', '');
    v.preload = 'auto'; v.crossOrigin = 'anonymous'; v.disableRemotePlayback = true; v.src = u(url);
    v.pronto = new Promise(function (ok) {
      var f = function () { ok(v); };
      v.addEventListener('loadedmetadata', f); v.addEventListener('error', function () { v.falhou = true; ok(v); }); setTimeout(f, 12000);
    });
    return Promise.resolve(v);
  }
  /** Meio segundo de silêncio em WAV: tocado num <audio> em laço, faz o iPhone tratar o som como mídia
   *  (toca mesmo com a chave do silencioso ligada) nos iPhones sem navigator.audioSession. */
  var SILENCIO = (function () {
    var n = 4000, b = new Uint8Array(44 + n), d = new DataView(b.buffer), w = function (o, t) { for (var i = 0; i < t.length; i++) b[o + i] = t.charCodeAt(i); };
    w(0, 'RIFF'); d.setUint32(4, 36 + n, true); w(8, 'WAVE'); w(12, 'fmt '); d.setUint32(16, 16, true); d.setUint16(20, 1, true); d.setUint16(22, 1, true);
    d.setUint32(24, 8000, true); d.setUint32(28, 8000, true); d.setUint16(32, 1, true); d.setUint16(34, 8, true); w(36, 'data'); d.setUint32(40, n, true);
    for (var i = 0; i < n; i++) b[44 + i] = 128;
    var t = ''; for (var k = 0; k < b.length; k++) t += String.fromCharCode(b[k]);
    return 'data:audio/wav;base64,' + btoa(t);
  })();
  /** Resolução do desenho: TV e celular fraco desenham menor (a tela amplia); o laço baixa sozinho se ficar lento. */
  function qualidade() {
    var ua = navigator.userAgent || '', cpu = navigator.hardwareConcurrency || 4, mem = navigator.deviceMemory || 4;
    if (/SMART-?TV|SmartTV|Tizen|Web0S|webOS|NetCast|BRAVIA|HbbTV|AFT[A-Z]|CrKey|Android TV|GoogleTV|Roku/i.test(ua)) return 0.5;
    if (mem <= 2 || cpu <= 2 || (/Android/i.test(ua) && cpu <= 4)) return 0.55;
    return 0.75;
  }
  function imagem(url) {
    return new Promise(function (ok) { if (!url) return ok(null); var im = new Image(); im.crossOrigin = 'anonymous'; im.onload = function () { ok(im); }; im.onerror = function () { ok(null); }; im.src = u(url); });
  }
  /**
   * Foto da criança e desenho do presente na GRAVAÇÃO (01/12/2026, MP7454: numa das 6 partes a foto virou estrela no meio da cena).
   * Cada parte abre num Chrome. Se a rede falha, tenta de novo (até 4 vezes) e, sem conseguir, marca `faltou`: essa parte é recusada
   * e o vídeo volta para a fila, como no áudio do nome. Quem responde "não existe" (404) ou tem arquivo que não é imagem fica como
   * sempre foi: todas as partes veem o mesmo. Na página do cliente nada muda.
   */
  var IMG_ESPERAS = [500, 1000, 2000], IMG_LIMITE = 5000;   // no pior caso ~24 s: cabe nos 25 s do Modal
  function imagemCerta(url, nome) {
    if (!GRAVANDO || !url) return imagem(url);
    function pedir(n) {
      var ab = typeof AbortController === 'function' ? new AbortController() : null;
      var limite = setTimeout(function () { if (ab) ab.abort(); }, IMG_LIMITE);
      return fetch(u(url), ab ? { signal: ab.signal } : {}).then(function (x) {
        if (x.status === 404 || x.status === 410) return null;
        if (!x.ok) throw new Error('http ' + x.status);
        return x.blob();
      }).then(function (b) { clearTimeout(limite); return b; }, function (e) {
        clearTimeout(limite);
        if (n >= IMG_ESPERAS.length) throw e;
        return new Promise(function (ok) { setTimeout(ok, IMG_ESPERAS[n]); }).then(function () { return pedir(n + 1); });
      });
    }
    return pedir(0).then(function (b) {
      if (!b) return null;
      return new Promise(function (ok) {
        var im = new Image(), end = URL.createObjectURL(b);
        im.onload = function () { ok(im); };
        im.onerror = function () { URL.revokeObjectURL(end); ok(null); };
        im.src = end;
      });
    }, function () { faltou = nome; return null; });
  }

  /* ───────── presente: desenho 2D com a parte principal vermelha, repintada na cor escolhida ───────── */
  var CORES = { azul: [212, 1, 0], rosa: [330, 1, 0.1], roxo: [275, 1, 0], verde: [130, 0.85, -0.04], amarelo: [48, 1, 0.08], laranja: [28, 1, 0.02], preto: [0, 0.12, -0.28], branco: [0, 0.08, 0.3] };
  function pintar(img, cor) {
    var cv = document.createElement('canvas'); cv.width = img.width; cv.height = img.height;
    var g = cv.getContext('2d'); g.drawImage(img, 0, 0);
    var alvo = CORES[cor]; if (!alvo) return cv;
    try {
      var d = g.getImageData(0, 0, cv.width, cv.height), px = d.data;
      for (var i = 0; i < px.length; i += 4) {
        if (px[i + 3] < 10) continue;
        var r = px[i] / 255, gg = px[i + 1] / 255, b = px[i + 2] / 255, mx = Math.max(r, gg, b), mn = Math.min(r, gg, b), l = (mx + mn) / 2, dd = mx - mn;
        if (dd < 0.18) continue;
        var s = dd / (1 - Math.abs(2 * l - 1)), h;
        if (mx === r) h = 60 * (((gg - b) / dd) % 6); else if (mx === gg) h = 60 * ((b - r) / dd + 2); else h = 60 * ((r - gg) / dd + 4);
        if (h < 0) h += 360;
        if (!((h >= 340 || h <= 14) && s > 0.4)) continue;   // só o vermelho do desenho
        var H = alvo[0], S = Math.min(1, s * alvo[1]), L = Math.max(0.05, Math.min(0.95, l + alvo[2]));
        var C = (1 - Math.abs(2 * L - 1)) * S, X = C * (1 - Math.abs((H / 60) % 2 - 1)), m = L - C / 2, rr, g2, bb;
        if (H < 60) { rr = C; g2 = X; bb = 0; } else if (H < 120) { rr = X; g2 = C; bb = 0; } else if (H < 180) { rr = 0; g2 = C; bb = X; }
        else if (H < 240) { rr = 0; g2 = X; bb = C; } else if (H < 300) { rr = X; g2 = 0; bb = C; } else { rr = C; g2 = 0; bb = X; }
        px[i] = (rr + m) * 255; px[i + 1] = (g2 + m) * 255; px[i + 2] = (bb + m) * 255;
      }
      g.putImageData(d, 0, 0);
    } catch (e) {}
    return cv;
  }

  /* ───────── desenho: utilidades ───────── */
  var ease = function (x) { x = Math.max(0, Math.min(1, x)); return 1 - Math.pow(1 - x, 3); };
  var inout = function (x) { x = Math.max(0, Math.min(1, x)); return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; };
  var mola = function (x) { x = Math.max(0, Math.min(1, x)); return 1 + 2.4 * Math.pow(x - 1, 3) + 1.4 * Math.pow(x - 1, 2); };
  function cover(g, el, ew, eh, z) { var s = Math.max(W / ew, H / eh) * (z || 1), w = ew * s, h = eh * s; g.drawImage(el, (W - w) / 2, (H - h) / 2, w, h); }
  function txt(g, t, x, y, tam, fonte, cor, alinhar, sombra) {
    g.font = fonte.replace(/^(\d+ )?/, function (m) { return (m || '') + tam + 'px '; }); g.textAlign = alinhar || 'center'; g.textBaseline = 'middle';
    if (sombra) { g.shadowColor = 'rgba(0,0,0,.65)'; g.shadowBlur = 16; g.shadowOffsetY = 3; }
    g.fillStyle = cor; g.fillText(t, x, y); g.shadowBlur = 0; g.shadowOffsetY = 0;
  }
  function caber(g, t, max, tam, fonte) { g.font = fonte.replace(/^(\d+ )?/, function (m) { return (m || '') + tam + 'px '; }); while (tam > 18 && g.measureText(t).width > max) { tam -= 2; g.font = fonte.replace(/^(\d+ )?/, function (m) { return (m || '') + tam + 'px '; }); } return tam; }
  /** Escreve o texto "à mão": revela da esquerda para a direita, com a ponta brilhando. */
  function escrever(g, t, x, y, tam, fonte, cor, prog, brilho) {
    if (prog <= 0) return;
    g.font = fonte.replace(/^(\d+ )?/, function (m) { return (m || '') + tam + 'px '; }); var w = g.measureText(t).width, x0 = x - w / 2, p = Math.min(1, prog);
    g.save(); g.beginPath(); g.rect(x0 - 10, y - tam, (w + 20) * p, tam * 2); g.clip();
    if (brilho) { g.shadowColor = brilho; g.shadowBlur = 18; }
    txt(g, t, x, y, tam, fonte, cor); g.restore();
    if (p < 1) { var px = x0 + (w + 20) * p; var gr = g.createRadialGradient(px, y, 0, px, y, 26); gr.addColorStop(0, 'rgba(255,240,170,.95)'); gr.addColorStop(1, 'rgba(255,240,170,0)'); g.fillStyle = gr; g.fillRect(px - 26, y - 26, 52, 52); }
  }

  function Neve(n) { this.f = []; for (var i = 0; i < n; i++) this.f.push({ x: Math.random() * W, y: Math.random() * H, r: 1 + Math.random() * 2.8, v: 20 + Math.random() * 45, o: Math.random() * 6 }); }
  Neve.prototype.desenhar = function (g, t, dt) {
    g.fillStyle = 'rgba(255,255,255,.7)';
    this.f.forEach(function (p) { p.y += p.v * dt; if (p.y > H + 5) { p.y = -5; p.x = Math.random() * W; } g.beginPath(); g.arc(p.x + Math.sin(t * 0.8 + p.o) * 12, p.y, p.r, 0, 6.283); g.fill(); });
  };
  function brilhos(g, cx, cy, raio, t, n) {
    for (var i = 0; i < n; i++) {
      var a = i * 2.39996 + t * 0.6, d = raio * (0.35 + 0.65 * ((i * 0.618) % 1));
      var x = cx + Math.cos(a) * d, y = cy + Math.sin(a) * d * 0.7, s = 2 + 3 * Math.abs(Math.sin(t * 3 + i));
      g.fillStyle = 'rgba(255,224,130,' + (0.4 + 0.5 * Math.abs(Math.sin(t * 2 + i))) + ')';
      g.beginPath(); g.moveTo(x, y - s * 2); g.lineTo(x + s * 0.5, y - s * 0.5); g.lineTo(x + s * 2, y); g.lineTo(x + s * 0.5, y + s * 0.5);
      g.lineTo(x, y + s * 2); g.lineTo(x - s * 0.5, y + s * 0.5); g.lineTo(x - s * 2, y); g.lineTo(x - s * 0.5, y - s * 0.5); g.fill();
    }
  }
  function papelGr(g, x, y, w, h) { var gr = g.createLinearGradient(x, y, x + w * 0.3, y + h); gr.addColorStop(0, '#fdf6e3'); gr.addColorStop(0.6, '#f3e3bd'); gr.addColorStop(1, '#e6cf9c'); return gr; }
  function papel(g, x, y, w, h, rot) {
    g.save(); if (rot) { g.translate(x + w / 2, y + h / 2); g.rotate(rot); g.translate(-(x + w / 2), -(y + h / 2)); }
    g.fillStyle = papelGr(g, x, y, w, h); g.shadowColor = 'rgba(0,0,0,.5)'; g.shadowBlur = 30; g.shadowOffsetY = 10; g.fillRect(x, y, w, h);
    g.shadowBlur = 0; g.shadowOffsetY = 0; g.strokeStyle = 'rgba(160,110,40,.6)'; g.lineWidth = 3; g.strokeRect(x + 10, y + 10, w - 20, h - 20);
    g.restore();
  }
  /** Quadro atual do vídeo, desfocado, num canvas pequeno — feito uma vez por cena. */
  function borrar(v, raio) {
    if (!v || !v.videoWidth) return null;
    var c = document.createElement('canvas'); c.width = 360; c.height = 640; var x = c.getContext('2d');
    if ('filter' in x) x.filter = 'blur(' + Math.round(raio / 2) + 'px)';
    var s = Math.max(360 / v.videoWidth, 640 / v.videoHeight); x.drawImage(v, (360 - v.videoWidth * s) / 2, (640 - v.videoHeight * s) / 2, v.videoWidth * s, v.videoHeight * s);
    return c;
  }
  /** Fundo das cenas animadas: noite do Polo Norte com estrelas, aurora e neve. */
  var ESTRELAS = []; for (var _i = 0; _i < 90; _i++) ESTRELAS.push([Math.random() * W, Math.random() * H * 0.7, Math.random() * 1.8 + 0.4, Math.random() * 6]);
  function noite(g, t, fundo) {   // fundo = canvas já desfocado (ou null)
    var gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, '#06122b'); gr.addColorStop(0.55, '#0e2a52'); gr.addColorStop(1, '#173a6b');
    g.fillStyle = gr; g.fillRect(0, 0, W, H);
    if (fundo) { g.save(); g.globalAlpha = 0.35; g.drawImage(fundo, -36, -64, W + 72, H + 128); g.restore(); }
    for (var k = 0; k < 3; k++) {   // aurora
      var ag = g.createLinearGradient(0, 120 + k * 60, W, 260 + k * 40);
      ag.addColorStop(0, 'rgba(60,220,160,0)'); ag.addColorStop(0.5, 'rgba(80,230,170,' + (0.10 + 0.05 * Math.sin(t * 0.7 + k)) + ')'); ag.addColorStop(1, 'rgba(120,120,255,0)');
      g.fillStyle = ag; g.beginPath(); g.moveTo(0, 160 + k * 70);
      for (var x = 0; x <= W; x += 40) g.lineTo(x, 160 + k * 70 + Math.sin(x / 120 + t * 0.6 + k) * 40);
      g.lineTo(W, 0); g.lineTo(0, 0); g.fill();
    }
    ESTRELAS.forEach(function (e) { g.fillStyle = 'rgba(255,255,255,' + (0.35 + 0.5 * Math.abs(Math.sin(t * 1.3 + e[3]))) + ')'; g.beginPath(); g.arc(e[0], e[1], e[2], 0, 6.283); g.fill(); });
  }

  var DECO = {};   // enfeites 2D (media/recado/deco): papai-noel, rena, azevinho, treno, presentes, estrela
  function enfeite(g, k, cx, cy, lado, rot, esp) {
    var im = DECO[k]; if (!im) return;
    g.save(); g.translate(cx, cy); if (rot) g.rotate(rot); if (esp) g.scale(-1, 1); g.drawImage(im, -lado / 2, -lado / 2, lado, lado); g.restore();
  }
  /** Borda listrada de bengala doce (vermelho e branco) com filete dourado. */
  function bengala(g, x, y, w, h, esp) {
    g.save(); g.beginPath(); g.rect(x, y, w, h); g.rect(x + esp, y + esp, w - 2 * esp, h - 2 * esp); g.clip('evenodd');
    g.fillStyle = '#ffffff'; g.fillRect(x, y, w, h); g.fillStyle = '#d32f2f';
    for (var d = -h; d < w + h; d += 34) { g.beginPath(); g.moveTo(x + d, y); g.lineTo(x + d + 17, y); g.lineTo(x + d + 17 - h, y + h); g.lineTo(x + d - h, y + h); g.fill(); }
    g.restore();
    g.strokeStyle = '#c9971f'; g.lineWidth = 4; g.strokeRect(x + esp + 6, y + esp + 6, w - 2 * esp - 12, h - 2 * esp - 12);
    g.strokeStyle = 'rgba(201,151,31,.5)'; g.lineWidth = 2; g.strokeRect(x + esp + 14, y + esp + 14, w - 2 * esp - 28, h - 2 * esp - 28);
  }

  /* ───────── cenas animadas (o nome entra aqui, sem boca) ───────── */
  /** Envelope do Correio do Polo Norte: chega voando, abre, a carta sobe com "Para: {nome}". tn = quando a voz diz o nome. */
  function mEnvelope(g, t, nome, tn) {
    var cx = W / 2, ew = 540, eh = 340;
    tn = Math.max(tn, 3.0);   // o nome só é escrito com a carta já no centro
    var chegada = ease(t / 0.9), abre = inout((t - 0.9) / 0.6), sobe = ease((t - 1.4) / 0.8), sai = inout((t - 2.1) / 0.8);
    var ey = 800 + (1 - chegada) * 700 + sai * 900, rot = (1 - chegada) * -0.35;
    txt(g, 'Correio do Polo Norte', cx, 150, 46, TITULO, 'rgba(255,233,168,' + ease((t - 0.3) / 0.7) + ')', 'center', true);
    txt(g, '✦ entrega especial ✦', cx, 205, 28, SCRIPT, 'rgba(255,255,255,' + 0.85 * ease((t - 0.6) / 0.7) + ')', 'center', true);
    // carta: sai do envelope e vai para o centro da tela (na frente) enquanto o envelope cai
    var cw = ew - 60, ch = 470;
    function carta(x, y, esc) {
      g.save(); g.translate(x, y); g.scale(esc, esc);
      g.fillStyle = papelGr(g, -cw / 2, -ch / 2, cw, ch); g.shadowColor = 'rgba(0,0,0,.45)'; g.shadowBlur = 30; g.fillRect(-cw / 2, -ch / 2, cw, ch); g.shadowBlur = 0;
      g.strokeStyle = 'rgba(160,110,40,.5)'; g.lineWidth = 2; g.strokeRect(-cw / 2 + 12, -ch / 2 + 12, cw - 24, ch - 24);
      txt(g, 'Um recado do Papai Noel', 0, -ch / 2 + 70, 36, SCRIPT, '#7a4b12');
      txt(g, 'especialmente para', 0, -ch / 2 + 135, 32, SCRIPT, '#7a4b12');
      var tam = caber(g, nome, cw - 70, 100, SCRIPT);
      escrever(g, nome, 0, 30, tam, SCRIPT, '#9b1c1c', (t - tn) / 1.0, 'rgba(255,200,80,.7)');
      txt(g, '★ Polo Norte ★', 0, ch / 2 - 60, 28, TITULO, 'rgba(122,20,20,.8)');
      g.restore();
    }
    var dentroY = ey - eh / 2 + ch / 2 - 10 - sobe * 380, centroY = 640, cartaY = dentroY + (centroY - dentroY) * sai;
    if (abre > 0.5 && sai < 0.05) {   // ainda saindo: atrás da frente do envelope
      g.save(); g.beginPath(); g.rect(0, 0, W, ey + eh / 2 - 40); g.clip(); carta(cx, cartaY, 1); g.restore();
    }
    g.save(); g.translate(cx, ey); g.rotate(rot);
    // corpo do envelope
    g.fillStyle = '#a3171f'; g.shadowColor = 'rgba(0,0,0,.55)'; g.shadowBlur = 40; g.shadowOffsetY = 18; g.fillRect(-ew / 2, -eh / 2, ew, eh); g.shadowBlur = 0; g.shadowOffsetY = 0;
    g.fillStyle = '#8c1219'; g.beginPath(); g.moveTo(-ew / 2, eh / 2); g.lineTo(0, 10); g.lineTo(ew / 2, eh / 2); g.fill();
    g.fillStyle = '#b81d26'; g.beginPath(); g.moveTo(-ew / 2, -eh / 2); g.lineTo(0, 30); g.lineTo(-ew / 2, eh / 2); g.fill(); g.beginPath(); g.moveTo(ew / 2, -eh / 2); g.lineTo(0, 30); g.lineTo(ew / 2, eh / 2); g.fill();
    g.strokeStyle = '#e3b23c'; g.lineWidth = 4; g.strokeRect(-ew / 2 + 10, -eh / 2 + 10, ew - 20, eh - 20);
    // aba: fechada (para baixo) → aberta (para cima)
    var fa = 1 - 2 * abre;   // 1 fechada, -1 aberta
    g.fillStyle = fa > 0 ? '#c42530' : '#7d0f15'; g.beginPath(); g.moveTo(-ew / 2, -eh / 2); g.lineTo(0, -eh / 2 + fa * 190); g.lineTo(ew / 2, -eh / 2); g.fill();
    if (fa > 0.2) {   // selo de cera
      var sy = -eh / 2 + fa * 170; g.fillStyle = '#d4a52c'; g.beginPath(); g.arc(0, sy, 38, 0, 6.283); g.fill();
      g.strokeStyle = '#8a6514'; g.lineWidth = 3; g.beginPath(); g.arc(0, sy, 28, 0, 6.283); g.stroke(); txt(g, 'PN', 0, sy + 2, 28, TITULO, '#6b4a0a');
    }
    g.restore();
    if (sai >= 0.05) carta(cx, cartaY, 1 + 0.12 * sai);
    if (t > tn) brilhos(g, cx, 660, 330, t, 24);
  }

  /** Close da cartinha da criança, assinatura escrita junto com a voz. */
  function mCarta(g, t, nome, tn) {
    var z = 1 + 0.06 * ease(t / 6), cx = W / 2, cy = 640;
    g.save(); g.translate(cx, cy); g.scale(z, z); g.rotate(-0.035); g.translate(-cx, -cy);
    var x = 50, y = 150, w = W - 100, h = 980;
    g.fillStyle = papelGr(g, x, y, w, h); g.shadowColor = 'rgba(0,0,0,.5)'; g.shadowBlur = 40; g.fillRect(x, y, w, h); g.shadowBlur = 0;
    g.strokeStyle = 'rgba(80,120,200,.22)'; g.lineWidth = 2;   // pautas
    for (var ly = y + 230; ly < y + h - 60; ly += 62) { g.beginPath(); g.moveTo(x + 40, ly); g.lineTo(x + w - 40, ly); g.stroke(); }
    g.strokeStyle = 'rgba(200,60,60,.25)'; g.beginPath(); g.moveTo(x + 90, y + 30); g.lineTo(x + 90, y + h - 30); g.stroke();
    txt(g, 'Querido Papai Noel,', x + 120, y + 150, 50, SCRIPT, '#1d3a8a', 'left');
    ['este ano eu me comportei', 'muito bem e quero', 'muito te conhecer!'].forEach(function (l, i) { txt(g, l, x + 120, y + 270 + i * 62, 40, SCRIPT, 'rgba(29,58,138,.85)', 'left'); });
    txt(g, '♥  ★  ♥', x + 120, y + 470, 40, 'sans-serif', 'rgba(200,40,60,.7)', 'left');
    txt(g, 'Com carinho,', x + 120, y + 640, 44, SCRIPT, '#1d3a8a', 'left');
    var tam = caber(g, nome, w - 160, 120, SCRIPT);
    escrever(g, nome, W / 2 + 20, y + 790, tam, SCRIPT, '#9b1c1c', (t - tn) / 1.0, 'rgba(255,200,80,.6)');
    g.restore();
    var lg = g.createLinearGradient(0, 0, W, H); lg.addColorStop(0, 'rgba(255,220,150,.18)'); lg.addColorStop(1, 'rgba(0,0,0,.25)'); g.fillStyle = lg; g.fillRect(0, 0, W, H);
    if (t > tn) brilhos(g, W / 2, 950, 280, t, 20);
  }

  /** Página do Livro Mágico em tela cheia: couro vermelho com cantoneiras douradas, página com moldura e azevinho,
   *  foto na moldura oval, nome em tinta dourada, idade, trenó e rena (pedido do dono: "bonito e temático"). */
  function mLivro(g, t, c, nome, foto, tn, ti) {
    var cx = W / 2, a = ease(t / 0.7), s = 0.92 + 0.08 * a;
    g.save(); g.globalAlpha = a; g.translate(cx, 640); g.scale(s, s); g.translate(-cx, -640);
    var cg = g.createLinearGradient(30, 70, W - 30, 1210); cg.addColorStop(0, '#8e1a1a'); cg.addColorStop(1, '#5a0d0d');
    g.fillStyle = cg; g.shadowColor = 'rgba(0,0,0,.65)'; g.shadowBlur = 50; g.fillRect(30, 70, W - 60, 1140); g.shadowBlur = 0;
    g.strokeStyle = '#d8b45a'; g.lineWidth = 5; g.strokeRect(46, 86, W - 92, 1108);
    [[46, 86, 1, 1], [W - 46, 86, -1, 1], [46, 1194, 1, -1], [W - 46, 1194, -1, -1]].forEach(function (q) {   // cantoneiras douradas
      g.fillStyle = '#e3b23c'; g.beginPath(); g.moveTo(q[0], q[1]); g.lineTo(q[0] + 70 * q[2], q[1]); g.quadraticCurveTo(q[0] + 20 * q[2], q[1] + 20 * q[3], q[0], q[1] + 70 * q[3]); g.fill();
    });
    var px = 76, py = 116, pw = W - 152, ph = 1048;
    g.fillStyle = papelGr(g, px, py, pw, ph); g.fillRect(px, py, pw, ph);
    g.strokeStyle = '#c9971f'; g.lineWidth = 3; g.strokeRect(px + 18, py + 18, pw - 36, ph - 36);
    g.strokeStyle = 'rgba(201,151,31,.45)'; g.lineWidth = 1.5; g.strokeRect(px + 28, py + 28, pw - 56, ph - 56);
    enfeite(g, 'azevinho', px + 52, py + 52, 120, 0); enfeite(g, 'azevinho', px + pw - 52, py + 52, 120, 0, true);
    txt(g, 'Livro Mágico', cx, 220, 64, TITULO, '#8e1a1a');
    txt(g, '✦ do Papai Noel ✦', cx, 280, 32, SCRIPT, '#a8741a');
    var fy = 520, rx = 160, ry = 190;
    g.save(); g.beginPath(); g.ellipse(cx, fy, rx, ry, 0, 0, 6.283); g.closePath();
    g.shadowColor = 'rgba(255,200,80,.9)'; g.shadowBlur = 30 + 10 * Math.sin(t * 3); g.fillStyle = '#f6e7c1'; g.fill(); g.shadowBlur = 0; g.clip();
    if (foto) { var k = Math.max(rx * 2 / foto.width, ry * 2 / foto.height), fh = foto.height * k;   // foto em pé (corpo inteiro): ancora em cima, onde fica o rosto (29/11/2026, o rosto da Cecília ficava fora da moldura)
      g.drawImage(foto, cx - foto.width * k / 2, fy - ry - (fh - ry * 2) * 0.1, foto.width * k, fh); }
    else if (DECO.estrela) { var ls = 230 + 10 * Math.sin(t * 2); g.translate(cx, fy); g.rotate(Math.sin(t) * 0.1); g.drawImage(DECO.estrela, -ls / 2, -ls / 2, ls, ls); }
    else { g.translate(cx, fy); g.rotate(t * 0.25); g.fillStyle = '#e8b93c'; g.beginPath(); for (var i = 0; i < 10; i++) { var r = i % 2 ? 55 : 125, an = i * Math.PI / 5 - Math.PI / 2; g.lineTo(Math.cos(an) * r, Math.sin(an) * r); } g.closePath(); g.fill(); }
    g.restore();
    g.strokeStyle = '#c9971f'; g.lineWidth = 12; g.beginPath(); g.ellipse(cx, fy, rx + 6, ry + 6, 0, 0, 6.283); g.stroke();
    g.strokeStyle = '#f3d27a'; g.lineWidth = 3; g.beginPath(); g.ellipse(cx, fy, rx + 15, ry + 15, 0, 0, 6.283); g.stroke();
    enfeite(g, 'azevinho', cx - 135, fy + ry - 40, 100, -0.5); enfeite(g, 'azevinho', cx + 135, fy + ry - 40, 100, 0.5, true);
    var tam = caber(g, nome, W - 240, 104, SCRIPT);
    escrever(g, nome, cx, 815, tam, SCRIPT, '#a8741a', (t - tn) / 1.1, 'rgba(255,210,90,.9)');
    if (c.idade && t > ti) { g.globalAlpha = a * ease((t - ti) / 0.5); txt(g, c.idade + (c.idade == 1 ? ' aninho' : ' anos'), cx, 897, 46, SCRIPT, '#7a4b12'); }
    if (t > tn + 0.8) { g.globalAlpha = a * ease((t - tn - 0.8) / 0.6); txt(g, '★ Natal de ' + new Date().getFullYear() + ' ★', cx, 962, 34, TITULO, '#8e1a1a'); }
    g.globalAlpha = a;
    var vo = Math.sin(t * 1.6) * 8;   // trenó "voando" e rena na página
    enfeite(g, 'treno', px + 150, 1060 + vo, 200, -0.06);
    enfeite(g, 'rena', px + pw - 120, 1050, 180, 0, true);
    g.restore();
    brilhos(g, cx, 640, 360, t, 30);
  }

  /** Relatório dos duendes em tela cheia: cada conquista ganha o ✔ quando a voz começa a falar dela. */
  function mLista(g, t, p, dados) {
    var a = ease(t / 0.6), itens = p.conq || [], tempos = p.tempos || [], x = 70, y = 220 + (1 - a) * 60, w = W - 140, h = 840;
    g.save(); g.globalAlpha = a; papel(g, x, y, w, h, 0.012);
    txt(g, 'Relatório dos Duendes', W / 2, y + 90, 50, TITULO, '#7a1414');
    txt(g, 'o que aconteceu este ano', W / 2, y + 150, 32, SCRIPT, '#7a4b12');
    if (!itens.length) { var t0 = tempos[0] != null ? tempos[0] + 2.6 : 2.5; g.globalAlpha = a * ease((t - t0) / 0.5); txt(g, '✔', W / 2, y + 330, 80, 'sans-serif', '#1f7a2e'); txt(g, 'Uma criança muito especial!', W / 2, y + 450, caber(g, 'Uma criança muito especial!', w - 60, 48, SCRIPT), SCRIPT, '#9b1c1c'); }
    itens.forEach(function (id, i) {
      var q = (dados.conquistas || []).filter(function (z) { return z.id === id; })[0]; if (!q) return;
      var t0 = tempos[i + 1] != null ? tempos[i + 1] : 1.5 + i * 2.5, tt = ease((t - t0) / 0.45); if (tt <= 0) return;
      var yy = y + 300 + i * 170; g.globalAlpha = a * tt;
      g.save(); g.translate(x + 85, yy); g.scale(mola((t - t0) / 0.5), mola((t - t0) / 0.5)); txt(g, '✔', 0, 0, 70, 'sans-serif', '#1f7a2e'); g.restore();
      txt(g, q.rotulo, x + 140, yy, caber(g, q.rotulo, w - 170, 46, SCRIPT), SCRIPT, '#3b2a12', 'left');
    });
    g.globalAlpha = a; txt(g, '— os duendes do Polo Norte', W / 2, y + h - 80, 30, SCRIPT, 'rgba(122,75,18,.85)');
    g.restore();
  }
  /** Combinado do ano que vem: o papel chega, o combinado é escrito e o ✔ carimba no "Combinado?". */
  function mCombinado(g, t, p, nome) {
    var a = ease(t / 0.6), x = 80, w = W - 160, h = 720, y = 300 + (1 - a) * 60, q = p.comb || {}, tf = (p.tempos && p.tempos[0] != null ? p.tempos[0] : 0.3);
    g.save(); g.globalAlpha = a; papel(g, x, y, w, h, -0.012);
    txt(g, 'Combinado do Papai Noel', W / 2, y + 90, caber(g, 'Combinado do Papai Noel', w - 60, 50, TITULO), TITULO, '#7a1414');
    txt(g, 'com ' + nome + ', para o ano que vem', W / 2, y + 148, caber(g, 'com ' + nome + ', para o ano que vem', w - 60, 32, SCRIPT), SCRIPT, '#7a4b12');
    var r = q.rotulo || '', tm = caber(g, r, w - 80, 60, SCRIPT);
    escrever(g, r, W / 2, y + 330, tm, SCRIPT, '#9b1c1c', (t - tf - 1.6) / 1.6);
    // "Combinado?" vem antes do "Eu sei que você consegue!" (~1,9 s) e da folga do passo (1,3 s): o ✔ carimba aí
    var tc = p.fim != null && p.ini != null ? Math.max(tf + 3, (p.fim - p.ini) - 3.4) : tf + 4.6, k = (t - tc) / 0.5;
    if (k > 0) {
      g.save(); g.translate(W / 2, y + 520); g.scale(mola(k), mola(k)); g.rotate(-0.12);
      g.strokeStyle = '#1f7a2e'; g.lineWidth = 10; g.beginPath(); g.arc(0, 0, 92, 0, 6.283); g.stroke();
      txt(g, '✔', 0, 4, 110, 'sans-serif', '#1f7a2e'); g.restore();
      g.globalAlpha = a * ease(k); txt(g, 'Combinado!', W / 2, y + h - 70, 44, TITULO, '#1f7a2e');
    }
    g.restore();
    if (k > 0) brilhos(g, W / 2, y + 520, 260, t, 16);
  }
  /** Quem escreveu para o Papai Noel: cartão com o nome de quem mandou e um coração batendo. */
  function mRemetente(g, t, p, nome) {
    var a = ease(t / 0.6), x = 90, w = W - 180, h = 640, y = 330 + (1 - a) * 60, q = p.rem || {}, tf = (p.tempos && p.tempos[0] != null ? p.tempos[0] : 0.3);
    g.save(); g.globalAlpha = a; papel(g, x, y, w, h, 0.015);
    txt(g, 'Quem escreveu para o Papai Noel', W / 2, y + 86, caber(g, 'Quem escreveu para o Papai Noel', w - 60, 40, TITULO), TITULO, '#7a1414');
    var r = q.id === 'outra' ? 'Alguém que te ama muito' : (q.rotulo || ''), tm = caber(g, r, w - 80, 76, SCRIPT);
    g.globalAlpha = a * ease((t - tf - 1.8) / 0.5);
    txt(g, r, W / 2, y + 260, tm, SCRIPT, '#9b1c1c');
    var b = t > tf + 2 ? 1 + Math.abs(Math.sin((t - tf) * 3.2)) * 0.12 : ease((t - tf - 1.8) / 0.5);
    g.save(); g.translate(W / 2, y + 420); g.scale(b, b); txt(g, '❤', 0, 0, 120, 'sans-serif', '#d32f2f'); g.restore();
    g.globalAlpha = a * ease((t - tf - 3.2) / 0.5);
    txt(g, 'um abraço bem apertado para ' + nome, W / 2, y + h - 70, caber(g, 'um abraço bem apertado para ' + nome, w - 60, 34, SCRIPT), SCRIPT, '#3b2a12');
    g.restore();
  }
  /** Pedido de Natal em tela cheia: o presente é escrito enquanto a voz fala. */
  /** Pedido de Natal: o presente sai de dentro do saco do Papai Noel, com luz, estrelas e confete (pedido do dono, 26/11). */
  var CONFETE = []; for (var _c = 0; _c < 90; _c++) CONFETE.push([Math.random() * 6.283, 380 + Math.random() * 620, Math.random() * 6.283, 6 + Math.random() * 8, ['#e53935', '#f4c430', '#2fa84f', '#2f6fe0', '#ef5da8', '#ffffff'][_c % 6]]);
  function saco(g, cx, by, abre, balanca) {
    var w = 400, h = 330;
    g.save(); g.translate(cx, by); g.rotate(balanca);
    g.fillStyle = 'rgba(0,0,0,.35)'; g.beginPath(); g.ellipse(0, 6, w * 0.48, 26, 0, 0, 6.283); g.fill();   // sombra
    var gr = g.createLinearGradient(-w / 2, -h, w / 2, 0); gr.addColorStop(0, '#d32f2f'); gr.addColorStop(0.55, '#b71c1c'); gr.addColorStop(1, '#7f1010');
    g.fillStyle = gr; g.strokeStyle = '#4a0a0a'; g.lineWidth = 6;
    var bocaW = 110 + 120 * abre;
    g.beginPath(); g.moveTo(-bocaW / 2, -h);
    g.bezierCurveTo(-w * 0.62, -h * 0.75, -w * 0.6, -h * 0.05, -w * 0.36, 0);
    g.lineTo(w * 0.36, 0);
    g.bezierCurveTo(w * 0.6, -h * 0.05, w * 0.62, -h * 0.75, bocaW / 2, -h);
    g.closePath(); g.fill(); g.stroke();
    g.strokeStyle = 'rgba(255,255,255,.18)'; g.lineWidth = 10; g.beginPath(); g.moveTo(-w * 0.32, -h * 0.75); g.quadraticCurveTo(-w * 0.42, -h * 0.35, -w * 0.25, -h * 0.1); g.stroke();   // brilho do veludo
    // boca: fechada com cordão dourado; aberta mostra o escuro de dentro
    if (abre > 0.05) { g.fillStyle = '#3a0606'; g.beginPath(); g.ellipse(0, -h, bocaW / 2, 22 * abre + 4, 0, 0, 6.283); g.fill(); g.strokeStyle = '#4a0a0a'; g.lineWidth = 5; g.stroke(); }
    g.strokeStyle = '#e3b23c'; g.lineWidth = 9; g.beginPath(); g.moveTo(-bocaW / 2 - 6, -h + 34); g.quadraticCurveTo(0, -h + 46, bocaW / 2 + 6, -h + 34); g.stroke();   // cordão
    if (abre < 0.3) { g.fillStyle = '#e3b23c'; g.beginPath(); g.arc(-18, -h + 42, 11, 0, 6.283); g.arc(18, -h + 42, 11, 0, 6.283); g.fill(); }   // laço
    g.fillStyle = '#e3b23c'; g.font = '800 34px "Baloo 2", system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('★ P N ★', 0, -h * 0.42);
    g.restore();
  }
  function mPresente(g, t, c, tf, desenho) {
    var cx = W / 2, t0 = tf + 0.3, base = 1150;
    var a = ease(t / 0.6);
    g.save(); g.globalAlpha = a;
    txt(g, 'Pedido de Natal', cx, 150, 62, TITULO, '#ffe9a8', 'center', true);
    txt(g, 'do saco do Papai Noel', cx, 210, 32, SCRIPT, '#ffffff', 'center', true);
    g.restore();
    var chega = ease(t / 0.7), by = base + (1 - chega) * 500;
    var balanca = t > t0 && t < t0 + 0.9 ? Math.sin((t - t0) * 28) * 0.07 * (1 - (t - t0) / 0.9) : 0;
    var abre = ease((t - t0 - 0.7) / 0.4);
    var sobe = t - t0 - 0.9;   // o presente sai do saco
    // luz atrás do presente
    if (sobe > 0 && desenho) {
      var la = ease(sobe / 0.6), gy = 600;
      g.save(); g.translate(cx, gy); g.rotate(t * 0.35); g.globalAlpha = 0.35 * la;
      for (var r = 0; r < 14; r++) { g.rotate(Math.PI / 7); var rg = g.createLinearGradient(0, 0, 0, -620); rg.addColorStop(0, 'rgba(255,236,160,.95)'); rg.addColorStop(1, 'rgba(255,236,160,0)'); g.fillStyle = rg; g.beginPath(); g.moveTo(-22, 0); g.lineTo(22, 0); g.lineTo(70, -620); g.lineTo(-70, -620); g.fill(); }
      g.restore();
      var glow = g.createRadialGradient(cx, gy, 20, cx, gy, 300); glow.addColorStop(0, 'rgba(255,240,180,' + 0.75 * la + ')'); glow.addColorStop(1, 'rgba(255,240,180,0)');
      g.fillStyle = glow; g.fillRect(0, 250, W, 720);
    }
    // presente subindo (atrás da frente do saco enquanto ainda está dentro)
    if (sobe > 0) {
      var k = Math.min(1, sobe / 0.75), yy = 900 - 300 * ease(k) - Math.sin(Math.min(1, sobe / 0.75) * Math.PI) * 60, esc = 0.35 + 0.65 * mola(sobe / 0.85), lado = 360 * esc;
      var flutua = sobe > 1 ? Math.sin(t * 2.2) * 10 : 0;
      g.save();
      if (k < 0.5) { g.beginPath(); g.rect(0, 0, W, by - 330 + 6); g.clip(); }
      g.translate(cx, yy + flutua); g.rotate(Math.sin(t * 1.8) * 0.05);
      if (desenho) g.drawImage(desenho, -lado / 2, -lado / 2, lado, lado);
      else { txt(g, '🎁', 0, 0, 220 * esc, 'sans-serif', '#fff'); }
      g.restore();
    }
    saco(g, cx, by, abre, balanca);
    if (sobe > 0.3) brilhos(g, cx, 600, 300, t, 26);
    // confete: estoura quando o presente chega ao alto
    var tc = sobe - 0.6;
    if (tc > 0 && tc < 3.2) {
      CONFETE.forEach(function (q) {
        var vx = Math.cos(q[0]) * q[1], vy = Math.sin(q[0]) * q[1] - 520;
        var x = cx + vx * tc, y = 600 + vy * tc + 520 * tc * tc, rot = q[2] + tc * 9;
        if (y > H + 20) return;
        g.save(); g.globalAlpha = Math.max(0, 1 - tc / 3.2); g.translate(x, y); g.rotate(rot); g.fillStyle = q[4]; g.fillRect(-q[3] / 2, -q[3] / 4, q[3], q[3] / 2); g.restore();
      });
    }
    // faixa com o nome do presente
    var pres = c.presente || 'Uma surpresa muito especial!', fy = 910;
    if (sobe > 1.0) {
      var fa = ease((sobe - 1.0) / 0.5), fw = 600;
      g.save(); g.globalAlpha = fa; g.translate(cx, fy); g.scale(0.85 + 0.15 * fa, 0.85 + 0.15 * fa);
      g.fillStyle = '#fdf6e3'; g.shadowColor = 'rgba(0,0,0,.45)'; g.shadowBlur = 24; g.beginPath();
      g.moveTo(-fw / 2, -46); g.lineTo(fw / 2, -46); g.lineTo(fw / 2 - 26, 0); g.lineTo(fw / 2, 46); g.lineTo(-fw / 2, 46); g.lineTo(-fw / 2 + 26, 0); g.closePath(); g.fill(); g.shadowBlur = 0;
      g.strokeStyle = '#c9971f'; g.lineWidth = 4; g.stroke();
      escrever(g, pres, 0, 2, caber(g, pres, fw - 90, 50, SCRIPT), SCRIPT, '#9b1c1c', (sobe - 1.3) / 1.2, 'rgba(255,200,80,.5)');
      g.restore();
    }
  }

  /* ───────── sobreposições nas cenas de vídeo ───────── */
  function ovConquistas(g, t, p, dados, tempos) {
    var a = ease(t / 0.6), itens = p.conq || [], w = 600, h = 120 + 70 * Math.max(1, itens.length), x = (W - w) / 2, y = 1240 - h + (1 - a) * 60;
    g.save(); g.globalAlpha = a; papel(g, x, y, w, h, 0.015);
    txt(g, 'Relatório dos duendes', W / 2, y + 52, 38, SCRIPT, '#7a4b12');
    if (!itens.length) { txt(g, 'Uma criança muito especial!', W / 2, y + 120, 40, SCRIPT, '#9b1c1c'); }
    itens.forEach(function (id, i) {
      var q = (dados.conquistas || []).filter(function (z) { return z.id === id; })[0]; if (!q) return;
      var t0 = tempos[i + 1] != null ? tempos[i + 1] : 1 + i * 2.5, tt = ease((t - t0) / 0.45); if (tt <= 0) return;
      g.globalAlpha = a * tt;
      txt(g, '✔', x + 52, y + 122 + i * 70, 40, 'sans-serif', '#1f7a2e');
      txt(g, q.rotulo, x + 92, y + 122 + i * 70, caber(g, q.rotulo, w - 130, 38, SCRIPT), SCRIPT, '#3b2a12', 'left');
    });
    g.restore();
  }
  function ovPresente(g, t, c) {
    var a = ease(t / 0.6), w = 560, h = 210, x = (W - w) / 2, y = 1010 + (1 - a) * 60;
    g.save(); g.globalAlpha = a; papel(g, x, y, w, h, -0.025);
    txt(g, 'Pedido de Natal', W / 2, y + 52, 34, SCRIPT, '#7a4b12');
    var tm = caber(g, c.presente, w - 70, 52, SCRIPT);
    escrever(g, c.presente, W / 2, y + 130, tm, SCRIPT, '#9b1c1c', (t - 1.4) / 1.4);
    g.restore();
  }
  /** Certificado oficial: borda de bengala doce, azevinho, faixa, assinatura, selo, Papai Noel e rena. */
  function ovCertificado(g, t, c, nome, tn) {
    var s = mola(t / 0.9) * 0.94, cx = W / 2, cy = 700, w = 640, h = 940;
    g.save(); g.fillStyle = 'rgba(8,16,34,' + 0.55 * ease(t / 0.6) + ')'; g.fillRect(0, 0, W, H);
    g.translate(cx, cy); g.scale(s, s); g.rotate(-0.05 + 0.05 * ease(t / 0.9)); g.translate(-cx, -cy);
    var x = cx - w / 2, y = cy - h / 2;
    g.shadowColor = 'rgba(0,0,0,.55)'; g.shadowBlur = 40; g.fillStyle = '#fff'; g.fillRect(x, y, w, h); g.shadowBlur = 0;
    bengala(g, x, y, w, h, 26);
    g.fillStyle = papelGr(g, x + 26, y + 26, w - 52, h - 52); g.fillRect(x + 46, y + 46, w - 92, h - 92);
    enfeite(g, 'azevinho', x + 70, y + 70, 120, 0); enfeite(g, 'azevinho', x + w - 70, y + 70, 120, 0, true);
    txt(g, 'Polo Norte', cx, y + 92, 30, SCRIPT, '#a8741a');
    txt(g, 'Certificado Oficial', cx, y + 150, 54, TITULO, '#b71c1c');
    var fy = y + 222, fw = 470;   // faixa verde
    g.fillStyle = '#2e7d32'; g.beginPath(); g.moveTo(cx - fw / 2 - 30, fy - 28); g.lineTo(cx - fw / 2, fy); g.lineTo(cx - fw / 2 - 30, fy + 28); g.lineTo(cx - fw / 2 + 20, fy + 28); g.lineTo(cx - fw / 2 + 20, fy - 28); g.fill();
    g.beginPath(); g.moveTo(cx + fw / 2 + 30, fy - 28); g.lineTo(cx + fw / 2, fy); g.lineTo(cx + fw / 2 + 30, fy + 28); g.lineTo(cx + fw / 2 - 20, fy + 28); g.lineTo(cx + fw / 2 - 20, fy - 28); g.fill();
    g.fillStyle = '#388e3c'; g.fillRect(cx - fw / 2, fy - 30, fw, 60);
    txt(g, 'Lista dos Bem-Comportados', cx, fy + 2, 32, TITULO, '#ffffff');
    txt(g, 'O Papai Noel certifica que', cx, y + 310, 32, SCRIPT, '#3b2a12');
    txt(g, nome, cx, y + 395, caber(g, nome, w - 130, 100, SCRIPT), SCRIPT, '#b71c1c');
    g.strokeStyle = 'rgba(168,116,26,.6)'; g.lineWidth = 2; g.beginPath(); g.moveTo(cx - 200, y + 450); g.lineTo(cx + 200, y + 450); g.stroke();
    var l1 = c.genero === 'f' ? 'é uma menina muito bem-comportada' : 'é um menino muito bem-comportado';
    txt(g, l1, cx, y + 495, caber(g, l1, w - 120, 32, SCRIPT), SCRIPT, '#3b2a12');
    var ul = 'e está na lista do Natal de ' + new Date().getFullYear() + '!'; txt(g, ul, cx, y + 540, caber(g, ul, w - 120, 30, SCRIPT), SCRIPT, '#3b2a12');
    txt(g, 'Papai Noel', cx - 140, y + 640, 40, '700 "Baloo 2", system-ui, sans-serif', '#1d3a8a');   // assinatura
    g.strokeStyle = '#7a4b12'; g.lineWidth = 2; g.beginPath(); g.moveTo(cx - 240, y + 670); g.lineTo(cx - 40, y + 670); g.stroke();
    txt(g, 'assinatura', cx - 140, y + 692, 22, SCRIPT, '#7a4b12');
    var sx = cx + 150, sy = y + 650, r = 78;   // selo com fitas
    g.fillStyle = '#c62828'; g.beginPath(); g.moveTo(sx - 30, sy + 50); g.lineTo(sx - 48, sy + 120); g.lineTo(sx - 22, sy + 104); g.lineTo(sx - 8, sy + 124); g.lineTo(sx - 6, sy + 54); g.fill();
    g.beginPath(); g.moveTo(sx + 30, sy + 50); g.lineTo(sx + 48, sy + 120); g.lineTo(sx + 22, sy + 104); g.lineTo(sx + 8, sy + 124); g.lineTo(sx + 6, sy + 54); g.fill();
    var gr = g.createRadialGradient(sx - 20, sy - 25, 8, sx, sy, r); gr.addColorStop(0, '#fff1b8'); gr.addColorStop(0.55, '#e3b23c'); gr.addColorStop(1, '#a8741a');
    g.beginPath(); for (var i = 0; i < 40; i++) { var rr = i % 2 ? r : r - 9, an = i * Math.PI / 20; g.lineTo(sx + Math.cos(an) * rr, sy + Math.sin(an) * rr); }
    g.closePath(); g.fillStyle = gr; g.shadowColor = 'rgba(255,210,90,.9)'; g.shadowBlur = 24; g.fill(); g.shadowBlur = 0;
    txt(g, '★', sx, sy - 24, 26, 'sans-serif', '#7a1414'); txt(g, 'APROVADO', sx, sy + 4, 22, TITULO, '#5a1a0a'); txt(g, String(new Date().getFullYear()), sx, sy + 28, 20, TITULO, '#7a1414');
    var pula = Math.abs(Math.sin(t * 2.4)) * 10;   // Papai Noel e rena no pé do certificado
    enfeite(g, 'papai-noel', x + 120, y + h - 120 - pula, 230, -0.04);
    enfeite(g, 'rena', x + w - 115, y + h - 110 - pula * 0.6, 210, 0.04, true);
    enfeite(g, 'presentes', cx, y + h - 92, 140, 0);
    g.restore();
    if (t > 0.6) brilhos(g, cx, cy, 420, t, 30);
    if (tn != null && t > tn) {   // "Feliz Natal, {nome}!" no alto
      g.save(); g.globalAlpha = ease((t - tn) / 0.5);
      txt(g, 'Feliz Natal,', cx, 62, 44, SCRIPT, '#ffe9a8', 'center', true);
      txt(g, nome + '!', cx, 120, caber(g, nome + '!', W - 80, 72, SCRIPT), SCRIPT, '#ffffff', 'center', true);
      g.restore();
    }
  }

  /** Recadinho: o nome entra escrito, grande, quando o Papai Noel diz o nome (tela congelada e escurecida). */
  function ovFeliz(g, t, nome, tn) {
    var cx = W / 2;
    g.save(); g.fillStyle = 'rgba(8,16,34,' + 0.45 * ease(t / 0.6) + ')'; g.fillRect(0, 0, W, H);
    g.globalAlpha = ease(t / 0.6);
    txt(g, 'Feliz Natal,', cx, H / 2 - 70, 64, SCRIPT, '#ffe9a8', 'center', true);
    if (t > tn - 0.1) { g.globalAlpha = ease((t - tn + 0.1) / 0.4); txt(g, nome + '!', cx, H / 2 + 30, caber(g, nome + '!', W - 80, 110, TITULO), TITULO, '#ffffff', 'center', true); }
    g.restore();
    if (t > tn) brilhos(g, cx, H / 2, 380, t, 24);
  }

  /* ───────── música (caixinha de música, "Noite Feliz", domínio público) ───────── */
  var MELODIA = [[67, 1.5], [69, .5], [67, 1], [64, 3], [67, 1.5], [69, .5], [67, 1], [64, 3], [74, 2], [74, 1], [71, 3], [72, 2], [72, 1], [67, 3],
    [69, 2], [69, 1], [72, 1.5], [71, .5], [69, 1], [67, 1.5], [69, .5], [67, 1], [64, 3], [69, 2], [69, 1], [72, 1.5], [71, .5], [69, 1],
    [67, 1.5], [69, .5], [67, 1], [64, 3], [74, 2], [74, 1], [77, 1.5], [74, .5], [71, 1], [72, 3], [76, 3], [72, 1], [67, 1], [64, 1], [67, 1.5], [65, .5], [62, 1], [60, 6]];
  function musica(ctx, destino, t0, dur) {
    var bpm = 0.42, t = t0, ganho = ctx.createGain(); ganho.gain.value = 0.035; ganho.connect(destino);
    while (t < t0 + dur) {
      for (var i = 0; i < MELODIA.length && t < t0 + dur; i++) {
        var f = 440 * Math.pow(2, (MELODIA[i][0] - 69) / 12), o = ctx.createOscillator(), e = ctx.createGain();
        o.type = 'sine'; o.frequency.value = f * 2; e.gain.setValueAtTime(0, t); e.gain.linearRampToValueAtTime(1, t + 0.01); e.gain.exponentialRampToValueAtTime(0.001, t + 1.6);
        o.connect(e); e.connect(ganho); o.start(t); o.stop(t + 1.7); t += MELODIA[i][1] * bpm;
      }
      t += 1.2;
    }
    return ganho;
  }
  /** Efeito de "magia" (sininhos) quando o nome aparece. */
  function sininho(ctx, destino, t) {
    [1568, 2093, 2637, 3136].forEach(function (f, i) {
      var o = ctx.createOscillator(), e = ctx.createGain(), q = t + i * 0.07;
      o.type = 'sine'; o.frequency.value = f; e.gain.setValueAtTime(0, q); e.gain.linearRampToValueAtTime(0.05, q + 0.01); e.gain.exponentialRampToValueAtTime(0.0005, q + 1.2);
      o.connect(e); e.connect(destino); o.start(q); o.stop(q + 1.3);
    });
  }

  /* ───────── player ───────── */
  function criar(pai, op) {
    var dados = op.dados, c = op.crianca, C = cfg(dados);
    if (c && c.presente_modo === 'surpresa') { c = Object.assign({}, c, { brinquedo: 'surpresa', cor: null, presente: 'É segredo! 🤫' }); }
    // Camadas: os vídeos do Papai Noel tocam como VÍDEO na tela (o aparelho decodifica com folga, com o som
    // sincronizado); o canvas só desenha as cenas animadas (carta, livro, lista, presente, certificado).
    // O gerador do servidor (op.render) desenha tudo no canvas, quadro a quadro, como antes.
    var K = op.render ? 1 : qualidade();
    var CAM = 'position:absolute;left:0;top:0;width:100%;height:100%;';
    if (window.getComputedStyle && getComputedStyle(pai).position === 'static') pai.style.position = 'relative';
    var camada = document.createElement('div'); camada.className = 'rn2-camadas'; camada.style.cssText = CAM + 'overflow:hidden;background:#0b1830;border-radius:inherit';
    pai.insertBefore(camada, pai.firstChild);
    var cv = document.createElement('canvas'); cv.width = Math.round(W * K); cv.height = Math.round(H * K); cv.className = 'rn2-canvas';
    cv.style.cssText = CAM + 'display:block'; camada.appendChild(cv);
    // Ao vivo: UM <video> sempre visível. O iPhone não toca vídeo escondido nem deixa um vídeo começar sem toque;
    // este começa no toque do play e só troca de cena (a cena já está na memória, a troca é instantânea).
    var tela = null;
    if (!op.render) {
      tela = document.createElement('video');
      tela.muted = true; tela.defaultMuted = true; tela.playsInline = true; tela.setAttribute('playsinline', ''); tela.setAttribute('webkit-playsinline', '');
      tela.setAttribute('muted', ''); tela.preload = 'auto'; tela.disableRemotePlayback = true;
      tela.style.cssText = CAM + 'object-fit:cover;background:#0b1830'; camada.insertBefore(tela, cv);
    }
    var clarao = document.createElement('div'); clarao.style.cssText = CAM + 'pointer-events:none;opacity:0'; camada.appendChild(clarao);
    if (op.previa && !op.render) {   // marca d'água da prévia por cima de tudo (vídeo e desenho)
      var mk = document.createElement('div'), svg = "<svg xmlns='http://www.w3.org/2000/svg' width='220' height='160'><text x='20' y='95' transform='rotate(-28 110 80)' font-family='sans-serif' font-weight='700' font-size='34' fill='white' fill-opacity='.16'>PRÉVIA</text></svg>";
      mk.style.cssText = CAM + 'pointer-events:none;background-image:url("data:image/svg+xml,' + encodeURIComponent(svg) + '")'; camada.appendChild(mk);
    }
    var g = cv.getContext('2d');
    var ctx = new (window.AudioContext || window.webkitAudioContext)();
    var saida = ctx.createGain(); saida.connect(ctx.destination);
    var neve = new Neve(op.render ? 70 : 45);
    var E = { tocando: false, passos: [], videos: {}, buf: {}, foto: null, nomeTela: c.nome, previa: !!op.previa, fim: 0 };

    function poster(msg) {
      g.setTransform(K, 0, 0, K, 0, 0);
      g.fillStyle = '#0b1830'; g.fillRect(0, 0, W, H);
      var im = E.posterImg; if (im && im.width) { g.globalAlpha = 0.6; cover(g, im, im.width, im.height); g.globalAlpha = 1; }
      var gr = g.createLinearGradient(0, 0, 0, 330); gr.addColorStop(0, 'rgba(0,0,0,.55)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, W, 330);
      txt(g, 'Um recado do Polo Norte', W / 2, 110, 44, TITULO, '#ffe9a8', 'center', true);
      txt(g, 'para ' + E.nomeTela, W / 2, 185, caber(g, 'para ' + E.nomeTela, W - 80, 76, SCRIPT), SCRIPT, '#ffffff', 'center', true);
      if (msg) txt(g, msg, W / 2, H - 120, 30, 'sans-serif', '#ffffff', 'center', true);
    }

    var pronto = Promise.all([
      carregarNomes(dados),
      document.fonts && document.fonts.load ? Promise.all([document.fonts.load('600 80px "Baloo 2"'), document.fonts.load('800 40px "Baloo 2"')]).catch(function () {}) : null,
    ]).then(function (r) {
      var s = nomeComVoz(c.nome, r[0] || []);
      E.temVoz = !!s; E.nomeTela = falado(c.nome, s);
      E.passos = roteiro(c, dados, s, E.previa, op.curto);
      var vs = {}, fs = {};
      E.passos.forEach(function (p) { if (p.v) vs[p.v] = 1; if (p.cena) fs['cena:' + p.v] = 1; (p.falas || []).forEach(function (f) { fs[f.f || f] = 1; }); });
      // ordem do roteiro: o 1º vídeo começa a baixar antes dos outros
      if (op.render) Object.keys(vs).forEach(function (k) {
        video(C.cenas + k + '.mp4').then(function (v) { E.videos[k] = v; v.style.cssText = CAM + 'object-fit:cover;opacity:0'; camada.insertBefore(v, cv); });
      });
      else {   // cenas baixadas para a memória na ordem do roteiro (a 1ª antes de liberar o play)
        E.cenaUrl = {}; var fila = Promise.resolve(), ordem = [];
        E.passos.forEach(function (p) { if (p.v && ordem.indexOf(p.v) < 0) ordem.push(p.v); });
        ordem.forEach(function (k, n) {
          E.cenaUrl[k] = u(C.cenas + k + '.mp4');
          fila = fila.then(function () {
            return fetch(E.cenaUrl[k]).then(function (r) { return r.ok ? r.blob() : null; })
              .then(function (b) { if (b && b.size) E.cenaUrl[k] = URL.createObjectURL(b); }).catch(function () {});
          });
          if (n === 0) E.primeiraCena = fila;
        });
      }
      return imagem(C.cenas + E.passos[0].v + '.jpg').then(function (im) {
        E.posterImg = im; poster('Preparando a magia...');
        return Promise.all([
          E.primeiraCena || null,
          op.render ? Promise.all(Object.keys(E.videos).map(function (k) { return E.videos[k].pronto; })) : null,
          Promise.all(Object.keys(fs).map(function (f) {
            var url = f.indexOf('cena:') === 0 ? C.cenas + 'audio/' + f.slice(5) + '.mp3' : C.voz + f + '.mp3';
            if (f.indexOf('nome/') === 0) url += '?v=' + (GRAVANDO ? Date.now() : VOZ_NOME_V);
            return audio(ctx, url).then(function (b) { return !b && GRAVANDO && f.indexOf('nome/') === 0 ? audio(ctx, url + 'b') : b; })
              .then(function (b) { E.buf[f] = b; if (!b && GRAVANDO && f.indexOf('nome/') === 0) faltou = 'audio do nome'; });
          })),
          imagemCerta(c.foto, 'a foto da crianca').then(function (f) { E.foto = f; }),
          Promise.all(['papai-noel', 'rena', 'azevinho', 'treno', 'presentes', 'estrela'].map(function (k) { return imagem((C.deco || '/media/recado/deco/') + k + '.png').then(function (im) { DECO[k] = im; }); })),
          imagemCerta(c.brinquedo ? (C.presentes || '/media/recado/presentes/') + c.brinquedo + '.png' : null, 'o desenho do presente').then(function (im) { E.desenho = im ? pintar(im, c.cor) : null; }),
        ]);
      }).then(function () { poster(''); E.prontoOk = true; });
    });

    /** Calcula início/fim de cada passo e agenda o som. */
    function agendar(t0) {
      var t = 0.25, ultimoVideo = null;
      E.passos.forEach(function (p) {
        var v = p.v ? E.videos[p.v] : null, dv = v && v.duration && isFinite(v.duration) ? v.duration : ((E.durCena && E.durCena[p.v]) || 6);
        p.ini = t; p.tempos = []; p.fundo = p.v || ultimoVideo;
        if (p.v) ultimoVideo = p.v;
        if (p.cena) {
          var b = E.buf['cena:' + p.v];
          if (b && !E.semSom) { var sc = ctx.createBufferSource(); sc.buffer = b; sc.connect(saida); sc.start(t0 + t); }
          p.dur = dv; p.rate = 1;
        } else if (p.mudo) {   // só imagem (a música segue); duração fixa
          p.dur = p.dur || dv; p.rate = 1;
        } else {
          var tt = t, primeira = true;
          (p.falas || []).forEach(function (x) {
            var f = x.f || x, bb = E.buf[f], ehNome = /^(nome\/|falas\/querid)/.test(f);
            tt += x.antes != null ? x.antes : (primeira ? (p.antes || 0.3) : 0.2);
            if (x.min != null) tt = Math.max(tt, t + x.min);
            primeira = false;
            p.tempos.push(bb || ehNome ? tt - t : null);
            if (!bb) { if (ehNome) tt += 0.9; return; }   // sem a voz do nome: o nome ainda aparece escrito
            if (!E.semSom) {
              var src = ctx.createBufferSource(); src.buffer = bb; src.connect(saida); src.start(t0 + tt);
              if (ehNome) sininho(ctx, saida, t0 + tt - 0.05);
            }
            tt += bb.duration;
          });
          p.dur = Math.max(p.min || 0, p.motion || p.congelar ? 0 : dv, tt - t + (p.depois || 0.5));
          p.rate = p.motion || p.congelar ? 1 : Math.max(0.6, Math.min(1, dv / p.dur));
        }
        t += p.dur; p.fim = t;
        if (E.previa && p.fimPrevia) E.fim = t;
      });
      if (!E.previa || !E.fim) E.fim = t;
      E.musica = E.semSom ? null : musica(ctx, saida, t0, E.fim + 0.5);
    }
    /** Momento em que a voz diz o nome (índice da fala no passo); sem voz, um pouco depois do início. */
    function tNome(p, i) { var x = p.tempos && p.tempos[i]; return x != null ? x : (p.antes || 0.3) + 0.4; }

    function relogio() { return E.semSom ? performance.now() / 1000 : ctx.currentTime; }
    var atual = -1, ultimo = 0;

    /** Gerador do servidor e conferência: acha o passo do segundo atual e desenha. */
    function quadro() {
      if (!E.tocando) return;
      var agora = relogio() - E.t0, dt = Math.min(0.05, Math.max(0, agora - ultimo)); ultimo = agora;
      var i = 0; while (i < E.passos.length - 1 && agora >= E.passos[i].fim) i++;
      var p = E.passos[i], tp = agora - p.ini, v = p.v ? E.videos[p.v] : null;
      if (i !== atual) {
        var ant = E.passos[atual]; if (ant && ant.v && E.videos[ant.v] && ant.v !== p.v) E.videos[ant.v].pause();
        atual = i;
        if (v && !p.congelar) { try { v.currentTime = 0; v.playbackRate = p.rate || 1; } catch (e) {} v.play().catch(function () {}); }
        if (v && p.congelar) v.pause();
        E.fundoBorrado = (p.motion || p.congelar) ? borrar(p.congelar ? v : (p.fundo ? E.videos[p.fundo] : null), p.congelar ? 10 : 14) : null;
      }
      desenhar(p, i, tp, agora, dt, v);
      if (E.unico) return;
      if (agora >= E.fim) { parar(true); return; }
      requestAnimationFrame(quadro);
    }
    /** Desenha um quadro do passo p (tp = segundos dentro do passo). */
    function desenhar(p, i, tp, agora, dt, v) {
      g.setTransform(K, 0, 0, K, 0, 0);
      g.fillStyle = '#081426'; g.fillRect(0, 0, W, H);
      if (p.motion) {
        noite(g, agora, E.fundoBorrado);
        if (p.motion === 'envelope') mEnvelope(g, tp, E.nomeTela, tNome(p, 1));
        if (p.motion === 'carta') mCarta(g, tp, E.nomeTela, tNome(p, 1));
        if (p.motion === 'livro') mLivro(g, tp, c, E.nomeTela, E.foto, tNome(p, 1), p.tempos[3] != null ? p.tempos[3] : tNome(p, 1) + 1.6);
        if (p.motion === 'lista') mLista(g, tp, p, dados);
        if (p.motion === 'presente') mPresente(g, tp, c, tNome(p, 0), E.desenho);
        if (p.motion === 'combinado') mCombinado(g, tp, p, E.nomeTela);
        if (p.motion === 'remetente') mRemetente(g, tp, p, E.nomeTela);
      } else if (p.congelar && E.fundoBorrado) {
        g.drawImage(E.fundoBorrado, 0, 0, W, H);
      } else if (v && v.videoWidth) {
        cover(g, v, v.videoWidth, v.videoHeight);
      }
      if (!p.motion && (p.congelar || (v && v.videoWidth))) { var vg = g.createRadialGradient(W / 2, H / 2, H * 0.3, W / 2, H / 2, H * 0.75); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,.45)'); g.fillStyle = vg; g.fillRect(0, 0, W, H); }
      neve.desenhar(g, agora, dt);
      if (p.ov === 'conquistas') ovConquistas(g, tp, p, dados, p.tempos || []);
      if (p.ov === 'presente') ovPresente(g, tp - tNome(p, 0), c);
      if (p.ov === 'feliz') ovFeliz(g, tp, E.nomeTela, p.tempos && p.tempos[1] != null ? p.tempos[1] : 1);
      if (p.ov === 'certificado') ovCertificado(g, tp, c, E.nomeTela, p.tempos[2] != null ? p.tempos[2] : (p.tempos[1] != null ? p.tempos[1] + 1 : 4));
      if (E.aoVivo) return;   // ao vivo: clarão e marca d'água são camadas da página (CSS)
      if (i > 0 && tp < 0.45) { g.fillStyle = 'rgba(255,236,190,' + 0.55 * (1 - tp / 0.45) + ')'; g.fillRect(0, 0, W, H); }
      if (i === 0 && tp < 0.6) { g.fillStyle = 'rgba(0,0,0,' + (1 - tp / 0.6) + ')'; g.fillRect(0, 0, W, H); }
      if (E.previa) {
        g.save(); g.globalAlpha = 0.14; g.translate(W / 2, H / 2); g.rotate(-0.5);
        for (var yy = -3; yy <= 3; yy++) for (var xx = -1; xx <= 1; xx++) txt(g, 'PRÉVIA', xx * 330, yy * 230, 60, 'sans-serif', '#ffffff');
        g.restore();
      }
    }

    /* ───────── motor AO VIVO (celular, TV) ─────────
     * Cada passo começa quando o anterior acaba (não por um relógio fixo): vídeo do Papai Noel acaba no 'ended';
     * se a rede engasga ('waiting'), o som PAUSA junto (ctx.suspend) e volta no 'playing' — voz e boca nunca
     * se separam. Cenas animadas correm no relógio do áudio, a ~30 quadros/s. */
    var L = { gen: 0, raf: 0, fontes: [], atual: null, med: 0, nmed: 0 };
    function mostrarVideo(v) {
      Object.keys(E.videos).forEach(function (k) { var x = E.videos[k]; x.style.opacity = x === v ? '1' : '0'; if (x !== v && !x.paused) x.pause(); });
    }
    function piscar(primeiro) {
      clarao.style.transition = 'none'; clarao.style.background = primeiro ? '#000' : 'rgba(255,236,190,.55)'; clarao.style.opacity = '1';
      void clarao.offsetWidth; clarao.style.transition = 'opacity ' + (primeiro ? 0.6 : 0.45) + 's ease-out'; clarao.style.opacity = '0';
    }
    function tocarBuf(f, quando) {
      var b = E.buf[f]; if (!b) return;
      var s = ctx.createBufferSource(); s.buffer = b; s.connect(saida); s.start(Math.max(quando, ctx.currentTime)); L.fontes.push(s);
    }
    /** O iPhone só baixa vídeo que já começou a tocar: o próximo vídeo do roteiro é "aquecido" em silêncio. */
    function aquecer(i) {
      for (var j = i; j < E.passos.length; j++) {
        var q = E.passos[j];
        if (q.v && !q.motion && !q.congelar) {
          var v = E.videos[q.v];
          if (v && !v.aquecido && v !== L.atual) {
            v.aquecido = true; var pr = v.play();
            if (pr && pr.then) pr.then(function () { if (L.atual !== v) { v.pause(); try { v.currentTime = 0; } catch (e) {} } }).catch(function () {});
          }
          return;
        }
      }
    }
    /** Mede o desenho: se passar de ~22 ms por quadro, desenha em resolução menor dali em diante. */
    function medir(ms) {
      L.med = L.med * 0.9 + ms * 0.1; L.nmed++;
      if (L.nmed > 20 && L.med > 22 && K > 0.45) { K = Math.max(0.45, K - 0.15); cv.width = Math.round(W * K); cv.height = Math.round(H * K); L.nmed = 0; L.med = 0; }
    }
    function rodar(i) {
      if (!E.tocando) return;
      var ant = E.passos[i - 1];
      if (i >= E.passos.length || (E.previa && ant && ant.fimPrevia)) { parar(true); return; }
      var p = E.passos[i], gen = ++L.gen; L.i = i;
      cancelAnimationFrame(L.raf);
      var proximo = function () { if (gen === L.gen) rodar(i + 1); };
      piscar(i === 0);
      if (p.v && !p.motion && !p.congelar) {
        var v = tela;
        if (!v) { proximo(); return; }
        L.atual = v; cv.style.visibility = 'hidden';
        if (v.getAttribute('data-cena') !== p.v) { v.poster = u(C.cenas + p.v + '.jpg'); v.src = E.cenaUrl[p.v]; v.setAttribute('data-cena', p.v); }
        else { try { if (v.currentTime > 0.05) v.currentTime = 0; } catch (e) {} }
        var comecou = false, fimDur = p.mudo ? (p.dur || 1.4) : null, limite = Date.now() + 9000;
        v.onplaying = function () {
          if (gen !== L.gen) return;
          if (!comecou) { comecou = true; if (p.cena) tocarBuf('cena:' + p.v, ctx.currentTime + 0.03); }
          if (ctx.state === 'suspended') ctx.resume();
        };
        v.onwaiting = function () { if (gen === L.gen && comecou && ctx.state === 'running') ctx.suspend(); };
        v.onended = function () { if (gen === L.gen) proximo(); };
        var pr = v.play(); if (pr && pr.catch) pr.catch(function () {});
        if (!v.paused && v.readyState > 2) v.onplaying();
        var vigia = function () {
          if (gen !== L.gen || !E.tocando) return;
          if (fimDur != null && comecou && v.currentTime >= fimDur) { v.pause(); proximo(); return; }
          if (!comecou && Date.now() > limite) { proximo(); return; }   // vídeo que não anda (rede ruim): segue o roteiro
          L.raf = requestAnimationFrame(vigia);
        };
        L.raf = requestAnimationFrame(vigia);
      } else {
        var fv = tela || (p.congelar ? E.videos[p.v] : (p.fundo ? E.videos[p.fundo] : null));   // a tela guarda o último quadro
        if (fv && !fv.paused) fv.pause();
        E.fundoBorrado = borrar(fv, p.congelar ? 10 : 14);
        if (ctx.state === 'suspended') ctx.resume();
        var ini = ctx.currentTime + 0.02, ult = -1;
        (p.falas || []).forEach(function (x, k) {
          var f = x.f || x, tk = p.tempos[k];
          if (!E.buf[f] || tk == null) return;
          tocarBuf(f, ini + tk);
          if (/^(nome\/|falas\/querid)/.test(f)) sininho(ctx, saida, ini + tk - 0.05);
        });
        var laco = function () {
          if (gen !== L.gen || !E.tocando) return;
          var tp = ctx.currentTime - ini;
          if (tp >= p.dur) { proximo(); return; }
          if (ult < 0 || tp - ult >= 1 / 31) {
            var t0 = performance.now(); desenhar(p, i, Math.max(0, tp), p.ini + Math.max(0, tp), ult < 0 ? 0 : Math.min(0.05, tp - ult), fv); ult = tp;
            if (ult >= 0) cv.style.visibility = 'visible';
            medir(performance.now() - t0);
          }
          L.raf = requestAnimationFrame(laco);
        };
        L.raf = requestAnimationFrame(laco);
        L.atual = null; setTimeout(function () { if (gen === L.gen) mostrarVideo(null); }, 120);
      }
      aquecer(i + 1);
    }

    function parar(acabou) {
      var tocava = E.tocando;
      E.tocando = false; L.gen++; cancelAnimationFrame(L.raf);
      Object.keys(E.videos).forEach(function (k) { E.videos[k].pause(); }); if (tela) tela.pause();
      L.fontes.forEach(function (s) { try { s.stop(); } catch (e) {} }); L.fontes = [];
      if (E.musica) { try { E.musica.gain.setTargetAtTime(0, ctx.currentTime, 0.3); } catch (e) {} }
      E.musica = null;
      if (ctx.state === 'suspended') ctx.resume();
      if (E.silencio) setTimeout(function () { if (!E.tocando) E.silencio.pause(); }, 800);
      if (acabou && tocava) { if (E.previa) { if (op.aoFimPrevia) op.aoFimPrevia(); } else if (op.aoFim) op.aoFim(); }
    }
    /** Dentro do toque: som como MÍDIA (toca no silencioso do iPhone), Web Audio destravado, vídeos liberados. */
    function liberarSom() {
      try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) {}
      try { if (!E.silencio) { E.silencio = new Audio(SILENCIO); E.silencio.loop = true; E.silencio.setAttribute('playsinline', ''); } var a = E.silencio.play(); if (a && a.catch) a.catch(function () {}); } catch (e) {}
      try { ctx.resume(); } catch (e) {}
      try { var b = ctx.createBuffer(1, 1, 22050), s = ctx.createBufferSource(); s.buffer = b; s.connect(ctx.destination); s.start(0); } catch (e) {}
      // iPhone em economia de energia só deixa tocar vídeo que recebeu um toque: libera todos agora.
      Object.keys(E.videos).forEach(function (k) {
        var v = E.videos[k]; if (v.liberado) return; v.liberado = true;
        var pr = v.play(); if (pr && pr.then) pr.then(function () { if (L.atual !== v) { v.pause(); try { v.currentTime = 0; } catch (e) {} } }).catch(function () {});
      });
    }
    /** Tudo dentro do toque (o 1º vídeo precisa começar no próprio toque, no iPhone). */
    function tocar() {
      liberarSom();
      if (E.prontoOk) { comecar(); return Promise.resolve(); }
      return pronto.then(comecar);
    }
    function comecar() {
      {
        if (E.tocando) return;
        if (!E.agendado) { E.semSom = true; agendar(0); E.agendado = true; }
        E.semSom = false; E.aoVivo = true; E.tocando = true;
        cv.width = Math.round(W * K); cv.height = Math.round(H * K);
        E.musica = musica(ctx, saida, ctx.currentTime + 0.1, (E.fim || 100) + 40);
        rodar(0);
      }
    }
    return pronto.then(function () {
      /** Teste: desenha o quadro do segundo t, sem som (para conferir as cenas animadas). */
      var quadroEm = function (t) {
        if (!E.agendado) { E.semSom = true; agendar(0); E.agendado = true; }
        E.t0 = relogio() - t; E.unico = E.tocando = true; atual = -1; ultimo = t; quadro(); E.unico = E.tocando = false;
        return E.passos.map(function (p) { return (p.v || p.motion) + '@' + p.ini.toFixed(1); }).join(' ');
      };
      /** Quadro EXATO do segundo t (o vídeo da cena é posicionado antes de desenhar). Para montar o MP4 quadro a quadro. */
      var busca = function (v, alvo) {
        return new Promise(function (ok) {
          if (!v) return ok();
          alvo = Math.max(0, Math.min((v.duration || 6) - 0.04, alvo));
          if (Math.abs(v.currentTime - alvo) < 0.004) return ok();
          var feito = false, fim = function () { if (!feito) { feito = true; v.removeEventListener('seeked', fim); ok(); } };
          v.addEventListener('seeked', fim); setTimeout(fim, 1500); v.currentTime = alvo;
        });
      };
      var exatoAtual = -1;
      var quadroExato = function (t) {
        if (!E.agendado) { E.semSom = true; agendar(0); E.agendado = true; }
        var i = 0; while (i < E.passos.length - 1 && t >= E.passos[i].fim) i++;
        var p = E.passos[i], v = p.v ? E.videos[p.v] : null, prep = Promise.resolve();
        if (i !== exatoAtual) {
          exatoAtual = i;
          Object.keys(E.videos).forEach(function (k) { E.videos[k].pause(); });
          if (p.motion || p.congelar) {
            var fv = p.congelar ? v : (p.fundo ? E.videos[p.fundo] : null);
            prep = busca(fv, (fv && fv.duration) || 0).then(function () { E.fundoBorrado = borrar(fv, p.congelar ? 10 : 14); });
          } else E.fundoBorrado = null;
        }
        return prep.then(function () { return v && !p.congelar && !p.motion ? busca(v, (t - p.ini) * (p.rate || 1)) : null; }).then(function () {
          E.t0 = relogio() - t; E.unico = E.tocando = true; atual = i; ultimo = t - 1 / 30; quadro(); E.unico = E.tocando = false;
        });
      };
      /** Som do recado inteiro, gerado fora do tempo real (OfflineAudioContext). Promise<AudioBuffer>. */
      var somOffline = function () {
        if (faltou) return Promise.reject(new Error('gravacao sem ' + faltou));
        if (!E.agendado) { E.semSom = true; agendar(0); E.agendado = true; }
        var sr = 48000, ac = new OfflineAudioContext(1, Math.ceil(sr * (E.fim + 1)), sr), dst = ac.destination;
        E.passos.forEach(function (p) {
          if (p.cena && E.buf['cena:' + p.v]) { var s1 = ac.createBufferSource(); s1.buffer = E.buf['cena:' + p.v]; s1.connect(dst); s1.start(p.ini); }
          (p.falas || []).forEach(function (x, k) {
            var f = x.f || x, bb = E.buf[f], tk = p.tempos[k];
            if (!bb || tk == null) return;
            var s2 = ac.createBufferSource(); s2.buffer = bb; s2.connect(dst); s2.start(p.ini + tk);
            if (/^(nome\/|falas\/querid)/.test(f)) sininho(ac, dst, p.ini + tk - 0.05);
          });
        });
        musica(ac, dst, 0, E.fim + 0.5);
        return ac.startRendering();
      };
      /** Grava o recado tocando (vídeo para baixar). Promise<Blob>. Precisa vir de um clique. */
      var gravar = function () {
        var tipos = ['video/mp4;codecs=avc1,mp4a', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm'];
        var tipo = tipos.filter(function (x) { return window.MediaRecorder && MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported(x); })[0];
        if (!tipo || !cv.captureStream) return Promise.reject(new Error('Este navegador não grava vídeo. Tente no Chrome do computador ou do Android.'));
        var dest = ctx.createMediaStreamDestination(); saida.connect(dest);
        var fluxo = cv.captureStream(30); dest.stream.getAudioTracks().forEach(function (tr) { fluxo.addTrack(tr); });
        var rec = new MediaRecorder(fluxo, { mimeType: tipo, videoBitsPerSecond: 5000000 }), partes = [];
        rec.ondataavailable = function (e) { if (e.data && e.data.size) partes.push(e.data); };
        return new Promise(function (ok) {
          var fimA = op.aoFim, fimP = op.aoFimPrevia;
          var acabar = function () { setTimeout(function () { rec.stop(); }, 400); op.aoFim = fimA; op.aoFimPrevia = fimP; };
          op.aoFim = acabar; op.aoFimPrevia = acabar;
          rec.onstop = function () { try { saida.disconnect(dest); } catch (e) {} ok(new Blob(partes, { type: tipo.split(';')[0] })); };
          rec.start(1000); tocar();
        });
      };
      /**
       * Monta o MP4 do recado NO APARELHO (botão "Baixar vídeo"): cenas do Papai Noel decodificadas quadro a quadro
       * (Mediabunny + WebCodecs, sem tocar em tempo real), animações desenhadas no mesmo canvas, som gerado fora do
       * tempo real (OfflineAudioContext); vídeo H.264 + áudio AAC no chip do aparelho. mb = módulo Mediabunny.
       * Promise<Blob>. aoProgresso(0..1).
       */
      // faixa (só o gravador da VPS usa, 28/11/2026): {parte, partes} = monta só esse pedaço do vídeo, SEM áudio, com o tempo
      // começando em 0; o servidor junta os pedaços (ffmpeg, sem recomprimir) e põe o som de somOffline(). Sem faixa = vídeo inteiro.
      var exportar = function (mb, aoProgresso, faixa) {
        var FPS = 24, cenas = {}, ordem = [];
        if (faltou) return Promise.reject(new Error('gravacao sem ' + faltou));
        if (E.tocando) parar(false);
        E.passos.forEach(function (p) { if (p.v && ordem.indexOf(p.v) < 0) ordem.push(p.v); });
        return Promise.all([mb.canEncodeVideo('avc', { width: W, height: H, bitrate: 1.6e6 }), mb.canEncodeAudio('aac', { numberOfChannels: 1, sampleRate: 48000, bitrate: 96000 })])
          .then(function (ok) {
            if (!ok[0]) throw new Error('Este aparelho não consegue gravar vídeo pelo navegador. Use o link para assistir.');
            if (!ok[1] && !faixa) throw new Error('Para baixar com som, o iPhone precisa do iOS 26 ou mais novo. O link continua funcionando para assistir.');
            return Promise.all(ordem.map(function (k) {
              var url = (E.cenaUrl && E.cenaUrl[k]) || u(C.cenas + k + '.mp4');
              return fetch(url).then(function (r) { return r.blob(); }).then(function (b) {
                var inp = new mb.Input({ formats: mb.ALL_FORMATS, source: new mb.BlobSource(b) });
                return inp.getPrimaryVideoTrack().then(function (tr) {
                  return tr.computeDuration().then(function (d) { cenas[k] = { sink: new mb.CanvasSink(tr, { width: W, height: H, fit: 'cover' }), d: d }; });
                });
              });
            }));
          }).then(function () {
            // roteiro com a duração REAL de cada cena (ao vivo ela só importa no fim do vídeo, aqui marca o tempo)
            E.durCena = {}; ordem.forEach(function (k) { E.durCena[k] = cenas[k].d; });
            E.semSom = true; agendar(0); E.agendado = true; E.semSom = false;
            var K0 = K; K = 1; cv.width = W; cv.height = H; E.aoVivo = false; cv.style.visibility = 'visible';
            var total = Math.ceil(E.fim * FPS), feitos = 0;
            var de = faixa ? Math.floor(total * faixa.parte / faixa.partes) : 0, ate = faixa ? Math.floor(total * (faixa.parte + 1) / faixa.partes) : total;
            var dentro = function (n) { return n >= de && n < ate; };
            var out = new mb.Output({ format: new mb.Mp4OutputFormat({ fastStart: 'in-memory' }), target: new mb.BufferTarget() });
            var vsrc = new mb.CanvasSource(cv, { codec: 'avc', bitrate: (faixa && faixa.bitrate) || 1.6e6, keyFrameInterval: 2 });
            var asrc = faixa ? null : new mb.AudioBufferSource({ codec: 'aac', bitrate: 96000 });
            out.addVideoTrack(vsrc, { frameRate: FPS }); if (asrc) out.addAudioTrack(asrc);
            var qv = document.createElement('canvas'); qv.width = W; qv.height = H; qv.videoWidth = W; qv.videoHeight = H;
            var qg = qv.getContext('2d');
            var restaurar = function () { K = K0; cv.width = Math.round(W * K); cv.height = Math.round(H * K); };
            var quadro = function (p, i, n) {
              var tq = n / FPS;
              desenhar(p, i, Math.max(0, tq - p.ini), tq, 1 / FPS, qv);
              feitos++; if (aoProgresso && feitos % 6 === 0) aoProgresso(Math.min(0.97, feitos / (ate - de)));
              // a cada 4 quadros devolve a vez ao navegador (barra de progresso e toques continuam vivos)
              return vsrc.add(tq - de / FPS, 1 / FPS).then(function () { if (feitos % 4) return; return new Promise(function (ok) { setTimeout(ok, 0); }); });
            };
            var passo = function (i) {
              if (i >= E.passos.length) return Promise.resolve();
              var p = E.passos[i], n0 = i === 0 ? 0 : Math.ceil(p.ini * FPS), n1 = i === E.passos.length - 1 ? total : Math.ceil(p.fim * FPS), ns = [];
              if (n0 >= ate) return Promise.resolve();
              for (var n = n0; n < n1; n++) if (dentro(n)) ns.push(n);
              if (p.v && !p.motion && !p.congelar && cenas[p.v]) {   // cena do Papai Noel: quadros decodificados em ordem
                // pedaço que não pega esta cena: decodifica só o último quadro (o fundo desfocado do passo seguinte vem dele)
                var so = !ns.length, nsD = so ? (n1 > n0 ? [n1 - 1] : []) : ns;
                var c = cenas[p.v], tempos = nsD.map(function (n) { return Math.max(0, Math.min(c.d - 0.001, n / FPS - p.ini)); });
                var it = c.sink.canvasesAtTimestamps(tempos), k = 0;
                var proximo = function () {
                  return it.next().then(function (r) {
                    if (r.done || k >= nsD.length) return;
                    if (r.value) qg.drawImage(r.value.canvas, 0, 0, W, H);
                    if (so) { k++; return proximo(); }
                    return quadro(p, i, nsD[k++]).then(proximo);
                  });
                };
                return proximo().then(function () { return passo(i + 1); });
              }
              E.fundoBorrado = borrar(qv, p.congelar ? 10 : 14);   // último quadro do Papai Noel, desfocado
              var k2 = 0, laco = function () { return k2 >= ns.length ? null : quadro(p, i, ns[k2++]).then(laco); };
              return Promise.resolve(laco()).then(function () { return passo(i + 1); });
            };
            return out.start()
              .then(function () { return passo(0); })
              .then(function () { return asrc ? somOffline() : null; })
              .then(function (buf) { return asrc ? asrc.add(buf) : null; })
              .then(function () { vsrc.close(); if (asrc) asrc.close(); return out.finalize(); })
              .then(function () { restaurar(); if (aoProgresso) aoProgresso(1); return new Blob([out.target.buffer], { type: 'video/mp4' }); },
                    function (e) { restaurar(); try { out.cancel(); } catch (x) {} throw e; });
          });
      };
      /** Trechos do roteiro com início/fim (o gerador do servidor cola os fixos e desenha só os personalizados). */
      var trechos = function () {
        if (!E.agendado) { E.semSom = true; agendar(0); E.agendado = true; }
        return { fim: E.fim, passos: E.passos.map(function (p) { return { v: p.v || null, motion: p.motion || null, cena: !!p.cena, mudo: !!p.mudo, congelar: !!p.congelar, ov: p.ov || null, ini: p.ini, fim: p.fim }; }) };
      };
      return { tocar: tocar, gravar: gravar, quadroEm: quadroEm, quadroExato: quadroExato, somOffline: somOffline, trechos: trechos, exportar: exportar, estado: function () { var p = E.passos[L.i] || {}, v = L.atual; return { i: L.i, passo: p.motion || p.ov || p.v, tocando: E.tocando, video: v ? +v.currentTime.toFixed(2) : null, parado: v ? v.paused : null, som: ctx.state, canvas: cv.style.visibility, k: K }; }, parar: function () { parar(false); }, canvas: cv, nomeTela: E.nomeTela, temVoz: E.temVoz, duracao: function () { return E.fim; } };
    });
  }

  /** URL da voz do nome ("Davi!") se estiver no banco; senão null. */
  function vozDoNome(nome, dados) {
    return carregarNomes(dados).then(function (l) { var s = nomeComVoz(nome, l || []); return s ? cfg(dados).voz + 'nome/' + s + '.mp3' : null; });
  }
  window.RecadoNoel2 = { criar: criar, slug: slug, vozDoNome: vozDoNome };
})();
