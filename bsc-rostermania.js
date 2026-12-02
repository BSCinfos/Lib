/* ROSTERMANIA — botão na tela TEAMS que mostra cada time (respeitando os filtros) com a logo e os 3 players. */
(function (w, d) {
  'use strict';
  var COR_REGIAO = { SA: '#22c55e', NA: '#ef4444', EMEA: '#f5c542', EA: '#a855f7', CN: '#f97316', SEA: '#38bdf8' };
  var aberto = false, ultimo = [];
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var desconhecido = function (id, nome) { return /^OPONENTE_|^UNK/i.test(id || '') || /^unknow\b/i.test(nome || ''); };

  function montarTimes(rows) {
    var times = {};
    rows.forEach(function (r) {
      var id = r.id_time; if (!id || desconhecido(id, r.nome_time)) return;
      var t = times[id] || (times[id] = { id: id, nome: r.nome_time || id, sets: new Set(), jog: {}, reg: {} });
      t.nome = r.nome_time || t.nome; t.sets.add(r.id_partida);
      var tag = r.player_tag || r.player_name; if (tag) { var j = t.jog[tag] || (t.jog[tag] = { nome: r.player_name || tag, n: 0 }); j.n++; j.nome = r.player_name || j.nome; }
      String(r.regiao || '').split('/').forEach(function (x) { if (x) t.reg[x] = (t.reg[x] || 0) + 1; });
    });
    return Object.keys(times).map(function (id) {
      var t = times[id];
      var jog = Object.keys(t.jog).map(function (k) { return t.jog[k]; }).sort(function (a, b) { return b.n - a.n; }).slice(0, 3);
      var reg = Object.keys(t.reg).sort(function (a, b) { return t.reg[b] - t.reg[a]; })[0] || '';
      return { id: id, nome: t.nome, sets: t.sets.size, jog: jog, reg: reg };
    }).sort(function (a, b) { return b.sets - a.sets || a.nome.localeCompare(b.nome); });
  }

  function desenhar() {
    var box = d.getElementById('rm-view'); if (!box) return;
    if (!ultimo.length) { box.innerHTML = '<div class="rm-vazio">Nenhum time encontrado para os filtros atuais.</div>'; return; }
    box.innerHTML = '<div class="rm-grid">' + ultimo.map(function (t, i) {
      var cor = COR_REGIAO[t.reg] || '#0076fe';
      var pills = [0, 1, 2].map(function (k) { var j = t.jog[k]; return '<div class="rm-pl' + (j ? '' : ' is-vazio') + '"' + (j ? ' title="' + esc(j.nome) + '"' : '') + '>' + (j ? esc(String(j.nome).replace(/^.*\|\s*/, '') || j.nome) : '—') + '</div>'; }).join('');
      return '<article class="rm-card" style="--rm:' + cor + '"><div class="rm-main"><div class="rm-team"><img src="element/teams/' + esc(String(t.id).toLowerCase()) + '.png" alt="" onerror="this.onerror=null;this.src=\'element/teams/unknow.png\'"><div class="rm-name">' + esc(t.nome) + '</div></div><div class="rm-players">' + pills + '</div></div><div class="rm-tag">' + esc(t.reg || '—') + ' #' + (i + 1) + ' · ' + t.sets + ' sets</div></article>';
    }).join('') + '</div>';
  }

  function atualizar(rows) { ultimo = montarTimes(rows || []); if (aberto) desenhar(); }

  function alternar(v) {
    aberto = v;
    var cont = d.querySelector('#tela-times .times-container'), box = d.getElementById('rm-view'), bt = d.getElementById('rm-toggle');
    if (cont) cont.hidden = v; if (box) box.hidden = !v;
    if (bt) { bt.setAttribute('aria-pressed', String(v)); bt.textContent = v ? '← VOLTAR AOS TIMES' : 'ROSTERMANIA'; }
    if (v) desenhar();
  }

  function montarBotao() {
    var tela = d.getElementById('tela-times'); if (!tela || d.getElementById('rm-toggle')) return;
    var barra = d.createElement('div'); barra.className = 'rm-bar';
    barra.innerHTML = '<button type="button" id="rm-toggle" class="rm-btn" aria-pressed="false">ROSTERMANIA</button>';
    var view = d.createElement('div'); view.id = 'rm-view'; view.hidden = true;
    tela.insertBefore(view, tela.firstChild); tela.insertBefore(barra, tela.firstChild);
    d.getElementById('rm-toggle').addEventListener('click', function () { alternar(!aberto); });
  }

  w.BSC_ROSTER = { atualizar: atualizar };
  if (d.readyState === 'loading') d.addEventListener('DOMContentLoaded', montarBotao); else montarBotao();
})(window, document);
