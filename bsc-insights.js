/* Painéis de análise (números reais calculados dos dados filtrados) no topo de META, BRAWLER, MAPS, TEAMS e BATTLELOG.
   Respeita todos os filtros do painel lateral porque recebe as mesmas linhas que as tabelas. */
(function (w, d) {
  'use strict';
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var norm = function (s) { return String(s == null ? '' : s).toLowerCase().replace(/[^a-z0-9]/g, ''); };
  var MODO = { bounty: 'Bounty', brawlball: 'Brawl Ball', gemgrab: 'Gem Grab', hotzone: 'Hot Zone', heist: 'Heist', knockout: 'Knockout' };
  var desconhecido = function (id, nome) { return /^OPONENTE_|^UNK/i.test(id || '') || /^unknow\b/i.test(nome || ''); };
  var pct = function (a, b) { return b ? (a / b * 100) : 0; };
  var fmt = function (n) { return Number(n).toLocaleString(w.BSC_I18N ? w.BSC_I18N.locale() : 'pt-BR'); };

  // Um GAME pode conter vários id_partida (um por set da MD3/MD5).
  // id_players identifica os seis participantes do confronto; a data e o tipo
  // evitam juntar jogos diferentes disputados em dias/tipos distintos.
  function gameKey(row) {
    var roster=String(row.id_players||'').trim();
    if(roster) {
      roster=roster.split(/[;,|]/).map(function(x){return x.trim().toUpperCase();}).filter(Boolean).sort().join('|');
      var rawDate=String(row.data_adicao||'').trim();
      var br=rawDate.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/);
      var iso=rawDate.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
      var day=br?br[3]+'-'+String(br[2]).padStart(2,'0')+'-'+String(br[1]).padStart(2,'0'):
        (iso?iso[1]+'-'+String(iso[2]).padStart(2,'0')+'-'+String(iso[3]).padStart(2,'0'):'');
      return [roster,String(row.tipo||'').toLowerCase(),String(row.regiao||'').toUpperCase(),day].join('::');
    }
    return 'SET::'+String(row.id_partida||'');
  }
  function agruparGames(raw) {
    var games=new Map();
    (Array.isArray(raw)?raw:[]).forEach(function(row){
      var id=String(row.id_partida||'');
      if(!id)return;
      var key=gameKey(row);
      if(!games.has(key))games.set(key,[]);
      games.get(key).push(row);
    });
    return games;
  }
  function agruparPartidas(raw) {
    var partidas=new Map();
    (Array.isArray(raw)?raw:[]).forEach(function(row){
      var id=String(row&&row.id_partida||'');
      if(!id)return;
      if(!partidas.has(id))partidas.set(id,[]);
      partidas.get(id).push(row);
    });
    return partidas;
  }
  function calcScrims(raw) {
    var source=Array.isArray(raw)?raw:[];
    var regionApi=w.BSC_REGION;
    if(regionApi&&typeof regionApi.includesRow==='function'){
      source=source.filter(function(row){return regionApi.includesRow(row);});
    }
    // Cada id_partida é um GAME individual dentro da série MD3/MD5.
    var partidas=agruparPartidas(source);
    var result={games:partidas.size,sets:partidas.size,times:new Set(),players:new Set(),mapas:new Set(),modos:{},tourn:0};
    source.forEach(function(row){
      if(row.id_time&&!desconhecido(row.id_time,row.nome_time))result.times.add(String(row.id_time));
      if(row.player_tag)result.players.add(String(row.player_tag).toUpperCase());
    });
    partidas.forEach(function(gameRows){
      var row=gameRows[0]||{};
      if(row.modo)result.modos[String(row.modo)]=(result.modos[String(row.modo)]||0)+1;
      if(row.mapa)result.mapas.add(String(row.mapa));
      if(gameRows.some(function(item){return String(item.tipo||'').toLowerCase()==='tournament';}))result.tourn++;
    });
    return result;
  }
  function calc(rows, raw) {
    var regionApi = w.BSC_REGION;
    if (regionApi && typeof regionApi.includesRow === 'function') {
      rows = (rows || []).filter(function (x) { return regionApi.includesRow(x); });
      raw = (raw || []).filter(function (x) { return regionApi.includesRow(x); });
    }
    var r = { sets: 0, times: new Set(), players: new Set(), brawl: {}, brawlerModes: {}, mapas: {}, modos: {}, tm: {}, tourn: 0 };
    var vistoMapa = {}, vistoTime = {}, vistoBrawlerMode = {};
    rows.forEach(function (x) {
      var id = x.id_partida;
      var b = String(x.pick || '').trim().toUpperCase();
      var win = parseInt(x.win, 10) === 1 ? 1 : 0;
      if (b) {
        var o = r.brawl[b] || (r.brawl[b] = { p: 0, w: 0 }); o.p++; o.w += win;
        if(x.modo){var bmKey=id+'|'+b+'|'+norm(x.modo);if(!vistoBrawlerMode[bmKey]){vistoBrawlerMode[bmKey]=1;var bm=r.brawlerModes[b]||(r.brawlerModes[b]={});bm[x.modo]=(bm[x.modo]||0)+1;}}
      }
      if (x.player_tag) r.players.add(x.player_tag);
      if (x.id_time && !desconhecido(x.id_time, x.nome_time)) {
        r.times.add(x.id_time);
        var k = id + '|' + x.id_time;
        if (!vistoTime[k]) {
          vistoTime[k] = 1;
          var t = r.tm[x.id_time] || (r.tm[x.id_time] = { nome: x.nome_time || x.id_time, s: 0, w: 0 });
          t.nome = x.nome_time || t.nome; t.s++; t.w += win;
        }
      }
      if (!vistoMapa[id]) {
        vistoMapa[id] = 1; r.sets++;
        if (x.mapa) { var m = r.mapas[x.mapa] || (r.mapas[x.mapa] = { n: 0, modo: x.modo, modos: {} }); m.n++; if(x.modo)m.modos[x.modo]=(m.modos[x.modo]||0)+1; }
        if (x.modo) r.modos[x.modo] = (r.modos[x.modo] || 0) + 1;
      }
    });
    r.scrims=calcScrims(raw);
    // Cada Brawler é contado uma vez por GAME individual (id_partida).
    r.scrimBrawl={};
    var gameGroups=agruparPartidas(raw||[]);
    gameGroups.forEach(function(gameRows){
      var teams={};
      gameRows.forEach(function(row){
        var team=String(row.id_time||''),pick=String(row.pick||'').trim().toUpperCase();
        if(!team||!pick||pick==='BUZZ LIGHTYEAR'||pick==='BUZZLIGHTYEAR')return;
        var t=teams[team]||(teams[team]={picks:new Set(),sets:{}});
        t.picks.add(pick);
        var setId=String(row.id_partida||'');
        if(setId&&!Object.prototype.hasOwnProperty.call(t.sets,setId))t.sets[setId]=parseInt(row.win,10)===1;
      });
      Object.keys(teams).forEach(function(team){
        var t=teams[team],setIds=Object.keys(t.sets);
        if(!setIds.length)return;
        var wins=setIds.filter(function(id){return t.sets[id];}).length;
        var gameWon=wins>setIds.length/2;
        t.picks.forEach(function(name){
          var item=r.scrimBrawl[name]||(r.scrimBrawl[name]={p:0,w:0});
          item.p++;
          if(gameWon)item.w++;
        });
      });
    });
    r.games=r.sets;
    r.rawGames=r.scrims.games;
    r.rawSets=r.scrims.sets;
    r.tourn=r.scrims.tourn;
    return r;
  }
  function ordenar(obj, campo, desc) {
    return Object.keys(obj).map(function (k) { var o = obj[k]; return { k: k, o: o }; }).sort(function (a, b) { return desc === false ? a.o[campo] - b.o[campo] : b.o[campo] - a.o[campo]; });
  }
  function topBrawlers(r, minimo) {
    var lista = ordenar(r.brawl, 'p');
    var wr = lista.filter(function (x) { return x.o.p >= minimo; }).sort(function (a, b) { return pct(b.o.w, b.o.p) - pct(a.o.w, a.o.p); });
    if (!wr.length) wr = lista.filter(function (x) { return x.o.p >= 3; }).sort(function (a, b) { return pct(b.o.w, b.o.p) - pct(a.o.w, a.o.p); });
    return { pick: lista, wr: wr };
  }

  function kpi(rotulo, valor, sub) {
    return '<div class="ins-kpi"><span class="ins-k-l">' + esc(rotulo) + '</span><strong class="ins-k-v">' + valor + '</strong>' + (sub ? '<span class="ins-k-s">' + sub + '</span>' : '') + '</div>';
  }
  function brawlerImg(nome) {
    var src = '';
    try {
      if (w.BSC_ASSETS && typeof w.BSC_ASSETS.pin === 'function') src = w.BSC_ASSETS.pin(nome);
      if (!src && w.BSC_BRAWLER_CLASS && typeof w.BSC_BRAWLER_CLASS.pin === 'function') src = w.BSC_BRAWLER_CLASS.pin(nome);
    } catch (e) {}
    if (!src) return '';
    return '<img class="ins-img ins-pin bsc-pin-image" data-brawler="' + esc(nome) + '" src="' + esc(src) + '" alt="Ícone ' + esc(nome) + '" loading="lazy" onerror="this.style.display=&quot;none&quot;">';
  }
  function modoImg(nome) {
    var src = '';
    try { if (w.BSC_ASSETS && typeof w.BSC_ASSETS.modoUrl === 'function') src = w.BSC_ASSETS.modoUrl(nome); } catch (e) {}
    if (!src) src = 'element/modes/' + norm(nome) + '.png';
    return '<img class="ins-img ins-mode" src="' + esc(src) + '" alt="" loading="lazy" onerror="this.style.visibility=&quot;hidden&quot;">';
  }
  function brawlerMetric(item) {
    return item ? '<span class="ins-brawler-metric">' + brawlerImg(item.k) + '<span>' + esc(item.k) + '</span></span>' : '—';
  }
  function lista(titulo, itens) {
    if (!itens.length) return '<section class="ins-list"><h4>' + esc(titulo) + '</h4><p class="ins-vazio">Sem dados no filtro atual.</p></section>';
    return '<section class="ins-list"><h4>' + esc(titulo) + '</h4><ol>' + itens.map(function (i) {
      return '<li>' + i.img + '<span class="ins-nome">' + esc(i.nome) + '</span><span class="ins-val">' + i.val + '</span></li>';
    }).join('') + '</ol></section>';
  }

  function chartBars(title,items,valueLabel){
    if(!items.length)return '<section class="bsc-ins-chart"><h4>'+esc(title)+'</h4><p class="ins-vazio">Sem amostra suficiente no filtro atual.</p></section>';
    var max=Math.max.apply(null,items.map(function(x){return Number(x.value)||0;}))||1;
    return '<section class="bsc-ins-chart"><h4>'+esc(title)+'</h4><div class="bsc-ins-chart-list">'+items.map(function(x){
      var value=Number(x.value)||0,width=Math.max(2,value/max*100);
      return '<div class="bsc-ins-chart-row"><div class="bsc-ins-chart-label">'+(x.img||'')+'<span>'+esc(x.label)+'</span></div><div class="bsc-ins-chart-track"><i style="width:'+width.toFixed(1)+'%"></i></div><b>'+esc(valueLabel?valueLabel(value,x):fmt(value))+'</b></div>';
    }).join('')+'</div></section>';
  }
  function chartCard(title,items){
    if(!items.length)return '';
    return '<section class="bsc-ins-chart"><h4>'+esc(title)+'</h4><div class="bsc-ins-chart-kpis">'+items.map(function(x){return '<div><span>'+esc(x.label)+'</span><b>'+esc(x.value)+'</b></div>';}).join('')+'</div></section>';
  }
  var render = {
    'tela-meta': function (r) {
      var tb = topBrawlers(r, 10), mp = ordenar(r.mapas, 'n')[0], md = Object.keys(r.modos).sort(function (a, b) { return r.modos[b] - r.modos[a]; })[0];
      var pk = tb.pick[0], wr = tb.wr[0];
      var bestModeFor=function(name){
        var modes=r.brawlerModes[name]||{};
        return Object.keys(modes).sort(function(a,b){return modes[b]-modes[a]||a.localeCompare(b);})[0]||'';
      };
      var table=tb.pick.slice(0,10).map(function(x){
        var best=bestModeFor(x.k);
        return '<tr><td>'+brawlerImg(x.k)+' '+esc(x.k)+'</td><td>'+fmt(x.o.p)+'</td><td>'+(best?modoImg(best)+' '+esc(MODO[norm(best)]||best):'—')+'</td><td>'+pct(x.o.w,x.o.p).toFixed(1)+'%</td></tr>';
      }).join('');
      var teams=Object.keys(r.tm).map(function(id){return {id:id,o:r.tm[id]};}).filter(function(x){return x.o.s>=3;})
        .sort(function(a,b){return pct(b.o.w,b.o.s)-pct(a.o.w,a.o.s)||b.o.s-a.o.s;}).slice(0,5);
      var teamRows=teams.map(function(x){
        var src='element/teams/'+String(x.id||'').toLowerCase().replace(/[^a-z0-9_-]/g,'')+'.png';
        return {img:'<img class="ins-img" src="'+esc(src)+'" alt="" onerror="this.onerror=null;this.src=\'element/teams/unknow.png\'">',nome:x.o.nome,val:pct(x.o.w,x.o.s).toFixed(1)+'% WR · '+fmt(x.o.s)+' picks'};
      });
      var maps=ordenar(r.mapas,'n').slice(0,5).map(function(x){
        var topMode=Object.keys(x.o.modos||{}).sort(function(a,b){return x.o.modos[b]-x.o.modos[a]||a.localeCompare(b);})[0]||x.o.modo||'';
        return {img:'<img class="ins-img ins-map" src="element/maps/'+norm(x.k)+'.png" alt="" onerror="this.style.visibility=\'hidden\'">'+(topMode?modoImg(topMode):''),nome:x.k,val:fmt(x.o.n)+' partidas'};
      });
      return '<div class="ins-kpis">' +
        kpi('Games', fmt(r.games)) + kpi('Times', fmt(r.times.size)) + kpi('Players', fmt(r.players.size)) + kpi('Brawlers usados', fmt(Object.keys(r.brawl).length)) +
        kpi('Mais pickado', brawlerMetric(pk), pk ? fmt(pk.o.p) + ' picks' : '') +
        kpi('Maior win rate', brawlerMetric(wr), wr ? pct(wr.o.w, wr.o.p).toFixed(1) + '% · ' + wr.o.p + ' picks' : '') +
        kpi('Mapa mais jogado', mp ? esc(mp.k) : '—', mp ? mp.o.n + ' partidas' : '') +
        kpi('Modo mais jogado', md ? esc(MODO[norm(md)] || md) : '—', md ? r.modos[md] + ' partidas' : '') + '</div>' +
        '<div class="ins-meta-lower"><section class="ins-list ins-meta-picks"><h4>TOP BRAWLERS · META</h4><div class="ins-meta-table-wrap"><table><thead><tr><th>BRAWLER</th><th>PICKS</th><th>BEST MODE</th><th>WIN RATE</th></tr></thead><tbody>'+(table||'<tr><td colspan="4">Sem dados no filtro atual.</td></tr>')+'</tbody></table></div></section>' +
        lista('5 melhores times',teamRows)+' '+lista('5 mapas mais jogados',maps)+'</div>';
    },
    'tela-brawlers': function (r) {
      var tb = topBrawlers(r, 10);
      var pickChart=tb.pick.slice(0,8).map(function(x){return {label:x.k,value:x.o.p,img:brawlerImg(x.k)};});
      var wrChart=tb.wr.filter(function(x){return x.o.p>=10;}).slice(0,8).map(function(x){return {label:x.k,value:pct(x.o.w,x.o.p),img:brawlerImg(x.k),sample:x.o.p};});
      return '<div class="bsc-ins-chart-grid">'+chartBars('Picks por Brawler · Top 8',pickChart,function(v){return fmt(v)+' picks';})+
        chartBars('Win Rate · Top 8 (mín. 10 picks)',wrChart,function(v,x){return v.toFixed(1)+'% · '+fmt(x.sample)+' picks';})+'</div>';
    },
    'tela-mapas': function (r) {
      var mp = ordenar(r.mapas, 'n').slice(0, 3);
      var md = Object.keys(r.modos).sort(function (a, b) { return r.modos[b] - r.modos[a]; }).slice(0, 5);
      return '<div class="ins-cols">' +
        lista('Mapas mais jogados', mp.map(function (x) { return { img: '<img class="ins-img ins-map" data-map="' + esc(x.k) + '" src="element/maps/' + norm(x.k) + '.png" alt="" onerror="this.style.visibility=\'hidden\'">', nome: x.k, val: x.o.n + ' partidas' }; })) +
        lista('Modos mais jogados', md.map(function (m) { return { img: modoImg(m), nome: MODO[norm(m)] || m, val: r.modos[m] + ' partidas' }; })) + '</div>';
    },
    'tela-times': function (r) {
      var ativos = ordenar(r.tm, 's').slice(0, 5);
      var wr = Object.keys(r.tm).map(function (k) { return { k: k, o: r.tm[k] }; }).filter(function (x) { return x.o.s >= 5; }).sort(function (a, b) { return pct(b.o.w, b.o.s) - pct(a.o.w, a.o.s); }).slice(0, 5);
      var logo = function (id) { return '<img class="ins-img" src="element/teams/' + esc(String(id).toLowerCase()) + '.png" alt="" onerror="this.onerror=null;this.src=\'element/teams/unknow.png\'">'; };
      var activityChart=ativos.slice(0,8).map(function(x){return {label:x.o.nome,value:x.o.s,img:logo(x.k)};});
      var winChart=wr.slice(0,8).map(function(x){return {label:x.o.nome,value:pct(x.o.w,x.o.s),img:logo(x.k),sample:x.o.s};});
      var winLoss=wr.slice(0,5).map(function(x){return {label:x.o.nome,value:fmt(x.o.w)+' V / '+fmt(x.o.s-x.o.w)+' D'};});
      return '<div class="bsc-ins-chart-grid">'+chartBars('Games por equipe · Top 8',activityChart,function(v){return fmt(v)+' games';})+
        chartBars('Win Rate por equipe · mín. 5 games',winChart,function(v,x){return v.toFixed(1)+'% · '+fmt(x.sample)+' games';})+
        chartCard('Vitórias e derrotas · Top 5 por WR',winLoss)+'</div>';
    },
    'tela-scrims': function (r) {
      var stats=r.scrims||{games:0,times:new Set(),players:new Set(),mapas:new Set(),modos:{},tourn:0};
      var n=stats.games||0;
      var gameRank={brawl:r.scrimBrawl||{}};
      var tb=topBrawlers(gameRank,5), pk=tb.pick[0], wr=tb.wr[0];
      var modosPrincipais=['Brawl Ball','Gem Grab','Hot Zone','Heist','Bounty','Knockout'];
      var modosHtml='<div class="ins-modes-inline" style="display:flex;align-items:center;gap:9px;flex-wrap:wrap;">'+modosPrincipais.map(function(m){
        var chave=Object.keys(stats.modos||{}).filter(function(k){return norm(k)===norm(m);})[0];
        var quantidade=chave?stats.modos[chave]:0;
        return '<span title="'+esc(m)+'" style="display:inline-flex;align-items:center;gap:4px;white-space:nowrap;">'+modoImg(chave||m)+'<b>'+fmt(quantidade)+'</b></span>';
      }).join('')+'</div>';
      return '<div class="ins-kpis ins-scrims-kpis">' +
        kpi('Sets jogados',fmt(n)) +
        kpi('Times',fmt(stats.times.size)) +
        kpi('Players',fmt(stats.players.size)) +
        kpi('Mapas diferentes',fmt(stats.mapas.size)) +
        kpi('Sets em torneio',pct(stats.tourn,n).toFixed(0)+'%',fmt(stats.tourn)+' sets') +
        kpi('Melhor Brawler',brawlerMetric(wr),wr?pct(wr.o.w,wr.o.p).toFixed(1)+'% WR · '+fmt(wr.o.p)+' games':'Sem amostra suficiente') +
        kpi('Brawler mais usado',brawlerMetric(pk),pk?fmt(pk.o.p)+' games':'Sem games no filtro') +
        kpi('Sets por modo',modosHtml,'Contagem dos sets válidos') +
      '</div>';
    }
  };

  function atualizar(rows, raw) {
    var r = calc(rows || [], raw || rows || []);
    Object.keys(render).forEach(function (id) {
      var tela = d.getElementById(id); if (!tela) return;
      var box = tela.querySelector(':scope > .bsc-insights');
      if (!box) { box = d.createElement('div'); box.className = 'bsc-insights'; tela.insertBefore(box, tela.firstChild); }
      box.innerHTML = render[id](r);
    });
    if (w.BSC_ASSETS) w.BSC_ASSETS.decorar(d.body);
  }
  w.BSC_INSIGHTS = { atualizar: atualizar };
})(window, document);
