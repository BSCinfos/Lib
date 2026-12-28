/* ROSTERMANIA — respeita a região atualmente selecionada nos filtros. */
(function (w, d) {
  'use strict';
  var COR_REGIAO = { SA:'#e33b49', NA:'#22c775', EMEA:'#e33b49', EA:'#22c775', CN:'#e33b49', SEA:'#22c775' };
  var aberto=false, ultimo=[];
  var isAdmin=function(){try{return typeof w.BSC_USER==='function'&&String(w.BSC_USER()||'').trim().toLowerCase()==='admin'&&!(w.BSC_IS_TRIAL&&w.BSC_IS_TRIAL());}catch(e){return false;}};
  var esc=function(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});};
  var desconhecido=function(id,nome,team){return !!(team&&team.is_unknown)||/^OPONENTE_|^UNK|^PLAYER_/i.test(id||'')||/^(?:time\\s+)?(?:unknow|unknown|desconhecid[oa])\\b/i.test(nome||'');};
  // A região da página é fixa: filtros globais nunca podem misturar regiões
  // dentro das páginas regionais. O roster automático é a tabela de referência.
  function regiaoAtiva(){
    var page=String(w.REGIAO_ATUAL || 'SA').trim().toUpperCase();
    var filters=w.FILTROS_AVANCADOS||{};
    var selected=String(filters.regiao||'').trim().toUpperCase();
    // Em ALL, a região selecionada no drawer filtra a Rostermania;
    // sem seleção, ALL continua mostrando todas as regiões.
    return page==='ALL'?(selected||'ALL'):page;
  }
  function regioesPorTime(){
    var mapa={}, porTag={};
    [w.CONFIGURACAO_MANUAL_TIMES,w.ROSTERS_AUTOMATICOS].forEach(function(rosters){
      if(!rosters||typeof rosters!=='object')return;
      Object.keys(rosters).forEach(function(reg){
        var codigo=String(reg).toUpperCase(),tiers=rosters[reg]||{};
        Object.keys(tiers).forEach(function(tier){
          (Array.isArray(tiers[tier])?tiers[tier]:[]).forEach(function(team){
            var id=String(team&&team.id_time||'').trim().toUpperCase();
             if(!id||(!isAdmin()&&desconhecido(id,team&&team.nome_time,team)))return;
            if(!id)return;
            var region=String(team.regiao||codigo).toUpperCase();
            if(!mapa[id])mapa[id]=new Set();
            mapa[id].add(region);
            (Array.isArray(team.jogadores)?team.jogadores:[]).forEach(function(j){
              var tag=String(j&&j.tag||'').trim().toUpperCase();
              if(!tag)return;
              if(!porTag[tag])porTag[tag]=new Set();
              porTag[tag].add(region);
            });
          });
        });
      });
    });
    mapa.__porTag=porTag;
    return mapa;
  }
  function regioesDaLinha(row, mapaTimes){
    var tag=String(row&&row.player_tag||'').trim().toUpperCase();
    var byTag=mapaTimes&&mapaTimes.__porTag&&mapaTimes.__porTag[tag];
    if(byTag)return byTag.size===1?Array.from(byTag):[];
    var id=String(row&&row.id_time||'').trim().toUpperCase();
    if(!id||/^UNK|^OPONENTE_/i.test(id))return [];
    var byTeam=mapaTimes&&mapaTimes[id];
    return byTeam&&byTeam.size===1?Array.from(byTeam):[];
  }
  function pertenceRegiaoDaPagina(row, regiao, mapaTimes){
    if(regiao==='ALL')return true;
    return regioesDaLinha(row,mapaTimes).indexOf(regiao)>=0;
  }
  function timestampDaLinha(value){
    var raw=String(value||'').trim(),br=raw.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})(?:\s+(\d{1,2}):(\d{2})(?::(\d{2}))?)?/);
    if(br)return new Date(+br[3],+br[2]-1,+br[1],+(br[4]||0),+(br[5]||0),+(br[6]||0)).getTime()||0;
    var parsed=Date.parse(raw);return Number.isFinite(parsed)?parsed:0;
  }
  function montarTimes(rows){
    var regAtiva=regiaoAtiva(),mapaTimes=regioesPorTime(),teamDefs=Object.create(null),principaisGlobais=new Set();
    [w.ROSTERS_AUTOMATICOS,w.CONFIGURACAO_MANUAL_TIMES].forEach(function(root){
      if(!root||typeof root!=='object')return;
      Object.keys(root).forEach(function(reg){
        var tiers=root[reg]||{};
        Object.keys(tiers).forEach(function(tier){
          (Array.isArray(tiers[tier])?tiers[tier]:[]).forEach(function(team){
            var id=String(team&&team.id_time||'').trim().toUpperCase();
            var region=String(team&&team.regiao||reg).toUpperCase();
             if(!isAdmin()&&desconhecido(id,team&&team.nome_time,team))return;
            var players=Array.isArray(team&&team.jogadores)?team.jogadores:[];
            var main=players[0]||null,mainTag=String(main&&(main.tag||main.player_tag||main.id)||'').trim().toUpperCase();
            if(!id||!mainTag)return;
            principaisGlobais.add(mainTag);
            if(regAtiva!=='ALL'&&region!==regAtiva)return;
            var key=region+'::'+id;
            if(!teamDefs[key])teamDefs[key]={
              id:id,nome:String(team.nome_time||team.nome||team.name||id),reg:region,
              mainTag:mainTag,mainName:String(main.nick||main.nome||main.name||main.player_name||mainTag),
              games:new Set(),partners:Object.create(null)
            };
          });
        });
      });
    });
    var matches=Object.create(null);
    (rows||[]).forEach(function(r){
      if(!pertenceRegiaoDaPagina(r,regAtiva,mapaTimes))return;
      var id=String(r.id_time||'').trim().toUpperCase(),tag=String(r.player_tag||'').trim().toUpperCase();
      var gameId=String(r.id_partida||'').trim();
      if(!id||!tag||!gameId||desconhecido(id,r.nome_time))return;
      var regions=regioesDaLinha(r,mapaTimes);
      var regKey=regAtiva==='ALL'?(regions[0]||String(r.regiao||'OUTRA').split('/')[0]||'OUTRA'):regAtiva;
      var teamKey=regKey+'::'+id;
      var def=teamDefs[teamKey];if(!def)return;
      var matchKey=teamKey+'::'+gameId;
      var group=matches[matchKey]||(matches[matchKey]={teamKey:teamKey,gameId:gameId,players:Object.create(null)});
      if(!group.players[tag])group.players[tag]={tag:tag,nome:String(r.player_name||tag)};
      else if(r.player_name)group.players[tag].nome=String(r.player_name);
    });
    Object.keys(matches).forEach(function(matchKey){
      var match=matches[matchKey],team=teamDefs[match.teamKey];
      if(!team||!match.players[team.mainTag])return;
      team.games.add(match.gameId);
      Object.keys(match.players).forEach(function(tag){
        if(tag===team.mainTag||principaisGlobais.has(tag))return;
        var player=match.players[tag],entry=team.partners[tag]||(team.partners[tag]={tag:tag,nome:player.nome,games:0,last:0});
        entry.games++;
        if(player.nome)entry.nome=player.nome;
      });
    });
    var teamForPlayer=Object.create(null);
    Object.keys(teamDefs).forEach(function(key){
      var team=teamDefs[key];
      Object.keys(team.partners).forEach(function(tag){
        var item=team.partners[tag],current=teamForPlayer[tag];
        if(!current||item.games>current.games||(item.games===current.games&&team.id.localeCompare(current.id)<0)){
          teamForPlayer[tag]={teamKey:key,games:item.games,id:team.id};
        }
      });
    });
    var output=[];
    Object.keys(teamDefs).forEach(function(key){
      var team=teamDefs[key];
      if(!team.games.size)return;
      var partners=Object.keys(team.partners).map(function(tag){return team.partners[tag];})
        .filter(function(player){return teamForPlayer[player.tag]&&teamForPlayer[player.tag].teamKey===key;})
        .sort(function(a,b){return b.games-a.games||a.nome.localeCompare(b.nome);})
        .slice(0,2);
      var players=[{nome:team.mainName,tag:team.mainTag,n:team.games.size}].concat(partners.map(function(player){
        return {nome:player.nome,tag:player.tag,n:player.games};
      }));
      output.push({id:team.id,nome:team.nome,reg:team.reg,games:team.games.size,jog:players});
    });
    return output.sort(function(a,b){return b.games-a.games||a.nome.localeCompare(b.nome);});
  }
  function desenhar(){
    var box=d.getElementById('rm-view');if(!box)return;
    if(!ultimo.length){box.innerHTML='<div class="rm-vazio">Nenhum time encontrado para a região e os filtros atuais.</div>';return;}
    box.innerHTML='<div class="rm-grid">'+ultimo.map(function(t,i){
      var cor=COR_REGIAO[t.reg]||'#e33b49';
      var pills=[0,1,2].map(function(k){var j=t.jog[k];return '<div class="rm-pl'+(j?'':' is-vazio')+'"'+(j?' title="'+esc(j.nome)+'"':'')+'>'+(j?esc(String(j.nome).replace(/^.*\|\s*/,'')||j.nome):'—')+'</div>';}).join('');
      return '<article class="rm-card" style="--rm:'+cor+'"><div class="rm-main"><div class="rm-team"><img src="element/teams/'+esc(String(t.id).toLowerCase())+'.png" alt="" onerror="this.onerror=null;this.src=\'element/teams/unknow.png\'"><div class="rm-name">'+esc(t.nome)+'</div></div><div class="rm-players">'+pills+'</div></div><div class="rm-tag">'+esc(t.reg)+' #'+(i+1)+' · '+t.games+' games</div></article>';
    }).join('')+'</div>';
  }
  function atualizar(rows){ultimo=montarTimes(rows||[]);if(aberto)desenhar();}
  function obterRoster(id,region){
    var teamId=String(id||'').trim().toUpperCase(),wantedRegion=String(region||'').trim().toUpperCase();
    return ultimo.find(function(team){
      return String(team.id||'').toUpperCase()===teamId&&(!wantedRegion||wantedRegion==='ALL'||String(team.reg||'').toUpperCase()===wantedRegion);
    })||null;
  }
  function alternar(v){
    aberto=v;var cont=d.querySelector('#tela-times .times-container'),box=d.getElementById('rm-view'),bt=d.getElementById('rm-toggle');
    if(cont)cont.hidden=v;if(box)box.hidden=!v;
    if(bt){bt.setAttribute('aria-pressed',String(v));bt.textContent=v?'← VOLTAR AOS TIMES':'ROSTERMANIA';}
    if(v)desenhar();
  }
  function montarBotao(){
    var tela=d.getElementById('tela-times');if(!tela||d.getElementById('rm-toggle'))return;
    var barra=d.createElement('div');barra.className='rm-bar';barra.innerHTML='<button type="button" id="rm-toggle" class="rm-btn" aria-pressed="false">ROSTERMANIA</button>';
    var view=d.createElement('div');view.id='rm-view';view.hidden=true;
    tela.insertBefore(view,tela.firstChild);tela.insertBefore(barra,tela.firstChild);
    d.getElementById('rm-toggle').addEventListener('click',function(){alternar(!aberto);});
  }
  function carregarModuloClasses(){
    if(d.querySelector('script[data-bsc-brawler-class]'))return;
    var s=d.createElement('script');s.src='bsc-brawler-class.js?v=20261206-api-profile1';s.defer=true;s.dataset.bscBrawlerClass='1';d.head.appendChild(s);
  }
  w.BSC_ROSTER={atualizar:atualizar,obterRoster:obterRoster};
  if(d.readyState==='loading')d.addEventListener('DOMContentLoaded',function(){montarBotao();carregarModuloClasses();});
  else{montarBotao();carregarModuloClasses();}
})(window,document);
