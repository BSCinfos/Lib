/* BSCinfos page tools: favorites, period META and Battlelog calendar. No floating HUB. */
(function(w,d){
'use strict';
var $=function(s,r){return (r||d).querySelector(s)}, esc=function(v){return String(v==null?'':v).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})};
var fmt=function(v){var n=Number(v);return Number.isFinite(n)?n.toLocaleString('pt-BR'):String(v==null?'0':v)};
var KEY='bsc_page_favorites_v2',EVENTS='data/api/championships.json',period=7,events=[];
function favs(){try{return JSON.parse(localStorage.getItem(KEY)||'[]')}catch(e){return []}}
function saveFavs(v){try{localStorage.setItem(KEY,JSON.stringify(v))}catch(e){}}
function isFav(type,id){return favs().some(function(x){return x.type===type&&String(x.id)===String(id)})}
function toggleFav(type,id,name){var a=favs(),i=a.findIndex(function(x){return x.type===type&&String(x.id)===String(id)});if(i>=0)a.splice(i,1);else a.push({type:type,id:id,name:name||id});saveFavs(a);renderFavs()}
function teamLogo(id){var key=String(id||'').toLowerCase().replace(/[^a-z0-9_-]/g,'');return 'element/teams/'+key+'.png'}
function playerPhoto(p){var x=null;try{x=w.BSC_PLAYER_PHOTO_FOR&&w.BSC_PLAYER_PHOTO_FOR(p.tag,p.name)}catch(e){}return x&&x.image?x.image:''}
function brawlerIcon(name){
 var src='',key=String(name||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]/g,'');
 try{if(w.BSC_ASSETS&&typeof w.BSC_ASSETS.pin==='function')src=w.BSC_ASSETS.pin(name)||''}catch(e){}
 try{if(!src&&w.BSC_BRAWLER_CLASS&&typeof w.BSC_BRAWLER_CLASS.pin==='function')src=w.BSC_BRAWLER_CLASS.pin(name)||''}catch(e){}
 return src||('brawlers/'+(key||'default')+'.png');
}
function api(){return w.BSC_ANALYSIS_API}
function ensureFavorites(){
 if($('#bsc-favorites-trigger'))return;
 var filter=$('.bsc-filtros-btn')||$('#bsc-filter-toggle');
 if(!filter)return;
 var btn=d.createElement('button');btn.id='bsc-favorites-trigger';btn.type='button';btn.title='Favoritos';btn.setAttribute('aria-label','Abrir favoritos');btn.innerHTML='★';
 filter.parentNode.insertBefore(btn,filter.nextSibling);
 function position(){var r=filter.getBoundingClientRect();if(!r.width)return;btn.style.left=Math.max(6,r.left-44)+'px';btn.style.top=(r.top+(r.height-38)/2)+'px'}
 position();w.addEventListener('resize',position);
 var modal=d.createElement('div');modal.id='bsc-favorites-modal';modal.hidden=true;modal.innerHTML='<div class="bsc-page-backdrop" data-fav-close></div><section class="bsc-page-dialog"><header><b>FAVORITOS</b><button type="button" data-fav-close>×</button></header><nav><button data-fav-tab="team" class="active">TIMES</button><button data-fav-tab="player">PLAYERS</button><button data-fav-tab="brawler">BRAWLERS</button></nav><div id="bsc-favorites-list"></div></section>';d.body.appendChild(modal);
 btn.addEventListener('click',function(){modal.hidden=false;renderFavs()});
 modal.addEventListener('click',function(e){if(e.target.hasAttribute('data-fav-close'))modal.hidden=true;var tab=e.target.closest('[data-fav-tab]');if(tab){modal.querySelectorAll('[data-fav-tab]').forEach(function(x){x.classList.toggle('active',x===tab)});renderFavs()}});
 modal.addEventListener('click',function(e){var del=e.target.closest('[data-remove-fav]');if(del)toggleFav(del.dataset.type,del.dataset.id,del.dataset.name)});
}
function renderFavs(){
 var box=$('#bsc-favorites-list');if(!box)return;
 var tab=$('#bsc-favorites-modal [data-fav-tab].active');var type=tab?tab.dataset.favTab:'team';
 var items=favs().filter(function(x){return x.type===type});
 if(!items.length){box.innerHTML='<p class="bsc-page-empty">Nenhum favorito salvo nesta categoria.</p>';return}
 box.innerHTML=items.map(function(x){
  var img=type==='team'?'<img src="'+esc(teamLogo(x.id))+'" alt="" loading="lazy" onerror="this.onerror=null;this.src=\'element/teams/unknow.png\'">':type==='player'?(w.BSC_PLAYER_AVATAR?w.BSC_PLAYER_AVATAR(x.id,x.name):'<span class="bsc-favorite-initial">'+esc(String(x.name||x.id).charAt(0).toUpperCase())+'</span>'):'<img src="'+esc(brawlerIcon(x.id))+'" alt="" loading="lazy" onerror="this.onerror=null;this.src=\'brawlers/default.png\'">';
  return '<article class="bsc-favorite-row">'+img+'<b>'+esc(x.name||x.id)+'</b><button data-remove-fav data-type="'+esc(type)+'" data-id="'+esc(x.id)+'" data-name="'+esc(x.name)+'" title="Remover">★</button></article>'
 }).join('');
}
function addFavoriteControls(){
 function bindList(selector,type){
  var root=$(selector);if(!root||root.dataset.favBound)return;root.dataset.favBound='1';
  var obs=new MutationObserver(function(){root.querySelectorAll('.sidebar-item,.bsc-player-card').forEach(function(el){
   if(el.querySelector('[data-inline-fav]'))return;
   var isPlayer=type==='player',id=isPlayer?el.getAttribute('data-player-tag'):null;
   var name=isPlayer?(el.querySelector('strong')&&el.querySelector('strong').textContent||id):(el.querySelector('span')&&el.querySelector('span').textContent||el.textContent||'').trim().replace(/[☆★]/g,'');
   if(!id&&type==='team'){var match=(teamList()||[]).find(function(t){return String(t.name).trim()===String(name).trim()});id=match?match.id:String(name).toUpperCase()}if(!id)id=type==='player'?String(name):String(name).toUpperCase();
   if(!id||!name)return;
   var btn=d.createElement(isPlayer?'span':'button');if(!isPlayer)btn.type='button';else{btn.setAttribute('role','button');btn.setAttribute('tabindex','0')}btn.dataset.inlineFav='1';btn.className='bsc-inline-fav';btn.textContent=isFav(type,id)?'★':'☆';btn.title='Favoritar';
   btn.onclick=function(e){e.stopPropagation();e.preventDefault();toggleFav(type,id,name);btn.textContent=isFav(type,id)?'★':'☆'};
   el.appendChild(btn);
  })});
  obs.observe(root,{childList:true,subtree:true});
  obs.takeRecords();root.querySelectorAll('.sidebar-item,.bsc-player-card').forEach(function(el){if(el.querySelector('[data-inline-fav]'))return;var name=(el.querySelector('strong,span')||el).textContent.trim().replace(/[☆★]/g,'');var id=type==='player'?el.getAttribute('data-player-tag'):name.toUpperCase();if(!id||!name)return;var btn=d.createElement(type==='player'?'span':'button');if(type!=='player')btn.type='button';else{btn.setAttribute('role','button');btn.setAttribute('tabindex','0')}btn.dataset.inlineFav='1';btn.className='bsc-inline-fav';btn.textContent=isFav(type,id)?'★':'☆';btn.onclick=function(e){e.stopPropagation();e.preventDefault();toggleFav(type,id,name);btn.textContent=isFav(type,id)?'★':'☆'};el.appendChild(btn)});
 }
 bindList('#lista-brawlers-sidebar','brawler');
 bindList('#lista-times-sidebar','team');
 bindList('.bsc-player-card-list','player');
}
function metaRows(){
 var a=api();if(!a)return [];
 var cut=new Date(Date.now()-period*86400000).toISOString().slice(0,10);
 return a.rows({from:cut});
}
function iconBrawler(name){var src=brawlerIcon(name);return '<img class="bsc-meta-icon bsc-meta-brawler" src="'+esc(src)+'" alt="" loading="lazy">'}
function teamIcon(id){var safe=String(id||'').toLowerCase().replace(/[^a-z0-9_-]/g,'')||'unknow';return '<img class="bsc-meta-icon bsc-meta-team" src="element/teams/'+esc(safe)+'.png" alt="" loading="lazy" onerror="this.onerror=null;this.src=\'element/teams/unknow.png\'">'}
function modeIcon(name){var src='';try{if(w.BSC_ASSETS&&typeof w.BSC_ASSETS.modoUrl==='function')src=w.BSC_ASSETS.modoUrl(name)}catch(e){}if(!src)src='element/modes/'+String(name||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'')+'.png';return '<img class="bsc-meta-icon bsc-meta-mode" src="'+esc(src)+'" title="'+esc(name)+'" alt="" loading="lazy" onerror="this.style.visibility=\'hidden\'">'}
function playerIcon(tag,name){return w.BSC_PLAYER_AVATAR?w.BSC_PLAYER_AVATAR(tag,name):'<span class="bsc-meta-player-fallback">'+esc(String(name||tag||'?').charAt(0).toUpperCase())+'</span>'}
function buildMeta(matcherinoData){
 var host=$('#conteudo-meta');if(!host)return;
 var old=$('#bsc-meta-period-panel');if(old)old.remove();
 var oldBottom=$('.bsc-meta-bottom-grid');if(oldBottom)oldBottom.remove();
 var a=api();if(!a||typeof a.sets!=='function')return;
 var cut=new Date(Date.now()-period*86400000).toISOString().slice(0,10),today=new Date().toISOString().slice(0,10);
 var filters=w.FILTROS_AVANCADOS||{},pageRegion=String(w.REGIAO_ATUAL||'ALL').toUpperCase();
 var selectedRegion=pageRegion==='ALL'?String(filters.regiao||'ALL').toUpperCase():pageRegion;
 var selectedType=String(filters.tipo||(d.getElementById('select-tipo')||{}).value||'todos').toLowerCase();
 var from=filters.data||cut,to=filters.data||today;
 if(!filters.data&&filters.inicio&&filters.inicio>from)from=filters.inicio;
 if(!filters.data&&filters.fim&&filters.fim<to)to=filters.fim;
 var opts={from:from,to:to,region:selectedRegion};
 if(selectedType!=='todos')opts.type=selectedType;
 if(filters.modo)opts.mode=filters.modo;
 if(filters.mapa)opts.map=filters.mapa;
 if(!matcherinoData&&typeof a.getMatcherinoBans==='function'&&typeof a.getMatcherinoBrawlerLoadouts==='function'){
  var cacheKey=[period,selectedRegion,from,to,selectedType,filters.modo||'',filters.mapa||''].join('|'),cache=w.__BSC_META_MATCHERINO_CACHE||{key:'',data:null,pendingKey:''};
  w.__BSC_META_MATCHERINO_CACHE=cache;
  if(cache.key===cacheKey&&cache.data)matcherinoData=cache.data;
  else if(cache.pendingKey!==cacheKey){
   cache.pendingKey=cacheKey;
   Promise.all([
    a.getMatcherinoBans({region:selectedRegion,from:from,to:to,type:selectedType,mode:filters.modo,map:filters.mapa}),
    a.getMatcherinoBrawlerLoadouts({region:selectedRegion,from:from,to:to,type:selectedType,mode:filters.modo,map:filters.mapa})
   ]).then(function(values){
    if(cache.pendingKey!==cacheKey)return;
    cache.key=cacheKey;cache.pendingKey='';cache.data={bans:values[0]||[],loadouts:values[1]||[]};
    if(host.isConnected)buildMeta(cache.data);
   }).catch(function(error){
    cache.pendingKey='';
    if(w.console&&console.warn)console.warn('[META] Índices Matcherino indisponíveis:',error);
   });
  }
 }
 var sets=a.sets(opts)||[],order=typeof a.getPickOrderAnalysis==='function'?a.getPickOrderAnalysis(opts):{brawlers:[]};
 var teams={},maps={},players={},freq={},brawlerModes={};
 sets.forEach(function(set){
  var map=maps[set.map]||(maps[set.map]={name:set.map,g:0,modes:{}});map.g++;if(set.mode)map.modes[set.mode]=(map.modes[set.mode]||0)+1;
  [set.teamA,set.teamB].forEach(function(side){
   if(!side)return;
   var t=teams[side.id]||(teams[side.id]={id:side.id,name:side.name,g:0,w:0});t.g++;if(set.winner===side.id)t.w++;
   var seen={};
   (side.rows||[]).forEach(function(r){
    var tag=String(r.player_tag||r.tag||'').toUpperCase();if(!tag||seen[tag])return;seen[tag]=1;
    var p=players[tag]||(players[tag]={tag:tag,name:r.player_name||tag,g:0,w:0,p:0});p.g++;if(set.winner===side.id)p.w++;if(r.pick&&String(r.pick).toLowerCase()!=='buzzlightyear')p.p++;
   });
  });
  [set.teamA,set.teamB].forEach(function(side){
   var seenBrawlerInTeamGame=new Set();
   (side&&side.rows||[]).forEach(function(r){
    var n=String(r.pick||'').trim();if(!n||n.toLowerCase()==='buzzlightyear')return;
    var k=n.toLowerCase();if(seenBrawlerInTeamGame.has(k))return;seenBrawlerInTeamGame.add(k);
    var x=freq[k]||(freq[k]={name:n,p:0,w:0});x.p++;if(Number(r.win)===1)x.w++;
    if(set.mode){var modes=brawlerModes[k]||(brawlerModes[k]={});modes[set.mode]=(modes[set.mode]||0)+1;}
   });
  });
 });
 function rank(list,metric,min){return (list||[]).filter(function(x){return Number(x[metric]||0)>=min}).slice().sort(function(a,b){return b.winRate-a.winRate||b.picks-a.picks}).slice(0,5)}
 var first=rank(order.brawlers.filter(function(x){return x.firstPicks>0}).map(function(x){return {name:x.brawler,winRate:Number(x.firstWinRate),picks:x.firstPicks}}),'picks',2);
 var last=rank(order.brawlers.filter(function(x){return x.lastPicks>0}).map(function(x){return {name:x.brawler,winRate:Number(x.lastWinRate),picks:x.lastPicks}}),'picks',2);
 var best=Object.keys(freq).map(function(k){var x=freq[k];return {name:x.name,picks:x.p,winRate:x.p?100*x.w/x.p:0}}).filter(function(x){return x.picks>=3}).sort(function(x,y){return y.winRate-x.winRate||y.picks-x.picks}).slice(0,5);
 var frequent=Object.keys(freq).map(function(k){var x=freq[k];return {name:x.name,picks:x.p,winRate:x.p?100*x.w/x.p:0}}).sort(function(x,y){return y.picks-x.picks}).slice(0,5);
 var bestTeams=Object.keys(teams).map(function(k){var x=teams[k];return {id:x.id,name:x.name,g:x.g,wr:x.g?100*x.w/x.g:0}}).filter(function(x){return x.g>=3}).sort(function(x,y){return y.wr-x.wr||y.g-x.g}).slice(0,5);
 function bestMode(name){var bag=brawlerModes[String(name||'').toLowerCase()]||{};return Object.keys(bag).sort(function(a,b){return bag[b]-bag[a]||a.localeCompare(b);})[0]||'';}
 var topMaps=Object.keys(maps).map(function(k){return maps[k]}).sort(function(x,y){return y.g-x.g}).slice(0,5);
 var topPlayers=Object.keys(players).map(function(k){var x=players[k];return {tag:x.tag,name:x.name,g:x.g,wr:x.g?100*x.w/x.g:0}}).filter(function(x){return x.g>=3}).sort(function(x,y){return y.wr-x.wr||y.g-x.g}).slice(0,5);
 var kitIndex=Object.create(null);
 (matcherinoData&&matcherinoData.loadouts||[]).forEach(function(item){kitIndex[String(item.brawler||'').toLowerCase()]=item;});
 function table(title,arr,kind,metric,extra){
  var brawlerTable=kind==='brawler',extraLabel=extra==='Amostra'?'Picks':extra;
  return '<section class="bsc-meta-mini"><h4>'+title+'</h4><table><thead><tr><th>Nome</th><th>'+metric+'</th><th>'+extraLabel+'</th>'+(brawlerTable?'<th>BEST MODE</th><th>GADGET / STAR POWER</th>':'')+'</tr></thead><tbody>'+(arr.length?arr.map(function(x){
   var icon=kind==='brawler'?iconBrawler(x.name):kind==='team'?teamIcon(x.id):kind==='player'?playerIcon(x.tag,x.name):kind==='map'?'<span class="bsc-meta-map-icons"><img class="bsc-meta-icon bsc-meta-map" src="element/maps/'+esc(String(x.name||'').normalize('NFD').replace(/[\\u0300-\\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,''))+'.png" alt="" loading="lazy" onerror="this.style.visibility=\'hidden\'">'+(x.mode?modeIcon(x.mode):'')+'</span>':'';
   var value=metric==='WR'?Number(x.wr||x.winRate||0).toFixed(1)+'%':metric==='Picks'?x.picks+' picks':x.g+' games';
   var detail=extra==='Amostra'||extra==='Picks'?x.picks+' picks':extra==='WR'?Number(x.wr||x.winRate||0).toFixed(1)+'%':extra==='Games'?x.g+' games':'';
   var mode=bestMode(x.name),kit=kitIndex[String(x.name||'').toLowerCase()]||{},gadget=(kit.gadgets||[])[0],star=(kit.starPowers||[])[0];
   var abilityIcon=function(choice,kind){
    try{
     var classApi=w.BSC_BRAWLER_CLASS;
     return choice&&classApi&&typeof classApi.abilityIconMarkup==='function'
      ?classApi.abilityIconMarkup(x.name,choice.name,kind,'bsc-meta-kit-icon'):'';
    }catch(e){return '';}
   };
   var kitHtml='<span class="bsc-meta-kit-icons" title="Gadget e Star Power">'+abilityIcon(gadget,'gadget')+abilityIcon(star,'starPower')+'</span>';
   return '<tr><td><span class="bsc-meta-name">'+icon+'<span>'+esc(x.name)+'</span></span></td><td>'+esc(value)+'</td><td>'+esc(detail)+'</td>'+(brawlerTable?'<td><span class="bsc-meta-best-mode">'+(mode?modeIcon(mode)+esc(mode):'—')+'</span></td><td>'+kitHtml+'</td>':'')+'</tr>';
  }).join(''):'<tr><td colspan="'+(brawlerTable?5:3)+'">Sem dados suficientes neste período</td></tr>')+'</tbody></table></section>';
 }
 function bansTable(){
  var bans=(matcherinoData&&matcherinoData.bans||[]).slice().sort(function(a,b){return Number(b.bans||0)-Number(a.bans||0);}).slice(0,8);
  return '<section class="bsc-meta-mini"><h4>BANS MAIS UTILIZADOS · MATCHERINO</h4><table><thead><tr><th>Brawler</th><th>Bans</th><th>Ban Rate</th><th>Games</th><th>Mapas</th></tr></thead><tbody>'+
   (bans.length?bans.map(function(item){
    return '<tr><td><span class="bsc-meta-name">'+iconBrawler(item.brawler)+'<span>'+esc(item.brawler)+'</span></span></td><td>'+Number(item.bans||0)+'</td><td>'+Number(item.banRate||0).toFixed(1)+'%</td><td>'+Number(item.games||0)+'</td><td>'+Object.keys(item.maps||{}).length+'</td></tr>';
   }).join(''):'<tr><td colspan="5">Sem bans Matcherino neste período e região.</td></tr>')+'</tbody></table></section>';
 }
 var wrap=d.createElement('section');wrap.id='bsc-meta-period-panel';
 wrap.innerHTML='<header><div><small>DESEMPENHO RECENTE</small><h3>META · ÚLTIMOS '+period+' DIAS</h3><p>'+sets.length+' partidas válidas no período</p></div><div class="bsc-meta-period-buttons"><button data-days="7">7 dias</button><button data-days="15">15 dias</button><button data-days="30">30 dias</button></div></header><div class="bsc-meta-period-grid">'+
 table('Melhores First Pick',first,'brawler','WR','Amostra')+
 table('Melhores Last Pick',last,'brawler','WR','Amostra')+
 table('Melhores picks',best,'brawler','WR','Amostra')+
 table('Picks frequentes',frequent,'brawler','Picks','WR')+bansTable()+'</div>';
 var bottom=d.createElement('section');bottom.className='bsc-meta-bottom-grid';
 bottom.innerHTML=table('5 melhores times',bestTeams,'team','WR','Games')+
 table('5 mapas mais jogados',topMaps.map(function(x){var mode=Object.keys(x.modes||{}).sort(function(a,b){return x.modes[b]-x.modes[a]||a.localeCompare(b);})[0]||'';return {name:x.name,g:x.g,mode:mode}}),'map','Games','')+
 table('5 melhores players',topPlayers,'player','WR','Games');
 // O bloco fica imediatamente abaixo da tabela ALL MODES/ALL MAPS (GERAL).
 var allMaps=$('#modo-content-allmaps',host);
 if(allMaps&&allMaps.parentNode){allMaps.insertAdjacentElement('afterend',wrap);wrap.insertAdjacentElement('afterend',bottom);}
 else{host.appendChild(wrap);host.appendChild(bottom);}
 wrap.querySelectorAll('[data-days]').forEach(function(btn){btn.classList.toggle('active',Number(btn.dataset.days)===period);btn.onclick=function(){period=Number(btn.dataset.days);buildMeta()}});
}
function loadEvents(){return fetch(EVENTS+'?v=20261207',{cache:'no-store'}).then(function(r){return r.json()}).then(function(j){events=Array.isArray(j.events)?j.events:[];return events}).catch(function(){events=[];return events})}
function teamList(){var a=api();return a&&a.getTeams?a.getTeams({}):[]}
function addCalendarButton(){
 var list=$('#scrims-lista');if(!list||$('#bsc-calendar-add'))return;
 var bar=d.createElement('div');bar.id='bsc-battlelog-tools';bar.innerHTML='<button id="bsc-calendar-add" type="button">CRIAR</button><button id="bsc-calendar-view" type="button">VER EVENTOS</button>';
 list.parentNode.insertBefore(bar,list);
 $('#bsc-calendar-add').onclick=function(){openCalendarEditor()};
 $('#bsc-calendar-view').onclick=function(){openCalendarView()};
}
function openCalendarView(){loadEvents().then(function(items){var modal=calendarModal();modal.querySelector('.bsc-page-calendar-body').innerHTML=items.length?items.map(function(e){return '<article><img src="'+esc(e.logo||'')+'" onerror="this.style.display=\'none\'"><div><b>'+esc(e.name)+'</b><small>'+esc(new Date(e.start).toLocaleString('pt-BR'))+' · '+esc(e.format)+' · '+esc(e.type)+'</small><p>'+esc((e.teams||[]).length)+' times · '+(e.stage==='groups'?'Grupos':'Bracket')+'</p></div></article>'}).join(''):'<p class="bsc-page-empty">Nenhum evento cadastrado.</p>';})}
function calendarModal(){var m=$('#bsc-calendar-modal');if(m)return m;m=d.createElement('div');m.id='bsc-calendar-modal';m.hidden=true;m.innerHTML='<div class="bsc-page-backdrop" data-calendar-close></div><section class="bsc-page-dialog bsc-calendar-dialog"><header><b>CALENDÁRIO COMPETITIVO</b><button data-calendar-close>×</button></header><div class="bsc-page-calendar-body"></div></section>';d.body.appendChild(m);m.addEventListener('click',function(e){if(e.target.hasAttribute('data-calendar-close'))m.hidden=true});return m}
function openCalendarEditor(){
 var modal=calendarModal(),teams=teamList(),admin=w.BSC_USER&&w.BSC_USER()==='admin'&&!(w.BSC_IS_TRIAL&&w.BSC_IS_TRIAL());
 if(!admin){openCalendarView();return}
 modal.querySelector('.bsc-page-calendar-body').innerHTML='<div class="bsc-event-form"><label>Nome<input id="bsc-event-name" maxlength="90"></label><label>Logo URL<input id="bsc-event-logo" type="url" placeholder="https://..."></label><div class="bsc-event-grid"><label>Data e hora<input id="bsc-event-date" type="datetime-local"></label><label>Tipo<select id="bsc-event-type"><option value="Tournament">Torneio</option><option value="Matcherino">Matcherino</option><option value="Scrim">Scrim</option></select></label><label>Formato<select id="bsc-event-format"><option>MD3</option><option>MD5</option><option>MD7</option></select></label><label>Estrutura<select id="bsc-event-stage"><option value="groups">Fase de grupos</option><option value="bracket">Bracket eliminatório</option></select></label></div><h4>Selecione e arraste os times para a estrutura</h4><div class="bsc-event-builder"><div><b>TIMES DISPONÍVEIS</b><div id="bsc-event-pool" class="bsc-event-pool">'+teams.map(function(t){return '<div class="bsc-event-team" draggable="true" data-team="'+esc(t.id)+'"><img src="'+esc(teamLogo(t.id))+'" onerror="this.src=\'element/teams/unknow.png\'"><span>'+esc(t.name)+'</span></div>'}).join('')+'</div></div><div><b>ESTRUTURA DO TORNEIO</b><div id="bsc-event-target" class="bsc-event-target"></div></div></div><button id="bsc-event-save">Salvar campeonato</button><p class="bsc-page-help">O token é solicitado apenas ao salvar e não é guardado pelo site.</p></div>';
 var pool=$('#bsc-event-pool'),target=$('#bsc-event-target'),stage=$('#bsc-event-stage');
 function draw(){var isGroup=stage.value==='groups';target.innerHTML=isGroup?'ABCDEFGHIJKLMNOP'.split('').map(function(g){return '<section class="bsc-event-drop" data-group="'+g+'"><b>GRUPO '+g+'</b><div class="bsc-event-slots"></div></section>'}).join(''):'<section class="bsc-event-drop" data-round="1"><b>QUARTAS / RODADA 1</b><div class="bsc-event-slots">'+Array.from({length:32},function(_,i){return '<div class="bsc-event-slot" data-slot="'+i+'">Confronto '+(i+1)+'</div>'}).join('')+'</div></section>';
  target.querySelectorAll('.bsc-event-drop,.bsc-event-slot').forEach(function(el){el.addEventListener('dragover',function(e){e.preventDefault();el.classList.add('drag-over')});el.addEventListener('dragleave',function(){el.classList.remove('drag-over')});el.addEventListener('drop',function(e){e.preventDefault();el.classList.remove('drag-over');var id=e.dataTransfer.getData('text/plain'),item=modal.querySelector('[data-team="'+CSS.escape(id)+'"]');if(!item)return;var slot=el.classList.contains('bsc-event-slot')?el:el.querySelector('.bsc-event-slots');if(!slot)return;var clone=item.cloneNode(true);clone.draggable=true;item.remove();slot.appendChild(clone);bindDrag(clone)})});
 }
 function bindDrag(el){el.addEventListener('dragstart',function(e){e.dataTransfer.setData('text/plain',el.dataset.team)})}
 pool.querySelectorAll('.bsc-event-team').forEach(bindDrag);stage.onchange=draw;draw();
 $('#bsc-event-save').onclick=saveEvent;
 modal.hidden=false;
}
function saveEvent(){
 var name=$('#bsc-event-name').value.trim(),start=$('#bsc-event-date').value,stage=$('#bsc-event-stage').value;
 var assigned=Array.from($('#bsc-event-target').querySelectorAll('[data-team]')),ids=assigned.map(function(x){return x.dataset.team});
 if(!name||!start||ids.length<2||new Set(ids).size!==ids.length){alert('Informe nome, data e distribua pelo menos dois times.');return}
 var groups=Array.from($('#bsc-event-target').querySelectorAll('[data-group]')).map(function(g){var ts=Array.from(g.querySelectorAll('[data-team]')).map(function(x){return x.dataset.team});return {name:g.dataset.group,teams:ts,matches:[]}}).filter(function(g){return g.teams.length});
 var bracket=Array.from($('#bsc-event-target').querySelectorAll('[data-slot]')).map(function(s){var ts=Array.from(s.querySelectorAll('[data-team]')).map(function(x){return x.dataset.team});return {round:1,teamA:ts[0]||null,teamB:ts[1]||null,winner:null}});
 var token=prompt('Token Fine-grained temporário com Contents: Read and write. Não o compartilhe.');
 if(!token)return;
 fetch(EVENTS).then(function(r){return r.ok?r.json().then(function(j){return {data:j,sha:r.headers.get('ETag')}}):{data:{events:[]},sha:null}}).then(async function(old){
  var url='https://api.github.com/repos/BSCinfos/Lib/contents/'+EVENTS,read=await fetch(url,{headers:{Authorization:'Bearer '+token,Accept:'application/vnd.github+json'}}),file=read.ok?await read.json():null;
  var data=old.data;data.events=Array.isArray(data.events)?data.events:[];
  data.events.push({id:'evt-'+Date.now().toString(36),name:name,start:new Date(start).toISOString(),logo:$('#bsc-event-logo').value.trim(),type:$('#bsc-event-type').value,format:$('#bsc-event-format').value,stage:stage,teams:ids,groups:stage==='groups'?groups:[],bracket:stage==='bracket'?bracket:[]});
  var encoded=btoa(unescape(encodeURIComponent(JSON.stringify(data,null,2))));
  var put=await fetch(url,{method:'PUT',headers:{Authorization:'Bearer '+token,Accept:'application/vnd.github+json','Content-Type':'application/json'},body:JSON.stringify({message:'Admin: criar campeonato '+name,content:encoded,sha:file&&file.sha,branch:'main'})});
  if(!put.ok)throw new Error('GitHub HTTP '+put.status);alert('Campeonato salvo no repositório.');$('#bsc-calendar-modal').hidden=true;
 }).catch(function(e){alert(e.message||'Falha ao salvar campeonato')});
}
function selectedBrawlerName(panel){
 var h=panel.querySelector('.bsc-brawler-detail-head h2,.brawler-profile-header h2');if(!h)return '';
 var node=Array.prototype.find.call(h.childNodes,function(x){return x.nodeType===3&&String(x.textContent||'').trim()});
 return String(node?node.textContent:h.textContent||'').trim().replace(/[☆★]/g,'').trim();
}
function brawlerCharts(force){
 var panel=$('#painel-info-brawler'),a=api();if(!panel||!a||typeof a.getBrawlerAnalysis!=='function')return;
 var name=selectedBrawlerName(panel);if(!name)return;
 var id='bsc-brawler-charts',host=$('#'+id,panel);
 if(host&&host.dataset.brawler===name&&!force)return;
 if(host)host.remove();
 host=d.createElement('section');host.id=id;host.dataset.brawler=name;host.className='bsc-brawler-chart-panel';
 var filters=w.FILTROS_AVANCADOS||{},rowOptions={};
 if(filters.regiao)rowOptions.region=filters.regiao;
 if(filters.time)rowOptions.team=filters.time;
 if(filters.player)rowOptions.player=filters.player;
 if(filters.inicio)rowOptions.from=filters.inicio;
 if(filters.fim)rowOptions.to=filters.fim;
 if(filters.data){rowOptions.from=filters.data;rowOptions.to=filters.data;}
 var requestedMode=filters.modo||filters.mode||'';
 if(requestedMode&&['all','todos','all modes',''].indexOf(String(requestedMode).toLowerCase())<0)rowOptions.mode=requestedMode;
 var requestedMap=filters.mapa||filters.map||'';
 if(requestedMap)rowOptions.map=requestedMap;
 if(filters.tipo&&['todos','all'].indexOf(String(filters.tipo).toLowerCase())<0)rowOptions.type=filters.tipo;
 var rows=a.rows(rowOptions)||[];
 if(filters.game)rows=rows.filter(function(row){return String(row.id_partida||'')===String(filters.game);});
 var keyNorm=function(value){return String(value==null?'':value).normalize('NFD').replace(/[\\u0300-\\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]/g,'')};
 var canonicalModeKey=function(value){var key=keyNorm(value);return key==='brawlballv2'?'brawlball':key;};
 var primary=[
  {key:'brawlball',label:'Brawl Ball'},
  {key:'gemgrab',label:'Gem Grab'},
  {key:'hotzone',label:'Hot Zone'},
  {key:'heist',label:'Heist'},
  {key:'bounty',label:'Bounty'},
  {key:'knockout',label:'Knockout'}
 ].map(function(item){item.name=(rows.find(function(row){return canonicalModeKey(row.modo)===item.key;})||{}).modo||item.label;return item});
 var games={};
 // O seletor de mapas deve refletir o volume total do modo, não apenas
 // os mapas em que o Brawler atualmente selecionado apareceu.
 rows.forEach(function(row){
  var mode=primary.find(function(item){return canonicalModeKey(row.modo)===item.key;});
  var map=String(row.mapa||'').trim(),idGame=String(row.id_partida||'');
  if(!mode||!map||!idGame)return;
  var key=mode.key+'|'+keyNorm(map),item=games[key]||(games[key]={
   map:map,mode:mode.name,modeKey:mode.key,picks:0,games:0,seenGames:Object.create(null)
  });
  item.picks++;
  item.seenGames[idGame]=1;
 });
 var mapData=Object.keys(games).map(function(key){
  var item=games[key];item.games=Object.keys(item.seenGames).length;delete item.seenGames;return item;
 });
 var selectedMode='all',selectedMap=null,request=0;
 var requestedModeKey=canonicalModeKey(requestedMode);
 if(requestedModeKey&&primary.some(function(item){return item.key===requestedModeKey;}))selectedMode=requestedModeKey;
 if(requestedMap){
  var activeMap=mapData.find(function(item){return keyNorm(item.map)===keyNorm(requestedMap)&&(!requestedModeKey||item.modeKey===requestedModeKey);});
  if(activeMap){selectedMap={map:activeMap.map,mode:activeMap.mode,modeKey:activeMap.modeKey};selectedMode=activeMap.modeKey;}
 }
 var modeIcon=function(mode){var src='';try{if(w.BSC_ASSETS&&typeof w.BSC_ASSETS.modoUrl==='function')src=w.BSC_ASSETS.modoUrl(mode)}catch(e){}return '<img class="bsc-counter-mode-icon" src="'+esc(src||('element/modes/'+keyNorm(mode)+'.png'))+'" title="'+esc(mode)+'" alt="" loading="lazy" onerror="this.style.visibility=\'hidden\'">'};
 var mapIcon=function(map){return '<img class="bsc-counter-map-icon" src="element/maps/'+esc(keyNorm(map))+'.png" alt="" loading="lazy" onerror="this.style.visibility=\'hidden\'">'};
 function currentMaps(){
  return selectedMode==='all'?primary.reduce(function(out,mode){return out.concat(mapData.filter(function(x){return x.modeKey===mode.key;}).sort(function(x,y){return y.games-x.games||y.picks-x.picks||x.map.localeCompare(y.map);}).slice(0,3));},[])
   :mapData.filter(function(x){return x.modeKey===selectedMode;}).sort(function(x,y){return y.games-x.games||y.picks-x.picks||x.map.localeCompare(y.map);}).slice(0,3);
 }
 function controls(){
  var maps=currentMaps();
  if(selectedMap&&!maps.some(function(x){return keyNorm(x.map)===keyNorm(selectedMap.map)&&x.modeKey===selectedMap.modeKey;}))selectedMap=null;
  var modeButtons='<button type="button" data-class-mode="all" class="bscbc-filter-btn '+(selectedMode==='all'?'is-active':'')+'">ALL</button>'+
   primary.map(function(mode){return '<button type="button" data-class-mode="'+mode.key+'" class="bscbc-filter-btn '+(selectedMode===mode.key?'is-active':'')+'">'+
    modeIcon(mode.name).replace('class="bsc-counter-mode-icon"','class="bscbc-filter-mode-icon bsc-counter-mode-icon"')+esc(mode.label)+'</button>';}).join('');
  var mapButtons=maps.map(function(x){
   var active=selectedMap&&keyNorm(selectedMap.map)===keyNorm(x.map)&&selectedMap.modeKey===x.modeKey;
   return '<button type="button" data-class-map="'+esc(x.map)+'" data-class-map-mode="'+x.modeKey+'" class="bscbc-filter-btn bscbc-map-filter-btn '+(active?'is-active':'')+'">'+
    mapIcon(x.map)+esc(x.map)+modeIcon(x.mode).replace('class="bsc-counter-mode-icon"','class="bscbc-filter-mode-icon bsc-counter-mode-icon"')+'</button>';
  }).join('')||'<span class="bsc-page-empty">Sem mapas nos seis modos principais neste filtro.</span>';
  return '<div class="bscbc-filter-toolbar"><div><small>MODO</small><nav>'+modeButtons+'</nav></div><div><small>MAPA · TOP 3</small><nav>'+mapButtons+'</nav></div></div>';
 }
 host.innerHTML='<header class="bsc-brawler-chart-header"><div><h3>ANÁLISE DE MAPAS</h3><p>Escolha um dos seis modos e consulte os três mapas mais jogados para este Brawler.</p></div></header>'+
  '<div id="bsc-counter-filter-controls">'+controls()+'</div><div id="bsc-brawler-chart-results"><p class="bsc-page-empty">Carregando estatísticas…</p></div>';
 panel.appendChild(host);
 var controlHost=$('#bsc-counter-filter-controls',host),result=$('#bsc-brawler-chart-results',host);
 function renderExamples(item){
  var examples=[],seen={};
  (item.examples||[]).forEach(function(ex){var id=String(ex&&(ex.seriesId||ex.id)||'');if(ex&&ex.seriesCompleted!==false&&id&&!seen[id]&&examples.length<6){seen[id]=1;examples.push(ex);}});
  var photoAvatar=function(player){
   var tag=String(player&&player.tag||'').trim().toUpperCase(),rowName=String(player&&player.name||'').trim(),photo=null,avatar='';
   try{photo=w.BSC_PLAYER_PHOTO_FOR&&w.BSC_PLAYER_PHOTO_FOR(tag,rowName)}catch(e){}
   var name=rowName&&rowName!==tag?rowName:String(photo&&photo.name||rowName||tag||'Player');
   try{avatar=w.BSC_PLAYER_AVATAR?w.BSC_PLAYER_AVATAR(tag,name):''}catch(e){}
   if(!avatar){var initial=esc((name.trim().charAt(0)||'?').toUpperCase());avatar='<span class="bsc-player-avatar-fallback">'+initial+'</span>';}
   return '<span class="bsc-brawler-example-player">'+avatar+'<small>'+esc(name)+'</small></span>';
  };
  var pin=function(brawler,role){
   var label=String(brawler||'').trim(),fallback='brawlers/'+keyNorm(label||'default')+'.png';
   return '<img class="bsc-pin-image bsc-example-brawler-pin '+(role==='primary'?'is-primary':'is-teammate')+'" data-brawler="'+esc(label)+'" data-pick-role="'+role+'" src="'+esc(brawlerIcon(label))+'" alt="'+esc(label)+'" title="'+esc(label)+'" loading="lazy" decoding="async" onerror="this.onerror=null;this.src=\''+esc(fallback)+'\';this.onerror=function(){this.style.visibility=\'hidden\'}">';
  };
  var side=function(name,id,players){
   var safe=String(id||'').replace(/[^a-z0-9_-]/gi,'').toLowerCase(),logo='<img class="bsc-brawler-example-team-logo" src="element/teams/'+esc(safe)+'.png" alt="" loading="lazy" onerror="this.onerror=null;this.src=\'element/teams/unknow.png\'">',roster=(players||[]).slice(0,3).map(photoAvatar).join('');
   return '<div class="bsc-brawler-example-side">'+logo+'<strong>'+esc(name||'Equipe não identificada')+'</strong><div class="bsc-brawler-example-roster">'+(roster||'<small>Players não identificados</small>')+'</div></div>';
  };
  return examples.map(function(ex){
   var mainOwn=String(ex.targetBrawler||name||'').trim(),mainEnemy=String(ex.counterBrawler||item.name||'').trim();
   var ownPicks=Array.isArray(ex.ownPicks)&&ex.ownPicks.length?ex.ownPicks:(Array.isArray(ex.teamPicks)?ex.teamPicks:[]);
   var enemyPicks=Array.isArray(ex.enemyPicks)&&ex.enemyPicks.length?ex.enemyPicks:(Array.isArray(ex.opponentPicks)?ex.opponentPicks:[]);
   var brawlerKey=function(value){return String(value||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]/g,'');};
   var otherPicks=function(list,primary){
    var seen={},result=[];
    (Array.isArray(list)?list:[]).forEach(function(value){
     var label=String(value||'').trim(),key=brawlerKey(label);
     if(!label||!key||key===brawlerKey(primary)||seen[key])return;
     seen[key]=1;result.push(label);
    });
    return result.slice(0,2);
   };
   var cluster=function(primary,picks,sideClass,explicitExtras){
    var extras=[],usedExtras={};
    [Array.isArray(explicitExtras)?explicitExtras:[],otherPicks(picks,primary)].forEach(function(list){
     list.forEach(function(value){
      var label=String(value||'').trim(),key=brawlerKey(label);
      if(!label||!key||key===brawlerKey(primary)||usedExtras[key]||extras.length>=2)return;
      usedExtras[key]=1;extras.push(label);
     });
    });
    var extraIcons=extras.map(function(value,index){
     return pin(value,'teammate').replace('data-pick-role="teammate"','data-pick-role="teammate" data-teammate-index="'+index+'"');
    }).join('');
    var mainPin=pin(primary,'primary');
    return '<span class="bsc-brawler-icon-cluster '+sideClass+'" data-extra-count="'+extras.length+'">'+
     (sideClass==='is-left'?'<span class="bsc-brawler-icon-extras">'+extraIcons+'</span>'+mainPin:
      mainPin+'<span class="bsc-brawler-icon-extras">'+extraIcons+'</span>')+'</span>';
   };
   var ownTeammates=Array.isArray(ex.ownTeammatePicks)?ex.ownTeammatePicks:null;
   var enemyTeammates=Array.isArray(ex.enemyTeammatePicks)?ex.enemyTeammatePicks:null;
   var mode=modeIcon(ex.mode);
   var abilityApi=w.BSC_BRAWLER_CLASS;
   var buildIcons=abilityApi&&typeof abilityApi.abilityIconMarkup==='function'
    ?'<span class="bsc-brawler-example-build-icons">'+
      (ex.gadget?abilityApi.abilityIconMarkup(mainOwn,ex.gadget,'gadget','bsc-brawler-example-build-icon'):'')+
      (ex.starPower?abilityApi.abilityIconMarkup(mainOwn,ex.starPower,'starPower','bsc-brawler-example-build-icon'):'')+
     '</span>':'';
   var versus='<div class="bsc-brawler-example-vs"><small class="bsc-brawler-example-series">GAMES '+Number(ex.seriesGames||ex.seriesSets||1)+' · SÉRIE '+esc(ex.seriesScore||'PLACAR INDISPONÍVEL')+'</small><div class="bsc-brawler-example-versus-icons">'+cluster(mainOwn,ownPicks,'is-left',ownTeammates)+'<b>VS</b>'+cluster(mainEnemy,enemyPicks,'is-right',enemyTeammates)+'</div>'+buildIcons+'<small class="bsc-brawler-example-date">'+esc(ex.date||'Data indisponível')+'</small></div>';
   return '<article class="bsc-brawler-example"><header class="bsc-brawler-example-meta"><span class="bsc-brawler-example-mode-label">'+mode+esc(ex.mode||'Modo não informado')+'</span><span>'+mapIcon(ex.map)+esc(ex.map||'Mapa não informado')+'</span><b class="'+(ex.result==='Vitória'?'is-win':'is-loss')+'">'+esc(ex.result||'Resultado indisponível')+'</b></header><div class="bsc-brawler-example-sides">'+side(ex.team,ex.teamId,ex.teamPlayers)+versus+side(ex.opponent,ex.opponentId,ex.opponentPlayers)+'</div></article>';
  }).join('')||'<span>Sem exemplos disponíveis.</span>';
 }
 function counterTable(title,items,positive){
  return '<article class="bsc-counter-list"><h4>'+title+'</h4>'+(items&&items.length?items.slice(0,8).map(function(item){
   var rate=Number(item.winRate)||0;
   return '<div class="bsc-counter-row"><img class="bsc-counter-icon" src="'+esc(brawlerIcon(item.name))+'" alt="" loading="lazy"><div><b>'+esc(item.name)+'</b><small>'+fmt(item.matches)+' partidas · '+fmt(item.wins)+' vitórias / '+fmt(item.losses)+' derrotas</small></div><strong class="'+(positive?'is-positive':'is-negative')+'">'+rate.toFixed(1)+'% WR</strong></div>'+
    '<details class="bsc-counter-examples"><summary>VER ATÉ 6 EXEMPLOS</summary>'+renderExamples(item)+'</details>';
  }).join(''):'<p>Sem dados suficientes para este recorte.</p>')+'</article>';
 }
 function draw(){
  var current=++request,opts=Object.assign({},rowOptions);
  if(selectedMode!=='all')opts.mode=(primary.find(function(mode){return mode.key===selectedMode;})||{}).name;
  if(selectedMap){opts.mode=selectedMap.mode;opts.map=selectedMap.map;delete opts.modes;}
  result.innerHTML='<p class="bsc-page-empty">Calculando counters e desempenho...</p>';
  a.getBrawlerAnalysis(name,opts).then(function(data){
   if(current!==request||!host.isConnected)return;
   if(!data){result.innerHTML='<p class="bsc-page-empty">Não há dados para este Brawler.</p>';return;}
   function topThreeForMode(mode){return mapData.filter(function(x){return x.modeKey===mode.key;})
    .sort(function(a,b){return Number(b.games||0)-Number(a.games||0)||Number(b.picks||0)-Number(a.picks||0)||String(a.map||'').localeCompare(String(b.map||''));})
    .slice(0,3).map(function(globalMap){
     var own=(data.maps||[]).find(function(item){return canonicalModeKey(item.mode)===mode.key&&keyNorm(item.map)===keyNorm(globalMap.map);})||{};
     return Object.assign({},globalMap,{
      picks:Number(own.picks)||0,wins:Number(own.wins)||0,
      winRate:Number(own.winRate)||0,pickRate:Number(own.pickRate)||0
     });
    });}
   var maps=selectedMode==='all'?primary.reduce(function(out,mode){return out.concat(topThreeForMode(mode));},[]):topThreeForMode(primary.find(function(mode){return mode.key===selectedMode;})||{key:''});
   var renderMapCard=function(x){return '<article class="bsc-counter-map-card">'+
     '<div class="bsc-counter-map-card-art">'+mapIcon(x.map)+
      '<div class="bsc-counter-map-card-overlay"><span>'+esc(x.map)+'</span>'+modeIcon(x.mode)+'</div></div>'+
     '<div class="bsc-counter-map-card-meta"><b>'+fmt(x.picks)+' picks</b><small>'+Number(x.pickRate||0).toFixed(1)+'% PR</small></div>'+
     '<div class="bsc-counter-map-card-result"><span>'+esc(String(x.mode||'').toLowerCase())+'</span><b>'+fmt(x.wins)+' vitórias · '+Number(x.winRate||0).toFixed(1)+'% WR</b></div>'+
    '</article>';};
   var mapCardMarkup=selectedMode==='all'?primary.map(function(mode){var group=topThreeForMode(mode);return group.length?
    '<div class="bsc-counter-map-mode-heading" style="grid-column:1/-1;display:flex;align-items:center;gap:8px;padding:10px 2px 2px;border-top:1px solid rgba(120,150,185,.25);font-weight:800;color:#cfe2fa">'+modeIcon(mode.name)+esc(mode.label)+'</div>'+group.map(renderMapCard).join(''):'';
   }).join(''):maps.map(renderMapCard).join('');
   var mapChart=selectedMap?'':'<article class="bsc-counter-chart bsc-counter-map-chart"><h4>WIN RATE POR MAPA</h4>'+(maps.length?'<div class="bsc-counter-map-cards">'+mapCardMarkup+'</div>':'<p>Sem dados de mapa neste recorte.</p>')+'</article>';
   var counters=data.countersTop||[],countered=data.counteradosTop||[];
   function bars(title,items,flip){
    return '<article class="bsc-counter-chart"><h4>'+title+'</h4>'+(items.length?items.slice(0,5).map(function(x){
     var value=flip?100-(Number(x.winRate)||0):(Number(x.winRate)||0);
     var row='<div class="bsc-counter-bar-row"><img class="bsc-counter-icon" src="'+esc(brawlerIcon(x.name))+'" alt="" loading="lazy"><span>'+esc(x.name)+'</span><i><b style="width:'+Math.max(2,Math.min(100,value))+'%"></b></i><strong>'+value.toFixed(1)+'%<small>'+fmt(x.matches)+' jogos</small></strong></div>';
     var buildApi=w.BSC_BRAWLER_CLASS,builds=flip?[]:(x.builds||[]).filter(function(build){return Number(build.winRate)>55;}).slice(0,2);
     var buildMarkup=builds.map(function(build){
      var gadget='',star='';
      try{
       if(buildApi&&typeof buildApi.abilityIconMarkup==='function'){
        gadget=buildApi.abilityIconMarkup(name,build.gadget,'gadget','bsc-counter-build-icon');
        star=buildApi.abilityIconMarkup(name,build.starPower,'starPower','bsc-counter-build-icon');
       }
      }catch(e){}
      return '<div class="bsc-counter-build"><span class="bsc-counter-build-icons">'+
       (gadget||'<span class="bsc-counter-build-fallback">G</span>')+
       (star||'<span class="bsc-counter-build-fallback">SP</span>')+
       '</span><span class="bsc-counter-build-names"><b>'+esc(build.gadget)+'</b><small>'+esc(build.starPower)+'</small></span>'+
       '<strong>'+Number(build.winRate).toFixed(1)+'% WR<small>'+fmt(build.matches)+' partidas</small></strong></div>';
     }).join('');
     var buildSection=flip?'':'<div class="bsc-counter-build-list">'+(buildMarkup||'<small class="bsc-counter-build-empty">Sem build com WR superior a 55% neste recorte.</small>')+'</div>';
     var examples='<details class="bsc-counter-examples"><summary>VER ATÉ 6 EXEMPLOS</summary>'+renderExamples(x)+'</details>';
     return '<div class="bsc-counter-entry">'+row+buildSection+examples+'</div>';
    }).join(''):'<p>Sem amostra suficiente.</p>')+'</article>';
   }
   result.innerHTML='<div class="bsc-counter-chart-grid '+(selectedMap?'is-map-filtered':'')+'">'+(mapChart||'')+bars('BRAWLERS QUE ESTE BRAWLER COUNTERA',counters,false)+bars('BRAWLERS QUE COUNTERAM ESTE BRAWLER',countered,true)+'</div>';
   if(w.BSC_ASSETS)w.BSC_ASSETS.decorar(result);
  }).catch(function(error){console.error('[BSC BRAWLER FILTERS]',error);if(current===request&&host.isConnected)result.innerHTML='<p class="bsc-page-empty">Não foi possível calcular este recorte.</p>';});
 }
 if(controlHost&&!controlHost.dataset.bound){controlHost.dataset.bound='1';controlHost.addEventListener('click',function(event){
  var mode=event.target.closest('[data-class-mode]'),map=event.target.closest('[data-class-map]');
  if(mode&&controlHost.contains(mode)){selectedMode=mode.getAttribute('data-class-mode')||'all';selectedMap=null;controlHost.innerHTML=controls();draw();return;}
  if(map&&controlHost.contains(map)){var key=map.getAttribute('data-class-map-mode')||'',selected=primary.find(function(x){return x.key===key;});
   selectedMap={map:map.getAttribute('data-class-map')||'',modeKey:key,mode:selected?selected.name:''};controlHost.innerHTML=controls();draw();}
 });}
 draw();
 // Complementa os mapas históricos com o índice Matcherino por modo/mapa.
 // Isso evita que o seletor ALL fique preso ao modo que tenha mais linhas no CSV local.
 if(typeof a.getMatcherinoMapBrawlerStats==='function'&&!rowOptions.from&&!rowOptions.to&&!rowOptions.team&&!rowOptions.player&&!rowOptions.game){
  var mapRegion=String(rowOptions.region||w.REGIAO_ATUAL||'ALL').toUpperCase();
  a.getMatcherinoMapBrawlerStats({region:mapRegion,type:rowOptions.type,mode:rowOptions.mode,map:rowOptions.map}).then(function(records){
   if(!host.isConnected)return;
   var merged=Object.create(null);
   mapData.forEach(function(item){
    var key=item.modeKey+'|'+keyNorm(item.map);
    merged[key]={map:item.map,mode:item.mode,modeKey:item.modeKey,picks:Number(item.picks)||0,games:Number(item.games)||0};
   });
   (records||[]).forEach(function(record){
    var mode=primary.find(function(item){return canonicalModeKey(record.modo)===item.key;});
    if(!mode)return;
    var key=mode.key+'|'+keyNorm(record.mapa);
    var row=merged[key]||(merged[key]={map:record.mapa,mode:mode.name,modeKey:mode.key,picks:0,games:0});
    // O índice Matcherino traz o volume de todas as escolhas do mapa.
    row.picks+=Number(record.total_picks)||0;
    row.games+=Number(record.games)||0;
   });
   mapData=Object.keys(merged).map(function(key){return merged[key];});
   primary.forEach(function(mode){
    var found=mapData.find(function(item){return item.modeKey===mode.key;});
    if(found)mode.name=found.mode;
   });
   controlHost.innerHTML=controls();
   draw();
  }).catch(function(error){console.warn('[BSC BRAWLER MAPS] Matcherino map index unavailable:',error);});
 }
}
function init(){
 var css=d.createElement('link');css.rel='stylesheet';css.href='bsc-page-tools.css?v=20261220-build-matchup-rates1';d.head.appendChild(css);
 if(!d.getElementById('bsc-page-tools-holiday-overrides')){
  var holiday=d.createElement('link');holiday.id='bsc-page-tools-holiday-overrides';holiday.rel='stylesheet';
  holiday.href='bsc-holiday-theme.css?v=20261220-holiday9';d.head.appendChild(holiday);
 }
 ensureFavorites();addCalendarButton();addFavoriteControls();
 w.addEventListener('bsc:class-ready',function(){
  if($('#conteudo-meta')&&$('#conteudo-meta').getClientRects().length)buildMeta();
  var panel=$('#painel-info-brawler');
  if(panel&&panel.getClientRects().length)brawlerCharts(true);
 });
 w.addEventListener('bscinfos:data-ready',function(){ensureFavorites();addCalendarButton();addFavoriteControls();buildMeta()});
 w.addEventListener('bscinfos:filters-applied',function(){buildMeta();brawlerCharts(true)});
 var observer=new MutationObserver(function(){ensureFavorites();addCalendarButton();addFavoriteControls();var p=$('#painel-info-brawler');if(p&&p.querySelector('.bsc-brawler-detail-head,.brawler-profile-header'))brawlerCharts();var m=$('#conteudo-meta');if(m&&$('#modo-content-allmaps',m)&&!$('#bsc-meta-period-panel',m))w.setTimeout(buildMeta,180)});
 observer.observe(d.body,{childList:true,subtree:true});
 if($('#conteudo-meta'))buildMeta();
}
if(d.readyState==='loading')d.addEventListener('DOMContentLoaded',init);else init();
})(window,document);