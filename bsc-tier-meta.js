/* BSCinfos — META por classe + Tier List regional por WR de ALL MODES. */
(function(w,d){
  'use strict';
  var esc=function(v){return String(v==null?'':v).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});};
  var norm=function(v){return String(v||'').toLowerCase().replace(/[^a-z0-9]/g,'');};
  var tierOrder=['S','A','B','C','D','E'];
  var tierColors={S:'#073b8c',A:'#0756ad',B:'#0876c9',C:'#2699e3',D:'#63b9ed',E:'#a8dcfa'};
  var selectedClass='';
  function api(){return w.BSC_BRAWLER_CLASS;}
  function rowsForMeta(){return Array.isArray(w.dadosRawFiltradosAvancados)?w.dadosRawFiltradosAvancados:(Array.isArray(w.dadosFiltrados)?w.dadosFiltrados:[]);}
  function rowsForTier(){
    var rows=Array.isArray(w.BSC_ALL_RAW_ROWS)?w.BSC_ALL_RAW_ROWS:(Array.isArray(w.dadosRawFiltradosAvancados)?w.dadosRawFiltradosAvancados:[]);
    if(w.BSC_REGION&&typeof w.BSC_REGION.includesRow==='function')rows=rows.filter(function(r){return w.BSC_REGION.includesRow(r);});
    return rows;
  }
  function className(name){try{return api()&&api().classOf?api().classOf(name):'';}catch(e){return '';} }
  function pin(name){try{return api()&&api().pin?api().pin(name):'';}catch(e){return '';} }
  function icon(cls){try{return api()&&api().classIconMarkup?api().classIconMarkup(cls):'<span class="bsc-class-emoji">◆</span>';}catch(e){return '<span class="bsc-class-emoji">◆</span>';}}
  function ensureTierScreen(){
    var screen=d.getElementById('tela-tierlist');
    if(!screen){
      screen=d.createElement('section');screen.id='tela-tierlist';screen.className='tela-secao tela-oculta';
      screen.innerHTML='<div id="bsc-tier-view"><div class="bsc-tier-loading">Carregando Tier List...</div></div>';
      var meta=d.getElementById('tela-meta');if(meta&&meta.parentNode)meta.parentNode.insertBefore(screen,meta.nextSibling);
      else {var main=d.querySelector('.main-container');if(main)main.appendChild(screen);}
    }
    return screen;
  }
  function openTierList(){
    var screen=ensureTierScreen();
    d.querySelectorAll('.tela-secao').forEach(function(x){x.classList.remove('tela-ativa');x.classList.add('tela-oculta');});
    screen.classList.remove('tela-oculta');screen.classList.add('tela-ativa');
    var menu=d.getElementById('sa-menu-btn');if(menu)menu.textContent=String(w.REGIAO_ATUAL||'SA').toUpperCase()+' ▼ (TIER LIST)';
    ensureClassApi(renderTier);
  }
  function tierRows(){
    var rows=rowsForTier(), games={}, displayNames={};
    rows.forEach(function(r){
      var id=String(r.id_partida||''),name=String(r.pick||'').trim(),key=norm(name);
      if(!id||!name||key==='buzzlightyear')return;
      displayNames[key]=name;
      var unique=id+'|'+key;if(games[unique])return;games[unique]=1;
    });
    var totals={};
    Object.keys(games).forEach(function(key){
      var nameKey=key.slice(key.indexOf('|')+1),display=displayNames[nameKey];
      if(!display)return;
      var item=totals[nameKey]||(totals[nameKey]={name:display,games:0,wins:0});
      item.games++;
    });
    var winSeen={};
    rows.forEach(function(r){
      var id=String(r.id_partida||''),name=String(r.pick||'').trim(),key=norm(name),unique=id+'|'+key;
      if(!id||!name||winSeen[unique]||!totals[key])return;
      winSeen[unique]=1;if(parseInt(r.win,10)===1)totals[key].wins++;
    });
    var totalGames=Object.keys(totals).reduce(function(n,k){return n+totals[k].games;},0);
    return Object.keys(totals).map(function(k){
      var x=totals[k];x.wr=x.games?x.wins/x.games*100:0;x.pr=totalGames?x.games/totalGames*100:0;x.cls=className(x.name);x.pin=pin(x.name);return x;
    }).filter(function(x){return x.cls;}).sort(function(a,b){return b.wr-a.wr||b.games-a.games;});
  }
  function ensureClassApi(done){
    if(api()&&api().load){Promise.resolve(api().load()).then(done);return;}
    var existing=d.querySelector('script[data-bsc-brawler-class]');
    if(existing){existing.addEventListener('load',function(){if(api())api().load().then(done);});return;}
    var script=d.createElement('script');script.src='bsc-brawler-class.js?v=20261204-class-tier3';script.dataset.bscBrawlerClass='1';
    script.onload=function(){if(api())api().load().then(done);};
    script.onerror=function(){var box=d.getElementById('bsc-tier-view');if(box)box.textContent='Não foi possível carregar o catálogo de Brawlers.';};
    d.head.appendChild(script);
  }
  function renderTier(){
    var box=d.getElementById('bsc-tier-view');if(!box)return;
    if(!api()||!api().brawlers){box.innerHTML='<p class="bsc-tier-loading">Carregando catálogo de Brawlers...</p>';return;}
    var list=tierRows();
    if(!list.length){box.innerHTML='<p class="bsc-tier-loading">Ainda não há dados regionais suficientes.</p>';return;}
    var html='<header class="bsc-tier-header"><h2>BRAWL STARS TIER LIST</h2><p>Ordenação pela WR% de ALL MODES · Região '+esc(w.REGIAO_ATUAL||'SA')+' · cada Brawler/GAME conta uma vez</p></header>';
    tierOrder.forEach(function(tier,index){
      var start=Math.floor(index*list.length/6),end=Math.floor((index+1)*list.length/6);
      var group=list.slice(start,end);
      html+='<section class="bsc-tier-row" style="--tier-color:'+tierColors[tier]+'"><div class="bsc-tier-label">'+tier+'</div><div class="bsc-tier-pins">'+
        (group.length?group.map(function(x){return '<article class="bsc-tier-brawler" title="'+esc(x.name)+' · '+x.wr.toFixed(1)+'% WR · '+x.pr.toFixed(2)+'% pick rate"><img src="'+esc(x.pin||'brawlers/default.png')+'" alt="'+esc(x.name)+'" loading="lazy" onerror="this.onerror=null;this.src=\'brawlers/default.png\'"><span>'+esc(x.name)+'</span><small>'+x.wr.toFixed(1)+'% WR · '+x.pr.toFixed(2)+'% PR</small></article>';}).join(''):'<span class="bsc-tier-empty">Sem Brawlers nesta faixa.</span>')+
        '</div></section>';
    });
    box.innerHTML=html;
  }
  function renderMetaClass(){
    var host=d.getElementById('conteudo-meta');if(!host||!api()||!api().brawlers)return;
    var old=d.getElementById('bsc-meta-class-panel');if(old)old.remove();
    var classes={};
    rowsForMeta().forEach(function(r){var name=String(r.pick||'').trim();if(!name||norm(name)==='buzzlightyear')return;var cls=className(name);if(cls)classes[cls]=1;});
    var names=Object.keys(classes).sort();
    if(!names.length)return;
    if(!selectedClass||!classes[selectedClass])selectedClass=names[0];
    var rows=rowsForMeta(),stats={},all={p:0,w:0};
    rows.forEach(function(r){
      var name=String(r.pick||'').trim();if(!name||className(name)!==selectedClass)return;
      var map=String(r.mapa||'Mapa não identificado'),x=stats[map]||(stats[map]={p:0,w:0});
      x.p++;if(parseInt(r.win,10)===1)x.w++;
      all.p++;if(parseInt(r.win,10)===1)all.w++;
    });
    var panel=d.createElement('section');panel.id='bsc-meta-class-panel';panel.className='bsc-meta-class-panel';
    panel.innerHTML='<div class="bsc-meta-class-head"><div><h3>ANÁLISE POR CLASSE</h3><p>Escolha uma classe para consultar picks gerais e por mapa</p></div><label>Classe <select id="bsc-meta-class-select">'+names.map(function(n){return '<option value="'+esc(n)+'" '+(n===selectedClass?'selected':'')+'>'+esc(n)+'</option>';}).join('')+'</select></label></div>'+
      '<div class="bsc-meta-class-kpi">'+icon(selectedClass)+'<strong>'+esc(selectedClass)+'</strong><span>'+all.p.toLocaleString('pt-BR')+' picks</span><b>'+(all.p?(all.w/all.p*100).toFixed(1):'0.0')+'% WR</b></div>'+
      '<div class="bsc-meta-class-maps">'+Object.keys(stats).sort(function(a,b){return stats[b].p-stats[a].p;}).map(function(map){var x=stats[map];return '<article><strong>'+esc(map)+'</strong><span>'+x.p+' picks</span><b>'+ (x.w/x.p*100).toFixed(1)+'% WR</b></article>';}).join('')+'</div>';
    host.appendChild(panel);
    panel.querySelector('select').addEventListener('change',function(){selectedClass=this.value;renderMetaClass();});
  }
  function installNav(){
    var sections=d.querySelectorAll('.side-current-region');
    sections.forEach(function(section){
      if(section.querySelector('[data-screen="tierlist"]'))return;
      var meta=section.querySelector('[data-screen="meta"]');if(!meta)return;
      var a=d.createElement('a');a.href='#';a.className='side-nav-link side-screen-link';a.dataset.screen='tierlist';a.textContent='TIER LIST';
      a.addEventListener('click',function(e){e.preventDefault();openTierList();var close=d.querySelector('.side-nav-close');if(close)close.click();});
      meta.insertAdjacentElement('afterend',a);
    });
  }
  function wrapRefresh(){
    if(typeof w.processarDadosGlobais==='function'&&!w.processarDadosGlobais.__bscTierWrapped){
      var original=w.processarDadosGlobais;
      var wrapped=function(){var result=original.apply(this,arguments);setTimeout(function(){renderMetaClass();renderTier();},0);return result;};
      wrapped.__bscTierWrapped=true;w.processarDadosGlobais=wrapped;
    }
  }
  function injectCss(){
    if(d.getElementById('bsc-tier-meta-css'))return;
    var link=d.createElement('link');link.id='bsc-tier-meta-css';link.rel='stylesheet';link.href='bsc-tier-meta.css?v=20261204-tier3';d.head.appendChild(link);
  }
  function start(){
    injectCss();ensureTierScreen();installNav();wrapRefresh();
    ensureClassApi(function(){renderMetaClass();renderTier();});
    var wait=0,timer=setInterval(function(){
      wait++;installNav();wrapRefresh();
      if(wait>40){clearInterval(timer);}
    },500);
    d.addEventListener('bscinfos:nav-ready',installNav);
  }
  w.BSC_TIER_LIST={open:openTierList,render:renderTier,renderMeta:renderMetaClass};
  if(d.readyState==='loading')d.addEventListener('DOMContentLoaded',start);else start();
})(window,document);
