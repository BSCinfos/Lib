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

  const css=".lib-ai-launcher{position:absolute;right:14px;bottom:100%;z-index:2;display:flex;flex-direction:column;align-items:center;width:164px;min-height:0;padding:0!important;border:0!important;border-radius:0!important;background:transparent!important;box-shadow:none!important;appearance:none!important;-webkit-appearance:none!important;color:inherit;cursor:pointer;outline:none}.lib-ai-stage{position:relative;display:block;width:100%;height:126px;pointer-events:none;background:transparent!important;border:0!important;box-shadow:none!important}.lib-ai-mascot{position:absolute;right:0;bottom:-4px;width:136px;height:102px;background-color:transparent!important;background-image:url('lib-ai/gato-frames/mascote.webp');background-repeat:no-repeat;background-position:center bottom;background-size:contain;border:0!important;border-radius:0!important;box-shadow:none!important;animation:lib-ai-float 2.6s ease-in-out infinite;filter:drop-shadow(0 8px 12px #0007)}.lib-ai-mascot[data-state=fala]{filter:drop-shadow(0 8px 12px #0007) brightness(1.12) saturate(1.18);transform:scale(1.03)}.lib-ai-mascot[data-state=cansado]{filter:grayscale(.55) brightness(.72);animation:none}@keyframes lib-ai-float{0%,100%{translate:0 0}50%{translate:0 -5px}}.lib-ai-backdrop{position:fixed;inset:0;z-index:110000;background:#0009;opacity:0;visibility:hidden;transition:.25s}.lib-ai-backdrop.open{opacity:1;visibility:visible}.lib-ai-drawer{position:fixed;z-index:110001;top:0;right:0;bottom:0;display:flex;flex-direction:column;width:min(470px,100vw);height:100dvh;overflow:hidden;border-left:1px solid #4bbf77;background:linear-gradient(160deg,#101b14,#0b1110 55%,#11131a);color:#f1f5f2;transform:translateX(103%);transition:transform .32s cubic-bezier(.2,.8,.2,1);box-shadow:-22px 0 70px #0008}.lib-ai-drawer.open{transform:translateX(0)}.lib-ai-header{display:flex;align-items:center;gap:12px;padding:15px 16px;border-bottom:1px solid #ffffff18;background:#07100bc7}.lib-ai-brand{display:grid;place-items:center;width:39px;height:39px;border-radius:12px;background:linear-gradient(145deg,#1f7848,#a72537);font-size:18px;font-weight:1000}.lib-ai-brand-copy{flex:1}.lib-ai-brand-copy b{display:block;font-size:15px;letter-spacing:1px}.lib-ai-brand-copy small{display:block;margin-top:4px;color:#a3b4a9;font-size:10px}.lib-ai-close{width:34px;height:34px;border:1px solid #ffffff22;border-radius:9px;background:#ffffff0d;color:#eee;font-size:22px;cursor:pointer}.lib-ai-intro{padding:12px 16px;color:#aebfb4;font-size:11px;line-height:1.5;border-bottom:1px solid #ffffff0d}.lib-ai-shortcuts{display:flex;gap:7px;overflow-x:auto;padding:10px 14px}.lib-ai-shortcut{flex:0 0 auto;padding:7px 10px;border:1px solid #53c47e44;border-radius:30px;background:#236f4124;color:#bde9ca;font-size:10px;font-weight:800;cursor:pointer}.lib-ai-messages{display:flex;flex:1;flex-direction:column;gap:12px;overflow:auto;min-height:0;padding:14px 13px 18px}.lib-ai-message{display:flex;flex-direction:column;gap:7px;max-width:94%}.lib-ai-message.user{align-self:flex-end;align-items:flex-end}.lib-ai-message.assistant{align-self:flex-start;align-items:flex-start}.lib-ai-meta{padding:0 3px;color:#84968a;font-size:9px;font-weight:800;letter-spacing:.7px}.lib-ai-bubble{padding:11px 12px;border:1px solid #ffffff14;border-radius:13px;background:#ffffff0e;color:#e8eee9;font-size:12px;line-height:1.55;white-space:pre-wrap;overflow-wrap:anywhere}.lib-ai-message.user .lib-ai-bubble{background:#1e7040a0;color:#f4fff7;border-bottom-right-radius:4px}.lib-ai-cards{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:7px;width:100%}.lib-ai-card{display:flex;align-items:center;gap:8px;min-width:0;padding:9px;border:1px solid #53c47e33;border-radius:10px;background:#153723e8}.lib-ai-icon{display:grid;place-items:center;width:32px;height:32px;flex:0 0 32px;overflow:hidden;border-radius:8px;background:#ffffff12;color:#b9f2ca;font-size:12px;font-weight:900}.lib-ai-icon img{width:100%;height:100%;object-fit:contain}.lib-ai-card-copy{min-width:0}.lib-ai-name{font-size:10px;font-weight:850;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.lib-ai-value{margin-top:3px;color:#7ee0a3;font-size:17px;font-weight:1000;font-variant-numeric:tabular-nums}.lib-ai-detail{margin-top:3px;color:#9aaca0;font-size:9px;line-height:1.3}.lib-ai-chart{width:100%;padding:11px;border:1px solid #ffffff18;border-radius:11px;background:#050c09a6}.lib-ai-chart h4{margin:0 0 10px;font-size:11px}.lib-ai-row{display:grid;grid-template-columns:90px 1fr 48px;align-items:center;gap:8px;margin:8px 0;font-size:10px}.lib-ai-bar{height:8px;overflow:hidden;border-radius:9px;background:#ffffff16}.lib-ai-bar i{display:block;height:100%;border-radius:9px;background:linear-gradient(90deg,#25834e,#7ee0a3)}.lib-ai-row b{text-align:right;color:#bce9ca;font-variant-numeric:tabular-nums}.lib-ai-typing{display:flex;gap:4px;padding:12px}.lib-ai-typing i{width:5px;height:5px;border-radius:50%;background:#8adba6;animation:lib-ai-dot .8s infinite alternate}.lib-ai-typing i:nth-child(2){animation-delay:.2s}.lib-ai-typing i:nth-child(3){animation-delay:.4s}@keyframes lib-ai-dot{to{opacity:.3;transform:translateY(-3px)}}.lib-ai-compose{display:flex;gap:8px;padding:12px;border-top:1px solid #ffffff18;background:#080f0b}.lib-ai-input{flex:1;min-width:0;max-height:115px;resize:vertical;padding:11px;border:1px solid #ffffff20;border-radius:10px;background:#ffffff0c;color:#f2f7f3;font:inherit;font-size:12px;outline:none}.lib-ai-send{width:42px;border:0;border-radius:10px;background:#1c7541;color:white;font-size:19px;font-weight:900;cursor:pointer}.lib-ai-send:disabled,.lib-ai-input:disabled{opacity:.5}.lib-ai-note{padding:0 13px 11px;color:#788a7e;font-size:9px;text-align:center}.lib-ai-root{position:relative;z-index:110002}@media(max-width:520px){.lib-ai-launcher{right:8px;width:132px}.lib-ai-stage{height:104px}.lib-ai-mascot{transform:scale(.84);transform-origin:bottom right}.lib-ai-cards{grid-template-columns:1fr}.lib-ai-drawer{width:100vw}}";
  const style=d.createElement('style');style.textContent=css;style.dataset.libAi='1';d.head.appendChild(style);
  const el=(tag,cls,txt)=>{const n=d.createElement(tag);if(cls)n.className=cls;if(txt!=null)n.textContent=txt;return n;};
  const launcher=el('button','lib-ai-launcher');launcher.type='button';launcher.setAttribute('aria-label','Abrir assistente L.I.B');launcher.setAttribute('aria-expanded','false');
  const stage=el('span','lib-ai-stage'),mascot=el('span','lib-ai-mascot');mascot.dataset.state='oi';stage.appendChild(mascot);launcher.appendChild(stage);
  const root=el('div','lib-ai-root');root.id=ROOT;
  const backdrop=el('div','lib-ai-backdrop');backdrop.setAttribute('aria-hidden','true');
  const drawer=el('aside','lib-ai-drawer');drawer.setAttribute('aria-label','Chat L.I.B');drawer.setAttribute('aria-hidden','true');
  const header=el('header','lib-ai-header');header.appendChild(el('div','lib-ai-brand','L'));
  const brand=el('div','lib-ai-brand-copy');brand.appendChild(el('b','', 'L.I.B'));brand.appendChild(el('small','','BSCINFOS INTELLIGENCE BOT'));header.appendChild(brand);
  const close=el('button','lib-ai-close','×');close.type='button';close.setAttribute('aria-label','Fechar chat');header.appendChild(close);
  const intro=el('div','lib-ai-intro','Consulte META, times, regiões e Brawlers. Os números vêm da Analytics API disponível nesta página.');
  const shortcuts=el('div','lib-ai-shortcuts');
  const messages=el('div','lib-ai-messages');messages.setAttribute('aria-live','polite');
  const form=el('form','lib-ai-compose'),input=el('textarea','lib-ai-input');input.rows=1;input.maxLength=3000;input.placeholder='Pergunte sobre META, times, regiões...';input.setAttribute('aria-label','Mensagem para a L.I.B');
  const send=el('button','lib-ai-send','➤');send.type='submit';send.setAttribute('aria-label','Enviar mensagem');form.appendChild(input);form.appendChild(send);
  const note=el('div','lib-ai-note','Acesso exclusivo ADMIN • Respostas numéricas baseadas nos dados do BSCinfos.');
  drawer.appendChild(header);drawer.appendChild(intro);drawer.appendChild(shortcuts);drawer.appendChild(messages);drawer.appendChild(form);drawer.appendChild(note);
  root.appendChild(backdrop);root.appendChild(drawer);footer.appendChild(launcher);d.body.appendChild(root);
  let opened=false,busy=false,conversation=[];
  const setFace=s=>{mascot.dataset.state=s;};
  function scroll(){messages.scrollTop=messages.scrollHeight;}
  function append(role,text){const item=el('article','lib-ai-message '+role);item.appendChild(el('div','lib-ai-meta',role==='user'?'ADMIN':'L.I.B'));item.appendChild(el('div','lib-ai-bubble',text));messages.appendChild(item);scroll();return item;}
  function toggle(open){opened=!!open;drawer.classList.toggle('open',opened);backdrop.classList.toggle('open',opened);drawer.setAttribute('aria-hidden',String(!opened));launcher.setAttribute('aria-expanded',String(opened));d.body.classList.toggle('lib-ai-open',opened);setFace(opened?'fala':'oi');if(opened)setTimeout(()=>input.focus(),180);}
  launcher.addEventListener('click',()=>toggle(!opened));close.addEventListener('click',()=>toggle(false));backdrop.addEventListener('click',()=>toggle(false));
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
    for(let i=0;i<count;i++){const row=el('div','lib-ai-row'),track=el('div','lib-ai-bar'),bar=el('i');row.appendChild(el('span','',c.labels[i]));bar.style.width=(values[i]>0?Math.max(2,values[i]/(Math.max(1,...values))*100):0)+'%';track.appendChild(bar);row.appendChild(track);row.appendChild(el('b','',values[i].toLocaleString('pt-BR')+(c.unit||'')));box.appendChild(row);}
    parent.appendChild(box);
  }
  function render(reply){
    const item=el('article','lib-ai-message assistant');item.appendChild(el('div','lib-ai-meta','L.I.B'));
    if(reply.text)item.appendChild(el('div','lib-ai-bubble',reply.text));cards(item,reply.cards);chart(item,reply.chart);
    if(!item.children.length)item.appendChild(el('div','lib-ai-bubble','Não encontrei dados suficientes para responder.'));
    messages.appendChild(item);scroll();
  }
  function regionFrom(q){const s=String(q||'').toUpperCase();if(/\b(TODAS AS REGIOES|TODAS AS REGIÕES|GERAL|GLOBAL|ALL REGIONS)\b/.test(s))return 'ALL';if(/\b(SOUTH AMERICA|AMERICA DO SUL|AMÉRICA DO SUL)\b/.test(s))return 'SA';if(/\b(NORTH AMERICA|AMERICA DO NORTE|AMÉRICA DO NORTE)\b/.test(s))return 'NA';const m=s.match(/\b(EMEA|SA|NA|EA|CN)\b/);return m?m[1]:String(w.REGIAO_ATUAL||'ALL').toUpperCase();}
  function snapshot(api,region){const s=api.snapshot({region:region,filtered:false});return {region:region,overview:s.overview||{},coverage:s.coverage||{},meta:Array.isArray(s.meta)?s.meta.slice(0,30):[],teams:Array.isArray(s.teams)?s.teams.slice(0,25):[],players:Array.isArray(s.players)?s.players.slice(0,15):[],maps:Array.isArray(s.maps)?s.maps.slice(0,12):[],bans:Array.isArray(s.bans)?s.bans.slice(0,20):[]};}
  function contextFor(q){
    const api=w.BSC_ANALYSIS_API;if(!api||typeof api.snapshot!=='function')return {available:false,note:'A Analytics API não está disponível nesta página; não invente números.'};
    const region=regionFrom(q),compare=/\b(COMPAR|DIFEREN[CÇ]A|MELHOR REGI[AÃ]O|ENTRE AS REGI|TODAS AS REGI|REGI[OÕ]ES)\b/i.test(q);
    if(compare){const regions=[];['SA','NA','EMEA','EA','CN'].forEach(r=>{try{const s=snapshot(api,r);regions.push({region:r,overview:s.overview,topBrawlers:s.meta.slice(0,5),topTeams:s.teams.slice(0,3)});}catch(e){regions.push({region:r,available:false});}});return {available:true,scope:'comparacao_regional',regions:regions};}
    try{return {available:true,scope:'regiao',data:snapshot(api,region)};}catch(e){return {available:false,region:region,note:'Não foi possível ler os dados desta região.'};}
  }
  function showTyping(){const item=el('article','lib-ai-message assistant'),dots=el('div','lib-ai-typing');dots.appendChild(el('i'));dots.appendChild(el('i'));dots.appendChild(el('i'));item.appendChild(el('div','lib-ai-meta','L.I.B'));item.appendChild(dots);messages.appendChild(item);scroll();return item;}
  function setBusy(value){busy=value;send.disabled=value;input.disabled=value;send.textContent=value?'…':'➤';setFace(value?'fala':opened?'fala':'oi');}
  const prompts=[['Resumo da META','Mostre o resumo da META atual, com picks, WR e ban rate.'],['Top times','Quais são os 5 principais times desta região? Mostre partidas e win rate.'],['Comparar regiões','Compare SA, NA, EMEA, EA e CN com números de partidas e top Brawlers.'],['Top Brawlers','Quais são os 10 Brawlers mais relevantes? Mostre picks, WR e bans.']];
  prompts.forEach(p=>{const b=el('button','lib-ai-shortcut',p[0]);b.type='button';b.addEventListener('click',()=>sendMessage(p[1]));shortcuts.appendChild(b);});
  function sendMessage(value){
    const message=String(value||'').trim();if(!message||busy||!admin())return;
    append('user',message);input.value='';const typing=showTyping();let context;
    try{context=contextFor(message);}catch(e){context={available:false,note:'Falha ao obter os dados locais.'};}
    const previous=conversation.slice(-8).map(x=>({role:x.role==='assistant'?'model':'user',text:x.text}));
    conversation.push({role:'user',text:message});setBusy(true);
    w.BSC_PRIVATE_API_REQUEST({action:'libAIChat',message:message,history:previous,contextJson:JSON.stringify(context)},60000)
      .then(result=>{typing.remove();if(!result||!result.ok||!result.reply)throw new Error(result&&result.error||'A L.I.B não conseguiu responder.');render(result.reply);conversation.push({role:'assistant',text:String(result.reply.text||'')});if(conversation.length>16)conversation=conversation.slice(-16);})
      .catch(error=>{typing.remove();append('assistant',String(error&&error.message||'Falha de comunicação com a L.I.B.'));setFace('cansado');})
      .then(()=>{setBusy(false);input.focus();});
  }
  form.addEventListener('submit',e=>{e.preventDefault();sendMessage(input.value);});
  input.addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();sendMessage(input.value);}});
  append('assistant','Oi! Sou a L.I.B. Posso analisar META, times, regiões e Brawlers. Peça números ou solicite um gráfico para visualizar os resultados.');
})(window,document);