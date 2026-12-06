/* BSCinfos Analytics API v1
   Camada local e somente leitura: calcula análises a partir do histórico e dos bans já carregados pelo BSCinfos.
   Não chama endpoints privados/não documentados de terceiros e não expõe chaves da Supercell. */
(function(w){
  'use strict';
  var VERSION='1.0.0';
  var norm=function(v){return String(v==null?'':v).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]/g,'');};
  var text=function(v){return String(v==null?'':v).trim();};
  var n=function(v){var x=Number(v);return Number.isFinite(x)?x:0;};
  var pct=function(a,b){return b?+(a/b*100).toFixed(2):0;};
  var unique=function(a){return Array.from(new Set(a));};
  var setsCache=new WeakMap(),playersCache=new WeakMap(),teamsCache=new WeakMap();
  var yieldUI=function(){return new Promise(function(resolve){setTimeout(resolve,0);});};
  function isTrackedTeam(team){
    if(!team)return false;
    var id=text(team.id).toUpperCase(),name=norm(team.name);
    return !(/^MIX_|^UNK|^OPONENTE_/).test(id)&&name!=='lineupmista'&&name!=='unknown'&&name.indexOf('unknow')!==0;
  }
  function readLexical(name){
    try{
      if(name==='rows'&&typeof dadosBrutos!=='undefined'&&Array.isArray(dadosBrutos))return dadosBrutos;
      if(name==='filtered'&&Array.isArray(w.dadosRawFiltradosAvancados))return w.dadosRawFiltradosAvancados;
      if(name==='bans'&&typeof dadosBans!=='undefined'&&Array.isArray(dadosBans))return dadosBans;
      if(name==='filteredBans'&&typeof dadosBansFiltrados!=='undefined'&&Array.isArray(dadosBansFiltrados))return dadosBansFiltrados;
    }catch(e){}
    return null;
  }
  function region(){
    return text(w.REGIAO_ATUAL||(document.body.className.match(/region-theme-([A-Z]+)/)||[])[1]||'ALL').toUpperCase();
  }
  function rowBelongsToRegion(row,code){
    var wanted=String(code||'').toUpperCase();
    if(!wanted||wanted==='ALL')return true;
    var regionApi=w.BSC_REGION;
    if(regionApi&&typeof regionApi.regionsForRow==='function'){
      var resolved=regionApi.regionsForRow(row)||[];
      if(resolved.indexOf(wanted)>=0)return true;
    }
    // regiao no CSV é a união das regiões presentes na partida (ex.: CN/SA).
    return String(row&&row.regiao||'').toUpperCase().split(/[\/|,;\s]+/).map(function(part){return part.trim();}).indexOf(wanted)>=0;
  }
  function rowsForRegionMatches(source,code){
    var ids=new Set(),loose=[];
    (source||[]).forEach(function(row){
      var id=text(row.id_partida);
      if(rowBelongsToRegion(row,code)){if(id)ids.add(id);else loose.push(row);}
    });
    return (source||[]).filter(function(row){
      var id=text(row.id_partida);
      return id?ids.has(id):loose.indexOf(row)>=0;
    });
  }
  function rows(options){
    options=options||{};
    var source=options.filtered===false?readLexical('rows'):readLexical('filtered');
    // Um array vazio filtrado é um resultado legítimo: nunca deve voltar aos dados sem filtro.
    if(!Array.isArray(source))source=readLexical('rows');
    if(!Array.isArray(source))source=Array.isArray(w.BSC_ALL_RAW_ROWS)?w.BSC_ALL_RAW_ROWS:[];
    var reg=String(options.region||region()).toUpperCase();
    // Mantém as seis linhas do jogo: a região define quais partidas entram, não remove o adversário.
    if((options.region||options.filtered===false)&&reg!=='ALL')source=rowsForRegionMatches(source,reg);
    if(options.type)source=source.filter(function(r){return norm(r.tipo)===norm(options.type);});
    if(options.mode)source=source.filter(function(r){return norm(r.modo)===norm(options.mode);});
    if(options.map)source=source.filter(function(r){return norm(r.mapa)===norm(options.map);});
    if(options.team)source=source.filter(function(r){return text(r.id_time)===text(options.team)||norm(r.nome_time)===norm(options.team);});
    if(options.player)source=source.filter(function(r){return norm(r.player_tag)===norm(options.player)||norm(r.player_name)===norm(options.player);});
    if(options.from){var from=dateValue(options.from);source=source.filter(function(r){return dateValue(r.data_adicao)>=from;});}
    if(options.to){var to=dateValue(options.to);source=source.filter(function(r){return dateValue(r.data_adicao)<=to;});}
    return source;
  }
  function banRows(options){
    options=options||{};
    var source=options.filtered===false?readLexical('bans'):readLexical('filteredBans');
    if(!Array.isArray(source))source=readLexical('bans');
    if(!Array.isArray(source))source=Array.isArray(w.BSC_ALL_BANS)?w.BSC_ALL_BANS:[];
    var reg=String(options.region||region()).toUpperCase();
    if((options.region||options.filtered===false)&&reg!=='ALL')source=rowsForRegionMatches(source,reg);
    if(options.mode)source=source.filter(function(r){return norm(r.modo)===norm(options.mode);});
    if(options.map)source=source.filter(function(r){return norm(r.mapa)===norm(options.map);});
    if(options.team)source=source.filter(function(r){return text(r.id_time)===text(options.team)||norm(r.nome_time)===norm(options.team);});
    if(options.from){var from=dateValue(options.from);source=source.filter(function(r){return dateValue(r.data_adicao)>=from;});}
    if(options.to){var to=dateValue(options.to);source=source.filter(function(r){return dateValue(r.data_adicao)<=to;});}
    return source;
  }
  function buildSets(source){
    var groups=new Map();
    (Array.isArray(source)?source:[]).forEach(function(r){
      var id=text(r.id_partida);if(!id)return;
      if(!groups.has(id))groups.set(id,[]);
      groups.get(id).push(r);
    });
    var sets=[];
    groups.forEach(function(list,id){
      var sides=new Map();
      list.forEach(function(r){
        var key=text(r.id_time)||text(r.nome_time)||text(r.player_tag)||'unknown';
        if(!sides.has(key))sides.set(key,[]);
        sides.get(key).push(r);
      });
      var teamList=Array.from(sides.entries());
      if(teamList.length!==2)return;
      var team=function(entry){
        var rs=entry[1],wins=rs.filter(function(r){return n(r.win)===1;}).length;
        var picks=unique(rs.map(function(r){return text(r.pick);}).filter(Boolean));
        return {
          id:entry[0],name:text(rs[0].nome_time)||entry[0],rows:rs,picks:picks,
          players:unique(rs.map(function(r){return text(r.player_tag);}).filter(Boolean)),
          wins:wins>rs.length/2,win:pct(wins,rs.length)
        };
      };
      var a=team(teamList[0]),b=team(teamList[1]);
      if(!a.picks.length||!b.picks.length)return;
      var first=list[0]||{};
      // Sem um lado vencedor inequívoco, o resultado não entra em counters.
      var winner=a.wins&&!b.wins?a.id:(b.wins&&!a.wins?b.id:null);
      sets.push({
        id:id,teamA:a,teamB:b,winner:winner,
        mode:text(first.modo)||'Unknown',map:text(first.mapa)||'Unknown',
        type:text(first.tipo)||'Unknown',region:text(first.regiao)||region(),
        date:text(first.data_adicao),timestamp:dateValue(first.data_adicao),
        rows:list
      });
    });
    return sets.sort(function(a,b){return a.timestamp-b.timestamp;});
  }
  function buildSetsAsync(source){
    source=Array.isArray(source)?source:[];
    var cached=setsCache.get(source);
    if(Array.isArray(cached))return Promise.resolve(cached);
    if(cached&&typeof cached.then==='function')return cached;
    var promise=(async function(){
      var groups=new Map();
      for(var i=0;i<source.length;i++){
        var row=source[i],id=text(row.id_partida);if(id){
          if(!groups.has(id))groups.set(id,[]);
          groups.get(id).push(row);
        }
        if(i>0&&i%1400===0)await yieldUI();
      }
      var entries=Array.from(groups.entries()),sets=[];
      for(var g=0;g<entries.length;g++){
        var pair=entries[g],setId=pair[0],list=pair[1],sides=new Map();
        list.forEach(function(r){
          var key=text(r.id_time)||text(r.nome_time)||text(r.player_tag)||'unknown';
          if(!sides.has(key))sides.set(key,[]);
          sides.get(key).push(r);
        });
        var teamList=Array.from(sides.entries());
        if(teamList.length===2){
          var team=function(entry){
            var rs=entry[1],wins=rs.filter(function(r){return n(r.win)===1;}).length;
            return {
              id:entry[0],name:text(rs[0].nome_time)||entry[0],rows:rs,
              picks:unique(rs.map(function(r){return text(r.pick);}).filter(Boolean)),
              players:unique(rs.map(function(r){return text(r.player_tag);}).filter(Boolean)),
              wins:wins>rs.length/2,win:pct(wins,rs.length)
            };
          };
          var a=team(teamList[0]),b=team(teamList[1]),first=list[0]||{};
          if(a.picks.length&&b.picks.length){
            sets.push({
              id:setId,teamA:a,teamB:b,winner:a.wins&&!b.wins?a.id:(b.wins&&!a.wins?b.id:null),
              mode:text(first.modo)||'Unknown',map:text(first.mapa)||'Unknown',
              type:text(first.tipo)||'Unknown',region:text(first.regiao)||region(),
              date:text(first.data_adicao),timestamp:dateValue(first.data_adicao),rows:list
            });
          }
        }
        if(g>0&&g%260===0)await yieldUI();
      }
      sets.sort(function(a,b){return a.timestamp-b.timestamp;});
      return sets;
    })();
    setsCache.set(source,promise);
    promise.then(function(value){setsCache.set(source,value);}).catch(function(){setsCache.delete(source);});
    return promise;
  }
  function dateValue(value){
    var s=text(value),m=s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})(?:\s+(\d{1,2}):(\d{2}))?/);
    if(m)return new Date(+m[3],+m[2]-1,+m[1],+(m[4]||0),+(m[5]||0)).getTime()||0;
    var d=Date.parse(s);return Number.isFinite(d)?d:0;
  }
  function overview(options){
    var source=rows(options),sets=buildSets(source),teams=new Set(),players=new Set(),maps=new Set(),modes={};
    sets.forEach(function(s){
      if(isTrackedTeam(s.teamA))teams.add(s.teamA.id);
      if(isTrackedTeam(s.teamB))teams.add(s.teamB.id);
      s.rows.forEach(function(r){if(r.player_tag)players.add(text(r.player_tag).toUpperCase());});
      if(s.map&&s.map!=='Unknown')maps.add(s.map);
      modes[s.mode]=(modes[s.mode]||0)+1;
    });
    return {region:String(options&&options.region||region()).toUpperCase(),sets:sets.length,matches:sets.length,teams:teams.size,players:players.size,maps:maps.size,modes:modes,rows:source.length,updatedAt:new Date().toISOString()};
  }
  function meta(options){
    var source=rows(options),sets=buildSets(source),totalSets=sets.length,stats={};
    source.forEach(function(r){
      var name=text(r.pick);if(!name||norm(name)==='buzzlightyear')return;
      var key=name.toUpperCase(),o=stats[key]||(stats[key]={brawler:name,picks:0,wins:0,sets:new Set()});
      o.picks++;o.wins+=n(r.win)===1?1:0;if(r.id_partida)o.sets.add(text(r.id_partida));
    });
    return Object.keys(stats).map(function(k){
      var o=stats[k];
      var pickRate=pct(o.picks,totalSets),winRate=pct(o.wins,o.picks);
      return {brawler:o.brawler,picks:o.picks,wins:o.wins,sets:o.sets.size,winRate:winRate,pickRate:pickRate,metaScore:+(pickRate*winRate/24).toFixed(2)};
    }).sort(function(a,b){return b.picks-a.picks;});
  }
  function maps(options){
    var sets=buildSets(rows(options)),stats={};
    sets.forEach(function(s){
      var key=s.mode+'||'+s.map,o=stats[key]||(stats[key]={mode:s.mode,map:s.map,sets:0,wins:0,teams:new Set()});
      o.sets++;o.wins+=s.winner===s.teamA.id||s.winner===s.teamB.id?1:0;o.teams.add(s.teamA.id);o.teams.add(s.teamB.id);
    });
    return Object.keys(stats).map(function(k){var o=stats[k];return {mode:o.mode,map:o.map,sets:o.sets,teams:o.teams.size};}).sort(function(a,b){return b.sets-a.sets;});
  }
  function teams(options){
    var source=rows(options),cached=teamsCache.get(source);
    if(cached)return cached;
    var stats={},seen=new Set();
    source.forEach(function(r){
      var id=text(r.id_partida),teamId=text(r.id_time);
      if(!id||!teamId)return;
      var team={id:teamId,name:text(r.nome_time)||teamId};
      if(!isTrackedTeam(team))return;
      var key=id+'::'+teamId,o=stats[teamId]||(stats[teamId]={id:teamId,name:team.name,sets:0,wins:0,players:new Set()});
      o.name=team.name||o.name;
      if(!seen.has(key)){seen.add(key);o.sets++;if(n(r.win)===1)o.wins++;}
      if(r.player_tag)o.players.add(text(r.player_tag).toUpperCase());
    });
    var result=Object.keys(stats).map(function(k){var o=stats[k];return {id:o.id,name:o.name,sets:o.sets,wins:o.wins,losses:o.sets-o.wins,winRate:pct(o.wins,o.sets),players:o.players.size};}).sort(function(a,b){return b.sets-a.sets;});
    teamsCache.set(source,result);
    return result;
  }
  function playerRows(options){
    var source=rows(options);
    // Se o recorte avançado ficar temporariamente vazio, não deixe a tela PLAYERS
    // desaparecer: recalcule a lista usando o histórico bruto da região atual.
    // O fallback só é usado quando o recorte não contém nenhuma tag de jogador.
    var hasPlayers=source.some(function(r){return text(r.player_tag).length>0;});
    if(hasPlayers)return source;
    var fallback=rows({filtered:false,region:(options&&options.region)||region()});
    return fallback.some(function(r){return text(r.player_tag).length>0;})?fallback:source;
  }
  function players(options){
    options=options||{};
    var source=playerRows(options);
    var regionApi=w.BSC_REGION;
    var selected=String(options.region||(regionApi&&typeof regionApi.pageRegion==='function'?regionApi.pageRegion():region())||'ALL').toUpperCase();
    // O catálogo lista apenas cada jogador pertencente à região aberta; os adversários continuam disponíveis nas partidas analíticas.
    if(selected!=='ALL')source=source.filter(function(r){return rowBelongsToRegion(r,selected)&&
      (regionApi&&typeof regionApi.regionsForRow==='function'?(regionApi.regionsForRow(r)||[]).indexOf(selected)>=0:true);});
    var cached=playersCache.get(source);
    if(cached)return cached;
    var stats={};
    source.forEach(function(r){
      var id=text(r.player_tag).toUpperCase();if(!id)return;
      var o=stats[id]||(stats[id]={tag:id,name:text(r.player_name)||id,team:text(r.nome_time)||text(r.id_time),teamId:text(r.id_time),picks:0,wins:0,sets:new Set()});
      o.picks++;o.wins+=n(r.win)===1?1:0;if(r.id_partida)o.sets.add(text(r.id_partida));
      if(r.player_name)o.name=text(r.player_name);
      if(r.nome_time)o.team=text(r.nome_time);
      if(r.id_time)o.teamId=text(r.id_time);
    });
    var result=Object.keys(stats).map(function(k){var o=stats[k];return {tag:o.tag,name:o.name,team:o.team,teamId:o.teamId,picks:o.picks,sets:o.sets.size,wins:o.wins,winRate:pct(o.wins,o.picks)};}).sort(function(a,b){return b.picks-a.picks;});
    playersCache.set(source,result);
    return result;
  }
  function counters(brawler,options){
    var target=text(brawler).toUpperCase(),sets=buildSets(rows(options)),stats={};
    if(!target)return [];
    function add(own,opp,won,set){
      opp.picks.forEach(function(enemy){
        if(!enemy)return;
        var o=stats[enemy.toUpperCase()]||(stats[enemy.toUpperCase()]={opponent:enemy,matches:0,wins:0,losses:0,examples:[]});
        o.matches++;if(won)o.wins++;else o.losses++;
        if(o.examples.length<3)o.examples.push({id:set.id,map:set.map,mode:set.mode,date:set.date,result:won?'Win':'Loss',team:own.name,opponent:opp.name});
      });
    }
    sets.forEach(function(s){
      if(!s.winner)return;
      var hasA=s.teamA.picks.some(function(p){return p.toUpperCase()===target;});
      var hasB=s.teamB.picks.some(function(p){return p.toUpperCase()===target;});
      if(hasA&&!hasB)add(s.teamA,s.teamB,s.winner===s.teamA.id,s);
      if(hasB&&!hasA)add(s.teamB,s.teamA,s.winner===s.teamB.id,s);
    });
    return Object.keys(stats).map(function(k){var o=stats[k];return {opponent:o.opponent,matches:o.matches,wins:o.wins,losses:o.losses,winRate:pct(o.wins,o.matches),examples:o.examples};}).sort(function(a,b){return b.matches-a.matches;});
  }
  function classCounters(className,options){
    var api=w.BSC_BRAWLER_CLASS,sets=buildSets(rows(options)),stats={};
    if(!api||typeof api.classOf!=='function')return [];
    var target=text(className);
    function addClass(own,opp,won,set){
      var enemyClasses=unique(opp.picks.map(function(p){return api.classOf(p);}).filter(Boolean));
      enemyClasses.forEach(function(enemy){
        var o=stats[enemy]||(stats[enemy]={className:enemy,matches:0,wins:0,losses:0,examples:[]});
        o.matches++;if(won)o.wins++;else o.losses++;
        if(o.examples.length<3)o.examples.push({id:set.id,map:set.map,mode:set.mode,result:won?'Win':'Loss',team:own.name,opponent:opp.name});
      });
    }
    sets.forEach(function(s){
      if(!s.winner)return;
      var ca=unique(s.teamA.picks.map(function(p){return api.classOf(p);}).filter(Boolean));
      var cb=unique(s.teamB.picks.map(function(p){return api.classOf(p);}).filter(Boolean));
      if(ca.indexOf(target)>=0)addClass(s.teamA,s.teamB,s.winner===s.teamA.id,s);
      if(cb.indexOf(target)>=0)addClass(s.teamB,s.teamA,s.winner===s.teamB.id,s);
    });
    return Object.keys(stats).map(function(k){var o=stats[k];return {className:o.className,matches:o.matches,wins:o.wins,losses:o.losses,winRate:pct(o.wins,o.matches),examples:o.examples};}).sort(function(a,b){return b.matches-a.matches;});
  }
  function bans(options){
    var source=banRows(options),stats={};
    source.forEach(function(r){
      var name=text(r.brawler_banido);if(!name)return;
      var k=name.toUpperCase(),o=stats[k]||(stats[k]={brawler:name,bans:0,maps:{},modes:{},sets:new Set()});
      o.bans++;if(r.id_partida)o.sets.add(text(r.id_partida));
      var map=text(r.mapa)||'Unknown',mode=text(r.modo)||'Unknown';
      o.maps[map]=(o.maps[map]||0)+1;o.modes[mode]=(o.modes[mode]||0)+1;
    });
    var total=buildSets(rows(options)).length;
    return Object.keys(stats).map(function(k){
      var o=stats[k];
      return {brawler:o.brawler,bans:o.bans,sets:o.sets.size,banRate:pct(o.sets.size,total),maps:o.maps,modes:o.modes};
    }).sort(function(a,b){return b.bans-a.bans;});
  }
  function headToHead(teamA,teamB,options){
    var a=text(teamA),b=text(teamB),sets=buildSets(rows(options)).filter(function(s){
      return (s.teamA.id===a&&s.teamB.id===b)||(s.teamA.id===b&&s.teamB.id===a);
    });
    var winsA=0,winsB=0;
    sets.forEach(function(s){if(s.winner===a)winsA++;else if(s.winner===b)winsB++;});
    return {teamA:a,teamB:b,sets:sets.length,winsA:winsA,winsB:winsB,winRateA:pct(winsA,sets.length),winRateB:pct(winsB,sets.length),history:sets.slice().sort(function(x,y){return y.timestamp-x.timestamp;})};
  }
  function battlelog(options){
    options=options||{};
    var limit=Math.max(1,Math.min(250,Number(options.limit)||50));
    return buildSets(rows(options)).sort(function(a,b){return b.timestamp-a.timestamp;}).slice(0,limit).map(function(s){
      return {id:s.id,date:s.date,mode:s.mode,map:s.map,type:s.type,region:s.region,winner:s.winner,
        teamA:{id:s.teamA.id,name:s.teamA.name,picks:s.teamA.picks,players:s.teamA.players},
        teamB:{id:s.teamB.id,name:s.teamB.name,picks:s.teamB.picks,players:s.teamB.players}};
    });
  }
  function brawlerAnalysis(name,options){
    var target=text(name).toUpperCase(),source=rows(options);
    if(!target)return Promise.resolve(null);
    return buildSetsAsync(source).then(async function(sets){
      var totalPicks=0,wins=0,mapStats={},against={},synergies={},playerStats={},seriesBySetId={};
      // Reproduz o agrupamento do BATTLELOG: mesma dupla de equipes em partidas
      // consecutivas com intervalo máximo de duas horas é uma série.
      var seriesByPair={};
      sets.forEach(function(set){
        var ids=[String(set.teamA.id),String(set.teamB.id)].sort();
        var key=ids.join('||');
        (seriesByPair[key]||(seriesByPair[key]=[])).push(set);
      });
      Object.keys(seriesByPair).forEach(function(key){
        var games=seriesByPair[key].slice().sort(function(a,b){return a.timestamp-b.timestamp;}),cluster=[];
        function finishSeries(){
          if(!cluster.length)return;
          var winsByTeam={};
          cluster.forEach(function(game){
            if(game.winner)winsByTeam[game.winner]=(winsByTeam[game.winner]||0)+1;
          });
          cluster.forEach(function(game){
            seriesBySetId[String(game.id)]={
              played:cluster.length,
              scoreA:winsByTeam[game.teamA.id]||0,
              scoreB:winsByTeam[game.teamB.id]||0
            };
          });
          cluster=[];
        }
        games.forEach(function(game){
          var previous=cluster.length?cluster[cluster.length-1]:null;
          if(previous&&game.timestamp-previous.timestamp>2*60*60*1000)finishSeries();
          cluster.push(game);
        });
        finishSeries();
      });
      function rosterPlayers(team){
        var players={};
        (team.rows||[]).forEach(function(row){
          var tag=text(row.player_tag||row.tag).toUpperCase();
          if(!tag)return;
          var player=players[tag]||(players[tag]={tag:tag,name:text(row.player_name||row.nome_jogador)||tag,picks:0,wins:0});
          player.picks++;
          if(n(row.win)===1)player.wins++;
          if(text(row.player_name||row.nome_jogador))player.name=text(row.player_name||row.nome_jogador);
        });
        return Object.keys(players).map(function(tag){return players[tag];}).slice(0,3);
      }
      function matchupExample(own,opp,won,set){
        var series=seriesBySetId[String(set.id)]||{played:1,scoreA:set.winner===set.teamA.id?1:0,scoreB:set.winner===set.teamB.id?1:0};
        var scoreOwn=own.id===set.teamA.id?series.scoreA:series.scoreB;
        var scoreOpp=opp.id===set.teamA.id?series.scoreA:series.scoreB;
        return {
          id:set.id,date:set.date,mode:set.mode,map:set.map,
          result:won?'Vitória':'Derrota',team:own.name,opponent:opp.name,
          teamId:own.id,opponentId:opp.id,
          teamPlayers:rosterPlayers(own),opponentPlayers:rosterPlayers(opp),
          ownPicks:own.picks.slice(),enemyPicks:opp.picks.slice(),
          seriesSets:series.played,seriesScore:scoreOwn+'–'+scoreOpp
        };
      }
      for(var si=0;si<sets.length;si++){
        var set=sets[si],sides=[set.teamA,set.teamB];
        for(var sideIndex=0;sideIndex<2;sideIndex++){
          var own=sides[sideIndex],opp=sides[1-sideIndex];
          if(own.picks.map(function(x){return x.toUpperCase();}).indexOf(target)<0)continue;
          var pickedRows=own.rows.filter(function(r){return text(r.pick).toUpperCase()===target;});
          pickedRows.forEach(function(r){
            totalPicks++;if(n(r.win)===1)wins++;
            var map=text(r.mapa)||set.map||'Unknown',m=mapStats[map]||(mapStats[map]={map:map,picks:0,wins:0});
            m.picks++;if(n(r.win)===1)m.wins++;
            var tag=text(r.player_tag||r.tag).toUpperCase();
            if(tag){
              var player=playerStats[tag]||(playerStats[tag]={tag:tag,name:text(r.player_name||r.nome_jogador)||tag,picks:0,wins:0});
              player.picks++;if(n(r.win)===1)player.wins++;
              if(text(r.player_name||r.nome_jogador))player.name=text(r.player_name||r.nome_jogador);
            }
          });
          if(!set.winner)continue;
          var won=set.winner===own.id;
          opp.picks.forEach(function(enemy){
            var key=enemy.toUpperCase(),st=against[key]||(against[key]={name:enemy,matches:0,wins:0,losses:0,winExamples:[],lossExamples:[],seenMatches:{}});
            var matchKey=String(set.id||si);
            // Um set só conta uma vez para cada confronto de brawlers, mesmo
            // quando o mesmo brawler aparece dos dois lados da partida.
            if(st.seenMatches[matchKey])return;
            st.seenMatches[matchKey]=true;
            st.matches++;if(won)st.wins++;else st.losses++;
            var list=won?st.winExamples:st.lossExamples;
            if(list.length<3&&!list.some(function(example){return String(example.id)===String(set.id);})){
              var example=matchupExample(own,opp,won,set);
              example.targetBrawler=name;
              example.counterBrawler=enemy;
              example.ownPicks=own.picks.slice();
              example.enemyPicks=opp.picks.slice();
              list.push(example);
            }
          });
          own.picks.forEach(function(ally){
            if(ally.toUpperCase()===target)return;
            var st=synergies[ally.toUpperCase()]||(synergies[ally.toUpperCase()]={name:ally,matches:0,wins:0});
            st.matches++;if(won)st.wins++;
          });
        }
        if(si>0&&si%260===0)await yieldUI();
      }
      var banSource=banRows(options),banCount=0,banSets=new Set();
      for(var bi=0;bi<banSource.length;bi++){
        var br=banSource[bi];
        if(text(br.brawler_banido).toUpperCase()===target){banCount++;if(br.id_partida)banSets.add(text(br.id_partida));}
        if(bi>0&&bi%1200===0)await yieldUI();
      }
      var matchups=Object.keys(against).map(function(k){
        var st=against[k];
        return {name:st.name,matches:st.matches,wins:st.wins,losses:st.losses,winRate:pct(st.wins,st.matches),pickRate:pct(st.matches,totalPicks),winExamples:st.winExamples,lossExamples:st.lossExamples};
      }).sort(function(a,b){return b.matches-a.matches;});
      var synergiesTop=Object.keys(synergies).map(function(k){var st=synergies[k];return {name:st.name,matches:st.matches,wins:st.wins,winRate:pct(st.wins,st.matches)};}).sort(function(a,b){return b.matches-a.matches;}).slice(0,5);
      var playerList=Object.keys(playerStats).map(function(k){var p=playerStats[k];return {tag:p.tag,name:p.name,picks:p.picks,wins:p.wins,winRate:pct(p.wins,p.picks)};});
      var bestPlayers=playerList.filter(function(p){return p.picks>=3;}).sort(function(a,b){return b.winRate-a.winRate||b.picks-a.picks;}).slice(0,5);
      if(!bestPlayers.length)bestPlayers=playerList.slice().sort(function(a,b){return b.winRate-a.winRate||b.picks-a.picks;}).slice(0,5);
      var mostUsedPlayers=playerList.slice().sort(function(a,b){return b.picks-a.picks||b.winRate-a.winRate;}).slice(0,5);
      var totalBanSets=buildSetsCachedForBanCount(source);
      return {
        brawler:name,totalPicks:totalPicks,wins:wins,winRate:pct(wins,totalPicks),
        bestPlayers:bestPlayers,mostUsedPlayers:mostUsedPlayers,
        bans:banCount,banSets:banSets.size,banRate:pct(banSets.size,totalBanSets),
        maps:Object.keys(mapStats).map(function(k){var m=mapStats[k];return {map:m.map,picks:m.picks,wins:m.wins,winRate:pct(m.wins,m.picks),pickRate:pct(m.picks,totalPicks)};}).sort(function(a,b){return b.picks-a.picks;}).slice(0,3),
        countersTop:matchups.filter(function(m){return m.winRate>50;}).map(function(m){return Object.assign({},m,{examples:m.winExamples});}).slice(0,5),
        counteradosTop:matchups.filter(function(m){return m.winRate<50;}).map(function(m){return Object.assign({},m,{examples:m.lossExamples});}).slice(0,5),
        matchups:matchups,synergiesTop:synergiesTop
      };
    });
  }
  function buildSetsCachedForBanCount(source){
    // A set ID is one complete map/game in the BSCinfos history.
    var ids=new Set();(source||[]).forEach(function(r){if(r.id_partida)ids.add(text(r.id_partida));});
    return ids.size;
  }
  function playerProfile(tag,options){
    var target=text(tag).toUpperCase(),source=playerRows(options);
    if(!target)return Promise.resolve(null);
    return buildSetsAsync(source).then(async function(sets){
      var totalMatches=0,wins=0,totalPicks=0,pickStats={},teamStats={},duos={},last=null,recent=[];
      var memberName={};
      for(var i=0;i<sets.length;i++){
        var set=sets[i],own=set.teamA.players.indexOf(target)>=0?set.teamA:(set.teamB.players.indexOf(target)>=0?set.teamB:null);
        if(!own)continue;
        var opp=own.id===set.teamA.id?set.teamB:set.teamA;
        var playerRows=own.rows.filter(function(r){return text(r.player_tag).toUpperCase()===target;});
        if(!playerRows.length)continue;
        totalMatches++;var won=!!set.winner&&set.winner===own.id;if(won)wins++;
        playerRows.forEach(function(r){
          var nick=text(r.player_name);if(nick)memberName[target]=nick;
          var b=text(r.pick);if(!b)return;
          totalPicks++;var key=b.toUpperCase(),ps=pickStats[key]||(pickStats[key]={name:b,picks:0,wins:0});
          ps.picks++;if(n(r.win)===1)ps.wins++;
        });
        if(isTrackedTeam(own)){
          var ts=teamStats[own.id]||(teamStats[own.id]={id:own.id,name:own.name,sets:0,last:set.timestamp});
          ts.sets++;ts.last=Math.max(ts.last,set.timestamp||0);
        }
        var partnerMap=new Map();
        own.rows.forEach(function(r){
          var pt=text(r.player_tag).toUpperCase();if(!pt||pt===target)return;
          if(!partnerMap.has(pt))partnerMap.set(pt,{tag:pt,name:text(r.player_name)||pt});
        });
        var partnerList=Array.from(partnerMap.values());
        partnerList.forEach(function(p){if(p.name)memberName[p.tag]=p.name;});
        for(var p1=0;p1<partnerList.length;p1++){
          for(var p2=p1+1;p2<partnerList.length;p2++){
            var duo=[partnerList[p1].tag,partnerList[p2].tag].sort(),keyDuo=duo.join('|');
            var ds=duos[keyDuo]||(duos[keyDuo]={players:duo,sets:0,wins:0});
            ds.sets++;if(won)ds.wins++;
          }
        }
        var match={id:set.id,date:set.date,timestamp:set.timestamp,mode:set.mode,map:set.map,type:set.type,winner:set.winner,won:won,
          teamA:{id:set.teamA.id,name:set.teamA.name},teamB:{id:set.teamB.id,name:set.teamB.name},
          ownTeam:{id:own.id,name:own.name},opponent:{id:opp.id,name:opp.name}};
        recent.push(match);last={set:set,own:own,opp:opp,won:won,partners:partnerList};
        if(i>0&&i%260===0)await yieldUI();
      }
      recent.sort(function(a,b){return b.timestamp-a.timestamp;});
      var lastPartners=last?last.partners.slice(0,2):[];
      var bestDuo=Object.keys(duos).map(function(k){
        var d=duos[k];return {players:d.players.map(function(t){return {tag:t,name:memberName[t]||t};}),sets:d.sets,wins:d.wins,winRate:pct(d.wins,d.sets)};
      }).sort(function(a,b){return b.sets-a.sets||b.winRate-a.winRate;})[0]||null;
      var topPicks=Object.keys(pickStats).map(function(k){
        var p=pickStats[k];return {brawler:p.name,picks:p.picks,wins:p.wins,pickRate:pct(p.picks,totalPicks),winRate:pct(p.wins,p.picks)};
      }).sort(function(a,b){return b.picks-a.picks;}).slice(0,5);
      var previousTeams=Object.keys(teamStats).map(function(k){return teamStats[k];}).sort(function(a,b){return b.last-a.last;});
      var lastMatch=last?{
        id:last.set.id,date:last.set.date,timestamp:last.set.timestamp,mode:last.set.mode,map:last.set.map,type:last.set.type,won:last.won,
        teamA:last.set.teamA,teamB:last.set.teamB,winner:last.set.winner
      }:null;
      return {tag:target,name:memberName[target]||target,matches:totalMatches,wins:wins,losses:totalMatches-wins,winRate:pct(wins,totalMatches),
        totalPicks:totalPicks,topPicks:topPicks,previousTeams:previousTeams,
        recentPartners:lastPartners,bestDuo:bestDuo,lastMatch:lastMatch,recentMatches:recent.slice(0,8)};
    });
  }
  function headToHeadAnalysis(teamA,teamB,options){
    var a=text(teamA),b=text(teamB),source=rows(options);
    return buildSetsAsync(source).then(function(allSets){
      var sets=allSets.filter(function(s){return (s.teamA.id===a&&s.teamB.id===b)||(s.teamA.id===b&&s.teamB.id===a);});
      var winsA=0,winsB=0,modeStats={},streakA=0,streakB=0,bestA=0,bestB=0,trend=[];
      sets.forEach(function(s,index){
        var sideA=s.teamA.id===a?s.teamA:s.teamB,sideB=s.teamA.id===b?s.teamA:s.teamB;
        var mode=modeStats[s.mode]||(modeStats[s.mode]={mode:s.mode,sets:0,winsA:0,winsB:0});
        mode.sets++;
        if(s.winner===a){winsA++;mode.winsA++;streakA++;streakB=0;bestA=Math.max(bestA,streakA);}
        else if(s.winner===b){winsB++;mode.winsB++;streakB++;streakA=0;bestB=Math.max(bestB,streakB);}
        else{streakA=0;streakB=0;}
        var played=winsA+winsB;
        trend.push({index:index+1,date:s.date,winRateA:pct(winsA,played),winRateB:pct(winsB,played)});
      });
      var recent=sets.slice().sort(function(x,y){return y.timestamp-x.timestamp;});
      var scrims=recent.filter(function(s){return norm(s.type)==='scrim';}).slice(0,8);
      return {teamA:a,teamB:b,sets:sets.length,winsA:winsA,winsB:winsB,winRateA:pct(winsA,sets.length),winRateB:pct(winsB,sets.length),
        bestStreakA:bestA,bestStreakB:bestB,longestStreak:Math.max(bestA,bestB),modeStats:Object.keys(modeStats).map(function(k){return modeStats[k];}).sort(function(x,y){return y.sets-x.sets;}),
        trend:trend.slice(-40),recentScrims:scrims,history:recent.slice(0,20)};
    });
  }
  function playerHeadToHeadAnalysis(playerA,playerB,options){
    var a=text(playerA).toUpperCase(),b=text(playerB).toUpperCase(),source=playerRows(options);
    if(!a||!b||a===b)return Promise.resolve(null);
    return buildSetsAsync(source).then(function(allSets){
      var sets=allSets.filter(function(s){
        return (s.teamA.players.indexOf(a)>=0&&s.teamB.players.indexOf(b)>=0)||
          (s.teamB.players.indexOf(a)>=0&&s.teamA.players.indexOf(b)>=0);
      });
      var winsA=0,winsB=0,modeStats={},streakA=0,streakB=0,bestA=0,bestB=0,trend=[];
      var oriented=sets.map(function(s){
        var sideA=s.teamA.players.indexOf(a)>=0?s.teamA:s.teamB;
        var sideB=sideA===s.teamA?s.teamB:s.teamA;
        var winner=s.winner===sideA.id?'A':(s.winner===sideB.id?'B':'');
        return {set:s,sideA:sideA,sideB:sideB,winner:winner};
      });
      oriented.forEach(function(item,index){
        var s=item.set,mode=modeStats[s.mode]||(modeStats[s.mode]={mode:s.mode,sets:0,winsA:0,winsB:0});
        mode.sets++;
        if(item.winner==='A'){winsA++;mode.winsA++;streakA++;streakB=0;bestA=Math.max(bestA,streakA);}
        else if(item.winner==='B'){winsB++;mode.winsB++;streakB++;streakA=0;bestB=Math.max(bestB,streakB);}
        else{streakA=0;streakB=0;}
        var played=winsA+winsB;
        trend.push({index:index+1,date:s.date,winRateA:pct(winsA,played),winRateB:pct(winsB,played)});
      });
      var recent=oriented.slice().sort(function(x,y){return y.set.timestamp-x.set.timestamp;});
      var history=recent.slice(0,20).map(function(x){
        return {id:x.set.id,date:x.set.date,timestamp:x.set.timestamp,mode:x.set.mode,map:x.set.map,type:x.set.type,winner:x.winner,
          teamA:{id:x.sideA.id,name:x.sideA.name},teamB:{id:x.sideB.id,name:x.sideB.name}};
      });
      var scrims=history.filter(function(x){return norm(x.type)==='scrim';}).slice(0,8);
      return {playerA:a,playerB:b,sets:sets.length,winsA:winsA,winsB:winsB,
        winRateA:pct(winsA,sets.length),winRateB:pct(winsB,sets.length),
        bestStreakA:bestA,bestStreakB:bestB,longestStreak:Math.max(bestA,bestB),
        modeStats:Object.keys(modeStats).map(function(k){return modeStats[k];}).sort(function(x,y){return y.sets-x.sets;}),
        trend:trend.slice(-40),recentScrims:scrims,history:history};
    });
  }
  function snapshot(options){
    return {api:'BSCinfos Analytics API',version:VERSION,source:'BSCinfos local match history + ban records',region:region(),overview:overview(options),meta:meta(options),maps:maps(options),teams:teams(options),players:players(options),bans:bans(options)};
  }
  var api={
    version:VERSION,region:region,rows:rows,sets:function(options){return buildSets(rows(options));},
    getOverview:overview,getMeta:meta,getMaps:maps,getTeams:teams,getPlayers:players,
    getCounters:counters,getClassCounters:classCounters,getBans:bans,getHeadToHead:headToHead,getBattlelog:battlelog,
    getBrawlerAnalysis:brawlerAnalysis,getPlayerProfile:playerProfile,getHeadToHeadAnalysis:headToHeadAnalysis,getPlayerHeadToHeadAnalysis:playerHeadToHeadAnalysis,
    snapshot:snapshot,
    subscribe:function(callback){
      if(typeof callback!=='function')return function(){};
      var handler=function(event){callback(event&&event.detail?event.detail:api.snapshot());};
      w.addEventListener('bscinfos:data-ready',handler);
      return function(){w.removeEventListener('bscinfos:data-ready',handler);};
    }
  };
  w.BSC_ANALYSIS_API=api;
  w.dispatchEvent(new CustomEvent('bscinfos:analytics-api-ready',{detail:{version:VERSION}}));
})(window);
