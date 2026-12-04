// Cloudflare Worker para o FOUND: mantém o token oficial fora do JavaScript público.
// Configure o secret BRAWL_STARS_API_TOKEN no Worker e use a URL do Worker em
// window.BSC_OFFICIAL_PLAYER_PROXY no found.html (ou em uma configuração pública separada).
export default {
 async fetch(request, env) {
  const cors = {
   "Access-Control-Allow-Origin": "*",
   "Access-Control-Allow-Methods": "GET, OPTIONS",
   "Access-Control-Allow-Headers": "Content-Type",
   "Content-Type": "application/json; charset=utf-8"
  };
  if (request.method === "OPTIONS") return new Response(null, {headers:cors});
  const url = new URL(request.url);
  const tag = String(url.searchParams.get("tag") || "").trim().toUpperCase();
  if (!/^#[0289PYLQGRJCUV]+$/.test(tag)) {
   return new Response(JSON.stringify({error:"invalid_tag"}), {status:400,headers:cors});
  }
  if (!env.BRAWL_STARS_API_TOKEN) {
   return new Response(JSON.stringify({error:"missing_server_token"}), {status:503,headers:cors});
  }
  const clean = encodeURIComponent(tag.slice(1));
  const officialPromise = fetch("https://api.brawlstars.com/v1/players/%23" + clean, {
   headers: {Authorization:"Bearer " + env.BRAWL_STARS_API_TOKEN, Accept:"application/json"}
  });
  const communityPromise = fetch("https://api.brawltools.net/players/" + clean, {
   headers:{Accept:"application/json"}
  }).then(async r => r.ok ? await r.json() : null).catch(() => null);
  try {
   const [officialResponse, community] = await Promise.all([officialPromise,communityPromise]);
   if (!officialResponse.ok) {
    const message = await officialResponse.text();
    return new Response(JSON.stringify({error:"official_api_error",status:officialResponse.status,detail:message.slice(0,300),community}), {status:officialResponse.status,headers:cors});
   }
   const official = await officialResponse.json();
   return new Response(JSON.stringify({official,community,source:"official+community"}), {headers:{...cors,"Cache-Control":"public, max-age=60"}});
  } catch (error) {
   return new Response(JSON.stringify({error:"upstream_unavailable",message:String(error)}), {status:502,headers:cors});
  }
 }
};
