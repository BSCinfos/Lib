/* L.I.B — painel exclusivo ADMIN */
(function(w,d){
  'use strict';
  const ROOT='bsc-lib-ai-root';
  function admin(){
    try{return typeof w.BSC_USER==='function' && String(w.BSC_USER()||'').trim().toLowerCase()==='admin' &&
      !(typeof w.BSC_IS_TRIAL==='function' && w.BSC_IS_TRIAL());}
    catch(e){return false;}
  }
  if(!admin() || d.getElementById(ROOT)) return;
  const footer=d.querySelector('.bsc-social-footer');
  if(!footer) return;
  if(w.getComputedStyle(footer).position==='static') footer.style.position='relative';

  const css="\n.lib-ai-launcher{position:absolute;right:14px;bottom:100%;z-index:2;display:flex;flex-direction:column;align-items:center;width:148px;min-height:0;padding:0!important;border:0!important;border-radius:0!important;background:transparent!important;box-shadow:none!important;appearance:none!important;-webkit-appearance:none!important;color:inherit;cursor:pointer;outline:none}\n.lib-ai-stage{position:relative;display:block;width:100%;height:118px;pointer-events:none;background:transparent!important;border:0!important;box-shadow:none!important}\n.lib-ai-mascot{position:absolute;right:0;bottom:-3px;width:126px;height:108px;background:transparent url('lib-ai/gato-frames/mascote.webp') no-repeat center bottom/contain;border:0!important;border-radius:0!important;box-shadow:none!important;animation:lib-ai-idle 2.8s ease-in-out infinite;filter:drop-shadow(0 7px 9px #0006)}\n.lib-ai-mascot[data-state=fala],.lib-ai-dock-mascot[data-state=fala]{animation:lib-ai-talk .52s ease-in-out infinite alternate;filter:drop-shadow(0 7px 9px #0006) brightness(1.12) saturate(1.12)}\n.lib-ai-mascot[data-state=cansado],.lib-ai-dock-mascot[data-state=cansado]{animation:lib-ai-tired 3.4s ease-in-out infinite;filter:grayscale(.4) brightness(.8)}\n@keyframes lib-ai-idle{0%,100%{transform:translateY(0) rotate(-1deg)}50%{transform:translateY(-7px) rotate(1.4deg)}}\n@keyframes lib-ai-talk{0%{transform:translateY(0) scale(1)}100%{transform:translateY(-4px) scale(1.045)}}\n@keyframes lib-ai-tired{0%,100%{transform:translateY(0)}50%{transform:translateY(-2px)}}\n.lib-ai-backdrop{position:fixed;inset:0;z-index:110000;background:#0009;opacity:0;visibility:hidden;transition:.25s}\n.lib-ai-backdrop.open{opacity:1;visibility:visible}\n.lib-ai-drawer{position:fixed;z-index:110001;top:0;right:0;bottom:0;display:flex;flex-direction:column;width:min(var(--lib-ai-width,470px),94vw);height:100dvh;overflow:hidden;border-left:1px solid #4bbf77;background:linear-gradient(160deg,#101b14,#0b1110 55%,#11131a);color:#f1f5f2;transform:translateX(103%);transition:transform .32s cubic-bezier(.2,.8,.2,1);box-shadow:-22px 0 70px #0008}\n.lib-ai-drawer.open{transform:translateX(0)}\n.lib-ai-resize-handle{position:absolute;z-index:5;top:0;bottom:0;left:0;width:9px;cursor:ew-resize;touch-action:none;background:transparent}\n.lib-ai-resize-handle:after{content:\"\";position:absolute;top:42%;bottom:42%;left:3px;width:3px;border-radius:6px;background:#62d894;opacity:.65}\n.lib-ai-header{display:flex;align-items:center;gap:12px;padding:15px 16px 15px 20px;border-bottom:1px solid #ffffff18;background:#07100bc7}\n.lib-ai-brand-copy{flex:1}\n.lib-ai-brand-copy b{display:block;font-size:15px;letter-spacing:1px}\n.lib-ai-brand-copy small{display:block;margin-top:4px;color:#a3b4a9;font-size:10px}\n.lib-ai-close{width:34px;height:34px;border:1px solid #ffffff22;border-radius:9px;background:#a72537;color:#fff;font-size:22px;cursor:pointer}\n.lib-ai-intro{padding:10px 16px 10px 20px;color:#aebfb4;font-size:11px;line-height:1.5;border-bottom:1px solid #ffffff0d}\n.lib-ai-shortcuts{display:flex;gap:7px;overflow-x:auto;padding:9px 14px 9px 20px}\n.lib-ai-shortcut{flex:0 0 auto;padding:7px 10px;border:1px solid #53c47e44;border-radius:30px;background:#236f4124;color:#bde9ca;font-size:10px;font-weight:800;cursor:pointer}\n.lib-ai-messages{display:flex;flex:1;flex-direction:column;gap:12px;overflow:auto;min-height:0;padding:14px 13px 12px 20px}\n.lib-ai-message{display:flex;flex-direction:column;gap:7px;max-width:94%}\n.lib-ai-message.user{align-self:flex-end;align-items:flex-end}\n.lib-ai-message.assistant{align-self:flex-start;align-items:flex-start}\n.lib-ai-meta{padding:0 3px;color:#84968a;font-size:9px;font-weight:800;letter-spacing:.7px}\n.lib-ai-bubble{padding:11px 12px;border:1px solid #ffffff14;border-radius:13px;background:#ffffff0e;color:#e8eee9;font-size:12px;line-height:1.55;white-space:pre-wrap;overflow-wrap:anywhere}\n.lib-ai-message.user .lib-ai-bubble{background:#1e7040a0;color:#f4fff7;border-bottom-right-radius:4px}\n.lib-ai-cards{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:7px;width:100%}\n.lib-ai-card{display:flex;align-items:center;gap:8px;min-width:0;padding:9px;border:1px solid #53c47e33;border-radius:10px;background:#153723e8}\n.lib-ai-icon{display:grid;place-items:center;width:32px;height:32px;flex:0 0 32px;overflow:hidden;border-radius:8px;background:#ffffff12;color:#b9f2ca;font-size:12px;font-weight:900}\n.lib-ai-icon img{width:100%;height:100%;object-fit:contain}\n.lib-ai-card-copy{min-width:0}\n.lib-ai-name{font-size:10px;font-weight:850;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}\n.lib-ai-value{margin-top:3px;color:#7ee0a3;font-size:17px;font-weight:1000;font-variant-numeric:tabular-nums}\n.lib-ai-detail{margin-top:3px;color:#9aaca0;font-size:9px;line-height:1.3}\n.lib-ai-chart{width:100%;padding:11px;border:1px solid #ffffff18;border-radius:11px;background:#050c09a6}\n.lib-ai-chart h4{margin:0 0 10px;font-size:11px}\n.lib-ai-row{display:grid;grid-template-columns:90px 1fr 48px;align-items:center;gap:8px;margin:8px 0;font-size:10px}\n.lib-ai-bar{height:8px;overflow:hidden;border-radius:9px;background:#ffffff16}\n.lib-ai-bar i{display:block;height:100%;border-radius:9px;background:linear-gradient(90deg,#25834e,#7ee0a3)}\n.lib-ai-row b{text-align:right;color:#bce9ca;font-variant-numeric:tabular-nums}\n.lib-ai-typing{display:flex;gap:4px;padding:12px}\n.lib-ai-typing i{width:6px;height:6px;flex:0 0 6px;border-radius:50%;background:#8adba6;transform:scale(1);animation:lib-ai-dot 1.05s ease-in-out infinite}\n.lib-ai-typing i:nth-child(2){animation-delay:.18s}\n.lib-ai-typing i:nth-child(3){animation-delay:.36s}\n@keyframes lib-ai-dot{0%,70%,100%{transform:scale(1);opacity:1}35%{transform:scale(.35);opacity:.45}}\n.lib-ai-compose{display:flex;flex:0 0 auto;gap:8px;padding:10px 13px 7px 20px;border-top:1px solid #ffffff18;background:#080f0b;position:relative;z-index:2}\n.lib-ai-input{flex:1;min-width:0;max-height:115px;resize:vertical;padding:11px;border:1px solid #ffffff20;border-radius:10px;background:#ffffff0c;color:#f2f7f3;font:inherit;font-size:12px;outline:none}\n.lib-ai-send{width:42px;flex:0 0 42px;border:0;border-radius:10px;background:#1c7541;color:white;font-size:19px;font-weight:900;cursor:pointer}\n.lib-ai-send:disabled,.lib-ai-input:disabled{opacity:.5}\n.lib-ai-mascot-dock{height:77px;flex:0 0 77px;position:relative;display:flex;justify-content:flex-end;align-items:flex-end;overflow:hidden;padding:0 18px 0 0;background:linear-gradient(180deg,#080f0b 0%,#080f0b 45%,#0d1710 100%)}\n.lib-ai-dock-mascot{display:block;width:104px;height:76px;background:transparent url('lib-ai/gato-frames/mascote.webp') no-repeat center bottom/contain;animation:lib-ai-idle 2.8s ease-in-out infinite;filter:drop-shadow(0 4px 7px #0006)}\n.lib-ai-root{position:relative;z-index:110002}\n@media(max-width:520px){.lib-ai-launcher{right:8px;width:128px}.lib-ai-stage{height:100px}.lib-ai-mascot{width:112px;height:94px}.lib-ai-cards{grid-template-columns:1fr}.lib-ai-drawer{width:100vw;max-width:100vw}.lib-ai-resize-handle{display:none}.lib-ai-header{padding-left:15px}.lib-ai-intro,.lib-ai-shortcuts,.lib-ai-messages,.lib-ai-compose{padding-left:12px}.lib-ai-mascot-dock{height:70px;flex-basis:70px}}\n";
  const style=d.createElement('style');style.textContent=css;style.dataset.libAi='1';d.head.appendChild(style);
  const el=(tag,cls,txt)=>{const n=d.createElement(tag);if(cls)n.className=cls;if(txt!=null)n.textContent=txt;return n;};
  const launcher=el('button','lib-ai-launcher');launcher.type='button';launcher.setAttribute('aria-label','Abrir assistente L.I.B');launcher.setAttribute('aria-expanded','false');
  const stage=el('span','lib-ai-stage'),mascot=el('span','lib-ai-mascot');mascot.dataset.state='oi';stage.appendChild(mascot);launcher.appendChild(stage);
  const root=el('div','lib-ai-root');root.id=ROOT;
  const backdrop=el('div','lib-ai-backdrop');backdrop.setAttribute('aria-hidden','true');
  const drawer=el('aside','lib-ai-drawer');drawer.setAttribute('aria-label','Chat L.I.B');drawer.setAttribute('aria-hidden','true');
  const header=el('header','lib-ai-header');
  const brand=el('div','lib-ai-brand-copy');brand.appendChild(el('b','', 'L.I.B'));brand.appendChild(el('small','','BSCINFOS INTELLIGENCE BOT'));header.appendChild(brand);
  const close=el('button','lib-ai-close','×');close.type='button';close.setAttribute('aria-label','Fechar chat');header.appendChild(close);
  const intro=el('div','lib-ai-intro','Consulte META, times, regiões e Brawlers. Os números vêm da Analytics API disponível nesta página.');
  const shortcuts=el('div','lib-ai-shortcuts');
  const messages=el('div','lib-ai-messages');messages.setAttribute('aria-live','polite');
  const form=el('form','lib-ai-compose'),input=el('textarea','lib-ai-input');input.rows=1;input.maxLength=3000;input.placeholder='Pergunte sobre META, times, regiões...';input.setAttribute('aria-label','Mensagem para a L.I.B');
  const send=el('button','lib-ai-send','➤');send.type='submit';send.setAttribute('aria-label','Enviar mensagem');form.appendChild(input);form.appendChild(send);
  const resizeHandle=el('div','lib-ai-resize-handle');resizeHandle.setAttribute('role','separator');resizeHandle.setAttribute('aria-label','Redimensionar largura do chat');resizeHandle.tabIndex=0;
  const dock=el('div','lib-ai-mascot-dock'),dockMascot=el('span','lib-ai-dock-mascot');dockMascot.dataset.state='oi';dock.appendChild(dockMascot);
  drawer.appendChild(resizeHandle);drawer.appendChild(header);drawer.appendChild(intro);drawer.appendChild(shortcuts);drawer.appendChild(messages);drawer.appendChild(form);drawer.appendChild(dock);
  root.appendChild(backdrop);root.appendChild(drawer);footer.appendChild(launcher);d.body.appendChild(root);
  let opened=false,busy=false,conversation=[];
  const setFace=s=>{mascot.dataset.state=s;dockMascot.dataset.state=s;};
  function scroll(){messages.scrollTop=messages.scrollHeight;}
  function append(role,text){const item=el('article','lib-ai-message '+role);item.appendChild(el('div','lib-ai-meta',role==='user'?'ADMIN':'L.I.B'));item.appendChild(el('div','lib-ai-bubble',text));messages.appendChild(item);scroll();return item;}
  function toggle(open){opened=!!open;drawer.classList.toggle('open',opened);backdrop.classList.toggle('open',opened);drawer.setAttribute('aria-hidden',String(!opened));launcher.setAttribute('aria-expanded',String(opened));d.body.classList.toggle('lib-ai-open',opened);setFace(opened?'fala':'oi');if(opened)setTimeout(()=>input.focus(),180);}
  launcher.addEventListener('click',()=>toggle(!opened));close.addEventListener('click',()=>toggle(false));backdrop.addEventListener('click',()=>toggle(false));

  const widthKey='bsc_lib_chat_width_v1';
  try{
    const savedWidth=Number(localStorage.getItem(widthKey));
    if(savedWidth>=360&&savedWidth<=Math.min(900,window.innerWidth*.94))drawer.style.setProperty('--lib-ai-width',savedWidth+'px');
  }catch(e){}
  let resizePointer=null;
  resizeHandle.addEventListener('pointerdown',function(e){
    if(window.innerWidth<=520)return;
    e.preventDefault();resizePointer=e.pointerId;
    try{resizeHandle.setPointerCapture(e.pointerId);}catch(_){}
    drawer.style.transition='none';d.body.style.userSelect='none';
  });
  resizeHandle.addEventListener('pointermove',function(e){
    if(resizePointer!==e.pointerId)return;
    const width=Math.max(360,Math.min(900,window.innerWidth*.94,window.innerWidth-e.clientX));
    drawer.style.setProperty('--lib-ai-width',width+'px');
    try{localStorage.setItem(widthKey,String(Math.round(width)));}catch(_){}
  });
  function endResize(e){
    if(resizePointer===null||(e&&e.pointerId!==resizePointer))return;
    resizePointer=null;drawer.style.transition='';d.body.style.userSelect='';
  }
  resizeHandle.addEventListener('pointerup',endResize);
  resizeHandle.addEventListener('pointercancel',endResize);
  resizeHandle.addEventListener('keydown',function(e){
    if(e.key!=='ArrowLeft'&&e.key!=='ArrowRight')return;
    e.preventDefault();
    const current=drawer.getBoundingClientRect().width;
    const delta=e.key==='ArrowLeft'?24:-24;
    const width=Math.max(360,Math.min(900,window.innerWidth*.94,current+delta));
    drawer.style.setProperty('--lib-ai-width',width+'px');
    try{localStorage.setItem(widthKey,String(Math.round(width)));}catch(_){}
  });

  d.addEventListener('keydown',e=>{if(e.key==='Escape'&&opened)toggle(false);});
  function norm(s){return String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();}
  function iconFor(card){
    const type=String(card.type||'').toLowerCase(),name=String(card.name||'');
    try{if(type==='brawler'&&w.BSC_ASSETS&&w.BSC_ASSETS.pin)return w.BSC_ASSETS.pin(name);if(type==='mode'&&w.BSC_ASSETS&&w.BSC_ASSETS.modoUrl)return w.BSC_ASSETS.modoUrl(name);}catch(e){}
    if(type==='team'&&card.id)return 'element/teams/'+String(card.id).toLowerCase().replace(/[^a-z0-9_-]/g,'')+'.png';
    if(type==='region')return 'element/'+String(card.id||name).toLowerCase().replace(/[^a-z0-9_-]/g,'')+'.png';
    return '';
  }
  function cards(parent,list){
    if(!Array.isArray(list)||!list.length)return;
    const grid=el('div','lib-ai-cards');
    list.slice(0,8).forEach(c=>{
      if(!c||typeof c!=='object')return;
      const tile=el('div','lib-ai-card'),ico=el('div','lib-ai-icon'),src=iconFor(c);
      if(src){const img=el('img');img.alt='';img.src=src;img.onerror=()=>{img.remove();ico.textContent=String(c.name||'?').charAt(0).toUpperCase();};ico.appendChild(img);}
      else ico.textContent=String(c.name||'?').charAt(0).toUpperCase();
      const copy=el('div','lib-ai-card-copy');copy.appendChild(el('div','lib-ai-name',c.name||c.label||'Indicador'));
      if(c.value!=null&&String(c.value)!=='')copy.appendChild(el('div','lib-ai-value',String(c.value)));
      if(c.label&&c.label!==c.name)copy.appendChild(el('div','lib-ai-detail',c.label));
      if(c.detail)copy.appendChild(el('div','lib-ai-detail',c.detail));
      tile.appendChild(ico);tile.appendChild(copy);grid.appendChild(tile);
    });
    if(grid.children.length)parent.appendChild(grid);
  }
  function chart(parent,c){
    if(!c||!Array.isArray(c.labels)||!Array.isArray(c.values))return;
    const count=Math.min(8,c.labels.length,c.values.length),values=c.values.slice(0,count).map(Number);
    if(!count||!values.every(Number.isFinite))return;
    const box=el('section','lib-ai-chart');box.appendChild(el('h4','',c.title||'Comparação'));
    const maxAbs=Math.max(1,...values.map(v=>Math.abs(v)));for(let i=0;i<count;i++){const row=el('div','lib-ai-row'),track=el('div','lib-ai-bar'),bar=el('i');row.appendChild(el('span','',c.labels[i]));bar.style.width=Math.max(2,Math.abs(values[i])/maxAbs*100)+'%';track.appendChild(bar);row.appendChild(track);row.appendChild(el('b','',values[i].toLocaleString('pt-BR')+(c.unit||'')));box.appendChild(row);}
    parent.appendChild(box);
  }
  function render(reply){
    const item=el('article','lib-ai-message assistant');item.appendChild(el('div','lib-ai-meta','L.I.B'));
    if(reply.text)item.appendChild(el('div','lib-ai-bubble',reply.text));cards(item,reply.cards);chart(item,reply.chart);
    if(!item.children.length)item.appendChild(el('div','lib-ai-bubble','Não encontrei dados suficientes para responder.'));
    messages.appendChild(item);scroll();
  }

  function regionFrom(q){const s=String(q||'').toUpperCase();if(/\b(TODAS AS REGIOES|TODAS AS REGIÕES|GERAL|GLOBAL|ALL REGIONS)\b/.test(s))return 'ALL';if(/\b(SOUTH AMERICA|AMERICA DO SUL|AMÉRICA DO SUL)\b/.test(s))return 'SA';if(/\b(NORTH AMERICA|AMERICA DO NORTE|AMÉRICA DO NORTE)\b/.test(s))return 'NA';const m=s.match(/\b(EMEA|SA|NA|EA|CN)\b/);return m?m[1]:String(w.REGIAO_ATUAL||'ALL').toUpperCase();}
  let privateIndexPromise=null,classCatalogPromise=null;

  let analyticsBootPromise=null;
  function loadLibModule(src,label){
    return new Promise(function(resolve,reject){
      const script=d.createElement('script');script.async=true;script.dataset.libAiModule=label;script.src=src;
      script.onload=function(){resolve();};script.onerror=function(){reject(new Error('Não foi possível carregar o módulo '+label+'.'));};d.head.appendChild(script);
    });
  }
  function loadPublicHistory(){
    return new Promise(function(resolve,reject){
      if(!w.BSC_DADOS||typeof w.BSC_DADOS.papaHistorico!=='function'){reject(new Error('O leitor do histórico não foi carregado.'));return;}
      let settled=false;
      const timer=setTimeout(function(){if(settled)return;settled=true;reject(new Error('A leitura do histórico excedeu o tempo limite. Tente novamente.'));},120000);
      function finish(error,value){if(settled)return;settled=true;clearTimeout(timer);if(error)reject(error);else resolve(value);}
      try{
        w.BSC_DADOS.papaHistorico({
          header:true,skipEmptyLines:true,
          complete:function(result){
            const rows=result&&Array.isArray(result.data)?result.data:[];
            if(!rows.length){
              const detail=result&&Array.isArray(result.errors)&&result.errors.length?String(result.errors[0].message||''):'';
              finish(new Error(detail||'O histórico público não retornou partidas. Confira se a sessão ADMIN continua ativa.'));
              return;
            }
            finish(null,rows);
          },
          error:function(error){finish(error||new Error('Falha ao abrir o histórico público.'));}
        });
      }catch(error){finish(error);}
    });
  }
  async function ensureAnalyticsReady(){
    if(w.BSC_ANALYSIS_API&&typeof w.BSC_ANALYSIS_API.getBrawlerAnalysis==='function')return w.BSC_ANALYSIS_API;
    if(!analyticsBootPromise){
      analyticsBootPromise=(async function(){
        if(!w.Papa||typeof w.Papa.parse!=='function'){
          try{await loadLibModule('https://cdnjs.cloudflare.com/ajax/libs/PapaParse/5.4.1/papaparse.min.js','papaparse');}
          catch(error){console.warn('[L.I.B] PapaParse indisponível; o leitor local será usado.',error);}
        }
        if(!w.BSC_DADOS||typeof w.BSC_DADOS.papaHistorico!=='function')await loadLibModule('bsc-dados.js?v=20261229-lib-ai-reader1','reader');
        if(!Array.isArray(w.BSC_LIB_ROWS)||!w.BSC_LIB_ROWS.length)w.BSC_LIB_ROWS=await loadPublicHistory();
        if(!Array.isArray(w.BSC_LIB_BANS)){
          try{
            const response=await w.fetch('data/api/bans_battlelog.json?v=20261229-lib-ai-bans1',{cache:'force-cache'});
            if(response.ok){const payload=await response.json();w.BSC_LIB_BANS=Array.isArray(payload.bans)?payload.bans:(Array.isArray(payload.records)?payload.records:[]);}
            else w.BSC_LIB_BANS=[];
          }catch(e){w.BSC_LIB_BANS=[];}
        }
        if(!w.BSC_ANALYSIS_API)await loadLibModule('api/analytics-v1.js?v=20261229-lib-ai-standalone1','analytics');
        if(!w.BSC_ANALYSIS_API||typeof w.BSC_ANALYSIS_API.getBrawlerAnalysis!=='function')throw new Error('A Analytics API não pôde ser inicializada com o histórico carregado.');
        return w.BSC_ANALYSIS_API;
      })().catch(function(error){analyticsBootPromise=null;throw error;});
    }
    return analyticsBootPromise;
  }
  function counterProfile(api,target,region,classMap,options){
    const sets=api.sets(Object.assign({},options||{},{region:region,filtered:false}))||[],brawlerStats=Object.create(null),classStats=Object.create(null);
    let targetGames=0,targetWins=0,targetLosses=0;
    function percent(value,total){return total?+(value/total*100).toFixed(1):0;}
    sets.forEach(function(set){
      if(!set||!set.winner||!set.teamA||!set.teamB)return;
      const hasA=(set.teamA.picks||[]).some(function(pick){return norm(pick)===norm(target);});
      const hasB=(set.teamB.picks||[]).some(function(pick){return norm(pick)===norm(target);});
      if(hasA===hasB)return;
      const own=hasA?set.teamA:set.teamB,enemy=hasA?set.teamB:set.teamA,targetWon=set.winner===own.id;
      targetGames++;if(targetWon)targetWins++;else targetLosses++;
      const classesInGame=new Set();
      (enemy.rows||[]).forEach(function(row){
        const name=String(row.pick||'').trim(),key=norm(name),className=classMap[key];if(!name||!className)return;
        let b=brawlerStats[key];if(!b)b=brawlerStats[key]={name:name,className:className,games:0,targetWins:0,targetLosses:0};
        b.games++;if(targetWon)b.targetWins++;else b.targetLosses++;classesInGame.add(className);
      });
      classesInGame.forEach(function(className){
        let c=classStats[norm(className)];if(!c)c=classStats[norm(className)]={name:className,games:0,targetWins:0,targetLosses:0,brawlers:Object.create(null)};
        c.games++;if(targetWon)c.targetWins++;else c.targetLosses++;
      });
      (enemy.rows||[]).forEach(function(row){
        const name=String(row.pick||'').trim(),key=norm(name),className=classMap[key];if(!name||!className)return;
        const c=classStats[norm(className)],b=c.brawlers[key]||(c.brawlers[key]={name:name,games:0,targetWins:0,targetLosses:0});
        b.games++;if(targetWon)b.targetWins++;else b.targetLosses++;
      });
    });
    function rate(item){return percent(item.targetLosses,item.games);}
    const brawlers=Object.keys(brawlerStats).map(function(key){const x=brawlerStats[key];return {name:x.name,className:x.className,games:x.games,targetWinRate:percent(x.targetWins,x.games),counterWinRate:rate(x)};});
    const stableBrawlers=brawlers.filter(function(x){return x.games>=3;}),topBrawlers=(stableBrawlers.length?stableBrawlers:brawlers).sort(function(a,b){return b.counterWinRate-a.counterWinRate||b.games-a.games;});
    const classes=Object.keys(classStats).map(function(key){
      const x=classStats[key],top=Object.keys(x.brawlers).map(function(name){const b=x.brawlers[name];return {name:b.name,games:b.games,counterWinRate:rate(b),targetWinRate:percent(b.targetWins,b.games)};})
        .sort(function(a,b){return b.counterWinRate-a.counterWinRate||b.games-a.games;});
      return {name:x.name,games:x.games,targetWinRate:percent(x.targetWins,x.games),counterWinRate:rate(x),topBrawler:top[0]||null};
    });
    const stableClasses=classes.filter(function(x){return x.games>=3;}),topClasses=(stableClasses.length?stableClasses:classes).sort(function(a,b){return b.counterWinRate-a.counterWinRate||b.games-a.games;});
    return {
      target:target,gamesAgainst:targetGames,targetWins:targetWins,targetLosses:targetLosses,targetWinRate:percent(targetWins,targetGames),
      topCounterBrawlers:topBrawlers.slice(0,8),topCounterClasses:topClasses.slice(0,7),
      primaryCounterClass:topClasses[0]||null,primaryCounterBrawler:topClasses[0]&&topClasses[0].topBrawler||topBrawlers[0]||null,
      sampleRule:'CounterWinRate é a taxa de vitória da equipe adversária quando o Brawler-alvo foi escolhido. Classes contam uma vez por jogo; o ranking prioriza amostras de 3 ou mais jogos.',
      sampleWarning:targetGames<3?'Amostra total menor que 3 jogos; trate o ranking como preliminar.':(stableClasses.length?'':'Nenhuma classe atingiu 3 jogos; ranking preliminar.')
    };
  }
  function privateIndex(){
    if(privateIndexPromise)return privateIndexPromise;
    privateIndexPromise=(async function(){
      let ready=!!w.BSC_PRIVATE_TEAMS_REGISTRY_READY;
      if(!ready&&typeof w.BSC_LOAD_PRIVATE_TEAMS==='function'){
        try{await w.BSC_LOAD_PRIVATE_TEAMS();}catch(e){console.warn('[L.I.B] Registro privado indisponível:',e);}
        ready=!!w.BSC_PRIVATE_TEAMS_REGISTRY_READY;
      }
      const ids=new Set(),names=new Set();
      const list=ready&&typeof w.BSC_GET_ALL_PRIVATE_TEAMS==='function'?w.BSC_GET_ALL_PRIVATE_TEAMS():[];
      (Array.isArray(list)?list:[]).forEach(function(team){
        if(!team)return;
        [team.privateId,team.id,team.id_time,team.gameId,team.teamCode,team.abbreviation,team.sigla].forEach(function(v){const k=norm(v);if(k)ids.add(k);});
        [team.name,team.nome,team.nome_time,team.abbreviation,team.sigla].forEach(function(v){const k=norm(v);if(k)names.add(k);});
      });
      return {ready:ready,ids:ids,names:names,count:list.length||0};
    })();
    return privateIndexPromise;
  }
  function isPrivateTeam(team,index){
    if(!team)return false;
    const id=norm(team.id||team.teamId||team.id_time||team.privateId||team.gameId||team.teamCode||team.abbreviation||team.sigla||'');
    const name=norm(team.name||team.nome_time||team.nome||team.teamName||team.abbreviation||team.sigla||'');
    return !!((id&&index.ids.has(id))||(name&&index.names.has(name)));
  }
  function publicTeams(list,index){
    return index.ready?(Array.isArray(list)?list.filter(function(t){return !isPrivateTeam(t,index);}):[]):[];
  }
  function loadClassCatalog(){
    if(!classCatalogPromise){
      classCatalogPromise=w.fetch('data/brawlapi_brawlers.json?v=20261229-lib-classes1',{cache:'force-cache'})
        .then(function(r){if(!r.ok)throw new Error('Catálogo de classes HTTP '+r.status);return r.json();})
        .then(function(payload){
          const items=Array.isArray(payload)?payload:(Array.isArray(payload&&payload.list)?payload.list:Object.values(payload||{}));
          const map=Object.create(null);
          items.forEach(function(item){
            if(!item||!item.name)return;
            const cls=String(item.class&&item.class.name||item.className||'').trim();
            if(cls)map[norm(item.name)]=cls;
          });
          if(!Object.keys(map).length)throw new Error('O catálogo local não contém classes.');
          return map;
        }).catch(function(error){classCatalogPromise=null;throw error;});
    }
    return classCatalogPromise;
  }
  function requestedClasses(q){
    const s=norm(q),all=[
      {name:'Assassin',keys:['assassin']},
      {name:'Support',keys:['support','suport','suporte']},
      {name:'Tank',keys:['tank','tanque']},
      {name:'Controller',keys:['controller','controlador']},
      {name:'Damage Dealer',keys:['damagedealer','dano']},
      {name:'Marksman',keys:['marksman','atirador']},
      {name:'Artillery',keys:['artillery','artilharia']}
    ];
    return all.filter(function(item){return item.keys.some(function(key){return s.indexOf(norm(key))>=0;});}).map(function(item){return item.name;});
  }
  function classAnalysis(api,region,selected,classMap,index,options){
    if(!index.ready)return {available:false,reason:'O registro de times privados ainda não foi lido; ranking suspenso para não misturar times privados.'};
    const sets=api.sets(Object.assign({},options||{},{region:region,filtered:false}))||[],players=Object.create(null),classTotals=Object.create(null),teams=Object.create(null);
    function pct(a,b){return b?+(a/b*100).toFixed(2):0;}
    sets.forEach(function(set){
      [set.teamA,set.teamB].forEach(function(side){
        if(!side||isPrivateTeam(side,index))return;
        const sideClasses=new Set();
        (side.rows||[]).forEach(function(row){
          const brawler=String(row.pick||'').trim(),cls=classMap[norm(brawler)];
          if(!brawler||!cls||selected.indexOf(cls)<0)return;
          const key=String(row.player_tag||row.tag||row.player_name||'').toUpperCase();
          if(!key)return;
          const canonical=selected.find(function(x){return norm(x)===norm(cls);})||cls;
          sideClasses.add(canonical);
          const p=players[key]||(players[key]={tag:String(row.player_tag||row.tag||''),name:String(row.player_name||row.nome_jogador||row.player_tag||'Jogador'),picks:0,matchIds:new Set(),winIds:new Set(),classes:Object.create(null),brawlers:Object.create(null)});
          p.picks++;p.matchIds.add(String(set.id));
          if(set.winner===side.id)p.winIds.add(String(set.id));
          const pc=p.classes[canonical]||(p.classes[canonical]={picks:0,matchIds:new Set(),winIds:new Set()});
          pc.picks++;pc.matchIds.add(String(set.id));if(set.winner===side.id)pc.winIds.add(String(set.id));
          p.brawlers[brawler]=(p.brawlers[brawler]||0)+1;
          const ct=classTotals[canonical]||(classTotals[canonical]={picks:0,matchIds:new Set(),winIds:new Set()});
          ct.picks++;ct.matchIds.add(String(set.id));if(set.winner===side.id)ct.winIds.add(String(set.id));
        });
        if(selected.every(function(name){return sideClasses.has(name);})){
          const t=teams[side.id]||(teams[side.id]={id:side.id,name:side.name||side.id,matches:new Set(),wins:new Set(),compositions:Object.create(null)});
          t.matches.add(String(set.id));if(set.winner===side.id)t.wins.add(String(set.id));
          const comp=(side.picks||[]).slice().sort().join(' + ')||'Composição não identificada';
          t.compositions[comp]=(t.compositions[comp]||0)+1;
        }
      });
    });
    function playerOut(p){
      const matches=p.matchIds.size,classes=Object.keys(p.classes).map(function(name){
        const c=p.classes[name];return {class:name,picks:c.picks,games:c.matchIds.size,wins:c.winIds.size,winRate:pct(c.winIds.size,c.matchIds.size)};
      }).sort(function(a,b){return b.picks-a.picks;});
      return {tag:p.tag,name:p.name,picks:p.picks,games:matches,wins:p.winIds.size,winRate:pct(p.winIds.size,matches),classes:classes,topBrawlers:Object.keys(p.brawlers).map(function(name){return {brawler:name,picks:p.brawlers[name]};}).sort(function(a,b){return b.picks-a.picks;}).slice(0,5)};
    }
    const all=Object.keys(players).map(function(k){return playerOut(players[k]);});
    const totals=selected.map(function(name){
      const x=classTotals[name]||{picks:0,matchIds:new Set(),winIds:new Set()};
      return {class:name,picks:x.picks,games:x.matchIds.size,wins:x.winIds.size,winRate:pct(x.winIds.size,x.matchIds.size)};
    });
    return {
      available:true,region:region,classes:totals,playersUsingAny:all.slice().sort(function(a,b){return b.picks-a.picks||b.winRate-a.winRate;}).slice(0,20),
      playersUsingAll:all.filter(function(p){return selected.every(function(name){return p.classes.some(function(c){return c.class===name;});});})
        .sort(function(a,b){return b.games-a.games||b.picks-a.picks;}).slice(0,20),
      bestPlayersUsingAll:all.filter(function(p){return p.games>=3&&selected.every(function(name){return p.classes.some(function(c){return c.class===name;});});})
        .sort(function(a,b){return b.winRate-a.winRate||b.games-a.games;}).slice(0,20),
      publicTeamsUsingAll:Object.keys(teams).map(function(k){const t=teams[k];const comps=Object.keys(t.compositions).map(function(name){return {composition:name,games:t.compositions[name]};}).sort(function(a,b){return b.games-a.games;}).slice(0,3);return {id:t.id,name:t.name,games:t.matches.size,wins:t.wins.size,winRate:pct(t.wins.size,t.matches.size),compositions:comps};}).sort(function(a,b){return b.games-a.games;}).slice(0,12),
      note:'Counts use individual game/map records (id_partida), not MD3 series. Players using all requested classes are measured across recorded picks; team compositions require all classes in the same game.'
    };
  }
  function compactSnapshot(api,region,index,options){
    const s=api.snapshot(Object.assign({},options||{},{region:region,filtered:false}))||{};
    const teams=publicTeams(s.teams,index),safeMaps=(Array.isArray(s.maps)?s.maps:[]).slice(0,14).map(function(m){
      return Object.assign({},m,{
        topTeams:publicTeams(m.topTeams,index).slice(0,5),
        topCompositions:publicTeams(m.topCompositions,index).slice(0,5)
      });
    });
    const players=index.ready?(Array.isArray(s.players)?s.players:[]).filter(function(p){return !p.team||!index.names.has(norm(p.team));}).slice(0,35):[];
    const overview=Object.assign({},s.overview||{},{teams:index.ready?teams.length:null});
    return {
      region:region,overview:overview,coverage:s.coverage||{},teamRankingAvailable:index.ready,
      meta:(Array.isArray(s.meta)?s.meta:[]).slice(0,45),teams:teams.slice(0,40),
      players:players,maps:safeMaps,bans:(Array.isArray(s.bans)?s.bans:[]).slice(0,30)
    };
  }

  function queryOptions(api,q,region){
    const options={region:region,filtered:false},query=norm(q);
    const modes=[
      {name:'Brawl Ball',keys:['brawlball','brawl ball','futebrawl']},
      {name:'Gem Grab',keys:['gemgrab','gem grab','pegagemas']},
      {name:'Hot Zone',keys:['hotzone','hot zone','zonaquente']},
      {name:'Heist',keys:['heist','roubo']},
      {name:'Bounty',keys:['bounty','cacaestrelas']},
      {name:'Knockout',keys:['knockout','nocaute']}
    ];
    const selectedMode=modes.find(function(item){return item.keys.some(function(key){return query.indexOf(norm(key))>=0;});});
    if(selectedMode)options.mode=selectedMode.name;
    const daysMatch=query.match(/(?:ultimos?|last)?\s*(7|15|30|60|90|180|365)\s*dias?/);
    if(daysMatch){
      const days=Number(daysMatch[1]),now=new Date();
      options.from=new Date(now.getTime()-days*86400000).toISOString().slice(0,10);
      options.to=now.toISOString().slice(0,10);
    }else if(query.indexOf('mesatual')>=0){
      const now=new Date();options.from=new Date(now.getFullYear(),now.getMonth(),1).toISOString().slice(0,10);options.to=now.toISOString().slice(0,10);
    }
    if(typeof api.getMaps==='function'){
      try{
        const maps=api.getMaps(options)||[];
        const map=maps.filter(function(item){const key=norm(item.map);return key.length>=4&&query.indexOf(key)>=0;})
          .sort(function(a,b){return norm(b.map).length-norm(a.map).length;})[0];
        if(map)options.map=map.map;
      }catch(e){}
    }
    return options;
  }


  async function contextFor(q){
    const api=await ensureAnalyticsReady();
    if(!api||typeof api.snapshot!=='function')return {available:false,note:'A Analytics API não está disponível nesta página; não invente números.'};
    const region=regionFrom(q),index=await privateIndex(),options=queryOptions(api,q,region);
    const compare=/\b(COMPAR|DIFEREN[CÇ]A|MELHOR REGI[AÃ]O|ENTRE AS REGI|TODAS AS REGI|REGI[OÕ]ES)\b/i.test(q);
    const context={available:true,source:'Analytics API local do BSCinfos',scope:compare?'comparacao_regional':'regiao',
      filters:{region:region,mode:options.mode||'ALL',map:options.map||'ALL',from:options.from||'ALL',to:options.to||'ALL'},
      privateTeamsExcluded:true,privateRegistryReady:index.ready};
    if(compare){
      context.regions=['SA','NA','EMEA','EA','CN'].map(function(r){
        const regional=Object.assign({},options,{region:r}),snap=compactSnapshot(api,r,index,regional);
        return {region:r,overview:snap.overview,teamRankingAvailable:snap.teamRankingAvailable,
          topBrawlers:snap.meta.slice(0,12),topPublicTeams:snap.teams.slice(0,8)};
      });
    }else{
      context.data=compactSnapshot(api,region,index,options);
    }
    const classes=requestedClasses(q);
    if(classes.length){
      try{const map=await loadClassCatalog();context.classAnalysis=classAnalysis(api,region,classes,map,index,options);}
      catch(e){context.classAnalysis={available:false,reason:'Não foi possível carregar o catálogo local de classes: '+String(e.message||e)};}
    }
    try{
      const map=await loadClassCatalog(),queryKey=norm(q);
      const names=Object.keys(map).filter(function(key){return key.length>=3&&queryKey.indexOf(key)>=0;}).sort(function(a,b){return b.length-a.length;});
      if(names.length&&typeof api.getBrawlerAnalysis==='function'){
        const catalogPayload=await w.fetch('data/brawlapi_brawlers.json',{cache:'force-cache'}).then(function(r){return r.json();});
        const list=Array.isArray(catalogPayload.list)?catalogPayload.list:[];
        const entry=list.find(function(item){return norm(item.name)===names[0];});
        const name=entry?entry.name:names[0];
        const raw=await api.getBrawlerAnalysis(name,options);
        const counterData=counterProfile(api,name,region,map,options);
        if(raw)context.brawlerAnalysis={
          brawler:raw.brawler,totalPicks:raw.totalPicks,totalGames:raw.totalGames,wins:raw.wins,winRate:raw.winRate,
          pickRate:raw.pickRate,bans:raw.bans,banRate:raw.banRate,performance:raw.performance,
          bestPlayers:(raw.bestPlayers||[]).slice(0,8),mostUsedPlayers:(raw.mostUsedPlayers||[]).slice(0,8),
          topTeams:publicTeams(raw.topTeams,index).slice(0,8),primaryRegion:raw.primaryRegion,
          maps:(raw.maps||[]).slice(0,10),modeStats:(raw.modeStats||[]).slice(0,8),
          topCompositions:publicTeams(raw.topCompositions||[],index).slice(0,8),synergiesTop:(raw.synergiesTop||[]).slice(0,8),
          loadouts:raw.loadouts||{},countersTop:(raw.countersTop||[]).slice(0,8),counteradosTop:(raw.counteradosTop||[]).slice(0,8),counterProfile:counterData
        };
      }
    }catch(e){context.brawlerAnalysisError=String(e.message||e).slice(0,180);}
    const tagMatch=String(q).match(/#([A-Z0-9]{5,12})/i);
    if(tagMatch&&typeof api.getEntityOverview==='function'){
      try{
        const player=await api.getEntityOverview('player',tagMatch[1],options);
        if(player){
          if(index.names.has(norm(player.team)))player.team='';
          context.playerAnalysis={type:player.type,tag:player.id,name:player.name,team:player.team,games:player.games,wins:player.wins,
            losses:player.losses,winRate:player.winRate,totalPicks:player.totalPicks,topPicks:player.topPicks,
            modeStats:(player.modeStats||[]).slice(0,8),mapStats:(player.mapStats||[]).slice(0,8),history:(player.history||[]).slice(0,6)};
        }
      }catch(e){context.playerAnalysisError=String(e.message||e).slice(0,180);}
    }
    return context;
  }

  function showTyping(){const item=el('article','lib-ai-message assistant'),dots=el('div','lib-ai-typing');dots.appendChild(el('i'));dots.appendChild(el('i'));dots.appendChild(el('i'));item.appendChild(el('div','lib-ai-meta','L.I.B'));item.appendChild(dots);messages.appendChild(item);scroll();return item;}
  function setBusy(value){busy=value;send.disabled=value;input.disabled=value;send.textContent=value?'…':'➤';if(value)setFace('fala');}
  const prompts=[['Resumo da META','Mostre o resumo da META atual, com picks, WR e ban rate.'],['Top times','Quais são os 5 principais times desta região? Mostre partidas e win rate.'],['Comparar regiões','Compare SA, NA, EMEA, EA e CN com números de partidas e top Brawlers.'],['Top Brawlers','Quais são os 10 Brawlers mais relevantes? Mostre picks, WR e bans.']];
  prompts.forEach(p=>{const b=el('button','lib-ai-shortcut',p[0]);b.type='button';b.addEventListener('click',()=>sendMessage(p[1]));shortcuts.appendChild(b);});

  function isTransientAIError(error){
    return /\b(503|429|502|504)\b|overload|temporariamente indispon[ií]vel|service unavailable|resource exhausted/i.test(String(error&&error.message||error||''));
  }
  async function requestWithRetry(payload){
    let lastError=null;
    for(let attempt=0;attempt<3;attempt++){
      try{return await w.BSC_PRIVATE_API_REQUEST(payload,150000);}
      catch(error){
        lastError=error;
        if(!isTransientAIError(error)||attempt===2)break;
        await new Promise(function(resolve){setTimeout(resolve,attempt===0?1000:2200);});
      }
    }
    if(isTransientAIError(lastError))throw new Error('O Gemini está temporariamente sobrecarregado. A L.I.B tentou novamente 3 vezes, mas o serviço ainda não respondeu. Tente novamente em instantes.');
    throw lastError||new Error('Falha de comunicação com a L.I.B.');
  }
  async function sendMessage(value){
    const message=String(value||'').trim();if(!message||busy||!admin())return;
    append('user',message);input.value='';const typing=showTyping();
    const previous=conversation.slice(-8).map(x=>({role:x.role==='assistant'?'model':'user',text:x.text}));
    conversation.push({role:'user',text:message});setBusy(true);
    try{
      const context=await contextFor(message);
      const result=await requestWithRetry({action:'libAIChat',message:message,history:previous,contextJson:JSON.stringify(context)});
      typing.remove();
      if(!result||!result.ok||!result.reply)throw new Error(result&&result.error||'A L.I.B não conseguiu responder.');
      render(result.reply);
      conversation.push({role:'assistant',text:String(result.reply.text||'')});
      if(conversation.length>16)conversation=conversation.slice(-16);
      setFace('oi');
    }catch(error){
      typing.remove();
      append('assistant',String(error&&error.message||'Falha de comunicação com a L.I.B.'));
      setFace('cansado');
    }finally{
      setBusy(false);input.focus();
    }
  }

  form.addEventListener('submit',e=>{e.preventDefault();sendMessage(input.value);});
  input.addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();sendMessage(input.value);}});
  append('assistant',"Eae, sou eu o Lib mas como um assistente virtual para você aqui no BSCinfos, então o que precisa? ...");
})(window,document);