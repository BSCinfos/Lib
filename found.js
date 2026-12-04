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
    if(normalizarTag(p.id_consultado)===tag)return {tag,nick:p.nome_atual||tag,mes,regiao};
    const c=(p.companheiros||[]).find(x=>normalizarTag(x.tag)===tag);
    if(c)return {tag,nick:c.nome||tag,mes,regiao};
   }
  }
 }
 return null;
}
function profileFromApi(data,tag){
 const official=data&&data.official?data.official:null;
 const community=data&&data.community?(data.community.data||data.community.player||data.community):null;
 const p=official?Object.assign({},community||{},official):((data&&data.data)?data.data:(data&&data.player?data.player:data));
 if(!p||(!p.tag&&!p.name))return null;
 const ranked=(community&&(community.ranked||community.rankedStats||community.rank))||p.ranked||p.rankedStats||p.rank||{};
 const icon=p.icon&&typeof p.icon==="object"?p.icon.id:p.icon;
 const tier=ranked.tierName||ranked.name||ranked.rankName||p.rankedTierName||p.rankedTier||p.rankName||"";
 const points=ranked.elo??ranked.points??ranked.rating??p.rankedElo??p.rankedPoints??p.elo??null;
 const tierIcon=ranked.iconUrl||ranked.imageUrl||ranked.icon?.imageUrl||ranked.icon?.url||p.rankedIconUrl||"";
 const three=p["3vs3Victories"]??p["3v3Victories"]??p.x3vs3Victories??p.teamVictories??p.threeVsThreeWins??null;
 return {tag:normalizarTag(p.tag||tag),nick:p.name||p.nick||tag,iconId:icon,iconUrl:p.iconUrl||p.icon?.imageUrl||p.icon?.url||"",rankName:String(tier||"Não informado"),rankPoints:points,rankIcon:tierIcon,threeWins:three,trophies:p.trophies??null,source:official?"API oficial + BrawlTools":"BrawlTools",updatedAt:new Date().toISOString()};
}
async function consultarBrawlTools(tag){
 const clean=encodeURIComponent(tag.replace(/^#/,""));
 const urls=[BRAWLTOOLS_BASE+"/players/"+clean,BRAWLTOOLS_BASE+"/v1/players/"+clean,BRAWLTOOLS_BASE+"/player/"+clean,BRAWLTOOLS_BASE+"/v1/player/"+clean];
 let lastError=null;
 for(const url of urls){
  try{
   const r=await fetch(url,{headers:{"Accept":"application/json"},cache:"no-store"});
   if(!r.ok){lastError=new Error("HTTP "+r.status);continue;}
   const data=await r.json(),profile=profileFromApi(data,tag);
   if(profile)return profile;
  }catch(e){lastError=e;}
 }
 throw lastError||new Error("Perfil não encontrado na API comunitária.");
}
async function consultarPerfil(tag){
 // A chave oficial da Supercell não pode ser colocada no JavaScript público.
 // Quando o projeto possuir um proxy seguro no servidor, ele pode ser informado aqui.
 if(window.BSC_OFFICIAL_PLAYER_PROXY){
  try{
   const u=new URL(window.BSC_OFFICIAL_PLAYER_PROXY,location.href);u.searchParams.set("tag",tag);
   const r=await fetch(u.toString(),{cache:"no-store"});
   if(r.ok){const p=profileFromApi(await r.json(),tag);if(p){p.source="API oficial via proxy + dados comunitários";return p;}}
  }catch(e){console.warn("[FOUND] Proxy oficial indisponível:",e);}
 }
 return consultarBrawlTools(tag);
}
function rankFallback(name){
 const label=escapeHtml(name||"RANK");
 return '<img class="found-rank-icon" src="element/found/ranked.svg" alt="Ícone de rank" title="'+label+'">';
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
  const rankImg=p.rankIcon?'<img class="found-rank-icon" src="'+escapeHtml(p.rankIcon)+'" alt="" onerror="this.style.display=\'none\'">':rankFallback(p.rankName);
  const rankScore=p.rankPoints==null?"Pontuação indisponível":escapeHtml(Number(p.rankPoints).toLocaleString("pt-BR"));
  const three=p.threeWins==null?"—":Number(p.threeWins).toLocaleString("pt-BR");
  main.innerHTML='<div class="found-profile-name">'+escapeHtml(p.nick||p.tag)+'</div><div class="found-profile-tag">'+escapeHtml(p.tag)+'</div>'+
   '<div class="found-profile-stats"><div class="found-stat"><span>RANKED</span><strong>'+rankImg+' '+escapeHtml(p.rankName||"Não informado")+'</strong><small>'+rankScore+' pontos</small></div>'+
   '<div class="found-stat"><span>3x3</span><strong><img class="found-3v3-icon" src="element/found/3v3.svg" alt="3x3"> '+three+' vitórias</strong></div>'+
   (p.trophies!=null?'<div class="found-stat"><span>TROFÉUS</span><strong>'+Number(p.trophies).toLocaleString("pt-BR")+'</strong></div>':'')+'</div>'+
   '<div class="found-card-source">Nick atual · Perfil consultado em '+new Date(p.updatedAt||Date.now()).toLocaleString("pt-BR")+' · '+escapeHtml(p.source||"API comunitária")+'</div>';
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
 render();carregarBase();
});
