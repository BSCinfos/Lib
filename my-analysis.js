(function (w, d) {
  'use strict';
  if (w.__BSC_MY_ANALYSIS__) return;
  w.__BSC_MY_ANALYSIS__ = true;

  var $ = function (id) { return d.getElementById(id); };
  var user = String((typeof w.BSC_USER === 'function' && w.BSC_USER()) || 'guest').trim().toLowerCase();
  var STORAGE_KEY = 'bsc_my_analysis_v1_' + user.replace(/[^a-z0-9_-]/g, '_');
  var state = {
    rows: [], modes: [], selectedMode: '', selectedMap: '', selectedMapKey: '',
    tab: 'first', brawlers: [], brawlerByName: Object.create(null),
    analyses: Object.create(null), pickerSlot: null
  };

  function esc(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, function (c) {
      return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];
    });
  }
  function norm(value) { return String(value || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]/g, ''); }
  function slug(value) { return norm(value).slice(0, 70) || 'map'; }
  function status(message) {
    var node = $('myAnalysisSaveStatus');
    if (node) node.lastElementChild.textContent = message;
  }
  function emptyComposition() { return { bans: [null, null, null], pick: null }; }
  function emptyAnalysis() {
    return {
      first: {
        comps: [emptyComposition(), emptyComposition(), emptyComposition()],
        priorities: [
          { brawler: null, comps: [true, true, true] },
          { brawler: null, comps: [true, true, true] }
        ]
      },
      last: { comps: [emptyComposition(), emptyComposition(), emptyComposition()] }
    };
  }
  function mapKey(mode, map) { return String(mode) + '::' + String(map); }
  function currentAnalysis() {
    if (!state.selectedMapKey) return emptyAnalysis();
    if (!state.analyses[state.selectedMapKey]) state.analyses[state.selectedMapKey] = emptyAnalysis();
    return state.analyses[state.selectedMapKey];
  }
  function persist() {
    try {
      w.localStorage.setItem(STORAGE_KEY, JSON.stringify({
        selectedMapKey: state.selectedMapKey,
        analyses: state.analyses
      }));
      status('Salvo neste dispositivo');
    } catch (error) {
      status('Não foi possível salvar localmente');
      console.warn('[MY ANALISYS] Falha ao salvar:', error);
    }
  }
  function restore() {
    try {
      var raw = w.localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      var saved = JSON.parse(raw);
      if (saved && saved.analyses && typeof saved.analyses === 'object') state.analyses = saved.analyses;
      state.selectedMapKey = saved && saved.selectedMapKey || '';
    } catch (e) { console.warn('[MY ANALISYS] Dados salvos inválidos; iniciando plano vazio.', e); }
  }
  function assetMap(name) {
    try {
      var item = w.BSC_ASSETS && w.BSC_ASSETS.mapa(name);
      if (item && item.img) return item.img;
    } catch (e) {}
    return 'element/maps/' + slug(name) + '.png';
  }
  function assetMode(name) {
    try {
      var item = w.BSC_ASSETS && w.BSC_ASSETS.modo(name);
      if (item && item.img) return item.img;
      if (w.BSC_ASSETS && w.BSC_ASSETS.modoUrl) return w.BSC_ASSETS.modoUrl(name);
    } catch (e) {}
    return 'element/modes/' + slug(name) + '.png';
  }
  function assetBrawler(name) {
    var b = state.brawlerByName[norm(name)];
    if (b) return b.imageUrl2 || b.imageUrl || b.imageUrl3 || 'brawlers/default.png';
    try {
      var item = w.BSC_ASSETS && w.BSC_ASSETS.brawler(name);
      if (item && item.img) return item.img;
    } catch (e) {}
    return 'brawlers/default.png';
  }
  function buildMapRanking(rows) {
    var seen = Object.create(null), grouped = Object.create(null);
    (rows || []).forEach(function (row) {
      var id = String(row && row.id_partida || '').trim();
      var mode = String(row && row.modo || '').trim();
      var map = String(row && row.mapa || '').trim();
      if (!id || !mode || !map || /^(desconhecido|unknown|none)$/i.test(map)) return;
      if (seen[id]) return;
      seen[id] = true;
      if (!grouped[mode]) grouped[mode] = { name: mode, total: 0, maps: Object.create(null) };
      var group = grouped[mode];
      group.total++;
      var key = norm(map);
      if (!group.maps[key]) group.maps[key] = { name: map, games: 0 };
      group.maps[key].games++;
    });
    return Object.keys(grouped).map(function (mode) {
      var group = grouped[mode];
      group.topMaps = Object.keys(group.maps).map(function (key) { return group.maps[key]; })
        .sort(function (a, b) { return b.games - a.games || a.name.localeCompare(b.name); }).slice(0, 3);
      return group;
    }).filter(function (group) { return group.topMaps.length > 0; })
      .sort(function (a, b) { return b.total - a.total || a.name.localeCompare(b.name); });
  }
  function ensureSelection() {
    if (!state.modes.length) return;
    if (state.selectedMapKey) {
      for (var i = 0; i < state.modes.length; i++) {
        var mode = state.modes[i];
        var map = mode.topMaps.find(function (item) { return mapKey(mode.name, item.name) === state.selectedMapKey; });
        if (map) {
          state.selectedMode = mode.name;
          state.selectedMap = map.name;
          return;
        }
      }
    }
    state.selectedMode = state.modes[0].name;
    state.selectedMap = state.modes[0].topMaps[0].name;
    state.selectedMapKey = mapKey(state.selectedMode, state.selectedMap);
  }
  function renderModes() {
    var host = $('myAnalysisModes');
    host.innerHTML = state.modes.map(function (mode) {
      return '<button type="button" class="my-analysis-mode-btn ' + (mode.name === state.selectedMode ? 'active' : '') +
        '" data-action="mode" data-mode="' + esc(mode.name) + '">' +
        '<img src="' + esc(assetMode(mode.name)) + '" alt="" onerror="this.style.visibility=\'hidden\'">' +
        '<span>' + esc(mode.name) + '</span></button>';
    }).join('');
  }
  function renderMaps() {
    var mode = state.modes.find(function (item) { return item.name === state.selectedMode; });
    var host = $('myAnalysisMaps');
    if (!mode) { host.innerHTML = ''; return; }
    host.innerHTML = mode.topMaps.map(function (map, index) {
      var active = map.name === state.selectedMap;
      return '<button type="button" class="my-analysis-map-choice ' + (active ? 'active' : '') +
        '" data-action="map" data-map="' + esc(map.name) + '">' +
        '<img src="' + esc(assetMap(map.name)) + '" alt="" loading="lazy" onerror="this.style.visibility=\'hidden\'">' +
        '<span class="my-analysis-map-choice-copy"><strong>' + esc(index + 1) + '. ' + esc(map.name) +
        '</strong><small>' + map.games.toLocaleString('pt-BR') + ' partidas</small></span></button>';
    }).join('');
  }
  function renderMapPanel() {
    var mapInfo = state.modes.find(function (mode) { return mode.name === state.selectedMode; });
    var map = mapInfo && mapInfo.topMaps.find(function (item) { return item.name === state.selectedMap; });
    $('myAnalysisMapName').textContent = state.selectedMap || '—';
    $('myAnalysisMapGames').textContent = map ? map.games.toLocaleString('pt-BR') + ' partidas no histórico' : 'Sem partidas registradas';
    $('myAnalysisModeName').textContent = state.selectedMode || '';
    $('myAnalysisModeImage').src = assetMode(state.selectedMode);
    var img = $('myAnalysisMapImage');
    img.src = assetMap(state.selectedMap);
    img.style.display = 'block';
    $('myAnalysisMapFallback').style.display = 'none';
    img.onerror = function () { img.style.display = 'none'; $('myAnalysisMapFallback').style.display = 'grid'; };
  }
  function renderSlot(slot, value, title) {
    var name = value || '';
    var content = name
      ? '<img src="' + esc(assetBrawler(name)) + '" alt="' + esc(name) + '" loading="lazy" onerror="this.src=\'brawlers/default.png\'"><strong>' + esc(name) + '</strong>' +
        '<button type="button" class="my-analysis-slot-clear" data-action="clear" data-slot="' + esc(slot) + '" aria-label="Remover ' + esc(name) + '">×</button>'
      : '<span class="my-analysis-slot-plus">＋</span><strong>Selecionar</strong>';
    if (name) {
      content = '<img src="' + esc(assetBrawler(name)) + '" alt="' + esc(name) + '" loading="lazy" onerror="this.src=\\'brawlers/default.png\\'"><strong>' + esc(name) + '</strong>' +
        '<button type="button" class="my-analysis-slot-clear" data-action="clear" data-slot="' + esc(slot) + '" aria-label="Remover ' + esc(name) + '">×</button>';
    } else {
      content = '<span class="my-analysis-slot-plus">＋</span><strong>Selecionar</strong>';
    }
    return '<div class="my-analysis-slot-wrap"><button type="button" class="my-analysis-slot ' + (name ? 'has-brawler' : '') +
      '" data-action="pick" data-slot="' + esc(slot) + '" title="' + esc(title || 'Selecionar Brawler') + '">' + content + '</button></div>';
  }
  function renderComposition(phase, comp, index) {
    var label = phase === 'first' ? 'FIRST PICK' : 'LAST PICK';
    var pickLabel = phase === 'first' ? 'FIRST PICK' : 'PRETENSÃO DE LAST PICK';
    var slotPrefix = phase + ':' + index + ':';
    return '<article class="my-analysis-composition"><header class="my-analysis-composition-head"><strong>COMPOSIÇÃO 0' + (index + 1) + '</strong><span>' + label + '</span></header>' +
      '<span class="my-analysis-slot-label">3 BANS</span><div class="my-analysis-ban-grid">' +
      comp.bans.map(function (ban, banIndex) { return renderSlot(slotPrefix + 'ban:' + banIndex, ban, 'Ban ' + (banIndex + 1)); }).join('') +
      '</div><span class="my-analysis-slot-label">' + pickLabel + '</span><div class="my-analysis-main-pick">' +
      renderSlot(slotPrefix + 'pick', comp.pick, pickLabel) + '</div></article>';
  }
  function renderPriorities(priorities) {
    return '<section class="my-analysis-priorities"><header class="my-analysis-priorities-header"><div><h3>DUAS PRIORIDADES DE FIRST PICK</h3><p>Escolha dois Brawlers que possam entrar em pelo menos duas das três composições.</p></div></header>' +
      '<div class="my-analysis-priority-grid">' + priorities.map(function (priority, index) {
        return '<article class="my-analysis-priority"><div><span class="my-analysis-priority-label">PRIORIDADE 0' + (index + 1) + '</span>' +
          renderSlot('priority:' + index + ':brawler', priority.brawler, 'Pick prioritário ' + (index + 1)) + '</div>' +
          '<div class="my-analysis-compat"><small>COMPATÍVEL COM</small><div class="my-analysis-compat-options">' +
          priority.comps.map(function (checked, compIndex) {
            return '<label><input type="checkbox" data-action="compat" data-priority="' + index + '" data-comp="' + compIndex + '" ' +
              (checked ? 'checked' : '') + '> Comp. ' + (compIndex + 1) + '</label>';
          }).join('') + '</div><span class="my-analysis-compat-hint">Marque no mínimo 2 composições.</span></div></article>';
      }).join('') + '</div></section>';
  }
  function renderEditor() {
    var analysis = currentAnalysis();
    var host = $('myAnalysisEditor');
    if (state.tab === 'first') {
      host.innerHTML = '<div class="my-analysis-editor-title"><div><h3>PLANOS DE FIRST PICK</h3><p>Monte três respostas possíveis para o mesmo mapa.</p></div></div>' +
        '<div class="my-analysis-compositions">' + analysis.first.comps.map(function (comp, index) {
          return renderComposition('first', comp, index);
        }).join('') + '</div>' + renderPriorities(analysis.first.priorities);
    } else {
      host.innerHTML = '<div class="my-analysis-editor-title"><div><h3>PLANOS DE LAST PICK</h3><p>Defina os três bans e a escolha que pretende guardar para o último pick.</p></div></div>' +
        '<div class="my-analysis-compositions">' + analysis.last.comps.map(function (comp, index) {
          return renderComposition('last', comp, index);
        }).join('') + '</div>';
    }
  }
  function renderTabs() {
    d.querySelectorAll('.my-analysis-tab').forEach(function (button) {
      var active = button.dataset.tab === state.tab;
      button.classList.toggle('active', active);
      button.setAttribute('aria-selected', active ? 'true' : 'false');
    });
  }
  function renderWorkspace() {
    $('myAnalysisWorkspace').hidden = false;
    $('myAnalysisEmpty').hidden = true;
    renderModes(); renderMaps(); renderMapPanel(); renderTabs(); renderEditor();
    persist();
  }
  function changeMode(modeName) {
    var mode = state.modes.find(function (item) { return item.name === modeName; });
    if (!mode || !mode.topMaps.length) return;
    state.selectedMode = mode.name;
    state.selectedMap = mode.topMaps[0].name;
    state.selectedMapKey = mapKey(state.selectedMode, state.selectedMap);
    renderWorkspace();
  }
  function changeMap(mapName) {
    var mode = state.modes.find(function (item) { return item.name === state.selectedMode; });
    if (!mode || !mode.topMaps.some(function (item) { return item.name === mapName; })) return;
    state.selectedMap = mapName;
    state.selectedMapKey = mapKey(state.selectedMode, state.selectedMap);
    renderWorkspace();
  }
  function getSlotValue(slot) {
    var bits = slot.split(':');
    var phase = bits[0], index = Number(bits[1]), kind = bits[2], sub = Number(bits[3]);
    var analysis = currentAnalysis();
    if (phase === 'priority') return analysis.first.priorities[index] && analysis.first.priorities[index].brawler;
    var comp = analysis[phase] && analysis[phase].comps[index];
    if (!comp) return null;
    return kind === 'ban' ? comp.bans[sub] : comp.pick;
  }
  function setSlotValue(slot, value) {
    var bits = slot.split(':');
    var phase = bits[0], index = Number(bits[1]), kind = bits[2], sub = Number(bits[3]);
    var analysis = currentAnalysis();
    if (phase === 'priority') analysis.first.priorities[index].brawler = value;
    else {
      var comp = analysis[phase].comps[index];
      if (kind === 'ban') comp.bans[sub] = value;
      else comp.pick = value;
    }
    persist(); renderEditor();
  }
  function openPicker(slot) {
    state.pickerSlot = slot;
    $('myAnalysisBrawlerSearch').value = '';
    $('myAnalysisPicker').hidden = false;
    renderBrawlerGrid('');
    $('myAnalysisBrawlerSearch').focus();
  }
  function closePicker() {
    $('myAnalysisPicker').hidden = true;
    state.pickerSlot = null;
  }
  function renderBrawlerGrid(search) {
    var host = $('myAnalysisBrawlerGrid');
    var query = norm(search);
    var list = state.brawlers.filter(function (b) { return !query || norm(b.name).indexOf(query) >= 0; });
    host.innerHTML = list.map(function (b) {
      return '<button type="button" class="my-analysis-brawler-option" data-action="select-brawler" data-brawler="' + esc(b.name) + '">' +
        '<img src="' + esc(b.imageUrl2 || b.imageUrl || b.imageUrl3 || 'brawlers/default.png') + '" alt="" loading="lazy" onerror="this.src=\'brawlers/default.png\'">' +
        '<strong>' + esc(b.name) + '</strong></button>';
    }).join('') || '<div class="my-analysis-picker-empty">Nenhum Brawler encontrado.</div>';
  }
  function loadBrawlers() {
    return fetch('brawlapi_brawlers.json', { cache: 'force-cache' }).then(function (response) {
      if (!response.ok) throw new Error('Não foi possível carregar o catálogo de Brawlers.');
      return response.json();
    }).then(function (payload) {
      var list = Array.isArray(payload) ? payload : (payload && payload.list) || [];
      state.brawlers = list.filter(function (item) { return item && item.name; }).sort(function (a, b) {
        return a.name.localeCompare(b.name);
      });
      state.brawlers.forEach(function (b) { state.brawlerByName[norm(b.name)] = b; });
    });
  }
  function showEmpty(message) {
    $('myAnalysisWorkspace').hidden = true;
    $('myAnalysisMapSelector').hidden = true;
    $('myAnalysisEmpty').hidden = false;
    $('myAnalysisError').textContent = message;
    status('Histórico indisponível');
  }
  function loadHistory() {
    if (!w.BSC_DADOS || typeof w.BSC_DADOS.papaHistorico !== 'function') {
      showEmpty('O módulo de dados não foi inicializado. Recarregue a página.');
      return;
    }
    status('Carregando histórico...');
    w.BSC_DADOS.papaHistorico({
      complete: function (result) {
        var rows = result && Array.isArray(result.data) ? result.data : [];
        if (!rows.length) {
          showEmpty('O histórico público não trouxe partidas. Verifique se sua sessão e a chave dos dados estão disponíveis.');
          return;
        }
        state.rows = rows;
        state.modes = buildMapRanking(rows);
        if (!state.modes.length) {
          showEmpty('Não foram encontrados registros válidos de modo, mapa e partida no histórico.');
          return;
        }
        ensureSelection();
        $('myAnalysisMapSelector').hidden = false;
        renderWorkspace();
        // O catálogo de imagens pode terminar depois do CSV; atualiza os previews ao concluir.
        window.setTimeout(function () { if (state.modes.length) { renderModes(); renderMaps(); renderMapPanel(); renderEditor(); } }, 1800);
      },
      error: function (error) {
        showEmpty(error && error.message || 'Falha ao descriptografar ou ler o histórico público.');
      }
    });
  }
  function resetCurrentMap() {
    if (!w.confirm('Limpar todas as composições e prioridades deste mapa?')) return;
    delete state.analyses[state.selectedMapKey];
    state.tab = 'first';
    persist(); renderTabs(); renderEditor();
  }
  function onClick(event) {
    var close = event.target.closest('[data-close-picker]');
    if (close) { closePicker(); return; }
    var button = event.target.closest('[data-action]');
    if (!button) return;
    var action = button.dataset.action;
    if (action === 'mode') changeMode(button.dataset.mode);
    else if (action === 'map') changeMap(button.dataset.map);
    else if (action === 'pick') openPicker(button.dataset.slot);
    else if (action === 'clear') {
      event.stopPropagation();
      setSlotValue(button.dataset.slot, null);
    } else if (action === 'select-brawler') {
      if (state.pickerSlot) setSlotValue(state.pickerSlot, button.dataset.brawler);
      closePicker();
    }
  }
  function onChange(event) {
    var target = event.target;
    if (target.matches('[data-action="compat"]')) {
      var analysis = currentAnalysis();
      var priority = analysis.first.priorities[Number(target.dataset.priority)];
      var compIndex = Number(target.dataset.comp);
      var selected = priority.comps.filter(Boolean).length;
      if (!target.checked && selected <= 2) {
        target.checked = true;
        status('Cada prioridade precisa servir a pelo menos 2 comps');
        return;
      }
      priority.comps[compIndex] = target.checked;
      persist();
    }
  }
  function start() {
    restore();
    d.addEventListener('click', onClick);
    d.addEventListener('change', onChange);
    d.querySelectorAll('.my-analysis-tab').forEach(function (button) {
      button.addEventListener('click', function () {
        state.tab = button.dataset.tab;
        renderTabs(); renderEditor();
      });
    });
    $('myAnalysisBrawlerSearch').addEventListener('input', function () { renderBrawlerGrid(this.value); });
    $('myAnalysisReset').addEventListener('click', resetCurrentMap);
    $('myAnalysisRetry').addEventListener('click', function () {
      $('myAnalysisEmpty').hidden = true;
      $('myAnalysisMapSelector').hidden = false;
      loadHistory();
    });
    loadBrawlers().catch(function (error) {
      console.warn('[MY ANALISYS] Catálogo local indisponível; tentando o catálogo carregado pela API de assets.', error);
      if (w.BSC_ASSETS) {
        state.brawlers = [];
      }
    });
    loadHistory();
  }
  if (d.readyState === 'loading') d.addEventListener('DOMContentLoaded', start, { once: true });
  else start();
})(window, document);
