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
 return a.rows({filtered:false,from:cut});
}
function iconBrawler(name){var src=brawlerIcon(name);return '<img class="bsc-meta-icon bsc-meta-brawler" src="'+esc(src)+'" alt="" loading="lazy">'}
function teamIcon(id){var safe=String(id||'').toLowerCase().replace(/[^a-z0-9_-]/g,'')||'unknow';return '<img class="bsc-meta-icon bsc-meta-team" src="element/teams/'+esc(safe)+'.png" alt="" loading="lazy">'}
function playerIcon(tag,name){return w.BSC_PLAYER_AVATAR?w.BSC_PLAYER_AVATAR(tag,name):'<span class="bsc-meta-player-fallback">'+esc(String(name||tag||'?').charAt(0).toUpperCase())+'</span>'}
function buildMeta(){
 var host=$('#conteudo-meta');if(!host)return;
 var old=$('#bsc-meta-period-panel');if(old)old.remove();
 var oldBottom=$('.bsc-meta-bottom-grid');if(oldBottom)oldBottom.remove();
 var a=api();if(!a||typeof a.sets!=='function')return;
 var cut=new Date(Date.now()-period*86400000).toISOString().slice(0,10),opts={filtered:false,from:cut};
 var sets=a.sets(opts)||[],order=typeof a.getPickOrderAnalysis==='function'?a.getPickOrderAnalysis(opts):{brawlers:[]};
 var teams={},maps={},players={},freq={};
 sets.forEach(function(set){
  var map=maps[set.map]||(maps[set.map]={name:set.map,g:0});map.g++;
  [set.teamA,set.teamB].forEach(function(side){
   if(!side)return;
   var t=teams[side.id]||(teams[side.id]={id:side.id,name:side.name,g:0,w:0});t.g++;if(set.winner===side.id)t.w++;
   var seen={};
   (side.rows||[]).forEach(function(r){
    var tag=String(r.player_tag||r.tag||'').toUpperCase();if(!tag||seen[tag])return;seen[tag]=1;
    var p=players[tag]||(players[tag]={tag:tag,name:r.player_name||tag,g:0,w:0,p:0});p.g++;if(set.winner===side.id)p.w++;if(r.pick&&String(r.pick).toLowerCase()!=='buzzlightyear')p.p++;
   });
  });
  [set.teamA,set.teamB].forEach(function(side){(side&&side.rows||[]).forEach(function(r){var n=String(r.pick||'').trim();if(!n||n.toLowerCase()==='buzzlightyear')return;var k=n.toLowerCase(),x=freq[k]||(freq[k]={name:n,p:0,w:0});x.p++;if(Number(r.win)===1)x.w++;});});
 });
 function rank(list,metric,min){return (list||[]).filter(function(x){return Number(x[metric]||0)>=min}).slice().sort(function(a,b){return b.winRate-a.winRate||b.picks-a.picks}).slice(0,5)}
 var first=rank(order.brawlers.filter(function(x){return x.firstPicks>0}).map(function(x){return {name:x.brawler,winRate:Number(x.firstWinRate),picks:x.firstPicks}}),'picks',2);
 var last=rank(order.brawlers.filter(function(x){return x.lastPicks>0}).map(function(x){return {name:x.brawler,winRate:Number(x.lastWinRate),picks:x.lastPicks}}),'picks',2);
 var best=Object.keys(freq).map(function(k){var x=freq[k];return {name:x.name,picks:x.p,winRate:x.p?100*x.w/x.p:0}}).filter(function(x){return x.picks>=3}).sort(function(x,y){return y.winRate-x.winRate||y.picks-x.picks}).slice(0,5);
 var frequent=Object.keys(freq).map(function(k){var x=freq[k];return {name:x.name,picks:x.p,winRate:x.p?100*x.w/x.p:0}}).sort(function(x,y){return y.picks-x.picks}).slice(0,5);
 var bestTeams=Object.keys(teams).map(function(k){var x=teams[k];return {id:x.id,name:x.name,g:x.g,wr:x.g?100*x.w/x.g:0}}).filter(function(x){return x.g>=3}).sort(function(x,y){return y.wr-x.wr||y.g-x.g}).slice(0,5);
 var topMaps=Object.keys(maps).map(function(k){return maps[k]}).sort(function(x,y){return y.g-x.g}).slice(0,5);
 var topPlayers=Object.keys(players).map(function(k){var x=players[k];return {tag:x.tag,name:x.name,g:x.g,wr:x.g?100*x.w/x.g:0}}).filter(function(x){return x.g>=3}).sort(function(x,y){return y.wr-x.wr||y.g-x.g}).slice(0,5);
 function table(title,arr,kind,metric,extra){
  return '<section class="bsc-meta-mini"><h4>'+title+'</h4><table><thead><tr><th>Nome</th><th>'+metric+'</th><th>'+extra+'</th></tr></thead><tbody>'+(arr.length?arr.map(function(x){
   var icon=kind==='brawler'?iconBrawler(x.name):kind==='team'?teamIcon(x.id):kind==='player'?playerIcon(x.tag,x.name):'';
   var value=metric==='WR'?Number(x.wr||x.winRate||0).toFixed(1)+'%':metric==='Picks'?x.picks+' picks':x.g+' games';
   var detail=extra==='Amostra'?x.picks+' picks':extra==='WR'?Number(x.wr||x.winRate||0).toFixed(1)+'%':extra==='Games'?x.g+' games':'';
   return '<tr><td><span class="bsc-meta-name">'+icon+'<span>'+esc(x.name)+'</span></span></td><td>'+esc(value)+'</td><td>'+esc(detail)+'</td></tr>';
  }).join(''):'<tr><td colspan="3">Sem dados suficientes neste período</td></tr>')+'</tbody></table></section>';
 }
 var wrap=d.createElement('section');wrap.id='bsc-meta-period-panel';
 wrap.innerHTML='<header><div><small>DESEMPENHO RECENTE</small><h3>META · ÚLTIMOS '+period+' DIAS</h3><p>'+sets.length+' partidas válidas no período</p></div><div class="bsc-meta-period-buttons"><button data-days="7">7 dias</button><button data-days="15">15 dias</button><button data-days="30">30 dias</button></div></header><div class="bsc-meta-period-grid">'+
 table('Melhores First Pick',first,'brawler','WR','Amostra')+
 table('Melhores Last Pick',last,'brawler','WR','Amostra')+
 table('Melhores picks',best,'brawler','WR','Amostra')+
 table('Picks frequentes',frequent,'brawler','Picks','WR')+'</div>';
 var bottom=d.createElement('section');bottom.className='bsc-meta-bottom-grid';
 bottom.innerHTML=table('5 melhores times',bestTeams,'team','WR','Games')+
 table('5 mapas mais jogados',topMaps.map(function(x){return {name:x.name,g:x.g}}),'map','Games','')+
 table('5 melhores players',topPlayers,'player','WR','Games');
 // O bloco fica imediatamente abaixo da tabela ALL MODES/ALL MAPS (GERAL).
 var allMaps=$('#modo-content-allmaps',host);
 if(allMaps&&allMaps.parentNode){allMaps.insertAdjacentElement('afterend',wrap);wrap.insertAdjacentElement('afterend',bottom);}
 else{host.appendChild(wrap);host.appendChild(bottom);}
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
function selectedBrawlerName(panel){
 var h=panel.querySelector('.bsc-brawler-detail-head h2,.brawler-profile-header h2');if(!h)return '';
 var node=Array.prototype.find.call(h.childNodes,function(x){return x.nodeType===3&&String(x.textContent||'').trim()});
 return String(node?node.textContent:h.textContent||'').trim().replace(/[☆★]/g,'').trim();
}
function brawlerCharts(){
 var panel=$('#painel-info-brawler'),a=api();if(!panel||!a||typeof a.getBrawlerAnalysis!=='function')return;
 var name=selectedBrawlerName(panel);if(!name)return;
 var id='bsc-brawler-charts',host=$('#'+id,panel);
 if(host&&host.dataset.brawler===name)return;
 if(host)host.remove();
 host=d.createElement('section');host.id=id;host.dataset.brawler=name;host.className='bsc-brawler-chart-panel';
 var rows=a.rows({filtered:false})||[],modes=Array.from(new Set(rows.map(function(r){return String(r.modo||'').trim()}).filter(Boolean))).sort();
 host.innerHTML='<header class="bsc-brawler-chart-header"><div><h3>COUNTERS E DESEMPENHO</h3><p>Selecione um modo e, opcionalmente, um mapa. ALL MODES considera todos os modos.</p></div><div class="bsc-brawler-chart-filters"><label>Modo<select id="bsc-brawler-mode"><option value="">ALL MODES</option>'+modes.map(function(x){return '<option value="'+esc(x)+'">'+esc(x)+'</option>'}).join('')+'</select></label><label>Mapa (opcional)<select id="bsc-brawler-map"><option value="">Todos os mapas</option></select></label></div></header><div id="bsc-brawler-chart-results"><p class="bsc-page-empty">Carregando estatísticas…</p></div>';
 panel.appendChild(host);
 var modeSel=$('#bsc-brawler-mode',host),mapSel=$('#bsc-brawler-map',host),result=$('#bsc-brawler-chart-results',host),request=0;
 function updateMaps(){
  var maps=Array.from(new Set(rows.filter(function(r){return !modeSel.value||String(r.modo||'')===modeSel.value}).map(function(r){return String(r.mapa||'').trim()}).filter(Boolean))).sort();
  mapSel.innerHTML='<option value="">Todos os mapas</option>'+maps.map(function(x){return '<option value="'+esc(x)+'">'+esc(x)+'</option>'}).join('');
 }
 function draw(){
  var current=++request,opts={filtered:false};if(modeSel.value)opts.mode=modeSel.value;if(mapSel.value)opts.map=mapSel.value;
  result.innerHTML='<p class="bsc-page-empty">Calculando counters…</p>';
  a.getBrawlerAnalysis(name,opts).then(function(data){
   if(current!==request||!host.isConnected)return;
   if(!data){result.innerHTML='<p class="bsc-page-empty">Não há dados para este Brawler.</p>';return}
   function icon(n){return '<img class="bsc-counter-icon" src="'+esc(brawlerIcon(n))+'" alt="" loading="lazy">'}
   function bars(title,items,field,format){
    var list=(items||[]).slice(0,6);return '<article class="bsc-counter-chart"><h4>'+title+'</h4>'+(list.length?list.map(function(x){var val=Number(x[field])||0,max=100;return '<div class="bsc-counter-bar-row">'+icon(x.name||x.brawler)+'<span>'+esc(x.name||x.brawler)+'</span><i><b style="width:'+Math.max(2,Math.min(100,val/max*100))+'%"></b></i><strong>'+format(val,x)+'</strong></div>'}).join(''):'<p>Sem amostra suficiente.</p>')+'</article>';
   }
   function counterTable(title,items,positive){
    return '<article class="bsc-counter-list"><h4>'+title+'</h4>'+(items&&items.length?items.slice(0,8).map(function(x){var rate=Number(x.winRate)||0;return '<div class="bsc-counter-row">'+icon(x.name)+'<div><b>'+esc(x.name)+'</b><small>'+x.matches+' partidas · '+x.wins+' vitórias / '+x.losses+' derrotas</small></div><strong class="'+(positive?'is-positive':'is-negative')+'">'+rate.toFixed(1)+'% WR</strong></div>'}).join(''):'<p>Sem dados suficientes para este recorte.</p>')+'</article>';
   }
   var maps=(data.maps||[]).map(function(x){return {name:x.map,winRate:Number(x.winRate),matches:x.picks}});
   var mapChart=bars('Win rate por mapa',maps,'winRate',function(v){return v.toFixed(1)+'%'});
   var counters=(data.countersTop||[]),countered=(data.counteradosTop||[]);
   var cChart=bars('Brawlers que este Brawler countera',counters.map(function(x){return {name:x.name,winRate:Number(x.winRate)}}),'winRate',function(v){return v.toFixed(1)+'%'});
   var dChart=bars('Brawlers que counteram este Brawler',countered.map(function(x){return {name:x.name,winRate:Number(100-x.winRate)}}),'winRate',function(v){return v.toFixed(1)+'%'});
   result.innerHTML='<div class="bsc-brawler-chart-kpis"><span><b>'+data.totalPicks+'</b> picks</span><span><b>'+Number(data.winRate||0).toFixed(1)+'%</b> WR</span><span><b>'+((counters.reduce(function(n,x){return n+x.matches},0))+(countered.reduce(function(n,x){return n+x.matches},0)))+'</b> confrontos</span></div><div class="bsc-counter-chart-grid">'+mapChart+cChart+dChart+'</div><div class="bsc-counter-tables">'+counterTable('COUNTERS FAVORÁVEIS · COUNTERA',counters,true)+counterTable('COUNTERADO POR',countered,false)+'</div>';
   if(w.BSC_ASSETS)w.BSC_ASSETS.decorar(result);
  }).catch(function(err){console.error('[BSC BRAWLER FILTERS]',err);if(current===request&&host.isConnected)result.innerHTML='<p class="bsc-page-empty">Não foi possível calcular este recorte. Verifique os dados disponíveis.</p>'});
 }
 updateMaps();modeSel.addEventListener('change',function(){updateMaps();draw()});mapSel.addEventListener('change',draw);draw();
}
function init(){
 var css=d.createElement('link');css.rel='stylesheet';css.href='bsc-page-tools.css?v=20261207-layout4';d.head.appendChild(css);
 ensureFavorites();addCalendarButton();addFavoriteControls();
 w.addEventListener('bscinfos:data-ready',function(){ensureFavorites();addCalendarButton();addFavoriteControls();buildMeta()});
 w.addEventListener('bscinfos:filters-applied',function(){buildMeta()});
 var observer=new MutationObserver(function(){ensureFavorites();addCalendarButton();addFavoriteControls();var p=$('#painel-info-brawler');if(p&&p.querySelector('.bsc-brawler-detail-head,.brawler-profile-header'))brawlerCharts();var m=$('#conteudo-meta');if(m&&$('#modo-content-allmaps',m)&&!$('#bsc-meta-period-panel',m))w.setTimeout(buildMeta,180)});
 observer.observe(d.body,{childList:true,subtree:true});
 if($('#conteudo-meta'))buildMeta();
}
if(d.readyState==='loading')d.addEventListener('DOMContentLoaded',init);else init();
})(window,document);