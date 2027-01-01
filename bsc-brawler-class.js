/* BSCinfos — BRAWLERS + CLASS (dados oficiais do jogo via APIs comunitárias)
   Catálogo: BrawlAPI; atributos: csv_logic/characters + csv_logic/skills;
   ícones de classe: BSInfo CDN usando IDs de class_archetypes.csv.
   O histórico de picks/wins/counters é calculado com os dados filtrados pelo app.js.
*/
(function (w, d) {
  'use strict';
  if (w.__BSC_BRAWLER_CLASS__) return;
  w.__BSC_BRAWLER_CLASS__ = true;

  var API = 'https://api.brawlapi.com';
  var BSINFO_CLASS_CDN = 'https://cdn.bsinfox.com/class/';
  // IDs do csv_logic/class_archetypes.csv: o ID da linha é 90,000,000 + índice.
  var CLASS_IDS = {
    tank: 90000000,
    assassin: 90000001,
    support: 90000002,
    controller: 90000003,
    damagedealer: 90000004,
    marksman: 90000005,
    artillery: 90000006
  };
  var catalog = {}, classes = {}, chars = {}, skills = {}, classIds = {}, ready = false;
  var dataPromise = null;
  var selectedClass = '';
  var selectedClassMode = 'all', selectedClassMap = '', selectedClassMapMode = '';
  var esc = function (v) {
    return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) {
      return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];
    });
  };
  var norm = function (v) { return String(v == null ? '' : v).toLowerCase().replace(/[^a-z0-9]/g, ''); };
  var className = function (b) { return (b && b.class && b.class.name) || 'Unclassified'; };
  var fmt = function (v) {
    var n = Number(v);
    if (v == null || v === '' || !Number.isFinite(n)) return '—';
    return n.toLocaleString('pt-BR', {maximumFractionDigits: 2});
  };
  function loadJson(url) {
    return fetch(url, {cache:'force-cache'}).then(function (r) {
      if (!r.ok) throw new Error('HTTP ' + r.status + ' em ' + url);
      return r.json();
    });
  }
  function unwrap(payload) {
    if (!payload) return {};
    if (payload.data != null) return payload.data;
    if (payload.list) return payload.list;
    return payload;
  }
  function entries(payload) {
    var data = unwrap(payload);
    if (Array.isArray(data)) return data.map(function (x, i) { return [String(i), x]; });
    return Object.keys(data || {}).map(function (k) { return [k, data[k]]; });
  }
  function ingestBrawlers(payload) {
    entries(payload).forEach(function (pair) {
      var b = pair[1];
      if (!b || !b.name || norm(b.name) === 'buzzlightyear') return;
      catalog[norm(b.name)] = b;
      var cls = className(b);
      if (!classes[cls]) classes[cls] = [];
      classes[cls].push(b);
    });
  }
  function buildClassIconIds(payload) {
    entries(payload).forEach(function (pair) {
      var key = pair[0], row = pair[1] || {};
      // O CSV class_archetypes traz Name/FrameLabel; os assets do BSInfo CDN
      // usam os IDs 90000000–90000006 correspondentes a esses arquétipos.
      var candidates = [row.Name, row.FrameLabel, key].filter(Boolean);
      candidates.forEach(function (candidate) {
        var cls = norm(candidate);
        var id = Number(row.id) || CLASS_IDS[cls];
        if (cls && Number.isFinite(id) && id > 0) classIds[cls] = id;
      });
    });
    Object.keys(CLASS_IDS).forEach(function (key) {
      if (!classIds[key]) classIds[key] = CLASS_IDS[key];
    });
  }
  function classIconUrl(cls) {
    var key=norm(cls),files={tank:'tank',assassin:'assassin',controller:'controller',damagedealer:'damage',damage:'damage',marksman:'marksmen',marksmen:'marksmen',artillery:'artillery'};
    return 'element/classes/'+(files[key]||'support')+(files[key]?'.png':'.svg');
  }
  function pinUrl(b) {
    if (b && b.imageUrl3) return b.imageUrl3;
    if (b && b.id) return 'https://cdn.brawlify.com/brawlers/emoji/' + b.id + '.png';
    return 'brawlers/default.png';
  }
  function portraitUrl(b) {
    if (b && b.imageUrl) return b.imageUrl;
    if (b && b.imageUrl2) return b.imageUrl2;
    return 'brawlers/default.png';
  }
  function findCharacter(b) {
    var list = entries(chars);
    var id = Number(b && b.id);
    if (id) {
      for (var i = 0; i < list.length; i++) {
        if (list[i][1] && Number(list[i][1].id) === id) return list[i][1];
      }
    }
    var wanted = [b && b.name, b && b.hash, b && b.path, b && b.fankit].filter(Boolean).map(norm);
    for (var j = 0; j < list.length; j++) {
      var key = list[j][0], row = list[j][1];
      if (!row) continue;
      // ItemName é o campo de ligação do CSV ao slug/nome público do Brawler.
      var candidates = [key, row.Name, row.ItemName, row.name, row.FileName, row.DefaultSkin].filter(Boolean).map(norm);
      if (wanted.some(function (x) { return candidates.indexOf(x) >= 0; })) return row;
    }
    return null;
  }
  function findSkill(skillName) {
    if (!skillName) return null;
    var data = unwrap(skills);
    if (data && !Array.isArray(data) && data[skillName]) return data[skillName];
    var list = entries(skills);
    for (var i = 0; i < list.length; i++) {
      var row = list[i][1];
      if (row && (String(list[i][0]) === String(skillName) || String(row.Name || '') === String(skillName))) return row;
    }
    return null;
  }
  function firstValue(row, names) {
    if (!row) return null;
    for (var i = 0; i < names.length; i++) {
      var value = row[names[i]];
      if (value !== null && value !== undefined && value !== '') return value;
    }
    return null;
  }
  function getStats(b) {
    var row = findCharacter(b);
    var weapon = row ? findSkill(row.WeaponSkill) : null;
    var damage = firstValue(row, ['AutoAttackDamage']);
    var bullets = Number(firstValue(row, ['AutoAttackBulletsPerShot'])) || 1;
    // O CSV separa dano por projétil e quantidade de projéteis; exibimos o dano total do disparo.
    if (damage != null && bullets > 1) damage = Number(damage) * bullets;
    if (damage == null) damage = firstValue(weapon, ['Damage']);
    var range = firstValue(row, ['AutoAttackRange']);
    if (range == null) range = firstValue(weapon, ['CastingRange', 'RangeVisual', 'MaxCastingRange']);
    var reload = firstValue(weapon, ['RechargeTime']);
    if (reload == null) reload = firstValue(row, ['ReloadTime', 'RechargeTime']);
    var movement = firstValue(row, ['Speed']);
    if (movement == null) movement = firstValue(weapon, ['MovementSpeed']);
    return {
      row: row,
      weapon: weapon,
      stats: {
        hp: firstValue(row, ['Hitpoints']),
        damage: damage,
        damageBullets: bullets,
        range: range,
        reload: reload,
        speed: movement
      }
    };
  }
  function statLabel(key, value) {
    if (value == null || value === '') return 'Não disponível';
    var n = Number(value);
    if (!Number.isFinite(n)) return esc(value);
    if (key === 'reload') {
      // RechargeTime costuma vir em milissegundos quando é maior que 100.
      var seconds = n > 100 ? n / 1000 : n;
      return fmt(seconds) + ' s';
    }
    if (key === 'range') return fmt(n) + ' tiles';
    return fmt(n);
  }
  function findAbility(brawlerName, abilityName, kind) {
    var brawler=catalog[norm(brawlerName)];
    if(!brawler||!abilityName)return null;
    var list=norm(kind)==='gadget'?brawler.gadgets:brawler.starPowers;
    list=Array.isArray(list)?list:[];
    var clean=function(value){return norm(value).replace(/^(gadget|starpower|powers|ability)/,'');};
    var wanted=clean(abilityName);
    var exact=list.find(function(item){
      return item&&[item.name,item.id,item.path].some(function(value){return clean(value)===wanted;});
    });
    if(exact)return exact;
    return list.find(function(item){
      if(!item)return false;
      return [item.name,item.path].some(function(value){
        var candidate=clean(value);
        return candidate.length>=5&&wanted.length>=5&&(candidate.indexOf(wanted)>=0||wanted.indexOf(candidate)>=0);
      });
    })||null;
  }
  function abilityFolder(kind){return norm(kind)==='gadget'?'gadgets':'star-powers';}
  function abilityUrlForItem(item,kind){
    if(!item)return '';
    var candidates=[item.imageUrl,item.imageUrl2,item.iconUrl,item.icon,item.image,item.url];
    for(var i=0;i<candidates.length;i++){
      var value=String(candidates[i]||'').trim();
      if(value.indexOf('//')===0)return 'https:'+value;
      if(/^https?:\/\//i.test(value))return value;
    }
    var id=Number(item.id)||parseInt(String(item.id||'').match(/\d+/)||[],10);
    return id?'https://cdn.brawlify.com/'+abilityFolder(kind)+'/borderless/'+id+'.png':'';
  }
  function abilityFallbackUrl(item,kind,primary){
    var id=Number(item&&item.id)||parseInt(String(item&&item.id||'').match(/\d+/)||[],10);
    var alternate=id?'https://cdn.brawlify.com/'+abilityFolder(kind)+'/borderless/'+id+'.png':'';
    return alternate&&alternate!==primary?alternate:'';
  }
  function abilityImageUrl(brawlerName,abilityName,kind){
    return abilityUrlForItem(findAbility(brawlerName,abilityName,kind),kind);
  }
  function abilityIconMarkup(brawlerName,abilityName,kind,extraClass){
    var name=String(abilityName||'').trim(),item=findAbility(brawlerName,name,kind);
    var src=abilityUrlForItem(item,kind),fallback=abilityFallbackUrl(item,kind,src);
    if(!name||!src)return '';
    var label=(norm(kind)==='gadget'?'Gadget ':'Poder estrela ')+name;
    return '<img class="bscbc-ability-icon-inline '+esc(extraClass||'')+'" src="'+esc(src)+'"'+
      (fallback?' data-bsc-fallback="'+esc(fallback)+'"':'')+
      ' alt="'+esc(label)+'" title="'+esc(label)+'" loading="lazy" decoding="async" onerror="if(this.dataset.bscFallback){this.src=this.dataset.bscFallback;this.dataset.bscFallback=\'\';}else{this.style.display=\'none\';}">';
  }
  function renderAbility(title,list){
    var items=(Array.isArray(list)?list:[]).filter(function(x){return x&&x.name;});
    var kind=norm(title)==='gadgets'?'gadget':'starPower';
    return '<section class="bscbc-card"><h3>'+title+'</h3>'+
      (items.length?items.map(function(item){
        var src=abilityUrlForItem(item,kind),fallback=abilityFallbackUrl(item,kind,src);
        return '<div class="bscbc-ability"><img src="'+esc(src)+'"'+
          (fallback?' data-bsc-fallback="'+esc(fallback)+'"':'')+
          ' alt="'+esc(item.name)+'" loading="lazy" decoding="async" onerror="if(this.dataset.bscFallback){this.src=this.dataset.bscFallback;this.dataset.bscFallback=\'\';}else{this.style.display=\'none\';}">'+
          '<div><strong>'+esc(item.name)+'</strong><p>'+esc(item.description||'Descrição não disponível.')+'</p></div></div>';
      }).join(''):'<p class="bscbc-muted">Sem dados disponíveis.</p>')+'</section>';
  }

  function brawlerLogoMarkup(name) {
    var slug = norm(name), b = catalog[slug];
    // Usa diretamente o PIN do catálogo (CDN); o PNG local fica como fallback.
    var src = b ? pinUrl(b) : 'brawlers/' + slug + '.png';
    return '<img class="bscbc-brawler-logo" src="' + esc(src) + '" alt="' + esc(name) +
      '" title="' + esc(name) + '" loading="lazy" onerror="this.onerror=null;this.src=\'brawlers/default.png\'">';
  }
  function brawlerCard(name, sub) {
    return '<div class="bscbc-mini bscbc-brawler-logo-card" title="' + esc(name) + '">' +
      brawlerLogoMarkup(name) + (sub ? '<small>' + esc(sub) + '</small>' : '') + '</div>';
  }
  function classIconMarkup(cls, extraClass) {
    var key=norm(cls), files={
      tank:'tank',assassin:'assassin',controller:'controller',
      damagedealer:'damage',damage:'damage',marksman:'marksmen',marksmen:'marksmen',artillery:'artillery'
    };
    var file=files[key]||'support';
    return '<img class="bscbc-class-symbol '+(extraClass||'')+'" src="element/classes/'+file+(files[key]?'.png':'.svg')+'" alt="'+esc(cls)+'" title="'+esc(cls)+'" loading="lazy">';
  }
  function classBadgeHtml(cls, extraClass) {
    return '<span class="bscbc-class-badge ' + (extraClass || '') + '">' +
      classIconMarkup(cls) +
      '<span>' + esc(cls) + '</span></span>';
  }

  function decorateSidebar() {
    var list = d.getElementById('lista-brawlers-sidebar');
    if (!list) return;
    Array.prototype.forEach.call(list.querySelectorAll('.sidebar-item'), function (item) {
      var span = item.querySelector('span');
      if (!span) return;
      if (norm(span.textContent) === 'buzzlightyear') { item.remove(); return; }
      var b = catalog[norm(span.textContent)];
      if (!b) return;
      var avatar = item.querySelector('img');
      if (avatar) {
        avatar.src = pinUrl(b);
        avatar.alt = 'PIN de ' + b.name;
        avatar.classList.add('bscbc-pin-small');
      }
      var badge = item.querySelector('.bscbc-sidebar-class');
      if (!badge) {
        badge = d.createElement('span');
        badge.className = 'bscbc-sidebar-class';
        item.appendChild(badge);
      }
      var badgeHtml = classIconMarkup(className(b)) +
        '<span>' + esc(className(b)) + '</span>';
      // Atualiza apenas quando o conteúdo realmente muda.
      if (badge.innerHTML !== badgeHtml) badge.innerHTML = badgeHtml;
    });
  }

  // As páginas regionais têm escopo fixo. Nunca usar o filtro global de região
  // para ampliar ou trocar a região da página atual.
  function pageRegion() {
    var page = String(w.REGIAO_ATUAL || 'SA').trim().toUpperCase();
    var filters = w.FILTROS_AVANCADOS || {};
    var selected = String(filters.regiao || '').trim().toUpperCase();
    // ALL pode ser refinado pelo filtro regional; páginas regionais não
    // podem ser ampliadas para outra região pelo filtro.
    return page === 'ALL' ? (selected || 'ALL') : page;
  }
  function teamRegionsIndex() {
    var index={__porTag:{}};
    [w.CONFIGURACAO_MANUAL_TIMES,w.ROSTERS_AUTOMATICOS].forEach(function(rosters){
      if(!rosters||typeof rosters!=='object')return;
      Object.keys(rosters).forEach(function(reg){
        var code=String(reg).toUpperCase(),tiers=rosters[reg]||{};
        Object.keys(tiers).forEach(function(tier){
          (Array.isArray(tiers[tier])?tiers[tier]:[]).forEach(function(team){
            var id=String(team&&team.id_time||'').trim().toUpperCase();
            if(!id)return;
            var region=String(team.regiao||code).toUpperCase();
            if(!index[id])index[id]=new Set();
            index[id].add(region);
            (Array.isArray(team.jogadores)?team.jogadores:[]).forEach(function(player){
              var tag=String(player&&player.tag||'').trim().toUpperCase();
              if(!tag)return;
              if(!index.__porTag[tag])index.__porTag[tag]=new Set();
              index.__porTag[tag].add(region);
            });
          });
        });
      });
    });
    return index;
  }
  function rowRegions(row,index) {
    var direct=String(row&&(
      row.regiao||row.region||row.region_code||row.regionCode
    )||'').trim().toUpperCase();
    if(direct&&/^(SA|NA|EMEA|EA|CN|ALL)$/.test(direct))return [direct];
    var tag=String(row&&row.player_tag||'').trim().toUpperCase();
    var byTag=index&&index.__porTag&&index.__porTag[tag];
    // Tags reaparecem em históricos diferentes; nesse caso, resolva pelo
    // ID do time da própria linha antes de descartar a partida.
    if(byTag&&byTag.size===1)return Array.from(byTag);
    var id=String(row&&row.id_time||'').trim().toUpperCase();
    if(!id||/^UNK|^OPONENTE_/i.test(id))return byTag&&byTag.size?Array.from(byTag):[];
    var byTeam=index&&index[id];
    if(byTeam&&byTeam.size)return Array.from(byTeam);
    return byTag&&byTag.size?Array.from(byTag):[];
  }
  function isRowInScope(row,index) {
    var region=pageRegion();
    return region==='ALL'||rowRegions(row,index).indexOf(region)>=0;
  }
  function rowsForPageRegion(rows) {
    // Não descarta o lado adversário aqui: counters por classe dependem dos dois
    // lados. aggregate() filtra os picks/times próprios da região e preserva o
    // adversário apenas para medir os confrontos.
    return Array.isArray(rows)?rows:[];
  }
  function currentRows() {
    // Mantém o conjunto filtrado inclusive quando ele está vazio.
    var rows;
    try{if(typeof dadosRawFiltradosAvancados!=='undefined'&&Array.isArray(dadosRawFiltradosAvancados))rows=dadosRawFiltradosAvancados;}catch(_){}
    if(!Array.isArray(rows)&&Array.isArray(w.dadosRawFiltradosAvancados))rows=w.dadosRawFiltradosAvancados;
    if(!Array.isArray(rows)&&Array.isArray(w.dadosFiltrados))rows=w.dadosFiltrados;
    if(!Array.isArray(rows)&&Array.isArray(w.BSC_ALL_RAW_ROWS))rows=w.BSC_ALL_RAW_ROWS;
    if(!Array.isArray(rows)&&Array.isArray(w.dadosBrutos))rows=w.dadosBrutos;
    if(!Array.isArray(rows)){try{if(typeof dadosBrutos!=='undefined'&&Array.isArray(dadosBrutos))rows=dadosBrutos;}catch(_){}}
    if(!Array.isArray(rows)){try{if(typeof dadosFiltrados!=='undefined'&&Array.isArray(dadosFiltrados))rows=dadosFiltrados;}catch(_){}}
    return rowsForPageRegion(Array.isArray(rows)?rows:[]);
  }
  function aggregate(rows) {
    rows=Array.isArray(rows)?rows:[];
    var regionIndex=teamRegionsIndex(),bStats={},brawlerUsageStats={},teamStats={},teamTotals={};
    var mapStats={},modeStats={},byMatch={},classPlayerStats={},classMatchups={};
    var seenMap={},seenMode={},seenTeam={},seenTeamTotal={};
    var allMatches=new Set(),scopedMatches=new Set();
    var classDateValue=function(value){
      var text=String(value||''),match=text.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})(?:\s+(\d{1,2}):(\d{2})(?::(\d{2}))?)?/);
      if(match)return new Date(+match[3],+match[2]-1,+match[1],+(match[4]||0),+(match[5]||0),+(match[6]||0)).getTime()||0;
      var parsed=Date.parse(text);return Number.isFinite(parsed)?parsed:0;
    };
    function matchIdentity(row){
      var explicit=String(row.bsc_match_id||row.match_id||'').trim();
      if(explicit)return explicit;
      var roster=String(row.id_players||'').trim().split(/[;,|]/).map(function(value){return value.trim().toUpperCase();}).filter(Boolean).sort().join('|');
      if(roster&&roster.split('|').length>=6){
        var raw=String(row.data_adicao||''),br=raw.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/),iso=raw.match(/^(\d{4})-(\d{1,2})-(\d{2})/);
        var day=br?br[3]+'-'+String(br[2]).padStart(2,'0')+'-'+String(br[1]).padStart(2,'0'):(iso?iso[1]+'-'+String(iso[2]).padStart(2,'0')+'-'+iso[3]:'');
        return 'BSC_MATCH::'+roster+'::'+day+'::'+String(row.regiao||'').toUpperCase()+'::'+String(row.tipo||'scrim').toLowerCase();
      }
      return 'GAME::'+String(row.id_partida||'');
    }
    var matches=new Map();
    rows.forEach(function(row){
      if(!row)return;
      var name=String(row.pick||'').trim(),b=catalog[norm(name)];
      if(!name||norm(name)==='buzzlightyear'||!b)return;
      var cls=className(b),teamId=String(row.id_time||row.nome_time||'').trim();
      var matchId=matchIdentity(row);
      if(!matchId||!teamId)return;
      var inScope=isRowInScope(row,regionIndex);
      allMatches.add(matchId);if(inScope)scopedMatches.add(matchId);
      var match=matches.get(matchId);
      if(!match){
        match={
          id:matchId,teams:new Map(),maps:new Map(),modes:new Map(),
          timestamp:classDateValue(row.data_adicao),date:String(row.data_adicao||''),
          winner:String(row.bsc_match_winner||''),scoreA:Number(row.bsc_match_score_a)||0,
          scoreB:Number(row.bsc_match_score_b)||0,type:String(row.tipo||''),
          sets:new Map(),games:new Map()
        };
        matches.set(matchId,match);
      }
      if(!match.winner&&row.bsc_match_winner)match.winner=String(row.bsc_match_winner);
      if(!match.scoreA&&row.bsc_match_score_a!=null)match.scoreA=Number(row.bsc_match_score_a)||0;
      if(!match.scoreB&&row.bsc_match_score_b!=null)match.scoreB=Number(row.bsc_match_score_b)||0;
      var side=match.teams.get(teamId);
      if(!side){
        side={id:teamId,teamName:String(row.nome_time||teamId),classes:{},picks:new Map(),players:new Map(),inScope:false};
        match.teams.set(teamId,side);
      }
      side.teamName=String(row.nome_time||side.teamName);
      if(inScope)side.inScope=true;
      var bKey=norm(name),pick=side.picks.get(bKey);
      if(!pick){
        pick={name:name,cls:cls,rows:[],mapModes:new Map()};
        side.picks.set(bKey,pick);side.classes[cls]=1;
      }
      pick.rows.push(row);
      var map=String(row.mapa||'').trim(),mode=String(row.modo||'').trim();
      if(map&&mode){
        var mapKey=norm(mode)+'||'+norm(map);
        if(!pick.mapModes.has(mapKey))pick.mapModes.set(mapKey,{map:map,mode:mode});
        var mapBucket=match.maps.get(mapKey)||(match.maps.set(mapKey,{map:map,mode:mode,classes:{}}),match.maps.get(mapKey));
        mapBucket.classes[cls]=1;
        match.modes.set(norm(mode),mode);
      }
      var tag=String(row.player_tag||row.tag||'').trim().toUpperCase();
      if(tag){
        var player=side.players.get(tag)||{tag:tag,name:String(row.player_name||tag),picks:new Set(),classes:{}};
        player.picks.add(bKey);player.classes[cls]=1;
        if(row.player_name)player.name=String(row.player_name);
        side.players.set(tag,player);
      }
      var gameId=String(row.id_partida||'');
      if(gameId&&!match.games.has(gameId)){
        match.games.set(gameId,{id:gameId,setId:String(row.bsc_set_id||gameId),wins:{}});
      }
      if(gameId&&parseInt(row.win,10)===1){
        var game=match.games.get(gameId);
        game.wins[teamId]=true;
      }
      var setId=String(row.bsc_set_id||gameId||'');
      if(setId&&!match.sets.has(setId))match.sets.set(setId,{wins:{}});
      if(setId&&parseInt(row.win,10)===1)match.sets.get(setId).wins[teamId]=(match.sets.get(setId).wins[teamId]||0)+1;
    });

    var classSeriesByMatch={};
    matches.forEach(function(match,matchId){
      var teamIds=Array.from(match.teams.keys());
      var setWins=Object.create(null);
      match.sets.forEach(function(set){
        var ids=Object.keys(set.wins).sort(function(a,b){return set.wins[b]-set.wins[a];});
        if(ids.length&&(!set.wins[ids[1]]||set.wins[ids[0]]>set.wins[ids[1]])){
          setWins[ids[0]]=(setWins[ids[0]]||0)+1;
        }
      });
      if(!match.winner){
        var winners=Object.keys(setWins).sort(function(a,b){return setWins[b]-setWins[a];});
        if(winners.length&&(!setWins[winners[1]]||setWins[winners[0]]>setWins[winners[1]]))match.winner=winners[0];
        else if(teamIds.length===2){
          var votes={};match.games.forEach(function(game){Object.keys(game.wins).forEach(function(id){votes[id]=(votes[id]||0)+1;});});
          var gameWinners=Object.keys(votes).sort(function(a,b){return votes[b]-votes[a];});
          if(gameWinners.length&&(!votes[gameWinners[1]]||votes[gameWinners[0]]>votes[gameWinners[1]]))match.winner=gameWinners[0];
        }
      }
      match.setCount=match.sets.size;match.gameCount=match.games.size;
      classSeriesByMatch[matchId]={
        played:match.setCount||1,completed:!!match.winner,winsByTeam:setWins,
        scoreA:match.scoreA,scoreB:match.scoreB,winner:match.winner
      };
      var sides=Array.from(match.teams.values());
      byMatch[matchId]={teams:{},map:Array.from(match.maps.values())[0]?.map||'',mode:Array.from(match.modes.values())[0]||'',
        date:match.date,timestamp:match.timestamp,winner:match.winner};
      sides.forEach(function(side){
        var won=!!match.winner&&match.winner===side.id;
        var sidePicks=Array.from(side.picks.values());
        byMatch[matchId].teams[side.id]={
          id:side.id,classes:side.classes,picks:sidePicks.map(function(item){return item.name;}),
          win:won,inScope:side.inScope,teamName:side.teamName
        };
        if(!side.inScope)return;
        sidePicks.forEach(function(item){
          var bStatsEntry=bStats[item.name]||(bStats[item.name]={p:0,w:0,cls:item.cls});
          bStatsEntry.p++;if(won)bStatsEntry.w++;
          var usageKey=norm(item.name),usage=brawlerUsageStats[usageKey]||(brawlerUsageStats[usageKey]={
            name:item.name,picks:0,wins:0,modes:{},maps:{},players:{},_modes:{},_maps:{},_players:{}
          });
          usage.picks++;if(won)usage.wins++;
          item.mapModes.forEach(function(mapInfo,mapKey){
            var modeSeen=matchId+'|'+side.id+'|'+norm(mapInfo.mode);
            if(!usage._modes[modeSeen]){usage._modes[modeSeen]=1;usage.modes[mapInfo.mode]=(usage.modes[mapInfo.mode]||0)+1;}
            var mapSeen=matchId+'|'+side.id+'|'+mapKey;
            if(!usage._maps[mapSeen]){usage._maps[mapSeen]=1;usage.maps[mapInfo.map]=(usage.maps[mapInfo.map]||0)+1;}
          });
          side.players.forEach(function(player){
            if(!player.picks.has(usageKey))return;
            var playerSeen=matchId+'|'+player.tag;
            if(!usage._players[playerSeen]){
              usage._players[playerSeen]=1;
              var playerStat=usage.players[player.tag]||(usage.players[player.tag]={tag:player.tag,name:player.name,picks:0,wins:0});
              playerStat.picks++;if(won)playerStat.wins++;if(player.name)playerStat.name=player.name;
            }
            var classPlayerKey=item.cls+'|'+player.tag;
            var classPlayer=classPlayerStats[classPlayerKey]||(classPlayerStats[classPlayerKey]={
              tag:player.tag,name:player.name,teamId:side.id,teamName:side.teamName,picks:0,wins:0,brawlers:{},_matches:{}
            });
            var classMatchPlayerKey=matchId+'|'+player.tag;
            if(!classPlayer._matches[classMatchPlayerKey]){
              classPlayer._matches[classMatchPlayerKey]=1;classPlayer.picks++;if(won)classPlayer.wins++;
            }
            var classBrawler=classPlayer.brawlers[item.name]||(classPlayer.brawlers[item.name]={name:item.name,picks:0,wins:0,_matches:{}});
            if(!classBrawler._matches[matchId]){classBrawler._matches[matchId]=1;classBrawler.picks++;if(won)classBrawler.wins++;}
            if(!classPlayer.name&&player.name)classPlayer.name=player.name;
          });
          item.mapModes.forEach(function(mapInfo,mapKey){
            var seenMapKey=matchId+'|'+item.cls+'|'+mapKey;
            if(!seenMap[seenMapKey]){
              seenMap[seenMapKey]=1;
              var key=item.cls+'|'+mapInfo.map;mapStats[key]=(mapStats[key]||0)+1;
            }
            var seenModeKey=matchId+'|'+item.cls+'|'+norm(mapInfo.mode);
            if(!seenMode[seenModeKey]){
              seenMode[seenModeKey]=1;
              var modeStatKey=item.cls+'|'+mapInfo.mode;modeStats[modeStatKey]=(modeStats[modeStatKey]||0)+1;
            }
          });
          if(!isUnknownTeam(side.id,side.teamName)){
            var total=teamTotals[side.id]||(teamTotals[side.id]={id:side.id,name:side.teamName,n:0});
            total.name=side.teamName||total.name;
            var totalKey=matchId+'|'+side.id;
            if(!seenTeamTotal[totalKey]){seenTeamTotal[totalKey]=1;total.n++;}
            var teamKey=item.cls+'|'+side.id,teamSeenKey=matchId+'|'+teamKey;
            var ts=teamStats[teamKey]||(teamStats[teamKey]={id:side.id,name:side.teamName,cls:item.cls,n:0});
            ts.name=side.teamName||ts.name;
            if(!seenTeam[teamSeenKey]){seenTeam[teamSeenKey]=1;ts.n++;}
          }
        });
      });
      // Um matchup de classe conta apenas uma vez por Match completo.
      if(sides.length===2){
        sides.forEach(function(side,index){
          if(!side.inScope)return;
          var enemy=sides[1-index],won=!!match.winner&&match.winner===side.id;
          Object.keys(side.classes).forEach(function(ownClass){
            Object.keys(enemy.classes).forEach(function(enemyClass){
              if(ownClass===enemyClass)return;
              var key=ownClass+'|'+enemyClass;
              var value=classMatchups[key]||(classMatchups[key]={
                wins:0,total:0,picks:0,examples:[],winExamples:[],lossExamples:[],seenExampleIds:{}
              });
              value.total++;value.picks++;if(won)value.wins++;
              var series=classSeriesByMatch[matchId];
              var ownScore=series.scoreA,enemyScore=series.scoreB;
              if(side.id!==Array.from(match.teams.keys())[0]){ownScore=series.scoreB;enemyScore=series.scoreA;}
              var example={
                id:matchId,won:won,map:byMatch[matchId].map,mode:byMatch[matchId].mode,date:match.date,
                ownTeam:side.teamName,enemyTeam:enemy.teamName,ownTeamId:side.id,enemyTeamId:enemy.id,
                ownPicks:Array.from(side.picks.values()).map(function(item){return item.name;}).slice(0,3),
                enemyPicks:Array.from(enemy.picks.values()).map(function(item){return item.name;}).slice(0,3),
                seriesGames:series.played,seriesCompleted:series.completed,
                seriesScore:String(ownScore||0)+'–'+String(enemyScore||0)
              };
              if(!value.seenExampleIds[matchId]){
                value.seenExampleIds[matchId]=1;
                if(value.examples.length<12)value.examples.push(example);
                var outcomeList=won?value.winExamples:value.lossExamples;
                if(outcomeList.length<6)outcomeList.push(example);
              }
            });
          });
        });
      }
    });
    return {bStats:bStats,brawlerUsageStats:brawlerUsageStats,teamStats:teamStats,teamTotals:teamTotals,
      mapStats:mapStats,modeStats:modeStats,classPlayerStats:classPlayerStats,classMatchups:classMatchups,
      totalMatches:scopedMatches.size||allMatches.size};
  }

  function brawlerUsage(stats, name) {
    var x = stats.bStats[name];
    return x ? x.p : 0;
  }
  function rankBest(stats, cls) {
    return Object.keys(stats.bStats).filter(function (n) {
      var x = stats.bStats[n]; return x.cls === cls && x.p >= 5;
    }).sort(function (a, b) {
      var x = stats.bStats[a], y = stats.bStats[b];
      var wx = x.w / x.p, wy = y.w / y.p;
      return wy - wx || y.p - x.p;
    });
  }
  function isUnknownTeam(id, name) {
    return /^UNK|^OPONENTE_/i.test(String(id || '')) ||
      /^(unknow|unknown|desconhecido)(\b|[\s_-])/i.test(String(name || '').trim());
  }
  function rankExamplesByClass(cls, stats) {
    return (classes[cls] || []).slice().sort(function (a, b) {
      return brawlerUsage(stats, b.name) - brawlerUsage(stats, a.name) || a.name.localeCompare(b.name);
    }).slice(0, 3).map(function (b) { return b.name; });
  }
  function teamLogo(t) {
    var id=esc(String(t.id || '').toLowerCase());
    var label=esc(String(t.name || t.id || 'Time'));
    return "<img class=\"bscbc-team-logo\" src=\"element/teams/"+id+".png\" alt=\""+label+"\" title=\""+label+"\" loading=\"lazy\" onerror=\"this.onerror=null;this.src='element/teams/unknow.png'\">";
  }
  function mapMini(x) {
    var mapName=esc(x.name), mapFile=esc(norm(x.name));
    return "<div class=\"bscbc-map-mini\"><img data-map=\""+mapName+"\" src=\"element/maps/"+mapFile+".png\" alt=\"\" loading=\"lazy\" onerror=\"this.onerror=null;this.style.visibility='hidden'\"><span>"+
      mapName+"</span><small>"+x.n+" partidas</small></div>";
  }
  function modeMini(x) {
    var modeName=esc(x.name), modeFile=esc(norm(x.name));
    return "<span class=\"bscbc-mode-chip\"><img data-mode=\""+modeName+"\" src=\"element/modes/"+modeFile+".png\" alt=\"\" loading=\"lazy\" onerror=\"this.onerror=null;this.style.visibility='hidden'\">"+
      "<span>"+modeName+"</span><b>"+x.n+"</b></span>";
  }
  function classExamples(stats, cls, countered) {
    var entries = Object.keys(stats.classMatchups).map(function (key) {
      var pair=key.split('|'), value=stats.classMatchups[key];
      if(pair[0]!==cls)return null;
      var wr=value.total?value.wins/value.total:0;
      return {name:pair[1],v:value,wr:wr,pr:stats.totalMatches?value.picks/stats.totalMatches*100:0};
    }).filter(function(x){return x && x.v.total>=2 && (countered?x.wr<0.5:x.wr>0.5);})
      .sort(function(a,b){return (countered?a.wr-b.wr:b.wr-a.wr)||b.v.total-a.v.total;});
    var target=entries[0];
    if(!target)return '<p class="bscbc-muted">'+(countered?'Sem evidência suficiente de uma classe que countera esta.':'Sem evidência suficiente de uma classe counterada por esta.')+'</p>';
    // winExamples/lossExamples guardam um único exemplo por ID de partida.
    var examples=(countered?target.v.lossExamples:target.v.winExamples)||[];
    var safe=function(v){return esc(v||'Não informado');};
    var modeIcon=function(mode){
      var src='';
      try{if(w.BSC_ASSETS&&typeof w.BSC_ASSETS.modoUrl==='function')src=w.BSC_ASSETS.modoUrl(mode)||'';}catch(_){}
      return src||('element/modes/'+norm(mode)+'.png');
    };
    var focusPick=function(picks,classLabel){
      var members=(picks||[]).filter(function(pick){var b=catalog[norm(pick)];return b&&norm(className(b))===norm(classLabel);});
      return members[0]||((picks||[])[0]||'');
    };
    var pickIcon=function(name,extra){
      return name?brawlerLogoMarkup(name).replace('class="bscbc-brawler-logo"','class="'+extra+'"'):'<span class="bscbc-example-no-pick">—</span>';
    };
    var classMark=function(picks,classLabel){
      var brawler=focusPick(picks,classLabel);
      return '<span class="bscbc-example-class-mark">'+
        (brawler?pickIcon(brawler,'bscbc-example-class-brawler'):'')+
        classIconMarkup(classLabel,'bscbc-example-class-symbol')+
        '<small>'+safe(classLabel)+'</small></span>';
    };
    var exampleSide=function(teamName,teamId,picks,classLabel){
      return '<section class="bscbc-example-side-detail">'+
        '<header><span class="bscbc-example-side-name">'+teamLogo({id:teamId,name:teamName})+'<b>'+safe(teamName)+'</b></span></header>'+
        '<div class="bscbc-example-picks-and-class"><div class="bscbc-example-logos">'+(picks||[]).slice(0,3).map(brawlerLogoMarkup).join('')+'</div>'+
        classMark(picks,classLabel)+'</div></section>';
    };
    var visibleExamples=examples.filter(function(match,index,all){
      return match&&match.id&&all.findIndex(function(other){return String(other.id)===String(match.id);})===index;
    }).slice(0,6);
    return '<div class="bscbc-matchup"><div class="bscbc-matchup-head"><strong>'+
      (countered?'É counterada por ':'Countera ')+classBadgeHtml(target.name)+'</strong><small>'+
      'PICKS '+fmt(target.v.picks)+' · PICKRATE '+target.pr.toFixed(1)+'% · WINS '+fmt(target.v.wins)+' · WIN RATE '+(target.wr*100).toFixed(1)+'%</small></div>'+
      '<div class="bscbc-examples">'+visibleExamples.map(function(match,i){
        var result=match.won?'VITÓRIA':'DERROTA';
        var score=String(match.seriesScore||'1–0');
        var setsText=match.seriesCompleted?('SÉRIE '+score+' · '+Number(match.seriesGames||1)+' SETS'):'1 SET';
        var ownFocus=focusPick(match.ownPicks,cls),enemyFocus=focusPick(match.enemyPicks,target.name);
        var preview='<summary class="bscbc-example-preview">'+
          '<span class="bscbc-example-preview-game"><img src="'+safe(modeIcon(match.mode))+'" alt="" loading="lazy" onerror="this.style.visibility=\'hidden\'"><b>PARTIDA '+(i+1)+'</b></span>'+
          '<span class="bscbc-example-preview-side">'+teamLogo({id:match.ownTeamId,name:match.ownTeam})+pickIcon(ownFocus,'bscbc-example-preview-pick')+'</span>'+
          '<b class="bscbc-example-preview-vs">VS</b>'+
          '<span class="bscbc-example-preview-side">'+teamLogo({id:match.enemyTeamId,name:match.enemyTeam})+pickIcon(enemyFocus,'bscbc-example-preview-pick')+'</span>'+
          '<span class="bscbc-example-preview-result '+(match.won?'is-win':'is-loss')+'"><b>'+result+'</b><small>'+safe(setsText)+'</small></span></summary>';
        var expanded='<div class="bscbc-example-expanded">'+
          '<div class="bscbc-example-top"><span class="bscbc-example-game-label"><b>PARTIDA '+(i+1)+'</b><img src="'+safe(modeIcon(match.mode))+'" alt="" loading="lazy" onerror="this.style.visibility=\'hidden\'"><strong>'+safe(match.mode)+'</strong></span><span class="'+(match.won?'is-win':'is-loss')+'">'+result+'</span></div>'+
          '<div class="bscbc-example-meta">'+safe(match.map)+(match.date?' · '+safe(match.date):'')+' · '+safe(setsText)+'</div>'+
          '<div class="bscbc-example-sides">'+exampleSide(match.ownTeam,match.ownTeamId,match.ownPicks,cls)+
          exampleSide(match.enemyTeam,match.enemyTeamId,match.enemyPicks,target.name)+'</div></div>';
        return '<details class="bscbc-example-accordion">'+preview+expanded+'</details>';
      }).join('')+'</div></div>';
  }


  function brawlerUsageSection(name,rows) {
    var stats=aggregate(rows),usage=stats.brawlerUsageStats[norm(name)];
    if(!usage)return '<section class="bscbc-usage-details"><h3>USO COMPETITIVO</h3><p class="bscbc-muted">Sem dados deste Brawler no filtro atual.</p></section>';
    var top=function(obj,limit){return Object.keys(obj||{}).map(function(k){return {name:k,n:obj[k]};}).sort(function(a,b){return b.n-a.n||a.name.localeCompare(b.name);}).slice(0,limit);};
    var modes=top(usage.modes,5),maps=top(usage.maps,5);
    var players=Object.keys(usage.players).map(function(k){return usage.players[k];});
    var mostUsed=players.slice().sort(function(a,b){return b.picks-a.picks||(b.wins/Math.max(1,b.picks))-(a.wins/Math.max(1,a.picks));}).slice(0,5);
    var bestUsers=players.filter(function(x){return x.picks>=10;}).sort(function(a,b){
      return (b.wins/Math.max(1,b.picks))-(a.wins/Math.max(1,a.picks))||b.picks-a.picks;
    }).slice(0,5);
    var row=function(x,i){return '<div class="bscbc-usage-row"><b>'+(i+1)+'.</b><span>'+esc(x.name)+'</span><strong>'+fmt(x.n)+'</strong></div>';};
    var playerCard=function(x,i){
      var photo=null,avatar='';
      try{photo=w.BSC_PLAYER_PHOTO_FOR?w.BSC_PLAYER_PHOTO_FOR(x.tag,x.name):null;}catch(e){}
      var playerName=x.name&&x.name!==x.tag?x.name:String(photo&&photo.name||x.name||x.tag||'Player');
      try{avatar=w.BSC_PLAYER_AVATAR?w.BSC_PLAYER_AVATAR(x.tag,playerName):'';}catch(e){}
      if(!avatar)avatar='<span class="bscbc-player-initial">'+esc((playerName||x.tag||'?').charAt(0).toUpperCase())+'</span>';
      var wr=x.picks?(x.wins/x.picks*100).toFixed(1):'0.0';
      return '<div class="bscbc-usage-player"><b class="bscbc-usage-rank">'+(i+1)+'</b>'+avatar+'<span class="bscbc-usage-player-name"><strong>'+esc(playerName)+'</strong><small>'+esc(x.tag)+'</small></span><span class="bscbc-usage-player-stats"><strong>'+fmt(x.picks)+' picks</strong><small>'+fmt(x.wins)+' vitórias · '+wr+'% WR</small></span></div>';
    };
    var mostHtml=mostUsed.map(playerCard).join('');
    var bestHtml=bestUsers.map(playerCard).join('');
    return '<section class="bscbc-usage-details"><header><h3>USO COMPETITIVO</h3><small>'+fmt(usage.picks)+' picks · '+(usage.picks?(usage.wins/usage.picks*100).toFixed(1):'0')+'% WR</small></header><div class="bscbc-usage-grid">'+
      '<section><h4>MODOS MAIS USADOS</h4>'+(modes.length?modes.map(row).join(''):'<p class="bscbc-muted">Sem dados.</p>')+'</section>'+
      '<section><h4>MAPAS MAIS USADOS</h4>'+(maps.length?maps.map(row).join(''):'<p class="bscbc-muted">Sem dados.</p>')+'</section>'+
      '<section class="bscbc-usage-players"><h4>PLAYERS QUE MAIS USAM</h4>'+(mostHtml||'<p class="bscbc-muted">Sem jogadores identificados.</p>')+'</section>'+
      '<section class="bscbc-usage-players"><h4>PLAYERS COM MELHOR WIN RATE (MÍN. 10 PICKS)</h4>'+(bestHtml||'<p class="bscbc-muted">Sem amostra de 10 picks para calcular este ranking.</p>')+'</section></div></section>';
  }
  function classSection(stats) {
    var names = Object.keys(classes).sort();
    if(!names.length)return '<p class="bscbc-muted">Nenhuma classe disponível no catálogo.</p>';
    if(!names.some(function(cls){return norm(cls)===selectedClass;}))selectedClass=norm(names[0]);
    var activeName=names.filter(function(cls){return norm(cls)===selectedClass;})[0]||names[0];
    var html = '<div class="bscbc-class-toolbar"><nav class="bscbc-class-nav" aria-label="Selecione uma classe">' +
      names.map(function(cls){
        var active=norm(cls)===norm(activeName);
        return '<button type="button" class="bscbc-class-tab'+(active?' is-active':'')+'" data-class="'+esc(norm(cls))+'" aria-pressed="'+String(active)+'">'+classBadgeHtml(cls)+'</button>';
      }).join('') +
      '</nav><div class="bscbc-class-search"><input type="search" data-bsc-class-search placeholder="Pesquisar Brawler..." autocomplete="off" aria-label="Pesquisar Brawler"><div class="bscbc-class-search-results" hidden></div></div></div><div class="bscbc-class-grid">';
    names.forEach(function (cls) {
      var top = rankBest(stats, cls).slice(0,5);
      var teams = Object.keys(stats.teamTotals || {}).map(function(id){
        var total=stats.teamTotals[id], usage=stats.teamStats[cls+'|'+id];
        return {id:total.id,name:total.name,n:usage?usage.n:0};
      }).filter(function(t){return !isUnknownTeam(t.id,t.name);})
        .sort(function(a,b){return b.n-a.n || a.name.localeCompare(b.name);});
      var activeRotation = null;
      try {
        var am = typeof w.anoMesDosFiltros === 'function' ? w.anoMesDosFiltros() : {};
        var year = am.ano || (d.getElementById('select-ano') ? d.getElementById('select-ano').value : 'todos');
        var month = am.mes || (d.getElementById('select-mes') ? d.getElementById('select-mes').value : 'todos');
        activeRotation = typeof w.obterRotacaoAtiva === 'function' ? w.obterRotacaoAtiva(year, month) : null;
      } catch (_) {}
      var maps = Object.keys(stats.mapStats).filter(function(k){return k.indexOf(cls+'|')===0;})
        .map(function(k){return {name:k.slice(cls.length+1),n:stats.mapStats[k]};})
        .filter(function(x){
          if(!activeRotation)return false;
          var allowed = Object.keys(activeRotation).some(function(mode){
            return Array.isArray(activeRotation[mode]) && activeRotation[mode].some(function(map){return norm(map)===norm(x.name);});
          });
          return allowed;
        }).sort(function(a,b){return b.n-a.n;});
      var mainModes = ['brawlball','gemgrab','hotzone','heist','bounty','knockout'];
      var modes = Object.keys(stats.modeStats).filter(function(k){return k.indexOf(cls+'|')===0;})
        .map(function(k){return {name:k.slice(cls.length+1),n:stats.modeStats[k]};})
        .filter(function(x){return mainModes.indexOf(norm(x.name))>=0;})
        .sort(function(a,b){return b.n-a.n;});
      var icon = classIconUrl(cls);
      var classPicks=0,classWins=0;
      Object.keys(stats.bStats).forEach(function(n){
        var bx=stats.bStats[n];
        if(bx.cls===cls){classPicks+=bx.p;classWins+=bx.w;}
      });
      var classWR=classPicks?(classWins/classPicks*100):0;
      var classBrawlers=Object.keys(catalog).map(function(key){return catalog[key];}).filter(function(b){return b&&norm(className(b))===norm(cls);}).sort(function(a,b){return String(a.name||'').localeCompare(String(b.name||''));});
      var teamsHtml = teams.length ? teams.slice(0,3).map(function(t){
        var total=(stats.teamTotals[t.id]&&stats.teamTotals[t.id].n)||0,share=total?t.n/total*100:0;
        return '<div class="bscbc-team-row bscbc-team-row-detailed" title="'+esc(t.name)+'">'+teamLogo(t)+'<span><strong>'+esc(t.name)+'</strong><small>'+fmt(t.n)+' jogos com a classe · '+fmt(total)+' jogos no filtro</small></span><b>'+share.toFixed(1)+'%</b></div>';
      }).join('') : '<p class="bscbc-muted">Sem times identificados.</p>';
      var leastHtml = teams.length ? teams.slice(-3).reverse().map(function(t){
        var total=(stats.teamTotals[t.id]&&stats.teamTotals[t.id].n)||0,share=total?t.n/total*100:0;
        return '<div class="bscbc-team-row bscbc-team-row-detailed" title="'+esc(t.name)+'">'+teamLogo(t)+'<span><strong>'+esc(t.name)+'</strong><small>'+fmt(t.n)+' jogos com a classe · '+fmt(total)+' jogos no filtro</small></span><b>'+share.toFixed(1)+'%</b></div>';
      }).join('') : '<p class="bscbc-muted">Sem times identificados.</p>';
      var classPlayers=Object.keys(stats.classPlayerStats||{}).filter(function(key){return key.indexOf(cls+'|')===0;}).map(function(key){return stats.classPlayerStats[key];}).sort(function(a,b){return b.picks-a.picks||a.name.localeCompare(b.name);}).slice(0,5);
      var classPlayersHtml=classPlayers.map(function(player,index){
        var avatar='';try{avatar=w.BSC_PLAYER_AVATAR?w.BSC_PLAYER_AVATAR(player.tag,player.name):'';}catch(_){}
        if(!avatar)avatar='<span class="bscbc-player-initial">'+esc((player.name||player.tag||'?').charAt(0).toUpperCase())+'</span>';
        var favourite=Object.keys(player.brawlers||{}).map(function(key){return player.brawlers[key];}).sort(function(a,b){return b.picks-a.picks||a.name.localeCompare(b.name);})[0];
        var pickRate=classPicks?player.picks/classPicks*100:0,wr=player.picks?player.wins/player.picks*100:0;
        return '<article class="bscbc-class-player"><b class="bscbc-usage-rank">'+(index+1)+'</b>'+avatar+'<span class="bscbc-class-player-main"><strong>'+esc(player.name||player.tag)+'</strong><small>'+esc(player.tag)+'</small><span>'+teamLogo({id:player.teamId,name:player.teamName})+'<em>'+esc(player.teamName||'Equipe não identificada')+'</em></span></span><span class="bscbc-class-player-brawler">'+(favourite?brawlerLogoMarkup(favourite.name):'')+'</span><span class="bscbc-class-player-metrics"><b>'+fmt(player.picks)+' picks</b><small>'+pickRate.toFixed(1)+'% PR · '+wr.toFixed(1)+'% WR</small></span></article>';
      }).join('')||'<p class="bscbc-muted">Nenhum jogador identificado neste filtro.</p>';
      html += '<article class="bscbc-class-card'+(norm(cls)===norm(activeName)?' is-active':'')+'" id="bsc-class-'+norm(cls)+'" data-class-panel="'+esc(norm(cls))+'">' +
        '<header><span class="bscbc-class-icon">'+classIconMarkup(cls,'bscbc-class-card-icon')+'</span>' +
        '<div class="bscbc-class-heading"><h3>'+esc(cls)+'</h3><small>Estatísticas da classe no filtro atual</small><div class="bscbc-class-kpis">' +
        '<span><b>'+classPicks.toLocaleString('pt-BR')+'</b><small>PICKS</small></span>' +
        '<span><b>'+(classPicks?classWR.toFixed(1)+'%':'—')+'</b><small>WIN RATE</small></span></div></div>' +
        '<span class="bscbc-class-brawler-icons">'+classBrawlers.map(function(b){return brawlerLogoMarkup(b.name).replace('class="bscbc-brawler-logo"','class="bscbc-class-brawler-icon"');}).join('')+'</span>' +
        '<span class="bscbc-class-total">'+(classes[cls]||[]).length+' Brawlers</span></header>' +
        '<section class="bscbc-class-block"><h4>TOP 5 MELHORES DA CLASSE</h4><div class="bscbc-minirow">' +
        (top.length ? top.map(function(n){var x=stats.bStats[n];return brawlerCard(n,(x.w/x.p*100).toFixed(1)+'% WR · '+x.p+' picks');}).join('') :
          '<p class="bscbc-muted">Sem amostra suficiente no filtro atual.</p>') + '</div></section>' +
        '<div class="bscbc-two bscbc-class-block"><section><h4>TIMES QUE MAIS USAM</h4>'+teamsHtml+'</section>' +
        '<section><h4>TIMES QUE MENOS USAM</h4>'+leastHtml+'</section></div>' +
        '<section class="bscbc-class-block"><h4>TOP 5 PLAYERS QUE MAIS USAM ESTA CLASSE</h4><div class="bscbc-class-player-list">'+classPlayersHtml+'</div></section>' +
        '<div class="bscbc-two bscbc-class-block"><section><h4>TOP 3 MAPAS MAIS USADOS</h4><div class="bscbc-map-list">'+
        (maps.length?maps.slice(0,3).map(mapMini).join(''):'<p class="bscbc-muted">Sem dados.</p>')+'</div></section>'+
        '<section><h4>TOP 3 MAPAS MENOS USADOS</h4><div class="bscbc-map-list">'+
        (maps.length?maps.slice(-3).reverse().map(mapMini).join(''):'<p class="bscbc-muted">Sem dados.</p>')+'</div></section></div>' +
        '<section class="bscbc-class-block"><h4>MODOS ORDENADOS POR USO</h4><div class="bscbc-mode-list">'+
        (modes.length?modes.map(modeMini).join(''):'<p class="bscbc-muted">Sem dados.</p>')+'</div></section>' +
        '<section class="bscbc-class-block"><h4>CLASSES: MATCHUPS POR WIN RATE</h4>'+classExamples(stats,cls,false)+classExamples(stats,cls,true)+'</section>' +
        '</article>';
    });
    return html+'</div>';
  }
  function classFilterToolbar(rows) {
    var main=[{key:'brawlball',label:'Brawl Ball'},{key:'gemgrab',label:'Gem Grab'},{key:'hotzone',label:'Hot Zone'},{key:'heist',label:'Heist'},{key:'bounty',label:'Bounty'},{key:'knockout',label:'Knockout'}];
    var mapCounts={};
    (rows||[]).forEach(function(row){
      var mode=String(row.modo||''),map=String(row.mapa||'');
      var modeDef=main.find(function(x){return norm(x.key)===norm(mode)||norm(x.label)===norm(mode);});
      if(!modeDef||!map)return;
      var key=modeDef.key+'||'+norm(map),item=mapCounts[key]||(mapCounts[key]={mode:modeDef.key,modeLabel:modeDef.label,map:map,n:0,seen:{}});
      var id=String(row.id_partida||'');if(id&&!item.seen[id]){item.seen[id]=1;item.n++;}
    });
    var list=Object.keys(mapCounts).map(function(k){return mapCounts[k];});
    var maps=selectedClassMode==='all'
      ?main.reduce(function(out,m){return out.concat(list.filter(function(x){return x.mode===m.key;}).sort(function(a,b){return b.n-a.n||a.map.localeCompare(b.map);}).slice(0,3));},[])
      :list.filter(function(x){return x.mode===selectedClassMode;}).sort(function(a,b){return b.n-a.n||a.map.localeCompare(b.map);}).slice(0,3);
    var modeFilterIcon=function(name){var src='';try{if(w.BSC_ASSETS&&typeof w.BSC_ASSETS.modoUrl==='function')src=w.BSC_ASSETS.modoUrl(name)}catch(e){}return '<img src="'+esc(src||('element/modes/'+norm(name)+'.png'))+'" alt="" loading="lazy" onerror="this.remove()">'};
    var modeButtons='<button type="button" data-class-mode="all" class="bscbc-filter-btn '+(selectedClassMode==='all'?'is-active':'')+'">ALL</button>'+
      main.map(function(m){return '<button type="button" data-class-mode="'+m.key+'" class="bscbc-filter-btn '+(selectedClassMode===m.key?'is-active':'')+'">'+modeFilterIcon(m.label)+m.label+'</button>';}).join('');
    var mapButtons=maps.map(function(x){
      var selected=selectedClassMap===norm(x.map)&&selectedClassMapMode===x.mode;
      return '<button type="button" data-class-map="'+esc(x.map)+'" data-class-map-mode="'+x.mode+'" class="bscbc-filter-btn bscbc-map-filter-btn '+(selected?'is-active':'')+'"><img src="element/maps/'+norm(x.map)+'.png" alt="">'+esc(x.map)+modeFilterIcon(x.modeLabel).replace('<img ','<img class="bscbc-filter-mode-icon" ')+'</button>';
    }).join('')||'<span class="bscbc-muted">Sem mapas nos seis modos principais.</span>';
    if(selectedClassMap&&!maps.some(function(x){return norm(x.map)===selectedClassMap&&x.mode===selectedClassMapMode;})){selectedClassMap='';selectedClassMapMode='';}
    return '<div class="bscbc-filter-toolbar"><div><small>MODO</small><nav>'+modeButtons+'</nav></div><div><small>MAPA · TOP 3</small><nav>'+mapButtons+'</nav></div></div>';
  }
  function renderClassPage() {
    var box = d.getElementById('bsc-class-view');
    if (!box || !ready) return;
    var source=currentRows();
    var filtered=source.filter(function(row){
      var mode=norm(row.modo||'');
      if(selectedClassMode!=='all'&&mode!==selectedClassMode)return false;
      if(selectedClassMap&&norm(row.mapa||'')!==selectedClassMap)return false;
      if(selectedClassMap&&selectedClassMode==='all'&&mode!==selectedClassMapMode)return false;
      return true;
    });
    var stats = aggregate(filtered);
    box.innerHTML = '<div class="bscbc-intro"><h2>CLASS ANALYSIS</h2><p>Use os filtros de modo e mapa para atualizar os dados das classes e os exemplos de confronto.</p></div>' +
      classFilterToolbar(source) + classSection(stats);
    if(!box.__bscClassSearchBound){
      box.__bscClassSearchBound=true;
      box.addEventListener('input',function(event){
        var input=event.target.closest('[data-bsc-class-search]');
        if(!input)return;
        var q=norm(input.value||''),results=box.querySelector('.bscbc-class-search-results');
        if(!results)return;
        if(!q){results.hidden=true;results.innerHTML='';return;}
        var matches=Object.keys(catalog).map(function(key){return catalog[key];}).filter(function(b){return norm(b.name).indexOf(q)>=0;}).slice(0,8);
        results.innerHTML=matches.map(function(b){
          var cls=className(b);
          return '<button type="button" class="bscbc-class-search-result" data-class-search-result="'+esc(norm(cls))+'" data-brawler-search-name="'+esc(b.name)+'">'+brawlerLogoMarkup(b.name)+'<strong>'+esc(b.name)+'</strong>'+classIconMarkup(cls)+'</button>';
        }).join('')||'<span class="bscbc-class-search-empty">Nenhum Brawler encontrado.</span>';
        results.hidden=false;
      });
      box.addEventListener('click',function(event){
        var result=event.target.closest('[data-class-search-result]');
        if(result&&box.contains(result)){
          selectedClass=result.getAttribute('data-class-search-result')||'';
          var input=box.querySelector('[data-bsc-class-search]');
          if(input)input.value=result.getAttribute('data-brawler-search-name')||'';
          var list=box.querySelector('.bscbc-class-search-results');if(list)list.hidden=true;
          box.querySelectorAll('.bscbc-class-tab').forEach(function(tab){var active=tab.getAttribute('data-class')===selectedClass;tab.classList.toggle('is-active',active);tab.setAttribute('aria-pressed',String(active));});
          box.querySelectorAll('.bscbc-class-card').forEach(function(card){card.classList.toggle('is-active',card.getAttribute('data-class-panel')===selectedClass);});
          var target=box.querySelector('[data-class-panel="'+selectedClass+'"]');if(target)target.scrollIntoView({behavior:'smooth',block:'start'});
          return;
        }
      });
    }
    if(!box.__bscClassTabsBound){
      box.__bscClassTabsBound=true;
      box.addEventListener('click',function(event){
        var modeButton=event.target.closest('[data-class-mode]');
        var mapButton=event.target.closest('[data-class-map]');
        if(modeButton&&box.contains(modeButton)){
          selectedClassMode=modeButton.getAttribute('data-class-mode')||'all';selectedClassMap='';selectedClassMapMode='';renderClassPage();return;
        }
        if(mapButton&&box.contains(mapButton)){
          selectedClassMap=norm(mapButton.getAttribute('data-class-map')||'');
          selectedClassMapMode=mapButton.getAttribute('data-class-map-mode')||'';
          renderClassPage();return;
        }
        var button=event.target.closest('.bscbc-class-tab');
        if(!button||!box.contains(button))return;
        selectedClass=button.getAttribute('data-class')||'';
        box.querySelectorAll('.bscbc-class-tab').forEach(function(tab){
          var active=tab===button;tab.classList.toggle('is-active',active);tab.setAttribute('aria-pressed',String(active));
        });
        box.querySelectorAll('.bscbc-class-card').forEach(function(card){
          card.classList.toggle('is-active',card.getAttribute('data-class-panel')===selectedClass);
        });
      });
    }
  }
  function renderBrawlerExtras(name, force) {
    var b = catalog[norm(name)], panel = d.getElementById('painel-info-brawler');
    if (!b || !panel) return;
    var key = norm(name);
    var existing = panel.querySelector('.bscbc-details');
    // The panel observer also sees the detail block being appended. Return before
    // moving the already-constructed profile wrapper, otherwise abilities vanish.
    if (existing && existing.dataset.brawler === key && !force && panel.querySelector('.bscbc-brawler-top-layout')) return;
    var oldLayout = panel.querySelector('.bscbc-brawler-top-layout');
    if (oldLayout) {
      var oldProfile = oldLayout.querySelector('.brawler-profile-header');
      if (oldProfile) panel.insertBefore(oldProfile, panel.firstChild);
      oldLayout.remove();
    }
    if (existing) existing.remove();

    var info = getStats(b), s = info.stats, cls = className(b);
    var image = panel.querySelector('.brawler-profile-header .brawler-large-avatar');
    if (image) {
      image.src = portraitUrl(b);
      image.alt = b.name + ' · retrato com moldura';
      image.classList.remove('bscbc-profile-pin');
      image.classList.add('bscbc-profile-portrait');
    }
    var profile = panel.querySelector('.brawler-profile-header');
    if (profile) {
      var title = profile.querySelector('h2');
      if (title && !title.querySelector('.bscbc-title-class')) {
        var badge = d.createElement('span');
        badge.className = 'bscbc-title-class';
        badge.innerHTML = classBadgeHtml(cls);
        title.appendChild(badge);
      }
    }
    var statsHtml = [
      ['♥','VIDA',s.hp,'hp'],['✦','DANO',s.damage,'damage'],['◎','ALCANCE',s.range,'range'],
      ['↻','RECARGA',s.reload,'reload'],['➜','MOVIMENTO',s.speed,'speed']
    ].map(function(x){return '<div class="bscbc-stat"><span class="bscbc-stat-symbol">'+x[0]+'</span><div><small>'+x[1]+'</small><strong>'+statLabel(x[3],x[2])+'</strong></div></div>';}).join('');
    var layout = d.createElement('section');
    layout.className = 'bscbc-brawler-top-layout';
    var identity = d.createElement('div');
    identity.className = 'bscbc-brawler-identity';
    var abilities = d.createElement('div');
    abilities.className = 'bscbc-brawler-abilities';
    if (profile) identity.appendChild(profile);
    var rarity=(b.rarity&&b.rarity.name)||'Raridade não informada';
    var description=String(b.description||'').trim();
    var metaHtml='<div class="bscbc-brawler-meta">'+
      '<span class="bscbc-rarity" style="--rarity-color:'+esc((b.rarity&&b.rarity.color)||'#7186a5')+'">'+esc(rarity)+'</span>'+
      '<span>ID '+esc(b.id||'—')+'</span>'+
      '<span>'+(b.released===false?'Não lançado':'Disponível no catálogo')+'</span>'+
      '</div>'+
      (description?'<p class="bscbc-brawler-description">'+esc(description)+'</p>':'');
    identity.insertAdjacentHTML('beforeend',metaHtml+'<div class="bscbc-stats">'+statsHtml+'</div>' +
      (s.damage != null && s.damageBullets > 1 ? '<p class="bscbc-stat-note">Dano mostrado como dano total do disparo ('+s.damageBullets+' projéteis).</p>' : ''));
    abilities.innerHTML = renderAbility('GADGETS',b.gadgets) + renderAbility('STAR POWERS',b.starPowers);
    layout.append(identity,abilities);
    panel.insertBefore(layout,panel.firstChild);

    var details = d.createElement('div');
    details.className = 'bscbc-details';
    details.dataset.brawler = key;
    details.innerHTML = '<div class="bscbc-heading"><div>'+classBadgeHtml(cls)+'</div><small>Estatísticas de uso calculadas pelo histórico filtrado</small></div>' +
      brawlerUsageSection(name,currentRows());
    panel.appendChild(details);
  }

  function addClassNavigation() {
    var menu = d.getElementById('sa-menu-btn');
    var dropdown = menu && menu.parentElement && menu.parentElement.querySelector('.dropdown-content');
    if (dropdown && !dropdown.querySelector('[data-bsc-class-link]')) {
      var a = d.createElement('a');
      a.href = '#'; a.dataset.bscClassLink = '1'; a.textContent = 'CLASS';
      a.addEventListener('click', function (e) { e.preventDefault(); if (typeof w.mudarTela === 'function') w.mudarTela('class'); });
      var brawlerLink = Array.prototype.find.call(dropdown.querySelectorAll('a'), function (link) {
        return /mudarTela\(['"]brawlers['"]\)/i.test(link.getAttribute('onclick') || '') || /brawler/i.test(link.textContent || '');
      });
      if (brawlerLink && brawlerLink.nextSibling) dropdown.insertBefore(a, brawlerLink.nextSibling);
      else if (brawlerLink) brawlerLink.insertAdjacentElement('afterend', a);
      else dropdown.appendChild(a);
    }
    if (!d.getElementById('tela-class')) {
      var section = d.createElement('section');
      section.id = 'tela-class'; section.className = 'tela-secao tela-oculta';
      section.innerHTML = '<div id="bsc-class-view"><div class="bscbc-loading">Carregando classes...</div></div>';
      var brawlers = d.getElementById('tela-brawlers');
      if (brawlers && brawlers.parentNode) brawlers.parentNode.insertBefore(section, brawlers.nextSibling);
      else { var main = d.querySelector('.main-container'); if (main) main.appendChild(section); }
    }
    var old = w.mudarTela;
    if (typeof old === 'function' && !old.__bscClassWrapped) {
      var wrapped = function (tela) {
        if (tela === 'class') {
          d.querySelectorAll('.tela-secao').forEach(function (x) { x.classList.remove('tela-ativa'); x.classList.add('tela-oculta'); });
          var target = d.getElementById('tela-class');
          if (target) { target.classList.remove('tela-oculta'); target.classList.add('tela-ativa'); }
          if (menu) menu.textContent = String(w.REGIAO_ATUAL || 'SA').toUpperCase() + ' ▼ (CLASS)';
          renderClassPage();
          return;
        }
        return old.apply(this, arguments);
      };
      wrapped.__bscClassWrapped = true;
      w.mudarTela = wrapped;
    }
  }
  function applyRegionFilterVisibility() {
    var select = d.getElementById('bsc-f-region');
    if (!select) return;
    var group = select.closest ? select.closest('.bsc-filter-group') : select.parentElement;
    if (!group) return;
    var show = String(w.REGIAO_ATUAL || '').toUpperCase() === 'ALL';
    group.style.display = show ? '' : 'none';
    var divider = group.previousElementSibling;
    if (divider && divider.classList && divider.classList.contains('bsc-filter-divider')) divider.style.display = show ? '' : 'none';
  }
  function watchRegionFilter() {
    applyRegionFilterVisibility();
    if (!d.body || typeof MutationObserver === 'undefined') return;
    new MutationObserver(applyRegionFilterVisibility).observe(d.body, {childList:true,subtree:true});
  }
  function injectCss() {
    if (!d.getElementById('bscbc-css')) {
      var link = d.createElement('link');
      link.id = 'bscbc-css'; link.rel = 'stylesheet'; link.href = 'bsc-brawler-class.css?v=20261220-class-holiday-layout4';
      d.head.appendChild(link);
    }
    // O módulo CLASS injeta sua folha depois das folhas estáticas; reaplica o tema no final.
    if (!d.getElementById('bsc-class-holiday-overrides')) {
      var holiday = d.createElement('link');
      holiday.id = 'bsc-class-holiday-overrides';
      holiday.rel = 'stylesheet';
      holiday.href = 'bsc-holiday-theme.css?v=20261220-holiday9';
      d.head.appendChild(holiday);
    }
  }
  function wrapDataRefresh() {
    if (typeof w.processarDadosGlobais === 'function' && !w.processarDadosGlobais.__bscClassWrapped) {
      var original = w.processarDadosGlobais;
      var wrapped = function () {
        var result = original.apply(this, arguments);
        decorateSidebar();
        var title = d.querySelector('#painel-info-brawler .brawler-profile-header h2');
        if (title && title.firstChild) renderBrawlerExtras(title.firstChild.textContent.trim(), true);
        renderClassPage();
        return result;
      };
      wrapped.__bscClassWrapped = true;
      w.processarDadosGlobais = wrapped;
    }
  }
  function start() {
    injectCss();
    watchRegionFilter();
    // Cria a tela e instala a navegação antes das chamadas externas.
    // Assim CLASS já abre enquanto os dados do catálogo ainda carregam.
    addClassNavigation();
    loadData().then(function () {
      decorateSidebar();
      wrapDataRefresh();
      var panel = d.getElementById('painel-info-brawler');
      if (panel) {
        new MutationObserver(function () {
          var title = panel.querySelector('.brawler-profile-header h2');
          if (!title) return;
          var name = title.firstChild && title.firstChild.nodeType === 3 ? title.firstChild.textContent.trim() : title.textContent.trim();
          renderBrawlerExtras(name, false);
        }).observe(panel, {childList:true,subtree:true});
      }
      var side = d.getElementById('lista-brawlers-sidebar');
      if (side) // Os itens Brawler são filhos diretos da lista. Evita observar os descendentes,
      // pois os selos internos também são atualizados por decorateSidebar().
      new MutationObserver(decorateSidebar).observe(side, {childList:true});
      renderClassPage();
    });
    // A tela CLASS é montada antes do histórico terminar de carregar.
    // Refaz a agregação sempre que o app sinalizar novos dados/filtros.
    var refreshClass=function(){if(ready){decorateSidebar();renderClassPage();}};
    w.addEventListener('bscinfos:data-ready',refreshClass);
    w.addEventListener('bscinfos:filters-applied',refreshClass);
  }
  function loadData() {
    if (dataPromise) return dataPromise;
    dataPromise = Promise.all([
      loadJson(API + '/v1/brawlers').catch(function () { return []; }),
      loadJson('data/brawlapi_brawlers.json').catch(function () { return []; }),
      loadJson(API + '/game/csv_logic/characters').catch(function () { return {}; }),
      loadJson(API + '/game/csv_logic/skills').catch(function () { return {}; }),
      loadJson(API + '/game/csv_logic/class_archetypes').catch(function () { return {}; })
    ]).then(function (res) {
      // Catálogo local + API: o local garante novos assets mesmo se o endpoint
      // ainda não publicou o Brawler; a API tem prioridade nos dados atualizados.
      ingestBrawlers(res[1]);
      ingestBrawlers(res[0]);
      chars = res[2] || {};
      skills = res[3] || {};
      buildClassIconIds(res[4] || {});
      if (!Object.keys(catalog).length) throw new Error('Catálogo de Brawlers vazio.');
      ready = true;
      try { w.dispatchEvent(new Event('bsc:class-ready')); } catch (_) {}
      return true;
    }).catch(function (e) {
      console.warn('[BSC CLASS] Não foi possível carregar os dados:', e);
      ready = true;
      return false;
    });
    return dataPromise;
  }
  w.BSC_BRAWLER_CLASS = {
    load:loadData,
    renderClass:renderClassPage,
    renderBrawler:renderBrawlerExtras,
    pin:function(name){var b=catalog[norm(name)];return b?pinUrl(b):'';},
    portrait:function(name){var b=catalog[norm(name)];return portraitUrl(b);},
    classOf:function(name){var b=catalog[norm(name)];return b?className(b):'';},
    classIcon:function(name){return classIconUrl(name);},
    classIconMarkup:function(name){return classIconMarkup(name);},
    ability:function(brawler, name, kind){return findAbility(brawler, name, kind);},
    abilityImage:function(brawler, name, kind){return abilityImageUrl(brawler, name, kind);},
    abilityIconMarkup:function(brawler, name, kind, extraClass){return abilityIconMarkup(brawler, name, kind, extraClass);},
    brawlers:function(){return Object.keys(catalog).map(function(key){return catalog[key];});}
  };
  // Quando o índice de retratos termina de carregar, atualiza os rankings do Brawler aberto.
  w.addEventListener('bscinfos:player-photos-ready', function () {
    var panel = d.getElementById('painel-info-brawler');
    var title = panel && panel.querySelector('.brawler-profile-header h2');
    if (!title) return;
    var nameNode = Array.prototype.find.call(title.childNodes, function (node) {
      return node.nodeType === 3 && String(node.textContent || '').trim();
    });
    var name = nameNode ? nameNode.textContent.trim() : title.textContent.trim();
    if (name) renderBrawlerExtras(name, true);
  });

  if (d.readyState === 'loading') d.addEventListener('DOMContentLoaded', start); else start();
})(window, document);
