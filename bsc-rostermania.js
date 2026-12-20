/* ROSTERMANIA — respeita a região atualmente selecionada nos filtros. */
(function (w, d) {
  'use strict';
  var COR_REGIAO = { SA:'#22c55e', NA:'#ef4444', EMEA:'#f5c542', EA:'#a855f7', CN:'#000000', SEA:'#38bdf8' };
  var aberto=false, ultimo=[];
  var esc=function(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});};
  var desconhecido=function(id,nome){return /^OPONENTE_|^UNK/i.test(id||'')||/^unknow\b/i.test(nome||'');};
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
    var regAtiva=regiaoAtiva(),mapaTimes=regioesPorTime(),candidatos=Object.create(null),teamInfo=Object.create(null);
    (rows||[]).forEach(function(r){
      if(!pertenceRegiaoDaPagina(r,regAtiva,mapaTimes))return;
      var id=String(r.id_time||'').trim().toUpperCase(),tag=String(r.player_tag||'').trim().toUpperCase();
      var gameId=String(r.id_partida||'').trim();
      if(!id||!tag||!gameId||desconhecido(id,r.nome_time))return;
      var regs=regioesDaLinha(r,mapaTimes);
      var regKey=regAtiva==='ALL'?(regs[0]||String(r.regiao||'OUTRA').split('/')[0]||'OUTRA'):regAtiva;
      var teamKey=regKey+'::'+id;
      var info=teamInfo[teamKey]||(teamInfo[teamKey]={id:id,nome:r.nome_time||id,reg:regKey,games:new Set(),players:Object.create(null)});
      info.nome=r.nome_time||info.nome;info.games.add(gameId);
      var player=info.players[tag]||(info.players[tag]={tag:tag,nome:r.player_name||tag,games:new Set(),last:0});
      player.nome=r.player_name||player.nome;player.games.add(gameId);
      player.last=Math.max(player.last,timestampDaLinha(r.data_adicao));
      var membershipKey=tag;
      if(!candidatos[membershipKey])candidatos[membershipKey]=Object.create(null);
      var membership=candidatos[membershipKey][teamKey]||(candidatos[membershipKey][teamKey]={teamKey:teamKey,id:id,nome:info.nome,reg:regKey,games:new Set(),last:0});
      membership.games.add(gameId);membership.last=Math.max(membership.last,timestampDaLinha(r.data_adicao));
    });
    var teamForPlayer=Object.create(null);
    Object.keys(candidatos).forEach(function(tag){
      var eligible=Object.keys(candidatos[tag]).map(function(key){return candidatos[tag][key];})
        .filter(function(item){return item.games.size>=5;})
        .sort(function(a,b){return b.last-a.last||b.games.size-a.games.size;});
      if(eligible.length)teamForPlayer[tag]=eligible[0].teamKey;
    });
    var output=[];
    Object.keys(teamInfo).forEach(function(key){
      var team=teamInfo[key],players=Object.keys(team.players).map(function(tag){return team.players[tag];})
        .filter(function(player){return teamForPlayer[player.tag]===key;})
        .sort(function(a,b){return b.games.size-a.games.size||a.nome.localeCompare(b.nome);})
        .slice(0,3)
        .map(function(player){return {nome:player.nome,n:player.games.size};});
      if(!players.length)return;
      output.push({id:team.id,nome:team.nome,reg:team.reg,games:team.games.size,jog:players});
    });
    return output.sort(function(a,b){return b.games-a.games||a.nome.localeCompare(b.nome);});
  }
  function desenhar(){
    var box=d.getElementById('rm-view');if(!box)return;
    if(!ultimo.length){box.innerHTML='<div class="rm-vazio">Nenhum time encontrado para a região e os filtros atuais.</div>';return;}
    box.innerHTML='<div class="rm-grid">'+ultimo.map(function(t,i){
      var cor=COR_REGIAO[t.reg]||'#0076fe';
      var pills=[0,1,2].map(function(k){var j=t.jog[k];return '<div class="rm-pl'+(j?'':' is-vazio')+'"'+(j?' title="'+esc(j.nome)+'"':'')+'>'+(j?esc(String(j.nome).replace(/^.*\|\s*/,'')||j.nome):'—')+'</div>';}).join('');
      return '<article class="rm-card" style="--rm:'+cor+'"><div class="rm-main"><div class="rm-team"><img src="element/teams/'+esc(String(t.id).toLowerCase())+'.png" alt="" onerror="this.onerror=null;this.src=\'element/teams/unknow.png\'"><div class="rm-name">'+esc(t.nome)+'</div></div><div class="rm-players">'+pills+'</div></div><div class="rm-tag">'+esc(t.reg)+' #'+(i+1)+' · '+t.games+' games</div></article>';
    }).join('')+'</div>';
  }
  function atualizar(rows){ultimo=montarTimes(rows||[]);if(aberto)desenhar();}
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
  w.BSC_ROSTER={atualizar:atualizar};
  if(d.readyState==='loading')d.addEventListener('DOMContentLoaded',function(){montarBotao();carregarModuloClasses();});
  else{montarBotao();carregarModuloClasses();}
})(window,document);
