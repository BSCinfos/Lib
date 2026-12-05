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
  function rows(options){
    options=options||{};
    var source=options.filtered===false?readLexical('rows'):readLexical('filtered');
    // Um array vazio filtrado é um resultado legítimo: nunca deve voltar aos dados sem filtro.
    if(!Array.isArray(source))source=readLexical('rows');
    if(!Array.isArray(source))source=Array.isArray(w.BSC_ALL_RAW_ROWS)?w.BSC_ALL_RAW_ROWS:[];
    var reg=String(options.region||region()).toUpperCase();
    if(reg!=='ALL')source=source.filter(function(r){return String(r.regiao||'').toUpperCase()===reg;});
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
    if(reg!=='ALL')source=source.filter(function(r){return !r.regiao||String(r.regiao).toUpperCase()===reg;});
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
    var sets=buildSets(rows(options)),stats={};
    sets.forEach(function(s){
      [s.teamA,s.teamB].forEach(function(t){
        if(!isTrackedTeam(t))return;
        var o=stats[t.id]||(stats[t.id]={id:t.id,name:t.name,sets:0,wins:0,players:new Set()});
        o.sets++;if(s.winner===t.id)o.wins++;
        t.players.forEach(function(p){o.players.add(p);});
      });
    });
    return Object.keys(stats).map(function(k){var o=stats[k];return {id:o.id,name:o.name,sets:o.sets,wins:o.wins,losses:o.sets-o.wins,winRate:pct(o.wins,o.sets),players:o.players.size};}).sort(function(a,b){return b.sets-a.sets;});
  }
  function players(options){
    var stats={};
    rows(options).forEach(function(r){
      var id=text(r.player_tag).toUpperCase();if(!id)return;
      var o=stats[id]||(stats[id]={tag:id,name:text(r.player_name)||id,team:text(r.nome_time)||text(r.id_time),picks:0,wins:0,sets:new Set()});
      o.picks++;o.wins+=n(r.win)===1?1:0;if(r.id_partida)o.sets.add(text(r.id_partida));
      if(r.player_name)o.name=text(r.player_name);
      if(r.nome_time)o.team=text(r.nome_time);
    });
    return Object.keys(stats).map(function(k){var o=stats[k];return {tag:o.tag,name:o.name,team:o.team,picks:o.picks,sets:o.sets.size,wins:o.wins,winRate:pct(o.wins,o.picks)};}).sort(function(a,b){return b.picks-a.picks;});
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
  function snapshot(options){
    return {api:'BSCinfos Analytics API',version:VERSION,source:'BSCinfos local match history + ban records',region:region(),overview:overview(options),meta:meta(options),maps:maps(options),teams:teams(options),players:players(options),bans:bans(options)};
  }
  var api={
    version:VERSION,region:region,rows:rows,sets:function(options){return buildSets(rows(options));},
    getOverview:overview,getMeta:meta,getMaps:maps,getTeams:teams,getPlayers:players,
    getCounters:counters,getClassCounters:classCounters,getBans:bans,getHeadToHead:headToHead,getBattlelog:battlelog,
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
