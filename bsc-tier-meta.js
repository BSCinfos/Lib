/* BSCinfos — Tier Lists: PickRate, WinRate e BanRate. */
(function(w,d){
 'use strict';
 var esc=function(v){return String(v==null?'':v).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});};
 var norm=function(v){return String(v||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]/g,'');};
 var order=['S','A','B','C','D','E'];
 var colors={S:'#9f2031',A:'#c52d40',B:'#17683a',C:'#16824a',D:'#225f3a',E:'#294c35'};
 var metric='pickRate',renderToken=0;
 var metrics={
  pickRate:{label:'PickRate',short:'PR%',desc:'Picks do Brawler ÷ total de picks',limits:[2.5,1.8,1.3,.8,.4],unit:'%'},
  winRate:{label:'WinRate',short:'WR%',desc:'Vitórias ÷ picks do Brawler',limits:[60,57,54,51,48],unit:'%'},
  banRate:{label:'BanRate',short:'BR%',desc:'Séries MD3 em que o Brawler foi banido ÷ séries válidas',limits:[3,2,1.5,.8,.3],unit:'%'}
 };
 function classApi(){return w.BSC_BRAWLER_CLASS;}
 function region(){
  var page=String(w.REGIAO_ATUAL||'ALL').toUpperCase();
  var selected=String((w.FILTROS_AVANCADOS||{}).regiao||'').trim().toUpperCase();
  return page==='ALL'?(selected||'ALL'):page;
 }
 function tierFor(value,metricKey){
  var limits=metrics[metricKey].limits;
  for(var i=0;i<limits.length;i++)if(Number(value)>=limits[i])return order[i];
  return 'E';
 }
 function tierRange(tier,metricKey){
  var limits=metrics[metricKey].limits,index=order.indexOf(tier),max=limits[index],min=index===4?limits[4]:limits[index+1];
  if(tier==='E')return '<'+limits[4].toLocaleString('pt-BR')+'%';
  return (min==null?'':min.toLocaleString('pt-BR')+'%')+' – '+max.toLocaleString('pt-BR')+'%';
 }
 function ensureScreen(){
  var s=d.getElementById('tela-tierlist');
  if(!s){s=d.createElement('section');s.id='tela-tierlist';s.className='tela-secao tela-oculta';s.innerHTML='<div id="bsc-tier-view"></div>';
   var meta=d.getElementById('tela-meta');if(meta&&meta.parentNode)meta.parentNode.insertBefore(s,meta.nextSibling);else{var main=d.querySelector('.main-container');if(main)main.appendChild(s);}
  }return s;
 }
 function installClassFilter(){
  var sel=d.getElementById('bsc-f-class'),icon=d.getElementById('bsc-f-class-icon'),a=classApi();
  if(!sel||!a||!a.brawlers)return;
  var names=Array.from(new Set(a.brawlers().map(function(b){return b&&b.class&&b.class.name;}).filter(Boolean))).sort();
  var selected=String(w.BSC_META_CLASS_FILTER||'all');
  sel.innerHTML='<option value="all">Todas as classes</option>'+names.map(function(name){return '<option value="'+esc(name)+'">'+esc(name)+'</option>';}).join('');
  if(selected!=='all'&&names.indexOf(selected)<0)selected='all';
  w.BSC_META_CLASS_FILTER=selected;sel.value=selected;
  if(icon)icon.innerHTML=selected!=='all'&&a.classIconMarkup?a.classIconMarkup(selected):'';
  if(!sel.dataset.bscIconListener){
   sel.addEventListener('change',function(){
    w.BSC_META_CLASS_FILTER=this.value||'all';
    if(icon)icon.innerHTML=this.value!=='all'&&a.classIconMarkup?a.classIconMarkup(this.value):'';
    render();
   });sel.dataset.bscIconListener='1';
  }
 }
 function apiRows(){
  var a=w.BSC_ANALYSIS_API;if(!a||typeof a.getMeta!=='function')return [];
  var opts={region:region()};
  var data=a.getMeta(opts);
  // [] é resultado válido: nunca recuperar o histórico completo.
  return Array.isArray(data)?data:[];
 }
 function classFiltered(list){
  var selected=String(w.BSC_META_CLASS_FILTER||'all'),a=classApi();
  return list.filter(function(item){
   var cls='';try{cls=a&&a.classOf?a.classOf(item.brawler):'';}catch(e){}
   return selected==='all'||cls===selected;
  });
 }
 function pin(name){
  try{var a=classApi();if(a&&a.pin)return a.pin(name);}catch(e){}
  try{if(w.BSC_ASSETS&&w.BSC_ASSETS.pin)return w.BSC_ASSETS.pin(name);}catch(e){}
  return 'brawlers/default.png';
 }
 function metricValue(item,key){return Number(item&&item[key])||0;}
 function buildList(source,key){
  var eligible=(source||[]).filter(function(item){
   return key==='banRate'?Number(item.banGames)>0:Number(item.picks)>0;
  });
  return classFiltered(eligible).map(function(item){
   var value=metricValue(item,key),x={
    name:item.brawler,picks:Number(item.picks)||0,wins:Number(item.wins)||0,games:Number(item.games)||0,
    pickRate:Number(item.pickRate)||0,winRate:Number(item.winRate)||0,banRate:Number(item.banRate)||0,
    value:value,tier:tierFor(value,key),cls:'',pin:pin(item.brawler)
   };
   try{x.cls=classApi()&&classApi().classOf?classApi().classOf(x.name):'';}catch(e){}
   return x;
  }).sort(function(a,b){return b.value-a.value||b.picks-a.picks||a.name.localeCompare(b.name);});
 }
 function metricButtons(){
  return Object.keys(metrics).map(function(key){
   return '<button type="button" class="bsc-tier-metric-btn '+(metric===key?'is-active':'')+'" data-bsc-tier-metric="'+key+'" aria-pressed="'+(metric===key?'true':'false')+'">'+esc(metrics[key].label)+'</button>';
  }).join('');
 }
 function renderContent(box,list){
  var config=metrics[metric],html='<header class="bsc-tier-header"><div><small>BSCINFOS / COMPETITIVE DATA</small><h2>TIER LIST · '+esc(config.label.toUpperCase())+'</h2><p>'+esc(config.desc)+' · Região '+esc(region())+' · '+list.length+' Brawlers</p></div><nav class="bsc-tier-metric-tabs" aria-label="Métrica da Tier List">'+metricButtons()+'</nav></header>';
  order.forEach(function(t){
   var group=list.filter(function(x){return x.tier===t;});
   html+='<section class="bsc-tier-row" style="--tier-color:'+colors[t]+'"><div class="bsc-tier-label"><strong>'+t+'</strong><small>'+tierRange(t,metric)+'</small></div><div class="bsc-tier-pins">'+
    (group.length?group.map(function(x){return '<article class="bsc-tier-brawler" title="'+esc(x.name)+' · '+x.value.toFixed(2)+'% '+esc(config.label)+'"><img src="'+esc(x.pin)+'" alt="'+esc(x.name)+'" loading="lazy" onerror="this.onerror=null;this.src=\'brawlers/default.png\'"><span>'+esc(x.name)+'</span><small>'+x.value.toFixed(2)+'% '+esc(config.short)+' · '+x.picks+' picks</small></article>';}).join(''):'<span class="bsc-tier-empty">Sem Brawlers nesta faixa.</span>')+
   '</div></section>';
  });
  box.innerHTML=html;
  box.querySelectorAll('[data-bsc-tier-metric]').forEach(function(btn){
   btn.addEventListener('click',function(){
    var next=this.getAttribute('data-bsc-tier-metric');if(!metrics[next]||next===metric)return;
    metric=next;render();
   });
  });
 }
 function render(){
  installClassFilter();
  var box=d.getElementById('bsc-tier-view');if(!box)return;
  var token=++renderToken,a=w.BSC_ANALYSIS_API;
  if(!a||typeof a.getMeta!=='function'){box.innerHTML='<p class="bsc-tier-loading">A API analítica ainda está inicializando.</p>';return;}
  box.innerHTML='<p class="bsc-tier-loading">Atualizando Tier List…</p>';
  var ready=typeof a.getMatcherinoBans==='function'?a.getMatcherinoBans({region:region()}).catch(function(){return [];}):Promise.resolve([]);
  ready.then(function(){
   if(token!==renderToken||!box.isConnected)return;
   var list=buildList(apiRows(),metric);
   if(!list.length){
    box.innerHTML='<p class="bsc-tier-loading">Não há partidas válidas para montar esta Tier List na região/filtros atuais.</p>';
    return;
   }
   renderContent(box,list);
  }).catch(function(error){
   console.error('[BSC TIER LIST]',error);
   if(token===renderToken&&box.isConnected)box.innerHTML='<p class="bsc-tier-loading">Não foi possível carregar os dados da Tier List.</p>';
  });
 }
 function ensureApi(done){
  var a=classApi();
  if(a&&a.load){Promise.resolve(a.load()).then(done);return;}
  var existing=d.querySelector('script[data-bsc-brawler-class]');
  if(existing){existing.addEventListener('load',function(){if(classApi())classApi().load().then(done);});return;}
  var s=d.createElement('script');s.src='bsc-brawler-class.js?v=20261220-class-data-fix3';s.dataset.bscBrawlerClass='1';
  s.onload=function(){if(classApi())classApi().load().then(done);};s.onerror=function(){var b=d.getElementById('bsc-tier-view');if(b)b.textContent='Não foi possível carregar o catálogo de Brawlers.';};d.head.appendChild(s);
 }
 function open(){
  var s=ensureScreen();d.querySelectorAll('.tela-secao').forEach(function(x){x.classList.remove('tela-ativa');x.classList.add('tela-oculta');});
  s.classList.remove('tela-oculta');s.classList.add('tela-ativa');
  // A navegação abre uma tela criada sob demanda; sempre renderizar após a API/classe ficar pronta.
  ensureApi(function(){installClassFilter();render();});
 }
 function installNav(){
  d.querySelectorAll('.side-current-region').forEach(function(section){
   if(section.querySelector('[data-screen="tierlist"]'))return;
   var meta=section.querySelector('[data-screen="meta"]');if(!meta)return;
   var a=d.createElement('a');a.href='#';a.className='side-nav-link side-screen-link';a.dataset.screen='tierlist';a.textContent='TIER LIST';
   a.addEventListener('click',function(e){e.preventDefault();open();var close=d.querySelector('.side-nav-close');if(close)close.click();});
   meta.insertAdjacentElement('afterend',a);
  });
 }
 function injectCss(){
  if(d.getElementById('bsc-tier-meta-css'))return;
  var l=d.createElement('link');l.id='bsc-tier-meta-css';l.rel='stylesheet';l.href='bsc-tier-meta.css?v=20261220-three-metrics1';d.head.appendChild(l);
 }
 function start(){
  injectCss();ensureScreen();installNav();
  ensureApi(function(){installClassFilter();render();if(typeof w.renderizarMeta==='function')w.renderizarMeta();});
  var n=0,t=setInterval(function(){installNav();if(++n>40)clearInterval(t);},500);
  d.addEventListener('bscinfos:nav-ready',installNav);
  w.addEventListener('bscinfos:data-ready',function(){var screen=d.getElementById('tela-tierlist');if(screen&&screen.classList.contains('tela-ativa'))render();});
  w.addEventListener('bscinfos:analytics-api-ready',function(){var screen=d.getElementById('tela-tierlist');if(screen&&screen.classList.contains('tela-ativa'))render();});
 }
 w.BSC_TIER_LIST={open:open,render:render};
 w.addEventListener('bscinfos:filters-applied',function(){var screen=d.getElementById('tela-tierlist');if(screen&&screen.classList.contains('tela-ativa'))render();});
 if(d.readyState==='loading')d.addEventListener('DOMContentLoaded',start);else start();
})(window,document);
