/* BSCinfos · Players e Head-to-Head
   Dados calculados a partir do histórico local carregado pelo app.js. */
(function(w,d){
  'use strict';
  var API=function(){return w.BSC_ANALYSIS_API;};
  var esc=function(v){return String(v==null?'':v).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});};
  var norm=function(v){return String(v==null?'':v).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]/g,'');};
  var fmt=function(v){return Number(v||0).toLocaleString('pt-BR');};
  var pct=function(v){return Number(v||0).toFixed(1)+'%';};
  var MAIN_MODE_ORDER=['brawlball','gemgrab','hotzone','heist','bounty','knockout'];
  var mainModeStats=function(list){return (list||[]).filter(function(item){return MAIN_MODE_ORDER.indexOf(norm(item.mode))>=0;}).sort(function(a,b){return MAIN_MODE_ORDER.indexOf(norm(a.mode))-MAIN_MODE_ORDER.indexOf(norm(b.mode));});};
  var current='',selectedPlayerTag='',playerQuery='',playerRequest=0,h2hRequest=0,playerCompareRequest=0;
  var selectedH2HType='team',selectedH2HView='direct',selectedH2HA='',selectedH2HB='';
  var photoMap={},photoNameMap={},photoPromise=null,eventsInstalled={};
  var blockedPhotoTags={'88PL8L2JC':true};
  function photoBlocked(tag){return !!blockedPhotoTags[photoTag(tag)];}
  function main(){return d.querySelector('.main-container');}
  var playersListCache=null,playersListCacheKey='',playersListLoadRequest=0;
  function analysisFilterOptions(){
    var state=w.BSC_FILTROS&&typeof w.BSC_FILTROS.estado==='function'?w.BSC_FILTROS.estado():{};
    var legacy=w.FILTROS_AVANCADOS||{};
    var exact=String(state.data||legacy.data||'').slice(0,10);
    return {
      region:analysisRegion(),
      from:exact||String(state.de||state.inicio||legacy.inicio||legacy.de||'').slice(0,10),
      to:exact||String(state.ate||state.fim||legacy.fim||legacy.ate||'').slice(0,10),
      type:state.tipo||legacy.tipo||'todos',
      team:state.time||legacy.time||'',
      player:state.player||legacy.player||'',
      mode:state.modo||legacy.modo||'',
      map:state.mapa||legacy.mapa||''
    };
  }
  function analysisRegion(){
    var page=String(w.REGIAO_ATUAL||'ALL').toUpperCase();
    var selected=String((w.FILTROS_AVANCADOS||{}).regiao||'').toUpperCase();
    return page==='ALL'?(selected||'ALL'):page;
  }
  function heading(title,desc,controls){
    return '<header class="bsc-analysis-heading"><div><span class="bsc-analysis-eyebrow">BSCinfos / Competitive analysis</span><h2>'+title+'</h2><p>'+desc+'</p></div>'+(controls||'')+'</header>';
  }
  function wrap(key,body){
    return '<div class="bsc-analysis-screen" data-analysis-screen="'+key+'">'+body+'<div class="bsc-analysis-source">Fonte: histórico e registros de partidas do BSCinfos. As métricas respeitam os filtros ativos da região.</div></div>';
  }
  function ensure(key){
    var node=d.getElementById('tela-'+key);if(node)return node;
    var parent=main();if(!parent)return null;
    node=d.createElement('section');node.id='tela-'+key;node.className='tela-secao tela-oculta';
    parent.appendChild(node);return node;
  }
  function photoTag(tag){return String(tag||'').trim().toUpperCase().replace(/O/g,'0').replace(/^#+/,'').replace(/[^A-Z0-9]/g,'');}
  function photoNameKey(name){
    return String(name||'').trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]/g,'');
  }
  function addPhotoName(name,record){
    var key=photoNameKey(name);if(!key)return;
    if(Object.prototype.hasOwnProperty.call(photoNameMap,key)&&photoNameMap[key]!==record)photoNameMap[key]=null;
    else if(photoNameMap[key]!==null)photoNameMap[key]=record;
  }
  function loadPhotos(){
    if(photoPromise)return photoPromise;
    photoPromise=fetch('./data/api/player_photos.json?v=20261210-photo-isolation2',{cache:'force-cache'})
      .then(function(r){if(!r.ok)throw new Error('photos HTTP '+r.status);return r.json();})
      .then(function(j){
        photoMap={};photoNameMap={};
        if(j&&typeof j==='object')Object.keys(j).forEach(function(k){
          var record=j[k];if(!record||typeof record!=='object')return;
          var key=photoTag(k);
          if(key&&(record.image||record.source))photoMap[key]=record;
          (Array.isArray(record.tags)?record.tags:[]).forEach(function(tag){var tagKey=photoTag(tag);if(tagKey)photoMap[tagKey]=record;});
          addPhotoName(record.name,record);
          (Array.isArray(record.aliases)?record.aliases:[]).forEach(function(alias){addPhotoName(alias,record);});
        });
        return photoMap;
      })
      .catch(function(err){console.warn('[BSC PLAYERS] Não foi possível carregar o índice de fotos:',err);photoMap={};photoNameMap={};return photoMap;});
    return photoPromise;
  }
  function photoFor(tag,name){
    var key=photoTag(tag);
    // Com tag, só aceita a correspondência exata. Nomes curtos como "David"
    // são ambíguos e não podem transferir uma foto entre jogadores.
    if(key){
      if(photoBlocked(key))return null;
      return photoMap[key]||null;
    }
    var byName=photoNameKey(name);
    return byName&&photoNameMap[byName]||null;
  }
  // Busca ícone público da conta pela TAG apenas quando não existe retrato cadastrado.
  // A fila limita concorrência e espaça consultas; o resultado fica em cache por 7 dias.
  var remotePhotoCache={},remotePhotoPending={},remotePhotoQueue=[],remotePhotoActive=0,remotePhotoNextStart=0,remotePhotoObserver=null,remotePhotoHydrateScheduled=false;
  var remotePhotoStoragePrefix='bscinfos_brawltools_player_icon_v1:';
  // Remove qualquer retrato antigo guardado por engano para esta tag.
  try{Object.keys(blockedPhotoTags).forEach(function(key){delete remotePhotoCache[key];localStorage.removeItem(remotePhotoStoragePrefix+key);});}catch(e){}
  function remotePhotoCacheRead(tag){
    try{
      var raw=localStorage.getItem(remotePhotoStoragePrefix+photoTag(tag));
      if(!raw)return null;
      var value=JSON.parse(raw),maxAge=value&&value.missing?6*60*60*1000:7*24*60*60*1000;
      return value&&value.at&&Date.now()-value.at<=maxAge?value:null;
    }catch(e){return null;}
  }
  function remotePhotoCacheWrite(tag,record,missing){
    var value={at:Date.now(),record:record||null,missing:!!missing};
    remotePhotoCache[photoTag(tag)]=value;
    try{localStorage.setItem(remotePhotoStoragePrefix+photoTag(tag),JSON.stringify(value));}catch(e){}
  }
  function playerImageUrlFrom(data){
    var keys=['headshotUrl','headshot_url','portraitUrl','portrait_url','photoUrl','photo_url','avatarUrl','avatar_url','profileImageUrl','profile_image_url','imageUrl','image_url'];
    function walk(obj,depth,seen){
      if(!obj||typeof obj!=='object'||depth>4||seen.indexOf(obj)>=0)return '';
      seen.push(obj);
      for(var i=0;i<keys.length;i++){
        var value=obj[keys[i]];
        if(typeof value==='string'&&/^https?:\/\//i.test(value))return value;
        if(value&&typeof value==='object'){
          var nested=value.url||value.imageUrl||value.image_url||value.src;
          if(typeof nested==='string'&&/^https?:\/\//i.test(nested))return nested;
        }
      }
      var nestedKeys=['player','data','official','community','profile','result','account'];
      for(var j=0;j<nestedKeys.length;j++){var found=walk(obj[nestedKeys[j]],depth+1,seen);if(found)return found;}
      return '';
    }
    return walk(data,0,[]);
  }
  function playerIconIdFrom(data){
    function valid(value){var n=Number(value);return Number.isFinite(n)&&n>=28000000&&n<29000000?n:0;}
    function walk(obj,depth,seen){
      if(!obj||typeof obj!=='object'||depth>5||seen.indexOf(obj)>=0)return 0;
      seen.push(obj);
      var iconKeys=['icon','profileIcon','profile_icon','playerIcon','player_icon','avatar'];
      for(var i=0;i<iconKeys.length;i++){
        var icon=obj[iconKeys[i]],id=icon&&typeof icon==='object'?valid(icon.id||icon.iconId||icon.icon_id):valid(icon);
        if(id)return id;
      }
      var direct=valid(obj.iconId||obj.icon_id||obj.profileIconId||obj.profile_icon_id);
      if(direct)return direct;
      var nestedKeys=['player','data','official','community','profile','result','account'];
      for(var j=0;j<nestedKeys.length;j++){var found=walk(obj[nestedKeys[j]],depth+1,seen);if(found)return found;}
      return 0;
    }
    return walk(data,0,[]);
  }
  function requestBrawlToolsPlayer(tag,name,force){
    var key=photoTag(tag);
    if(!key||photoBlocked(key)){
      if(key){delete remotePhotoCache[key];try{localStorage.removeItem(remotePhotoStoragePrefix+key);}catch(e){}}
      return Promise.resolve(null);
    }
    var known=photoMap[key];
    if(known&&known.image)return Promise.resolve(known);
    if(remotePhotoPending[key])return remotePhotoPending[key];
    var stored=remotePhotoCache[key]||remotePhotoCacheRead(tag);
    if(stored){
      remotePhotoCache[key]=stored;
      if(stored.record){photoMap[key]=stored.record;return Promise.resolve(stored.record);}
      if(stored.missing)return Promise.resolve(null);
    }
    var promise=new Promise(function(resolve){remotePhotoQueue.push({key:key,name:name||key,resolve:resolve});pumpRemotePhotoQueue();});
    remotePhotoPending[key]=promise;
    promise.then(function(){delete remotePhotoPending[key];},function(){delete remotePhotoPending[key];});
    return promise;
  }
  function pumpRemotePhotoQueue(){
    if(remotePhotoActive>=3||!remotePhotoQueue.length)return;
    var wait=Math.max(0,remotePhotoNextStart-Date.now());
    if(wait){setTimeout(pumpRemotePhotoQueue,wait);return;}
    var task=remotePhotoQueue.shift();
    remotePhotoActive++;
    remotePhotoNextStart=Date.now()+160;
    var completed=false;
    function finish(record){
      if(completed)return;
      completed=true;
      task.resolve(record||null);
      remotePhotoActive=Math.max(0,remotePhotoActive-1);
      pumpRemotePhotoQueue();
    }
    function requestAttempt(attempt){
      var controller=typeof w.AbortController==='function'?new w.AbortController():null;
      var requestOptions={
        headers:{Accept:'application/json'},
        credentials:'omit',
        cache:attempt===1?'force-cache':'no-store'
      };
      if(controller)requestOptions.signal=controller.signal;
      var timeoutId=w.setTimeout(function(){if(controller)controller.abort();},10000);
      var endpoint='https://api.brawltools.net/players/'+encodeURIComponent(task.key);
      if(attempt>1)endpoint+='?bsc_retry='+attempt;
      fetch(endpoint,requestOptions)
        .then(function(response){if(!response.ok)throw new Error('BrawlTools HTTP '+response.status);return response.json();})
        .then(function(payload){
          var image=playerImageUrlFrom(payload),iconId=playerIconIdFrom(payload);
          if(!image&&iconId)image='https://cdn.brawlify.com/profile/'+iconId+'.png?v=1';
          if(!image){
            remotePhotoCacheWrite(task.key,null,true);
            w.clearTimeout(timeoutId);
            finish(null);
            return;
          }
          var record={
            name:task.name,image:image,
            source:'https://api.brawltools.net/player/'+encodeURIComponent(task.key),
            credit:iconId?'BrawlTools / Brawlify · ícone oficial do jogo':'BrawlTools · imagem de perfil',
            imageType:iconId?'game-profile-icon':'player-profile-image'
          };
          photoMap[task.key]=record;
          remotePhotoCacheWrite(task.key,record,false);
          w.clearTimeout(timeoutId);
          finish(record);
        })
        .catch(function(error){
          w.clearTimeout(timeoutId);
          if(attempt<3){
            console.warn('[BSC PLAYERS] Tentativa '+attempt+'/3 falhou para '+task.key+'; tentando novamente.',error);
            w.setTimeout(function(){requestAttempt(attempt+1);},350*attempt);
            return;
          }
          console.warn('[BSC PLAYERS] As 3 tentativas de foto falharam para '+task.key+'.',error);
          finish(null);
        });
    }
    requestAttempt(1);
    if(remotePhotoQueue.length)setTimeout(pumpRemotePhotoQueue,160);
  }
  function markRemotePhotoUnavailable(node){
    if(!node||!node.isConnected)return;
    node.classList.remove('bsc-player-avatar-pending');
    node.dataset.bscPhotoFinished='1';
  }
  function applyRemotePhotoToNode(node,record,force){
    if(!node||!node.isConnected||!record||!record.image||!node.classList||!node.classList.contains('bsc-player-avatar-pending'))return;
    var tag=node.getAttribute('data-bsc-remote-photo-tag')||'',name=node.getAttribute('data-bsc-remote-photo-name')||tag;
    if(photoBlocked(tag)){markRemotePhotoUnavailable(node);return;}
    var wrapper=d.createElement('span');wrapper.className=(node.classList.contains('bsc-player-avatar-large')?'bsc-player-avatar-large':'bsc-player-avatar')+' bsc-player-photo-wrap bsc-player-avatar-remote'+(photoTag(tag)==='JVRCVJ9Q'?' bsc-player-photo-pekka':'')+(photoTag(tag)==='CQLR0Y80'?' bsc-player-photo-tufa':'');
    var img=d.createElement('img');img.src=record.image;img.alt=name;img.title=record.credit||'Ícone de perfil do jogo';img.loading=force?'eager':'lazy';img.decoding='async';img.fetchPriority=force?'high':'auto';
    img.onload=function(){
      wrapper.classList.add('photo-loaded');
      var fallback=wrapper.querySelector('.bsc-player-avatar-fallback');if(fallback)fallback.remove();
    };
    img.onerror=function(){wrapper.classList.add('photo-failed');};
    var fallback=d.createElement('span');fallback.className='bsc-player-avatar-fallback';fallback.innerHTML='<img class="bsc-player-default-icon" src="element/players/default-user.svg" alt="">';
    wrapper.appendChild(img);wrapper.appendChild(fallback);wrapper.dataset.bscPhotoFinished='1';
    node.parentNode.replaceChild(wrapper,node);
  }
  function hydrateRemotePhotoNodes(root,force){
    if(!root)return Promise.resolve([]);
    var nodes=[];
    if(root.nodeType===1&&root.classList&&root.classList.contains('bsc-player-avatar-pending'))nodes.push(root);
    if(root.querySelectorAll)Array.prototype.push.apply(nodes,root.querySelectorAll('.bsc-player-avatar-pending[data-bsc-remote-photo-tag]'));
    var tasks=nodes.map(function(node){
      if(node.dataset.bscPhotoFinished==='1')return Promise.resolve(null);
      var tag=node.getAttribute('data-bsc-remote-photo-tag'),name=node.getAttribute('data-bsc-remote-photo-name')||tag;
      if(photoBlocked(tag)){markRemotePhotoUnavailable(node);return Promise.resolve(null);}
      if(remotePhotoObserver&&!force){
        node.dataset.bscPhotoObserved='1';
        remotePhotoObserver.observe(node);
        return Promise.resolve(null);
      }
      if(remotePhotoObserver&&force)remotePhotoObserver.unobserve(node);
      node.dataset.bscPhotoObserved='1';
      return requestBrawlToolsPlayer(tag,name,!!force).then(function(record){
        if(record)applyRemotePhotoToNode(node,record,!!force);
        else markRemotePhotoUnavailable(node);
        return record;
      });
    });
    return Promise.all(tasks);
  }
  function scheduleRemotePhotoHydration(){
    if(remotePhotoHydrateScheduled)return;
    remotePhotoHydrateScheduled=true;
    setTimeout(function(){
      remotePhotoHydrateScheduled=false;
      if('IntersectionObserver' in w){
        if(!remotePhotoObserver)remotePhotoObserver=new w.IntersectionObserver(function(entries){
          entries.forEach(function(entry){
          if(!entry.isIntersecting)return;
          remotePhotoObserver.unobserve(entry.target);
          var node=entry.target;
          requestBrawlToolsPlayer(node.getAttribute('data-bsc-remote-photo-tag'),node.getAttribute('data-bsc-remote-photo-name'))
            .then(function(record){if(record)applyRemotePhotoToNode(node,record,false);else markRemotePhotoUnavailable(node);});
        });
        },{rootMargin:'180px 0px'});
      }
      hydrateRemotePhotoNodes(d.body);
    },0);
  }
  w.BSC_HYDRATE_PLAYER_PHOTOS=hydrateRemotePhotoNodes;
  w.addEventListener('bscinfos:player-photos-ready',function(){hydrateRemotePhotoNodes(d.body,false);});

  function playerAvatar(tag,name,large){
    var photo=photoFor(tag,name),size=large?'bsc-player-avatar-large':'bsc-player-avatar';
    var blocked=photoBlocked(tag);
    var pekkaClass=photoTag(tag)==='JVRCVJ9Q'?' bsc-player-photo-pekka':'',tufaClass=photoTag(tag)==='CQLR0Y80'?' bsc-player-photo-tufa':'';
    var fallbackIcon='<img class="bsc-player-default-icon" src="element/players/default-user.svg" alt="">';
    var fallback='<span class="'+size+' bsc-player-avatar-fallback'+(blocked?'':' bsc-player-avatar-pending')+'"'+(blocked?'':' data-bsc-remote-photo-tag="'+esc(tag)+'" data-bsc-remote-photo-name="'+esc(name||tag)+'"')+'>'+fallbackIcon+'</span>';
    if(!blocked)scheduleRemotePhotoHydration();
    if(!photo||!photo.image){
      return photo&&photo.source?'<a class="bsc-player-photo-source-link" href="'+esc(photo.source)+'" target="_blank" rel="noopener noreferrer" title="Ver perfil do jogador">'+fallback+'</a>':fallback;
    }
    var loadedFallback='<span class="bsc-player-avatar-fallback"><img class="bsc-player-default-icon" src="element/players/default-user.svg" alt=""></span>';
    return '<span class="'+size+' bsc-player-photo-wrap '+pekkaClass+' '+tufaClass+'"><img src="'+esc(photo.image)+'" alt="'+esc(name||tag)+'" title="'+esc(photo.credit||'Foto de jogador')+'" loading="lazy" decoding="async" referrerpolicy="no-referrer" onload="this.parentNode.classList.add(\'photo-loaded\');var f=this.parentNode.querySelector(\'.bsc-player-avatar-fallback\');if(f)f.remove()" onerror="this.parentNode.classList.add(\'photo-failed\')">'+loadedFallback+'</span>'
  }
  w.BSC_PLAYER_AVATAR=function(tag,name){return playerAvatar(tag,name,false);};
  w.BSC_PLAYER_PHOTO_FOR=function(tag,name){return photoFor(tag,name);};
  // Remove o fallback de texto assim que qualquer retrato de jogador termina de carregar.
  d.addEventListener('load',function(event){
    var image=event.target;
    if(!image||image.tagName!=='IMG'||!image.closest)return;
    var wrapper=image.closest('.bsc-player-photo-wrap,.scrim-player-photo-wrap');
    if(!wrapper)return;
    wrapper.classList.add('photo-loaded');
    var fallback=wrapper.querySelector('.bsc-player-avatar-fallback,.scrim-player-initial,.bsc-player-initial');
    if(fallback)fallback.remove();
  },true);
  function teamLogo(id,name){
    var safe=String(id||'').toLowerCase().replace(/[^a-z0-9_-]/g,'');
    if(!safe)safe='unknow';
    return '<img class="bsc-player-team-logo" src="element/teams/'+safe+'.png" alt="'+esc(name||id)+'" title="'+esc(name||id)+'" loading="lazy" onerror="this.onerror=null;this.src=\'element/teams/unknow.png\'">';
  }
  function brawlerPin(name,extraClass){
    var src='';
    try{if(w.BSC_ASSETS&&typeof w.BSC_ASSETS.pin==='function')src=w.BSC_ASSETS.pin(name);}catch(e){}
    if(!src)src='brawlers/'+norm(name)+'.png';
    return '<img class="bsc-pin-image '+esc(extraClass||'')+'" data-brawler="'+esc(name)+'" src="'+esc(src)+'" alt="'+esc(name)+'" loading="lazy" decoding="async" onerror="this.onerror=null;this.src=\'brawlers/default.png\'">';
  }
  function modeIcon(mode){
    var src='';
    try{if(w.BSC_ASSETS&&typeof w.BSC_ASSETS.modoUrl==='function')src=w.BSC_ASSETS.modoUrl(mode)||'';}catch(e){}
    if(!src)src='element/modes/'+norm(mode)+'.png';
    return '<img class="bsc-h2h-mode-icon" src="'+esc(src)+'" alt="" title="'+esc(mode)+'" loading="lazy" onerror="this.onerror=null;this.src=\'element/modes/'+norm(mode)+'.png\';this.onerror=function(){this.style.visibility=\'hidden\'}">';
  }
  function dateText(value){
    if(!value)return 'Data indisponível';
    var dte=new Date(value);
    if(!Number.isNaN(dte.getTime())&&String(value).indexOf('/')<0)return dte.toLocaleString('pt-BR',{day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit'});
    return String(value);
  }
  function playerClassAnalyticsMarkup(p){
    var stats=Array.isArray(p.classStats)?p.classStats:[];
    if(!stats.length)return '<section class="bsc-analysis-panel bsc-player-panel-wide"><h3>USO POR CLASSE</h3><p class="bsc-analysis-muted">Sem dados de classe suficientes no filtro atual.</p></section>';
    var api=w.BSC_BRAWLER_CLASS,items=stats.slice().sort(function(a,b){return b.picks-a.picks||a.name.localeCompare(b.name);});
    var names=items.map(function(x){return x.name;}),max=Math.max.apply(null,items.map(function(x){return x.picks;}))||1;
    var cx=150,cy=120,radius=76,n=items.length;
    var point=function(level,index){var angle=-Math.PI/2+Math.PI*2*index/n;return [cx+Math.cos(angle)*radius*level,cy+Math.sin(angle)*radius*level];};
    var polygon=function(level){return items.map(function(x,i){return point(level,i).map(function(v){return v.toFixed(1);}).join(',');}).join(' ');};
    var grid=[.25,.5,.75,1].map(function(level){return '<polygon points="'+polygon(level)+'" fill="none" stroke="rgba(150,170,200,.2)" stroke-width="1"/>';}).join('');
    var axes=items.map(function(x,i){var q=point(1,i);return '<line x1="'+cx+'" y1="'+cy+'" x2="'+q[0].toFixed(1)+'" y2="'+q[1].toFixed(1)+'" stroke="rgba(150,170,200,.2)"/>';}).join('');
    var values=items.map(function(x,i){return point((x.picks||0)/max,i).map(function(v){return v.toFixed(1);}).join(',');}).join(' ');
    var labels=items.map(function(x,i){
      var q=point(1.35,i),anchor=q[0]<cx-12?'end':q[0]>cx+12?'start':'middle';
      var classIcon='',topBrawler=(x.brawlers||[]).slice().sort(function(a,b){return b.picks-a.picks||a.brawler.localeCompare(b.brawler);})[0],pin='';
      try{classIcon=api&&typeof api.classIcon==='function'?api.classIcon(x.name):'';}catch(_){}
      try{pin=topBrawler&&api&&typeof api.pin==='function'?api.pin(topBrawler.brawler):'';}catch(_){}
      var icons=(classIcon?'<image href="'+esc(classIcon)+'" x="'+(q[0]-19).toFixed(1)+'" y="'+(q[1]-10).toFixed(1)+'" width="17" height="17" preserveAspectRatio="xMidYMid meet"/>':'')+
        (pin?'<image href="'+esc(pin)+'" x="'+(q[0]+1).toFixed(1)+'" y="'+(q[1]-10).toFixed(1)+'" width="19" height="19" preserveAspectRatio="xMidYMid meet"><title>'+esc(topBrawler.brawler)+'</title></image>':'');
      return icons+'<text x="'+q[0].toFixed(1)+'" y="'+(q[1]+18).toFixed(1)+'" text-anchor="'+anchor+'" fill="#c9d9ed" font-size="9" font-weight="800">'+esc(x.name)+'</text>'+
        '<text x="'+q[0].toFixed(1)+'" y="'+(q[1]+30).toFixed(1)+'" text-anchor="'+anchor+'" fill="#8fb5df" font-size="8" font-weight="750">'+fmt(x.picks)+' picks</text>';
    }).join('');
    var bars=items.map(function(x){
      var width=Math.max(2,(x.picks/max)*100),wr=Number(x.winRate)||0,pr=Number(x.pickRate)||0,icon='';
      try{icon=api&&typeof api.classIcon==='function'?api.classIcon(x.name):'';}catch(_){}
      return '<div class="bsc-player-class-bar-row">'+(icon?'<img src="'+esc(icon)+'" alt="" loading="lazy">':'')+'<span>'+esc(x.name)+'</span><i><b style="width:'+width.toFixed(1)+'%"></b></i><strong>'+fmt(x.picks)+'</strong><small>'+pr.toFixed(1)+'% PR · '+wr.toFixed(1)+'% WR</small></div>';
    }).join('');
    return '<section class="bsc-analysis-panel bsc-player-panel-wide bsc-player-class-analytics"><h3>USO POR CLASSE</h3><div class="bsc-player-class-chart-grid"><div class="bsc-player-class-radar"><h4>RADAR DE CLASSES</h4><svg viewBox="0 0 300 270" role="img" aria-label="Distribuição de picks por classe">'+grid+axes+'<polygon points="'+values+'" fill="rgba(84,150,255,.22)" stroke="#68aaff" stroke-width="2"/><circle cx="'+cx+'" cy="'+cy+'" r="2.5" fill="#68aaff"/>'+labels+'</svg></div><div class="bsc-player-class-bars"><h4>PICKS E WIN RATE POR CLASSE</h4>'+bars+'</div></div></section>';
  }
  function playerPerformanceMarkup(p){
    var performance=p.performance||{},top=Array.isArray(p.topPicks)?p.topPicks:[];
    var principal=top[0]||null,principalBan=p.topBan||null;
    var kd=performance.kd===null||performance.kd===undefined?'—':Number(performance.kd).toFixed(2);
    var dps=performance.dps===null||performance.dps===undefined?'—':Math.round(Number(performance.dps)).toLocaleString('pt-BR');
    function pickCard(item,label,muted){
      if(!item)return '<article class="bsc-player-main-pick-card is-empty"><h4>'+label+'</h4><span>Sem dados suficientes</span></article>';
      return '<article class="bsc-player-main-pick-card'+(muted?' is-muted':'')+'"><h4>'+label+'</h4><div class="bsc-player-main-pick-brawler">'+brawlerPin(item.brawler,muted?'bsc-player-brawler-muted':'')+'<strong>'+esc(item.brawler)+'</strong></div><div class="bsc-player-main-pick-stats"><span><small>PR%</small><b>'+pct(item.pickRate)+'</b></span><span><small>WR%</small><b>'+pct(item.winRate)+'</b></span><span><small>BR%</small><b>'+pct(item.banRate||0)+'</b></span></div></article>';
    }
    var banCard=principalBan?'<article class="bsc-player-main-pick-card bsc-player-main-ban-card"><h4>PRINCIPAL BAN</h4><div class="bsc-player-main-pick-brawler">'+brawlerPin(principalBan.brawler,'bsc-player-brawler-muted')+'<strong>'+esc(principalBan.brawler)+'</strong></div><div class="bsc-player-main-pick-stats"><span><small>BR%</small><b>'+pct(principalBan.banRate||0)+'</b></span><span><small>BANS</small><b>'+fmt(principalBan.bans||0)+'</b></span><span><small>PARTIDAS</small><b>'+fmt(principalBan.matches||0)+'</b></span></div></article>':'<article class="bsc-player-main-pick-card is-empty"><h4>PRINCIPAL BAN</h4><span>Sem bans Matcherino publicados para este jogador.</span></article>';
    return '<section class="bsc-analysis-panel bsc-player-panel-wide bsc-player-performance-panel"><h3>DESEMPENHO INDIVIDUAL</h3><div class="bsc-player-performance-kpis">'+
      '<div><small>K/D</small><b>'+kd+'</b><span>'+fmt(performance.kdSamples||0)+' amostras</span></div>'+
      '<div><small>DPS</small><b>'+dps+'</b><span>'+fmt(performance.dpsSamples||0)+' amostras</span></div>'+
      '<div><small>WR%</small><b>'+pct(p.winRate)+'</b><span>'+fmt(p.games)+' partidas</span></div></div>'+
      '<div class="bsc-player-main-picks-grid">'+pickCard(principal,'PRINCIPAL PICK',false)+banCard+'</div></section>';
  }
  function playerProfileMarkup(p){
    var photo=photoFor(p.tag);
    var photoCredit=photo&&photo.source?'<a class="bsc-player-photo-credit" href="'+esc(photo.source)+'" target="_blank" rel="noopener noreferrer">Fonte da foto ↗</a>':'';
    var photoLookup=!photo?'<div class="bsc-player-photo-lookup"><small>Imagem ainda não cadastrada:</small> <a href="https://liquipedia.net/brawlstars/Special:Search?search='+encodeURIComponent(p.name||p.tag)+'" target="_blank" rel="noopener noreferrer">Liquipedia</a><a href="https://www.flickr.com/search/?text='+encodeURIComponent((p.name||p.tag)+' Brawl Stars')+'" target="_blank" rel="noopener noreferrer">Flickr</a></div>':'';
    var picks=(p.topPicks||[]).map(function(x,i){
      return '<div class="bsc-player-pick-row"><span class="bsc-player-pick-rank">'+(i+1)+'</span>'+brawlerPin(x.brawler)+'<strong>'+esc(x.brawler)+'</strong><span>'+pct(x.pickRate)+' PR</span><span>'+fmt(x.picks)+' picks</span><b>'+pct(x.winRate)+' WR</b><small>'+pct(x.banRate||0)+' BR</small></div>';
    }).join('')||'<div class="bsc-analysis-empty">Sem picks registrados no filtro atual.</div>';
    var teams=(p.previousTeams||[]).map(function(x){return teamLogo(x.id,x.name);}).join('')||'<span class="bsc-analysis-muted">Sem histórico de equipes.</span>';
    var partners=(p.recentPartners||[]).map(function(x){return '<span class="bsc-player-partner">'+playerAvatar(x.tag,x.name||x.tag,false)+'<span>'+esc(x.name||x.tag)+'<small>'+esc(x.tag)+'</small></span></span>';}).join('')||'<span class="bsc-analysis-muted">Sem parceiros identificados na última partida.</span>';
    var duo=p.bestDuo;
    var bestDuo=duo?'<div class="bsc-player-duo-members">'+duo.players.map(function(x){return '<span>'+playerAvatar(x.tag,x.name||x.tag,false)+'<span>'+esc(x.name||x.tag)+'<small>'+esc(x.tag)+'</small></span></span>';}).join('')+'</div><div class="bsc-player-duo-stats"><b>'+fmt(duo.games)+'</b><small>games juntos</small><strong>'+pct(duo.winRate)+' WR</strong></div>':'<div class="bsc-analysis-empty">Não há amostra suficiente para definir uma dupla frequente.</div>';
    var recentMatchesMarkup=(p.recentMatches||[]).slice(0,6).map(function(match){
      function roster(team){
        return '<div class="bsc-player-recent-match-roster">'+(Array.isArray(team&&team.players)?team.players.slice(0,3).map(function(player){
          var tag=typeof player==='string'?player:(player.tag||player.player_tag||'');
          var name=typeof player==='string'?player:(player.name||player.player_name||tag);
          return '<span title="'+esc(name)+'">'+playerAvatar(tag,name,false)+'<small>'+esc(name)+'</small></span>';
        }).join(''):'')+'</div>';
      }
      function side(team,align){
        return '<div class="bsc-player-recent-match-team '+(align||'')+'">'+teamLogo(team&&team.id,team&&team.name)+'<div><strong>'+esc(team&&team.name||'Equipe')+'</strong>'+roster(team)+'</div></div>';
      }
      var resultClass=match.won?'is-win':'is-loss';
      return '<article class="bsc-player-recent-match"><header class="bsc-player-recent-match-head"><span>'+modeIcon(match.mode)+' '+esc(match.mode)+' · '+esc(match.map)+' · '+esc(dateText(match.date))+'</span><div class="bsc-player-recent-match-result '+resultClass+'"><b>'+(match.won?'VITÓRIA':'DERROTA')+'</b>'+(match.brawler?'<span class="bsc-player-recent-match-pick">'+brawlerPin(match.brawler)+'<small>'+esc(match.brawler)+'</small></span>':'')+'</div></header><div class="bsc-player-recent-match-teams">'+side(match.teamA,'')+'<b>VS</b>'+side(match.teamB,'')+'</div></article>';
    }).join('')||'<div class="bsc-analysis-empty">Nenhuma partida recente encontrada no filtro atual.</div>';
    var mapHistoryMarkup=(p.mapHistory||[]).slice(0,3).map(function(x,index){
      return '<div class="bsc-player-pick-row bsc-player-map-history-row"><span class="bsc-player-pick-rank">'+(index+1)+'</span><span class="bsc-player-map-context">'+modeIcon(x.mode)+'<strong title="'+esc(x.map)+'">'+esc(x.map)+'</strong></span><span>'+fmt(x.games)+' games</span><b>'+pct(x.winRate)+' WR</b></div>';
    }).join('')||'<div class="bsc-analysis-empty">Sem mapas registrados no filtro atual.</div>';
    return '<section class="bsc-player-profile"><header class="bsc-player-profile-head">'+playerAvatar(p.tag,p.name,true)+'<div><span class="bsc-analysis-eyebrow">Player profile</span><h3>'+esc(p.name)+'</h3><p>'+esc(p.tag)+'</p>'+photoCredit+photoLookup+'</div><div class="bsc-player-profile-kpis"><div><b>'+fmt(p.games)+'</b><small>games</small></div><div><b>'+fmt(p.wins)+'</b><small>vitórias</small></div><div><b>'+pct(p.winRate)+'</b><small>win rate</small></div><div><b>'+pct(p.starrRate||0)+'</b><small>Starr Rate · '+fmt(p.starrGames||0)+' games</small></div><div><b>'+fmt(p.totalPicks)+'</b><small>picks</small></div></div></header>'+
      '<div class="bsc-player-profile-grid">'+playerPerformanceMarkup(p)+playerClassAnalyticsMarkup(p)+'<section class="bsc-analysis-panel bsc-player-panel-wide"><h3>TOP 5 PICKS</h3>'+picks+'</section>'+'<section class="bsc-analysis-panel bsc-player-panel-wide"><h3>MAPAS MAIS JOGADOS</h3>'+mapHistoryMarkup+'</section>'+
      '<section class="bsc-analysis-panel"><h3>TIMES ANTERIORES</h3><div class="bsc-player-team-history">'+teams+'</div><small class="bsc-player-hint">Passe o cursor sobre a logo para ver o nome do time.</small></section>'+
      '<section class="bsc-analysis-panel"><h3>PARCEIROS MAIS RECENTES</h3><div class="bsc-player-partners">'+partners+'</div></section>'+
      '<div class="bsc-player-last-duo-grid"><section class="bsc-analysis-panel"><h3>MELHORES TEAMMATES</h3>'+bestDuo+'</section>'+
      '<section class="bsc-analysis-panel bsc-player-panel-wide"><h3>RECENT MATCHES</h3><div class="bsc-player-recent-matches">'+recentMatchesMarkup+'</div></section></div></div></section>';
  }
  function renderPlayerProfile(node,tag){
    var target=String(tag||'').toUpperCase();if(!target)return;
    var api=API(),request=++playerRequest,box=node.querySelector('#bsc-player-profile');
    if(!box||!api||typeof api.getPlayerProfile!=='function')return;
    box.innerHTML='<div class="bsc-analysis-empty">Carregando histórico do jogador sem bloquear a navegação…</div>';
    api.getPlayerProfile(target,analysisFilterOptions()).then(function(profile){
      if(request!==playerRequest||selectedPlayerTag!==target||!box.isConnected)return;
      if(!profile||!profile.matches){box.innerHTML='<div class="bsc-analysis-empty">Não encontrei partidas deste jogador na região selecionada.</div>';return;}
      box.innerHTML=playerProfileMarkup(profile);
      if(w.BSC_ASSETS)w.BSC_ASSETS.decorar(box);
    }).catch(function(err){
      console.error('[BSC PLAYERS] Falha ao carregar perfil:',err);
      if(request===playerRequest&&box.isConnected)box.innerHTML='<div class="bsc-analysis-empty">Não foi possível montar o perfil. Tente novamente.</div>';
    });
  }
  function playerOverviewCharts(data){
    var ranked=data.slice().sort(function(a,b){return b.games-a.games;}).slice(0,8);
    var qualified=data.filter(function(x){return x.games>=5;}).sort(function(a,b){return b.winRate-a.winRate||b.games-a.games;}).slice(0,8);
    function bars(title,items,field,format){
      if(!items.length)return '<section class="bsc-player-chart"><h3>'+title+'</h3><p class="bsc-analysis-muted">Amostra insuficiente (mínimo de 5 games para WR).</p></section>';
      var max=Math.max.apply(null,items.map(function(x){return Number(x[field])||0;}))||1;
      return '<section class="bsc-player-chart"><h3>'+title+'</h3>'+items.map(function(x){var v=Number(x[field])||0;return '<div class="bsc-player-chart-row"><span>'+esc(x.name)+'</span><i><b style="width:'+Math.max(2,v/max*100).toFixed(1)+'%"></b></i><strong>'+format(v,x)+'</strong></div>';}).join('')+'</section>';
    }
    return '<div class="bsc-player-chart-grid">'+bars('Mais games · Top 8',ranked,'games',function(v){return fmt(v)+' games';})+
      bars('Maior Win Rate · Top 8',qualified,'winRate',function(v,x){return pct(v)+' · '+fmt(x.games)+' games';})+'</div>';
  }
  function renderPlayers(node,dataOverride){
    var api=API(),options=analysisFilterOptions();
    var cacheKey=[options.region,options.from,options.to,options.type,options.team,options.player,options.mode,options.map].join('|');
    var data=Array.isArray(dataOverride)?dataOverride:null;
    if(!data&&playersListCacheKey===cacheKey&&Array.isArray(playersListCache)){
      data=playersListCache;
    }
    if(!data&&api&&typeof api.getPlayersAsync==='function'){
      var request=++playersListLoadRequest;
      node.innerHTML=wrap('players',heading('Players','Pesquise por nickname ou pela tag do jogador e abra o cartão para ver o histórico individual.')+
        '<div class="bsc-analysis-empty">Carregando jogadores do histórico BSCinfos e Matcherino…</div>');
      api.getPlayersAsync(options).then(function(result){
        if(request!==playersListLoadRequest||!node.isConnected)return;
        playersListCache=Array.isArray(result)?result:[];
        playersListCacheKey=cacheKey;
        renderPlayers(node,playersListCache);
      }).catch(function(error){
        console.error('[BSC PLAYERS] Falha ao carregar jogadores:',error);
        if(request===playersListLoadRequest&&node.isConnected){
          node.innerHTML=wrap('players',heading('Players','Pesquise por nickname ou pela tag do jogador e abra o cartão para ver o histórico individual.')+
            '<div class="bsc-analysis-empty">Não foi possível carregar os jogadores. Tente novamente.</div>');
        }
      });
      return;
    }
    if(!data){
      data=api&&typeof api.getPlayers==='function'?api.getPlayers(options):[];
      if(!Array.isArray(data))data=[];
      playersListCache=data;playersListCacheKey=cacheKey;
    }
    var query=norm(playerQuery),filtered=data.filter(function(x){return !query||norm(x.name).indexOf(query)>=0||norm(x.tag).indexOf(query)>=0;});
    var totalPicks=filtered.reduce(function(a,x){return a+(Number(x.picks)||0);},0);
    var input='<div class="bsc-player-search"><span>#</span><input id="bsc-player-search" type="search" autocomplete="off" placeholder="Pesquisar por nickname ou #tag" value="'+esc(playerQuery)+'"><small>'+fmt(filtered.length)+' jogadores</small></div>';
    var cards=filtered.slice(0,120).map(function(x){
      return '<button type="button" class="bsc-player-card '+(selectedPlayerTag===x.tag?'is-selected':'')+'" data-player-tag="'+esc(x.tag)+'">'+playerAvatar(x.tag,x.name,false)+'<span class="bsc-player-card-main"><strong>'+esc(x.name)+'</strong><small>'+esc(x.tag)+'</small><span class="bsc-player-card-team">'+teamLogo(x.teamId,x.team)+'<em>'+esc(x.team||'Equipe não identificada')+'</em></span></span><span class="bsc-player-card-stats"><b>'+fmt(x.picks)+'</b><small>picks · sets</small><strong>'+pct(x.winRate)+'</strong><small>WR</small></span></button>';
    }).join('')||'<div class="bsc-analysis-empty">Nenhum jogador encontrado para essa pesquisa.</div>';
    var body=heading('Players','Pesquise por nickname ou pela tag do jogador e abra o cartão para ver o histórico individual.')+
      '<div class="bsc-analysis-kpis"><div class="bsc-analysis-kpi"><span>Jogadores no filtro</span><strong>'+fmt(data.length)+'</strong></div><div class="bsc-analysis-kpi"><span>Picks no resultado</span><strong>'+fmt(totalPicks)+'</strong></div></div>'+
      playerOverviewCharts(filtered)+input+
      '<div class="bsc-player-layout"><section class="bsc-player-results"><div class="bsc-player-card-list">'+cards+'</div></section><section id="bsc-player-profile">'+(selectedPlayerTag?'<div class="bsc-analysis-empty">Carregando perfil…</div>':'<div class="bsc-analysis-empty">Selecione um jogador para abrir suas estatísticas completas.</div>')+'</section></div>';
    node.innerHTML=wrap('players',body);
    var search=node.querySelector('#bsc-player-search');
    if(search)search.addEventListener('input',function(){
      playerQuery=this.value;
      if(selectedPlayerTag&&!data.some(function(x){return x.tag===selectedPlayerTag&&(!norm(playerQuery)||norm(x.name).indexOf(norm(playerQuery))>=0||norm(x.tag).indexOf(norm(playerQuery))>=0);}))selectedPlayerTag='';
      var value=this.value,pos=this.selectionStart;
      renderPlayers(node,data);
      var next=node.querySelector('#bsc-player-search');if(next){next.focus();try{next.setSelectionRange(pos,pos);}catch(e){}}
    });
    node.querySelectorAll('.bsc-player-card').forEach(function(card){card.addEventListener('click',function(){
      selectedPlayerTag=card.getAttribute('data-player-tag')||'';renderPlayers(node,data);
    });});
    if(selectedPlayerTag)renderPlayerProfile(node,selectedPlayerTag);
    if(w.BSC_ASSETS)w.BSC_ASSETS.decorar(node);
  }

  function teamPrimaryColor(teamId,teamName,fallback){
    var value=norm(String(teamId||'')+' '+String(teamName||''));
    var palette=[
      [/zeta|zetadivision/,'#f4f4f4'],
      [/loud/,'#23c777'],
      [/navi|natusvincere/,'#f3dc35'],
      [/fut/,'#e7edf5'],
      [/heretics/,'#d8dce5'],
      [/replytotem|totem/,'#35bd72'],
      [/tribe/,'#6bcf52'],
      [/skgaming/,'#d8e4f2'],
      [/teamqueso|queso/,'#f1a4ce'],
      [/sitetempo|tempo/,'#32a9e8'],
      [/furia/,'#e94646'],
      [/elevate/,'#bfc7d2'],
      [/crazyraccoon/,'#e8d44a']
    ];
    for(var i=0;i<palette.length;i++)if(palette[i][0].test(value))return palette[i][1];
    var sources=[w.CONFIGURACAO_MANUAL_TIMES,w.ROSTERS_AUTOMATICOS];
    for(var si=0;si<sources.length;si++){
      var root=sources[si];if(!root||typeof root!=='object')continue;
      var found=null,queue=[root],seen=0;
      while(queue.length&&seen<5000&&!found){
        var item=queue.shift();seen++;
        if(Array.isArray(item)){item.forEach(function(x){if(x&&typeof x==='object')queue.push(x)});continue;}
        if(!item||typeof item!=='object')continue;
        var id=String(item.id_time||item.id||'');
        var name=String(item.nome_time||item.nome||item.name||'');
        if((teamId&&id===String(teamId))||(!teamId&&teamName&&norm(name)===norm(teamName))){
          var color=item.primaryColor||item.primary_color||item.cor_principal||item.cor||item.color;
          if(typeof color==='string'&&/^(#[0-9a-f]{3,8}|rgba?\([^)]+\))$/i.test(color.trim()))found=color.trim();
        }
        Object.keys(item).forEach(function(key){var v=item[key];if(v&&typeof v==='object')queue.push(v)});
      }
      if(found)return found;
    }
    return fallback||'#1683ff';
  }
  function overallStatsCard(title,subtitle,visual,metrics,color){
    return '<article class="bsc-h2h-overall-side" style="--bsc-h2h-team-color:'+esc(color||'#1683ff')+'"><header>'+visual+'<div><strong>'+esc(title)+'</strong><small>'+esc(subtitle||'')+'</small></div></header><div class="bsc-h2h-overall-metrics">'+metrics.map(function(metric){return '<div><small>'+esc(metric.label)+'</small><b>'+esc(metric.value)+'</b></div>';}).join('')+'</div></article>';
  }
  function renderPlayerCompare(node){
    var api=API(),a=d.getElementById('bsc-player-compare-a'),b=d.getElementById('bsc-player-compare-b'),box=d.getElementById('bsc-player-compare-result');
    if(!api||!a||!b||!box||typeof api.getPlayerHeadToHeadAnalysis!=='function')return;
    var tagA=a.value,tagB=b.value,request=++playerCompareRequest;
    if(!tagA||!tagB||tagA===tagB){box.innerHTML='<div class="bsc-analysis-empty">Selecione dois jogadores diferentes.</div>';return;}
    var comparisonOptions={region:analysisRegion()};
    var players=api.getPlayers(comparisonOptions),pa=players.find(function(x){return x.tag===tagA;})||{tag:tagA,name:tagA},pb=players.find(function(x){return x.tag===tagB;})||{tag:tagB,name:tagB};
    var colorA=teamPrimaryColor(pa.teamId,pa.team,'#1683ff'),colorB=teamPrimaryColor(pb.teamId,pb.team,'#24b987');
    var generalA=overallStatsCard(pa.name,pa.team||'Equipe não identificada',playerAvatar(tagA,pa.name,true),[
      {label:'Games gerais',value:fmt(pa.games)},
      {label:'Vitórias',value:fmt(pa.wins)},
      {label:'Derrotas',value:fmt(Math.max(0,(pa.games||0)-(pa.wins||0)))},
      {label:'Win rate geral',value:pct(pa.winRate)},
      {label:'Picks',value:fmt(pa.picks)}
    ],colorA);
    var generalB=overallStatsCard(pb.name,pb.team||'Equipe não identificada',playerAvatar(tagB,pb.name,true),[
      {label:'Games gerais',value:fmt(pb.games)},
      {label:'Vitórias',value:fmt(pb.wins)},
      {label:'Derrotas',value:fmt(Math.max(0,(pb.games||0)-(pb.wins||0)))},
      {label:'Win rate geral',value:pct(pb.winRate)},
      {label:'Picks',value:fmt(pb.picks)}
    ],colorB);
    box.innerHTML='<div class="bsc-analysis-empty">Calculando histórico dos confrontos…</div>';
    api.getPlayerHeadToHeadAnalysis(tagA,tagB,comparisonOptions).then(function(r){
      if(request!==playerCompareRequest||!box.isConnected)return;
      if(!r||!r.games){
        box.innerHTML='<section class="bsc-h2h-overall"><h4>DADOS GERAIS · TODOS OS GAMES NO FILTRO</h4><div class="bsc-h2h-overall-grid">'+generalA+generalB+'</div></section>'+
          '<section class="bsc-h2h-direct"><h4>CONFRONTO DIRETO · UM CONTRA O OUTRO</h4><div class="bsc-analysis-empty">Não há partidas registradas entre esses jogadores nos filtros atuais.</div></section>';
        if(w.BSC_ASSETS)w.BSC_ASSETS.decorar(box);
        return;
      }
      var maxMode=Math.max(1,...r.modeStats.map(function(x){return Math.max(x.winsA,x.winsB);}));
      var modes=r.modeStats.map(function(m){return '<div class="bsc-h2h-mode-row"><span class="bsc-h2h-mode-name">'+modeIcon(m.mode)+'<strong>'+esc(m.mode)+'</strong></span><div class="bsc-h2h-mode-bars"><span class="bsc-h2h-bar-a" style="width:'+(m.winsA/maxMode*100)+'%;background:'+colorA+'"></span><span class="bsc-h2h-bar-b" style="width:'+(m.winsB/maxMode*100)+'%;background:'+colorB+'"></span></div><span class="bsc-h2h-mode-value"><b style="color:'+colorA+'">'+m.winsA+'</b><i>:</i><b style="color:'+colorB+'">'+m.winsB+'</b></span></div>';}).join('')||'<div class="bsc-analysis-empty">Sem resultados por modo.</div>';
      var history=r.history.map(function(x){var result=x.winner==='A'?'Vitória '+pa.name:(x.winner==='B'?'Vitória '+pb.name:'Sem resultado');return '<article class="bsc-h2h-scrim"><div>'+teamLogo(x.teamA.id,x.teamA.name)+'<strong>'+esc(x.teamA.name)+'</strong></div><b class="'+(x.winner==='A'?'bsc-analysis-positive':(x.winner==='B'?'bsc-analysis-negative':''))+'">'+esc(result)+'</b><div>'+teamLogo(x.teamB.id,x.teamB.name)+'<strong>'+esc(x.teamB.name)+'</strong></div><small>'+modeIcon(x.mode)+esc(x.mode)+' · '+esc(x.map)+' · '+esc(dateText(x.date))+'</small></article>';}).join('')||'<div class="bsc-analysis-empty">Sem partidas recentes.</div>';
      box.innerHTML='<section class="bsc-h2h-overall"><h4>DADOS GERAIS · TODOS OS GAMES NO FILTRO</h4><div class="bsc-h2h-overall-grid">'+generalA+generalB+'</div></section>'+
        '<section class="bsc-h2h-direct"><h4>CONFRONTO DIRETO · UM CONTRA O OUTRO</h4><div class="bsc-h2h-hero"><article style="--bsc-h2h-team-color:'+colorA+'">'+playerAvatar(tagA,pa.name,true)+'<strong>'+esc(pa.name)+'</strong><small>'+esc(tagA)+'</small><b>'+fmt(r.winsA)+'</b><small>'+pct(r.winRateA)+' de vitórias contra '+esc(pb.name)+'</small></article><span>VS</span><article style="--bsc-h2h-team-color:'+colorB+'">'+playerAvatar(tagB,pb.name,true)+'<strong>'+esc(pb.name)+'</strong><small>'+esc(tagB)+'</small><b>'+fmt(r.winsB)+'</b><small>'+pct(r.winRateB)+' de vitórias contra '+esc(pa.name)+'</small></article></div></section>'+
        '<div class="bsc-analysis-kpis bsc-h2h-kpis"><div class="bsc-analysis-kpi"><span>Games um contra o outro</span><strong>'+fmt(r.games)+'</strong></div><div class="bsc-analysis-kpi"><span>Maior sequência · '+esc(pa.name)+'</span><strong>'+fmt(r.bestStreakA)+'</strong></div><div class="bsc-analysis-kpi"><span>Maior sequência · '+esc(pb.name)+'</span><strong>'+fmt(r.bestStreakB)+'</strong></div><div class="bsc-analysis-kpi"><span>Saldo de vitórias</span><strong>'+fmt(r.winsA)+' : '+fmt(r.winsB)+'</strong></div></div>'+
        '<div class="bsc-analysis-grid"><section class="bsc-analysis-panel"><h3>VITÓRIAS POR MODO</h3>'+modes+'</section><section class="bsc-analysis-panel"><h3>EVOLUÇÃO DO CONFRONTO</h3>'+trendSvg(r.trend,pa.name,pb.name,colorA,colorB)+'</section></div>'+
        '<section class="bsc-analysis-panel"><h3>PARTIDAS RECENTES ENTRE OS JOGADORES</h3><div class="bsc-h2h-scrims">'+history+'</div></section>';
      if(w.BSC_ASSETS)w.BSC_ASSETS.decorar(box);
    }).catch(function(err){console.error('[BSC PLAYER H2H]',err);if(request===playerCompareRequest&&box.isConnected)box.innerHTML='<div class="bsc-analysis-empty">Não foi possível calcular o confronto dos jogadores.</div>';});
  }
  function trendSvg(points,nameA,nameB,colorA,colorB){
    if(!points||points.length<1)return '<div class="bsc-analysis-empty">Sem histórico suficiente para desenhar a evolução.</div>';
    var width=720,height=230,left=42,right=20,top=18,bottom=32,innerW=width-left-right,innerH=height-top-bottom;
    var series=points.slice(-40),count=series.length;
    var xy=function(v,i){
      var x=left+(count===1?innerW/2:i/(count-1)*innerW),n=Math.max(0,Math.min(100,Number(v)||0));
      return [x,top+(100-n)/100*innerH];
    };
    var path=function(key){return series.map(function(p,i){var q=xy(p[key],i);return (i?'L':'M')+q[0].toFixed(1)+' '+q[1].toFixed(1);}).join(' ');};
    var grid=[0,50,100].map(function(v){var y=top+(100-v)/100*innerH;return '<line x1="'+left+'" y1="'+y+'" x2="'+(width-right)+'" y2="'+y+'" class="bsc-h2h-grid"/><text x="7" y="'+(y+4)+'" class="bsc-h2h-axis">'+v+'%</text>';}).join('');
    return '<div class="bsc-h2h-chart"><div class="bsc-h2h-legend"><span><i class="team-a"></i>'+esc(nameA)+'</span><span><i class="team-b"></i>'+esc(nameB)+'</span><small>Win rate acumulado por partida</small></div><svg viewBox="0 0 '+width+' '+height+'" role="img" aria-label="Evolução do win rate acumulado entre as equipes">'+grid+'<path d="'+path('winRateA')+'" class="bsc-h2h-line-a"/><path d="'+path('winRateB')+'" class="bsc-h2h-line-b"/><text x="'+left+'" y="'+(height-8)+'" class="bsc-h2h-axis">Início</text><text x="'+(width-right)+'" y="'+(height-8)+'" text-anchor="end" class="bsc-h2h-axis">Mais recente</text></svg></div>';
  }
  function renderH2H(node){
    var api=API();
    if(!api){node.innerHTML=wrap('head-to-head',heading('Head to head','Compare times e jogadores.')+'<div class="bsc-analysis-empty">API indisponível.</div>');return;}
    var isPlayer=selectedH2HType==='player';
    var isBrawler=selectedH2HType==='brawler';
    if(isBrawler&&w.BSC_BRAWLER_CLASS&&typeof w.BSC_BRAWLER_CLASS.load==='function'&&
      typeof w.BSC_BRAWLER_CLASS.brawlers==='function'&&!w.BSC_BRAWLER_CLASS.brawlers().length&&
      node.dataset.bscH2HBrawlerCatalogAttempt!=='1'){
      node.dataset.bscH2HBrawlerCatalogAttempt='1';
      node.innerHTML=wrap('head-to-head',heading('Head to head','Carregando o catálogo de Brawlers para preparar a comparação.')+'<div class="bsc-analysis-empty">Carregando Brawlers…</div>');
      w.BSC_BRAWLER_CLASS.load().then(function(){
        if(node.isConnected)renderH2H(node);
      }).catch(function(error){console.warn('[BSC H2H] Brawler catalog unavailable:',error);});
      return;
    }
    var activeFilters=w.FILTROS_AVANCADOS||{};
    var h2hOptions={region:analysisRegion()};
    var filterFrom=activeFilters.data||activeFilters.inicio||'';
    var filterTo=activeFilters.data||activeFilters.fim||'';
    if(filterFrom)h2hOptions.from=filterFrom;
    if(filterTo)h2hOptions.to=filterTo;
    if(activeFilters.modo)h2hOptions.mode=activeFilters.modo;
    if(activeFilters.mapa)h2hOptions.map=activeFilters.mapa;
    if(activeFilters.time)h2hOptions.team=activeFilters.time;
    if(activeFilters.player)h2hOptions.player=activeFilters.player;
    if(activeFilters.game)h2hOptions.game=activeFilters.game;
    var typeSelect=d.getElementById('select-tipo');
    var selectedType=String(activeFilters.tipo||(typeSelect&&typeSelect.value)||'todos').trim().toLowerCase();
    if(selectedType&&selectedType!=='todos')h2hOptions.type=selectedType;
    var activeBrawlers=new Set();
    if(isBrawler&&typeof api.rows==='function'){
      api.rows(h2hOptions).forEach(function(row){
        var picked=norm(row.pick);
        if(picked&&picked!=='buzzlightyear')activeBrawlers.add(picked);
      });
    }
    var list=isBrawler
      ? ((w.BSC_BRAWLER_CLASS&&typeof w.BSC_BRAWLER_CLASS.brawlers==='function')
          ?w.BSC_BRAWLER_CLASS.brawlers().filter(function(brawler){return brawler&&activeBrawlers.has(norm(brawler.name));})
          :[])
      : (isPlayer?api.getPlayers(h2hOptions):api.getTeams(h2hOptions));
    // O seletor acompanha as partidas do recorte global atual.

    var idOf=function(x){return isBrawler?String(x.name||''):isPlayer?String(x.tag||''):String(x.id||'');};
    var nameOf=function(x){return String(x.name||idOf(x));};
    if(!list.some(function(x){return idOf(x)===selectedH2HA;}))selectedH2HA=list[0]?idOf(list[0]):'';
    if(!list.some(function(x){return idOf(x)===selectedH2HB;})||selectedH2HA===selectedH2HB){
      var second=list.find(function(x){return idOf(x)!==selectedH2HA;});selectedH2HB=second?idOf(second):'';
    }
    var choiceA=list.find(function(x){return idOf(x)===selectedH2HA;})||null;
    var choiceB=list.find(function(x){return idOf(x)===selectedH2HB;})||null;
    var opts=list.map(function(x){return '<option value="'+esc(idOf(x))+'">'+esc(nameOf(x))+(isPlayer?' · '+esc(x.tag||''):' · '+fmt(x.games)+' games')+'</option>';}).join('');
    var choicePreview=function(item){
      if(!item)return '<span class="bsc-h2h-choice-preview is-empty">Prévia indisponível</span>';
      var id=idOf(item),name=nameOf(item),visual=isBrawler?brawlerPin(id,'bsc-h2h-choice-icon'):isPlayer?playerAvatar(id,name,false):teamLogo(id,name);
      return '<span class="bsc-h2h-choice-preview">'+visual+'<span><b>'+esc(name)+'</b><small>'+esc(id)+'</small></span></span>';
    };
    var brawlerPicker=function(side,item){
      var id=item?idOf(item):'',name=item?nameOf(item):'Selecione um Brawler';
      var options=list.map(function(entry){
        var value=idOf(entry),label=nameOf(entry),selected=value===id;
        return '<button type="button" class="bsc-h2h-picker-option'+(selected?' is-selected':'')+'" data-brawler-option="'+side+'" data-value="'+esc(value)+'">'+
          brawlerPin(value,'bsc-h2h-picker-option-icon')+
          '<span><b>'+esc(label)+'</b><small>'+esc(value)+'</small></span>'+
          (selected?'<i>✓</i>':'')+'</button>';
      }).join('');
      return '<div class="bsc-h2h-brawler-picker" data-brawler-picker="'+side+'">'+
        '<button type="button" class="bsc-h2h-brawler-picker-trigger" data-brawler-trigger="'+side+'">'+
        (item?brawlerPin(id,'bsc-h2h-picker-trigger-icon'):'<span class="bsc-h2h-picker-empty-icon">?</span>')+
        '<span><b>'+esc(name)+'</b><small>'+esc(id)+'</small></span><i>⌄</i></button>'+
        '<div class="bsc-h2h-brawler-picker-menu" data-brawler-menu="'+side+'">'+
        '<input type="search" class="bsc-h2h-picker-search" data-brawler-search="'+side+'" placeholder="Buscar Brawler...">'+
        '<div class="bsc-h2h-brawler-picker-list">'+options+'</div></div></div>';
    };
    var selectorA=isBrawler?brawlerPicker('a',choiceA):'<select data-select="a">'+opts+'</select>'+choicePreview(choiceA);
    var selectorB=isBrawler?brawlerPicker('b',choiceB):'<select data-select="b">'+opts+'</select>'+choicePreview(choiceB);
    var controls='<div class="bsc-h2h-controls">'+
      '<div class="bsc-h2h-switch"><button type="button" data-kind="team" class="'+(!isPlayer&&!isBrawler?'is-active':'')+'">TIMES</button><button type="button" data-kind="player" class="'+(isPlayer?'is-active':'')+'">PLAYERS</button><button type="button" data-kind="brawler" class="'+(isBrawler?'is-active':'')+'">BRAWLERS</button></div>'+
      '<div class="bsc-analysis-controls bsc-analysis-team-selects"><label><span>'+(isPlayer?'Player A':isBrawler?'Brawler A':'Time A')+'</span>'+selectorA+'</label><label><span>'+(isPlayer?'Player B':isBrawler?'Brawler B':'Time B')+'</span>'+selectorB+'</label></div>'+
      '<div class="bsc-h2h-switch"><button type="button" data-view="direct" class="'+(selectedH2HView==='direct'?'is-active':'')+'">CONFRONTO ENTRE OS DOIS</button><button type="button" data-view="overall" class="'+(selectedH2HView==='overall'?'is-active':'')+'">DADOS GERAIS</button></div></div>';
    node.innerHTML=wrap('head-to-head',heading('Head to head','Selecione dois times, jogadores ou Brawlers para comparar.',controls));
    // Os seletores estão fora do nó de resultados; também precisam ser decorados
    // para trocar imagens locais grandes por PINs quando o catálogo terminar de carregar.
    if(w.BSC_ASSETS&&typeof w.BSC_ASSETS.decorar==='function')w.BSC_ASSETS.decorar(node);
    if(!node.dataset.bscH2HAssetListener){
      node.dataset.bscH2HAssetListener='1';
      w.addEventListener('bsc-assets-ready',function(){
        if(node.isConnected&&current==='head-to-head'&&selectedH2HType==='brawler'&&w.BSC_ASSETS&&typeof w.BSC_ASSETS.decorar==='function')w.BSC_ASSETS.decorar(node);
      });
    }
    var sa=node.querySelector('[data-select="a"]'),sb=node.querySelector('[data-select="b"]');
    if(sa)sa.value=selectedH2HA;if(sb)sb.value=selectedH2HB;
    node.querySelectorAll('[data-kind]').forEach(function(btn){btn.addEventListener('click',function(){selectedH2HType=btn.getAttribute('data-kind');selectedH2HA='';selectedH2HB='';renderH2H(node);});});
    node.querySelectorAll('[data-view]').forEach(function(btn){btn.addEventListener('click',function(){selectedH2HView=btn.getAttribute('data-view');renderH2H(node);});});
    if(sa)sa.addEventListener('change',function(){selectedH2HA=this.value;renderH2H(node);});
    if(sb)sb.addEventListener('change',function(){selectedH2HB=this.value;renderH2H(node);});
    if(isBrawler){
      node.querySelectorAll('[data-brawler-trigger]').forEach(function(button){
        button.addEventListener('click',function(){
          var picker=this.closest('.bsc-h2h-brawler-picker'),opened=picker.classList.contains('is-open');
          node.querySelectorAll('.bsc-h2h-brawler-picker.is-open').forEach(function(item){item.classList.remove('is-open');});
          if(!opened)picker.classList.add('is-open');
        });
      });
      node.querySelectorAll('[data-brawler-search]').forEach(function(input){
        input.addEventListener('input',function(){
          var query=norm(this.value),picker=this.closest('.bsc-h2h-brawler-picker');
          picker.querySelectorAll('[data-brawler-option]').forEach(function(option){
            option.hidden=query&&!norm(option.textContent).includes(query);
          });
        });
      });
      node.querySelectorAll('[data-brawler-option]').forEach(function(option){
        option.addEventListener('click',function(){
          var side=this.getAttribute('data-brawler-option'),value=this.getAttribute('data-value');
          if(side==='a')selectedH2HA=value;else selectedH2HB=value;
          renderH2H(node);
        });
      });
      node.addEventListener('click',function(event){
        if(!event.target.closest('.bsc-h2h-brawler-picker')){
          node.querySelectorAll('.bsc-h2h-brawler-picker.is-open').forEach(function(item){item.classList.remove('is-open');});
        }
      });
    }
    if(!selectedH2HA||!selectedH2HB||selectedH2HA===selectedH2HB){node.querySelector('.bsc-analysis-screen').insertAdjacentHTML('beforeend','<div class="bsc-analysis-empty">Selecione dois '+(isBrawler?'Brawlers':isPlayer?'jogadores':'times')+' diferentes.</div>');return;}
    var aItem=list.find(function(x){return idOf(x)===selectedH2HA;})||{},bItem=list.find(function(x){return idOf(x)===selectedH2HB;})||{};
    var nameA=nameOf(aItem),nameB=nameOf(bItem);
    var iconA=isBrawler?brawlerPin(nameA,'bsc-h2h-brawler-pin'):isPlayer?playerAvatar(selectedH2HA,nameA,true):teamLogo(selectedH2HA,nameA);
    var iconB=isBrawler?brawlerPin(nameB,'bsc-h2h-brawler-pin'):isPlayer?playerAvatar(selectedH2HB,nameB,true):teamLogo(selectedH2HB,nameB);
    var request=++h2hRequest,result=d.createElement('div');result.className='bsc-h2h-result';
    result.innerHTML='<div class="bsc-analysis-empty">Calculando comparação…</div>';node.querySelector('.bsc-analysis-screen').appendChild(result);
    if(isBrawler){
      var matchupBuildsPromise=typeof api.getMatcherinoBrawlerMatchupBuilds==='function'
        ?api.getMatcherinoBrawlerMatchupBuilds(nameA,nameB,h2hOptions).catch(function(error){console.warn('[BSC H2H] Builds do confronto indisponíveis:',error);return null;})
        :Promise.resolve(null);
      Promise.all([
        api.getBrawlerAnalysis(selectedH2HA,h2hOptions),
        api.getBrawlerAnalysis(selectedH2HB,h2hOptions),
        matchupBuildsPromise
      ]).then(function(pair){
        if(request!==h2hRequest||!node.isConnected)return;
        var a=pair[0],b=pair[1],matchupBuilds=pair[2]||{a:{},b:{}};
        if(!a||!b){result.innerHTML='<div class="bsc-analysis-empty">Sem dados suficientes para comparar estes Brawlers.</div>';return;}
        var matchA=(a.matchups||[]).find(function(item){return norm(item.name)===norm(nameB);});
        var matchB=(b.matchups||[]).find(function(item){return norm(item.name)===norm(nameA);});
        var sampleA=(matchA&&(matchA.winExamples||[]).slice().sort(function(x,y){return (y.timestamp||0)-(x.timestamp||0);})[0])||null;
        var sampleB=(matchB&&(matchB.winExamples||[]).slice().sort(function(x,y){return (y.timestamp||0)-(x.timestamp||0);})[0])||null;
        var percentText=function(value){
          if(value==null||value==='')return '—';
          return typeof value==='string'&&value.indexOf('%')>=0?value:pct(value);
        };
        var metrics=function(matchup,brawlerStats){
          // K/D e DPS são gerais do Brawler, não apenas dos jogos contra o rival selecionado.
          var overall=brawlerStats&&brawlerStats.performance||{};
          var kdSamples=Number(overall.kdSamples)||0;
          var dpsSamples=Number(overall.dpsSamples)||0;
          var kd=overall.kdRatio;
          if((kd===null||kd===undefined)&&Number(overall.avgDeaths)>0&&overall.avgKills!==null&&overall.avgKills!==undefined)
            kd=Number(overall.avgKills)/Number(overall.avgDeaths);
          var dps=overall.avgDps;
          return [
            {label:'PARTIDAS VS RIVAL',value:fmt(matchup&&matchup.matches||0)},
            {label:'WR% NO CONFRONTO',value:percentText(matchup&&matchup.winRate)},
            {label:'K/D GERAL',value:kd==null?'—':Number(kd).toFixed(2),samples:kdSamples},
            {label:'DPS GERAL',value:dps==null?'—':Number(dps).toFixed(1),samples:dpsSamples}
          ];
        };
        var buildSection=function(matchup,owner,external){
          var classApi=w.BSC_BRAWLER_CLASS,external=external||{};
          var hasExternalMatchup=Number(external.matches)>0;
          var gadgets=hasExternalMatchup?(external.gadgets||[]).slice():[];
          var starPowers=hasExternalMatchup?(external.starPowers||[]).slice():[];
          // Sem amostra compacta direta, usa apenas builds das linhas locais do mesmo confronto.
          if(!hasExternalMatchup){
            (matchup&&matchup.builds||[]).forEach(function(build){
              if(build.gadget)gadgets.push({name:build.gadget,uses:Number(build.matches)||0,wins:Number(build.wins)||0});
              if(build.starPower)starPowers.push({name:build.starPower,uses:Number(build.matches)||0,wins:Number(build.wins)||0});
            });
          }
          function choiceGroup(title,items,kind,total){
            var available=(items||[]).filter(function(choice){return choice&&choice.name&&Number(choice.uses)>0;})
              .sort(function(x,y){return Number(y.uses)-Number(x.uses);});
            var choice=available[0],rows='';
            if(choice){
              var icon='';
              try{if(classApi&&typeof classApi.abilityIconMarkup==='function')icon=classApi.abilityIconMarkup(owner,choice.name,kind,'bsc-h2h-loadout-icon');}catch(error){}
              var share=total?Number(choice.uses)/total*100:0;
              rows='<div class="bsc-h2h-loadout-row">'+
                '<span class="bsc-h2h-loadout-image">'+(icon||'<span class="bsc-h2h-loadout-fallback">'+(kind==='gadget'?'G':'SP')+'</span>')+'</span>'+
                '<span class="bsc-h2h-loadout-name"><b>'+esc(choice.name)+'</b><small>'+fmt(choice.uses)+' games no confronto</small></span>'+
                '<strong>'+share.toFixed(1)+'%</strong></div>';
            }
            return '<section class="bsc-h2h-loadout-group"><h5>'+title+'</h5>'+
              (rows||'<small class="bsc-h2h-loadout-empty">Sem build registrada nos confrontos entre estes Brawlers.</small>')+'</section>';
          }
          var totalG=Number(external.totalGadgetUses)||gadgets.reduce(function(s,x){return s+(Number(x.uses)||0);},0);
          var totalS=Number(external.totalStarPowerUses)||starPowers.reduce(function(s,x){return s+(Number(x.uses)||0);},0);
          return '<section class="bsc-h2h-brawler-loadouts"><header><strong>BUILDS NOS CONFRONTOS DIRETOS</strong></header>'+
            '<div class="bsc-h2h-loadout-grid">'+
            choiceGroup('GADGET MAIS USADO',gadgets,'gadget',totalG)+
            choiceGroup('STAR POWER MAIS USADO',starPowers,'starPower',totalS)+'</div></section>';
        };
        var usageSection=function(brawlerStats){
          var regions=brawlerStats&&brawlerStats.topRegions||[],main=brawlerStats&&brawlerStats.primaryRegion||regions[0]||null;
          var regionNames={SA:'América do Sul',NA:'América do Norte',EMEA:'Europa, Oriente Médio e África',EA:'Ásia Oriental',CN:'China',ALL:'Todas as regiões'};
          var regionMarkup=main
            ?(function(){
                var code=String(main.region||'').toUpperCase();
                var validRegion=['SA','NA','EMEA','EA','CN'].indexOf(code)>=0;
                var logo=validRegion
                  ?'<img src="element/'+code.toLowerCase()+'.png" alt="'+esc(code)+'" style="width:30px;height:30px;object-fit:contain;flex:0 0 30px;">'
                  :'<span style="width:30px;height:30px;display:flex;align-items:center;justify-content:center;font-size:21px;">🌎</span>';
                return '<div class="bsc-h2h-usage-primary"><small>REGIÃO PRINCIPAL DE USO</small><div style="display:flex;align-items:center;gap:10px;margin:7px 0;"><strong style="font-size:15px;">'+esc(code||'—')+'</strong>'+logo+'<strong>'+esc(regionNames[code]||code||'Não identificada')+'</strong></div><span>'+fmt(main.picks)+' picks · '+Number(main.share||0).toFixed(1)+'% do uso</span></div>';
              })()
            :'<div class="bsc-h2h-usage-primary"><small>REGIÃO PRINCIPAL DE USO</small><strong>Sem dados de região</strong></div>';
          var teams=(brawlerStats&&brawlerStats.topTeams||[]).slice(0,3).map(function(team,index){
            return '<div class="bsc-h2h-usage-row"><span class="bsc-h2h-usage-rank">'+(index+1)+'</span>'+teamLogo(team.id,team.name)+'<span class="bsc-h2h-usage-name"><b>'+esc(team.name)+'</b><small>'+fmt(team.games||0)+' partidas</small></span><strong>'+fmt(team.picks)+' picks</strong></div>';
          }).join('')||'<small class="bsc-h2h-usage-empty">Sem times identificados no histórico geral.</small>';
          var players=(brawlerStats&&brawlerStats.topPlayers||[]).slice(0,3).map(function(player,index){
            return '<div class="bsc-h2h-usage-row"><span class="bsc-h2h-usage-rank">'+(index+1)+'</span>'+playerAvatar(player.tag,player.name,false)+'<span class="bsc-h2h-usage-name"><b>'+esc(player.name||player.tag)+'</b><small>'+esc(player.tag||'')+'</small></span><strong>'+fmt(player.picks)+' picks</strong></div>';
          }).join('')||'<small class="bsc-h2h-usage-empty">Sem jogadores identificados no histórico geral.</small>';
          return '<section class="bsc-h2h-usage"><header><strong>USO GERAL DO BRAWLER</strong></header>'+regionMarkup+
            '<div class="bsc-h2h-usage-columns"><div><h5>TOP 3 TIMES</h5>'+teams+'</div><div><h5>TOP 3 PLAYERS</h5>'+players+'</div></div></section>';
        };
        var entityCard=function(item,visual,matchup,externalBuilds){
          var owner=item.brawler||item.name;
          var values=metrics(matchup,item).map(function(metric){
            return '<div><small>'+metric.label+'</small><b>'+metric.value+'</b>'+
              (metric.samples?'<em>'+fmt(metric.samples)+' relatórios</em>':'')+'</div>';
          }).join('');
          return '<article class="bsc-h2h-brawler-card"><header>'+visual+'<span><strong>'+esc(owner)+'</strong><small>'+fmt(matchup&&matchup.matches||0)+' partidas contra o rival</small></span></header>'+
            '<div class="bsc-h2h-brawler-metrics">'+values+'</div>'+
            buildSection(matchup,owner,externalBuilds)+usageSection(item)+'</article>';
        };
        var gamesA=Number(matchA&&matchA.matches)||0,gamesB=Number(matchB&&matchB.matches)||0;
        var gamesBetween=Math.max(gamesA,gamesB);
        var winsA=Number(matchA&&matchA.wins)||0,winsB=Number(matchB&&matchB.wins)||0;
        var duelSummary='<section class="bsc-h2h-brawler-direct-summary">'+
          '<div><small>VITÓRIAS · '+esc(nameA)+'</small><strong>'+fmt(winsA)+'</strong></div>'+
          '<div><small>TOTAL DE PARTIDAS</small><strong>'+fmt(gamesBetween)+'</strong></div>'+
          '<div><small>VITÓRIAS · '+esc(nameB)+'</small><strong>'+fmt(winsB)+'</strong></div>'+
          '</section>';
        result.innerHTML='<section class="bsc-analysis-panel bsc-h2h-brawler-comparison"><header><div>'+iconA+'<strong>'+esc(nameA)+'</strong></div><b>VS</b><div>'+iconB+'<strong>'+esc(nameB)+'</strong></div></header>'+
          duelSummary+
          '<div class="bsc-h2h-brawler-grid">'+entityCard(a,iconA,matchA,matchupBuilds.a)+entityCard(b,iconB,matchB,matchupBuilds.b)+'</div></section>';
        if(w.BSC_ASSETS)w.BSC_ASSETS.decorar(result);
      }).catch(function(err){
        console.error('[BSC H2H Brawlers]',err);
        if(request===h2hRequest)result.innerHTML='<div class="bsc-analysis-empty">Não foi possível calcular a comparação entre Brawlers.</div>';
      });
      return;
    }
    if(selectedH2HView==='overall'){
      Promise.all([api.getEntityOverview(selectedH2HType,selectedH2HA,h2hOptions),api.getEntityOverview(selectedH2HType,selectedH2HB,h2hOptions)]).then(function(pair){
        if(request!==h2hRequest||!node.isConnected)return;
        var a=pair[0],b=pair[1];if(!a||!b){result.innerHTML='<div class="bsc-analysis-empty">Sem partidas suficientes nos filtros atuais.</div>';return;}
        var statCard=function(x,visual){return overallStatsCard(x.name||'',x.team||'Todas as partidas no filtro',visual,[
          {label:'Partidas',value:fmt(x.games)},{label:'Vitórias',value:fmt(x.wins)},{label:'Derrotas',value:fmt(x.losses)},{label:'Win rate',value:pct(x.winRate)},{label:'Picks',value:fmt(x.totalPicks)}
        ]);};
        var modes={};mainModeStats(a.modeStats).forEach(function(m){modes[norm(m.mode)]={mode:m.mode,a:m,b:null};});
        mainModeStats(b.modeStats).forEach(function(m){var k=norm(m.mode);if(!modes[k])modes[k]={mode:m.mode,a:null,b:m};else modes[k].b=m;});
        var modeRows=Object.keys(modes).map(function(k){var m=modes[k],wa=m.a?Number(m.a.winRate)||0:0,wb=m.b?Number(m.b.winRate)||0:0;
          return '<div class="bsc-h2h-mode-row"><span class="bsc-h2h-mode-name">'+modeIcon(m.mode)+'<strong>'+esc(m.mode)+'</strong></span><div class="bsc-h2h-mode-bars"><span class="bsc-h2h-bar-a" style="width:'+wa+'%"></span><span class="bsc-h2h-bar-b" style="width:'+wb+'%"></span></div><span class="bsc-h2h-mode-value"><b>'+wa.toFixed(1)+'%</b><i>:</i><b>'+wb.toFixed(1)+'%</b></span></div>';
        }).join('')||'<div class="bsc-analysis-empty">Sem partidas por modo.</div>';
        var topPicks=function(x){return (x.topPicks||[]).map(function(p){return '<div class="bsc-player-pick-row bsc-h2h-top-pick-row">'+brawlerPin(p.brawler)+'<strong>'+esc(p.brawler)+'</strong><span>'+fmt(p.picks)+' picks</span><b>'+pct(p.winRate)+'</b></div>';}).join('')||'<p class="bsc-analysis-muted">Sem picks.</p>';};
        var trendLength=Math.max((a.trend||[]).length,(b.trend||[]).length),overallTrend=[];
        for(var ti=0;ti<trendLength;ti++){
          var ta=(a.trend||[])[ti]||(a.trend||[])[(a.trend||[]).length-1]||{},tb=(b.trend||[])[ti]||(b.trend||[])[(b.trend||[]).length-1]||{};
          overallTrend.push({winRateA:Number(ta.winRateA)||0,winRateB:Number(tb.winRateA)||0});
        }
        result.innerHTML='<section class="bsc-h2h-overall"><h4>DADOS GERAIS · TODAS AS PARTIDAS</h4><div class="bsc-h2h-overall-grid">'+statCard(a,iconA)+statCard(b,iconB)+'</div></section>'+
          '<section class="bsc-analysis-panel"><h3>WIN RATE POR MODO</h3>'+modeRows+'</section>'+
          '<div class="bsc-h2h-overall-grid"><section class="bsc-analysis-panel"><h3>TOP PICKS · '+esc(nameA)+'</h3>'+topPicks(a)+'</section><section class="bsc-analysis-panel"><h3>TOP PICKS · '+esc(nameB)+'</h3>'+topPicks(b)+'</section></div>'+
          '<section class="bsc-analysis-panel"><h3>EVOLUÇÃO GERAL</h3>'+trendSvg(overallTrend,nameA,nameB)+'</section>';
        if(w.BSC_ASSETS)w.BSC_ASSETS.decorar(result);
      }).catch(function(err){console.error('[BSC H2H geral]',err);if(request===h2hRequest)result.innerHTML='<div class="bsc-analysis-empty">Não foi possível calcular os dados gerais.</div>';});
      return;
    }
    var query=isPlayer
      ? api.getPlayerHeadToHeadAnalysis(selectedH2HA,selectedH2HB,h2hOptions)
      : api.getHeadToHeadAnalysis(selectedH2HA,selectedH2HB,h2hOptions);
    Promise.resolve(query).then(function(r){
      if(request!==h2hRequest||!node.isConnected)return;
      if(!r||!r.games){result.innerHTML='<div class="bsc-analysis-empty">Não há partidas entre '+esc(nameA)+' e '+esc(nameB)+' nos filtros atuais. Experimente DADOS GERAIS.</div>';return;}
      var directModes=mainModeStats(r.modeStats);
      var max=Math.max(1,...directModes.map(function(m){return Math.max(m.winsA||0,m.winsB||0);}));
      var modeRows=directModes.map(function(m){return '<div class="bsc-h2h-mode-row"><span class="bsc-h2h-mode-name">'+modeIcon(m.mode)+'<strong>'+esc(m.mode)+'</strong></span><div class="bsc-h2h-mode-bars"><span class="bsc-h2h-bar-a" style="width:'+(m.winsA/max*100)+'%"></span><span class="bsc-h2h-bar-b" style="width:'+(m.winsB/max*100)+'%"></span></div><span class="bsc-h2h-mode-value"><b>'+fmt(m.winsA)+'</b><i>:</i><b>'+fmt(m.winsB)+'</b></span></div>';}).join('')||'<p class="bsc-analysis-muted">Sem partidas por modo.</p>';
      var history=(r.history||r.recentScrims||[]).slice(0,20).map(function(x){
        var rawWinner=String(x.winner||x.winnerId||x.winner_id||'');
        var teamAId=String(x.teamA&&x.teamA.id||x.teamAId||'');
        var teamBId=String(x.teamB&&x.teamB.id||x.teamBId||'');
        var teamAName=String(x.teamA&&x.teamA.name||x.teamAName||'');
        var teamBName=String(x.teamB&&x.teamB.name||x.teamBName||'');
        var winnerSide=rawWinner==='A'||rawWinner===String(selectedH2HA)||rawWinner===teamAId||rawWinner.toLowerCase()===teamAName.toLowerCase()?'A':
          rawWinner==='B'||rawWinner===String(selectedH2HB)||rawWinner===teamBId||rawWinner.toLowerCase()===teamBName.toLowerCase()?'B':'';
        var winner=winnerSide==='A'?'Vitória '+nameA:(winnerSide==='B'?'Vitória '+nameB:'Sem resultado');
        return '<article class="bsc-h2h-scrim"><div>'+teamLogo(x.teamA&&x.teamA.id,x.teamA&&x.teamA.name)+'<strong>'+esc(x.teamA&&x.teamA.name||nameA)+'</strong></div><b>'+esc(winner)+'</b><div>'+teamLogo(x.teamB&&x.teamB.id,x.teamB&&x.teamB.name)+'<strong>'+esc(x.teamB&&x.teamB.name||nameB)+'</strong></div><small>'+modeIcon(x.mode)+esc(x.mode||'Modo não informado')+' · '+esc(x.map||'Mapa não informado')+' · '+esc(dateText(x.date))+'</small></article>';
      }).join('')||'<div class="bsc-analysis-empty">Sem histórico recente.</div>';
      result.innerHTML='<section class="bsc-h2h-direct"><h4>CONFRONTO DIRETO</h4><div class="bsc-h2h-hero"><article>'+iconA+'<strong>'+esc(nameA)+'</strong><small>'+esc(selectedH2HA)+'</small><b>'+fmt(r.winsA)+'</b><small>'+pct(r.winRateA)+' de vitórias</small></article><span>VS</span><article>'+iconB+'<strong>'+esc(nameB)+'</strong><small>'+esc(selectedH2HB)+'</small><b>'+fmt(r.winsB)+'</b><small>'+pct(r.winRateB)+' de vitórias</small></article></div></section>'+
        '<div class="bsc-analysis-kpis bsc-h2h-kpis"><div class="bsc-analysis-kpi"><span>Partidas entre os dois</span><strong>'+fmt(r.games)+'</strong></div><div class="bsc-analysis-kpi"><span>Maior sequência · '+esc(nameA)+'</span><strong>'+fmt(r.bestStreakA)+'</strong></div><div class="bsc-analysis-kpi"><span>Maior sequência · '+esc(nameB)+'</span><strong>'+fmt(r.bestStreakB)+'</strong></div><div class="bsc-analysis-kpi"><span>Placar</span><strong>'+fmt(r.winsA)+' : '+fmt(r.winsB)+'</strong></div></div>'+
        '<div class="bsc-analysis-grid"><section class="bsc-analysis-panel"><h3>RESULTADOS POR MODO</h3>'+modeRows+'</section><section class="bsc-analysis-panel"><h3>EVOLUÇÃO DO CONFRONTO</h3>'+trendSvg(r.trend,nameA,nameB)+'</section></div>'+
        '<section class="bsc-analysis-panel"><h3>PARTIDAS RECENTES</h3><div class="bsc-h2h-scrims">'+history+'</div></section>';
      if(w.BSC_ASSETS)w.BSC_ASSETS.decorar(result);
    }).catch(function(err){console.error('[BSC H2H]',err);if(request===h2hRequest)result.innerHTML='<div class="bsc-analysis-empty">Não foi possível calcular o confronto.</div>';});
  }
  var renderers={players:renderPlayers,'head-to-head':renderH2H};
  function open(key,focusTag){
    if(key==='players'&&focusTag){selectedPlayerTag=String(focusTag).toUpperCase();playerQuery=selectedPlayerTag;}
    if(!renderers[key])return;
    var node=ensure(key);if(!node)return;
    d.querySelectorAll('.tela-secao').forEach(function(x){x.classList.remove('tela-ativa');x.classList.add('tela-oculta');});
    node.classList.remove('tela-oculta');node.classList.add('tela-ativa');
    current=key;
    var region=w.REGIAO_ATUAL||'ALL',menu=d.getElementById('sa-menu-btn');
    if(menu)menu.textContent=String(region).toUpperCase()+' ▼ ('+key.toUpperCase()+')';
    d.querySelectorAll('.side-screen-link').forEach(function(x){x.classList.toggle('active',x.dataset.screen===key);});
    if(API())renderers[key](node);
    else node.innerHTML=wrap(key,heading('Carregando análise','A API local está inicializando.')+'<div class="bsc-analysis-empty">Aguardando o histórico de partidas.</div>');
    if(key==='players')loadPhotos().then(function(){if(current==='players')renderPlayers(node);});
  }
  loadPhotos().then(function(){w.BSC_PLAYER_PHOTOS_READY=true;w.dispatchEvent(new CustomEvent('bscinfos:player-photos-ready'));});
  w.BSC_ANALYSIS_PANELS={
    open:open,
    openPlayer:function(tag){open('players',tag);},
    refresh:function(){if(current&&renderers[current])open(current);}
  };
  w.addEventListener('bscinfos:data-ready',function(){if(current&&renderers[current])open(current);});
  w.addEventListener('bscinfos:analytics-api-ready',function(){if(current&&renderers[current])open(current);});
})(window,document);
