/* BSCinfos · painéis analíticos complementares (API local v1). */
(function(w,d){
  'use strict';
  var API=function(){return w.BSC_ANALYSIS_API;};
  var esc=function(v){return String(v==null?'':v).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});};
  var fmt=function(v){return Number(v||0).toLocaleString('pt-BR');};
  var pct=function(v){return Number(v||0).toFixed(1)+'%';};
  var current='';
  var screens=['counters','bans','players','head-to-head'];
  function main(){return d.querySelector('.main-container');}
  function heading(k,title,desc,controls){
    return '<header class="bsc-analysis-heading"><div><span class="bsc-analysis-eyebrow">BSCinfos / Competitive analysis</span><h2>'+title+'</h2><p>'+desc+'</p></div>'+(controls||'')+'</header>';
  }
  function wrap(k,body){
    return '<div class="bsc-analysis-screen" data-analysis-screen="'+k+'">'+body+'<div class="bsc-analysis-source">Fonte: histórico e registros de ban já carregados pelo BSCinfos. As métricas respeitam os filtros ativos da região.</div></div>';
  }
  function ensure(k){
    var node=d.getElementById('tela-'+k);if(node)return node;
    var parent=main();if(!parent)return null;
    node=d.createElement('section');node.id='tela-'+k;node.className='tela-secao tela-oculta';
    parent.appendChild(node);return node;
  }
  function table(headers,rows){
    if(!rows.length)return '<div class="bsc-analysis-empty">Ainda não há amostra suficiente para este filtro.</div>';
    return '<div class="bsc-analysis-table-wrap"><table class="bsc-analysis-table"><thead><tr>'+headers.map(function(h){return '<th>'+h+'</th>';}).join('')+'</tr></thead><tbody>'+rows.join('')+'</tbody></table></div>';
  }
  function exampleDetails(examples){
    if(!examples||!examples.length)return '';
    return '<details class="bsc-analysis-detail"><summary>Ver até 3 partidas de exemplo</summary><div class="bsc-analysis-examples">'+examples.map(function(x){
      return '<span><b>'+esc(x.result)+'</b> · '+esc(x.mode)+' / '+esc(x.map)+' · '+esc(x.date||x.id)+' · '+esc(x.team)+' × '+esc(x.opponent)+'</span>';
    }).join('')+'</div></details>';
  }
  function renderCounters(node){
    var api=API(),meta=api?api.getMeta():[],selected=d.getElementById('bsc-api-counter-brawler');
    var value=selected&&selected.value?selected.value:(meta[0]&&meta[0].brawler)||'';
    var opts=meta.slice(0,120).map(function(x){return '<option value="'+esc(x.brawler)+'" '+(x.brawler===value?'selected':'')+'>'+esc(x.brawler)+'</option>';}).join('');
    var control='<div class="bsc-analysis-controls"><label>Brawler<select id="bsc-api-counter-brawler">'+(opts||'<option value="">Sem dados</option>')+'</select></label></div>';
    var matchups=value&&api?api.getCounters(value):[];
    var enough=matchups.filter(function(x){return x.matches>=3;});
    var strong=enough.slice().sort(function(a,b){return b.winRate-a.winRate;}).slice(0,8);
    var weak=enough.slice().sort(function(a,b){return a.winRate-b.winRate;}).slice(0,8);
    var html=heading('counters','Counters e matchups','Compare o desempenho do Brawler selecionado contra escolhas adversárias.',control);
    if(!value||!matchups.length)return node.innerHTML=wrap('counters',html+'<div class="bsc-analysis-empty">Não existem confrontos suficientes para o Brawler selecionado.</div>');
    var rowsStrong=strong.map(function(x){return '<tr><td><b>'+esc(x.opponent)+'</b>'+exampleDetails(x.examples)+'</td><td>'+fmt(x.matches)+'</td><td class="bsc-analysis-positive">'+fmt(x.wins)+'</td><td>'+fmt(x.losses)+'</td><td><b>'+pct(x.winRate)+'</b></td></tr>';});
    var rowsWeak=weak.map(function(x){return '<tr><td><b>'+esc(x.opponent)+'</b>'+exampleDetails(x.examples)+'</td><td>'+fmt(x.matches)+'</td><td>'+fmt(x.wins)+'</td><td class="bsc-analysis-negative">'+fmt(x.losses)+'</td><td><b>'+pct(x.winRate)+'</b></td></tr>';});
    node.innerHTML=wrap('counters',html+'<div class="bsc-analysis-grid"><section class="bsc-analysis-panel"><h3>Melhores matchups · mínimo 3 jogos</h3>'+table(['Adversário','Jogos','Vitórias','Derrotas','Win rate'],rowsStrong)+'</section><section class="bsc-analysis-panel"><h3>Matchups difíceis · mínimo 3 jogos</h3>'+table(['Adversário','Jogos','Vitórias','Derrotas','Win rate'],rowsWeak)+'</section></div>');
    var sel=d.getElementById('bsc-api-counter-brawler');if(sel)sel.addEventListener('change',function(){renderCounters(node);});
  }
  function renderBans(node){
    var api=API(),data=api?api.getBans():[],sets=api?api.getOverview().sets:0,total=data.reduce(function(a,x){return a+x.bans;},0);
    var body=heading('bans','Bans','Brawlers mais banidos e frequência dos bans na amostra atual.')+
      '<div class="bsc-analysis-kpis"><div class="bsc-analysis-kpi"><span>Bans registrados</span><strong>'+fmt(total)+'</strong></div><div class="bsc-analysis-kpi"><span>Sets no filtro</span><strong>'+fmt(sets)+'</strong></div><div class="bsc-analysis-kpi"><span>Brawlers banidos</span><strong>'+fmt(data.length)+'</strong></div><div class="bsc-analysis-kpi"><span>Fonte</span><strong>Matcherino</strong></div></div>'+
      table(['Brawler','Bans','Ban rate¹','Mapa mais frequente','Modo mais frequente'],data.slice(0,60).map(function(x){
        var top=function(obj){return Object.keys(obj||{}).sort(function(a,b){return obj[b]-obj[a];})[0]||'—';};
        return '<tr><td><b>'+esc(x.brawler)+'</b></td><td>'+fmt(x.bans)+'</td><td>'+pct(x.banRate)+'</td><td>'+esc(top(x.maps))+'</td><td>'+esc(top(x.modes))+'</td></tr>';
      }));
    node.innerHTML=wrap('bans',body+'<p class="bsc-analysis-source">¹ Ban rate = registros de ban ÷ sets no filtro × 100. Um set pode conter mais de um ban.</p>');
  }
  function renderPlayers(node){
    var api=API(),data=api?api.getPlayers():[];
    var body=heading('players','Player rankings','Volume de picks, sets e vitórias por jogador no histórico filtrado.')+
      '<div class="bsc-analysis-kpis"><div class="bsc-analysis-kpi"><span>Players</span><strong>'+fmt(data.length)+'</strong></div><div class="bsc-analysis-kpi"><span>Picks registrados</span><strong>'+fmt(data.reduce(function(a,x){return a+x.picks;},0))+'</strong></div></div>'+
      table(['Player','Equipe registrada','Tag','Picks','Sets','Vitórias','Win rate'],data.slice(0,100).map(function(x){
        return '<tr><td><b>'+esc(x.name)+'</b></td><td>'+esc(x.team||'—')+'</td><td>'+esc(x.tag)+'</td><td>'+fmt(x.picks)+'</td><td>'+fmt(x.sets)+'</td><td>'+fmt(x.wins)+'</td><td class="'+(x.winRate>=50?'bsc-analysis-positive':'bsc-analysis-negative')+'">'+pct(x.winRate)+'</td></tr>';
      }));
    node.innerHTML=wrap('players',body);
  }
  function renderH2H(node){
    var api=API(),list=api?api.getTeams():[];
    var a=d.getElementById('bsc-api-h2h-a'),b=d.getElementById('bsc-api-h2h-b');
    var av=a&&a.value?a.value:(list[0]&&list[0].id)||'';
    var bv=b&&b.value?b.value:(list[1]&&list[1].id)||'';
    var options=list.map(function(x){return '<option value="'+esc(x.id)+'">'+esc(x.name)+' · '+fmt(x.sets)+' sets</option>';}).join('');
    var control='<div class="bsc-analysis-controls bsc-analysis-team-selects"><label>Equipe A<select id="bsc-api-h2h-a">'+(options||'<option value="">Sem equipes</option>')+'</select></label><label>Equipe B<select id="bsc-api-h2h-b">'+(options||'<option value="">Sem equipes</option>')+'</select></label></div>';
    var html=heading('head-to-head','Head to head','Histórico direto entre duas equipes, usando os sets presentes no histórico.',control);
    if(!av||!bv||av===bv)return node.innerHTML=wrap('head-to-head',html+'<div class="bsc-analysis-empty">Selecione duas equipes diferentes que tenham partidas registradas.</div>');
    var r=api.getHeadToHead(av,bv),ta=list.find(function(x){return x.id===av;}),tb=list.find(function(x){return x.id===bv;});
    var versus='<div class="bsc-analysis-versus"><article><strong>'+esc(ta?ta.name:av)+'</strong><b>'+fmt(r.winsA)+'</b><small>'+pct(r.winRateA)+' de vitórias</small></article><span class="bsc-analysis-vs">VS</span><article><strong>'+esc(tb?tb.name:bv)+'</strong><b>'+fmt(r.winsB)+'</b><small>'+pct(r.winRateB)+' de vitórias</small></article></div>';
    var history=r.history.slice().sort(function(x,y){return y.timestamp-x.timestamp;}).map(function(s){
      var left=s.teamA.id===av?s.teamA:s.teamB,right=s.teamA.id===bv?s.teamA:s.teamB,winner=s.winner;
      return '<tr><td>'+esc(s.date||s.id)+'</td><td>'+esc(s.mode)+'</td><td>'+esc(s.map)+'</td><td>'+esc(left.name)+'</td><td>'+esc(right.name)+'</td><td class="'+(winner===av?'bsc-analysis-positive':'bsc-analysis-negative')+'">'+(winner===av?'Vitória A':'Vitória B')+'</td></tr>';
    });
    node.innerHTML=wrap('head-to-head',html+versus+'<section class="bsc-analysis-panel"><h3>Confrontos registrados · '+fmt(r.sets)+' sets</h3>'+table(['Data','Modo','Mapa','Equipe A','Equipe B','Resultado'],history)+'</section>');
    [d.getElementById('bsc-api-h2h-a'),d.getElementById('bsc-api-h2h-b')].forEach(function(sel){if(sel)sel.addEventListener('change',function(){renderH2H(node);});});
  }
  var renderers={counters:renderCounters,bans:renderBans,players:renderPlayers,'head-to-head':renderH2H};
  function open(key){
    if(!screens.includes(key))return;
    var node=ensure(key);if(!node)return;
    d.querySelectorAll('.tela-secao').forEach(function(x){x.classList.remove('tela-ativa');x.classList.add('tela-oculta');});
    node.classList.remove('tela-oculta');node.classList.add('tela-ativa');
    current=key;
    var region=w.REGIAO_ATUAL||'ALL',menu=d.getElementById('sa-menu-btn');
    if(menu)menu.textContent=String(region).toUpperCase()+' ▼ ('+key.toUpperCase()+')';
    d.querySelectorAll('.side-screen-link').forEach(function(x){x.classList.toggle('active',x.dataset.screen===key);});
    if(API())renderers[key](node);
    else node.innerHTML=wrap(key,heading(key,'Carregando análise','A API local está inicializando.')+'<div class="bsc-analysis-empty">Aguardando o histórico de partidas.</div>');
  }
  w.BSC_ANALYSIS_PANELS={open:open,refresh:function(){if(current)open(current);}};
  w.addEventListener('bscinfos:data-ready',function(){if(current)open(current);});
  w.addEventListener('bscinfos:analytics-api-ready',function(){if(current)open(current);});
})(window,document);
