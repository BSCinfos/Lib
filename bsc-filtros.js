/* =====================================================================
   BSCinfos — painel lateral de filtros (canto superior direito).
   Aplica-se às telas META, BRAWLER, MAPS, TEAMS e BATTLELOG porque o app.js
   consulta este módulo em processarDadosGlobais().

   Integração com o app.js:
     BSC_FILTROS.init(linhasCsv)          -> chamado quando o CSV termina de carregar
     BSC_FILTROS.ids()                    -> Set de id_partida permitido (ou null = sem filtro)
     BSC_FILTROS.regiaoEfetiva(padrao)    -> região a usar nas contas (SA/NA/EMEA/EA/CN/ALL)
     BSC_FILTROS.anoMes()                 -> {ano, mes} quando a data escolhida cabe em um mês
   ===================================================================== */
(function (w, d) {
  'use strict';

  var T = function (s) { return w.BSC_I18N ? w.BSC_I18N.t(s) : s; };
  var usuarioEhAdmin = function () {
    try { return typeof w.BSC_USER === 'function' && String(w.BSC_USER() || '').trim().toLowerCase() === 'admin'; }
    catch (_) { return false; }
  };
  var timeDesconhecido = function (id, nome) {
    return /^UNK|^OPONENTE_/i.test(String(id || '').trim()) ||
      /^(?:time\\s+)?(?:unknow|unknown|desconhecid[oa])(?:\\s+t?\\d+)?$/i.test(String(nome || '').trim());
  };
  var REGIOES = ['SA', 'NA', 'EMEA', 'EA', 'CN', 'ALL'];
  var TITULO_REGIAO = {
    SA: 'SOUTH AMERICA', NA: 'NORTH AMERICA', EMEA: 'EUROPE, MIDDLE EAST AND AFRICA',
    EA: 'EAST ASIA', CN: 'CHINA', ALL: 'GERAL'
  };
  var NOME_MODO = { bounty: 'Bounty', brawlBall: 'Brawl Ball', gemGrab: 'Gem Grab', hotZone: 'Hot Zone', heist: 'Heist', knockout: 'Knockout' };
  var LIMITE_LISTA = 400;
  var DUAS_HORAS = 2 * 60 * 60 * 1000;

  var vazio = function () {
    return { data: '', de: '', ate: '', regiao: '', time: '', player: '', modo: '', mapa: '', game: '', set: '', tipo: 'todos', amostra: '1' };
  };
  var st = vazio();
  var matches = new Map(), ordenados = [], series = [];
  var cacheChave = null, cacheIds = null;
  var ui = {};
  var regiaoPagina = (w.REGIAO_ATUAL || 'SA').toUpperCase();
  var timer = null;

  /* ---------------- dados ---------------- */
  function parseData(str) {
    var raw = String(str || '').trim();
    var iso = raw.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (iso) {
      var isoTs = new Date(+iso[1], +iso[2] - 1, +iso[3]).getTime();
      return { ts: isoTs, dia: iso[1] + '-' + iso[2] + '-' + iso[3] };
    }
    // "dd/mm/aaaa hh:mm:ss" -> {ts, dia:'aaaa-mm-dd'}
    var p = raw.split(' '), dp = (p[0] || '').split('/');
    if (dp.length !== 3) return { ts: 0, dia: '' };
    var tp = (p[1] || '0:0:0').split(':');
    return {
      ts: new Date(+dp[2], +dp[1] - 1, +dp[0], +tp[0] || 0, +tp[1] || 0, +tp[2] || 0).getTime(),
      dia: dp[2] + '-' + dp[1].padStart(2, '0') + '-' + dp[0].padStart(2, '0')
    };
  }

  function init(rows) {
    matches = new Map();
    (rows || []).forEach(function (r) {
      var id = r.id_partida;
      if (!id) return;
      var m = matches.get(id);
      if (!m) {
        var dt = parseData(r.data_adicao);
        m = {
          id: id, ts: dt.ts, dia: dt.dia,
          regs: new Set(String(r.regiao || '').split('/').filter(Boolean)),
          teams: new Map(), players: [], modo: r.modo || '', mapa: r.mapa || '', tipo: r.tipo || '',
          isMatcherino: String(id).toLowerCase().indexOf('mtcr_') === 0 || String(r.tipo || '').toLowerCase() === 'matcherino'
        };
        matches.set(id, m);
      } else if (String(id).toLowerCase().indexOf('mtcr_') === 0 || String(r.tipo || '').toLowerCase() === 'matcherino') {
        m.isMatcherino = true;
      }
      if (r.id_time && !m.teams.has(r.id_time)) m.teams.set(r.id_time, r.nome_time || r.id_time);
      m.players.push((String(r.player_name || '') + ' ' + String(r.player_tag || '')).toLowerCase());
    });
    ordenados = Array.from(matches.values()).sort(function (a, b) { return a.ts - b.ts; });

    // Série = sequência de games entre os mesmos dois times, com intervalo de até 2h.
    series = [];
    var abertas = new Map();
    ordenados.forEach(function (m) {
      if (m.teams.size !== 2) return;
      var ts = Array.from(m.teams.keys()).sort(), chave = ts.join(' VS ');
      var s = abertas.get(chave);
      if (s && m.ts >= s.fim && (m.ts - s.fim) <= DUAS_HORAS) {
        s.ids.push(m.id); s.fim = m.ts; m.regs.forEach(function (r) { s.regs.add(r); });
      } else {
        s = { key: chave, ids: [m.id], ini: m.ts, fim: m.ts, regs: new Set(m.regs), times: Array.from(m.teams.values()).sort() };
        abertas.set(chave, s); series.push(s);
      }
    });
    cacheChave = null;
    construirUI();
    atualizarListas();
    atualizarBadge();
  }

  function temAtivo() {
    return !!(st.data || st.de || st.ate || st.time || st.player || st.modo || st.mapa || st.game || st.set || st.tipo !== 'todos');
  }

  function casa(m) {
    if (st.data && m.dia !== st.data) return false;
    if (st.de && (!m.dia || m.dia < st.de)) return false;
    if (st.ate && (!m.dia || m.dia > st.ate)) return false;
    if (st.time && !m.teams.has(st.time)) return false;
    if (st.modo && m.modo !== st.modo) return false;
    if (st.mapa && m.mapa !== st.mapa) return false;
    if (st.tipo === 'matcherino' && !m.isMatcherino) return false;
    if (st.tipo === 'tournament' && (m.isMatcherino || m.tipo !== 'tournament')) return false;
    if (st.tipo !== 'todos' && st.tipo !== 'matcherino' && st.tipo !== 'tournament' && m.tipo !== st.tipo) return false;
    if (st.player) {
      var q = st.player.toLowerCase();
      if (!m.players.some(function (p) { return p.indexOf(q) !== -1; })) return false;
    }
    return true;
  }

  function ids() {
    if (!temAtivo()) return null;
    var chave = JSON.stringify([st.data, st.de, st.ate, st.time, st.player, st.modo, st.mapa, st.game, st.set, st.tipo]);
    if (chave === cacheChave) return cacheIds;
    var out = new Set();
    if (st.set) out.add(st.set);
    else if (st.game !== '' && series[+st.game]) series[+st.game].ids.forEach(function (i) { out.add(i); });
    else ordenados.forEach(function (m) { if (casa(m)) out.add(m.id); });
    cacheChave = chave; cacheIds = out;
    return out;
  }

  function regiaoEfetiva(padrao) { return (st.regiao || padrao || regiaoPagina || 'SA').toUpperCase(); }

  function anoMes() {
    var a = st.data || st.de || '', b = st.data || st.ate || st.de || '';
    if (a && b && a.slice(0, 7) === b.slice(0, 7)) return { ano: a.slice(0, 4), mes: a.slice(5, 7) };
    return { ano: null, mes: null };
  }

  /* ---------------- listas dependentes ---------------- */
  function noEscopo(m) {
    var r = regiaoEfetiva();
    return r === 'ALL' || m.regs.has(r);
  }
  function rotulo(m) {
    var nomes = Array.from(m.teams.values()).join(' vs ');
    var dt = m.ts ? new Date(m.ts).toLocaleString(w.BSC_I18N ? w.BSC_I18N.locale() : 'pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : '';
    return (NOME_MODO[m.modo] || m.modo) + ' · ' + m.mapa + ' · ' + dt + ' · ' + nomes;
  }

  function preencher(sel, opcoes, valor, textoTodos) {
    sel.innerHTML = '';
    var o = d.createElement('option'); o.value = ''; o.textContent = textoTodos; sel.appendChild(o);
    opcoes.forEach(function (op) {
      var e = d.createElement('option'); e.value = op[0]; e.textContent = op[1]; sel.appendChild(e);
    });
    sel.value = opcoes.some(function (op) { return String(op[0]) === String(valor); }) ? valor : '';
  }

  function atualizarListas() {
    if (!ui.drawer) return;
    var escopo = ordenados.filter(noEscopo);

    // Times
    var times = new Map();
    var podeVerDesconhecidos = usuarioEhAdmin();
    escopo.forEach(function (m) {
      m.teams.forEach(function (nome, id) {
        if (podeVerDesconhecidos || !timeDesconhecido(id, nome)) times.set(id, nome);
      });
    });
    var listaTimes = Array.from(times.entries()).sort(function (a, b) { return String(a[1]).localeCompare(String(b[1])); });
    preencher(ui.time, listaTimes, st.time, T('Todos'));
    if (st.time && !times.has(st.time)) st.time = '';

    // Modos e mapas
    var modos = new Set(), mapas = new Set();
    escopo.forEach(function (m) {
      if (m.modo) modos.add(m.modo);
      if (m.mapa && (!st.modo || m.modo === st.modo)) mapas.add(m.mapa);
    });
    preencher(ui.modo, Array.from(modos).sort().map(function (x) { return [x, NOME_MODO[x] || x]; }), st.modo, T('Todos'));
    preencher(ui.mapa, Array.from(mapas).sort().map(function (x) { return [x, x]; }), st.mapa, T('Todos'));
    if (st.modo && !modos.has(st.modo)) st.modo = '';
    if (st.mapa && !mapas.has(st.mapa)) st.mapa = '';

    // Séries MD3/MD5 e games individuais que correspondem aos demais filtros
    var base = escopo.filter(casa);
    var baseIds = new Set(base.map(function (m) { return m.id; }));
    var gs = [];
    series.forEach(function (s, i) {
      if (s.ids.some(function (id) { return baseIds.has(id); })) gs.push([String(i), s.times.join(' vs ') + ' · ' + new Date(s.ini).toLocaleDateString(w.BSC_I18N ? w.BSC_I18N.locale() : 'pt-BR') + ' (' + s.ids.length + ')', s.fim]);
    });
    gs.sort(function (a, b) { return b[2] - a[2]; });
    if (gs.length > LIMITE_LISTA) { gs = gs.slice(0, LIMITE_LISTA); }
    preencher(ui.game, gs, st.game, T('Todos'));

    var ss = base.slice().sort(function (a, b) { return b.ts - a.ts; }).slice(0, LIMITE_LISTA).map(function (m) { return [m.id, rotulo(m)]; });
    preencher(ui.set, ss, st.set, T('Todos'));
    if (st.game && !gs.some(function (g) { return g[0] === st.game; })) { /* mantém: Game ignora os outros filtros */ }
    ui.dicaLista.hidden = !(base.length > LIMITE_LISTA);
  }

  function atualizarBadge() {
    if (!ui.badge) return;
    var n = ['data', 'de', 'ate', 'regiao', 'time', 'player', 'modo', 'mapa', 'game', 'set'].filter(function (k) { return st[k]; }).length;
    if (st.tipo !== 'todos') n++;
    if (String(st.amostra) !== '1') n++;
    ui.badge.textContent = n;
    ui.badge.hidden = n === 0;
    ui.btn.title = n + ' ' + T(n === 1 ? 'filtro ativo' : 'filtros ativos');
  }

  function atualizarTitulo() {
    var h1 = d.querySelector('.page-header h1');
    var reg = regiaoEfetiva();
    if (!h1 || !TITULO_REGIAO[reg]) return;
    var no = h1.firstChild;
    while (no && no.nodeType !== 3) no = no.nextSibling;
    if (no) no.nodeValue = '\n                ' + TITULO_REGIAO[reg] + ' INFOS\n                ';
  }

  /* ---------------- aplicar no app ---------------- */
  function aplicar() {
    cacheChave = null;
    // sincroniza com os controles antigos (ficam ocultos, mas o app.js ainda os lê)
    var selTipo = d.getElementById('select-tipo');
    if (selTipo) {
      if (st.tipo && !Array.prototype.some.call(selTipo.options || [], function (option) { return option.value === st.tipo; })) {
        var option = d.createElement('option');
        option.value = st.tipo;
        option.textContent = st.tipo === 'matcherino' ? 'Matcherino' : st.tipo;
        selTipo.appendChild(option);
      }
      selTipo.value = st.tipo;
      selTipo.dispatchEvent(new Event('change', { bubbles: true }));
    }
    var amostra = d.getElementById('sample-picks-meta');
    if (amostra) amostra.value = String(st.amostra || '1');
    atualizarListas();
    atualizarBadge();
    atualizarTitulo();
    if (typeof w.processarDadosGlobais === 'function') w.processarDadosGlobais();
    w.dispatchEvent(new CustomEvent('bscinfos:filters-applied'));
  }
  function agendar() { clearTimeout(timer); timer = setTimeout(aplicar, 250); }

  function limpar() {
    st = vazio();
    sincronizarCampos();
    aplicar();
  }

  function setType(type) {
    var value = String(type || 'todos').trim().toLowerCase();
    if (['todos', 'scrim', 'tournament', 'matcherino'].indexOf(value) < 0) value = 'todos';
    st.tipo = value;
    if (ui.tipo) ui.tipo.value = value;
    aplicar();
  }

  function sincronizarCampos() {
    ui.data.value = st.data; ui.de.value = st.de; ui.ate.value = st.ate; ui.player.value = st.player;
    ui.tipo.value = st.tipo; ui.amostra.value = st.amostra;
    ui.chips.forEach(function (c) { c.setAttribute('aria-pressed', String(st.regiao === c.dataset.reg)); });
  }

  /* ---------------- interface ---------------- */
  function campo(rotuloPt, el, dica) {
    var wrap = d.createElement('div'); wrap.className = 'bsc-f-campo';
    var lb = d.createElement('label'); lb.textContent = rotuloPt;
    wrap.appendChild(lb); wrap.appendChild(el);
    if (dica) wrap.appendChild(dica);
    return wrap;
  }
  function mk(tag, cls, attrs) {
    var e = d.createElement(tag); if (cls) e.className = cls;
    Object.keys(attrs || {}).forEach(function (k) { e.setAttribute(k, attrs[k]); });
    return e;
  }

  function construirUI() {
    if (ui.drawer) return;
    if (!d.querySelector('.filter-container') && !d.getElementById('tela-meta')) return;
    d.body.classList.add('bsc-has-filtros');

    ui.btn = mk('button', 'bsc-filtros-btn', { type: 'button', 'aria-haspopup': 'dialog', 'aria-expanded': 'false' });
    ui.btn.innerHTML = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path fill="currentColor" d="M3 5h18l-7 8v6l-4-2v-4L3 5z"/></svg><span>Filtros</span><b class="bsc-f-badge" hidden>0</b>';
    ui.badge = ui.btn.querySelector('b');

    ui.backdrop = mk('div', 'bsc-filtros-backdrop');
    ui.drawer = mk('aside', 'bsc-filtros-drawer', { role: 'dialog', 'aria-label': 'Filtros', 'aria-hidden': 'true' });

    var head = mk('div', 'bsc-f-head');
    head.innerHTML = '<strong>FILTROS</strong>';
    var fechar = mk('button', 'bsc-f-fechar', { type: 'button', 'aria-label': 'Fechar' });
    fechar.textContent = '×';
    head.appendChild(fechar);

    var corpo = mk('div', 'bsc-f-corpo');

    ui.data = mk('input', '', { type: 'date' });
    ui.de = mk('input', '', { type: 'date' });
    ui.ate = mk('input', '', { type: 'date' });
    var intervalo = mk('div', 'bsc-f-duplo');
    var cDe = campo('De', ui.de), cAte = campo('Até', ui.ate);
    cDe.classList.add('bsc-f-sub'); cAte.classList.add('bsc-f-sub');
    intervalo.appendChild(cDe); intervalo.appendChild(cAte);

    var chips = mk('div', 'bsc-f-chips'); ui.chips = [];
    REGIOES.forEach(function (r) {
      var c = mk('button', 'bsc-f-chip', { type: 'button', 'data-reg': r, 'aria-pressed': 'false' });
      c.textContent = r;
      c.addEventListener('click', function () {
        st.regiao = (st.regiao === r) ? '' : r;
        st.time = ''; st.modo = ''; st.mapa = ''; st.game = ''; st.set = '';
        sincronizarCampos(); aplicar();
      });
      chips.appendChild(c); ui.chips.push(c);
    });

    ui.time = mk('select'); ui.modo = mk('select'); ui.mapa = mk('select');
    ui.game = mk('select'); ui.set = mk('select'); ui.tipo = mk('select');
    ui.player = mk('input', '', { type: 'text', 'data-i18n-ph': 'Digite o nick ou a tag', placeholder: T('Digite o nick ou a tag'), autocomplete: 'off' });
    ui.amostra = mk('input', '', { type: 'number', min: '1', step: '1' });
    [['todos', 'Todos'], ['scrim', 'Scrim'], ['tournament', 'Tournament'], ['matcherino', 'Matcherino']].forEach(function (o) {
      var e = d.createElement('option'); e.value = o[0]; e.textContent = o[1]; ui.tipo.appendChild(e);
    });
    ui.dicaLista = mk('small', 'bsc-f-dica'); ui.dicaLista.textContent = 'Refine os filtros para listar'; ui.dicaLista.hidden = true;

    corpo.appendChild(campo('Data (específica)', ui.data));
    corpo.appendChild(campo('Data (de um dia até outro)', intervalo));
    corpo.appendChild(campo('Região', chips));
    corpo.appendChild(campo('Time', ui.time));
    corpo.appendChild(campo('Player', ui.player));
    corpo.appendChild(campo('Modo', ui.modo));
    corpo.appendChild(campo('Mapa', ui.mapa));
    corpo.appendChild(campo('Game (partida inteira)', ui.game));
    corpo.appendChild(campo('Série (MD3/MD5)', ui.set, ui.dicaLista));
    corpo.appendChild(campo('Tipo', ui.tipo));
    corpo.appendChild(campo('Amostra mínima de picks', ui.amostra));

    var rodape = mk('div', 'bsc-f-rodape');
    var limparBtn = mk('button', 'bsc-f-limpar', { type: 'button' });
    limparBtn.textContent = 'LIMPAR FILTROS';
    rodape.appendChild(limparBtn);

    ui.drawer.appendChild(head); ui.drawer.appendChild(corpo); ui.drawer.appendChild(rodape);
    d.body.appendChild(ui.btn); d.body.appendChild(ui.backdrop); d.body.appendChild(ui.drawer);

    function abrir(v) {
      d.body.classList.toggle('bsc-filtros-aberto', v);
      ui.drawer.setAttribute('aria-hidden', String(!v));
      ui.btn.setAttribute('aria-expanded', String(v));
      if (v) fechar.focus(); else ui.btn.focus();
    }
    ui.btn.addEventListener('click', function () { abrir(!d.body.classList.contains('bsc-filtros-aberto')); });
    fechar.addEventListener('click', function () { abrir(false); });
    ui.backdrop.addEventListener('click', function () { abrir(false); });
    d.addEventListener('keydown', function (e) { if (e.key === 'Escape' && d.body.classList.contains('bsc-filtros-aberto')) abrir(false); });
    limparBtn.addEventListener('click', limpar);

    // eventos dos campos
    ui.data.addEventListener('change', function () { st.data = ui.data.value; if (st.data) { st.de = ''; st.ate = ''; ui.de.value = ''; ui.ate.value = ''; } st.game = ''; st.set = ''; aplicar(); });
    ui.de.addEventListener('change', function () { st.de = ui.de.value; if (st.de) { st.data = ''; ui.data.value = ''; } st.game = ''; st.set = ''; aplicar(); });
    ui.ate.addEventListener('change', function () { st.ate = ui.ate.value; if (st.ate) { st.data = ''; ui.data.value = ''; } st.game = ''; st.set = ''; aplicar(); });
    ui.time.addEventListener('change', function () { st.time = ui.time.value; st.game = ''; st.set = ''; aplicar(); });
    ui.player.addEventListener('input', function () { st.player = ui.player.value.trim(); st.game = ''; st.set = ''; atualizarBadge(); agendar(); });
    ui.modo.addEventListener('change', function () { st.modo = ui.modo.value; st.mapa = ''; st.game = ''; st.set = ''; aplicar(); });
    ui.mapa.addEventListener('change', function () { st.mapa = ui.mapa.value; st.game = ''; st.set = ''; aplicar(); });
    ui.game.addEventListener('change', function () { st.game = ui.game.value; st.set = ''; aplicar(); });
    ui.set.addEventListener('change', function () { st.set = ui.set.value; st.game = ''; aplicar(); });
    ui.tipo.addEventListener('change', function () { st.tipo = ui.tipo.value; aplicar(); });
    ui.amostra.addEventListener('input', function () { st.amostra = ui.amostra.value || '1'; atualizarBadge(); agendar(); });

    sincronizarCampos();
    if (w.BSC_I18N) w.BSC_I18N.apply(ui.drawer);
    if (w.BSC_I18N) w.BSC_I18N.apply(ui.btn);
    if (w.BSC_I18N) w.BSC_I18N.onChange(function () { atualizarListas(); atualizarBadge(); ui.player.setAttribute('placeholder', T('Digite o nick ou a tag')); });
  }

  w.BSC_FILTROS = {
    init: init, ids: ids, regiaoEfetiva: regiaoEfetiva, anoMes: anoMes,
    estado: function () { return st; }, limpar: limpar, setType: setType
  };
})(window, document);
