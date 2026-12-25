/* Estatísticas dos times cadastrados: histórico automático + roster atualizado. */
(function(w,d){
'use strict';
var TEAM_PREFIX='bscinfos_custom_teams_';
function esc(v){return String(v==null?'':v).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});}
function tagKey(v){return String(v||'').toUpperCase().replace(/[^A-Z0-9]/g,'');}
function slug(v){return String(v||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'').trim();}
function isWin(v){return Number(v)===1||String(v).toLowerCase()==='true';}
 function isStarPlayer(player,anchor){
  player=player||{};anchor=anchor||{};
  var starTag=tagKey(player.star_player_tag||player.starPlayerTag||anchor.star_player_tag||anchor.starPlayerTag||'');
  var playerTag=tagKey(player.player_tag||player.playerTag||'');
  if(starTag&&playerTag)return starTag===playerTag;
  var starName=slug(player.star_player_name||player.starPlayerName||anchor.star_player_name||anchor.starPlayerName||'');
  var playerName=slug(player.player_name||player.playerName||'');
  return !!starName&&!!playerName&&starName===playerName;
 }
function timestamp(v){
 var s=String(v||'').trim(),m=s.match(/^(\d{2})\/(\d{2})\/(\d{4})(?:\s+(\d{2}):(\d{2})(?::(\d{2}))?)?$/);
 if(m)return new Date(+m[3],+m[2]-1,+m[1],+(m[4]||0),+(m[5]||0),+(m[6]||0)).getTime();
 var n=Date.parse(s);return Number.isFinite(n)?n:0;
}
function empty(box,msg){box.innerHTML='<div class="custom-team-empty">'+esc(msg)+'</div>';}
function brawlerImg(name,cls){
 var key=slug(name);if(!key)return '';
 return '<img class="'+esc(cls||'custom-team-brawler-icon')+'" src="brawlers/'+key+'.png" alt="'+esc(name)+'" title="'+esc(name)+'" loading="lazy" onerror="this.onerror=null;this.src=&quot;element/default.png&quot;">';
}
function modeImg(name){
 var key=slug(name);if(!key)return '';
 return '<img class="custom-team-mode-icon" src="element/modes/'+key+'.png" alt="" title="'+esc(name)+'" loading="lazy" onerror="this.onerror=null;this.style.display=&quot;none&quot;">';
}
function mapImg(name){
 var key=slug(name);if(!key)return '';
 return '<img class="custom-team-map-icon" src="element/maps/'+key+'.png" alt="" title="'+esc(name)+'" loading="lazy" onerror="this.onerror=null;this.style.display=&quot;none&quot;">';
}
function isAllowedTeamMatchType(value){
 var type=String(value||'').trim().toLowerCase();
 return ['scrim','tournament','friendly','amistosa','amistoso','torneio'].indexOf(type)>=0;
}
function logoCandidates(value){
 var raw=String(value||'').trim(),match=raw.match(/[?&]id=([^&#]+)/i)||raw.match(new RegExp('/d/([^/?#]+)','i'));
 if(!raw)return ['element/teams/unknow.png'];
 if(!match)return [raw,'element/teams/unknow.png'];
 var id=match[1];
 try{id=decodeURIComponent(id);}catch(e){}
 return [
  'https://drive.google.com/thumbnail?id='+encodeURIComponent(id)+'&sz=w512',
  'https://lh3.googleusercontent.com/d/'+encodeURIComponent(id),
  raw,
  'element/teams/unknow.png'
 ].filter(function(url,index,all){return all.indexOf(url)===index;});
}
function teamLogoMarkup(value,alt){
 var list=logoCandidates(value);
 return '<img class="custom-team-battle-logo" src="'+esc(list[0])+'" alt="'+esc(alt||'Logo do time')+'" loading="lazy" data-logo-candidates="'+esc(JSON.stringify(list))+'">';
}
function bindTeamLogoFallbacks(root){
 if(!root||!root.querySelectorAll)return;
 root.querySelectorAll('img[data-logo-candidates]').forEach(function(img){
  var list=[];try{list=JSON.parse(img.getAttribute('data-logo-candidates')||'[]');}catch(e){}
  var index=0;
  img.addEventListener('error',function(){
   index++;
   if(index<list.length){img.src=list[index];return;}
   img.onerror=null;img.style.visibility='hidden';
  });
 });
}
function rosterFor(rosters,playerTag){
 if(!rosters||typeof rosters!=='object')return null;
 var raw=String(playerTag||'').trim().toUpperCase();
 return rosters[raw]||rosters['#'+tagKey(raw)]||rosters[tagKey(raw)]||null;
}
function collect(rows,playerTag,rosters,team,owner){
 var privateTeamId=String(team&&team.privateId||team&&team.id||'').trim();
 var privateOwner=String(owner||team&&team.owner||'').trim().toLowerCase();
 var wanted=tagKey(playerTag),entry=privateTeamId?null:rosterFor(rosters,playerTag),wantedPlayers=new Set([wanted]);
 // Times públicos usam o roster.json. Times privados usam somente as linhas
 // que o leitor reservado marcou para este proprietário e ID.
 (Array.isArray(entry&&entry.jogadores)?entry.jogadores:[]).forEach(function(p){
  var key=tagKey(p&&p.tag);if(key)wantedPlayers.add(key);
 });
 var publicTeamId=String(entry&&entry.id_time||'').trim(),anchors=new Map(),groups=new Map();
 (rows||[]).forEach(function(r){
  if(!r)return;
  if(privateTeamId){
   if(String(r.owner_time||'').trim().toLowerCase()!==privateOwner)return;
   if(String(r.id_time||'').trim()!==privateTeamId)return;
  }else{
   if(!wantedPlayers.has(tagKey(r.player_tag)))return;
   if(publicTeamId&&String(r.id_time||'').trim()!==publicTeamId)return;
  }
  var id=String(r.id_partida||'').trim();if(id&&!anchors.has(id))anchors.set(id,r);
 });
 if(!anchors.size)return null;
 (rows||[]).forEach(function(r){
  var id=String(r&&r.id_partida||'').trim();if(!id||!anchors.has(id))return;
  if(!groups.has(id))groups.set(id,[]);groups.get(id).push(r);
 });
 var games=[],brawlers=Object.create(null),modes=Object.create(null),maps=Object.create(null),types=Object.create(null),playerStats=Object.create(null),coPlayStats=Object.create(null);
 var wins=0,losses=0,picks=0,latest=0;
 groups.forEach(function(group,id){
  var anchor=anchors.get(id),teamId=privateTeamId||publicTeamId||String(anchor.id_time||'').trim();if(!teamId)return;
  if(!isAllowedTeamMatchType(anchor.tipo))return;
  var own=group.filter(function(r){return String(r.id_time||'').trim()===teamId;});
  var ownTags=new Set(own.map(function(r){return tagKey(r.player_tag);}).filter(Boolean));
  if(ownTags.size!==3)return;
  var enemy=group.filter(function(r){
   return String(r.id_time||'').trim()!==teamId&&!ownTags.has(tagKey(r.player_tag));
  });
  var enemyTags=new Set(enemy.map(function(r){return tagKey(r.player_tag);}).filter(Boolean));
  if(enemyTags.size!==3)return;
  var won=isWin(anchor.win);
  if(won)wins++;else losses++;
  var mode=String(anchor.modo||'Modo não informado'),map=String(anchor.mapa||'Mapa não informado');
  var date=String(anchor.data_adicao||''),ts=timestamp(date);if(ts>latest)latest=ts;
  var type=String(anchor.tipo||'Não informado'),ownPicks=[],enemyPicks=[],ownPlayers=[],ownPickPlayers=[],enemyPickPlayers=[];

  // Conta companheiros somente em partidas em que o jogador principal
  // realmente esteve presente no próprio lado da partida.
  if(privateTeamId&&ownTags.has(wanted)){
   own.forEach(function(r){
    var tag=String(r.player_tag||'').trim(),key=tagKey(tag);
    if(!key||key===wanted)return;
    var partner=coPlayStats[key]||(coPlayStats[key]={tag:tag,name:String(r.player_name||tag),games:[],wins:0,picks:0,lastTs:0});
    if(partner.games.indexOf(id)<0){
     partner.games.push(id);
     if(won)partner.wins++;
     if(String(r.pick||'').trim())partner.picks++;
    }
    if(ts>=(partner.lastTs||0)){
     if(r.player_name)partner.name=String(r.player_name);
     partner.lastTs=ts;
    }
   });
  }
  var playersSeen=Object.create(null);
  own.forEach(function(r){
   var tag=String(r.player_tag||'').trim(),key=tagKey(tag),name=String(r.player_name||tag||'Jogador não identificado');
   if(key&&!playersSeen[key]){
    playersSeen[key]=true;ownPlayers.push({tag:tag,name:name});
   }
   if(key){
    var ps=playerStats[key]||(playerStats[key]={tag:tag,name:name,games:[],wins:0,picks:0,lastTs:0});
    if(ps.games.indexOf(id)<0){ps.games.push(id);if(won)ps.wins++;}
    // Mantém para cada jogador o nick observado na partida armazenada mais recente.
    if(ts>=(ps.lastTs||0)){
     if(r.player_name)ps.name=String(r.player_name);
     ps.lastTs=ts;
    }
   }
   var pick=String(r.pick||'').trim();
   if(pick){
    picks++;if(ownPicks.indexOf(pick)<0)ownPicks.push(pick);
    var bk=slug(pick),bs=brawlers[bk]||(brawlers[bk]={name:pick,picks:0,wins:0});
    bs.picks++;if(won)bs.wins++;
    if(key)playerStats[key].picks++;
    ownPickPlayers.push({
     brawler:pick,playerName:name,playerTag:tag,
     starPlayer:isStarPlayer(r,anchor)
    });
   }
  });
  enemy.forEach(function(r){
   var p=String(r.pick||'').trim();
   if(!p)return;
   if(enemyPicks.indexOf(p)<0)enemyPicks.push(p);
   enemyPickPlayers.push({
    brawler:p,
    playerName:String(r.player_name||r.player_tag||'Jogador não identificado'),
    playerTag:String(r.player_tag||''),
    starPlayer:isStarPlayer(r,anchor)
   });
  });
  var ms=modes[mode]||(modes[mode]={name:mode,played:0,wins:0});ms.played++;if(won)ms.wins++;
  var mk=mode+'|'+map,mp=maps[mk]||(maps[mk]={mode:mode,map:map,played:0,wins:0});mp.played++;if(won)mp.wins++;
  var tk=type.toLowerCase(),tp=types[tk]||(types[tk]={name:type,played:0,wins:0});tp.played++;if(won)tp.wins++;
  var opponent=enemy[0]||{};
  var ownTeamTags=Array.from(ownTags).sort();
  var enemyTeamTags=Array.from(enemyTags).sort();
  var seriesKey=[privateOwner,teamId,String(type).toLowerCase(),ownTeamTags.join(','),enemyTeamTags.join(',')].join('::');
  games.push({
   id:id,won:won,mode:mode,map:map,type:type,date:date,ts:ts,
   enemyId:String(opponent.id_time||''),
   enemyName:String(opponent.nome_time||opponent.id_time||'Adversário'),
   ownPicks:ownPicks,enemyPicks:enemyPicks,
   ownPickPlayers:ownPickPlayers,enemyPickPlayers:enemyPickPlayers,
   ownPlayers:ownPlayers,ownTeamTags:ownTeamTags,enemyTeamTags:enemyTeamTags,seriesKey:seriesKey
  });
 });
 if(!games.length)return null;
 games.sort(function(a,b){return b.ts-a.ts;});

 // Agrupa sets consecutivos dos mesmos dois trios em uma única série.
 // Um intervalo acima de 35 minutos inicia outra partida.
 var chronological=games.slice().sort(function(a,b){return a.ts-b.ts;});
 var recentSeries=[];
 chronological.forEach(function(game){
  var previous=recentSeries.length?recentSeries[recentSeries.length-1]:null;
  var canJoin=previous&&game.ts&&previous.lastTs&&
   previous.seriesKey===game.seriesKey&&game.ts>=previous.lastTs&&
   game.ts-previous.lastTs<=35*60*1000;
  if(canJoin){
   previous.sets.push(game);
   previous.lastTs=game.ts;
   if(game.won)previous.teamSets++;else previous.enemySets++;
   previous.date=game.date;previous.ts=game.ts;
  }else{
   recentSeries.push({
    seriesKey:game.seriesKey,enemyId:game.enemyId,enemyName:game.enemyName,type:game.type,
    sets:[game],teamSets:game.won?1:0,enemySets:game.won?0:1,
    lastTs:game.ts,ts:game.ts,date:game.date
   });
  }
 });
 recentSeries.sort(function(a,b){return b.ts-a.ts;});
 var current=[];
 function addPlayer(p){
  if(!p)return;
  var tag=String(p.tag||'').trim(),key=tagKey(tag);
  if(!key||current.some(function(x){return tagKey(x.tag)===key;}))return;
  current.push({tag:tag,name:String(p.name||p.nome||tag||'Jogador não identificado')});
 }
 if(privateTeamId){
  // Player 1 é sempre a tag principal cadastrada.
  var mainTag=String(playerTag||'').trim();
  var mainKey=tagKey(mainTag);
  var mainStats=playerStats[mainKey]||{};
  addPlayer({tag:mainTag,name:mainStats.name||team.playerName||team.nick||mainTag});

  // PLAYER 2 e PLAYER 3 são os dois companheiros que mais atuaram
  // ao lado do jogador principal em scrims/torneios 3v3 armazenados.
  // playerStats só recebe jogadores do próprio lado em partidas já filtradas;
  // games contém IDs únicos, portanto cada partida conta uma única vez.
  var mostFrequentTeammates=Object.keys(coPlayStats).map(function(key){
   return coPlayStats[key];
  }).filter(function(player){
   return player.games && player.games.length>0;
  }).sort(function(a,b){
   return b.games.length-a.games.length ||
    (b.lastTs||0)-(a.lastTs||0) ||
    tagKey(a.tag).localeCompare(tagKey(b.tag));
  });
  mostFrequentTeammates.slice(0,2).forEach(addPlayer);
 }else{
  if(entry){
   addPlayer({tag:playerTag,name:entry.nome||entry.name});
   (Array.isArray(entry.jogadores)?entry.jogadores:[]).forEach(addPlayer);
  }
  if(games[0]&&Array.isArray(games[0].ownPlayers))games[0].ownPlayers.forEach(addPlayer);
  if(!current.some(function(p){return tagKey(p.tag)===wanted;}))
   addPlayer({tag:playerTag,name:anchors.values().next().value.player_name||playerTag});
 }
 current=current.slice(0,3).map(function(p){
  var key=tagKey(p.tag);
  var together=privateTeamId&&key!==wanted?coPlayStats[key]:null;
  var s=together||playerStats[key]||{games:[],wins:0,picks:0};
  return {
   tag:p.tag,name:p.name,matches:s.games.length,wins:s.wins,picks:s.picks,
   withMain:!!together
  };
 });
 return {
  games:games,recentSeries:recentSeries,wins:wins,losses:losses,picks:picks,latest:latest,players:current,
  brawlers:Object.keys(brawlers).map(function(k){return brawlers[k];}).sort(function(a,b){return b.picks-a.picks;}).slice(0,8),
  modes:Object.keys(modes).map(function(k){return modes[k];}).sort(function(a,b){return b.played-a.played;}),
  maps:Object.keys(maps).map(function(k){return maps[k];}).sort(function(a,b){return b.played-a.played;}).slice(0,6),
  types:Object.keys(types).map(function(k){return types[k];}).sort(function(a,b){return b.played-a.played;})
 };
}
function render(box,team,owner,rows,rosters){
 var active=String(typeof w.BSC_USER==='function'?(w.BSC_USER()||''):'').trim().toLowerCase();
 if(active!==owner&&active!=='admin'){empty(box,'Acesso restrito: somente o proprietário deste time ou o administrador pode visualizar seus dados.');return;}
 var st=collect(rows,team.playerTag,rosters,team,owner);
 if(!st){empty(box,'Este ID ainda não aparece no histórico publicado pelo gerador. O perfil será preenchido assim que o gerador registrar partidas para esse ID.');return;}
 var total=st.wins+st.losses,wr=total?(st.wins/total*100).toFixed(1):'0.0';
 var topMode=st.modes[0],topMap=st.maps[0];
 var playerHtml=st.players.map(function(p,i){
  return '<article class="custom-team-player"><span>PLAYER '+(i+1)+'</span><strong>'+esc(p.name)+'</strong><small>'+esc(p.tag)+' · '+p.matches.toLocaleString('pt-BR')+(p.withMain?' partidas com Player 1':' partidas')+' · '+p.picks.toLocaleString('pt-BR')+' picks</small><em>'+p.wins.toLocaleString('pt-BR')+(p.withMain?' vitórias com Player 1':' vitórias nas partidas vinculadas')+'</em></article>';
 }).join('');
 while(st.players.length<3){
  playerHtml+='<article class="custom-team-player custom-team-player-missing"><span>PLAYER '+(st.players.length+1)+'</span><strong>Não identificado no roster</strong><small>O gerador ainda não encontrou este integrante.</small></article>';
  st.players.push({});
 }
 var bhtml=st.brawlers.map(function(x){
  var wr=x.picks?((x.wins/x.picks)*100).toFixed(1):'0.0';
  return '<div class="custom-team-stat-line"><span class="custom-team-icon-label">'+brawlerImg(x.name,'custom-team-brawler-list-icon')+'<span>'+esc(x.name)+'</span></span><b>'+x.picks.toLocaleString('pt-BR')+' · '+wr+'% WR</b></div>';
 }).join('');
 var mhtml=st.modes.slice(0,6).map(function(x){
  return '<div class="custom-team-stat-line"><span class="custom-team-icon-label">'+modeImg(x.name)+'<span>'+esc(x.name)+'</span></span><b>'+x.played.toLocaleString('pt-BR')+' · '+(x.played?((x.wins/x.played)*100).toFixed(1):'0.0')+'% WR</b></div>';
 }).join('');
 var maphtml=st.maps.map(function(x){
  return '<div class="custom-team-stat-line custom-team-map-line"><span class="custom-team-icon-label">'+mapImg(x.map)+'<span>'+esc(x.map)+'<small>'+modeImg(x.mode)+esc(x.mode)+'</small></span></span><b>'+x.played.toLocaleString('pt-BR')+' · '+(x.played?((x.wins/x.played)*100).toFixed(1):'0.0')+'% WR</b></div>';
 }).join('');
 var typehtml=st.types.map(function(x){
  return '<article class="custom-team-type"><span>'+esc(x.name.toUpperCase())+'</span><strong>'+x.played.toLocaleString('pt-BR')+' partidas</strong><small>'+x.wins.toLocaleString('pt-BR')+' vitórias · '+(x.played?((x.wins/x.played)*100).toFixed(1):'0.0')+'% WR</small></article>';
 }).join('');
 function renderSetPlayers(players){
  return (players||[]).map(function(player){
   var star=!!player.starPlayer;
   return '<div class="custom-team-set-player'+(star?' is-star-player':'')+'">'+
    brawlerImg(player.brawler,'custom-team-set-brawler-icon')+
    '<span'+(star?' class="is-star-player-name"':'')+'>'+esc(player.playerName||player.playerTag||'Jogador')+'</span>'+
   '</div>';
  }).join('');
 }
 var recent=(st.recentSeries||[]).slice(0,10).map(function(series){
  var ownLogo=teamLogoMarkup(team.logo,team.name||'Seu time');
  var enemyLogo='<img class="custom-team-battle-logo" src="element/teams/'+esc(slug(series.enemyId))+'.png" alt="'+esc(series.enemyName)+'" onerror="this.onerror=null;this.src=\'element/teams/unknow.png\'">';
  var when=series.ts?new Date(series.ts).toLocaleString('pt-BR'):series.date||'Data não informada';
  var outcome=series.teamSets===series.enemySets?'EMPATE':(series.teamSets>series.enemySets?'VITÓRIA':'DERROTA');
  var outcomeClass=series.teamSets===series.enemySets?'':(series.teamSets>series.enemySets?'is-win':'is-loss');
  var setsHtml=series.sets.map(function(set,index){
   var setWhen=set.ts?new Date(set.ts).toLocaleString('pt-BR'):set.date||'Data não informada';
   return '<div class="custom-team-battle-set">'+
    '<div class="custom-team-battle-set-head"><strong>SET '+(index+1)+'</strong><span>'+modeImg(set.mode)+mapImg(set.map)+esc(set.mode)+' · '+esc(set.map)+' · '+esc(setWhen)+'</span></div>'+
    '<div class="custom-team-battle-set-sides"><div class="custom-team-set-side">'+renderSetPlayers(set.ownPickPlayers)+'</div><div class="custom-team-set-vs">VS</div><div class="custom-team-set-side">'+renderSetPlayers(set.enemyPickPlayers)+'</div></div>'+
   '</div>';
  }).join('');
  return '<article class="custom-team-battle">'+
   '<div class="custom-team-battle-head"><div>'+ownLogo+'<span>'+esc(team.name||'Seu time')+'</span></div>'+
   '<div class="custom-team-battle-result"><b class="'+outcomeClass+'">'+outcome+'</b><strong class="custom-team-series-score">'+series.teamSets+'–'+series.enemySets+'</strong><small>'+series.sets.length+' SET(S)</small></div>'+
   '<div>'+enemyLogo+'<span>'+esc(series.enemyName)+'</span></div></div>'+
   '<p class="custom-team-battle-meta"><span>'+esc(series.type)+' · última série em '+esc(when)+'</span></p>'+
   '<div class="custom-team-battle-sets">'+setsHtml+'</div>'+
  '</article>';
 }).join('');
 var adminNote=active==='admin'&&active!==owner?'<span class="custom-team-admin-view">VISUALIZAÇÃO ADMINISTRATIVA · PROPRIETÁRIO: '+esc(owner)+'</span>':'';
 box.innerHTML='<div class="custom-team-analytics-head"><div><h2>DADOS DO TIME</h2><p>Histórico automático do gerador · roster mais recente disponível</p></div><span>PLAYER '+esc(team.playerTag)+'</span></div>'+adminNote+
 '<section class="custom-team-roster"><h3>3 JOGADORES ATUAIS</h3><div class="custom-team-players">'+playerHtml+'</div></section>'+
 '<div class="custom-team-kpis"><article><small>PARTIDAS</small><b>'+total.toLocaleString('pt-BR')+'</b></article><article><small>VITÓRIAS</small><b class="is-win">'+st.wins.toLocaleString('pt-BR')+'</b></article><article><small>DERROTAS</small><b class="is-loss">'+st.losses.toLocaleString('pt-BR')+'</b></article><article><small>WIN RATE</small><b>'+wr+'%</b></article><article><small>PICKS</small><b>'+st.picks.toLocaleString('pt-BR')+'</b></article><article><small>MODO MAIS JOGADO</small><b class="custom-team-highlight custom-team-kpi-icon">'+(topMode?modeImg(topMode.name)+esc(topMode.name):'N/A')+'</b></article><article><small>MAPA MAIS JOGADO</small><b class="custom-team-highlight custom-team-kpi-icon">'+(topMap?mapImg(topMap.map)+esc(topMap.map):'N/A')+'</b></article><article><small>ÚLTIMA PARTIDA</small><b class="custom-team-date">'+esc(st.latest?new Date(st.latest).toLocaleString('pt-BR'):'N/A')+'</b></article></div>'+
 '<section class="custom-team-types"><h3>PARTIDAS POR TIPO</h3><div class="custom-team-type-grid">'+(typehtml||'<p>Sem dados por tipo.</p>')+'</div></section>'+
 '<div class="custom-team-analytics-grid"><section><h3>BRAWLERS MAIS UTILIZADOS</h3><div class="custom-team-brawlers">'+(bhtml||'<p>Sem picks.</p>')+'</div></section><section><h3>MODOS MAIS JOGADOS</h3>'+(mhtml||'<p>Sem dados.</p>')+'</section><section><h3>MAPAS MAIS JOGADOS</h3>'+(maphtml||'<p>Sem dados.</p>')+'</section></div>'+
 '<section class="custom-team-recent"><h3>10 PARTIDAS MAIS RECENTES</h3>'+(recent||'<p>Sem partidas registradas.</p>')+'</section>';
 bindTeamLogoFallbacks(box);
}
function loadHistory(){
 return new Promise(function(resolve,reject){
  w.BSC_DADOS.papaHistorico({header:true,skipEmptyLines:true,complete:function(r){resolve(r&&Array.isArray(r.data)?r.data:[]);},error:function(e){reject(e||new Error('Falha ao ler o histórico público'));}});
 });
}
function loadPrivateHistory(){
 return new Promise(function(resolve,reject){
  if(!w.BSC_DADOS||typeof w.BSC_DADOS.papaHistoricoPrivado!=='function'){resolve([]);return;}
  w.BSC_DADOS.papaHistoricoPrivado({header:true,skipEmptyLines:true,complete:function(r){resolve(r&&Array.isArray(r.data)?r.data:[]);},error:function(e){reject(e||new Error('Falha ao ler o histórico privado'));}});
 });
}
function loadRosters(){
 return fetch('data/rosters.json?bsc_custom_team='+Date.now(),{cache:'no-store'}).then(function(r){if(!r.ok)throw new Error('rosters indisponível');return r.json();}).catch(function(){return {};});
}
function start(){
 var c=w.BSC_CUSTOM_TEAM_CONTEXT;if(!c||!c.container)return;
 var box=c.container.querySelector('#customTeamAnalytics');if(!box)return;
 var owner=String(c.owner||'').trim().toLowerCase(),user=String(typeof w.BSC_USER==='function'?(w.BSC_USER()||''):'').trim().toLowerCase();
 if(!owner||(owner!==user&&user!=='admin')){empty(box,'Acesso restrito: somente o login proprietário deste time ou o administrador pode visualizar seus dados.');return;}
 var team=c.team||[],stored=[];
 try{stored=JSON.parse(localStorage.getItem(TEAM_PREFIX+owner)||'[]');}catch(e){stored=[];}
 if(!Array.isArray(stored)||!stored.some(function(x){return x&&x.createdAt===team.createdAt&&x.playerTag===team.playerTag;})){empty(box,'O cadastro deste time não foi localizado na conta proprietária.');return;}
 if(!w.BSC_DADOS||typeof w.BSC_DADOS.papaHistorico!=='function'){empty(box,'O leitor do histórico protegido não foi carregado.');return;}
 box.innerHTML='<div class="custom-team-loading">Lendo o histórico do gerador e o roster atualizado…</div>';
 Promise.all([loadHistory(),loadPrivateHistory(),loadRosters()]).then(function(result){
  var rows=(result[0]||[]).concat(result[1]||[]);
  render(box,team,owner,rows,result[2]);
 }).catch(function(error){
  empty(box,'Não foi possível ler os históricos público e privado. Confira sua sessão e tente novamente.'+(error&&error.message?' ('+error.message+')':''));
 });
}
w.BSC_REFRESH_CUSTOM_TEAM=start;
 if(d.readyState==='loading')d.addEventListener('DOMContentLoaded',start,{once:true});else start();
})(window,document);
