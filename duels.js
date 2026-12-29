/* BSCinfos DUELS — duelo contra bot usando os dados reais do draft. */
(function (w, d) {
  'use strict';

  var MODES = ['Brawl Ball', 'Gem Grab', 'Hot Zone', 'Heist', 'Bounty', 'Knockout'];
  var REGIONS = ['SA', 'NA', 'EMEA', 'EA', 'CN', 'ALL'];
  var REGION_LABELS = { SA: 'South America', NA: 'North America', EMEA: 'Europe / Middle East / Africa', EA: 'East Asia', CN: 'China', ALL: 'Todas as regiões' };
  var MODE_KEYS = {
    'Brawl Ball': 'brawlBall', 'Gem Grab': 'gemGrab', 'Hot Zone': 'hotZone',
    'Heist': 'heist', 'Bounty': 'bounty', 'Knockout': 'knockout'
  };
  var MODE_ICONS = {
    'Brawl Ball': 'brawlball', 'Gem Grab': 'gemgrab', 'Hot Zone': 'hotzone',
    'Heist': 'heist', 'Bounty': 'bounty', 'Knockout': 'knockout'
  };
  var SLOT_IDS = ['slot-b0','slot-b1','slot-b2','slot-b3','slot-b4','slot-b5','slot-pA1','slot-pA2','slot-pA3','slot-pV1','slot-pV2','slot-pV3'];
  var state = {
    match: null, userSide: 'blue', botSide: 'red', running: false, botBusy: false,
    botSelecting: false, picks: { blue: [], red: [] }, bans: { blue: [], red: [] },
    mapBanRecords: [], mapBanReady: false, myPlan: null, mapMeta: [], matchStatsIndex: Object.create(null), finishHandled: false
  };
  var home, turnbar, resultNode, originalClick = null;

  function el(tag, cls, text) {
    var node = d.createElement(tag);
    if (cls) node.className = cls;
    if (text !== undefined && text !== null) node.textContent = String(text);
    return node;
  }
  function norm(value) {
    return String(value || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]/g, '');
  }
  function api() { return w.BSC_DRAFT_DATA_API || null; }
  function rows(raw) {
    var a = api();
    if (!a) return [];
    try { return raw ? a.getRawRows() : a.getRows(); } catch (e) { return []; }
  }
  function userName() {
    try { return String(typeof w.BSC_USER === 'function' ? w.BSC_USER() : 'guest').trim() || 'guest'; }
    catch (e) { return 'guest'; }
  }
  function modeAsset(mode) {
    try {
      if (w.BSC_ASSETS && typeof w.BSC_ASSETS.modoUrl === 'function') return w.BSC_ASSETS.modoUrl(mode);
    } catch (e) {}
    return 'element/modes/' + (MODE_ICONS[mode] || norm(mode)) + '.png';
  }
  function mapAsset(map) {
    try {
      var item = w.BSC_ASSETS && w.BSC_ASSETS.mapa(map);
      if (item && item.img) return item.img;
    } catch (e) {}
    return 'element/maps/' + norm(map) + '.png';
  }
  function brawlerAsset(name) {
    try {
      if (w.BSC_ASSETS && typeof w.BSC_ASSETS.pin === 'function') {
        var pin = w.BSC_ASSETS.pin(name);
        if (pin) return pin;
      }
    } catch (e) {}
    if (norm(name) === 'thunderfrogs') return 'https://cdn.brawlify.com/brawlers/emoji/16000111.png';
    return 'brawlers/' + norm(name) + '.png';
  }
  function dateValue(row) {
    return row.data_adicao || row.data || row.date || row.data_jogo || row.data_partida || row.created_at || row.timestamp || '';
  }
  function parseDate(value) {
    if (value === undefined || value === null || value === '') return 0;
    if (typeof value === 'number') return value > 1000000000000 ? value : value * 1000;
    var raw = String(value).trim();
    var iso = raw.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (iso) return new Date(Number(iso[1]), Number(iso[2]) - 1, Number(iso[3])).getTime();
    var br = raw.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})(?:\s+(\d{1,2}):(\d{2})(?::(\d{2}))?)?/);
    if (br) return new Date(Number(br[3]), Number(br[2]) - 1, Number(br[1]), Number(br[4] || 0), Number(br[5] || 0), Number(br[6] || 0)).getTime();
    var parsed = Date.parse(raw);
    return Number.isFinite(parsed) ? parsed : 0;
  }
  function topMaps(mode, sourceRows, limit, fromDate) {
    var counts = Object.create(null);
    (sourceRows || []).forEach(function (row, index) {
      if (norm(row.modo) !== norm(mode)) return;
      var map = String(row.mapa || '').trim();
      if (!map) return;
      if (fromDate) {
        var timestamp = parseDate(dateValue(row));
        if (!timestamp || timestamp < fromDate) return;
      }
      var key = norm(map);
      if (!counts[key]) counts[key] = { name: map, gameIds: Object.create(null), fallbackRows: 0, games: 0 };
      // Cada partida pode gerar várias linhas no histórico (uma por jogador).
      // Conta id_partida uma única vez para comparar mapas por jogos, não por picks.
      var gameId = row.id_partida || row.id_jogo || row.id_game;
      if (gameId !== undefined && gameId !== null && String(gameId).trim()) {
        counts[key].gameIds[String(gameId)] = true;
      } else {
        counts[key].fallbackRows += 1;
      }
    });
    return Object.keys(counts).map(function (key) {
      var item = counts[key];
      item.games = Object.keys(item.gameIds).length || item.fallbackRows;
      return { name: item.name, games: item.games };
    }).sort(function (a, b) { return b.games - a.games || a.name.localeCompare(b.name); })
      .slice(0, limit || 5);
  }
  function firstOfMonth() {
    var now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1).getTime();
  }
  function optionButton(title, subtitle, image, callback, badge) {
    var button = el('button', 'duels-option');
    button.type = 'button';
    if (image) {
      var img = el('img', 'duels-option-image');
      img.src = image; img.alt = ''; img.loading = 'lazy';
      img.onerror = function () { img.style.visibility = 'hidden'; };
      button.appendChild(img);
    }
    var copy = el('span', 'duels-option-copy');
    copy.appendChild(el('strong', '', title));
    if (subtitle) copy.appendChild(el('small', '', subtitle));
    button.appendChild(copy);
    if (badge) button.appendChild(el('span', 'duels-option-badge', badge));
    button.addEventListener('click', callback);
    return button;
  }
  function shell(title, subtitle, back) {
    home.innerHTML = '';
    var header = el('header', 'duels-home-header');
    header.appendChild(el('span', 'duels-eyebrow', 'BSCINFOS · COMPETITIVE LAB'));
    header.appendChild(el('h1', '', title));
    header.appendChild(el('p', '', subtitle));
    home.appendChild(header);
    var body = el('div', 'duels-home-body');
    home.appendChild(body);
    if (back) {
      var backButton = el('button', 'duels-back', '← Voltar');
      backButton.type = 'button';
      backButton.addEventListener('click', back);
      body.appendChild(backButton);
    }
    return body;
  }
  function showHome() {
    var body = shell('DUELS', 'Treine drafts competitivos contra a L.I.B.', null);
    var grid = el('div', 'duels-options-grid');
    grid.appendChild(optionButton('ONLINE', 'Partidas online · em breve', 'element/geral.png', function () {
      window.alert('ONLINE estará disponível em breve.');
    }, 'EM BREVE'));
    grid.appendChild(optionButton('VS BOT', 'Monte um draft contra a inteligência do BSCinfos', 'favicon.png', showBotModes));
    body.appendChild(grid);
    var foot = el('p', 'duels-footnote', 'O bot usa o mapa, a região, a META e os dados de brawlers disponíveis no sistema.');
    body.appendChild(foot);
  }
  function showBotModes() {
    var body = shell('VS BOT', 'Escolha como definir a partida.', showHome);
    var grid = el('div', 'duels-options-grid');
    grid.appendChild(optionButton('SELECT MATCH', 'Escolha o modo, um dos 5 mapas mais jogados e a ordem de pick.', 'element/tournament.png', function () {
      ensureData(function (sourceRows) {
        state.sourceRows = sourceRows;
        showSelectMode();
      });
    }));
    grid.appendChild(optionButton('RANDOM MATCH', 'Sorteio baseado nos mapas mais jogados neste mês.', 'element/time.png', randomMatch));
    body.appendChild(grid);
  }
  function ensureData(callback) {
    var a = api();
    if (a && rows(true).length) { callback(rows(true)); return; }
    var body = shell('CARREGANDO DADOS', 'Lendo o histórico para montar a partida...', showBotModes);
    body.appendChild(el('div', 'duels-loading-line'));
    if (typeof w.carregarCSVDraft === 'function') {
      w.carregarCSVDraft(function () {
        var raw = rows(true);
        if (!raw.length) {
          var note = el('p', 'duels-empty', 'Não foi possível carregar o histórico. Tente novamente quando a leitura de dados estiver disponível.');
          home.querySelector('.duels-home-body').appendChild(note);
          return;
        }
        callback(raw);
      });
    } else {
      body.appendChild(el('p', 'duels-empty', 'O leitor de dados do draft não foi inicializado.'));
    }
  }
  function showSelectMode() {
    var body = shell('SELECT MATCH · MODO', 'Escolha um dos seis modos principais.', showBotModes);
    var grid = el('div', 'duels-mode-grid');
    MODES.forEach(function (mode) {
      var maps = topMaps(mode, state.sourceRows || rows(true), 5, 0);
      var count = maps.reduce(function (sum, map) { return sum + map.games; }, 0);
      grid.appendChild(optionButton(mode, maps.length ? maps.length + ' mapas com histórico · ' + count.toLocaleString('pt-BR') + ' registros' : 'Sem partidas no histórico', modeAsset(mode), function () {
        if (!maps.length) { window.alert('Não há partidas registradas para este modo.'); return; }
        state.selectedMode = mode;
        state.selectMaps = maps;
        showSelectMap();
      }));
    });
    body.appendChild(grid);
  }
  function showSelectMap() {
    var body = shell('SELECT MATCH · MAPA', 'Escolha entre os 5 mapas mais jogados deste modo.', showSelectMode);
    var grid = el('div', 'duels-map-grid');
    (state.selectMaps || []).forEach(function (item, index) {
      grid.appendChild(optionButton(item.name, item.games.toLocaleString('pt-BR') + ' partidas', mapAsset(item.name), function () {
        state.selectedMap = item.name;
        showSelectOrder();
      }, '#' + (index + 1)));
    });
    body.appendChild(grid);
  }
  function showSelectOrder() {
    var body = shell('SELECT MATCH · PICK', 'Defina quem terá a primeira escolha durante os picks.', showSelectMap);
    var grid = el('div', 'duels-order-grid');
    grid.appendChild(optionButton('FIRST', 'Você recebe o first pick.', 'element/blueside.png', function () {
      startGame({ mode: state.selectedMode, map: state.selectedMap, order: 'FIRST', region: 'ALL', source: 'SELECT MATCH' });
    }, 'AZUL'));
    grid.appendChild(optionButton('LAST', 'Você recebe o last pick.', 'element/redside.png', function () {
      startGame({ mode: state.selectedMode, map: state.selectedMap, order: 'LAST', region: 'ALL', source: 'SELECT MATCH' });
    }, 'VERMELHO'));
    body.appendChild(grid);
    body.appendChild(el('p', 'duels-footnote', 'SELECT MATCH usa a base geral (ALL) para as sugestões do bot.'));
  }
  function randomMatch() {
    ensureData(function (sourceRows) {
      var cutoff = firstOfMonth();
      var eligible = MODES.map(function (mode) {
        return { mode: mode, maps: topMaps(mode, sourceRows, 3, cutoff) };
      }).filter(function (entry) { return entry.maps.length > 0; });
      if (!eligible.length) {
        var body = shell('RANDOM MATCH', 'Não há partidas registradas neste mês para os seis modos principais.', showBotModes);
        body.appendChild(el('p', 'duels-empty', 'O sorteio usa registros desde o dia 1º deste mês. Tente novamente após a próxima leitura de dados.'));
        return;
      }
      var modeEntry = eligible[Math.floor(Math.random() * eligible.length)];
      var mapEntry = modeEntry.maps[Math.floor(Math.random() * modeEntry.maps.length)];
      var order = Math.random() < 0.5 ? 'FIRST' : 'LAST';
      state.randomMatch = { mode: modeEntry.mode, map: mapEntry.name, order: order, source: 'RANDOM MATCH' };
      showRandomRegion();
    });
  }
  function showRandomTimer() {
    var match = state.randomMatch;
    var body = shell('RANDOM MATCH · TEMPO', 'Escolha o tempo disponível para cada fase do draft.', showRandomRegion);
    var grid = el('div', 'duels-timer-grid');
    [
      { multiplier: 1.0, seconds: 20, label: '1.0x' },
      { multiplier: 1.5, seconds: 30, label: '1.5x' },
      { multiplier: 2.0, seconds: 40, label: '2.0x' }
    ].forEach(function (choice) {
      var button = optionButton(choice.label, choice.seconds + ' segundos por fase', 'element/time.png', function () {
        match.timerMultiplier = choice.multiplier;
        match.timerSeconds = choice.seconds;
        startGame(match);
      }, choice.seconds + 's');
      button.classList.add('duels-timer-option');
      grid.appendChild(button);
    });
    body.appendChild(grid);
  }
  function showRandomRegion() {
    var match = state.randomMatch;
    var body = shell('RANDOM MATCH', 'O sorteio foi concluído. Escolha a região usada pelo bot.', showBotModes);
    var summary = el('div', 'duels-random-summary');
    var mapImage = el('img', '');
    mapImage.src = mapAsset(match.map); mapImage.alt = match.map;
    summary.appendChild(mapImage);
    var copy = el('div', 'duels-random-copy');
    copy.appendChild(el('strong', '', match.mode));
    copy.appendChild(el('span', '', match.map));
    copy.appendChild(el('small', '', match.order + ' PICK · ' + new Date().toLocaleDateString('pt-BR')));
    summary.appendChild(copy);
    body.appendChild(summary);
    var grid = el('div', 'duels-region-grid');
    REGIONS.forEach(function (region) {
      var button = el('button', 'duels-region-option');
      button.type = 'button';
      var img = el('img', '');
      img.src = 'element/' + region.toLowerCase() + '.png'; img.alt = '';
      img.onerror = function () { img.style.visibility = 'hidden'; };
      button.appendChild(img);
      button.appendChild(el('strong', '', region));
      button.appendChild(el('small', '', REGION_LABELS[region]));
      button.addEventListener('click', function () {
        match.region = region;
        showRandomTimer();
      });
      grid.appendChild(button);
    });
    body.appendChild(grid);
  }
  function loadMapBans() {
    if (state.mapBanReady) return Promise.resolve(state.mapBanRecords);
    return fetch('data/api/matcherino_map_bans.json?v=20261229-duels1', { cache: 'force-cache' })
      .then(function (response) { if (!response.ok) throw new Error('HTTP ' + response.status); return response.json(); })
      .then(function (json) {
        state.mapBanRecords = Array.isArray(json.records) ? json.records : [];
        state.mapBanReady = true;
        return state.mapBanRecords;
      }).catch(function () {
        state.mapBanRecords = []; state.mapBanReady = true; return [];
      });
  }
  function mapBanCounts() {
    var result = Object.create(null), match = state.match;
    (state.mapBanRecords || []).forEach(function (record) {
      if (norm(record.modo) !== norm(match.mode) || norm(record.mapa) !== norm(match.map)) return;
      if (match.region !== 'ALL' && String(record.regiao || '').toUpperCase() !== match.region) return;
      (record.brawlers || []).forEach(function (item) {
        var key = norm(item.brawler);
        if (!key) return;
        result[key] = (result[key] || 0) + Number(item.bans || 0);
      });
    });
    return result;
  }
  function readMyPlan() {
    try {
      var key = 'bsc_my_analysis_v1_' + userName().toLowerCase().replace(/[^a-z0-9_-]/g, '_');
      var saved = JSON.parse(w.localStorage.getItem(key) || '{}');
      var analyses = saved.analyses || {};
      var targetMode = MODE_KEYS[state.match.mode] || state.match.mode;
      var foundKey = Object.keys(analyses).find(function (item) {
        var parts = item.split('::');
        return norm(parts[0]) === norm(targetMode) && norm(parts.slice(1).join('::')) === norm(state.match.map);
      });
      if (!foundKey) return null;
      var analysis = analyses[foundKey] || {};
      var phase = state.match.order === 'FIRST' ? 'first' : 'last';
      var comps = analysis[phase] && Array.isArray(analysis[phase].comps) ? analysis[phase].comps : [];
      var comp = comps.find(function (item) {
        return item && (item.pick || (Array.isArray(item.bans) && item.bans.some(Boolean)));
      });
      return comp ? { phase: phase, bans: (comp.bans || []).filter(Boolean), pick: comp.pick || null, key: foundKey } : null;
    } catch (e) { return null; }
  }
  function createInsightPanel() {
    var host = d.getElementById('info-panels');
    if (!host) return;
    var old = d.getElementById('duels-insights');
    if (old) old.remove();
    var panel = el('div', 'side-panel duels-insights');
    panel.id = 'duels-insights';
    var title = el('div', 'panel-title', 'MAP DATA & MY ANALISYS');
    panel.appendChild(title);
    var grid = el('div', 'duels-insight-grid');
    var bansCol = el('section', 'duels-insight-col');
    bansCol.appendChild(el('h4', '', 'BANS DO MAPA'));
    var counts = mapBanCounts();
    var sortedBans = Object.keys(counts).map(function (key) { return { key: key, count: counts[key] }; })
      .sort(function (a, b) { return b.count - a.count; }).slice(0, 6);
    if (!sortedBans.length) bansCol.appendChild(el('p', 'duels-insight-empty', 'Sem bans de Matcherino para este mapa e região.'));
    sortedBans.forEach(function (item) {
      var name = brawlerName(item.key);
      bansCol.appendChild(insightRow(name, item.count + ' bans'));
    });
    var planCol = el('section', 'duels-insight-col');
    planCol.appendChild(el('h4', '', 'MY ANALISYS'));
    if (!state.myPlan) {
      planCol.appendChild(el('p', 'duels-insight-empty', 'Nenhum preset salvo para este mapa.'));
    } else {
      state.myPlan.bans.forEach(function (name, i) {
        planCol.appendChild(insightRow(name, 'Ban ' + (i + 1)));
      });
      if (state.myPlan.pick) planCol.appendChild(insightRow(state.myPlan.pick, 'Pick planejado'));
    }
    grid.appendChild(bansCol); grid.appendChild(planCol);
    panel.appendChild(grid);
    host.insertBefore(panel, host.firstChild);
  }
  function brawlerName(key) {
    var list = api() && api().getBrawlers ? api().getBrawlers() : [];
    return list.find(function (name) { return norm(name) === key; }) || key;
  }
  function insightRow(name, detail) {
    var row = el('div', 'duels-insight-row');
    var img = el('img', '');
    img.src = brawlerAsset(name); img.alt = name; img.loading = 'lazy';
    img.onerror = function () { img.style.visibility = 'hidden'; };
    row.appendChild(img);
    var copy = el('span', '');
    copy.appendChild(el('strong', '', name));
    copy.appendChild(el('small', '', detail));
    row.appendChild(copy);
    return row;
  }
  function setTurnMessage() {
    if (!turnbar || !state.running) return;
    var step = activeStep();
    if (!step) {
      turnbar.innerHTML = '';
      turnbar.appendChild(el('strong', '', 'Draft concluído'));
      turnbar.appendChild(el('span', '', 'Preparando análise final...'));
      return;
    }
    var isUser = step.team === state.userSide;
    turnbar.innerHTML = '';
    turnbar.appendChild(el('span', 'duels-turn-pill', isUser ? 'SUA VEZ' : 'VEZ DO BOT'));
    turnbar.appendChild(el('strong', '', (step.type === 'ban' ? 'BAN' : 'PICK') + ' · ' + (step.team === 'blue' ? 'BLUE SIDE' : 'RED SIDE')));
    turnbar.appendChild(el('small', '', isUser ? 'Escolha um brawler na lista.' : 'O L.I.B está avaliando os dados do mapa...'));
    turnbar.classList.toggle('duels-bot-turn', !isUser);
  }
  function activeStep() {
    var slot = d.querySelector('.slot.active-blue, .slot.active-red');
    if (!slot) return null;
    return {
      slot: slot.id,
      team: slot.classList.contains('active-blue') ? 'blue' : 'red',
      type: slot.id.indexOf('slot-b') === 0 ? 'ban' : 'pick'
    };
  }
  function recordChoice(step, name, side) {
    var target = step.type === 'ban' ? state.bans[side] : state.picks[side];
    target.push(name);
  }
  function allSlotsFilled() {
    return SLOT_IDS.every(function (id) {
      var slot = d.getElementById(id);
      return slot && slot.querySelector('.slot-assets');
    });
  }
  function buildMatchStatsIndex() {
    var a = api();
    var source = a && typeof a.getRows === 'function' ? a.getRows() : [];
    var groups = Object.create(null);
    var index = Object.create(null);
    (Array.isArray(source) ? source : []).forEach(function (row, i) {
      if (norm(row.modo) !== norm(state.match.mode) || norm(row.mapa) !== norm(state.match.map)) return;
      var name = String(row.pick || '').trim();
      if (!name) return;
      var matchId = String(row.id_partida || row.id_jogo || ('row-' + i));
      if (!groups[matchId]) groups[matchId] = [];
      groups[matchId].push(row);
      var key = norm(name);
      if (!index[key]) index[key] = { counters: Object.create(null), synergies: Object.create(null) };
    });
    Object.keys(groups).forEach(function (matchId) {
      var players = groups[matchId];
      players.forEach(function (own) {
        var ownName = norm(own.pick);
        var entry = index[ownName];
        if (!entry) return;
        players.forEach(function (other) {
          if (other === own || norm(other.pick) === ownName) return;
          var otherName = norm(other.pick);
          if (String(own.id_time || '') === String(other.id_time || '')) {
            entry.synergies[otherName] = (entry.synergies[otherName] || 0) + 1;
          } else {
            entry.counters[otherName] = (entry.counters[otherName] || 0) + 1;
          }
        });
      });
    });
    return index;
  }
  function matchStat(name) {
    return state.matchStatsIndex[norm(name)] || { counters: Object.create(null), synergies: Object.create(null) };
  }
  function pickCandidates(step) {
    var a = api();
    var brawlers = a && a.getBrawlers ? a.getBrawlers() : [];
    var mapMeta = state.mapMeta || [];
    var banCounts = mapBanCounts();
    var metaBy = Object.create(null);
    mapMeta.forEach(function (item) { metaBy[norm(item.nome)] = item; });
    var picked = state.picks.blue.concat(state.picks.red).map(norm);
    var allBans = state.bans.blue.concat(state.bans.red).map(norm);
    var ownBans = state.bans[step.team].map(norm);
    var humanPicks = state.picks[state.userSide];
    var botPicks = state.picks[state.botSide];

    var candidates = brawlers.filter(function (name) {
      var key = norm(name);
      if (picked.indexOf(key) >= 0 || ownBans.indexOf(key) >= 0) return false;
      if (step.type === 'pick' && allBans.indexOf(key) >= 0) return false;
      return true;
    }).map(function (name) {
      var key = norm(name);
      var meta = metaBy[key] || { picks: 0, wr: 50 };
      var score = step.type === 'ban'
        ? Number(banCounts[key] || 0) * 1.6 + Number(meta.picks || 0) * 0.28 + Number(meta.wr || 50) * 0.07
        : Number(meta.picks || 0) * 0.65 + Number(meta.wr || 50) * 0.34;
      if (step.type === 'ban' && state.myPlan && state.myPlan.pick && norm(state.myPlan.pick) === key) score += 18;
      return { name: name, score: score, picks: Number(meta.picks || 0), wr: Number(meta.wr || 50) };
    }).sort(function (a, b) { return b.score - a.score || b.picks - a.picks; });

    if (!candidates.length) return null;
    // Bans use map-ban + META directly; do not run expensive brawler matchup analytics.
    if (step.type === 'ban') {
      var banPool = candidates.slice(0, Math.min(5, candidates.length));
      return banPool[Math.floor(Math.random() * banPool.length)].name;
    }

    // The full historical counter/synergy calculation is comparatively expensive.
    // Restrict it to a small shortlist so the interface stays responsive.
    var shortlist = candidates.slice(0, Math.min(8, candidates.length));
    shortlist.forEach(function (candidate) {
      var stats = matchStat(candidate.name);
      humanPicks.forEach(function (enemy) {
        if (stats.counters[norm(enemy)]) candidate.score += 10;
      });
      botPicks.forEach(function (ally) {
        if (stats.synergies[norm(ally)]) candidate.score += 3.5;
      });
    });
    shortlist.sort(function (a, b) { return b.score - a.score || b.picks - a.picks; });
    var pickPool = shortlist.slice(0, Math.min(5, shortlist.length));
    return pickPool[Math.floor(Math.random() * pickPool.length)].name;
  }
  function botTurn() {
    if (!state.running || state.botBusy || state.finishHandled) return;
    var step = activeStep();
    if (!step) {
      if (allSlotsFilled()) finishGame();
      return;
    }
    if (step.team !== state.botSide) {
      setTurnMessage();
      return;
    }

    state.botBusy = true;
    state.botSelecting = true;
    try {
      var name = pickCandidates(step);
      var available = api() && api().getBrawlers ? api().getBrawlers() : [];
      if (!name || !available.some(function (item) { return norm(item) === norm(name); })) {
        name = available.find(function (item) {
          return !state.picks.blue.concat(state.picks.red).some(function (v) { return norm(v) === norm(item); }) &&
            (step.type === 'ban' || !state.bans.blue.concat(state.bans.red).some(function (v) { return norm(v) === norm(item); }));
        });
      }
      if (!name) throw new Error('Não há Brawlers disponíveis para esta escolha.');

      var beforeSlot = step.slot;
      var beforeTeam = step.team;
      var id = norm(name);
      originalClick(name, id);

      // If a BLUE confirmation is ever required by the draft engine, confirm
      // immediately rather than leaving a pre-selection on the board.
      var stillOnSameSlot = activeStep();
      if (stillOnSameSlot && stillOnSameSlot.slot === beforeSlot && beforeTeam === 'blue' &&
          typeof w.confirmarBlueSelection === 'function') {
        w.confirmarBlueSelection();
      }

      var after = activeStep();
      if (after && after.slot === beforeSlot) {
        throw new Error('A seleção não avançou para o próximo turno.');
      }
      recordChoice(step, name, step.team);
      setTurnMessage();
      if (allSlotsFilled()) {
        window.setTimeout(finishGame, 100);
      } else {
        window.setTimeout(botTurn, 160);
      }
    } catch (error) {
      console.error('[DUELS] Falha na escolha do bot:', error);
      setTurnMessage();
      // Recover with a valid random pick; this avoids leaving the draft blocked.
      var retryStep = activeStep();
      if (retryStep && retryStep.team === state.botSide) {
        var list = api() && api().getBrawlers ? api().getBrawlers() : [];
        var fallback = list.filter(function (item) {
          var key = norm(item);
          if (state.picks.blue.concat(state.picks.red).some(function (v) { return norm(v) === key; })) return false;
          if (retryStep.type === 'pick' && state.bans.blue.concat(state.bans.red).some(function (v) { return norm(v) === key; })) return false;
          return true;
        });
        if (fallback.length) {
          var chosen = fallback[Math.floor(Math.random() * fallback.length)];
          try {
            originalClick(chosen, norm(chosen));
            var afterFallback = activeStep();
            if (afterFallback && afterFallback.slot === retryStep.slot && retryStep.team === 'blue' &&
                typeof w.confirmarBlueSelection === 'function') w.confirmarBlueSelection();
            var next = activeStep();
            if (!next || next.slot !== retryStep.slot) {
              recordChoice(retryStep, chosen, retryStep.team);
              if (allSlotsFilled()) window.setTimeout(finishGame, 100);
              else window.setTimeout(botTurn, 160);
            }
          } catch (fallbackError) {
            console.error('[DUELS] Falha na recuperação do bot:', fallbackError);
          }
        }
      }
    } finally {
      state.botSelecting = false;
      state.botBusy = false;
    }
  }
  function installAutoChoiceListener() {
    if (w.__BSC_DUELS_AUTO_CHOICE_LISTENER__) return;
    w.__BSC_DUELS_AUTO_CHOICE_LISTENER__ = true;
    w.addEventListener('bscDraftAutoChoice', function (event) {
      if (!state.running || !event || !event.detail || !Array.isArray(event.detail.choices)) return;
      event.detail.choices.forEach(function (choice) {
        if (choice && choice.step && choice.name) recordChoice(choice.step, choice.name, choice.step.team);
      });
      setTurnMessage();
      window.setTimeout(botTurn, 180);
      window.setTimeout(function () { if (allSlotsFilled()) finishGame(); }, 850);
    });
  }
  function installHumanControl() {
    if (typeof w.clicarBrawler !== 'function' || w.clicarBrawler.__duelsWrapped) return;
    originalClick = w.clicarBrawler;
    var wrapped = function (name, id) {
      if (!state.running || state.botSelecting) return originalClick(name, id);
      var step = activeStep();
      if (!step || step.team !== state.userSide || state.botBusy) return;
      var before = step.slot;
      originalClick(name, id);
      if (step.team === 'blue') originalClick(name, id);
      var after = activeStep();
      if (!after || after.slot !== before) {
        recordChoice(step, name, step.team);
        setTurnMessage();
        window.setTimeout(botTurn, 350);
        window.setTimeout(function () { if (allSlotsFilled()) finishGame(); }, 900);
      }
    };
    wrapped.__duelsWrapped = true;
    w.clicarBrawler = wrapped;
  }
  function ensureBoardDownloadButton() {
    var draftArea = d.getElementById('draft-area');
    var boardWrap = d.getElementById('vertical-layout');
    if (!draftArea || !boardWrap) return null;
    var button = d.getElementById('duels-board-download');
    if (!button) {
      button = el('button', 'duels-board-download', 'BAIXAR IMAGEM DO DRAFT');
      button.id = 'duels-board-download';
      button.type = 'button';
      button.hidden = true;
      button.addEventListener('click', function () {
        if (typeof w.baixarImagemDraft === 'function') w.baixarImagemDraft();
        else window.alert('O download do tabuleiro não está disponível.');
      });
      boardWrap.insertAdjacentElement('afterend', button);
    }
    return button;
  }
  function startGame(match) {
    state.match = match;
    state.userSide = 'blue';
    state.botSide = 'red';
    state.picks = { blue: [], red: [] };
    state.bans = { blue: [], red: [] };
    state.running = true; state.botBusy = false; state.finishHandled = false;
    state.mapMeta = [];
    state.myPlan = readMyPlan();
    home.hidden = true;
    var downloadButton = ensureBoardDownloadButton();
    if (downloadButton) downloadButton.hidden = true;
    var main = d.querySelector('.main-container');
    main.classList.add('duels-active');
    d.getElementById('draft-area').style.display = '';
    d.getElementById('info-panels').style.display = '';
    d.getElementById('roster-area').style.display = '';
    d.getElementById('top-controls').style.display = '';
    var initial = d.getElementById('tc-iniciar');
    if (initial) initial.style.display = 'none';
    turnbar.hidden = false;
    turnbar.innerHTML = '';
    turnbar.appendChild(el('strong', '', 'Preparando ' + match.mode + ' · ' + match.map));
    turnbar.appendChild(el('span', '', 'Região: ' + match.region + ' · ' + match.order + ' PICK · ' + (Number(match.timerSeconds) || 20) + 's'));
    // O tempo escolhido no RANDOM MATCH vale para bans e cada pick.
    w.BSC_DUELS_MODE = true;
    w.BSC_DRAFT_TIMER_SECONDS = Number(match.timerSeconds) || 20;
    // Define a região antes de calcular META e stats; a API já reprocessa o histórico.
    w.BSC_DRAFT_REGIAO(match.region);
    var a = api();
    if (a && a.getMapMeta) state.mapMeta = a.getMapMeta(match.mode, match.map, 1) || [];
    state.matchStatsIndex = buildMatchStatsIndex();
    loadMapBans().then(function () {
      createInsightPanel();
    });
    w.BSC_DRAFT_MAP = { mode: match.mode, map: match.map };
    if (typeof w.iniciarSetup !== 'function' || typeof w.escolherLado !== 'function') {
      turnbar.appendChild(el('p', 'duels-empty', 'O motor de draft não foi carregado.'));
      state.running = false;
      return;
    }
    installHumanControl();
    installAutoChoiceListener();
    w.iniciarSetup();
    window.setTimeout(function () {
      // FIRST: BLUE é first pick. LAST: RED (bot) é first pick; o usuário segue BLUE.
      w.escolherLado(match.order === 'FIRST' ? 'blue' : 'red');
      if (typeof w.atualizarMeta === 'function') w.atualizarMeta();
      setTurnMessage();
      window.setTimeout(botTurn, 450);
    }, 120);
  }
  function getPlanStorageKey() {
    return 'bsc_my_analysis_v1_' + userName().toLowerCase().replace(/[^a-z0-9_-]/g, '_');
  }
  function metricFor(name) {
    var meta = (state.mapMeta || []).find(function (item) { return norm(item.nome) === norm(name); });
    var stats = api() && api().getBrawlerStats ? api().getBrawlerStats(name) : null;
    return {
      name: name,
      picks: meta ? Number(meta.picks || 0) : 0,
      wr: meta ? Number(meta.wr || 0) : (stats ? Number(stats.wrGeral || 0) : 0),
      sample: meta ? Number(meta.picks || 0) : (stats ? Number(stats.totalPicks || 0) : 0)
    };
  }
  function teamRating(side) {
    var list = state.picks[side].map(metricFor);
    if (!list.length) return { score: 0, rows: [] };
    var base = list.reduce(function (sum, item) { return sum + item.wr; }, 0) / list.length;
    var counterAdvantage = 0;
    var other = state.picks[side === 'blue' ? 'red' : 'blue'];
    list.forEach(function (item) {
      var stats = matchStat(item.name);
      other.forEach(function (enemy) {
        if (stats.counters[norm(enemy)]) counterAdvantage += 1;
      });
    });
    return { score: base + counterAdvantage * 2.5, rows: list, counters: counterAdvantage };
  }
  function feedbackForPick(name, opponentPicks) {
    var item = metricFor(name);
    var stats = matchStat(name);
    var counters = opponentPicks.filter(function (enemy) {
      return !!stats.counters[norm(enemy)];
    });
    var line = item.picks ? item.picks + ' picks no mapa · ' + item.wr.toFixed(1) + '% WR' : 'Sem amostra específica do mapa';
    if (counters.length) line += ' · bom contra ' + counters.join(', ');
    else if (item.sample) line += ' · WR geral: ' + item.wr.toFixed(1) + '%';
    return { name: name, line: line };
  }
  function reportPrompt(human, bot, humanRating, botRating) {
    var humanBans = state.bans[state.userSide].join(', ') || 'nenhum';
    var botBans = state.bans[state.botSide].join(', ') || 'nenhum';
    var metricText = state.picks[state.userSide].concat(state.picks[state.botSide]).map(function (name) {
      var m = metricFor(name);
      return name + ': ' + (m.picks || 0) + ' picks no mapa, WR ' + (m.wr || 0).toFixed(1) + '%';
    }).join('; ');
    return 'Analise este duelo de Brawl Stars com base nos dados do BSCinfos. ' +
      'Modo: ' + state.match.mode + '. Mapa: ' + state.match.map + '. Região: ' + state.match.region + '. ' +
      'O usuário jogou como ' + (state.match.order === 'FIRST' ? 'FIRST PICK' : 'LAST PICK') + '. Tempo por fase: ' + (Number(state.match.timerSeconds) || 20) + ' segundos. ' +
      'Bans do usuário: ' + humanBans + '. Bans do bot: ' + botBans + '. ' +
      'Picks do usuário: ' + human.join(', ') + '. Picks do bot: ' + bot.join(', ') + '. ' +
      'Métricas disponíveis: ' + metricText + '. ' +
      'Índice comparativo local — usuário: ' + humanRating.score.toFixed(1) + ', bot: ' + botRating.score.toFixed(1) + '. ' +
      'Diga qual draft parece ter vantagem, explique a incerteza da amostra regional e dê feedback individual de cada pick do usuário. ' +
      'Compare sinergias, counters, META do mapa e bans mais usados; não trate o resultado como certeza nem invente estatísticas que não estejam disponíveis.';
  }
  function openLibChat(message) {
    var launcher = d.querySelector('.lib-ai-launcher');
    var input = d.querySelector('.lib-ai-input');
    var form = d.querySelector('.lib-ai-compose');
    if (!launcher || !input || !form) return false;
    launcher.click();
    window.setTimeout(function () {
      input.value = message;
      form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    }, 300);
    return true;
  }
  function finishGame() {
    if (state.finishHandled || !allSlotsFilled()) return;
    state.finishHandled = true;
    state.running = false;
    state.botBusy = false;
    state.botSelecting = false;

    if (turnbar) {
      turnbar.innerHTML = '';
      turnbar.appendChild(el('strong', '', 'Draft concluído'));
      turnbar.appendChild(el('span', '', 'Análise do L.I.B pronta.'));
    }

    // Hide the normal DRAFT result screen and the unused side panels.
    var normalResult = d.getElementById('analise-final');
    if (normalResult) { normalResult.style.display = 'none'; normalResult.innerHTML = ''; }
    ['info-panels', 'roster-area', 'top-controls'].forEach(function (id) {
      var node = d.getElementById(id);
      if (node) node.style.display = 'none';
    });
    var timerNode = d.getElementById('tc-timer');
    if (timerNode) timerNode.style.display = 'none';

    var downloadButton = ensureBoardDownloadButton();
    if (downloadButton) downloadButton.hidden = false;

    var main = d.querySelector('.main-container');
    if (main) main.classList.add('duels-finished');

    var human = state.picks.blue.slice();
    var bot = state.picks.red.slice();
    var humanRating = teamRating('blue');
    var botRating = teamRating('red');
    var label = Math.abs(humanRating.score - botRating.score) < 4
      ? 'Draft equilibrado'
      : (humanRating.score > botRating.score ? 'Leve vantagem do seu time' : 'Leve vantagem do O L.I.B');

    resultNode = el('section', 'duels-result');
    resultNode.id = 'duels-result';
    resultNode.appendChild(el('span', 'duels-eyebrow', 'RESULTADO DO DUEL'));
    resultNode.appendChild(el('h2', '', label));
    resultNode.appendChild(el('p', 'duels-result-sub',
      state.match.mode + ' · ' + state.match.map + ' · ' + state.match.region + ' · ' + state.match.order + ' PICK'));

    var scores = el('div', 'duels-score-grid');
    scores.appendChild(scoreCard('SEU TIME · BLUE', humanRating.score, human));
    scores.appendChild(scoreCard('O L.I.B · RED', botRating.score, bot));
    resultNode.appendChild(scores);

    var feedback = el('div', 'duels-feedback');
    feedback.appendChild(el('h3', '', 'FEEDBACK DOS SEUS PICKS'));
    human.forEach(function (name) {
      var item = feedbackForPick(name, bot);
      var row = el('div', 'duels-feedback-row');
      var img = el('img', '');
      img.src = brawlerAsset(name); img.alt = name;
      img.onerror = function () { img.style.visibility = 'hidden'; };
      row.appendChild(img);
      var copy = el('div', '');
      copy.appendChild(el('strong', '', item.name));
      copy.appendChild(el('small', '', item.line));
      row.appendChild(copy);
      feedback.appendChild(row);
    });
    resultNode.appendChild(feedback);

    var prompt = reportPrompt(human, bot, humanRating, botRating);
    var chatButton = el('button', 'duels-chat-button', 'ABRIR ANÁLISE DO L.I.B');
    chatButton.type = 'button';
    chatButton.addEventListener('click', function () {
      if (!openLibChat(prompt)) window.alert('O chat do L.I.B não está disponível nesta sessão.');
    });
    resultNode.appendChild(chatButton);

    var replayButton = el('button', 'duels-replay-button', 'NOVO DUEL');
    replayButton.type = 'button';
    replayButton.addEventListener('click', function () {
      if (resultNode) resultNode.remove();
      resultNode = null;
      state.running = false;
      state.match = null;
      w.BSC_DRAFT_TIMER_SECONDS = 20;
      w.BSC_DUELS_MODE = true;
      var mainNode = d.querySelector('.main-container');
      if (mainNode) mainNode.classList.remove('duels-active', 'duels-finished');
      var normal = d.getElementById('analise-final');
      if (normal) { normal.style.display = 'none'; normal.innerHTML = ''; }
      if (downloadButton) downloadButton.hidden = true;
      ['draft-area','info-panels','roster-area'].forEach(function (id) {
        var node = d.getElementById(id);
        if (node) node.style.display = 'none';
      });
      var topNode = d.getElementById('top-controls');
      if (topNode) topNode.style.display = 'none';
      if (turnbar) turnbar.hidden = true;
      home.hidden = false;
      showHome();
      home.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
    resultNode.appendChild(replayButton);
    if (main) main.appendChild(resultNode);
    resultNode.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }
  function scoreCard(title, score, picks) {
    var card = el('article', 'duels-score-card');
    card.appendChild(el('span', '', title));
    card.appendChild(el('strong', '', score.toFixed(1)));
    card.appendChild(el('small', '', 'índice comparativo'));
    var list = el('div', 'duels-score-picks');
    picks.forEach(function (name) {
      var img = el('img', '');
      img.src = brawlerAsset(name); img.alt = name; img.title = name;
      img.onerror = function () { img.style.visibility = 'hidden'; };
      list.appendChild(img);
    });
    card.appendChild(list);
    return card;
  }
  function init() {
    var main = d.querySelector('.main-container');
    if (!main || d.getElementById('duels-home')) return;
    home = el('section', 'duels-home');
    home.id = 'duels-home';
    turnbar = el('section', 'duels-turnbar');
    turnbar.id = 'duels-turnbar'; turnbar.hidden = true;
    main.insertBefore(home, main.firstChild);
    var top = d.getElementById('top-controls');
    if (top) top.style.display = 'none';
    ['draft-area','info-panels','roster-area'].forEach(function (id) {
      var node = d.getElementById(id);
      if (node) node.style.display = 'none';
    });
    main.parentNode.insertBefore(turnbar, main);
    installHumanControl();
    installAutoChoiceListener();
    loadMapBans();
    ensureData(function () { showHome(); });
  }
  if (d.readyState === 'loading') d.addEventListener('DOMContentLoaded', init);
  else init();
})(window, document);
