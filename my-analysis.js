(function (w, d) {
  'use strict';
  if (w.__BSC_MY_ANALYSIS__) return;
  w.__BSC_MY_ANALYSIS__ = true;

  var $ = function (id) { return d.getElementById(id); };
  var user = String((typeof w.BSC_USER === 'function' && w.BSC_USER()) || 'guest').trim().toLowerCase();
  var STORAGE_KEY = 'bsc_my_analysis_v1_' + user.replace(/[^a-z0-9_-]/g, '_');
  // Snapshot gerado pelo Bot Minerador: a tela abre sem esperar a rede.
  var EMBEDDED_MAP_RANKING = {"version":1,"totalMatches":13927,"modes":[{"name":"brawlBall","total":2852,"topMaps":[{"name":"Pinhole Punt","games":1049},{"name":"Triple Dribble","games":948},{"name":"Beach Ball","games":426}]},{"name":"gemGrab","total":2514,"topMaps":[{"name":"Hard Rock Mine","games":1034},{"name":"Crystal Arcade","games":761},{"name":"Deathcap Trap","games":597}]},{"name":"hotZone","total":2224,"topMaps":[{"name":"Ring of Fire","games":890},{"name":"Open Business","games":723},{"name":"Dueling Beetles","games":605}]},{"name":"bounty","total":2197,"topMaps":[{"name":"Hideout","games":818},{"name":"Layer Cake","games":743},{"name":"Dry Season","games":463}]},{"name":"heist","total":2122,"topMaps":[{"name":"Kaboom Canyon","games":710},{"name":"Safe Zone","games":704},{"name":"Hot Potato","games":626}]},{"name":"knockout","total":1949,"topMaps":[{"name":"Out in the Open","games":699},{"name":"Goldarm Gulch","games":599},{"name":"Belle's Rock","games":531}]},{"name":"brawlBallV2","total":41,"topMaps":[{"name":"Impossible Arena","games":37},{"name":"Midfield Madness","games":4}]},{"name":"deathmatch","total":15,"topMaps":[{"name":"Deathmatch","games":3},{"name":"Palette Hangout","games":3},{"name":"Twentyfive to Two","games":3}]},{"name":"airHockey","total":5,"topMaps":[{"name":"Bouncy Bowl","games":3},{"name":"Cabin Fever","games":2}]},{"name":"basketBrawl","total":5,"topMaps":[{"name":"Turnover","games":5}]},{"name":"cooking","total":3,"topMaps":[{"name":"Turbine Terrace","games":3}]}]};

  var MAIN_MODE_ORDER = ['brawlball','gemgrab','hotzone','heist','bounty','knockout'];
  var MAIN_MODE_NAMES = {
    brawlball:'brawlBall', gemgrab:'gemGrab', hotzone:'hotZone',
    heist:'heist', bounty:'bounty', knockout:'knockout'
  };
  function mainModeKey(value) {
    var key=norm(value);
    return MAIN_MODE_ORDER.indexOf(key)>=0?key:'';
  }

  var state = {
    rows: [], modes: [], selectedMode: '', selectedMap: '', selectedMapKey: '',
    tab: 'first', brawlers: [], brawlerByName: Object.create(null),
    analyses: Object.create(null), mapUpdatedAt: Object.create(null),
    remoteTimers: Object.create(null), remoteSaving: Object.create(null),
    remotePending: Object.create(null), remoteReady: false, pickerSlot: null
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
  function emptyComposition() { return { bans: [null, null, null], pick: null, banStrategy: null }; }
  function emptyAnalysis() {
    return {
      schemaVersion: 2,
      first: {
        comps: [emptyComposition()],
        priorities: [
          { brawler: null, comps: [true] },
          { brawler: null, comps: [true] }
        ]
      },
      last: { comps: [emptyComposition()] }
    };
  }
  function compositionHasContent(comp) {
    return !!(comp && (comp.pick || (Array.isArray(comp.bans) && comp.bans.some(Boolean))));
  }
  function normalizeAnalysis(value) {
    var analysis=value&&typeof value==='object'?value:emptyAnalysis();
    ['first','last'].forEach(function(phase){
      if(!analysis[phase]||typeof analysis[phase]!=='object')analysis[phase]={};
      var comps=Array.isArray(analysis[phase].comps)?analysis[phase].comps:[];
      if(!comps.length)comps=[emptyComposition()];
      // Migra somente o antigo padrão inicial (3 comps vazias). Presets vazios
      // adicionados pelo usuário em versões atuais precisam sobreviver ao reload.
      if(Number(analysis.schemaVersion||0)<2&&comps.length===3&&comps.every(function(comp){return !compositionHasContent(comp);})){
        comps=[comps[0]||emptyComposition()];
      }
      comps.forEach(function(comp,index){
        if(!comp||typeof comp!=='object')comps[index]=emptyComposition();
        else {
          if(!Array.isArray(comp.bans))comp.bans=[null,null,null];
          comp.bans=[comp.bans[0]||null,comp.bans[1]||null,comp.bans[2]||null];
          if(!Object.prototype.hasOwnProperty.call(comp,'pick'))comp.pick=null;
          if(!Object.prototype.hasOwnProperty.call(comp,'banStrategy'))comp.banStrategy=null;
        }
      });
      analysis[phase].comps=comps;
    });
    if(!Array.isArray(analysis.first.priorities))analysis.first.priorities=[];
    while(analysis.first.priorities.length<2)analysis.first.priorities.push({brawler:null,comps:[]});
    analysis.first.priorities=analysis.first.priorities.slice(0,2).map(function(priority){
      priority=priority&&typeof priority==='object'?priority:{};
      var flags=Array.isArray(priority.comps)?priority.comps:[];
      return {
        brawler:priority.brawler||null,
        comps:analysis.first.comps.map(function(_,index){return flags[index]!==false;})
      };
    });
    analysis.schemaVersion=2;
    return analysis;
  }
  function addComposition(phase) {
    var analysis=currentAnalysis();
    if(!analysis[phase])return;
    if(analysis[phase].comps.length>=12){status('Limite de 12 presets por estratégia.');return;}
    analysis[phase].comps.push(emptyComposition());
    if(phase==='first')analysis.first.priorities.forEach(function(item){item.comps.push(true);});
    persist(true);
    renderEditor();
  }
  function mapKey(mode, map) { return String(mode) + '::' + String(map); }
  function currentAnalysis() {
    if (!state.selectedMapKey) return emptyAnalysis();
    if (!state.analyses[state.selectedMapKey]) state.analyses[state.selectedMapKey] = emptyAnalysis();
    return state.analyses[state.selectedMapKey];
  }
  function persist(syncRemote) {
    try {
      if (syncRemote === true && state.selectedMapKey) state.mapUpdatedAt[state.selectedMapKey] = Date.now();
      w.localStorage.setItem(STORAGE_KEY, JSON.stringify({
        selectedMapKey: state.selectedMapKey,
        analyses: state.analyses,
        mapUpdatedAt: state.mapUpdatedAt
      }));
      status(syncRemote === true ? 'Salvo · sincronizando sua conta...' : 'Salvo localmente');
      if (syncRemote === true && state.selectedMapKey) scheduleRemoteSave(state.selectedMapKey);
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
      if (saved && saved.analyses && typeof saved.analyses === 'object') {
        state.analyses = saved.analyses;
        Object.keys(state.analyses).forEach(function(key){state.analyses[key]=normalizeAnalysis(state.analyses[key]);});
      }
      if (saved && saved.mapUpdatedAt && typeof saved.mapUpdatedAt === 'object') state.mapUpdatedAt = saved.mapUpdatedAt;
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
  function displayModeName(name) {
    try {
      var item = w.BSC_ASSETS && w.BSC_ASSETS.modo(name);
      if (item && item.name) return item.name;
    } catch (e) {}
    return String(name || '').replace(/([a-z])([A-Z])/g, '$1 $2')
      .replace(/^./, function (letter) { return letter.toUpperCase(); });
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
    // imageUrl3 é o ícone emoji; imageUrl e imageUrl2 são os retratos com moldura.
    if (b && b.imageUrl3) return b.imageUrl3;
    try {
      var item = w.BSC_ASSETS && w.BSC_ASSETS.brawler(name);
      if (item && item.pin) return item.pin;
      if (item && item.id) return 'https://cdn.brawlify.com/brawlers/emoji/' + item.id + '.png';
    } catch (e) {}
    return 'brawlers/default.png';
  }
  function buildMapRanking(rows) {
    var seen = Object.create(null), grouped = Object.create(null);
    (rows || []).forEach(function (row) {
      var id = String(row && row.id_partida || '').trim();
      var mode = String(row && row.modo || '').trim();
      var modeKey = mainModeKey(mode);
      var map = String(row && row.mapa || '').trim();
      if (!id || !modeKey || !map || /^(desconhecido|unknown|none)$/i.test(map)) return;
      if (seen[id]) return;
      seen[id] = true;
      if (!grouped[modeKey]) grouped[modeKey] = { name: MAIN_MODE_NAMES[modeKey], total: 0, maps: Object.create(null) };
      var group = grouped[modeKey];
      group.total++;
      var key = norm(map);
      if (!group.maps[key]) group.maps[key] = { name: map, games: 0 };
      group.maps[key].games++;
    });
    return MAIN_MODE_ORDER.map(function(modeKey){
      var group=grouped[modeKey];if(!group)return null;
      group.topMaps=Object.keys(group.maps).map(function(key){return group.maps[key];})
        .sort(function(a,b){return b.games-a.games||a.name.localeCompare(b.name);}).slice(0,5);
      return group;
    }).filter(function(group){return !!group&&group.topMaps.length>0;});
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
        '<span>' + esc(displayModeName(mode.name)) + '</span></button>';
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
    $('myAnalysisModeName').textContent = displayModeName(state.selectedMode);
    $('myAnalysisModeImage').src = assetMode(state.selectedMode);
    var img = $('myAnalysisMapImage');
    img.src = assetMap(state.selectedMap);
    img.style.display = 'block';
    $('myAnalysisMapFallback').style.display = 'none';
    img.onerror = function () { img.style.display = 'none'; $('myAnalysisMapFallback').style.display = 'grid'; };
  }
  function renderSlot(slot, value, title) {
    var name = value || '';
    var bits = slot.split(':');
    var phase = bits[0], kind = bits[2];
    var variant = kind === 'ban' ? 'my-analysis-slot--ban' :
      (phase === 'last' ? 'my-analysis-slot--last' : (phase === 'priority' ? 'my-analysis-slot--priority' : 'my-analysis-slot--first'));
    var content = name
      ? '<img src="' + esc(assetBrawler(name)) + '" alt="' + esc(name) + '" loading="lazy"><strong>' + esc(name) + '</strong>' +
        '<button type="button" class="my-analysis-slot-clear" data-action="clear" data-slot="' + esc(slot) + '" aria-label="Remover ' + esc(name) + '">×</button>'
      : '<span class="my-analysis-slot-plus">＋</span><strong>Selecionar</strong>';
    return '<div role="button" tabindex="0" class="my-analysis-slot ' + variant + ' ' + (name ? 'has-brawler' : '') +
      '" data-action="pick" data-slot="' + esc(slot) + '" title="' + esc(title || 'Selecionar Brawler') + '">' + content + '</div>';
  }
  function renderBanStrategy(comp,index) {
    if(!comp.pick)return '';
    var activeCounter=comp.banStrategy==='2c1m'?' is-active':'';
    var activeMeta=comp.banStrategy==='2m1c'?' is-active':'';
    return '<section class="my-analysis-ban-strategy">' +
      '<header><strong>COMO DESEJA BANIR?</strong><small>As sugestões consideram o First Pick e o meta deste mapa.</small></header>' +
      '<div class="my-analysis-ban-strategy-options">' +
        '<button type="button" data-action="ban-strategy" data-phase="first" data-comp="' + index + '" data-strategy="2c1m" class="my-analysis-ban-strategy-btn' + activeCounter + '">' +
          '<strong>2 COUNTERS + 1 META</strong><small>Dois counters do First Pick e um Brawler forte no meta.</small></button>' +
        '<button type="button" data-action="ban-strategy" data-phase="first" data-comp="' + index + '" data-strategy="2m1c" class="my-analysis-ban-strategy-btn' + activeMeta + '">' +
          '<strong>2 META + 1 COUNTER</strong><small>Dois Brawlers fortes no meta e um counter do First Pick.</small></button>' +
      '</div></section>';
  }

  function mapScopeRows() {
    var modeKey=mainModeKey(state.selectedMode),mapKeyValue=norm(state.selectedMap);
    var wantedRegion=String(w.REGIAO_ATUAL||'ALL').toUpperCase();
    return (state.rows||[]).filter(function(row) {
      if(mainModeKey(row&&row.modo)!==modeKey||norm(row&&row.mapa)!==mapKeyValue)return false;
      if(wantedRegion!=='ALL'){
        var regions=String(row&&row.regiao||'').toUpperCase().split(/[\\/|,;\\s]+/);
        if(regions.indexOf(wantedRegion)<0)return false;
      }
      return !!String(row&&row.id_partida||'').trim();
    });
  }

  function buildMapMetaAndCounters(firstPick) {
    var rows=mapScopeRows(),games=Object.create(null),meta=Object.create(null),totalPicks=0;
    rows.forEach(function(row){
      var gameId=String(row.id_partida||'').trim();
      if(!games[gameId])games[gameId]=[];
      games[gameId].push(row);
      var name=String(row.pick||'').trim(),key=norm(name);
      if(!key||key==='buzzlightyear')return;
      var item=meta[key]||(meta[key]={name:name,picks:0,wins:0});
      item.picks++;
      if(Number(row.win)===1)item.wins++;
      totalPicks++;
    });
    var metaList=Object.keys(meta).map(function(key){
      var item=meta[key],pickRate=totalPicks?item.picks/totalPicks*100:0;
      var winRate=item.picks?item.wins/item.picks*100:0;
      return {name:item.name,picks:item.picks,wins:item.wins,pickRate:pickRate,winRate:winRate,score:pickRate*winRate/24};
    }).sort(function(a,b){
      return b.score-a.score||b.picks-a.picks||a.name.localeCompare(b.name);
    });

    var counters=Object.create(null),targetKey=norm(firstPick);
    Object.keys(games).forEach(function(gameId){
      var gameRows=games[gameId],targetRows=gameRows.filter(function(row){return norm(row.pick)===targetKey;});
      var seenTargetTeams=Object.create(null);
      targetRows.forEach(function(targetRow){
        var teamId=String(targetRow.id_time||targetRow.nome_time||targetRow.player_tag||'').trim();
        var teamKey=norm(teamId);
        if(seenTargetTeams[teamKey])return;
        seenTargetTeams[teamKey]=true;
        var targetWon=Number(targetRow.win)===1,seenOpponents=Object.create(null);
        gameRows.forEach(function(opponentRow){
          var opponentTeam=String(opponentRow.id_time||opponentRow.nome_time||opponentRow.player_tag||'').trim();
          if(norm(opponentTeam)===teamKey)return;
          var enemyName=String(opponentRow.pick||'').trim(),enemyKey=norm(enemyName);
          if(!enemyKey||enemyKey===targetKey||enemyKey==='buzzlightyear'||seenOpponents[enemyKey])return;
          seenOpponents[enemyKey]=true;
          var stat=counters[enemyKey]||(counters[enemyKey]={name:enemyName,matches:0,targetWins:0});
          stat.matches++;
          if(targetWon)stat.targetWins++;
        });
      });
    });
    var counterList=Object.keys(counters).map(function(key){
      var item=counters[key];
      return {name:item.name,matches:item.matches,targetWinRate:item.matches?item.targetWins/item.matches*100:50};
    }).sort(function(a,b){
      return a.targetWinRate-b.targetWinRate||b.matches-a.matches||a.name.localeCompare(b.name);
    });
    return {meta:metaList,counters:counterList};
  }

  function suggestBans(firstPick,strategy) {
    var data=buildMapMetaAndCounters(firstPick),chosen=[],used=Object.create(null);
    function add(item){
      if(!item||!item.name)return;
      var key=norm(item.name);
      if(!key||key===norm(firstPick)||used[key])return;
      used[key]=true;chosen.push(item.name);
    }
    var counters=data.counters.slice(),meta=data.meta.slice();
    if(strategy==='2c1m'){
      counters.slice(0,2).forEach(add);
      add(meta.find(function(item){return !used[norm(item.name)]&&norm(item.name)!==norm(firstPick);}));
    }else if(strategy==='2m1c'){
      meta.filter(function(item){return norm(item.name)!==norm(firstPick);}).slice(0,2).forEach(add);
      add(counters.find(function(item){return !used[norm(item.name)];}));
    }
    // Se houver pouca amostra para counters, completa com o melhor meta restante.
    meta.forEach(add);
    counters.forEach(add);
    return chosen.slice(0,3);
  }

  function renderComposition(phase, comp, index) {
    var label=phase==='first'?'FIRST PICK':'LAST PICK';
    var pickLabel=phase==='first'?'FIRST PICK':'LAST PICK';
    var slotPrefix=phase+':'+index+':';
    var sideImage=phase==='first'?'element/blueside.png':'element/redside.png';
    var head='<article class="my-analysis-composition"><header class="my-analysis-composition-head"><strong>PRESET 0'+(index+1)+'</strong><span><img class="my-analysis-composition-side" src="'+sideImage+'" alt=""> '+label+'</span></header>';
    if(phase==='first'){
      return head+
        '<span class="my-analysis-slot-label">FIRST PICK · ESCOLHA PRIMEIRO</span><div class="my-analysis-main-pick">'+
          renderSlot(slotPrefix+'pick',comp.pick,pickLabel)+'</div>'+
        renderBanStrategy(comp,index)+
        '<span class="my-analysis-slot-label">3 BANS SUGERIDOS · VOCÊ PODE ALTERAR</span><div class="my-analysis-ban-grid">'+
          comp.bans.map(function(ban,banIndex){return renderSlot(slotPrefix+'ban:'+banIndex,ban,'Ban '+(banIndex+1));}).join('')+
        '</div></article>';
    }
    return head+
      '<span class="my-analysis-slot-label">3 BANS</span><div class="my-analysis-ban-grid">'+
        comp.bans.map(function(ban,banIndex){return renderSlot(slotPrefix+'ban:'+banIndex,ban,'Ban '+(banIndex+1));}).join('')+
      '</div><span class="my-analysis-slot-label">'+pickLabel+'</span><div class="my-analysis-main-pick">'+
        renderSlot(slotPrefix+'pick',comp.pick,pickLabel)+'</div></article>';
  }

  function renderPriorities(priorities, compCount) {
    return '<section class="my-analysis-priorities"><header class="my-analysis-priorities-header"><div><h3>DUAS PRIORIDADES DE FIRST PICK</h3><p>Defina opções que deseja priorizar ao abrir o draft.</p></div></header>' +
      '<div class="my-analysis-priority-grid">' + priorities.map(function (priority, index) {
        return '<article class="my-analysis-priority"><div><span class="my-analysis-priority-label">PRIORIDADE 0' + (index + 1) + '</span>' +
          renderSlot('priority:' + index + ':brawler', priority.brawler, 'Pick prioritário ' + (index + 1)) + '</div>' +
          '<div class="my-analysis-compat"><small>PRESETS COMPATÍVEIS</small><div class="my-analysis-compat-options">' +
          Array.from({length:compCount},function(_,compIndex){
            return '<label><input type="checkbox" data-action="compat" data-priority="' + index + '" data-comp="' + compIndex + '" ' +
              (priority.comps[compIndex] ? 'checked' : '') + '> Preset ' + (compIndex + 1) + '</label>';
          }).join('') + '</div></div></article>';
      }).join('') + '</div></section>';
  }
  function renderEditor() {
    var analysis = currentAnalysis();
    var host = $('myAnalysisEditor');
    var phase=state.tab==='first'?'first':'last';
    var comps=analysis[phase].comps;
    var title=phase==='first'?'PLANOS DE FIRST PICK':'PLANOS DE LAST PICK';
    var description=phase==='first'?'Registre um preset de bans e First Pick. Adicione outros cenários quando precisar.':'Registre um preset de bans e Last Pick. Adicione outros cenários quando precisar.';
    host.innerHTML = '<div class="my-analysis-editor-title"><div><h3>' + title + '</h3><p>' + description + '</p></div></div>' +
      '<div class="my-analysis-compositions">' + comps.map(function(comp,index){
        return renderComposition(phase,comp,index);
      }).join('') + '</div>' +
      '<button type="button" class="my-analysis-add-preset" data-action="add-composition" data-phase="' + phase + '"><span>＋</span> ADICIONAR ' + (phase==='first'?'FIRST PICK':'LAST PICK') + '</button>' +
      (phase==='first'?renderPriorities(analysis.first.priorities,comps.length):'');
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
    persist(false);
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
      else {
        comp.pick = value;
        if (phase === 'first') {
          if (!value) {
            comp.banStrategy = null;
            comp.bans = [null,null,null];
          } else if (comp.banStrategy) {
            var updated = suggestBans(value,comp.banStrategy);
            comp.bans = [updated[0]||null,updated[1]||null,updated[2]||null];
          }
        }
      }
    }
    persist(true);
    renderEditor();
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
        '<img src="' + esc(b.imageUrl3 || 'brawlers/default.png') + '" alt="" loading="lazy">' +
        '<strong>' + esc(b.name) + '</strong></button>';
    }).join('') || '<div class="my-analysis-picker-empty">Nenhum Brawler encontrado.</div>';
  }
  function loadBrawlers() {
    return fetch('data/brawlapi_brawlers.json', { cache: 'force-cache' }).then(function (response) {
      if (!response.ok) throw new Error('Catálogo local HTTP ' + response.status);
      return response.json();
    }).catch(function (localError) {
      // Fallback para o RAW se a origem GitHub Pages estiver temporariamente limitada.
      return fetch('https://raw.githubusercontent.com/BSCinfos/Lib/main/data/brawlapi_brawlers.json', { cache: 'force-cache' })
        .then(function (response) {
          if (!response.ok) throw localError;
          return response.json();
        });
    }).then(function (payload) {
      var list = Array.isArray(payload) ? payload : (payload && payload.list) || [];
      state.brawlers = list.filter(function (item) {
        return item && item.name && norm(item.name) !== 'buzzlightyear';
      }).sort(function (a, b) {
        return a.name.localeCompare(b.name);
      });
      state.brawlers.forEach(function (b) { state.brawlerByName[norm(b.name)] = b; });
      if (state.pickerSlot) renderBrawlerGrid($('myAnalysisBrawlerSearch').value);
    });
  }
  function showEmpty(message) {
    $('myAnalysisWorkspace').hidden = true;
    $('myAnalysisMapSelector').hidden = true;
    $('myAnalysisEmpty').hidden = false;
    $('myAnalysisError').textContent = message;
    status('Histórico indisponível');
  }
  function parseHistoryCsv(text) {
    return new Promise(function (resolve, reject) {
      if (!w.Papa || typeof w.Papa.parse !== 'function') {
        reject(new Error('O parser CSV não foi carregado.'));
        return;
      }
      var finished = false, timer = null;
      function finish(error, result) {
        if (finished) return;
        finished = true;
        if (timer) w.clearTimeout(timer);
        if (error) reject(error);
        else resolve(result || { data: [] });
      }
      function fallback() {
        if (finished) return;
        try { finish(null, w.Papa.parse(text, { header: true, skipEmptyLines: true, worker: false })); }
        catch (error) { finish(error); }
      }
      if (typeof w.Worker !== 'undefined' && w.Papa.WORKERS_SUPPORTED !== false) {
        timer = w.setTimeout(fallback, 16000);
        try {
          w.Papa.parse(text, {
            header: true, skipEmptyLines: true, worker: true,
            complete: function (result) { finish(null, result); },
            error: fallback
          });
        } catch (error) { fallback(); }
      } else fallback();
    });
  }

  function useHistoryRows(rows) {
    rows = Array.isArray(rows) ? rows : [];
    if (!rows.length) {
      showEmpty('O histórico público não trouxe partidas. Verifique a conexão com o repositório e tente novamente.');
      return;
    }
    state.rows = rows;
    state.modes = buildMapRanking(rows);
    if (!state.modes.length) {
      showEmpty('O histórico foi lido, mas não contém registros válidos de modo, mapa e partida.');
      return;
    }
    ensureSelection();
    $('myAnalysisMapSelector').hidden = false;
    renderWorkspace();
    if (state.remoteReady) status('Histórico e planos carregados');
    w.setTimeout(function () {
      if (state.modes.length) { renderModes(); renderMaps(); renderMapPanel(); renderEditor(); }
    }, 700);
  }

  function requestMapRanking(url, timeoutMs) {
    return new Promise(function (resolve, reject) {
      var settled = false;
      var timer = w.setTimeout(function () {
        if (settled) return;
        settled = true;
        reject(new Error('Tempo esgotado ao carregar ' + url));
      }, timeoutMs || 12000);
      w.fetch(url, { cache: 'no-cache' }).then(function (response) {
        if (!response.ok) throw new Error(url + ' HTTP ' + response.status);
        return response.json();
      }).then(function (payload) {
        if (settled) return;
        settled = true;
        w.clearTimeout(timer);
        resolve(payload);
      }).catch(function (error) {
        if (settled) return;
        settled = true;
        w.clearTimeout(timer);
        reject(error);
      });
    });
  }

  function normalizeMapRanking(payload) {
    var source=payload&&Array.isArray(payload.modes)?payload.modes:[];
    var grouped=Object.create(null);
    source.forEach(function(mode){
      var key=mainModeKey(mode&&mode.name);
      if(!key)return;
      var maps=Array.isArray(mode.topMaps)?mode.topMaps:(Array.isArray(mode.maps)?mode.maps:[]);
      var target=grouped[key]||(grouped[key]={name:MAIN_MODE_NAMES[key],total:0,maps:Object.create(null)});
      target.total+=Number(mode.total||0);
      maps.forEach(function(map){
        var name=String(map&&map.name||'').trim(),games=Number(map&&map.games||0);
        if(!name||games<=0)return;
        var mapKey=norm(name);
        if(!target.maps[mapKey])target.maps[mapKey]={name:name,games:0};
        target.maps[mapKey].games+=games;
      });
    });
    return MAIN_MODE_ORDER.map(function(key){
      var item=grouped[key];if(!item)return null;
      item.topMaps=Object.keys(item.maps).map(function(mapKey){return item.maps[mapKey];})
        .sort(function(a,b){return b.games-a.games||a.name.localeCompare(b.name);}).slice(0,3);
      delete item.maps;
      return item;
    }).filter(function(item){return !!item&&item.topMaps.length>0;});
  }

  function usePreparedRanking(payload) {
    var modes = normalizeMapRanking(payload);
    if (!modes.length) throw new Error('O ranking publicado ainda está vazio.');
    state.modes = modes;
    ensureSelection();
    $('myAnalysisMapSelector').hidden = false;
    $('myAnalysisEmpty').hidden = true;
    renderWorkspace();
    status('Mapas carregados · ranking atualizado');
  }

  function loadLegacyHistory() {
    if (!w.BSC_DADOS || typeof w.BSC_DADOS.papaHistorico !== 'function') {
      showEmpty('O ranking leve ainda não foi publicado e o leitor do histórico não está disponível.');
      return;
    }
    status('Lendo histórico completo como contingência...');
    var settled = false;
    var watchdog = w.setTimeout(function () {
      if (settled) return;
      settled = true;
      showEmpty('O histórico completo não respondeu. O arquivo leve de mapas será gerado pelo próximo ciclo do minerador; tente novamente depois da publicação.');
    }, 65000);
    w.BSC_DADOS.papaHistorico({
      complete: function (result) {
        if (settled) return;
        settled = true;
        w.clearTimeout(watchdog);
        useHistoryRows(result && result.data);
      },
      error: function (error) {
        if (settled) return;
        settled = true;
        w.clearTimeout(watchdog);
        console.error('[MY ANALISYS] Falha na contingência de histórico:', error);
        showEmpty(error && error.message || 'Falha ao ler o histórico completo.');
      }
    });
  }

  function refreshMapRankingFromNetwork() {
    var urls = [
      'data/map_rankings.json',
      'data/api/map_rankings.json',
      'https://raw.githubusercontent.com/BSCinfos/Lib/main/data/map_rankings.json',
      'https://raw.githubusercontent.com/BSCinfos/Lib/main/data/api/map_rankings.json'
    ];
    var chain = Promise.reject(new Error('início'));
    urls.forEach(function (url) {
      chain = chain.catch(function () { return requestMapRanking(url, 4500); });
    });
    chain.then(function (payload) {
      var modes = normalizeMapRanking(payload);
      if (!modes.length) throw new Error('Ranking remoto sem modos ou mapas válidos.');
      var previousKey = state.selectedMapKey;
      state.modes = modes;
      if (!state.modes.some(function (mode) {
        return mode.topMaps.some(function (map) { return mapKey(mode.name, map.name) === previousKey; });
      })) {
        state.selectedMapKey = '';
      }
      ensureSelection();
      renderWorkspace();
      status('Mapas atualizados pelo histórico · ' + Number(payload.totalMatches || 0).toLocaleString('pt-BR') + ' partidas');
    }).catch(function (error) {
      console.warn('[MY ANALISYS] Atualização online indisponível; mantendo ranking local.', error);
      if (state.modes.length) status('Mapas carregados · atualização online indisponível');
    });
  }

  function loadHistory() {
    // Renderiza o ranking embutido no script antes de qualquer requisição de rede.
    try {
      usePreparedRanking(EMBEDDED_MAP_RANKING);
      status('Mapas carregados · ranking disponível');
    } catch (error) {
      console.error('[MY ANALISYS] Snapshot de mapas inválido:', error);
      showEmpty('O ranking de mapas local está inválido. Atualize a página novamente.');
      return;
    }
    // Busca a versão mais recente em segundo plano, sem impedir a seleção dos mapas.
    refreshMapRankingFromNetwork();
  }

  function scheduleRemoteSave(key) {
    if (!state.remoteReady || !key) return;
    if (typeof w.BSC_PRIVATE_API_REQUEST !== 'function' || user === 'guest' || user === 'teste grátis') {
      status('Salvo neste dispositivo · sem sincronização de conta');
      return;
    }
    if (state.remoteTimers[key]) w.clearTimeout(state.remoteTimers[key]);
    state.remoteTimers[key] = w.setTimeout(function () {
      delete state.remoteTimers[key];
      saveRemoteMap(key);
    }, 650);
  }

  function saveRemoteMap(key) {
    if (state.remoteSaving[key]) {
      state.remotePending[key] = true;
      return;
    }
    var analysis = state.analyses[key] || emptyAnalysis();
    state.remoteSaving[key] = true;
    w.BSC_PRIVATE_API_REQUEST({
      action: 'analysisSave',
      mapKey: key,
      analysis: analysis,
      clientUpdatedAt: Number(state.mapUpdatedAt[key] || Date.now())
    }, 18000).then(function (result) {
      if (!result || !result.ok) throw new Error('O servidor não confirmou o salvamento.');
      status('Sincronizado com sua conta');
    }).catch(function (error) {
      console.warn('[MY ANALISYS] Salvamento remoto indisponível; plano mantido no dispositivo.', error);
      status('Salvo localmente · verifique o Apps Script');
    }).then(function () {
      state.remoteSaving[key] = false;
      if (state.remotePending[key]) {
        delete state.remotePending[key];
        scheduleRemoteSave(key);
      }
    });
  }

  function analysisHasContent(analysis) {
    if (!analysis) return false;
    var phases = [analysis.first && analysis.first.comps, analysis.last && analysis.last.comps];
    for (var p = 0; p < phases.length; p++) {
      var comps = phases[p] || [];
      for (var i = 0; i < comps.length; i++) {
        var comp = comps[i] || {};
        if (comp.pick || (Array.isArray(comp.bans) && comp.bans.some(Boolean))) return true;
      }
    }
    var priorities = analysis.first && analysis.first.priorities || [];
    return priorities.some(function (item) { return item && item.brawler; });
  }

  function loadRemoteAnalyses() {
    if (typeof w.BSC_PRIVATE_API_REQUEST !== 'function' || user === 'guest' || user === 'teste grátis') {
      state.remoteReady = true;
      return;
    }
    status('Sincronizando planos da sua conta...');
    w.BSC_PRIVATE_API_REQUEST({ action: 'analysisGet' }, 18000).then(function (result) {
      var items = result && Array.isArray(result.items) ? result.items : [];
      var remoteKeys = Object.create(null);
      var localNewer = [];
      items.forEach(function (item) {
        if (!item || !item.mapKey || !item.analysis) return;
        var key = String(item.mapKey);
        remoteKeys[key] = true;
        var remoteStamp = Date.parse(item.updatedAt || '') || 0;
        var localStamp = Number(state.mapUpdatedAt[key] || 0);
        if (remoteStamp >= localStamp) {
          state.analyses[key] = normalizeAnalysis(item.analysis);
          state.mapUpdatedAt[key] = remoteStamp || Date.now();
        } else {
          localNewer.push(key);
        }
      });
      state.remoteReady = true;
      localNewer.forEach(function (key) { scheduleRemoteSave(key); });
      Object.keys(state.analyses).forEach(function (key) {
        if (!remoteKeys[key] && analysisHasContent(state.analyses[key])) {
          if (!Number(state.mapUpdatedAt[key] || 0)) state.mapUpdatedAt[key] = Date.now();
          scheduleRemoteSave(key);
        }
      });
      persist(false);
      if (state.modes.length && state.selectedMapKey) renderEditor();
      status('Planos sincronizados com sua conta');
    }).catch(function (error) {
      state.remoteReady = true;
      console.warn('[MY ANALISYS] Não foi possível buscar os planos da conta; mantendo a cópia local.', error);
      status('Planos locais preservados · verifique a implantação do Apps Script');
    });
  }

  function resetCurrentMap() {
    if (!w.confirm('Limpar todas as composições e prioridades deste mapa?')) return;
    state.analyses[state.selectedMapKey] = emptyAnalysis();
    state.tab = 'first';
    persist(true); renderTabs(); renderEditor();
  }
  function onClick(event) {
    var close = event.target.closest('[data-close-picker]');
    if (close) { closePicker(); return; }
    var button = event.target.closest('[data-action]');
    if (!button) return;
    var action = button.dataset.action;
    if (action === 'mode') changeMode(button.dataset.mode);
    else if (action === 'map') changeMap(button.dataset.map);
    else if (action === 'add-composition') addComposition(button.dataset.phase);
    else if (action === 'ban-strategy') {
      var compIndex=Number(button.dataset.comp),comp=currentAnalysis().first.comps[compIndex];
      var strategy=button.dataset.strategy;
      if(!comp||!comp.pick||(strategy!=='2c1m'&&strategy!=='2m1c'))return;
      comp.banStrategy=strategy;
      var suggestions=suggestBans(comp.pick,strategy);
      comp.bans=[suggestions[0]||null,suggestions[1]||null,suggestions[2]||null];
      persist(true);
      renderEditor();
      status(suggestions.length?'Sugestões de bans aplicadas · você pode alterar qualquer slot.':'Sem amostra suficiente neste mapa; selecione os bans manualmente.');
    }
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
      var minimum = Math.min(1, priority.comps.length);
      if (!target.checked && selected <= minimum) {
        target.checked = true;
        status('Mantenha pelo menos um preset compatível.');
        return;
      }
      priority.comps[compIndex] = target.checked;
      persist(true);
    }
  }
  function start() {
    restore();
    loadRemoteAnalyses();
    d.addEventListener('click', onClick);
    d.addEventListener('change', onChange);
    w.addEventListener('bsc-assets-ready', function () {
      if (state.modes.length) {
        renderModes(); renderMaps(); renderMapPanel(); renderEditor();
      }
    });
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
