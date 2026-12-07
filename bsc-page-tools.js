/* BSCinfos page tools: favorites, period META and Battlelog calendar. No floating HUB. */
(function(w,d){
'use strict';
var $=function(s,r){return (r||d).querySelector(s)}, esc=function(v){return String(v==null?'':v).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})};
var KEY='bsc_page_favorites_v2',EVENTS='api/championships.json',period=7,events=[];
function favs(){try{return JSON.parse(localStorage.getItem(KEY)||'[]')}catch(e){return []}}
function saveFavs(v){try{localStorage.setItem(KEY,JSON.stringify(v))}catch(e){}}
function isFav(type,id){return favs().some(function(x){return x.type===type&&String(x.id)===String(id)})}
function toggleFav(type,id,name){var a=favs(),i=a.findIndex(function(x){return x.type===type&&String(x.id)===String(id)});if(i>=0)a.splice(i,1);else a.push({type:type,id:id,name:name||id});saveFavs(a);renderFavs()}
function teamLogo(id){var key=String(id||'').toLowerCase().replace(/[^a-z0-9_-]/g,'');return 'element/teams/'+key+'.png'}
function playerPhoto(p){var x=null;try{x=w.BSC_PLAYER_PHOTO_FOR&&w.BSC_PLAYER_PHOTO_FOR(p.tag,p.name)}catch(e){}return x&&x.image?x.image:''}
function brawlerIcon(name){try{return w.BSC_ASSETS&&w.BSC_ASSETS.pin(name)||'brawlers/default.png'}catch(e){return 'brawlers/default.png'}}
function api(){return w.BSC_ANALYSIS_API}
function ensureFavorites(){
 if($('#bsc-favorites-trigger'))return;
 var filter=$('.bsc-filtros-btn')||$('#bsc-filter-toggle');
 if(!filter)return;
 var btn=d.createElement('button');btn.id='bsc-favorites-trigger';btn.type='button';btn.title='Favoritos';btn.setAttribute('aria-label','Abrir favoritos');btn.innerHTML='★';
 filter.parentNode.insertBefore(btn,filter.nextSibling);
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
function dateOf(row){var s=String(row.data_adicao||'');var p=s.split(' '),dmy=(p[0]||'').split('/');if(dmy.length!==3)return 0;return new Date(+dmy[2],+dmy[1]-1,+dmy[0]).getTime()}
function metaRows(){
 var a=api();if(!a)return [];
 var rows=a.rows({filtered:false}),cut=Date.now()-period*86400000;
 return rows.filter(function(r){var ts=dateOf(r);return ts&&ts>=cut&&r.pick&&String(r.pick).toLowerCase()!=='buzz lightyear'&&String(r.pick).toLowerCase()!=='buzzlightyear'});
}
function buildMeta(){
 var host=$('#conteudo-meta');if(!host)return;
 var old=$('#bsc-meta-period-panel');if(old)old.remove();var oldBottom=$('.bsc-meta-bottom-grid');if(oldBottom)oldBottom.remove();
 var rows=metaRows(),games={},by={},first={},last={},maps={},teams={},players={};
 rows.forEach(function(r){
  var id=String(r.id_partida||''),team=String(r.id_time||r.nome_time||'');if(!id||!team)return;
  var game=games[id]||(games[id]={teams:{},map:String(r.mapa||'—')});
  var side=game.teams[team]||(game.teams[team]={name:r.nome_time||team,id:r.id_time,rows:[],players:{},win:false});
  side.rows.push(r);side.win=Number(r.win)===1;
 });
 Object.keys(games).forEach(function(id){
  var g=games[id],map=maps[g.map]||(maps[g.map]={name:g.map,g:0});map.g++;
  Object.keys(g.teams).forEach(function(tid){
   var side=g.teams[tid],t=teams[tid]||(teams[tid]={name:side.name,id:side.id,g:0,w:0});t.g++;if(side.win)t.w++;
   side.rows.forEach(function(r,index){
    var name=String(r.pick||''),key=name.toLowerCase(),win=Number(r.win)===1;if(!name)return;
    var x=by[key]||(by[key]={name:name,p:0,w:0});x.p++;if(win)x.w++;
    if(index===0){var f=first[key]||(first[key]={name:name,p:0,w:0});f.p++;if(win)f.w++}
    if(index===2){var l=last[key]||(last[key]={name:name,p:0,w:0});l.p++;if(win)l.w++}
    var tag=String(r.player_tag||'');if(tag){var p=players[tag]||(players[tag]={tag:tag,name:r.player_name||tag,g:0,w:0});if(!side.players[tag]){side.players[tag]=true;p.g++;if(side.win)p.w++}}
   });
  });
 });
 function list(obj,sort,min){return Object.keys(obj).map(function(k){var x=obj[k];return Object.assign({},x,{wr:x.p?100*x.w/x.p:x.g?100*x.w/x.g:0})}).filter(function(x){return !min||x.g>=min}).sort(sort).slice(0,5)}
 var bestFirst=list(first,function(a,b){return b.wr-a.wr||b.p-a.p},2),bestLast=list(last,function(a,b){return b.wr-a.wr||b.p-a.p},2);
 var bestPicks=list(by,function(a,b){return b.wr-a.wr||b.p-a.p},3),frequent=list(by,function(a,b){return b.p-a.p});
 var bestTeams=list(teams,function(a,b){return b.wr-a.wr||b.g-a.g},3),mostMaps=list(maps,function(a,b){return b.g-a.g}),bestPlayers=list(players,function(a,b){return b.wr-a.wr||b.g-a.g},3);
 function table(title,arr,metric,extra){return '<section class="bsc-meta-mini"><h4>'+title+'</h4><table><thead><tr><th>Nome</th><th>'+metric+'</th><th>'+extra+'</th></tr></thead><tbody>'+(arr.length?arr.map(function(x){return '<tr><td>'+esc(x.name)+'</td><td>'+esc(metric==='WR'?x.wr.toFixed(1)+'%':metric==='Picks'?x.p+' picks':x.g+' games')+'</td><td>'+esc(extra==='Amostra'?x.p+' picks':extra==='WR'?x.wr.toFixed(1)+'%':extra==='Games'?x.g+' games':'')+'</td></tr>'}).join(''):'<tr><td colspan="3">Sem amostra suficiente</td></tr>')+'</tbody></table></section>'}
 var wrap=d.createElement('section');wrap.id='bsc-meta-period-panel';wrap.innerHTML='<header><div><small>RECORTE TEMPORAL</small><h3>META · ÚLTIMOS '+period+' DIAS</h3></div><div class="bsc-meta-period-buttons"><button data-days="7">7 dias</button><button data-days="15">15 dias</button><button data-days="30">30 dias</button></div></header><div class="bsc-meta-period-grid">'+table('Melhores First Pick',bestFirst,'WR','Amostra')+table('Melhores Last Pick',bestLast,'WR','Amostra')+table('Melhores picks',bestPicks,'WR','Amostra')+table('Picks frequentes',frequent,'Picks','WR')+'</div>';
 host.insertBefore(wrap,host.firstChild);
 var bottom=d.createElement('section');bottom.className='bsc-meta-bottom-grid';bottom.innerHTML=table('5 melhores times',bestTeams,'WR','Games')+table('5 mapas mais jogados',mostMaps,'Games','')+table('5 melhores players',bestPlayers,'WR','Games');host.appendChild(bottom);
 wrap.querySelectorAll('[data-days]').forEach(function(btn){btn.classList.toggle('active',Number(btn.dataset.days)===period);btn.onclick=function(){period=Number(btn.dataset.days);buildMeta()}});
}
function loadEvents(){return fetch(EVENTS+'?v=20261207',{cache:'no-store'}).then(function(r){return r.json()}).then(function(j){events=Array.isArray(j.events)?j.events:[];return events}).catch(function(){events=[];return events})}
function teamList(){var a=api();return a&&a.getTeams?a.getTeams({filtered:false}):[]}
function addCalendarButton(){
 var list=$('#scrims-lista');if(!list||$('#bsc-calendar-add'))return;
 var bar=d.createElement('div');bar.id='bsc-battlelog-tools';bar.innerHTML='<button id="bsc-calendar-add" type="button" title="Calendário e cadastrar campeonato">＋</button><span>CALENDÁRIO</span><button id="bsc-calendar-view" type="button">Ver eventos</button>';
 var anchor=$('#scrims-team-filter-custom')||$('#scrims-team-filter')||list;anchor.parentNode.insertBefore(bar,anchor.nextSibling);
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
function brawlerCharts(){
 var panel=$('#painel-info-brawler');if(!panel||!w.BSC_ANALYSIS_API||!w.BSC_ANALYSIS_API.getBrawlerAnalysis)return;
 var active=$('#lista-brawlers-sidebar .sidebar-item.active');var name=active?String(active.innerText||'').trim().replace(/[☆★]/g,''):'';if(!name)return;
 var id='bsc-brawler-charts';var old=$('#'+id,panel);if(old)old.remove();
 var host=d.createElement('section');host.id=id;host.className='bsc-brawler-chart-panel';host.innerHTML='<h3>GRÁFICOS DE DESEMPENHO</h3><div class="bsc-brawler-chart-grid"><article><h4>Win rate por mapa</h4><canvas id="bsc-brawler-map-chart"></canvas></article><article><h4>Contadores · partidas</h4><canvas id="bsc-brawler-counter-chart"></canvas></article><article><h4>Sinergias · partidas</h4><canvas id="bsc-brawler-synergy-chart"></canvas></article></div>';
 panel.appendChild(host);
 w.BSC_ANALYSIS_API.getBrawlerAnalysis(name).then(function(data){if(!data||!host.isConnected)return;
  function draw(canvas,labels,values,label){if(!w.Chart||!labels.length)return;new Chart($(canvas,host),{type:'bar',data:{labels:labels,datasets:[{label:label,data:values,borderWidth:1}]},options:{responsive:true,maintainAspectRatio:false,indexAxis:'y',plugins:{legend:{display:false}},scales:{x:{beginAtZero:true}}}})}
  draw('#bsc-brawler-map-chart',(data.maps||[]).map(function(x){return x.map}), (data.maps||[]).map(function(x){return Number(String(x.winRate).replace('%',''))}),'Win rate %');
  draw('#bsc-brawler-counter-chart',(data.matchups||[]).slice(0,7).map(function(x){return x.name}), (data.matchups||[]).slice(0,7).map(function(x){return x.matches}),'Partidas');
  draw('#bsc-brawler-synergy-chart',(data.synergiesTop||[]).map(function(x){return x.name}),(data.synergiesTop||[]).map(function(x){return x.matches}),'Partidas');
 });
}
function init(){
 var css=d.createElement('link');css.rel='stylesheet';css.href='bsc-page-tools.css?v=20261207-layout2';d.head.appendChild(css);
 ensureFavorites();addCalendarButton();addFavoriteControls();
 w.addEventListener('bscinfos:data-ready',function(){ensureFavorites();addCalendarButton();addFavoriteControls();buildMeta()});
 w.addEventListener('bscinfos:filters-applied',function(){buildMeta()});
 var observer=new MutationObserver(function(){ensureFavorites();addCalendarButton();addFavoriteControls();var p=$('#painel-info-brawler');if(p&&p.children.length&&!p.querySelector('#bsc-brawler-charts'))brawlerCharts()});
 observer.observe(d.body,{childList:true,subtree:true});
 if($('#conteudo-meta'))buildMeta();
}
if(d.readyState==='loading')d.addEventListener('DOMContentLoaded',init);else init();
})(window,document);