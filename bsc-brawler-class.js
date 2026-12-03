/* BSCinfos — BRAWLERS + CLASS
   Dados-base: catálogo BrawlAPI do repositório + CSVs públicos do jogo via BrawlAPI.
   Estatísticas de uso/counters: histórico filtrado que o app.js já disponibiliza.
*/
(function (w, d) {
  'use strict';
  if (w.__BSC_BRAWLER_CLASS__) return;
  w.__BSC_BRAWLER_CLASS__ = true;

  var API = 'https://api.brawlapi.com/game/';
  var CLASS_ICON = {
    'damage dealer': '⚔', 'tank': '🛡', 'assassin': '⚡',
    'support': '✚', 'controller': '◎', 'marksman': '🎯',
    'artillery': '☄'
  };
  var catalog = {}, classes = {}, chars = {}, skills = {}, ready = false;
  var dataPromise = null;
  var esc = function (v) {
    return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) {
      return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];
    });
  };
  var norm = function (v) { return String(v || '').toLowerCase().replace(/[^a-z0-9]/g, ''); };
  var arr = function (v) { return Array.isArray(v) ? v : (v && typeof v === 'object' ? Object.values(v) : []); };
  var className = function (b) { return (b && b.class && b.class.name) || 'Unclassified'; };
  var iconFor = function (c) { return CLASS_ICON[String(c || '').toLowerCase()] || '✦'; };
  var localAsset = function (name) { return 'brawlers/' + norm(name) + '.png'; };
  var fmt = function (v) {
    if (v == null || v === '') return '—';
    if (typeof v === 'number') return Number(v).toLocaleString('pt-BR');
    return String(v);
  };
  function normalizeRows(j) { return Array.isArray(j) ? j : (j && j.list ? j.list : Object.values(j || {})); }

  function loadJson(url) {
    return fetch(url, {cache:'force-cache'}).then(function (r) {
      if (!r.ok) throw new Error('HTTP ' + r.status + ' em ' + url);
      return r.json();
    });
  }
  function loadData() {
    if (dataPromise) return dataPromise;
    dataPromise = Promise.all([
      loadJson('brawlapi_brawlers.json').catch(function () { return loadJson('https://api.brawlapi.com/v1/brawlers'); }),
      loadJson(API + 'csv_logic/characters').catch(function () { return {}; }),
      loadJson(API + 'csv_logic/skills').catch(function () { return {}; }),
      loadJson(API + 'csv_logic/class_archetypes').catch(function () { return {}; })
    ]).then(function (res) {
      normalizeRows(res[0]).forEach(function (b) {
        if (!b || !b.name) return;
        catalog[norm(b.name)] = b;
        var c = className(b);
        if (!classes[c]) classes[c] = [];
        classes[c].push(b);
      });
      chars = res[1] || {};
      skills = res[2] || {};
      // A classe do catálogo BrawlAPI é a fonte primária; o CSV de arquétipos
      // é mantido para correspondências complementares quando disponível.
      ready = true;
      return true;
    }).catch(function (e) {
      console.warn('[BSC CLASS] Não foi possível carregar os dados do jogo:', e);
      ready = true;
      return false;
    });
    return dataPromise;
  }

  function rowForCharacter(b) {
    var keys = Object.keys(chars || {});
    var wanted = [b.name, b.hash, b.path, b.fankit].filter(Boolean).map(norm);
    for (var i = 0;i<keys.length;i++) {
      var row = chars[keys[i]];
      if (!row) continue;
      var candidates = [keys[i], row.Name, row.name, row.FileName, row.DefaultSkin].filter(Boolean).map(norm);
      if (wanted.some(function (x) { return candidates.indexOf(x) >= 0; })) return row;
    }
    return null;
  }
  function skillFor(id) {
    if (!id) return null;
    var values = Object.values(skills || {});
    for (var i=0;i<values.length;i++) {
      var x = values[i];
      if (x && (String(x.id) === String(id) || String(x.Name || '') === String(id))) return x;
    }
    return null;
  }
  function statValue(row, names) {
    if (!row) return null;
    for (var i=0;i<names.length;i++) if (row[names[i]] != null && row[names[i]] !== '') return row[names[i]];
    return null;
  }
  function getStats(b) {
    var row = rowForCharacter(b);
    var weapon = row && skillFor(row.WeaponSkill);
    var stats = {
      hp: statValue(row, ['Hitpoints','Health','HP']),
      damage: statValue(row, ['AutoAttackDamage','Damage','DamagePerAttack']),
      range: statValue(row, ['AutoAttackRange','AttackRange','Range']),
      reload: statValue(weapon, ['RechargeTime','ReloadTime','ReloadTimeMs']) ||
              statValue(row, ['AutoAttackSpeedMs']),
      speed: statValue(row, ['Speed','MovementSpeed'])
    };
    return {row:row, weapon:weapon, stats:stats};
  }
  function statLabel(k, v) {
    if (v == null || v === '') return 'Não disponível';
    var n = Number(v);
    if (!Number.isNaN(n) && k === 'speed') return fmt(n) + ' (unidade do arquivo do jogo)';
    if (!Number.isNaN(n) && k === 'range') return fmt(n) + ' (unidade do arquivo do jogo)';
    if (!Number.isNaN(n) && k === 'reload' && n > 10) return (n/1000).toFixed(2).replace('.', ',') + ' s';
    return fmt(v);
  }
  function renderAbility(title, list) {
    var items = (list || []).filter(function (x) { return x && x.name; });
    return '<section class="bscbc-card"><h3>' + title + '</h3>' +
      (items.length ? items.map(function (x) {
        return '<div class="bscbc-ability"><img src="' + esc(x.imageUrl || '') + '" alt="" loading="lazy" onerror="this.style.display=\'none\'">' +
          '<div><strong>' + esc(x.name) + '</strong><p>' + esc(x.description || 'Descrição não disponível.') + '</p></div></div>';
      }).join('') : '<p class="bscbc-muted">Sem dados disponíveis.</p>') + '</section>';
  }
  function brawlerCard(name, sub) {
    var b = catalog[norm(name)];
    var image = b ? (b.imageUrl2 || b.imageUrl || localAsset(name)) : localAsset(name);
    return '<div class="bscbc-mini"><img src="' + esc(image) + '" alt="" loading="lazy" onerror="this.src=\'' + esc(localAsset(name)) + '\'">' +
      '<span>' + esc(name) + '</span>' + (sub ? '<small>' + esc(sub) + '</small>' : '') + '</div>';
  }
  function classOf(name) { var b = catalog[norm(name)]; return b ? className(b) : 'Unclassified'; }

  function addClassBadgeToSidebar() {
    var list = d.getElementById('lista-brawlers-sidebar');
    if (!list) return;
    Array.prototype.forEach.call(list.querySelectorAll('.sidebar-item'), function (item) {
      if (item.querySelector('.bscbc-sidebar-class')) return;
      var span = item.querySelector('span');
      if (!span) return;
      var b = catalog[norm(span.textContent)];
      if (!b) return;
      var badge = d.createElement('small');
      badge.className = 'bscbc-sidebar-class';
      badge.textContent = iconFor(className(b)) + ' ' + className(b);
      item.appendChild(badge);
    });
  }

  function currentRows() {
    return w.dadosRawFiltradosAvancados || w.dadosFiltrados || [];
  }
  function aggregate(rows) {
    var bStats = {}, teamStats = {}, mapStats = {}, modeStats = {}, classVs = {};
    var matchSeen = {};
    rows.forEach(function (r) {
      var name = String(r.pick || '').trim();
      if (!name) return;
      var b = catalog[norm(name)];
      if (!b) return;
      var cls = className(b), win = parseInt(r.win,10) === 1;
      var bs = bStats[name] || (bStats[name] = {p:0,w:0,cls:cls});
      bs.p++; if (win) bs.w++;
      if (r.id_time) {
        var tk = cls + '|' + r.id_time;
        var ts = teamStats[tk] || (teamStats[tk] = {name:r.nome_time || r.id_time,cls:cls,p:0});
        ts.p++;
      }
      var mk = String(r.id_partida || '') + '|' + String(r.mapa || '');
      if (r.mapa && !matchSeen[mk]) { matchSeen[mk]=1; mapStats[cls+'|'+r.mapa]=(mapStats[cls+'|'+r.mapa]||0)+1; }
      if (r.modo) modeStats[cls+'|'+r.modo]=(modeStats[cls+'|'+r.modo]||0)+1;
      var id = String(r.id_partida || '');
      if (id) {
        var key = id + '|' + cls;
        if (!classVs[key]) classVs[key] = {cls:cls, opposing:{}, wins:0, total:0};
        classVs[key].total++; if (win) classVs[key].wins++;
      }
    });
    // Confrontos entre classes: usa o resultado por time quando existe.
    var byMatch = {};
    rows.forEach(function (r) {
      var id=String(r.id_partida||''), name=String(r.pick||'').trim(), b=catalog[norm(name)];
      if (!id || !b) return;
      var c=className(b), t=String(r.id_time||'');
      if (!byMatch[id]) byMatch[id]={teams:{}};
      var side=byMatch[id].teams[t] || (byMatch[id].teams[t]={classes:{},win:parseInt(r.win,10)===1});
      side.classes[c]=(side.classes[c]||0)+1;
    });
    var classMatchups={};
    Object.keys(byMatch).forEach(function(id){
      var sides=Object.values(byMatch[id].teams); if(sides.length!==2)return;
      sides.forEach(function(a,i){
        var enemy=sides[1-i];
        Object.keys(a.classes).forEach(function(c){
          Object.keys(enemy.classes).forEach(function(ec){
            if(c===ec)return;
            var k=c+'|'+ec, v=classMatchups[k]||(classMatchups[k]={wins:0,total:0});
            v.total++; if(a.win)v.wins++;
          });
        });
      });
    });
    return {bStats:bStats,teamStats:teamStats,mapStats:mapStats,modeStats:modeStats,classMatchups:classMatchups};
  }
  function rankBrawlers(stats, cls, desc) {
    return Object.keys(stats.bStats).filter(function(n){return stats.bStats[n].cls===cls;})
      .sort(function(a,b){return desc ? stats.bStats[b].p-stats.bStats[a].p : stats.bStats[a].p-stats.bStats[b].p;});
  }
  function classExamples(stats, cls, against) {
    var entries=Object.keys(stats.classMatchups).map(function(k){var p=k.split('|');return {a:p[0],b:p[1],v:stats.classMatchups[k]};})
      .filter(function(x){return against ? x.b===cls : x.a===cls;})
      .sort(function(x,y){
        var ax=x.v.total ? x.v.wins/x.v.total : 0, ay=y.v.total ? y.v.wins/y.v.total : 0;
        return against ? ay-ax : ay-ax;
      });
    var target=entries[0]; if(!target)return '<p class="bscbc-muted">Amostra insuficiente.</p>';
    var sourceClass=against?target.a:target.b;
    var examples=rankBrawlers(stats,sourceClass,true).slice(0,3);
    return '<p><strong>'+(against?'É counterada por':'Tem vantagem contra')+' '+esc(sourceClass)+'</strong></p><div class="bscbc-minirow">'+
      examples.map(function(n){return brawlerCard(n, (stats.bStats[n].p||0)+' picks');}).join('')+'</div>';
  }
  function classSection(stats) {
    var names=Object.keys(classes).sort();
    var html='<div class="bscbc-class-grid">';
    names.forEach(function(cls){
      var top=rankBrawlers(stats,cls,true).slice(0,5);
      var teams=Object.keys(stats.teamStats).map(function(k){return stats.teamStats[k];}).filter(function(t){return t.cls===cls;})
        .sort(function(a,b){return b.p-a.p;});
      var maps=Object.keys(stats.mapStats).filter(function(k){return k.indexOf(cls+'|')===0;})
        .map(function(k){return {n:k.split('|').slice(1).join('|'),v:stats.mapStats[k]};}).sort(function(a,b){return b.v-a.v;});
      var modes=Object.keys(stats.modeStats).filter(function(k){return k.indexOf(cls+'|')===0;})
        .map(function(k){return {n:k.split('|').slice(1).join('|'),v:stats.modeStats[k]};}).sort(function(a,b){return b.v-a.v;});
      html+='<article class="bscbc-class-card"><header><span class="bscbc-class-icon">'+iconFor(cls)+'</span><div><h3>'+esc(cls)+'</h3><small>'+top.length+' Brawlers com dados no filtro</small></div></header>'+
        '<h4>Top 5 Brawlers</h4><div class="bscbc-minirow">'+(top.length?top.map(function(n){return brawlerCard(n,stats.bStats[n].p+' picks');}).join(''):'<p class="bscbc-muted">Sem partidas no filtro.</p>')+'</div>'+
        '<h4>Times que mais usam</h4><p>'+ (teams.slice(0,3).map(function(t){return esc(t.name)+' ('+t.p+')';}).join(' · ')||'Sem dados')+'</p>'+
        '<h4>Times que menos usam</h4><p>'+ (teams.slice(-3).reverse().map(function(t){return esc(t.name)+' ('+t.p+')';}).join(' · ')||'Sem dados')+'</p>'+
        '<div class="bscbc-two"><div><h4>Mapas mais usados</h4><p>'+maps.slice(0,3).map(function(x){return esc(x.n)+' ('+x.v+')';}).join('<br>')+'</p></div><div><h4>Mapas menos usados</h4><p>'+maps.slice(-3).reverse().map(function(x){return esc(x.n)+' ('+x.v+')';}).join('<br>')+'</p></div></div>'+
        '<h4>Modos por uso</h4><p>'+ (modes.map(function(x,i){return (i+1)+'. '+esc(x.n)+' ('+x.v+')';}).join(' · ')||'Sem dados')+'</p>'+
        '<h4>Matchups entre classes</h4>'+classExamples(stats,cls,false)+classExamples(stats,cls,true)+'</article>';
    });
    return html+'</div>';
  }
  function renderClassPage() {
    var box=d.getElementById('bsc-class-view'); if(!box)return;
    var stats=aggregate(currentRows());
    box.innerHTML='<div class="bscbc-intro"><h2>CLASS ANALYSIS</h2><p>Estatísticas calculadas com as partidas e filtros ativos. Resultados dependem do volume de partidas disponível.</p></div>'+classSection(stats);
  }
  function renderBrawlerExtras(name) {
    var b=catalog[norm(name)], panel=d.getElementById('painel-info-brawler');
    if(!b||!panel)return;
    var existing=panel.querySelector('.bscbc-details');
    if(existing && existing.dataset.brawler===norm(name)) return;
    if(existing)existing.remove();
    var info=getStats(b), s=info.stats;
    var statsHtml=[['HP',s.hp,'hp'],['Damage',s.damage,'damage'],['Attack Range',s.range,'range'],['Reload Speed',s.reload,'reload'],['Movement Speed',s.speed,'speed']]
      .map(function(x){return '<div class="bscbc-stat"><small>'+x[0]+'</small><strong>'+statLabel(x[2],x[1])+'</strong></div>';}).join('');
    var cls=className(b);
    var all=aggregate(currentRows()), examples=classExamples(all,cls,false)+classExamples(all,cls,true);
    var detail=d.createElement('div'); detail.className='bscbc-details';
    detail.dataset.brawler=norm(name);
    var profile=panel.querySelector('.brawler-profile-header');
    if(profile){
      var title=profile.querySelector('h2');
      if(title && !title.querySelector('.bscbc-title-class')){
        var badge=d.createElement('span');badge.className='bscbc-title-class';
        badge.innerHTML='<span class="bscbc-class-icon">'+iconFor(cls)+'</span><small>'+esc(cls)+'</small>';
        title.appendChild(badge);
      }
    }
    detail.innerHTML='<div class="bscbc-heading"><div><span class="bscbc-class-icon">'+iconFor(cls)+'</span><strong>'+esc(cls)+'</strong></div><small>Dados do jogo · CSV BrawlAPI</small></div>'+
      '<div class="bscbc-stats">'+statsHtml+'</div>'+
      '<div class="bscbc-two">'+renderAbility('GADGETS',b.gadgets)+renderAbility('STAR POWERS',b.starPowers)+'</div>'+
      '<section class="bscbc-card"><h3>CLASSES: MATCHUPS</h3>'+examples+'</section>'+
      '<section class="bscbc-card"><h3>GEARS MAIS USADAS</h3><p class="bscbc-muted">Não há endpoint público estável identificado para consultar a frequência de uso por Brawler. Os dados de Gears não serão estimados.</p></section>';
    panel.appendChild(detail);
  }
  function addClassNavigation() {
    var menu=d.getElementById('sa-menu-btn'), dropdown=menu&&menu.parentElement&&menu.parentElement.querySelector('.dropdown-content');
    if(dropdown&&!dropdown.querySelector('[data-bsc-class-link]')){
      var a=d.createElement('a');a.href='#';a.dataset.bscClassLink='1';a.textContent='Class';
      a.addEventListener('click',function(e){e.preventDefault();w.mudarTela('class');});
      dropdown.appendChild(a);
    }
    if(!d.getElementById('tela-class')){
      var main=d.querySelector('.main-container');
      if(!main)return;
      var section=d.createElement('section');section.id='tela-class';section.className='tela-secao tela-oculta';
      section.innerHTML='<div id="bsc-class-view"><div class="bscbc-loading">Carregando dados de classes...</div></div>';
      main.appendChild(section);
    }
    var old=w.mudarTela;
    if(typeof old==='function'&&!old.__bscClassWrapped){
      var wrapped=function(tela){
        if(tela==='class'){
          d.querySelectorAll('.tela-secao').forEach(function(x){x.classList.remove('tela-ativa');x.classList.add('tela-oculta');});
          var target=d.getElementById('tela-class');if(target){target.classList.remove('tela-oculta');target.classList.add('tela-ativa');}
          if(menu)menu.textContent='ALL ▼ (CLASS)';
          renderClassPage();return;
        }
        return old.apply(this,arguments);
      };
      wrapped.__bscClassWrapped=true;w.mudarTela=wrapped;
    }
  }
  function injectCss() {
    if(d.getElementById('bscbc-css'))return;
    var link=d.createElement('link');link.id='bscbc-css';link.rel='stylesheet';link.href='bsc-brawler-class.css?v=20261202';d.head.appendChild(link);
  }
  function start() {
    injectCss();
    loadData().then(function(){
      addClassNavigation();addClassBadgeToSidebar();
      if(w.brawlerSelecionado)renderBrawlerExtras(w.brawlerSelecionado);
      var panel=d.getElementById('painel-info-brawler');
      if(panel){
        new MutationObserver(function(){
          var h=panel.querySelector('.brawler-profile-header h2');
          if(h&&h.textContent)renderBrawlerExtras(h.textContent.trim());
        }).observe(panel,{childList:true,subtree:true});
      }
      var side=d.getElementById('lista-brawlers-sidebar');
      if(side)new MutationObserver(addClassBadgeToSidebar).observe(side,{childList:true,subtree:true});
      var classView=d.getElementById('tela-class');
      if(classView)new MutationObserver(function(){if(classView.classList.contains('tela-ativa'))renderClassPage();}).observe(classView,{attributes:true,attributeFilter:['class']});
      d.addEventListener('bsc:filters-updated',function(){renderClassPage();});
    });
  }
  w.BSC_BRAWLER_CLASS={load:loadData,renderClass:renderClassPage,renderBrawler:renderBrawlerExtras};
  if(d.readyState==='loading')d.addEventListener('DOMContentLoaded',start);else start();
})(window,document);
