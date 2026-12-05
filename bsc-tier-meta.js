/* BSCinfos — Tier List regional por PickRate de ALL MODES. */
(function(w,d){
 'use strict';
 var esc=function(v){return String(v==null?'':v).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});};
 var norm=function(v){return String(v||'').toLowerCase().replace(/[^a-z0-9]/g,'');};
 var order=['S','A','B','C','D','E'];
 var colors={S:'#073b8c',A:'#0756ad',B:'#0876c9',C:'#2699e3',D:'#63b9ed',E:'#a8dcfa'};
 function api(){return w.BSC_BRAWLER_CLASS;}
 function rows(){
  var data=Array.isArray(w.BSC_ALL_FILTERED_ROWS)?w.BSC_ALL_FILTERED_ROWS:(Array.isArray(w.BSC_ALL_RAW_ROWS)?w.BSC_ALL_RAW_ROWS:[]);
  if(w.BSC_REGION&&typeof w.BSC_REGION.includesRow==='function')data=data.filter(function(r){return w.BSC_REGION.includesRow(r);});
  if(w.BSC_FILTROS&&typeof w.BSC_FILTROS.ids==='function'){
   var allowed=w.BSC_FILTROS.ids();
   if(allowed instanceof Set)data=data.filter(function(r){return allowed.has(r.id_partida);});
  }
  return data;
 }
 function classOf(name){try{return api()&&api().classOf?api().classOf(name):'';}catch(e){return '';}}
 function pin(name){try{return api()&&api().pin?api().pin(name):'';}catch(e){return '';}}
 function tierFor(pr){
  var value=Number(pr.toFixed(1));
  if(value>=2.5)return 'S';
  if(value>=1.8)return 'A';
  if(value>=1.3)return 'B';
  if(value>=0.8)return 'C';
  if(value>=0.4)return 'D';
  return 'E';
 }
 function ensureScreen(){
  var s=d.getElementById('tela-tierlist');
  if(!s){s=d.createElement('section');s.id='tela-tierlist';s.className='tela-secao tela-oculta';s.innerHTML='<div id="bsc-tier-view"></div>';
   var meta=d.getElementById('tela-meta');if(meta&&meta.parentNode)meta.parentNode.insertBefore(s,meta.nextSibling);else{var main=d.querySelector('.main-container');if(main)main.appendChild(s);}
  }return s;
 }
 function tierRows(){
  var source=rows(),seen={},totals={},total=0;
  source.forEach(function(r,i){
   var id=String(r.id_partida||''),name=String(r.pick||'').trim(),key=norm(name);
   if(!id||!name||key==='buzzlightyear')return;
   var player=String(r.player_tag||r.tag_jogador||r.id_jogador||'');
   var unique=id+'|'+player+'|'+key;
   if(player&&seen[unique])return;
   if(player)seen[unique]=1;
   var x=totals[key]||(totals[key]={name:name,picks:0,wins:0});
   x.picks++;if(parseInt(r.win,10)===1)x.wins++;total++;
  });
  return Object.keys(totals).map(function(k){
   var x=totals[k];x.pr=total?x.picks/total*100:0;x.wr=x.picks?x.wins/x.picks*100:0;x.tier=tierFor(x.pr);x.cls=classOf(x.name);x.pin=pin(x.name);return x;
  }).filter(function(x){
   var selected=String(w.BSC_META_CLASS_FILTER||'all');
   return x.cls && (selected==='all' || x.cls===selected);
  }).sort(function(a,b){return b.pr-a.pr||b.picks-a.picks;});
 }
 function installClassFilter(){
  var sel=d.getElementById('bsc-f-class'),icon=d.getElementById('bsc-f-class-icon');
  if(!sel||!api()||!api().brawlers)return;
  var names=Array.from(new Set(api().brawlers().map(function(b){return b&&b.class&&b.class.name;}).filter(Boolean))).sort();
  var selected=String(w.BSC_META_CLASS_FILTER||'all');
  sel.innerHTML='<option value="all">Todas as classes</option>'+names.map(function(name){return '<option value="'+esc(name)+'">'+esc(name)+'</option>';}).join('');
  if(selected!=='all'&&names.indexOf(selected)<0)selected='all';
  w.BSC_META_CLASS_FILTER=selected;sel.value=selected;
  if(icon)icon.innerHTML=selected!=='all'&&api().classIconMarkup?api().classIconMarkup(selected):'';
  if(!sel.dataset.bscIconListener){
   sel.addEventListener('change',function(){
    w.BSC_META_CLASS_FILTER=this.value||'all';
    if(icon)icon.innerHTML=this.value!=='all'&&api().classIconMarkup?api().classIconMarkup(this.value):'';
    render();
   });
   sel.dataset.bscIconListener='1';
  }
 }
 function render(){
  installClassFilter();
  var box=d.getElementById('bsc-tier-view');if(!box)return;
  if(!api()||!api().brawlers){box.innerHTML='<p class="bsc-tier-loading">Carregando catálogo de Brawlers...</p>';return;}
  var list=tierRows();
  if(!list.length){box.innerHTML='<p class="bsc-tier-loading">Ainda não há dados regionais suficientes.</p>';return;}
  var html='<header class="bsc-tier-header"><h2>BRAWL STARS TIER LIST</h2><p>PickRate de ALL MODES · Região '+esc(w.REGIAO_ATUAL||'SA')+' · PickRate = picks do Brawler ÷ total de picks</p></header>';
  order.forEach(function(t){
   var group=list.filter(function(x){return x.tier===t;});
   var ranges={S:'100% – 2,5%',A:'2,4% – 1,8%',B:'1,7% – 1,3%',C:'1,2% – 0,8%',D:'0,7% – 0,4%',E:'0,3% – 0%'};
   html+='<section class="bsc-tier-row" style="--tier-color:'+colors[t]+'"><div class="bsc-tier-label"><strong>'+t+'</strong><small>'+ranges[t]+'</small></div><div class="bsc-tier-pins">'+
    (group.length?group.map(function(x){return '<article class="bsc-tier-brawler" title="'+esc(x.name)+' · '+x.pr.toFixed(2)+'% PickRate · '+x.wr.toFixed(1)+'% WR"><img src="'+esc(x.pin||'brawlers/default.png')+'" alt="'+esc(x.name)+'" loading="lazy" onerror="this.onerror=null;this.src=\'brawlers/default.png\'"><span>'+esc(x.name)+'</span><small>'+x.pr.toFixed(2)+'% PR · '+x.picks+' picks</small></article>';}).join(''):'<span class="bsc-tier-empty">Sem Brawlers nesta faixa.</span>')+
   '</div></section>';
  });
  box.innerHTML=html;
 }
 function ensureApi(done){
  if(api()&&api().load){Promise.resolve(api().load()).then(done);return;}
  var existing=d.querySelector('script[data-bsc-brawler-class]');
  if(existing){existing.addEventListener('load',function(){if(api())api().load().then(done);});return;}
  var s=d.createElement('script');s.src='bsc-brawler-class.js?v=20261205-brawler-usage-players5';s.dataset.bscBrawlerClass='1';s.onload=function(){if(api())api().load().then(done);};s.onerror=function(){var b=d.getElementById('bsc-tier-view');if(b)b.textContent='Não foi possível carregar o catálogo de Brawlers.';};d.head.appendChild(s);
 }
 function open(){
  var s=ensureScreen();d.querySelectorAll('.tela-secao').forEach(function(x){x.classList.remove('tela-ativa');x.classList.add('tela-oculta');});
  s.classList.remove('tela-oculta');s.classList.add('tela-ativa');ensureApi(function(){installClassFilter();render();});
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
 function injectCss(){if(d.getElementById('bsc-tier-meta-css'))return;var l=d.createElement('link');l.id='bsc-tier-meta-css';l.rel='stylesheet';l.href='bsc-tier-meta.css?v=20261204-tier-pickrate2';d.head.appendChild(l);}
 function start(){
  injectCss();ensureScreen();installNav();ensureApi(function(){installClassFilter();render();if(typeof w.renderizarMeta==='function')w.renderizarMeta();});
  var n=0,t=setInterval(function(){installNav();if(++n>40)clearInterval(t);},500);
  d.addEventListener('bscinfos:nav-ready',installNav);
 }
 w.BSC_TIER_LIST={open:open,render:render};
 w.addEventListener('bscinfos:filters-applied',function(){var screen=d.getElementById('tela-tierlist');if(screen&&screen.classList.contains('tela-ativa'))render();});
 if(d.readyState==='loading')d.addEventListener('DOMContentLoaded',start);else start();
})(window,document);
