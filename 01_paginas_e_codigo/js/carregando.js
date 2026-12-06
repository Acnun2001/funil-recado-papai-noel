/* Recado do Papai Noel — tela "O Noel já está preparando o recado..." (lacre de cera → envelope com o Papai Noel
 * acenando, barra listrada de bengala com brilho na ponta). Serve na página pessoal (abrir e corrigir dados) e na
 * prévia das páginas de venda (que carregam este arquivo de recado.{domínio}).
 *
 *   var c = RecadoCarregando.mostrar(elemento, { nome: 'Davi', genero: 'm', titulo: '...opcional' });
 *   c.concluir().then(...)   // completa a barra e some (respeita um tempo mínimo na tela)
 * Sem elemento: cobre a página inteira. Tudo em SVG/CSS; o único desenho baixado é o do Papai Noel (enfeites).
 */
(function () {
  'use strict';
  var ORIGEM = (function () { try { return new URL(document.currentScript.src).origin; } catch (e) { return ''; } })();
  var CSS = '' +
    '.rc-tela{position:fixed;inset:0;z-index:9999;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:26px;' +
    'background:#f5ecdf;color:#2a1d14;font-family:"Fraunces",Georgia,serif;text-align:center;padding:24px;opacity:0;transition:opacity .35s ease}' +
    '.rc-tela.rc-dentro{position:absolute;border-radius:inherit}.rc-tela.rc-on{opacity:1}' +
    '.rc-cena{position:relative;width:190px;height:170px}' +
    '.rc-lacre{position:absolute;left:50%;top:50%;width:150px;height:150px;margin:-75px 0 0 -75px;filter:drop-shadow(0 8px 10px rgba(90,10,20,.35));' +
    'animation:rc-carimbo .7s cubic-bezier(.2,1.4,.4,1) both, rc-pulsa 2.2s ease-in-out .8s infinite;transition:transform .7s cubic-bezier(.6,-0.2,.3,1.3),opacity .5s}' +
    '.rc-env{position:absolute;left:50%;bottom:6px;width:150px;height:104px;margin-left:-75px;opacity:0;transform:translateY(24px) scale(.9);transition:all .6s cubic-bezier(.2,1.2,.4,1)}' +
    '.rc-noel{position:absolute;left:50%;bottom:52px;width:124px;margin-left:-62px;opacity:0;transform:translateY(70px);transition:all .7s cubic-bezier(.2,1.3,.4,1) .25s;transform-origin:50% 90%}' +
    '.rc-fase2 .rc-lacre{transform:translateY(46px) scale(.24);opacity:0;animation:none}' +
    '.rc-fase2 .rc-env{opacity:1;transform:none}.rc-fase2 .rc-noel{opacity:1;transform:none;animation:rc-acena 1.6s ease-in-out 1s infinite}' +
    '.rc-txt{font-weight:700;font-size:clamp(20px,5.4vw,26px);line-height:1.25;max-width:330px;margin:0}' +
    '.rc-txt i{font-style:normal;display:inline-block;width:1.2em;text-align:left}' +
    '.rc-barra{position:relative;width:min(290px,78vw);height:12px;border-radius:99px;background:#e6dac6}' +
    '.rc-enche{position:absolute;left:0;top:0;bottom:0;width:0;border-radius:99px;overflow:visible;transition:width .35s linear;' +
    'background:repeating-linear-gradient(-45deg,#c8202f 0 7px,#fbf7f0 7px 10px,#1f6b3a 10px 17px,#fbf7f0 17px 20px);background-size:28.3px 12px;animation:rc-listra .9s linear infinite}' +
    '.rc-faisca{position:absolute;right:-9px;top:50%;width:20px;height:20px;margin-top:-10px;animation:rc-brilho 1s ease-in-out infinite}' +
    '@keyframes rc-carimbo{0%{transform:scale(1.6) rotate(-14deg);opacity:0}100%{transform:scale(1) rotate(0);opacity:1}}' +
    '@keyframes rc-pulsa{0%,100%{transform:scale(1)}50%{transform:scale(1.035)}}' +
    '@keyframes rc-acena{0%,100%{transform:rotate(0)}25%{transform:rotate(-5deg)}75%{transform:rotate(5deg)}}' +
    '@keyframes rc-listra{to{background-position:28.3px 0}}' +
    '@keyframes rc-brilho{0%,100%{transform:scale(.8) rotate(0);opacity:.8}50%{transform:scale(1.15) rotate(45deg);opacity:1}}' +
    '@media (prefers-reduced-motion:reduce){.rc-lacre,.rc-noel,.rc-enche,.rc-faisca{animation:none!important}}';

  // Lacre de cera: borda ondulada, anel em relevo com texto em volta e um Papai Noel estampado.
  function lacre() {
    var pts = [], n = 22;
    for (var i = 0; i <= n * 6; i++) {
      var a = i / (n * 6) * Math.PI * 2, r = 70 + 3.2 * Math.sin(a * n) + 1.6 * Math.sin(a * 7 + 1);
      pts.push((75 + r * Math.cos(a)).toFixed(1) + ',' + (75 + r * Math.sin(a)).toFixed(1));
    }
    return '<svg class="rc-lacre" viewBox="0 0 150 150" aria-hidden="true"><defs>' +
      '<radialGradient id="rcG" cx="38%" cy="32%" r="75%"><stop offset="0" stop-color="#e0404a"/><stop offset=".55" stop-color="#b3172a"/><stop offset="1" stop-color="#7c0b18"/></radialGradient>' +
      '<path id="rcC" d="M75,75 m-47,0 a47,47 0 1,1 94,0 a47,47 0 1,1 -94,0"/></defs>' +
      '<polygon points="' + pts.join(' ') + '" fill="url(#rcG)"/>' +
      '<circle cx="75" cy="75" r="56" fill="none" stroke="#7a0a17" stroke-width="2.4" opacity=".7"/>' +
      '<circle cx="75" cy="75" r="55" fill="none" stroke="#ff8a8f" stroke-width="1" opacity=".35"/>' +
      '<circle cx="75" cy="75" r="38" fill="#a8142a" stroke="#7a0a17" stroke-width="1.6" opacity=".55"/>' +
      '<text font-family="Georgia,serif" font-size="9" font-weight="700" letter-spacing="2.2" fill="#ffb3b6" opacity=".75"><textPath href="#rcC">RECADO DO NOEL · POLO NORTE ·</textPath></text>' +
      // Papai Noel estampado (traço em relevo)
      '<g fill="none" stroke="#ffc2c4" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" opacity=".8">' +
      '<path d="M57,70 Q62,48 82,50 Q96,52 99,64"/><circle cx="101" cy="66" r="4"/><path d="M55,72 Q75,64 95,72"/>' +
      '<circle cx="68" cy="79" r="1.6" fill="#ffc2c4"/><circle cx="82" cy="79" r="1.6" fill="#ffc2c4"/>' +
      '<path d="M58,82 Q57,104 75,108 Q93,104 92,82"/><path d="M66,90 Q75,95 84,90"/></g></svg>';
  }
  function envelope() {
    return '<svg class="rc-env" viewBox="0 0 150 104" aria-hidden="true"><defs>' +
      '<pattern id="rcL" width="14" height="14" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="5" height="14" fill="#c8202f"/><rect x="7" width="5" height="14" fill="#1f6b3a"/></pattern></defs>' +
      '<rect x="2" y="2" width="146" height="100" rx="8" fill="url(#rcL)"/><rect x="7" y="7" width="136" height="90" rx="5" fill="#fbf4e6"/>' +
      '<path d="M7,12 L75,58 L143,12" fill="none" stroke="#e2d2b4" stroke-width="2"/><path d="M7,96 L60,52 M143,96 L90,52" stroke="#eadcc2" stroke-width="2"/>' +
      '<circle cx="75" cy="60" r="12" fill="#b3172a"/><circle cx="75" cy="60" r="8" fill="none" stroke="#ffb3b6" stroke-width="1.2" opacity=".7"/></svg>';
  }
  var FAISCA = '<svg class="rc-faisca" viewBox="0 0 20 20" aria-hidden="true"><path d="M10 0 L12 8 L20 10 L12 12 L10 20 L8 12 L0 10 L8 8Z" fill="#fff" stroke="#e8b84a" stroke-width=".8"/></svg>';

  var instalado = false;
  function instalar() {
    if (instalado) return; instalado = true;
    var st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
    if (!document.querySelector('link[href*="family=Fraunces"]')) {
      var l = document.createElement('link'); l.rel = 'stylesheet';
      l.href = 'https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,700&display=swap'; document.head.appendChild(l);
    }
  }
  function esc(s) { return String(s || '').replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  function mostrar(pai, op) {
    op = op || {}; instalar();
    var el = document.createElement('div'), inicio = Date.now(), min = op.minimo != null ? op.minimo : 3200;
    el.className = 'rc-tela' + (pai ? ' rc-dentro' : '') + (op.instantaneo ? ' rc-on' : '');
    var nome = String(op.nome || '').trim().split(/\s+/)[0];
    var frase = function (nome, genero) { nome = String(nome || '').trim().split(/\s+/)[0]; return 'O Noel já está preparando<br>o recado ' + (nome ? (genero === 'f' ? 'da ' : 'do ') + esc(nome) : 'especial'); };
    var titulo = op.titulo || frase(nome, op.genero);
    el.innerHTML = '<div class="rc-cena"><img class="rc-noel" alt="" src="' + ORIGEM + '/media/recado/deco/papai-noel.png">' + envelope() + lacre() + '</div>' +
      '<p class="rc-txt"><span class="rc-t">' + titulo + '</span><i class="rc-pts"></i></p><div class="rc-barra"><div class="rc-enche">' + FAISCA + '</div></div>';
    (pai || document.body).appendChild(el);
    requestAnimationFrame(function () { el.classList.add('rc-on'); });
    var enche = el.querySelector('.rc-enche'), pts = el.querySelector('.rc-pts'), p = 0, alvo = 0.9, fim = false, n = 0, manual = false;
    var laco = setInterval(function () {
      n++; pts.textContent = '...'.slice(0, n % 4);
      if (!fim && !manual) { var dur = Math.max(min, 4000) / 1000; p += (alvo - p) * Math.min(0.2, 0.25 / dur * 2.2); }
      enche.style.width = (p * 100).toFixed(1) + '%';
      if (p > 0.58) el.classList.add('rc-fase2');
    }, 250);
    return {
      el: el,
      /** Progresso real (0..1), quando quem chama sabe quanto falta (gravação do vídeo). */
      progresso: function (x) { manual = true; p = Math.max(p, Math.min(1, x)); },
      texto: function (nome, genero, tituloHtml) { el.querySelector('.rc-t').innerHTML = tituloHtml || frase(nome, genero); },
      concluir: function () {
        var falta = Math.max(0, min - (Date.now() - inicio));
        return new Promise(function (ok) {
          setTimeout(function () {
            fim = true; p = 1; el.classList.add('rc-fase2'); enche.style.width = '100%';
            setTimeout(function () { el.classList.remove('rc-on'); setTimeout(function () { clearInterval(laco); el.remove(); ok(); }, 380); }, 650);
          }, falta);
        });
      },
      sumir: function () { clearInterval(laco); el.remove(); }
    };
  }
  window.RecadoCarregando = { mostrar: mostrar };
})();
