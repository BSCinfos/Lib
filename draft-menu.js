/* BSCdraft — fluxo Torneio/Scrim, mapas por game e histórico de drafts. */
(function (w, d) {
  'use strict';
  var T = function (s) { return w.BSC_I18N ? w.BSC_I18N.t(s) : s; };
  var CFG = {
    logo: 'favicon.png',
    icons: { tournament: 'element/tournament.png', scrim: 'element/scrim.png', matcherino: 'element/matcherino.png' },
    regions: ['SA', 'NA', 'EMEA', 'EA', 'CN', 'ALL'],
    regionIcons: {SA:'element/sa.png',NA:'element/na.png',EMEA:'element/emea.png',EA:'element/ea.png',CN:'element/cn.png',ALL:'element/geral.png'},
    mainModes: ['Brawl Ball','Gem Grab','Hot Zone','Heist','Bounty','Knockout'],
    bestOf: [3, 5, 7],
    storeKey: 'bscdraft_series_v1'
  };

  var h = function (tag, attrs) {
    var e = d.createElement(tag), kids = Array.prototype.slice.call(arguments, 2);
    Object.keys(attrs || {}).forEach(function (k) {
      if (k === 'class') e.className = attrs[k];
      else if (k.indexOf('on') === 0) e.addEventListener(k.slice(2), attrs[k]);
      else e.setAttribute(k, attrs[k]);
    });
    (function add(list) { list.forEach(function (c) { if (c == null) return; if (Array.isArray(c)) add(c); else e.append(c.nodeType ? c : d.createTextNode(c)); }); })(kids);
    return e;
  };
  var load = function () { try { return JSON.parse(localStorage.getItem(CFG.storeKey)) || { current: null, history: [] }; } catch (e) { return { current: null, history: [] }; } };
  var save = function (s) { try { localStorage.setItem(CFG.storeKey, JSON.stringify(s)); } catch (e) {} };

  var API = {
    config: CFG,
    getSeries: function () { return load().current; },
    history: function () { return load().history; },
    startSeries: function (o) {
      var s=load();
      if(s.current){s.current.abandoned=!s.current.finished;s.history.push(s.current);}
      s.current={
        id:Date.now().toString(36),type:o.type,region:o.region,
        bestOf:o.type==='tournament'?o.bestOf:null,
        maps:Array.isArray(o.maps)?o.maps.slice():[],
        games:[],finished:false,createdAt:new Date().toISOString()
      };
      save(s);renderChip();return s.current;
    },
    saveGame:function(game){
      var s=load(),cur=s.current;if(!cur)return null;
      var g=Object.assign({n:cur.games.length+1,at:new Date().toISOString()},game);
      cur.games.push(g);
      var total=cur.type==='tournament'?(Array.isArray(cur.maps)?cur.maps.length:Number(cur.bestOf)||1):1;
      if(cur.games.length>=total)cur.finished=true;
      save(s);renderChip();return cur;
    },
    endSeries:function(){var s=load();if(!s.current)return;s.current.finished=true;save(s);renderChip();},
    exportJSON:function(){
      var blob=new Blob([JSON.stringify(load(),null,2)],{type:'application/json'});
      var a=h('a',{href:URL.createObjectURL(blob),download:'bscdraft_series.json'});a.click();
      setTimeout(function(){URL.revokeObjectURL(a.href);},1000);
    },
    open:function(){openFlow();},
    openTypeFlow:function(){stepType();},
    continueSeries:function(){var current=load().current;if(current&&!current.finished)comecarDraft(current);}
  };

  /* ---------- modal ---------- */
  var overlay = null;
  function close() { if (overlay) { overlay.remove(); overlay = null; d.removeEventListener('keydown', onKey); } }
  function onKey(e) { if (e.key === 'Escape') close(); }
  function mount(panel) {
    close();
    overlay = h('div', { class: 'bd-ov', onclick: function (e) { if (e.target === overlay) close(); } }, panel);
    d.body.append(overlay); d.addEventListener('keydown', onKey);
    var f = panel.querySelector('button'); if (f) f.focus();
  }

  function comecarDraft(cfg) {
    close();
    var dica=d.getElementById('bd-start-hint');if(dica)dica.hidden=true;
    w.BSC_DRAFT_SERIES=cfg;
    var nextMap=Array.isArray(cfg.maps)&&cfg.maps.length?cfg.maps[(cfg.games||[]).length]:null;
    w.BSC_DRAFT_MAP=nextMap||null;
    if(typeof w.BSC_DRAFT_REGIAO==='function')w.BSC_DRAFT_REGIAO(cfg.region);
    if(typeof w.iniciarSetup==='function')w.iniciarSetup();
  }

  function openFlow() {
    var s = load().current;
    if (s && !s.finished) return stepResume(s);
    stepType();
  }

  function frame(title, sub, content, back) {
    mount(h('div', { class: 'bd-panel', role: 'dialog', 'aria-modal': 'true', 'aria-label': T(title) },
      h('h2', {}, T(title)), h('p', { class: 'bd-sub' }, T(sub)), content,
      h('div', { class: 'bd-foot' },
        back ? h('button', { type: 'button', class: 'bd-btn', onclick: back }, T('Voltar')) : h('span'),
        h('button', { type: 'button', class: 'bd-btn', onclick: close }, T('Cancelar')))));
  }
  function opt(img, label, onclick, small, cls) {
    return h('button', { type: 'button', class: 'bd-opt ' + (cls || ''), onclick: onclick },
      img ? h('img', { src: img, alt: '' }) : null, label, small ? h('small', {}, small) : null);
  }

  var st = {};
  function assetMode(name){
    try{return w.BSC_ASSETS&&w.BSC_ASSETS.modoUrl(name)||'element/modes/'+String(name||'').toLowerCase().replace(/[^a-z0-9]/g,'')+'.png';}
    catch(e){return 'element/modes/default.png';}
  }
  function assetMap(name){
    try{var m=w.BSC_ASSETS&&w.BSC_ASSETS.mapa(name);if(m&&m.img)return m.img;}
    catch(e){}
    return 'element/maps/'+String(name||'').toLowerCase().replace(/[^a-z0-9]/g,'')+'.png';
  }
  function mapOptions(){
    var source=w.BSC_DRAFT_MAP_OPTIONS||{};
    return CFG.mainModes.map(function(name){
      var key=Object.keys(source).find(function(candidate){return String(candidate).toLowerCase().replace(/[^a-z0-9]/g,'')===name.toLowerCase().replace(/[^a-z0-9]/g,'');});
      return {name:key||name,maps:(source[key]||[]).slice()};
    });
  }
  function stepType() {
    frame('Que tipo de draft?', 'Escolha o contexto da partida.',
      h('div', { class: 'bd-grid' },
        opt(CFG.icons.tournament, T('Torneio'), function () { st = { type:'tournament',maps:[] }; stepBo(); }, T('MD3, MD5 ou MD7')),
        opt(CFG.icons.scrim, T('Scrim'), function () { st = { type:'scrim',maps:[] }; stepRegion(stepType); }, T('treino livre'))));
  }
  function stepBo() {
    frame('Formato da série', 'Escolha MD3, MD5 ou MD7 e depois selecione os mapas de cada game.',
      h('div', { class: 'bd-grid' }, CFG.bestOf.map(function (n) {
        return opt(CFG.icons.matcherino, 'MD' + n, function () { st.bestOf=n;st.maps=[];stepChooseMode(0); }, 'Selecionar '+n+' mapas');
      })), stepType);
  }
  function stepChooseMode(index) {
    var opts=mapOptions();
    var back=index>0?function(){stepChooseMap(st.maps[index-1].mode,index-1);}:stepBo;
    frame('Selecione o modo · mapa '+(index+1)+' de '+st.bestOf,'Escolha um dos seis modos principais.',
      h('div',{class:'bd-grid'},opts.map(function(item){
        return opt(assetMode(item.name),item.name,function(){stepChooseMap(item.name,index);},item.maps.length+' mapas');
      })),back);
  }
  function stepChooseMap(mode,index) {
    var item=mapOptions().find(function(x){return x.name===mode;});
    var maps=item?item.maps:[];
    frame('Selecione o mapa · '+(index+1)+' de '+st.bestOf,'Escolha o mapa deste game.',
      h('div',{class:'bd-grid bd-map-grid'},maps.map(function(name){
        return opt(assetMap(name),name,function(){
          st.maps[index]={mode:mode,map:name};
          if(index+1<st.bestOf)stepChooseMode(index+1);else stepRegion(stepChooseMode.bind(null,index));
        },null,'bd-map-option');
      })),function(){stepChooseMode(index);});
  }
  function startAtRegion(region){
    var serie=API.startSeries({type:st.type,bestOf:st.bestOf,region:region,maps:st.maps||[]});
    comecarDraft(serie);
  }
  function stepRegion(back) {
    frame('Região dos dados', 'As estatísticas e sugestões usarão esta região.',
      h('div', { class: 'bd-grid' }, CFG.regions.map(function (r) {
        var icon=CFG.regionIcons[r];
        return h('button',{type:'button',class:'bd-opt bd-region',onclick:function(){startAtRegion(r);}},
          h('img',{src:icon,alt:r,class:'bd-region-icon'}),h('span',{},r));
      })), back);
  }
  function stepResume(s) {
    var count=Array.isArray(s.maps)&&s.maps.length?s.maps.length:(s.type==='tournament'?s.bestOf:1);
    var next=s.maps&&s.maps[s.games.length];
    var rotulo=(s.type==='tournament'?'MD'+s.bestOf:'Scrim')+' · '+s.region+' · Game '+(s.games.length+1)+'/'+count+(next?' · '+next.mode+' / '+next.map:'');
    frame('Draft em andamento',rotulo,
      h('div',{class:'bd-grid'},
        opt(null,T('Continuar'),function(){comecarDraft(s);},'Abrir próximo mapa','bd-region'),
        opt(null,T('Nova série'),function(){API.endSeries();var cur=load();if(cur.current){cur.history.push(cur.current);cur.current=null;save(cur);}renderChip();stepType();},null,'bd-region')));
  }

  /* ---------- cabeçalho ---------- */
  var chip = null;
  function renderChip() {
    if (!chip) return;
    var s = load().current;
    if (!s) { chip.hidden = true; return; }
    chip.hidden = false; chip.innerHTML = '';
    var total=Array.isArray(s.maps)&&s.maps.length?s.maps.length:(s.type==='tournament'?s.bestOf:1);
    chip.append((s.type==='tournament'?'MD'+s.bestOf:'Scrim')+' · '+s.region+' · Game '+(s.games.length+1)+'/'+total);
  }

  function mountHeader() {
    if (d.querySelector('.bd-head')) return;
    chip = h('span', { class: 'bd-chip', hidden: '' });
    var head = h('header', { class: 'bd-head' },
      h('button', { class: 'bd-brand', type: 'button', 'aria-label': 'BSCdraft', onclick: openFlow },
        h('img', { src: CFG.logo, alt: '' }), h('span', {}, 'BSCdraft')),
      chip);
    var tc = d.getElementById('top-controls');
    if (tc && tc.parentNode) tc.parentNode.insertBefore(head, tc); else d.body.prepend(head);
    renderChip();

    // "Clique na tela": a área vazia do draft também abre o menu inicial.
    var area = d.getElementById('draft-area');
    if (area) {
      var dica = h('button', { type: 'button', class: 'bd-start-hint', id: 'bd-start-hint', onclick: openFlow }, h('img', { src: CFG.logo, alt: '' }), h('span', {}, 'BSCdraft'));
      area.append(dica);
    }
  }

  w.BSCdraft = API;
  if (d.readyState === 'loading') d.addEventListener('DOMContentLoaded', mountHeader); else mountHeader();
})(window, document);
