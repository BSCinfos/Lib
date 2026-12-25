const FOUND_STORAGE_KEY="bcsinfos_found_players_v2";
const FOUND_DATA_URL="data/api/found_players.json";
const FOUND_LEGACY_URL="data/api/rosters_auto.json";
const BRAWLIFY_ICON_BASE="https://cdn.brawlify.com/profile/";
let foundDatabase=null;
let foundRequest=0;

function normalizarTag(tag){
 let v=String(tag||"").trim().toUpperCase().replace(/O/g,"0");
 if(!v)return "";
 return v.startsWith("#")?v:"#"+v;
}
function salvar(lista){try{localStorage.setItem(FOUND_STORAGE_KEY,JSON.stringify(lista));}catch(e){}}
function carregarSalvos(){try{const v=JSON.parse(localStorage.getItem(FOUND_STORAGE_KEY));if(Array.isArray(v))return v;const old=JSON.parse(localStorage.getItem("bcsinfos_found_players_v1"));if(Array.isArray(old)){localStorage.setItem(FOUND_STORAGE_KEY,JSON.stringify(old));return old;}return [];}catch{return[]}}
function status(txt,tipo=""){const e=document.getElementById("found-status");if(e){e.textContent=txt;e.className="found-status"+(tipo?" "+tipo:"");}}
function meses(db){return Object.keys(db||{}).filter(x=>/^\d{4}-\d{2}$/.test(x)).sort().reverse()}
function escapeHtml(v){return String(v==null?"":v).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
async function carregarBase(){
 try{
  let r=await fetch(FOUND_DATA_URL+"?v="+Date.now(),{cache:"no-store"});
  if(r.ok){foundDatabase=await r.json();return;}
  throw new Error("HTTP "+r.status);
 }catch(e){
  console.warn("[FOUND] Índice detalhado indisponível; tentando roster legado:",e);
  try{
   const r=await fetch(FOUND_LEGACY_URL+"?v="+Date.now(),{cache:"no-store"});
   if(!r.ok)throw new Error("HTTP "+r.status);
   foundDatabase=await r.json();
  }catch(err){console.warn("[FOUND] Base local indisponível:",err);foundDatabase=null;}
 }
}
function procurar(tag){
 if(!foundDatabase)return null;
 const players=foundDatabase.players&&typeof foundDatabase.players==="object"?foundDatabase.players:{};
 const alvo=normalizarTag(tag);
 // Não depende da capitalização nem da forma como a tag foi serializada no JSON.
 let indexed=players[tag]||players[alvo]||null;
 if(!indexed){
  const key=Object.keys(players).find(k=>normalizarTag(k)===alvo||normalizarTag(players[k]&&players[k].tag)===alvo);
  if(key)indexed=players[key];
 }
 if(indexed){
  return {
   tag:alvo, nick:indexed.nick||indexed.name||alvo, regiao:indexed.region||"",
   totalPartidas:Number(indexed.totalGames)||0, vitoriasBSC:Number(indexed.winsInBSC)||0,
   companheiros:Array.isArray(indexed.topPlayers)?indexed.topPlayers.slice().sort((a,b)=>(Number(b.games)||0)-(Number(a.games)||0)).slice(0,5):[],
   profile:indexed, mes:""
  };
 }
 // Compatibilidade com o roster antigo enquanto o primeiro índice FOUND é gerado.
 for(const mes of meses(foundDatabase)){
  for(const regiao of Object.keys(foundDatabase[mes]||{})){
   const lista=Array.isArray(foundDatabase[mes][regiao])?foundDatabase[mes][regiao]:[];
   for(const p of lista){
    if(normalizarTag(p.id_consultado)===tag)return {tag,nick:p.nome_atual||tag,mes,regiao,companheiros:Array.isArray(p.companheiros)?p.companheiros.slice().sort((a,b)=>(Number(b.partidas_juntos)||0)-(Number(a.partidas_juntos)||0)).slice(0,2):[],totalPartidas:p.total_partidas||0};
    const mate=(p.companheiros||[]).find(x=>normalizarTag(x.tag)===tag);
    if(mate)return {tag,nick:mate.nome||tag,mes,regiao,companheiros:Array.isArray(p.companheiros)?p.companheiros.slice().sort((a,b)=>(Number(b.partidas_juntos)||0)-(Number(a.partidas_juntos)||0)).slice(0,2):[],totalPartidas:p.total_partidas||0};
   }
  }
 }
 return null;
}
async function consultarPerfil(tag){
 if(!foundDatabase)await carregarBase();
 const local=procurar(tag);
 if(!local)throw new Error("Esta TAG ainda não aparece no histórico público do BSC.");
 const data=local.profile||{};
 return {
  tag, nick:local.nick||tag, iconId:null, iconUrl:"",
  rankName:"Não sincronizado", rankPoints:null, rankIcon:"",
  threeWins:Number(local.vitoriasBSC)||0, trophies:null,
  source:"Histórico próprio do BSC",
  updatedAt:foundDatabase.updatedAt||new Date().toISOString(),
  systemTeammates:local.companheiros||[],
  systemRegion:local.regiao||"", systemGames:local.totalPartidas||0,
  systemWins:local.vitoriasBSC||0,
  battleInfo:{
   topModes:Array.isArray(data.topModes)?data.topModes:[],
   topPlayers:Array.isArray(data.topPlayers)?data.topPlayers:[],
   recentMatch:data.recentMatch||null
  }
 };
}
function rankFallback(name){
 const label=escapeHtml(name||"RANK");
 return '<img class="found-rank-icon" src="element/found/ranked.svg" alt="Ícone de rank" title="'+label+'">';
}
let foundModeCatalog=null;
async function carregarCatalogoModos(){
 if(foundModeCatalog)return foundModeCatalog;
 try{
  const r=await fetch("https://api.brawlapi.com/v1/gamemodes",{cache:"force-cache"});
  if(!r.ok)throw new Error("HTTP "+r.status);
  const data=await r.json(),list=Array.isArray(data.list)?data.list:[];
  foundModeCatalog=list.reduce((acc,m)=>{if(m&&m.name)acc[String(m.name).toLowerCase()]=m;return acc;},{});
 }catch(e){foundModeCatalog={};}
 return foundModeCatalog;
}
function formatBattleTime(value){
 const raw=String(value||"");let d=null;
 const m=raw.match(/^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})/);
 if(m)d=new Date(Date.UTC(+m[1],+m[2]-1,+m[3],+m[4],+m[5],+m[6]));
 else if(raw)d=new Date(raw);
 return d&&!isNaN(d.getTime())?d.toLocaleString("pt-BR"):(raw||"Horário não informado");
}
function modeIcon(name){
 const m=foundModeCatalog&&foundModeCatalog[String(name||"").toLowerCase()];
 return m&&m.imageUrl?'<img class="found-mode-icon" src="'+escapeHtml(m.imageUrl)+'" alt="" loading="lazy">':'<span class="found-mode-fallback">🎮</span>';
}
function render(){
 const box=document.getElementById("found-results"),lista=carregarSalvos();if(!box)return;box.innerHTML="";
 if(!lista.length){box.innerHTML='<div class="found-empty">Nenhum jogador pesquisado ainda.</div>';return;}
 lista.forEach(p=>{
  const card=document.createElement("article");card.className="found-card found-profile-card";
  const remove=document.createElement("button");remove.className="found-card-remove";remove.textContent="×";remove.title="Remover";remove.onclick=()=>{salvar(carregarSalvos().filter(x=>x.tag!==p.tag));render();};
  const avatar=document.createElement("img");avatar.className="found-profile-icon";avatar.alt="Ícone de perfil";
  avatar.src=p.iconUrl||(p.iconId?BRAWLIFY_ICON_BASE+encodeURIComponent(p.iconId)+".png":"");
  if(!avatar.src||avatar.src===location.href)avatar.style.display="none";
  avatar.onerror=()=>{avatar.style.display="none";};
  const main=document.createElement("div");main.className="found-profile-main";
  const rankImg=p.rankIcon?'<img class="found-rank-icon" src="'+escapeHtml(p.rankIcon)+'" alt="" onerror="this.onerror=null;this.src=\'element/found/ranked.svg\'">':rankFallback(p.rankName);
  const rankScore=p.rankPoints==null?"Pontuação indisponível":escapeHtml(Number(p.rankPoints).toLocaleString("pt-BR"));
  const three=p.threeWins==null?"—":Number(p.threeWins).toLocaleString("pt-BR");
  const battle=p.battleInfo||{},recent=battle.recentMatch;
  const recentHtml=recent?'<div class="found-extra-block"><strong>PARTIDA MAIS RECENTE · BSC</strong><div>'+modeIcon(recent.mode)+' <b>'+escapeHtml(recent.mode||"Modo não identificado")+'</b> · '+escapeHtml(recent.map||"Mapa não identificado")+'</div><small>'+escapeHtml(formatBattleTime(recent.time))+'</small></div>':'<div class="found-extra-block"><strong>PARTIDA MAIS RECENTE</strong><small>Nenhuma partida recente retornada pela API.</small></div>';
  const modes=(battle.topModes||[]).map(m=>'<span class="found-mode-chip">'+modeIcon(m.name)+'<span>'+escapeHtml(m.name)+'</span><b>'+m.count+'</b></span>').join("");
  const systemPlayers=Array.isArray(p.systemTeammates)?p.systemTeammates:[];
  const apiPlayers=Array.isArray(battle.topPlayers)?battle.topPlayers:[];
  const topPlayers=systemPlayers.length?systemPlayers.map(x=>({name:x.nome||x.name||x.tag,tag:x.tag,games:x.partidas_juntos||x.games,source:"BSC"})):apiPlayers.map(x=>({name:x.name,tag:x.tag,games:x.games,source:"API"}));
  const playersHtml=topPlayers.length?topPlayers.slice(0,2).map(x=>'<div class="found-player-chip"><b>'+escapeHtml(x.name||x.tag)+'</b><small>'+escapeHtml(x.tag||"")+' · '+Number(x.games||0).toLocaleString("pt-BR")+' partidas</small></div>').join(""):'<small>Sem companheiros registrados para esta tag.</small>';
  main.innerHTML='<div class="found-profile-name">'+escapeHtml(p.nick||p.tag)+'</div><div class="found-profile-tag">'+escapeHtml(p.tag)+'</div>'+
   '<div class="found-profile-stats"><div class="found-stat"><span>RANKED</span><strong>'+rankImg+' '+escapeHtml(p.rankName||"Não informado")+'</strong><small>'+rankScore+' pontos</small></div>'+
   '<div class="found-stat"><span>VITÓRIAS BSC</span><strong><img class="found-3v3-icon" src="element/found/3v3.svg" alt="3x3"> '+three+' vitórias</strong></div>'+
   (p.trophies!=null?'<div class="found-stat"><span>TROFÉUS</span><strong>'+Number(p.trophies).toLocaleString("pt-BR")+'</strong></div>':'')+
   (p.systemGames!=null?'<div class="found-stat"><span>PARTIDAS NO BSC</span><strong>'+Number(p.systemGames).toLocaleString("pt-BR")+'</strong><small>'+Number(p.systemWins||0).toLocaleString("pt-BR")+' vitórias registradas</small></div>':'')+'</div>'+
   recentHtml+
   '<div class="found-extra-block"><strong>MODOS MAIS JOGADOS · HISTÓRICO BSC</strong><div class="found-mode-list">'+(modes||'<small>Sem dados de partidas retornados.</small>')+'</div></div>'+
   '<div class="found-extra-block"><strong>2 PLAYERS MAIS FREQUENTES</strong><div class="found-player-list">'+playersHtml+'</div></div>'+
   '<div class="found-card-source">Nick atual · Perfil consultado em '+new Date(p.updatedAt||Date.now()).toLocaleString("pt-BR")+' · '+escapeHtml(p.source||"API comunitária")+(p.systemRegion?' · Base BSC '+escapeHtml(p.systemRegion):'')+'</div>';
  card.append(remove,avatar,main);box.appendChild(card);
 });
}

