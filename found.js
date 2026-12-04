const FOUND_STORAGE_KEY="bcsinfos_found_players_v2";
const FOUND_DATA_URL="api/rosters_auto.json";
const BRAWLTOOLS_BASE="https://api.brawltools.net";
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
 try{const r=await fetch(FOUND_DATA_URL+"?v="+Date.now(),{cache:"no-store"});if(!r.ok)throw new Error("HTTP "+r.status);foundDatabase=await r.json();}
 catch(e){console.warn("[FOUND] Base de roster indisponível:",e);foundDatabase=null;}
}
function procurar(tag){
 if(!foundDatabase)return null;
 for(const mes of meses(foundDatabase)){
  for(const regiao of Object.keys(foundDatabase[mes]||{})){
   const lista=Array.isArray(foundDatabase[mes][regiao])?foundDatabase[mes][regiao]:[];
   for(const p of lista){
    if(normalizarTag(p.id_consultado)===tag)return {tag,nick:p.nome_atual||tag,mes,regiao,companheiros:Array.isArray(p.companheiros)?p.companheiros.slice().sort((a,b)=>(Number(b.partidas_juntos)||0)-(Number(a.partidas_juntos)||0)).slice(0,2):[],totalPartidas:p.total_partidas||0};
    const c=(p.companheiros||[]).find(x=>normalizarTag(x.tag)===tag);
    if(c)return {tag,nick:c.nome||tag,mes,regiao,companheiros:Array.isArray(p.companheiros)?p.companheiros.slice().sort((a,b)=>(Number(b.partidas_juntos)||0)-(Number(a.partidas_juntos)||0)).slice(0,2):[],totalPartidas:p.total_partidas||0};
   }
  }
 }
 return null;
}
function profileFromApi(data,tag){
 const unwrapPlayer=value=>{
  let current=value;
  for(let i=0;i<4&&current&&typeof current==="object";i++){
   if(current.player&&typeof current.player==="object"){current=current.player;continue;}
   if(current.profile&&typeof current.profile==="object"){current=current.profile;continue;}
   if(current.data&&typeof current.data==="object"&&!current.tag&&!current.name){current=current.data;continue;}
   break;
  }
  return current&&typeof current==="object"?current:null;
 };
 // A resposta comunitária é passada dentro de {community: ...}; antes o parser
 // ignorava esse ramo ao escolher o objeto do jogador e sempre caía no histórico.
 const community=unwrapPlayer(data&&data.community);
 const official=unwrapPlayer(data&&data.official);
 const root=unwrapPlayer(data);
 const p=Object.assign({},community||{},official||(!community?root||{}:{}));
 if(!p.tag&&!p.name&&!p.playerTag&&!p.nick)return null;
 const ranked=(community&&(community.ranked||community.rankedStats||community.rank||community.currentRanked))||p.ranked||p.rankedStats||p.rank||p.currentRanked||{};
 const currentRank=ranked.current||ranked.currentRank||ranked.currentSeason||ranked;
 const tier=currentRank.tierName||currentRank.rankName||currentRank.name||currentRank.tier?.name||ranked.tierName||ranked.name||p.rankedTierName||p.rankedTier||p.rankName||"";
 const points=currentRank.elo??currentRank.points??currentRank.rating??currentRank.score??ranked.elo??ranked.points??p.rankedElo??p.rankedPoints??p.elo??null;
 const rankId=currentRank.tier?.id??currentRank.tierId??currentRank.rankId??ranked.tierId??null;
 const tierIcon=currentRank.iconUrl||currentRank.imageUrl||currentRank.icon?.imageUrl||currentRank.icon?.url||ranked.iconUrl||ranked.imageUrl||p.rankedIconUrl||"";
 const icon=p.icon&&typeof p.icon==="object"?p.icon.id:p.icon;
 const three=p["3vs3Victories"]??p["3v3Victories"]??p.x3vs3Victories??p.teamVictories??p.threeVsThreeWins??p.victories3v3??null;
 const playerTag=p.tag||p.playerTag||tag;
 return {tag:normalizarTag(playerTag),nick:p.name||p.nick||p.username||tag,iconId:icon,iconUrl:p.iconUrl||p.icon?.imageUrl||p.icon?.url||"",rankName:String(tier||"Não informado"),rankPoints:points,rankIcon:tierIcon,rankId:rankId,threeWins:three,trophies:p.trophies??null,source:official?"API oficial + BrawlTools":"BrawlTools",updatedAt:new Date().toISOString()};
}
function listaDeBatalhas(payload){
 if(Array.isArray(payload))return payload;
 if(payload&&Array.isArray(payload.items))return payload.items;
 if(payload&&Array.isArray(payload.battles))return payload.battles;
 if(payload&&Array.isArray(payload.data))return payload.data;
 return [];
}
function detalhesBatalhas(payload,tag){
 const items=listaDeBatalhas(payload),modos={},companheiros={},normal=normalizarTag(tag);
 let latest=null;
 items.forEach(item=>{
  const battle=item&&item.battle?item.battle:item||{},event=item&&item.event?item.event:(battle.event||{});
  const mode=(event.mode&&event.mode.name)||event.mode||battle.mode||item.mode||"";
  const map=(event.map&&event.map.name)||event.map||(battle.map&&battle.map.name)||battle.map||item.map||"";
  if(mode)modos[mode]=(modos[mode]||0)+1;
  const teams=Array.isArray(battle.teams)?battle.teams:[];
  let ownTeam=teams.find(team=>Array.isArray(team)&&team.some(p=>normalizarTag(p.tag)===normal));
  const players=ownTeam||teams.flat();
  players.forEach(p=>{
   const ptag=normalizarTag(p&&p.tag);
   if(!ptag||ptag===normal)return;
   const key=ptag,entry=companheiros[key]||(companheiros[key]={tag:ptag,name:p.name||ptag,games:0});
   entry.games++;
  });
  const time=item.battleTime||battle.battleTime||item.time||"";
  const parsed=String(time);
  if(!latest||parsed>String(latest.time||""))latest={time:parsed,mode,map,result:battle.result||item.result||"",type:battle.type||item.type||""};
 });
 return {
  topModes:Object.keys(modos).map(name=>({name,count:modos[name]})).sort((a,b)=>b.count-a.count).slice(0,5),
  topPlayers:Object.keys(companheiros).map(key=>companheiros[key]).sort((a,b)=>b.games-a.games).slice(0,5),
  recentMatch:latest
 };
}
async function consultarBrawlTools(tag){
 // Algumas rotas comunitárias aceitam a tag com # e outras sem o prefixo.
 // Tenta as duas formas, sem repetir a consulta quando a primeira funciona.
 const candidates=[tag,String(tag||"").replace(/^#/,"")];
 let data=null,base="";
 let lastStatus="sem resposta";
 for(const candidate of candidates){
  if(!candidate)continue;
  const url=BRAWLTOOLS_BASE+"/players/"+encodeURIComponent(candidate);
  try{
   const response=await fetch(url,{headers:{"Accept":"application/json"},cache:"no-store"});
   if(!response.ok){lastStatus="HTTP "+response.status;continue;}
   data=await response.json();base=url;break;
  }catch(e){lastStatus=e&&e.message||"falha de rede";}
 }
 if(!data)throw new Error("BrawlTools player "+lastStatus);
 const profile=profileFromApi({community:data},tag);
 if(!profile)throw new Error("A API comunitária não retornou um perfil válido.");
 try{
  const br=await fetch(base+"/battlelog?limit=25",{headers:{"Accept":"application/json"},cache:"no-store"});
  if(br.ok)profile.battleInfo=detalhesBatalhas(await br.json(),tag);
 }catch(e){console.warn("[FOUND] Battlelog comunitário indisponível:",e);}
 return profile;
}
async function consultarPerfil(tag){
 // A chave oficial da Supercell não pode ser colocada no JavaScript público.
 // Quando o projeto possuir um proxy seguro no servidor, ele pode ser informado aqui.
 if(window.BSC_OFFICIAL_PLAYER_PROXY){
  try{
   const u=new URL(window.BSC_OFFICIAL_PLAYER_PROXY,location.href);u.searchParams.set("tag",tag);
   const r=await fetch(u.toString(),{cache:"no-store"});
   if(r.ok){
    const p=profileFromApi(await r.json(),tag);
    if(p){
     p.source="API oficial via proxy + BrawlTools";
     try{
      const clean=encodeURIComponent(tag);
      const br=await fetch(BRAWLTOOLS_BASE+"/players/"+clean+"/battlelog?limit=25",{headers:{"Accept":"application/json"},cache:"no-store"});
      if(br.ok)p.battleInfo=detalhesBatalhas(await br.json(),tag);
     }catch(e){console.warn("[FOUND] Battlelog comunitário indisponível:",e);}
     return p;
    }
   }
  }catch(e){console.warn("[FOUND] Proxy oficial indisponível:",e);}
 }
 return consultarBrawlTools(tag);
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
  const recentHtml=recent?'<div class="found-extra-block"><strong>PARTIDA MAIS RECENTE · API</strong><div>'+modeIcon(recent.mode)+' <b>'+escapeHtml(recent.mode||"Modo não identificado")+'</b> · '+escapeHtml(recent.map||"Mapa não identificado")+'</div><small>'+escapeHtml(formatBattleTime(recent.time))+'</small></div>':'<div class="found-extra-block"><strong>PARTIDA MAIS RECENTE</strong><small>Nenhuma partida recente retornada pela API.</small></div>';
  const modes=(battle.topModes||[]).map(m=>'<span class="found-mode-chip">'+modeIcon(m.name)+'<span>'+escapeHtml(m.name)+'</span><b>'+m.count+'</b></span>').join("");
  const systemPlayers=Array.isArray(p.systemTeammates)?p.systemTeammates:[];
  const apiPlayers=Array.isArray(battle.topPlayers)?battle.topPlayers:[];
  const topPlayers=systemPlayers.length?systemPlayers.map(x=>({name:x.nome||x.name||x.tag,tag:x.tag,games:x.partidas_juntos||x.games,source:"BSC"})):apiPlayers.map(x=>({name:x.name,tag:x.tag,games:x.games,source:"API"}));
  const playersHtml=topPlayers.length?topPlayers.slice(0,2).map(x=>'<div class="found-player-chip"><b>'+escapeHtml(x.name||x.tag)+'</b><small>'+escapeHtml(x.tag||"")+' · '+Number(x.games||0).toLocaleString("pt-BR")+' partidas</small></div>').join(""):'<small>Sem companheiros registrados para esta tag.</small>';
  main.innerHTML='<div class="found-profile-name">'+escapeHtml(p.nick||p.tag)+'</div><div class="found-profile-tag">'+escapeHtml(p.tag)+'</div>'+
   '<div class="found-profile-stats"><div class="found-stat"><span>RANKED</span><strong>'+rankImg+' '+escapeHtml(p.rankName||"Não informado")+'</strong><small>'+rankScore+' pontos</small></div>'+
   '<div class="found-stat"><span>3x3</span><strong><img class="found-3v3-icon" src="element/found/3v3.svg" alt="3x3"> '+three+' vitórias</strong></div>'+
   (p.trophies!=null?'<div class="found-stat"><span>TROFÉUS</span><strong>'+Number(p.trophies).toLocaleString("pt-BR")+'</strong></div>':'')+'</div>'+
   recentHtml+
   '<div class="found-extra-block"><strong>MODOS MAIS JOGADOS · BATTLELOG RECENTE</strong><div class="found-mode-list">'+(modes||'<small>Sem dados de partidas retornados.</small>')+'</div></div>'+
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
