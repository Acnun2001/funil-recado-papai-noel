/* Recado do Papai Noel — formulário da criança (página de venda e página do recado).
 * RecadoForm.montar(elemento, {dados, crianca?, completo:bool, aoMudar}) → {ler(), validar()}
 * A foto é reduzida AQUI (640 px, JPEG): o arquivo original e o EXIF/GPS nunca saem do celular.
 */
(function () {
  'use strict';
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }

  function reduzir(arquivo) {
    return new Promise(function (ok, erro) {
      if (!/^image\//.test(arquivo.type)) return erro(new Error('Escolha uma foto.'));
      var url = URL.createObjectURL(arquivo), im = new Image();
      im.onload = function () {
        var s = Math.min(1, 640 / Math.max(im.width, im.height)), c = document.createElement('canvas');
        c.width = Math.round(im.width * s); c.height = Math.round(im.height * s);
        var g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(im, 0, 0, c.width, c.height);
        URL.revokeObjectURL(url); ok(c.toDataURL('image/jpeg', 0.82));
      };
      im.onerror = function () { URL.revokeObjectURL(url); erro(new Error('Não consegui abrir essa foto. Tente outra.')); };
      im.src = url;
    });
  }

  function montar(el, op) {
    var c = op.crianca || {}, dados = op.dados, foto = null, sel = (c.conquistas || []).slice(0, 2);
    var combs = (c.combinados && c.combinados.length ? c.combinados : c.combinado ? [c.combinado] : []).slice(0, 3), combsAntes = combs.join();
    el.innerHTML =
      '<div class="rf">' +
      '<label class="rf-l">Nome da criança<input class="rf-i" name="nome" maxlength="30" autocomplete="off" placeholder="Ex.: Miguel" value="' + esc(c.nome) + '"></label>' +
      '<div class="rf-err" data-e="nome"></div>' +
      '<div class="rf-l">É menino ou menina?</div>' +
      '<div class="rf-gen"><button type="button" data-g="m" class="rf-b' + (c.genero === 'm' ? ' on' : '') + '">👦 Menino</button><button type="button" data-g="f" class="rf-b' + (c.genero === 'f' ? ' on' : '') + '">👧 Menina</button></div>' +
      '<div class="rf-err" data-e="genero"></div>' +
      '<label class="rf-l">Idade <span class="rf-op">(aparece no livro mágico)</span><select class="rf-i" name="idade"><option value="">—</option>' +
      Array.apply(null, Array(14)).map(function (_, i) { return '<option' + (c.idade === i + 1 ? ' selected' : '') + ' value="' + (i + 1) + '">' + (i + 1) + (i ? ' anos' : ' ano') + '</option>'; }).join('') + '</select></label>' +
      '<div class="rf-extra">' +
      '<div class="rf-l">2 conquistas do ano <span class="rf-op">(o Papai Noel fala as duas)</span></div>' +
      '<div class="rf-chips">' + dados.conquistas.map(function (q) { return '<button type="button" class="rf-chip' + (sel.indexOf(q.id) >= 0 ? ' on' : '') + '" data-c="' + q.id + '">' + esc(q.rotulo) + '</button>'; }).join('') + '</div>' +
      '<label class="rf-l">O que pediu de presente? <span class="rf-op">(aparece escrito)</span><input class="rf-i" name="presente" maxlength="50" placeholder="Ex.: uma bicicleta azul" value="' + esc(c.presente) + '"></label>' +
      // Quem escreveu e o combinado (29/11/2026): a Poliana não conseguia trocar o combinado aqui e teve de esperar a equipe.
      // Vêm preenchidos com a resposta atual e só vão para o servidor se a pessoa mudar (nada some sem querer).
      ((dados.remetentes || []).length ? '<label class="rf-l">Quem escreveu para o Papai Noel? <span class="rf-op">(ele manda um abraço)</span><select class="rf-i" name="remetente"><option value="">—</option>' +
        dados.remetentes.map(function (q) { return '<option' + (c.remetente === q.id ? ' selected' : '') + ' value="' + q.id + '">' + esc(q.rotulo) + '</option>'; }).join('') + '</select></label>' : '') +
      // Até 3, como no quiz (30/11/2026): com uma lista de UMA opção, trocar o combinado apagava os outros (MP3677).
      ((dados.combinados || []).length ? '<div class="rf-l">Combinados para o ano que vem <span class="rf-op">(até 3; o Papai Noel pede com carinho)</span></div>' +
        '<div class="rf-chips">' + dados.combinados.map(function (q) { return '<button type="button" class="rf-chip' + (combs.indexOf(q.id) >= 0 ? ' on' : '') + '" data-cb="' + q.id + '">' + esc(q.rotulo) + '</button>'; }).join('') + '</div>' +
        '<div class="rf-err" data-e="combinados"></div>' : '') +
      '<div class="rf-l">Foto da criança <span class="rf-op">(aparece no livro mágico)</span></div>' +
      '<label class="rf-foto"><input type="file" accept="image/*" hidden><span class="rf-foto-p">' + (c.tem_foto ? '✅ Foto enviada — toque para trocar' : '📷 Escolher foto') + '</span><img alt="" hidden></label>' +
      '<div class="rf-err" data-e="foto"></div>' +
      (op.completo ? '' : '<p class="rf-nota">Conquistas, pedido e foto entram nos planos <b>Completo</b> e <b>Família</b>.</p>') +
      '</div>' +
      '<input name="site" tabindex="-1" autocomplete="off" class="rf-hp" aria-hidden="true">' +
      '</div>';
    var q = function (s) { return el.querySelector(s); };
    var gen = c.genero || '';
    el.querySelectorAll('[data-g]').forEach(function (b) {
      b.onclick = function () { gen = b.dataset.g; el.querySelectorAll('[data-g]').forEach(function (x) { x.classList.toggle('on', x === b); }); mudou(); };
    });
    el.querySelectorAll('[data-c]').forEach(function (b) {
      b.onclick = function () {
        var id = b.dataset.c, i = sel.indexOf(id);
        if (i >= 0) sel.splice(i, 1); else { if (sel.length >= 2) sel.shift(); sel.push(id); }
        el.querySelectorAll('[data-c]').forEach(function (x) { x.classList.toggle('on', sel.indexOf(x.dataset.c) >= 0); });
        mudou();
      };
    });
    el.querySelectorAll('[data-cb]').forEach(function (b) {
      b.onclick = function () {
        var id = b.dataset.cb, i = combs.indexOf(id);
        erro('combinados', '');
        if (i >= 0) combs.splice(i, 1);
        else if (combs.length >= 3) { erro('combinados', 'Já são 3. Toque em um deles para tirar e escolher outro.'); return; }
        else combs.push(id);
        b.classList.toggle('on', combs.indexOf(id) >= 0);
        mudou();
      };
    });
    var inp = q('.rf-foto input');
    inp.onchange = function () {
      var f = inp.files && inp.files[0]; if (!f) return;
      q('.rf-foto-p').textContent = 'Preparando a foto...';
      reduzir(f).then(function (d) {
        foto = d; var im = q('.rf-foto img'); im.src = d; im.hidden = false; q('.rf-foto-p').textContent = '✅ Foto pronta — toque para trocar';
        erro('foto', ''); mudou();
      }).catch(function (e) { q('.rf-foto-p').textContent = '📷 Escolher foto'; erro('foto', e.message); });
    };
    q('[name=nome]').oninput = mudou;
    function mudou() { if (op.aoMudar) op.aoMudar(); }
    function erro(k, m) { var x = el.querySelector('[data-e="' + k + '"]'); if (x) x.textContent = m || ''; }
    function ler() {
      var cr = { nome: q('[name=nome]').value.trim(), genero: gen, idade: +q('[name=idade]').value || null, conquistas: sel.slice(), presente: q('[name=presente]').value.trim() };
      var rm = q('[name=remetente]');
      if (rm && rm.value !== (c.remetente || '')) cr.remetente = rm.value || null;
      if (combs.join() !== combsAntes) { cr.combinados = combs.slice(); cr.combinado = combs[0] || null; }
      return { crianca: cr, foto: foto, site: q('[name=site]').value };
    }
    function validar() {
      var d = ler().crianca, ok = true;
      erro('nome', ''); erro('genero', '');
      if (!/^[\p{L}][\p{L}' -]{0,29}$/u.test(d.nome)) { erro('nome', 'Escreva só o nome da criança.'); ok = false; }
      if (!d.genero) { erro('genero', 'Escolha menino ou menina.'); ok = false; }
      return ok;
    }
    function erros(campos) { Object.keys(campos || {}).forEach(function (k) { erro(k, campos[k]); }); }
    return { ler: ler, validar: validar, erros: erros };
  }

  window.RecadoForm = { montar: montar };
})();