async function pesquisar(ev){
 ev.preventDefault();
 const input=document.getElementById("player-tag"),btn=document.getElementById("found-button"),tag=normalizarTag(input.value);
 if(tag.length<4){status("Digite uma tag válida.","error");return;}
 const req=++foundRequest;btn.disabled=true;status("Consultando APIs de Brawl Stars...");
 try{
  const profile=await consultarPerfil(tag);
  if(req!==foundRequest)return;
  const local=procurar(tag);
  if(local){profile.systemTeammates=local.companheiros||[];profile.systemRegion=local.regiao;profile.systemGames=local.totalPartidas||0;if(!profile.nick||profile.nick===tag)profile.nick=local.nick||profile.nick;}
  const lista=carregarSalvos(),i=lista.findIndex(x=>x.tag===tag);
  if(i>=0)lista[i]=profile;else lista.unshift(profile);
  salvar(lista);render();status(profile.nick+" encontrado com sucesso.","success");input.value="";
 }catch(e){
  console.warn("[FOUND] Consulta externa falhou:",e);
  if(!foundDatabase)await carregarBase();
  const old=procurar(tag);
  if(old){
   const lista=carregarSalvos(),i=lista.findIndex(x=>x.tag===tag);
   if(i>=0)lista[i]={...lista[i],...old,source:"Base histórica local"};else lista.unshift({...old,source:"Base histórica local"});
   salvar(lista);render();status("Perfil atual indisponível. Exibindo somente o último registro histórico encontrado.","error");
  }else status("Não foi possível consultar essa tag nas APIs. Confira a tag ou tente novamente mais tarde.","error");
 }finally{if(req===foundRequest)btn.disabled=false;}
}
document.addEventListener("DOMContentLoaded",()=>{
 const form=document.getElementById("found-form");
 if(form)form.addEventListener("submit",pesquisar);
 const clear=document.getElementById("clear-found");
 if(clear)clear.addEventListener("click",()=>{if(confirm("Remover todos os jogadores salvos no FOUND?")){localStorage.removeItem(FOUND_STORAGE_KEY);render();status("Lista limpa.");}});
 render();carregarBase();carregarCatalogoModos();
});
