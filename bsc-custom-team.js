/* Estatísticas privadas dos times personalizados usando o histórico protegido do gerador. */
(function(w,d){
'use strict';
function esc(v){return String(v==null?'':v).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});}
function tagKey(v){return String(v||'').toUpperCase().replace(/[^A-Z0-9]/g,'');}
function assetKey(v){return String(v||'').toLowerCase().replace(/[^a-z0-9]/g,'');}
function isWin(v){return Number(v)===1||String(v).toLowerCase()==='true';}
function timestamp(v){
 var s=String(v||'').trim(),m=s.match(/^(\d{2})\/(\d{2})\/(\d{4})(?:\s+(\d{2}):(\d{2})(?::(\d{2}))?)?$/);
 if(m)return new Date(+m[3],+m[2]-1,+m[1],+(m[4]||0),+(m[5]||0),+(m[6]||0)).getTime();
 var n=Date.parse(s);return Number.isFinite(n)?n:0;
}
function empty(box,msg){box.innerHTML='<div class="custom-team-empty">'+esc(msg)+'</div>';}
function brawlerImg(name){return '<img src="brawlers/'+esc(assetKey(name))+'.png" alt="'+esc(name)+'" title="'+esc(name)+'" loading="lazy" onerror="this.onerror=null;this.src=\\'brawlers/default.png\\'">';}
function collect(rows,playerTag){
 var wanted=tagKey(playerTag),players=new Map();
 (rows||[]).forEach(function(r){if(!r||tagKey(r.player_tag)!==wanted)return;var id=String(r.id_partida||'').trim();if(id&&!players.has(id))players.set(id,r);});
 if(!players.size)return null;
 var grouped=new Map();
 (rows||[]).forEach(function(r){var id=String(r&&r.id_partida||'').trim();if(!id||!players.has(id))return;if(!grouped.has(id))grouped.set(id,[]);grouped.get(id).push(r);});
 var games=[],brawlers=Object.create(null),modes=Object.create(null),maps=Object.create(null),wins=0,losses=0,picks=0,latest=0;
 grouped.forEach(function(group,id){
  var player=players.get(id),teamId=String(player.id_time||'').trim();if(!teamId)return;
  var own=group.filter(function(r){return String(r.id_time||'').trim()===teamId;});
  if(!own.length)return;
  var enemy=group.filter(function(r){return String(r.id_time||'').trim()!==teamId;}),won=isWin(player.win);
  if(won)wins++;else losses++;
  var mode=String(player.modo||'Modo não informado'),map=String(player.mapa||'Mapa não informado'),date=String(player.data_adicao||''),ts=timestamp(date);
  if(ts>latest)latest=ts;
  var ownPicks=[],enemyPicks=[];
  own.forEach(function(r){var p=String(r.pick||'').trim();if(!p)return;picks++;brawlers[p]=(brawlers[p]||0)+1;if(ownPicks.indexOf(p)<0)ownPicks.push(p);});
  enemy.forEach(function(r){var p=String(r.pick||'').trim();if(p&&enemyPicks.indexOf(p)<0)enemyPicks.push(p);});
  var ms=modes[mode]||(modes[mode]={played:0,wins:0});ms.played++;if(won)ms.wins++;
  var mk=mode+'|'+map,mp=maps[mk]||(maps[mk]={mode:mode,map:map,played:0,wins:0});mp.played++;if(won)mp.wins++;
  var opponent=enemy[0]||{};
  games.push({id:id,won:won,mode:mode,map:map,date:date,ts:ts,enemyId:String(opponent.id_time||''),enemyName:String(opponent.nome_time||opponent.id_time||'Adversário'),ownPicks:ownPicks,enemyPicks:enemyPicks});
 });
 if(!games.length)return null;
 games.sort(function(a,b){return b.ts-a.ts;});
 return {
  games:games,wins:wins,losses:losses,picks:picks,latest:latest,
  brawlers:Object.keys(brawlers).map(function(n){return {name:n,n:brawlers[n]};}).sort(function(a,b){return b.n-a.n;}).slice(0,8),
  modes:Object.keys(modes).map(function(n){return {name:n,n:modes[n].played,w:modes[n].wins};}).sort(function(a,b){return b.n-a.n;}),
  maps:Object.keys(maps).map(function(k){return maps[k];}).sort(function(a,b){return b.played-a.played;}).slice(0,5)
 };
}
function render(box,team,owner,rows){
 var active=String(typeof w.BSC_USER==='function'?(w.BSC_USER()||''):'').trim().toLowerCase();
 if(active!==owner){empty(box,'Acesso restrito: entre com o login proprietário deste time.');return;}
 var st=collect(rows,team.playerTag);
 if(!st){empty(box,'Este ID ainda não aparece no histórico publicado pelo gerador. A página já está vinculada ao seu login e exibirá partidas assim que esse ID estiver presente no histórico automático.');return;}
 var total=st.wins+st.losses,wr=total?(st.wins/total*100).toFixed(1):'0.0';
 var bhtml=st.brawlers.map(function(x){return '<div class="custom-team-brawler">'+brawlerImg(x.name)+'<span>'+x.n+' picks</span></div>';}).join('');
 var mhtml=st.modes.slice(0,5).map(function(x){return '<div class="custom-team-stat-line"><span>'+esc(x.name)+'</span><b>'+x.n+' · '+(x.n?((x.w/x.n)*100).toFixed(1):'0.0')+'% WR</b></div>';}).join('');
 var maphtml=st.maps.map(function(x){return '<div class="custom-team-stat-line"><span>'+esc(x.map)+'<small>'+esc(x.mode)+'</small></span><b>'+x.played+' · '+(x.played?((x.wins/x.played)*100).toFixed(1):'0.0')+'% WR</b></div>';}).join('');
 var recent=st.games.slice(0,10).map(function(g){
  var ownLogo=team.logo?'<img class="custom-team-battle-logo" src="'+esc(team.logo)+'" alt="'+esc(team.name||'Seu time')+'">':'<img class="custom-team-battle-logo" src="element/teams/unknow.png" alt="Seu time">';
  var enemyLogo='<img class="custom-team-battle-logo" src="element/teams/'+esc(assetKey(g.enemyId))+'.png" alt="'+esc(g.enemyName)+'" onerror="this.onerror=null;this.src=\\'element/teams/unknow.png\\'">';
  var when=g.ts?new Date(g.ts).toLocaleString('pt-BR'):g.date||'Data não informada';
  return '<article class="custom-team-battle"><div class="custom-team-battle-head"><div>'+ownLogo+'<span>'+esc(team.name||'Seu time')+'</span></div><b class="'+(g.won?'is-win':'is-loss')+'">'+(g.won?'VITÓRIA':'DERROTA')+'</b><div>'+enemyLogo+'<span>'+esc(g.enemyName)+'</span></div></div><p>'+esc(g.mode)+' · '+esc(g.map)+' · '+esc(when)+'</p><div class="custom-team-battle-picks"><div>'+g.ownPicks.map(brawlerImg).join('')+'</div><div>'+g.enemyPicks.map(brawlerImg).join('')+'</div></div></article>';
 }).join('');
 box.innerHTML='<div class="custom-team-analytics-head"><div><h2>DADOS DO ID</h2><p>Histórico automático do gerador · acesso exclusivo deste login</p></div><span>PLAYER '+esc(team.playerTag)+'</span></div>'+
 '<div class="custom-team-kpis"><article><small>PARTIDAS</small><b>'+total.toLocaleString('pt-BR')+'</b></article><article><small>VITÓRIAS</small><b class="is-win">'+st.wins.toLocaleString('pt-BR')+'</b></article><article><small>DERROTAS</small><b class="is-loss">'+st.losses.toLocaleString('pt-BR')+'</b></article><article><small>WIN RATE</small><b>'+wr+'%</b></article><article><small>PICKS</small><b>'+st.picks.toLocaleString('pt-BR')+'</b></article><article><small>ÚLTIMA LEITURA</small><b class="custom-team-date">'+esc(st.latest?new Date(st.latest).toLocaleString('pt-BR'):'N/A')+'</b></article></div>'+
 '<div class="custom-team-analytics-grid"><section><h3>BRAWLERS MAIS UTILIZADOS</h3><div class="custom-team-brawlers">'+(bhtml||'<p>Sem picks.</p>')+'</div></section><section><h3>MODOS MAIS JOGADOS</h3>'+(mhtml||'<p>Sem dados.</p>')+'</section><section><h3>MAPAS MAIS JOGADOS</h3>'+(maphtml||'<p>Sem dados.</p>')+'</section></div>'+
 '<section class="custom-team-recent"><h3>PARTIDAS RECENTES DO ID</h3>'+(recent||'<p>Sem partidas registradas.</p>')+'</section>';
}
function start(){
 var c=w.BSC_CUSTOM_TEAM_CONTEXT;if(!c||!c.container)return;
 var box=c.container.querySelector('#customTeamAnalytics');if(!box)return;
 var owner=String(c.owner||'').trim().toLowerCase(),user=String(typeof w.BSC_USER==='function'?(w.BSC_USER()||''):'').trim().toLowerCase();
 if(!owner||owner!==user){empty(box,'Acesso restrito: somente o login que criou este time pode visualizar seus dados.');return;}
 var team=c.team||[],stored=[];
 try{stored=JSON.parse(localStorage.getItem('bscinfos_custom_teams_'+owner)||'[]');}catch(e){stored=[];}
 if(!Array.isArray(stored)||!stored.some(function(x){return x&&x.createdAt===team.createdAt&&x.playerTag===team.playerTag;})){empty(box,'O cadastro deste time não foi localizado na conta proprietária.');return;}
 if(!w.BSC_DADOS||typeof w.BSC_DADOS.papaHistorico!=='function'){empty(box,'O leitor do histórico protegido não foi carregado.');return;}
 box.innerHTML='<div class="custom-team-loading">Lendo as partidas do ID no histórico automático do gerador…</div>';
 w.BSC_DADOS.papaHistorico({header:true,skipEmptyLines:true,complete:function(r){render(box,team,owner,r&&Array.isArray(r.data)?r.data:[]);},error:function(){empty(box,'Não foi possível ler o histórico automático. Confira sua sessão e tente novamente.');}});
}
if(d.readyState==='loading')d.addEventListener('DOMContentLoaded',start,{once:true});else start();
})(window,document);
