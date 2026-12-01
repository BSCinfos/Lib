/* BSCdraft — menu inicial, fluxo Torneio/Scrim -> MD -> Região e armazenamento das séries
   (placar + bans e picks de cada game). Carregado depois do draft.js. */
(function (w, d) {
  'use strict';
  var T = function (s) { return w.BSC_I18N ? w.BSC_I18N.t(s) : s; };
  var CFG = {
    logo: 'bscinfos-logo.png',
    icons: { tournament: 'element/tournament.png', scrim: 'element/scrim.png', matcherino: 'element/matcherino.png' },
    regions: ['SA', 'NA', 'EMEA', 'EA', 'CN', 'ALL'],
    bestOf: [3, 5, 7],
    storeKey: 'bscdraft_series_v1'
  };

  var h = function (tag, attrs) {
    var e = d.createElement(tag), kids = Array.prototype.slice.call(arguments, 2);
    Object.keys(attrs || {}).forEach(function (k) {
      if (k === 'class') e.className = attrs[k];
      else if (k.indexOf('on') === 0) e.addEventListener(k.slice(2), attrs[k]);
      else e.setAttribute(k, attrs[k]);
    });
    (function add(list) { list.forEach(function (c) { if (c == null) return; if (Array.isArray(c)) add(c); else e.append(c.nodeType ? c : d.createTextNode(c)); }); })(kids);
    return e;
  };
  var load = function () { try { return JSON.parse(localStorage.getItem(CFG.storeKey)) || { current: null, history: [] }; } catch (e) { return { current: null, history: [] }; } };
  var save = function (s) { try { localStorage.setItem(CFG.storeKey, JSON.stringify(s)); } catch (e) {} };

  var API = {
    config: CFG,
    getSeries: function () { return load().current; },
    history: function () { return load().history; },

    startSeries: function (o) {
      var s = load();
      if (s.current) { s.current.abandoned = !s.current.finished; s.history.push(s.current); }
      s.current = {
        id: Date.now().toString(36), type: o.type, region: o.region,
        bestOf: o.type === 'tournament' ? o.bestOf : null,
        teams: { blue: 'Azul', red: 'Vermelho' },
        games: [], score: { blue: 0, red: 0 }, finished: false, createdAt: new Date().toISOString()
      };
      save(s); renderChip(); return s.current;
    },

    /* game = { modo, mapa, firstPick:'blue'|'red', picks:{blue:[],red:[]}, bans:{blue:[],red:[]}, winner:'blue'|'red'|null } */
    saveGame: function (game) {
      var s = load(), cur = s.current; if (!cur) return null;
      var g = Object.assign({ n: cur.games.length + 1, at: new Date().toISOString() }, game);
      cur.games.push(g);
      if (g.winner === 'blue' || g.winner === 'red') cur.score[g.winner]++;
      var need = cur.bestOf ? Math.ceil(cur.bestOf / 2) : null;
      if (need && (cur.score.blue >= need || cur.score.red >= need)) cur.finished = true;
      save(s); renderChip();
      return cur;
    },
    endSeries: function () {
      var s = load(); if (!s.current) return;
      s.current.finished = true; save(s); renderChip();
    },
    exportJSON: function () {
      var blob = new Blob([JSON.stringify(load(), null, 2)], { type: 'application/json' });
      var a = h('a', { href: URL.createObjectURL(blob), download: 'bscdraft_series.json' }); a.click();
      setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
    },

    open: function () { openFlow(); },

    /* Card exibido na análise final: registra o resultado do game e mostra o placar da série. */
    renderSerieCard: function (box, game) {
      if (!box) return;
      var s = load().current;
      if (!s) { box.style.display = 'none'; return; }
      var salvo = false;
      function pintar() {
        var cur = load().current || s;
        box.innerHTML = '';
        var titulo = h('h3', {}, T('Placar') + ' — ' + (cur.type === 'tournament' ? 'MD' + cur.bestOf : 'Scrim') + ' · ' + cur.region);
        var placar = h('div', { class: 'serie-placar' },
          h('span', { class: 'sp-blue' }, cur.teams.blue + ' ' + cur.score.blue),
          h('span', { class: 'sp-x' }, '×'),
          h('span', { class: 'sp-red' }, cur.score.red + ' ' + cur.teams.red));
        box.append(titulo, placar);
        if (!salvo) {
          var ia = h('input', { value: cur.teams.blue, 'aria-label': 'Azul', maxlength: '30' });
          var ib = h('input', { value: cur.teams.red, 'aria-label': 'Vermelho', maxlength: '30' });
          var fim = function (win) {
            var s2 = load();
            if (s2.current) { s2.current.teams = { blue: ia.value.trim() || 'Azul', red: ib.value.trim() || 'Vermelho' }; save(s2); }
            API.saveGame(Object.assign({}, game, { winner: win })); salvo = true; pintar();
          };
          box.append(
            h('p', { class: 'sub' }, T('O placar e os dados de bans e picks deste game serão salvos.')),
            h('div', { class: 'serie-nomes' }, ia, ib),
            h('div', { class: 'serie-btns' },
              h('button', { type: 'button', class: 'sb-blue', onclick: function () { fim('blue'); } }, T('Azul venceu')),
              h('button', { type: 'button', class: 'sb-red', onclick: function () { fim('red'); } }, T('Vermelho venceu')),
              h('button', { type: 'button', onclick: function () { fim(null); } }, T('Salvar sem resultado'))));
        } else {
          var btns = h('div', { class: 'serie-btns' });
          if (cur.finished) {
            var venc = cur.score.blue > cur.score.red ? cur.teams.blue : cur.teams.red;
            box.append(h('p', { class: 'sub' }, T('Série finalizada') + (cur.bestOf ? ' — ' + venc : '')));
          } else {
            btns.append(h('button', { type: 'button', class: 'sb-primary', onclick: function () { w.location.reload(); } }, T('Próximo game')));
            btns.append(h('button', { type: 'button', onclick: function () { API.endSeries(); pintar(); } }, T('Série finalizada')));
          }
          btns.append(h('button', { type: 'button', onclick: API.exportJSON }, T('Baixar dados da série')));
          box.append(btns);
        }
      }
      pintar();
    }
  };

  /* ---------- modal ---------- */
  var overlay = null;
  function close() { if (overlay) { overlay.remove(); overlay = null; d.removeEventListener('keydown', onKey); } }
  function onKey(e) { if (e.key === 'Escape') close(); }
  function mount(panel) {
    close();
    overlay = h('div', { class: 'bd-ov', onclick: function (e) { if (e.target === overlay) close(); } }, panel);
    d.body.append(overlay); d.addEventListener('keydown', onKey);
    var f = panel.querySelector('button'); if (f) f.focus();
  }

  function comecarDraft(cfg) {
    close();
    var dica = d.getElementById('bd-start-hint'); if (dica) dica.hidden = true;
    if (typeof w.BSC_DRAFT_REGIAO === 'function') w.BSC_DRAFT_REGIAO(cfg.region);
    if (typeof w.iniciarSetup === 'function') w.iniciarSetup();
  }

  function openFlow() {
    var s = load().current;
    if (s && !s.finished) return stepResume(s);
    stepType();
  }

  function frame(title, sub, content, back) {
    mount(h('div', { class: 'bd-panel', role: 'dialog', 'aria-modal': 'true', 'aria-label': T(title) },
      h('h2', {}, T(title)), h('p', { class: 'bd-sub' }, T(sub)), content,
      h('div', { class: 'bd-foot' },
        back ? h('button', { type: 'button', class: 'bd-btn', onclick: back }, T('Voltar')) : h('span'),
        h('button', { type: 'button', class: 'bd-btn', onclick: close }, T('Cancelar')))));
  }
  function opt(img, label, onclick, small, cls) {
    return h('button', { type: 'button', class: 'bd-opt ' + (cls || ''), onclick: onclick },
      img ? h('img', { src: img, alt: '' }) : null, label, small ? h('small', {}, small) : null);
  }

  var st = {};
  function stepType() {
    frame('Que tipo de draft?', 'Escolha o contexto da partida.',
      h('div', { class: 'bd-grid' },
        opt(CFG.icons.tournament, T('Torneio'), function () { st = { type: 'tournament' }; stepBo(); }, T('MD3, MD5 ou MD7')),
        opt(CFG.icons.scrim, T('Scrim'), function () { st = { type: 'scrim' }; stepRegion(stepType); }, T('treino livre'))));
  }
  function stepBo() {
    frame('Formato da série', 'Quantos games para fechar a série?',
      h('div', { class: 'bd-grid' }, CFG.bestOf.map(function (n) {
        return opt(CFG.icons.matcherino, 'MD' + n, function () { st.bestOf = n; stepRegion(stepBo); }, T('vence com') + ' ' + Math.ceil(n / 2));
      })), stepType);
  }
  function stepRegion(back) {
    frame('Região dos dados', 'As estatísticas e sugestões usarão esta região.',
      h('div', { class: 'bd-grid' }, CFG.regions.map(function (r) {
        return opt(null, r, function () {
          var serie = API.startSeries({ type: st.type, bestOf: st.bestOf, region: r });
          comecarDraft(serie);
        }, null, 'bd-region');
      })), back);
  }
  function stepResume(s) {
    var rotulo = (s.type === 'tournament' ? 'MD' + s.bestOf : 'Scrim') + ' · ' + s.region + ' · ' + s.teams.blue + ' ' + s.score.blue + ' – ' + s.score.red + ' ' + s.teams.red;
    frame('Série em andamento', rotulo,
      h('div', { class: 'bd-grid' },
        opt(null, T('Continuar'), function () { comecarDraft(s); }, 'Game ' + (s.games.length + 1), 'bd-region'),
        opt(null, T('Nova série'), function () { API.endSeries(); var cur = load(); if (cur.current) { cur.history.push(cur.current); cur.current = null; save(cur); } renderChip(); stepType(); }, null, 'bd-region')));
  }

  /* ---------- cabeçalho ---------- */
  var chip = null;
  function renderChip() {
    if (!chip) return;
    var s = load().current;
    if (!s) { chip.hidden = true; return; }
    chip.hidden = false; chip.innerHTML = '';
    chip.append((s.type === 'tournament' ? 'MD' + s.bestOf : 'Scrim') + ' · ' + s.region + ' · ',
      h('b', {}, s.teams.blue + ' ' + s.score.blue + ' – ' + s.score.red + ' ' + s.teams.red),
      ' · Game ' + (s.games.length + 1));
  }

  function mountHeader() {
    if (d.querySelector('.bd-head')) return;
    chip = h('span', { class: 'bd-chip', hidden: '' });
    var head = h('header', { class: 'bd-head' },
      h('button', { class: 'bd-brand', type: 'button', 'aria-label': 'BSCdraft', onclick: openFlow },
        h('img', { src: CFG.logo, alt: '' }), h('span', {}, 'BSCdraft')),
      chip);
    var tc = d.getElementById('top-controls');
    if (tc && tc.parentNode) tc.parentNode.insertBefore(head, tc); else d.body.prepend(head);
    renderChip();

    // "Clique na tela": a área vazia do draft também abre o menu inicial.
    var area = d.getElementById('draft-area');
    if (area) {
      var dica = h('button', { type: 'button', class: 'bd-start-hint', id: 'bd-start-hint', onclick: openFlow }, h('img', { src: CFG.logo, alt: '' }), h('span', {}, 'BSCdraft'));
      area.append(dica);
    }
  }

  w.BSCdraft = API;
  if (d.readyState === 'loading') d.addEventListener('DOMContentLoaded', mountHeader); else mountHeader();
})(window, document);
