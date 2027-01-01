/* BSCinfos Analytics API v1
   Camada local e somente leitura: calcula análises a partir do histórico e dos bans já carregados pelo BSCinfos.
   Não chama endpoints privados/não documentados de terceiros e não expõe chaves da Supercell. */
(function(w){
  'use strict';
  var VERSION='1.9.0';
  var norm=function(v){return String(v==null?'':v).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]/g,'');};
  var modeKey=function(v){var key=norm(v);return key==='brawlballv2'?'brawlball':key;};
  var text=function(v){return String(v==null?'':v).trim();};
  var n=function(v){var x=Number(v);return Number.isFinite(x)?x:0;};
  var pct=function(a,b){return b?+(a/b*100).toFixed(2):0;};
  var unique=function(a){return Array.from(new Set(a));};
  function matcherinoTypeAllowed(options){
    var value=norm(options&&options.type);
    return !value||['all','todos','matcherino','torneio','tournament'].indexOf(value)>=0;
  }
  var matcherinoPromises=Object.create(null);
  function loadMatcherinoRecords(key,path,globalName){
    if(globalName&&Array.isArray(w[globalName])&&w[globalName].length)return Promise.resolve(w[globalName]);
    if(!matcherinoPromises[key]){
      var attempt=function(remaining){
        return w.fetch(path,{cache:'no-cache'}).then(function(response){
          if(!response.ok)throw new Error('HTTP '+response.status+' em '+path);
          return response.json();
        }).catch(function(error){
          if(remaining>0)return new Promise(function(resolve){setTimeout(resolve,350);}).then(function(){return attempt(remaining-1);});
          throw error;
        });
      };
      matcherinoPromises[key]=attempt(2).then(function(payload){
        var records=payload&&Array.isArray(payload.records)?payload.records:[];
        if(globalName)w[globalName]=records;
        return records;
      }).catch(function(error){
        matcherinoPromises[key]=null;
        if(w.console&&console.warn)console.warn('[BSC MATCHERINO] Falha ao carregar '+path+':',error);
        throw error;
      });
    }
    return matcherinoPromises[key];
  }
  function loadMatcherinoPlayerStats(){
    var key='players',globalName='BSC_MATCHERINO_PLAYER_STATS';
    if(globalName&&Array.isArray(w[globalName])&&w[globalName].length)return Promise.resolve(w[globalName]);
    if(!matcherinoPromises[key]){
      var fetchJson=function(path,remaining){
        return w.fetch(path,{cache:'no-cache'}).then(function(response){
          if(!response.ok)throw new Error('HTTP '+response.status+' em '+path);
          return response.json();
        }).catch(function(error){
          if(remaining>0)return new Promise(function(resolve){setTimeout(resolve,350);}).then(function(){return fetchJson(path,remaining-1);});
          throw error;
        });
      };
      var loadLegacy=function(){
        return fetchJson('data/api/matcherino_player_stats.json',2).then(function(payload){
          return payload&&Array.isArray(payload.records)?payload.records:[];
        });
      };
      matcherinoPromises[key]=fetchJson('data/api/matcherino_player_stats_index.json',2).then(function(index){
        if(!index||!Array.isArray(index.files)||!index.files.length)return loadLegacy();
        var files=index.files.map(function(file){return String(file||'');});
        if(files.some(function(file){return !/^matcherino_player_stats\d+\.json$/.test(file);})){
          throw new Error('O índice de estatísticas Matcherino contém nomes de partes inválidos.');
        }
        return Promise.all(files.map(function(file){return fetchJson('data/api/'+file,2);})).then(function(parts){
          var records=[];
          parts.forEach(function(part){
            if(!part||!Array.isArray(part.records))throw new Error('Uma parte das estatísticas Matcherino está inválida.');
            Array.prototype.push.apply(records,part.records);
          });
          if(index.total_records!=null&&Number(index.total_records)!==records.length){
            throw new Error('A quantidade de registros Matcherino não confere com o índice.');
          }
          return records;
        });
      },function(){
        return loadLegacy();
      }).then(function(records){
        if(globalName)w[globalName]=records;
        return records;
      }).catch(function(error){
        matcherinoPromises[key]=null;
        if(w.console&&console.warn)console.warn('[BSC MATCHERINO] Falha ao carregar as partes de estatísticas:',error);
        throw error;
      });
    }
    return matcherinoPromises[key];
  }
  function loadMatcherinoPlayerProfiles(){
    return loadMatcherinoRecords('playerProfiles','data/api/matcherino_player_profile_stats.json','BSC_MATCHERINO_PLAYER_PROFILE_STATS');
  }
  function loadMatcherinoBrawlerSummary(){
    return loadMatcherinoRecords('brawlerSummary','data/api/matcherino_player_brawler_stats.json','BSC_MATCHERINO_BRAWLER_STATS');
  }
  function loadMatcherinoBrawlerMatchups(nameA,nameB){
    var keys=unique([norm(nameA),norm(nameB)].filter(Boolean)).sort();
    var cacheKey='brawlerMatchups:'+keys.join('|');
    if(!matcherinoPromises[cacheKey]){
      var fetchJson=function(path,remaining){
        return w.fetch(path,{cache:'no-cache'}).then(function(response){
          if(!response.ok)throw new Error('HTTP '+response.status+' em '+path);
          return response.json();
        }).catch(function(error){
          if(remaining>0)return new Promise(function(resolve){setTimeout(resolve,350);}).then(function(){return fetchJson(path,remaining-1);});
          throw error;
        });
      };
      var loadLegacy=function(){
        return fetchJson('data/api/matcherino_brawler_matchups.json',1).then(function(payload){
          return payload&&Array.isArray(payload.records)?payload.records:[];
        }).catch(function(){return [];});
      };
      matcherinoPromises[cacheKey]=fetchJson('data/api/matcherino_brawler_matchups_index.json',1).catch(function(){return null;}).then(function(index){
        if(!index||!index.brawlers)return loadLegacy();
        var files=[];
        keys.forEach(function(key){
          var entry=index.brawlers[key];
          if(!entry||!Array.isArray(entry.files))return;
          entry.files.forEach(function(file){
            file=String(file||'');
            if(!/^matcherino_brawler_matchups_[a-z0-9]+(?:_\d+)?\.json$/.test(file)){
              throw new Error('O índice de confrontos Matcherino contém um nome de arquivo inválido.');
            }
            if(files.indexOf(file)<0)files.push(file);
          });
        });
        if(!files.length)return [];
        return Promise.all(files.map(function(file){return fetchJson('data/api/'+file,1);})).then(function(parts){
          var records=[];
          parts.forEach(function(part){
            if(!part||!Array.isArray(part.records))throw new Error('Uma parte dos confrontos Matcherino está inválida.');
            Array.prototype.push.apply(records,part.records);
          });
          return records;
        });
      }).catch(function(error){
        matcherinoPromises[cacheKey]=null;
        if(w.console&&console.warn)console.warn('[BSC MATCHERINO] Falha ao carregar confrontos dos Brawlers:',error);
        throw error;
      });
    }
    return matcherinoPromises[cacheKey];
  }
  function matcherinoBrawlerMatchupBuilds(nameA,nameB,options){
    options=options||{};
    function createTarget(){
      return {
        matches:0,games:0,gadgets:Object.create(null),starPowers:Object.create(null),builds:Object.create(null),
        performance:{killsTotal:0,deathsTotal:0,kdSamples:0,dpsTotal:0,dpsSamples:0}
      };
    }
    var result={a:createTarget(),b:createTarget()};
    // O índice compacto não separa por equipe, jogador ou game. Nesses filtros,
    // usa somente os dados locais já recortados para não misturar amostras globais.
    if(!matcherinoTypeAllowed(options)||(options.team||options.player||options.game)){
      return Promise.resolve(result);
    }
    return loadMatcherinoBrawlerMatchups(nameA,nameB).then(function(records){
      var a=norm(nameA),b=norm(nameB),selectedRegion=String(options.region||region()).toUpperCase();
      function addChoices(target,store,items){
        (items||[]).forEach(function(choice){
          var name=text(choice&&choice.name);if(!name)return;
          var key=norm(name),entry=store[key]||(store[key]={name:name,uses:0,wins:0});
          entry.uses+=Number(choice.uses)||0;
          entry.wins+=Number(choice.wins)||0;
        });
      }
      records.forEach(function(record){
        if(!record)return;
        var recordRegion=String(record.regiao||'ALL').toUpperCase();
        if(selectedRegion==='ALL'?recordRegion!=='ALL':recordRegion!==selectedRegion)return;
        if(options.from&&dateValue(record.data_adicao)<dateValue(options.from))return;
        if(options.to&&dateValue(record.data_adicao)>dateValue(options.to))return;
        if(options.map&&norm(record.mapa)!==norm(options.map))return;
        if(options.mode&&modeKey(record.modo)!==modeKey(options.mode))return;
        var target=null;
        if(norm(record.brawler)===a&&norm(record.opponent)===b)target=result.a;
        else if(norm(record.brawler)===b&&norm(record.opponent)===a)target=result.b;
        if(!target)return;
        target.matches+=Number(record.matches)||0;
        target.games+=Number(record.games)||0;
        var rawPerformance=record.performance||{},performance=target.performance;
        performance.killsTotal+=Number(rawPerformance.kills_total)||0;
        performance.deathsTotal+=Number(rawPerformance.deaths_total)||0;
        performance.kdSamples+=Number(rawPerformance.kd_samples)||0;
        performance.dpsTotal+=Number(rawPerformance.dps_total)||0;
        performance.dpsSamples+=Number(rawPerformance.dps_samples)||0;
        addChoices(target,target.gadgets,record.gadgets);
        addChoices(target,target.starPowers,record.star_powers);
        (record.builds||[]).forEach(function(build){
          var gadget=text(build.gadget),starPower=text(build.star_power);
          if(!gadget||!starPower)return;
          var key=norm(gadget)+'||'+norm(starPower),entry=target.builds[key]||(target.builds[key]={gadget:gadget,starPower:starPower,uses:0,wins:0});
          entry.uses+=Number(build.uses)||0;
          entry.wins+=Number(build.wins)||0;
        });
      });
      function finish(target){
        target.gadgets=Object.keys(target.gadgets).map(function(key){return target.gadgets[key];}).sort(function(x,y){return y.uses-x.uses||x.name.localeCompare(y.name);});
        target.starPowers=Object.keys(target.starPowers).map(function(key){return target.starPowers[key];}).sort(function(x,y){return y.uses-x.uses||x.name.localeCompare(y.name);});
        target.builds=Object.keys(target.builds).map(function(key){return target.builds[key];}).sort(function(x,y){return y.uses-x.uses||x.gadget.localeCompare(y.gadget);});
        target.totalGadgetUses=target.gadgets.reduce(function(sum,item){return sum+item.uses;},0);
        target.totalStarPowerUses=target.starPowers.reduce(function(sum,item){return sum+item.uses;},0);
        var perf=target.performance||{};
        target.performance={
          avgKills:perf.kdSamples?+(perf.killsTotal/perf.kdSamples).toFixed(2):null,
          avgDeaths:perf.kdSamples?+(perf.deathsTotal/perf.kdSamples).toFixed(2):null,
          kdRatio:perf.kdSamples&&perf.deathsTotal>0?+(perf.killsTotal/perf.deathsTotal).toFixed(2):null,
          kdSamples:perf.kdSamples||0,
          avgDps:perf.dpsSamples?+(perf.dpsTotal/perf.dpsSamples).toFixed(2):null,
          dpsSamples:perf.dpsSamples||0
        };
        return target;
      }
      result.a=finish(result.a);result.b=finish(result.b);
      return result;
    });
  }
  function loadMatcherinoMapStats(){
    return loadMatcherinoRecords('mapStats','data/api/matcherino_map_brawler_stats.json','BSC_MATCHERINO_MAP_BRAWLER_STATS');
  }
  function loadMatcherinoMapBans(){
    return loadMatcherinoRecords('mapBans','data/api/matcherino_map_bans.json','BSC_MATCHERINO_MAP_BANS');
  }
  function loadMatcherinoTeamBans(){
    return loadMatcherinoRecords('teamBans','data/api/matcherino_team_bans.json','BSC_MATCHERINO_TEAM_BANS');
  }
  function loadMatcherinoBuilds(){
    if(Array.isArray(w.BSC_MATCHERINO_BUILDS))return Promise.resolve(w.BSC_MATCHERINO_BUILDS);
    if(!matcherinoPromises.builds){
      matcherinoPromises.builds=w.fetch('data/builds_matcherino.json',{cache:'force-cache'}).then(function(response){
        if(!response.ok)throw new Error('HTTP '+response.status);
        return response.json();
      }).then(function(payload){
        var builds=payload&&Array.isArray(payload.builds)?payload.builds:[];
        w.BSC_MATCHERINO_BUILDS=builds;
        return builds;
      }).catch(function(error){
        matcherinoPromises.builds=null;
        if(w.console&&console.warn)console.warn('[BSC MATCHERINO] Builds públicas indisponíveis:',error);
        return [];
      });
    }
    return matcherinoPromises.builds;
  }
  function filterMatcherinoDate(records,options){
    options=options||{};
    var from=options.from?dateValue(options.from):0,to=options.to?dateValue(options.to):Infinity;
    return (records||[]).filter(function(record){
      var day=dateValue(record.data_adicao);
      if(options.from&&day<from)return false;
      if(options.to&&day>to)return false;
      if(options.mode&&modeKey(record.modo)!==modeKey(options.mode))return false;
      if(options.map&&norm(record.mapa)!==norm(options.map))return false;
      var wanted=String(options.region||region()).toUpperCase(),actual=String(record.regiao||'ALL').toUpperCase();
      if(wanted==='ALL')return actual==='ALL'||!actual;
      return actual===wanted;
    });
  }
  function matcherinoBans(options){
    options=options||{};
    if(!matcherinoTypeAllowed(options))return Promise.resolve([]);
    return loadMatcherinoMapBans().then(function(records){
      var selected=String(options.region||region()).toUpperCase();
      var filtered=(records||[]).filter(function(record){
        var actual=String(record.regiao||'ALL').toUpperCase();
        if(selected!=='ALL'&&actual!==selected)return false;
        if(options.from&&String(record.data_adicao||'')<String(options.from))return false;
        if(options.to&&String(record.data_adicao||'')>String(options.to))return false;
        if(options.mode&&modeKey(record.modo)!==modeKey(options.mode))return false;
        if(options.map&&norm(record.mapa)!==norm(options.map))return false;
        return true;
      });
      var stats=Object.create(null),totalGames=0;
      filtered.forEach(function(record){
        totalGames+=Number(record.games)||0;
        (record.brawlers||[]).forEach(function(item){
          var key=norm(item.brawler),entry=stats[key]||(stats[key]={brawler:item.brawler,bans:0,games:0,maps:Object.create(null),modes:Object.create(null)});
          entry.bans+=Number(item.bans)||0;
          entry.games+=Number(item.ban_games)||0;
          var map=text(record.mapa)||'Unknown',mode=text(record.modo)||'Unknown';
          entry.maps[map]=(entry.maps[map]||0)+(Number(item.bans)||0);
          entry.modes[mode]=(entry.modes[mode]||0)+(Number(item.bans)||0);
        });
      });
      return Object.keys(stats).map(function(key){
        var item=stats[key];
        return {brawler:item.brawler,bans:item.bans,games:item.games,totalGames:totalGames,banRate:pct(item.games,totalGames),maps:item.maps,modes:item.modes};
      }).sort(function(a,b){return b.bans-a.bans;});
    });
  }
  function matcherinoTeamBans(options){
    options=options||{};
    if(!matcherinoTypeAllowed(options))return Promise.resolve([]);
    return loadMatcherinoTeamBans().then(function(records){
      var selected=String(options.region||region()).toUpperCase();
      return (records||[]).filter(function(record){
        var actual=String(record.regiao||'ALL').toUpperCase();
        if(selected!=='ALL'&&actual!==selected)return false;
        if(options.team){
          var team=text(options.team);
          if(text(record.id_time)!==team&&norm(record.id_time)!==norm(team)&&norm(record.nome_time)!==norm(team))return false;
        }
        if(options.from&&String(record.data_adicao||'')<String(options.from))return false;
        if(options.to&&String(record.data_adicao||'')>String(options.to))return false;
        return true;
      });
    });
  }
  function matcherinoMapBrawlerStats(options){
    options=options||{};
    if(!matcherinoTypeAllowed(options))return Promise.resolve([]);
    return loadMatcherinoMapStats().then(function(records){
      var selected=String(options.region||region()).toUpperCase();
      return (records||[]).filter(function(record){
        var actual=String(record.regiao||'ALL').toUpperCase();
        if(selected==='ALL'?actual!=='ALL':actual!==selected)return false;
        if(options.mode&&modeKey(record.modo)!==modeKey(options.mode))return false;
        if(options.map&&norm(record.mapa)!==norm(options.map))return false;
        return true;
      });
    });
  }
  function matcherinoLoadouts(options){
    options=options||{};
    if(!matcherinoTypeAllowed(options))return Promise.resolve([]);
    return Promise.all([
      loadMatcherinoBrawlerSummary().catch(function(){return [];}),
      loadMatcherinoBuilds().catch(function(){return [];})
    ]).then(function(sources){
      var records=sources[0]||[],builds=sources[1]||[];
      var selected=String(options.region||region()).toUpperCase();
      var filtered=(records||[]).filter(function(record){
        var actual=String(record.regiao||'ALL').toUpperCase();
        if(selected==='ALL'?actual!=='ALL':actual!==selected)return false;
        if(options.from&&String(record.data_adicao||'')<String(options.from))return false;
        if(options.to&&String(record.data_adicao||'')>String(options.to))return false;
        if(options.mode&&modeKey(record.modo)!==modeKey(options.mode))return false;
        if(options.map&&norm(record.mapa)!==norm(options.map))return false;
        return true;
      });
      var stats=Object.create(null);
      function addChoices(target,items,map,mode){
        (items||[]).forEach(function(choice){
          var name=text(choice.name);if(!name)return;
          var key=norm(name),entry=target[key]||(target[key]={name:name,uses:0,wins:0,resultSamples:0,maps:Object.create(null),modes:Object.create(null)});
          var uses=Number(choice.uses)||0;
          entry.uses+=uses;
          entry.wins+=Number(choice.wins)||0;
          entry.resultSamples+=Number(choice.result_samples)||0;
          var mapKey=text(map)||'Unknown',modeKeyValue=text(mode)||'Unknown';
          entry.maps[mapKey]=(entry.maps[mapKey]||0)+uses;
          entry.modes[modeKeyValue]=(entry.modes[modeKeyValue]||0)+uses;
        });
      }
      filtered.forEach(function(record){
        var key=norm(record.brawler),entry=stats[key]||(stats[key]={brawler:record.brawler,gadgets:Object.create(null),starPowers:Object.create(null)});
        addChoices(entry.gadgets,record.gadgets,record.mapa,record.modo);
        addChoices(entry.starPowers,record.star_powers,record.mapa,record.modo);
      });
      // Builds publicadas manualmente no data/builds_matcherino.json são uma
      // segunda fonte. Quando não trazem mapa/modo, não inventamos esse contexto.
      builds.forEach(function(build){
        if(!build||!text(build.brawler))return;
        if(options.brawler&&norm(build.brawler)!==norm(options.brawler))return;
        var buildRegion=String(build.regiao||build.region||'').toUpperCase();
        if(selected!=='ALL'&&buildRegion&&buildRegion!==selected)return;
        if(options.from||options.to){
          var created=text(build.data_adicao||build.date||'').slice(0,10);
          if(!created)return;
          if(options.from&&created<String(options.from))return;
          if(options.to&&created>String(options.to))return;
        }
        var buildMap=text(build.mapa||build.map||''),buildMode=text(build.modo||build.mode||'');
        if(options.map&&(!buildMap||norm(buildMap)!==norm(options.map)))return;
        if(options.mode&&(!buildMode||modeKey(buildMode)!==modeKey(options.mode)))return;
        var key=norm(build.brawler),entry=stats[key]||(stats[key]={brawler:build.brawler,gadgets:Object.create(null),starPowers:Object.create(null)});
        function addBuildChoice(target,label){
          var value=text(label);if(!value)return;
          var choice=target[norm(value)]||(target[norm(value)]={name:value,uses:0,wins:0,resultSamples:0,maps:Object.create(null),modes:Object.create(null)});
          choice.uses++;
          if(buildMap)choice.maps[buildMap]=(choice.maps[buildMap]||0)+1;
          if(buildMode)choice.modes[buildMode]=(choice.modes[buildMode]||0)+1;
        }
        addBuildChoice(entry.gadgets,build.gadget);
        addBuildChoice(entry.starPowers,build.star_power||build.starPower);
      });
      function ranked(source){
        return Object.keys(source).map(function(key){
          var item=source[key],mainMap=Object.keys(item.maps).sort(function(a,b){return item.maps[b]-item.maps[a]||a.localeCompare(b);})[0]||'';
          var mainMode=Object.keys(item.modes).sort(function(a,b){return item.modes[b]-item.modes[a]||a.localeCompare(b);})[0]||'';
          return {name:item.name,uses:item.uses,wins:item.wins,resultSamples:item.resultSamples,
            winRate:item.resultSamples?pct(item.wins,item.resultSamples):null,mainMap:mainMap,mainMode:mainMode};
        }).sort(function(a,b){return b.uses-a.uses||((b.winRate||0)-(a.winRate||0));}).slice(0,6);
      }
      return Object.keys(stats).map(function(key){
        var item=stats[key];
        var totalUses=function(source){return Object.keys(source||{}).reduce(function(sum,choiceKey){return sum+(Number(source[choiceKey].uses)||0);},0);};
        return {brawler:item.brawler,gadgets:ranked(item.gadgets),starPowers:ranked(item.starPowers),
          gadgetTotalUses:totalUses(item.gadgets),starPowerTotalUses:totalUses(item.starPowers)};
      });
    });
  }
  var setsCache=new WeakMap(),setsSyncCache=new WeakMap(),playersCache=new WeakMap(),teamsCache=new WeakMap();
  var rowDateCache=new WeakMap();
  var yieldUI=function(){return new Promise(function(resolve){setTimeout(resolve,0);});};
  function isTrackedTeam(team){
    if(!team)return false;
    var id=text(team.id).toUpperCase(),name=norm(team.name);
    return !(/^MIX_|^UNK|^OPONENTE_/).test(id)&&name!=='lineupmista'&&name!=='unknown'&&name.indexOf('unknow')!==0;
  }
  function readLexical(name){
    try{
      if(name==='rows'&&typeof dadosBrutos!=='undefined'&&Array.isArray(dadosBrutos))return dadosBrutos;
      if(name==='rows'&&Array.isArray(w.BSC_LIB_ROWS))return w.BSC_LIB_ROWS;
      if(name==='filtered'&&Array.isArray(w.dadosRawFiltradosAvancados))return w.dadosRawFiltradosAvancados;
      if(name==='filtered'&&Array.isArray(w.BSC_LIB_ROWS))return w.BSC_LIB_ROWS;
      if(name==='bans'&&typeof dadosBans!=='undefined'&&Array.isArray(dadosBans))return dadosBans;
      if(name==='bans'&&Array.isArray(w.BSC_LIB_BANS))return w.BSC_LIB_BANS;
      if(name==='filteredBans'&&typeof dadosBansFiltrados!=='undefined'&&Array.isArray(dadosBansFiltrados))return dadosBansFiltrados;
      if(name==='filteredBans'&&Array.isArray(w.BSC_LIB_BANS))return w.BSC_LIB_BANS;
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
  function rowDateValue(row){
    if(!row||typeof row!=='object')return dateValue(row&&row.data_adicao);
    var cached=rowDateCache.get(row);
    if(cached!==undefined)return cached;
    var value=dateValue(row.data_adicao);
    rowDateCache.set(row,value);
    return value;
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

    var typeFilter=options.type?norm(options.type):'';
    var wantedModes=Array.isArray(options.modes)&&options.modes.length?new Set(options.modes.map(modeKey)):null;
    var singleMode=!wantedModes&&options.mode?modeKey(options.mode):'';
    var mapFilter=options.map?norm(options.map):'';
    var teamId=options.team?text(options.team):'',teamName=teamId?norm(teamId):'';
    var playerFilter=options.player?norm(options.player):'';
    var from=options.from?dateValue(options.from):null;
    var to=options.to?dateValue(options.to):null;
    if(!typeFilter&&!wantedModes&&!singleMode&&!mapFilter&&!teamId&&!playerFilter&&from===null&&to===null)return source;

    // Aplica todos os critérios em uma única passagem, evitando criar várias
    // cópias intermediárias do mesmo histórico a cada consulta analítica.
    var filtered=[];
    for(var i=0;i<source.length;i++){
      var row=source[i];
      if(typeFilter&&norm(row.tipo)!==typeFilter)continue;
      if(wantedModes&&!wantedModes.has(modeKey(row.modo)))continue;
      if(singleMode&&modeKey(row.modo)!==singleMode)continue;
      if(mapFilter&&norm(row.mapa)!==mapFilter)continue;
      if(teamId&&text(row.id_time)!==teamId&&norm(row.nome_time)!==teamName)continue;
      if(playerFilter&&norm(row.player_tag)!==playerFilter&&norm(row.player_name)!==playerFilter)continue;
      if(from!==null&&rowDateValue(row)<from)continue;
      if(to!==null&&rowDateValue(row)>to)continue;
      filtered.push(row);
    }
    return filtered;
  }
  function banRows(options){
    options=options||{};
    var source=options.filtered===false?readLexical('bans'):readLexical('filteredBans');
    if(!Array.isArray(source))source=readLexical('bans');
    if(!Array.isArray(source))source=Array.isArray(w.BSC_ALL_BANS)?w.BSC_ALL_BANS:[];
    var reg=String(options.region||region()).toUpperCase();
    if((options.region||options.filtered===false)&&reg!=='ALL')source=rowsForRegionMatches(source,reg);

    var singleMode=options.mode?modeKey(options.mode):'';
    var mapFilter=options.map?norm(options.map):'';
    var teamId=options.team?text(options.team):'',teamName=teamId?norm(teamId):'';
    var from=options.from?dateValue(options.from):null;
    var to=options.to?dateValue(options.to):null;
    if(!singleMode&&!mapFilter&&!teamId&&from===null&&to===null)return source;
    var filtered=[];
    for(var i=0;i<source.length;i++){
      var row=source[i];
      if(singleMode&&modeKey(row.modo)!==singleMode)continue;
      if(mapFilter&&norm(row.mapa)!==mapFilter)continue;
      if(teamId&&text(row.id_time)!==teamId&&norm(row.nome_time)!==teamName)continue;
      if(from!==null&&rowDateValue(row)<from)continue;
      if(to!==null&&rowDateValue(row)>to)continue;
      filtered.push(row);
    }
    return filtered;
  }
  function buildSetRecord(list,id){
    // Um mesmo jogo pode aparecer nos battlelogs dos seis participantes.
    // Deduplicamos por tag e aceitamos somente 2 lados com 3 jogadores únicos.
    var uniqueRows=new Map();
    (list||[]).forEach(function(row){
      if(!row)return;
      var tag=text(row.player_tag||row.tag).toUpperCase();
      if(!tag)return;
      var previous=uniqueRows.get(tag);
      var score=function(r){
        return (r.id_time?4:0)+(r.nome_time?2:0)+(r.pick?2:0)+
          (r.player_name?1:0)+((String(r.win)==='0'||String(r.win)==='1')?1:0);
      };
      if(!previous||score(row)>score(previous))uniqueRows.set(tag,row);
    });
    var rows=Array.from(uniqueRows.values());
    if(rows.length!==6)return null;
    var sides=new Map();
    rows.forEach(function(row){
      var idTime=text(row.id_time).toUpperCase()||text(row.nome_time)||text(row.player_tag);
      if(!sides.has(idTime))sides.set(idTime,[]);
      sides.get(idTime).push(row);
    });
    var teamList=Array.from(sides.entries());
    var repeatedPick=teamList.some(function(entry){
      var picks=entry[1].map(function(row){return norm(row.pick);}).filter(Boolean);
      return picks.length!==3||new Set(picks).size!==picks.length;
    });
    if(repeatedPick)return null;
    if(teamList.length!==2||teamList.some(function(entry){return entry[1].length!==3;}))return null;
    var team=function(entry){
      var teamRows=entry[1];
      var wins=teamRows.filter(function(row){return n(row.win)===1;}).length;
      // A ordem das linhas é a mesma sequência preservada pelo BATTLELOG.
      // Guardamos a posição explicitamente para First/Last Pick sem reordenar os picks.
      teamRows=teamRows.map(function(row,index){
        var copy=Object.assign({},row);
        copy.bsc_pick_order=index+1;
        return copy;
      });
      return {
        id:entry[0],name:text(teamRows[0].nome_time)||entry[0],rows:teamRows,
        picks:unique(teamRows.map(function(row){return text(row.pick);}).filter(Boolean)),
        players:unique(teamRows.map(function(row){return text(row.player_tag||row.tag).toUpperCase();}).filter(Boolean)),
        wins:wins===3,win:pct(wins,3),winVotes:wins
      };
    };
    var a=team(teamList[0]),b=team(teamList[1]);
    if(!a.picks.length||!b.picks.length)return null;
    var winner=a.winVotes===3&&b.winVotes===0?a.id:(b.winVotes===3&&a.winVotes===0?b.id:null);
    var first=rows[0]||{};
    return {
      id:id,teamA:a,teamB:b,winner:winner,
      mode:text(first.modo)||'Unknown',map:text(first.mapa)||'Unknown',
      type:text(first.tipo)||'Unknown',region:text(first.regiao)||region(),
      date:text(first.data_adicao),timestamp:dateValue(first.data_adicao),
      rows:rows,
      matchId:matchIdentityFromRows(rows,id),
      matchWinner:text(first.bsc_match_winner)
    };
  }
  function buildSets(source){
    source=Array.isArray(source)?source:[];
    var cached=setsSyncCache.get(source);
    if(cached)return cached;
    var asyncCached=setsCache.get(source);
    if(Array.isArray(asyncCached)){setsSyncCache.set(source,asyncCached);return asyncCached;}
    var groups=new Map();
    for(var i=0;i<source.length;i++){
      var row=source[i];if(!row)continue;
      var id=text(row.id_partida);if(!id)continue;
      var list=groups.get(id);
      if(!list){list=[];groups.set(id,list);}
      list.push(row);
    }
    var sets=[];
    groups.forEach(function(list,id){
      var set=buildSetRecord(list,id);
      if(set)sets.push(set);
    });
    sets.sort(function(a,b){return a.timestamp-b.timestamp;});
    setsSyncCache.set(source,sets);
    return sets;
  }
  function buildSetsAsync(source,onProgress){
    source=Array.isArray(source)?source:[];
    var cached=setsCache.get(source);
    if(Array.isArray(cached))return Promise.resolve(cached);
    var syncCached=setsSyncCache.get(source);
    if(syncCached){setsCache.set(source,syncCached);return Promise.resolve(syncCached);}
    if(cached&&typeof cached.then==='function')return cached;
    var promise=(async function(){
      var groups=new Map();
      for(var i=0;i<source.length;i++){
        var row=source[i],id=text(row&&row.id_partida);
        if(id){
          if(!groups.has(id))groups.set(id,[]);
          groups.get(id).push(row);
        }
        if(i>0&&i%1400===0){if(typeof onProgress==='function')onProgress({phase:'rows',done:i,total:source.length});await yieldUI();}
      }
      var entries=Array.from(groups.entries()),sets=[];
      for(var g=0;g<entries.length;g++){
        var pair=entries[g],set=buildSetRecord(pair[1],pair[0]);
        if(set)sets.push(set);
        if(g>0&&g%260===0){if(typeof onProgress==='function')onProgress({phase:'sets',done:g,total:entries.length});await yieldUI();}
      }
      sets.sort(function(a,b){return a.timestamp-b.timestamp;});
      if(typeof onProgress==='function')onProgress({phase:'done',done:entries.length,total:entries.length,valid:sets.length});
      return sets;
    })();
    setsCache.set(source,promise);
    promise.then(function(value){setsCache.set(source,value);}).catch(function(){setsCache.delete(source);});
    return promise;
  }
  function matchIdentityFromRows(source,id){
    source=Array.isArray(source)?source:[];
    var first=source[0]||{};
    var explicit=text(first.bsc_match_id||first.match_id);
    if(explicit)return explicit;
    // IDs do Matcherino são IDs reais de bracket Match, não IDs de Game.
    if(/^mtcr_/i.test(String(id||'')))return String(id);
    var roster=text(first.id_players);
    var tags=roster?roster.split(/[;,|]/).map(function(value){return value.trim().toUpperCase();}).filter(Boolean):[];
    if(!tags.length)tags=unique(source.map(function(row){return text(row.player_tag||row.tag).toUpperCase();}).filter(Boolean));
    tags.sort();
    if(tags.length<6)return 'GAME::'+String(id||'');
    var rawDate=text(first.data_adicao),dateMatch=rawDate.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/);
    var isoMatch=rawDate.match(/^(\d{4})-(\d{1,2})-(\d{2})/);
    var day=dateMatch
      ?dateMatch[3]+'-'+String(dateMatch[2]).padStart(2,'0')+'-'+String(dateMatch[1]).padStart(2,'0')
      :(isoMatch?isoMatch[1]+'-'+isoMatch[2]+'-'+isoMatch[3]:'');
    return 'BSC_MATCH::'+tags.join('|')+'::'+day+'::'+String(first.regiao||'').toUpperCase()+'::'+norm(first.tipo||'scrim');
  }
  function buildMatches(games){
    var grouped=new Map();
    (games||[]).forEach(function(game){
      if(!game)return;
      var id=text(game.matchId)||matchIdentityFromRows(game.rows,game.id);
      game.matchId=id;
      var match=grouped.get(id);
      if(!match){
        match={
          id:id,matchId:id,games:[],sets:new Map(),teams:new Map(),maps:new Map(),
          winner:'',scoreA:0,scoreB:0,timestamp:game.timestamp||0,date:game.date||'',
          mode:game.mode||'Unknown',map:game.map||'Unknown',type:game.type||'Unknown',region:game.region||'ALL'
        };
        grouped.set(id,match);
      }
      match.games.push(game);
      match.timestamp=Math.min(match.timestamp||game.timestamp||0,game.timestamp||0);
      if(game.timestamp&&(!match.date||game.timestamp<=match.timestamp))match.date=game.date;
      if(!match.winner){
        var winnerFromRows=(game.rows||[]).map(function(row){return text(row.bsc_match_winner);}).find(Boolean);
        if(winnerFromRows)match.winner=winnerFromRows;
      }
      [game.teamA,game.teamB].forEach(function(team){
        if(!team)return;
        var entry=match.teams.get(String(team.id))||{
          id:String(team.id),name:team.name,rows:[],picks:[],pickRows:new Map(),players:new Set()
        };
        entry.name=team.name||entry.name;
        (team.rows||[]).forEach(function(row){
          entry.rows.push(row);
          var tag=text(row.player_tag||row.tag).toUpperCase();
          if(tag)entry.players.add(tag);
          var brawler=text(row.pick),key=norm(brawler);
          if(!key||key==='buzzlightyear')return;
          if(!entry.pickRows.has(key))entry.pickRows.set(key,{name:brawler,row:row});
        });
        match.teams.set(String(team.id),entry);
      });
      var setId=text((game.rows||[]).map(function(row){return row.bsc_set_id;}).find(Boolean))||modeKey(game.mode)+'::'+norm(game.map);
      var set=match.sets.get(setId)||{id:setId,games:[],wins:Object.create(null),teamIds:new Set(),mode:game.mode,map:game.map};
      set.games.push(game);
      [game.teamA,game.teamB].forEach(function(team){if(team)set.teamIds.add(String(team.id));});
      if(game.winner)set.wins[game.winner]=(set.wins[game.winner]||0)+1;
      match.sets.set(setId,set);
      var mapKeyValue=modeKey(game.mode)+'||'+norm(game.map);
      var map=match.maps.get(mapKeyValue)||{
        mode:game.mode,map:game.map,games:new Set(),teams:new Map()
      };
      map.games.add(String(game.id));
      [game.teamA,game.teamB].forEach(function(team){
        if(!team)return;
        var mapTeam=map.teams.get(String(team.id))||{
          id:String(team.id),name:team.name,pickRows:new Map()
        };
        (team.rows||[]).forEach(function(row){
          var brawler=text(row.pick),key=norm(brawler);
          if(!key||key==='buzzlightyear'||mapTeam.pickRows.has(key))return;
          mapTeam.pickRows.set(key,{name:brawler,row:row});
        });
        map.teams.set(String(team.id),mapTeam);
      });
      match.maps.set(mapKeyValue,map);
    });
    var result=Array.from(grouped.values());
    result.forEach(function(match){
      var teams=Array.from(match.teams.values());
      if(!match.winner){
        var setWins=Object.create(null);
        match.sets.forEach(function(set){
          var ids=Array.from(set.teamIds);
          if(ids.length!==2)return;
          var a=ids[0],b=ids[1],winsA=Number(set.wins[a])||0,winsB=Number(set.wins[b])||0;
          var winner=winsA===winsB?'':(winsA>winsB?a:b);
          if(winner)setWins[winner]=(setWins[winner]||0)+1;
        });
        var winners=Object.keys(setWins).sort(function(a,b){return setWins[b]-setWins[a];});
        if(winners.length&&(!setWins[winners[1]]||setWins[winners[0]]>setWins[winners[1]]))match.winner=winners[0];
      }
      var first=match.games[0];
      if(first&&first.teamA&&first.teamB){
        match.teamA=match.teams.get(String(first.teamA.id));
        match.teamB=match.teams.get(String(first.teamB.id));
      }
      match.setCount=match.sets.size;
      match.gameCount=match.games.length;
    });
    return result.sort(function(a,b){return (a.timestamp||0)-(b.timestamp||0);});
  }
  function dateValue(value){
    var s=text(value),m=s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})(?:\s+(\d{1,2}):(\d{2}))?/);
    if(m)return new Date(+m[3],+m[2]-1,+m[1],+(m[4]||0),+(m[5]||0)).getTime()||0;
    var d=Date.parse(s);return Number.isFinite(d)?d:0;
  }
  function overview(options){
    var source=rows(options),games=buildSets(source),matches=buildMatches(games);
    var teams=new Set(),players=new Set(),maps=new Set(),modes={};
    matches.forEach(function(match){
      match.teams.forEach(function(team){
        if(isTrackedTeam(team))teams.add(team.id);
        team.players.forEach(function(tag){players.add(tag);});
      });
      match.maps.forEach(function(item){
        if(item.map&&item.map!=='Unknown')maps.add(item.map);
        modes[item.mode]=(modes[item.mode]||0)+1;
      });
    });
    return {
      region:String(options&&options.region||region()).toUpperCase(),
      matches:matches.length,sets:matches.reduce(function(sum,item){return sum+(item.setCount||0);},0),
      games:games.length,teams:teams.size,players:players.size,maps:maps.size,
      modes:modes,rows:source.length,updatedAt:new Date().toISOString()
    };
  }
  function meta(options){
    options=options||{};
    var games=buildSets(rows(options)),matches=buildMatches(games),stats={},totalPicks=0,banStats={};
    var gameToMatch=new Map(),validIds=new Set(games.map(function(game){return String(game.id);}));
    matches.forEach(function(match){
      match.games.forEach(function(game){gameToMatch.set(String(game.id),match.id);});
      match.teams.forEach(function(team){
        team.pickRows.forEach(function(entry,key){
          var name=entry.name;if(!name||norm(name)==='buzzlightyear')return;
          totalPicks++;
          var item=stats[key]||(stats[key]={brawler:name,picks:0,wins:0,matches:new Set()});
          item.picks++;
          if(match.winner===team.id)item.wins++;
          item.matches.add(match.id);
        });
      });
    });
    var seenBattlelogBanActions=new Set();
    banRows(options).forEach(function(row){
      var name=text(row.brawler_banido),gameId=text(row.id_partida);
      if(!name||!gameId||!validIds.has(gameId))return;
      var matchId=gameToMatch.get(gameId)||('GAME::'+gameId);
      var key=norm(name),item=banStats[key]||(banStats[key]={brawler:name,bans:0,matches:new Set(),matcherinoMatches:0,matcherinoBans:0});
      var teamKey=text(row.id_time||row.nome_time).toUpperCase();
      var actionKey=matchId+'|'+teamKey+'|'+key;
      if(!seenBattlelogBanActions.has(actionKey)){
        seenBattlelogBanActions.add(actionKey);
        item.bans++;
        item.matches.add(matchId);
      }
      item.brawler=name;
    });
    var selectedRegion=String(options.region||region()).toUpperCase(),matcherinoTotalMatches=0;
    var compactMapBans=matcherinoTypeAllowed(options)&&Array.isArray(w.BSC_MATCHERINO_MAP_BANS)?w.BSC_MATCHERINO_MAP_BANS:[];
    var hasAllBanAggregate=compactMapBans.some(function(record){return String(record.regiao||'').toUpperCase()==='ALL';});
    compactMapBans.forEach(function(record){
      var actual=String(record.regiao||'ALL').toUpperCase();
      if(selectedRegion!=='ALL'&&actual!==selectedRegion)return;
      if(selectedRegion==='ALL'&&hasAllBanAggregate&&actual!=='ALL')return;
      if(options.from&&String(record.data_adicao||'')<String(options.from))return;
      if(options.to&&String(record.data_adicao||'')>String(options.to))return;
      if(options.mode&&modeKey(record.modo)!==modeKey(options.mode))return;
      if(options.map&&norm(record.mapa)!==norm(options.map))return;
      matcherinoTotalMatches+=Number(record.matches)||0;
      (record.brawlers||[]).forEach(function(item){
        var name=text(item.brawler);if(!name)return;
        var key=norm(name),entry=banStats[key]||(banStats[key]={brawler:name,bans:0,matches:new Set(),matcherinoMatches:0,matcherinoBans:0});
        entry.brawler=name;
        var bans=Number(item.bans)||0,matchCount=Number(item.ban_matches);
        if(!Number.isFinite(matchCount))matchCount=0;
        entry.bans+=bans;
        entry.matcherinoBans+=bans;
        entry.matcherinoMatches+=matchCount;
      });
    });
    var battlelogMatchCount=matches.length;
    var banMatchDenominator=battlelogMatchCount+matcherinoTotalMatches;
    var allKeys=Object.keys(stats),knownKeys=new Set(allKeys);
    Object.keys(banStats).forEach(function(key){if(!knownKeys.has(key)){knownKeys.add(key);allKeys.push(key);}});
    return allKeys.map(function(key){
      var ban=banStats[key]||{brawler:'',bans:0,matches:new Set(),matcherinoMatches:0,matcherinoBans:0};
      var item=stats[key]||{brawler:ban.brawler,picks:0,wins:0,matches:new Set()};
      var pickRate=pct(item.picks,totalPicks),winRate=pct(item.wins,item.picks);
      var banMatches=ban.matches.size+(ban.matcherinoMatches||0);
      return {
        brawler:item.brawler||ban.brawler,picks:item.picks,wins:item.wins,matches:item.matches.size,
        games:item.matches.size,sets:item.matches.size,pickRate:pickRate,winRate:winRate,
        bans:ban.bans,banMatches:banMatches,banGames:banMatches,
        banRate:pct(banMatches,banMatchDenominator),
        battlelogBans:ban.bans-(ban.matcherinoBans||0),matcherinoBans:ban.matcherinoBans||0,
        sampleSize:item.picks,metaScore:+(pickRate*winRate/24).toFixed(2)
      };
    }).sort(function(a,b){return b.metaScore-a.metaScore||b.picks-a.picks;});
  }
  function maps(options){
    var matches=buildMatches(buildSets(rows(options))),stats={};
    matches.forEach(function(match){
      match.maps.forEach(function(map){
        var key=modeKey(map.mode)+'||'+norm(map.map);
        var item=stats[key]||(stats[key]={
          mode:map.mode,map:map.map,matches:0,games:0,teams:{},brawlers:{},compositions:{},seenMatches:new Set()
        });
        if(!item.seenMatches.has(match.id)){item.seenMatches.add(match.id);item.matches++;}
        item.games+=map.games.size;
        map.teams.forEach(function(team){
          var won=match.winner===team.id;
          var teamStat=item.teams[team.id]||(item.teams[team.id]={id:team.id,name:team.name,matches:0,wins:0});
          teamStat.matches++;if(won)teamStat.wins++;
          var comp=Array.from(team.pickRows.values()).map(function(entry){return entry.name;}).sort(function(a,b){return norm(a).localeCompare(norm(b));});
          var compKey=team.id+'::'+comp.map(norm).join('|');
          var composition=item.compositions[compKey]||(item.compositions[compKey]={
            teamId:team.id,teamName:team.name,comp:comp,matches:0,wins:0
          });
          composition.matches++;if(won)composition.wins++;
          team.pickRows.forEach(function(entry,brawlerKey){
            var b=item.brawlers[brawlerKey]||(item.brawlers[brawlerKey]={brawler:entry.name,picks:0,matches:0,wins:0});
            b.picks++;b.matches++;if(won)b.wins++;
          });
        });
      });
    });
    return Object.keys(stats).map(function(key){
      var item=stats[key];
      var topBrawlers=Object.keys(item.brawlers).map(function(k){
        var b=item.brawlers[k];return {brawler:b.brawler,picks:b.picks,matches:b.matches,wins:b.wins,winRate:pct(b.wins,b.matches)};
      }).sort(function(a,b){return b.picks-a.picks||b.winRate-a.winRate;}).slice(0,10);
      var topCompositions=Object.keys(item.compositions).map(function(k){
        var comp=item.compositions[k];return {
          teamId:comp.teamId,teamName:comp.teamName,comp:comp.comp,
          matches:comp.matches,games:comp.matches,wins:comp.wins,
          losses:comp.matches-comp.wins,winRate:pct(comp.wins,comp.matches)
        };
      }).sort(function(a,b){return b.winRate-a.winRate||b.matches-a.matches;}).slice(0,10);
      var topTeams=Object.keys(item.teams).map(function(k){
        var team=item.teams[k];return {
          id:team.id,name:team.name,matches:team.matches,games:team.matches,
          wins:team.wins,losses:team.matches-team.wins,winRate:pct(team.wins,team.matches)
        };
      }).sort(function(a,b){return b.winRate-a.winRate||b.matches-a.matches;}).slice(0,10);
      return {
        mode:item.mode,map:item.map,matches:item.matches,games:item.games,sets:item.matches,
        teams:Object.keys(item.teams).length,topBrawlers:topBrawlers,
        topCompositions:topCompositions,topTeams:topTeams
      };
    }).sort(function(a,b){return b.matches-a.matches||b.games-a.games;});
  }
  function teams(options){
    var source=rows(options),cached=teamsCache.get(source);if(cached)return cached;
    var stats={};
    buildMatches(buildSets(source)).forEach(function(match){
      match.teams.forEach(function(team){
        if(!isTrackedTeam(team))return;
        var item=stats[team.id]||(stats[team.id]={id:team.id,name:team.name,matches:0,wins:0,players:new Set()});
        item.name=team.name||item.name;item.matches++;
        if(match.winner===team.id)item.wins++;
        team.players.forEach(function(tag){item.players.add(tag);});
      });
    });
    var result=Object.keys(stats).map(function(key){
      var item=stats[key];return {
        id:item.id,name:item.name,matches:item.matches,games:item.matches,sets:item.matches,
        wins:item.wins,losses:item.matches-item.wins,winRate:pct(item.wins,item.matches),players:item.players.size
      };
    }).sort(function(a,b){return b.matches-a.matches;});
    teamsCache.set(source,result);return result;
  }
  function playerRows(options){
    // Um recorte vazio também é resultado válido. Nunca substituir filtros de
    // data/região por um histórico completo, pois isso cria roster fora do período.
    return rows(options);
  }
  function registeredRosterMembership(source,selected){
    var index=Object.create(null),teamDefs=new Map(),mainTags=new Set();
    [w.CONFIGURACAO_MANUAL_TIMES,w.ROSTERS_AUTOMATICOS].forEach(function(root){
      if(!root||typeof root!=='object')return;
      Object.keys(root).forEach(function(regionKey){
        var tiers=root[regionKey]||{};
        Object.keys(tiers).forEach(function(tier){
          (Array.isArray(tiers[tier])?tiers[tier]:[]).forEach(function(team){
            var teamId=text(team&&team.id_time).toUpperCase();
            var players=Array.isArray(team&&team.jogadores)?team.jogadores:[];
            var principal=players[0]||null;
            var mainTag=text(principal&&(principal.tag||principal.player_tag||principal.id)).toUpperCase();
            if(!teamId||!mainTag)return;
            mainTags.add(mainTag);
            var teamRegion=text(team.regiao||regionKey).toUpperCase();
            if(selected!=='ALL'&&teamRegion!==selected)return;
            var key=teamRegion+'::'+teamId+'::'+mainTag;
            if(!teamDefs.has(key))teamDefs.set(key,{
              id:teamId,name:text(team.nome_time||team.nome||team.name)||teamId,
              region:teamRegion,mainTag:mainTag,partners:Object.create(null)
            });
          });
        });
      });
    });
    var defs=Array.from(teamDefs.values());
    buildSets(Array.isArray(source)?source:[]).forEach(function(set){
      defs.forEach(function(def){
        var own=set.teamA.id===def.id?set.teamA:(set.teamB.id===def.id?set.teamB:null);
        if(!own||own.players.indexOf(def.mainTag)<0)return;
        var seen=new Set();
        own.rows.forEach(function(row){
          var tag=text(row.player_tag||row.tag).toUpperCase();
          if(!tag||tag===def.mainTag||seen.has(tag)||mainTags.has(tag))return;
          seen.add(tag);
          var item=def.partners[tag]||(def.partners[tag]={tag:tag,name:text(row.player_name)||tag,games:0});
          item.games++;
          if(text(row.player_name))item.name=text(row.player_name);
        });
      });
    });
    var knownIds=new Set();
    defs.forEach(function(def){
      knownIds.add(def.id);
      function add(tag,entry){
        if(!tag)return;
        if(!index[tag])index[tag]=[];
        var old=index[tag].find(function(x){return x.id===entry.id&&x.region===entry.region;});
        if(!old)index[tag].push(entry);
      }
      add(def.mainTag,{id:def.id,name:def.name,region:def.region,role:'main'});
      Object.keys(def.partners).map(function(tag){return def.partners[tag];})
        .sort(function(a,b){return b.games-a.games||a.name.localeCompare(b.name);})
        .slice(0,2).forEach(function(player){
          add(player.tag,{id:def.id,name:def.name,region:def.region,role:'partner',games:player.games});
        });
    });
    index.__knownTeamIds=knownIds;
    return index;
  }
  function players(options){
    options=options||{};
    var source=playerRows(options),regionApi=w.BSC_REGION;
    var selected=String(options.region||(regionApi&&typeof regionApi.pageRegion==='function'?regionApi.pageRegion():region())||'ALL').toUpperCase();
    var cached=playersCache.get(source);if(cached&&Array.isArray(cached[selected]))return cached[selected];
    var stats={},rosterIndex=registeredRosterMembership(source,selected);
    buildMatches(buildSets(source)).forEach(function(match){
      match.teams.forEach(function(team){
        var byTag=Object.create(null);
        team.rows.forEach(function(row){
          if(selected!=='ALL'&&(!rowBelongsToRegion(row,selected)||(regionApi&&typeof regionApi.regionsForRow==='function'&&(regionApi.regionsForRow(row)||[]).indexOf(selected)<0)))return;
          var tag=text(row.player_tag||row.tag).toUpperCase();if(!tag)return;
          var entry=byTag[tag]||(byTag[tag]={name:text(row.player_name)||tag,picks:new Set(),rows:[]});
          var brawler=text(row.pick);if(brawler&&norm(brawler)!=='buzzlightyear')entry.picks.add(norm(brawler));
          entry.rows.push(row);
          if(text(row.player_name))entry.name=text(row.player_name);
        });
        Object.keys(byTag).forEach(function(tag){
          var player=byTag[tag],item=stats[tag]||(stats[tag]={
            tag:tag,name:player.name,picks:0,wins:0,matches:0,teams:Object.create(null)
          });
          item.matches++;
          item.picks+=player.picks.size;
          if(match.winner===team.id)item.wins++;
          if(player.name)item.name=player.name;
          var teamId=text(team.id).toUpperCase();
          if(teamId){
            var membership=item.teams[teamId]||(item.teams[teamId]={id:teamId,name:team.name||teamId,matches:0,last:0});
            membership.matches++;membership.last=Math.max(membership.last,Number(match.timestamp)||0);
            if(team.name)membership.name=team.name;
          }
        });
      });
    });
    var result=Object.keys(stats).map(function(key){
      var item=stats[key],registered=(rosterIndex[item.tag]||[]).filter(function(x){return selected==='ALL'||x.region===selected;});
      var chosen=null;
      if(registered.length){
        chosen=registered.slice().sort(function(a,b){
          var ga=item.teams[b.id]?item.teams[b.id].matches:0,gb=item.teams[a.id]?item.teams[a.id].matches:0;
          return ga-gb||a.name.localeCompare(b.name);
        })[0];
      }else{
        var observed=Object.keys(item.teams).map(function(id){return item.teams[id];}).sort(function(a,b){return b.matches-a.matches||b.last-a.last;});
        var belongsToTrackedTeam=observed.some(function(entry){return rosterIndex.__knownTeamIds&&rosterIndex.__knownTeamIds.has(entry.id);});
        chosen=belongsToTrackedTeam?{id:'',name:'???'}:(observed[0]||{id:'',name:''});
      }
      return {
        tag:item.tag,name:item.name,team:chosen.name||'',teamId:chosen.id||'',
        picks:item.picks,matches:item.matches,games:item.matches,sets:item.matches,
        wins:item.wins,losses:item.matches-item.wins,winRate:pct(item.wins,item.matches)
      };
    }).sort(function(a,b){return b.picks-a.picks||b.matches-a.matches;});
    var cacheByRegion=playersCache.get(source)||Object.create(null);
    cacheByRegion[selected]=result;playersCache.set(source,cacheByRegion);
    return result;
  }
  function counters(brawler,options){
    var target=text(brawler).toUpperCase(),matches=buildMatches(buildSets(rows(options))),stats={};
    if(!target)return [];
    matches.forEach(function(match){
      var teams=Array.from(match.teams.values());
      teams.forEach(function(own){
        if(!own.pickRows.has(norm(target))||teams.length!==2)return;
        var opp=teams.find(function(item){return item.id!==own.id;});if(!opp)return;
        opp.pickRows.forEach(function(entry,key){
          var item=stats[key]||(stats[key]={opponent:entry.name,matches:0,wins:0,losses:0,examples:[]});
          item.matches++;
          var won=match.winner===own.id;
          if(won)item.wins++;else item.losses++;
          if(item.examples.length<3)item.examples.push({
            id:match.id,map:match.map,mode:match.mode,date:match.date,
            result:won?'Win':'Loss',team:own.name,opponent:opp.name
          });
        });
      });
    });
    return Object.keys(stats).map(function(key){
      var item=stats[key];return {
        opponent:item.opponent,matches:item.matches,wins:item.wins,losses:item.losses,
        winRate:pct(item.wins,item.matches),examples:item.examples
      };
    }).sort(function(a,b){return b.matches-a.matches;});
  }
  function classCounters(className,options){
    var api=w.BSC_BRAWLER_CLASS,matches=buildMatches(buildSets(rows(options))),stats={};
    if(!api||typeof api.classOf!=='function')return [];
    var target=norm(className);
    function addClass(own,opp,match,won){
      var enemyClasses=unique(Array.from(opp.pickRows.values()).map(function(entry){return api.classOf(entry.name);}).filter(Boolean));
      enemyClasses.forEach(function(enemy){
        var key=norm(enemy),item=stats[key]||(stats[key]={className:enemy,matches:0,wins:0,losses:0,examples:[]});
        item.matches++;if(won)item.wins++;else item.losses++;
        if(item.examples.length<3)item.examples.push({id:match.id,map:match.map,mode:match.mode,result:won?'Win':'Loss',team:own.name,opponent:opp.name});
      });
    }
    matches.forEach(function(match){
      var teams=Array.from(match.teams.values());if(teams.length!==2)return;
      var a=teams[0],b=teams[1];
      var ca=unique(Array.from(a.pickRows.values()).map(function(entry){return norm(api.classOf(entry.name));}).filter(Boolean));
      var cb=unique(Array.from(b.pickRows.values()).map(function(entry){return norm(api.classOf(entry.name));}).filter(Boolean));
      if(ca.indexOf(target)>=0)addClass(a,b,match,match.winner===a.id);
      if(cb.indexOf(target)>=0)addClass(b,a,match,match.winner===b.id);
    });
    return Object.keys(stats).map(function(key){
      var item=stats[key];return {
        className:item.className,matches:item.matches,wins:item.wins,losses:item.losses,
        winRate:pct(item.wins,item.matches),examples:item.examples
      };
    }).sort(function(a,b){return b.matches-a.matches;});
  }
  function bans(options){
    var games=buildSets(rows(options)),matches=buildMatches(games),validIds=new Set(games.map(function(game){return String(game.id);}));
    var gameToMatch=new Map();
    matches.forEach(function(match){match.games.forEach(function(game){gameToMatch.set(String(game.id),match.id);});});
    var source=banRows(options).filter(function(row){return row.id_partida&&validIds.has(String(row.id_partida));}),stats={},seen=new Set();
    source.forEach(function(row){
      var name=text(row.brawler_banido);if(!name)return;
      var gameId=text(row.id_partida),matchId=gameToMatch.get(gameId)||('GAME::'+gameId);
      var key=norm(name),item=stats[key]||(stats[key]={brawler:name,bans:0,matches:new Set(),maps:{},modes:{}});
      var team=text(row.id_time||row.nome_time).toUpperCase(),action=matchId+'|'+team+'|'+key;
      if(seen.has(action))return;
      seen.add(action);item.bans++;item.matches.add(matchId);
      var map=text(row.mapa)||'Unknown',mode=text(row.modo)||'Unknown';
      item.maps[map]=(item.maps[map]||0)+1;item.modes[mode]=(item.modes[mode]||0)+1;
    });
    var total=matches.length;
    return Object.keys(stats).map(function(key){
      var item=stats[key];return {
        brawler:item.brawler,bans:item.bans,matches:item.matches.size,
        games:item.matches.size,sets:item.matches.size,banRate:pct(item.matches.size,total),
        maps:item.maps,modes:item.modes
      };
    }).sort(function(a,b){return b.bans-a.bans;});
  }
  function headToHead(teamA,teamB,options){
    var a=text(teamA),b=text(teamB),games=buildSets(rows(options)),matches=buildMatches(games).filter(function(match){
      var teams=Array.from(match.teams.keys());
      return teams.indexOf(a)>=0&&teams.indexOf(b)>=0;
    });
    var winsA=0,winsB=0;
    matches.forEach(function(match){if(match.winner===a)winsA++;else if(match.winner===b)winsB++;});
    return {
      teamA:a,teamB:b,matches:matches.length,games:matches.reduce(function(sum,item){return sum+item.gameCount;},0),
      sets:matches.reduce(function(sum,item){return sum+item.setCount;},0),
      winsA:winsA,winsB:winsB,winRateA:pct(winsA,matches.length),winRateB:pct(winsB,matches.length),
      history:matches.slice().sort(function(x,y){return y.timestamp-x.timestamp;})
    };
  }
  function battlelog(options){
    options=options||{};
    var limit=Math.max(1,Math.min(250,Number(options.limit)||50));
    return buildMatches(buildSets(rows(options))).sort(function(a,b){return b.timestamp-a.timestamp;}).slice(0,limit);
  }
  function snapshot(options){return {api:'BSCinfos Analytics API',version:VERSION,source:'BSCinfos local match history + ban records',region:region(),coverage:dataQuality(options),overview:overview(options),meta:meta(options),maps:maps(options),teams:teams(options),players:players(options),bans:bans(options)};}
  var api={
    version:VERSION,region:region,rows:rows,sets:function(options){return buildSets(rows(options));},
    getSetsAsync:function(options,onProgress){return buildSetsAsync(rows(options),onProgress);},
    getOverview:overview,getMeta:meta,getMaps:maps,getTeams:teams,getPlayers:players,getDataQuality:dataQuality,
    getCounters:counters,getClassCounters:classCounters,getBans:bans,getHeadToHead:headToHead,getBattlelog:battlelog,getPickOrderAnalysis:pickOrderAnalysis,
    getBrawlerAnalysis:brawlerAnalysis,getMatcherinoBans:matcherinoBans,getMatcherinoBrawlerLoadouts:matcherinoLoadouts,getMatcherinoBrawlerMatchupBuilds:matcherinoBrawlerMatchupBuilds,
    getMatcherinoTeamBans:matcherinoTeamBans,getMatcherinoMapBrawlerStats:matcherinoMapBrawlerStats,getPlayerProfile:playerProfile,getHeadToHeadAnalysis:headToHeadAnalysis,getPlayerHeadToHeadAnalysis:playerHeadToHeadAnalysis,getEntityOverview:entityOverview,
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
