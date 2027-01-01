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
    var source=rows(options),sets=buildSets(source),teams=new Set(),players=new Set(),maps=new Set(),modes={};
    sets.forEach(function(s){
      if(isTrackedTeam(s.teamA))teams.add(s.teamA.id);
      if(isTrackedTeam(s.teamB))teams.add(s.teamB.id);
      s.rows.forEach(function(r){if(r.player_tag)players.add(text(r.player_tag).toUpperCase());});
      if(s.map&&s.map!=='Unknown')maps.add(s.map);
      modes[s.mode]=(modes[s.mode]||0)+1;
    });
    return {region:String(options&&options.region||region()).toUpperCase(),games:sets.length,sets:sets.length,matches:sets.length,teams:teams.size,players:players.size,maps:maps.size,modes:modes,rows:source.length,updatedAt:new Date().toISOString()};
  }
  function meta(options){
    options=options||{};
    var sets=buildSets(rows(options)),stats={},totalPicks=0,banStats={},gameToSeries=new Map();
    (Array.isArray(w.BSC_META_MD3_ROUNDS)?w.BSC_META_MD3_ROUNDS:[]).forEach(function(round,roundIndex){
      var roundSets=Array.isArray(round.sets)?round.sets:[];
      if(!roundSets.length)return;
      var seriesId='battlelog-md3|'+roundSets.map(function(set){return String(set.id||'');}).join('|')+
        '|'+String(round.tAId||'')+'|'+String(round.tBId||'')+'|'+roundIndex;
      roundSets.forEach(function(set){if(set&&set.id)gameToSeries.set(String(set.id),seriesId);});
    });
    sets.forEach(function(set){[set.teamA,set.teamB].forEach(function(team){team.rows.forEach(function(row){
      var name=text(row.pick);if(!name||norm(name)==='buzzlightyear')return;totalPicks++;
      var key=norm(name),o=stats[key]||(stats[key]={brawler:name,picks:0,wins:0,games:new Set()});
      o.picks++;if(n(row.win)===1)o.wins++;o.games.add(set.id);
    });});});
    var validIds=new Set(sets.map(function(set){return String(set.id);}));
    var seenBattlelogBanActions=new Set();
    banRows(options).forEach(function(row){
      var name=text(row.brawler_banido),gameId=text(row.id_partida);
      if(!name||!gameId||!validIds.has(gameId))return;
      var key=norm(name),o=banStats[key]||(banStats[key]={brawler:name,bans:0,games:new Set(),matcherinoGames:0,matcherinoBans:0});
      var teamKey=text(row.id_time||row.nome_time).toUpperCase();
      var actionKey=gameId+'|'+teamKey+'|'+key;
      if(!seenBattlelogBanActions.has(actionKey)){seenBattlelogBanActions.add(actionKey);o.bans++;}
      o.brawler=name;o.games.add(gameToSeries.get(gameId)||gameId);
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
      matcherinoTotalMatches+=Number(record.matches)||Math.ceil((Number(record.games)||0)/3);
      (record.brawlers||[]).forEach(function(item){
        var name=text(item.brawler);if(!name)return;
        var key=norm(name),o=banStats[key]||(banStats[key]={brawler:name,bans:0,games:new Set(),matcherinoGames:0,matcherinoBans:0});
        o.brawler=name;
        var bans=Number(item.bans)||0,games=Number(item.ban_matches);
        if(!Number.isFinite(games))games=Math.ceil((Number(item.ban_games)||0)/3);
        o.bans+=bans;o.matcherinoBans+=bans;o.matcherinoGames+=games;
      });
    });
    var battlelogSeriesCount=new Set(sets.map(function(set){return gameToSeries.get(String(set.id))||String(set.id);})).size;
    var banGameDenominator=battlelogSeriesCount+matcherinoTotalMatches;
    var allKeys=Object.keys(stats),knownKeys=new Set(allKeys);
    Object.keys(banStats).forEach(function(key){if(!knownKeys.has(key)){knownKeys.add(key);allKeys.push(key);}});
    return allKeys.map(function(key){
      var ban=banStats[key]||{brawler:'',bans:0,games:new Set(),matcherinoGames:0,matcherinoBans:0};
      var o=stats[key]||{brawler:ban.brawler,picks:0,wins:0,games:new Set()};
      var pickRate=pct(o.picks,totalPicks),winRate=pct(o.wins,o.picks),banGames=ban.games.size+(ban.matcherinoGames||0),banRate=pct(banGames,banGameDenominator);
      return {brawler:o.brawler,picks:o.picks,wins:o.wins,games:o.games.size,sets:o.games.size,pickRate:pickRate,winRate:winRate,
        bans:ban.bans,banGames:banGames,banRate:banRate,battlelogBans:ban.bans-(ban.matcherinoBans||0),
        matcherinoBans:ban.matcherinoBans||0,sampleSize:o.picks,metaScore:+(pickRate*winRate/24).toFixed(2)};
    }).sort(function(a,b){return b.metaScore-a.metaScore||b.picks-a.picks;});
  }
  function maps(options){
    var sets=buildSets(rows(options)),stats={};
    sets.forEach(function(set){var key=norm(set.mode)+'||'+norm(set.map),o=stats[key]||(stats[key]={mode:set.mode,map:set.map,games:0,teams:{},brawlers:{},compositions:{}});o.games++;
      [set.teamA,set.teamB].forEach(function(team){var won=set.winner===team.id,t=o.teams[team.id]||(o.teams[team.id]={id:team.id,name:team.name,games:0,wins:0});t.games++;if(won)t.wins++;
        var comp=team.picks.slice().sort(function(a,b){return norm(a).localeCompare(norm(b));}),compKey=team.id+'::'+comp.map(norm).join('|');
        var c=o.compositions[compKey]||(o.compositions[compKey]={teamId:team.id,teamName:team.name,comp:comp,games:0,wins:0});c.games++;if(won)c.wins++;
        team.rows.forEach(function(row){var name=text(row.pick);if(!name||norm(name)==='buzzlightyear')return;var b=o.brawlers[norm(name)]||(o.brawlers[norm(name)]={brawler:name,picks:0,wins:0});b.picks++;if(won)b.wins++;});
      });
    });
    return Object.keys(stats).map(function(key){var o=stats[key];
      var topBrawlers=Object.keys(o.brawlers).map(function(k){var b=o.brawlers[k];return {brawler:b.brawler,picks:b.picks,wins:b.wins,winRate:pct(b.wins,b.picks)};}).sort(function(a,b){return b.picks-a.picks||b.winRate-a.winRate;}).slice(0,10);
      var topCompositions=Object.keys(o.compositions).map(function(k){var c=o.compositions[k];return {teamId:c.teamId,teamName:c.teamName,comp:c.comp,games:c.games,wins:c.wins,losses:c.games-c.wins,winRate:pct(c.wins,c.games)};}).sort(function(a,b){return b.winRate-a.winRate||b.games-a.games;}).slice(0,10);
      var topTeams=Object.keys(o.teams).map(function(k){var t=o.teams[k];return {id:t.id,name:t.name,games:t.games,wins:t.wins,losses:t.games-t.wins,winRate:pct(t.wins,t.games)};}).sort(function(a,b){return b.winRate-a.winRate||b.games-a.games;}).slice(0,10);
      return {mode:o.mode,map:o.map,games:o.games,sets:o.games,teams:Object.keys(o.teams).length,topBrawlers:topBrawlers,topCompositions:topCompositions,topTeams:topTeams};
    }).sort(function(a,b){return b.games-a.games;});
  }
  function teams(options){
    var source=rows(options),cached=teamsCache.get(source);if(cached)return cached;var stats={};
    buildSets(source).forEach(function(set){[set.teamA,set.teamB].forEach(function(team){if(!isTrackedTeam(team))return;
      var o=stats[team.id]||(stats[team.id]={id:team.id,name:team.name,games:0,wins:0,players:new Set()});o.name=team.name||o.name;o.games++;if(set.winner===team.id)o.wins++;team.players.forEach(function(tag){o.players.add(tag);});
    });});
    var result=Object.keys(stats).map(function(k){var o=stats[k];return {id:o.id,name:o.name,games:o.games,sets:o.games,wins:o.wins,losses:o.games-o.wins,winRate:pct(o.wins,o.games),players:o.players.size};}).sort(function(a,b){return b.games-a.games;});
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
    options=options||{};var source=playerRows(options),regionApi=w.BSC_REGION;
    var selected=String(options.region||(regionApi&&typeof regionApi.pageRegion==='function'?regionApi.pageRegion():region())||'ALL').toUpperCase();
    var cached=playersCache.get(source);if(cached&&Array.isArray(cached[selected]))return cached[selected];
    var stats={},rosterIndex=registeredRosterMembership(source,selected);
    buildSets(source).forEach(function(set){[set.teamA,set.teamB].forEach(function(team){team.rows.forEach(function(row){
      if(selected!=='ALL'&&(!rowBelongsToRegion(row,selected)||(regionApi&&typeof regionApi.regionsForRow==='function'&&(regionApi.regionsForRow(row)||[]).indexOf(selected)<0)))return;
      var id=text(row.player_tag).toUpperCase();if(!id)return;
      var o=stats[id]||(stats[id]={tag:id,name:text(row.player_name)||id,picks:0,wins:0,games:0,teams:Object.create(null)});
      o.games++;if(set.winner===team.id)o.wins++;if(text(row.pick)&&norm(row.pick)!=='buzzlightyear')o.picks++;
      if(text(row.player_name))o.name=text(row.player_name);
      var teamId=text(row.id_time).toUpperCase();
      if(teamId){
        var membership=o.teams[teamId]||(o.teams[teamId]={id:teamId,name:text(row.nome_time)||teamId,games:0,last:0});
        membership.games++;membership.last=Math.max(membership.last,Number(set.timestamp)||0);
        if(text(row.nome_time))membership.name=text(row.nome_time);
      }
    });});});
    var result=Object.keys(stats).map(function(k){
      var o=stats[k],registered=(rosterIndex[o.tag]||[]).filter(function(x){return selected==='ALL'||x.region===selected;});
      var chosen=null;
      if(registered.length){
        chosen=registered.slice().sort(function(a,b){
          var ga=o.teams[b.id]?o.teams[b.id].games:0,gb=o.teams[a.id]?o.teams[a.id].games:0;
          return ga-gb||a.name.localeCompare(b.name);
        })[0];
      }else{
        var observed=Object.keys(o.teams).map(function(id){return o.teams[id];}).sort(function(a,b){return b.games-a.games||b.last-a.last;});
        var belongsToTrackedTeam=observed.some(function(item){return rosterIndex.__knownTeamIds&&rosterIndex.__knownTeamIds.has(item.id);});
        chosen=belongsToTrackedTeam?{id:'',name:'???'}:(observed[0]||{id:'',name:''});
      }
      return {tag:o.tag,name:o.name,team:chosen.name||'',teamId:chosen.id||'',picks:o.picks,games:o.games,sets:o.games,wins:o.wins,losses:o.games-o.wins,winRate:pct(o.wins,o.games)};
    }).sort(function(a,b){return b.picks-a.picks||b.games-a.games;});
    var cacheByRegion=playersCache.get(source)||Object.create(null);
    cacheByRegion[selected]=result;
    playersCache.set(source,cacheByRegion);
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
    var target=norm(className);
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
      var ca=unique(s.teamA.picks.map(function(p){return api.classOf(p);}).filter(Boolean).map(norm));
      var cb=unique(s.teamB.picks.map(function(p){return api.classOf(p);}).filter(Boolean).map(norm));
      if(ca.indexOf(target)>=0)addClass(s.teamA,s.teamB,s.winner===s.teamA.id,s);
      if(cb.indexOf(target)>=0)addClass(s.teamB,s.teamA,s.winner===s.teamB.id,s);
    });
    return Object.keys(stats).map(function(k){var o=stats[k];return {className:o.className,matches:o.matches,wins:o.wins,losses:o.losses,winRate:pct(o.wins,o.matches),examples:o.examples};}).sort(function(a,b){return b.matches-a.matches;});
  }
  function bans(options){
    var validIds=new Set(buildSets(rows(options)).map(function(set){return String(set.id);})),source=banRows(options).filter(function(row){return row.id_partida&&validIds.has(String(row.id_partida));}),stats={};
    source.forEach(function(r){var name=text(r.brawler_banido);if(!name)return;var k=norm(name),o=stats[k]||(stats[k]={brawler:name,bans:0,maps:{},modes:{},games:new Set()});o.bans++;o.games.add(text(r.id_partida));var map=text(r.mapa)||'Unknown',mode=text(r.modo)||'Unknown';o.maps[map]=(o.maps[map]||0)+1;o.modes[mode]=(o.modes[mode]||0)+1;});
    var total=validIds.size;return Object.keys(stats).map(function(k){var o=stats[k];return {brawler:o.brawler,bans:o.bans,games:o.games.size,sets:o.games.size,banRate:pct(o.games.size,total),maps:o.maps,modes:o.modes};}).sort(function(a,b){return b.bans-a.bans;});
  }
  function headToHead(teamA,teamB,options){
    var a=text(teamA),b=text(teamB),sets=buildSets(rows(options)).filter(function(s){
      return (s.teamA.id===a&&s.teamB.id===b)||(s.teamA.id===b&&s.teamB.id===a);
    });
    var winsA=0,winsB=0;
    sets.forEach(function(s){if(s.winner===a)winsA++;else if(s.winner===b)winsB++;});
    return {teamA:a,teamB:b,games:sets.length,sets:sets.length,winsA:winsA,winsB:winsB,winRateA:pct(winsA,sets.length),winRateB:pct(winsB,sets.length),history:sets.slice().sort(function(x,y){return y.timestamp-x.timestamp;})};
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
      var totalPicks=0,wins=0,pickedGames=new Set(),mapStats=Object.create(null),modeStats=Object.create(null),modePerformanceStats=Object.create(null),typeStats=Object.create(null),
        compositionStats=Object.create(null),against=Object.create(null),synergies=Object.create(null),playerStats=Object.create(null),
        regionUsageStats=Object.create(null),teamUsageStats=Object.create(null),seriesBySetId=new Map();
      var performance={
        killsTotal:0,killsSamples:0,deathsTotal:0,deathsSamples:0,
        kdKillsTotal:0,kdDeathsTotal:0,kdSamples:0,
        damageTotal:0,damageSamples:0,healingTotal:0,healingSamples:0,
        damageReceivedTotal:0,damageReceivedSamples:0,
        dpsTotal:0,dpsSamples:0,derivedDpsTotal:0,derivedDpsSamples:0
      };
      var gadgetStats=Object.create(null),starPowerStats=Object.create(null),hyperchargeStats=Object.create(null),loadoutStats=Object.create(null);
      function numericMetric(object,keys){
        for(var ki=0;ki<keys.length;ki++){
          var value=object&&object[keys[ki]];
          if(value===null||value===undefined||value==='')continue;
          var parsed=Number(value);
          if(Number.isFinite(parsed))return parsed;
        }
        return null;
      }
      function accumulatePerformance(row){
        var stats=row&&(row.statistics||row.stats||row.playerStats)||row||{};
        var kills=numericMetric(stats,['kills','killCount']);
        var deaths=numericMetric(stats,['deaths','deathCount']);
        var directDps=numericMetric(stats,['dps','damagePerSecond']);
        var damage=numericMetric(stats,['damageDealt','damage','totalDamage','totalDamageDealt']);
        var healing=numericMetric(stats,['healingDone','healing','heals','healingDoneToTeamMates']);
        var damageReceived=numericMetric(stats,['damageReceived','damageTaken','totalDamageReceived','totalDamageTaken','tanked']);
        var duration=numericMetric(stats,['duration','durationSeconds','duration_seconds','durationMs','duration_ms','gameDuration']);
        if(duration===null)duration=numericMetric(row,['duration','durationSeconds','duration_seconds','durationMs','duration_ms','gameDuration']);
        if(duration!==null&&duration>1000)duration=duration/1000;
        if(kills!==null){performance.killsTotal+=kills;performance.killsSamples++;}
        if(deaths!==null){performance.deathsTotal+=deaths;performance.deathsSamples++;}
        if(kills!==null&&deaths!==null){performance.kdKillsTotal+=kills;performance.kdDeathsTotal+=deaths;performance.kdSamples++;}
        if(damage!==null){performance.damageTotal+=damage;performance.damageSamples++;}
        if(healing!==null){performance.healingTotal+=healing;performance.healingSamples++;}
        if(damageReceived!==null){performance.damageReceivedTotal+=damageReceived;performance.damageReceivedSamples++;}
        if(directDps!==null){performance.dpsTotal+=directDps;performance.dpsSamples++;}
        else if(damage!==null&&duration!==null&&duration>0){
          performance.derivedDpsTotal+=damage/duration;
          performance.derivedDpsSamples++;
        }
      }
      // Map evita colisões com IDs de times e partidas vindos do histórico.
      var seriesByPair=new Map();
      sets.forEach(function(set){
        if(!set||!set.teamA||!set.teamB)return;
        var ids=[String(set.teamA.id),String(set.teamB.id)].sort();
        var key=ids.join('||');
        if(!seriesByPair.has(key))seriesByPair.set(key,[]);
        seriesByPair.get(key).push(set);
      });
      seriesByPair.forEach(function(pairGames,pairKey){
        var games=pairGames.slice().sort(function(a,b){return (a.timestamp||0)-(b.timestamp||0);}),cluster=[];
        function finishSeries(){
          if(!cluster.length)return;
          var winsByTeam=new Map();
          cluster.forEach(function(game){
            if(game.winner)winsByTeam.set(game.winner,(winsByTeam.get(game.winner)||0)+1);
          });
          var scoreValues=Array.from(winsByTeam.values());
          var highestScore=scoreValues.length?Math.max.apply(null,scoreValues):0;

          // Os exemplos representam séries MD3 concluídas: encerra quando
          // uma das equipes alcança duas vitórias. Sets soltos/incompletos
          // não são apresentados como se fossem uma partida encerrada.
          if(highestScore>=2){
            var seriesId=pairKey+'::'+String(cluster[0].id);
            cluster.forEach(function(game){
              seriesBySetId.set(String(game.id),{
                id:seriesId,
                played:cluster.length,
                scoreA:winsByTeam.get(game.teamA.id)||0,
                scoreB:winsByTeam.get(game.teamB.id)||0,
                completed:true
              });
            });
          }
          cluster=[];
        }
        games.forEach(function(game){
          var previous=cluster.length?cluster[cluster.length-1]:null;
          if(previous&&(game.timestamp||0)-(previous.timestamp||0)>2*60*60*1000)finishSeries();
          cluster.push(game);
          if(game.winner){
            var winsSoFar=0;
            cluster.forEach(function(entry){if(entry.winner===game.winner)winsSoFar++;});
            if(winsSoFar>=2)finishSeries();
          }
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
        var series=seriesBySetId.get(String(set.id))||{played:1,scoreA:set.winner===set.teamA.id?1:0,scoreB:set.winner===set.teamB.id?1:0};
        var scoreOwn=own.id===set.teamA.id?series.scoreA:series.scoreB;
        var scoreOpp=opp.id===set.teamA.id?series.scoreA:series.scoreB;
        var targetRow=(own.rows||[]).find(function(row){return norm(row.pick)===norm(name);})||{};
        var choice=function(keys){for(var ci=0;ci<keys.length;ci++){var value=text(targetRow[keys[ci]]);if(value&&value!=='0')return value;}return '';};
        return {
          id:set.id,date:set.date,mode:set.mode,map:set.map,
          result:won?'Vitória':'Derrota',team:own.name,opponent:opp.name,
          teamId:own.id,opponentId:opp.id,
          teamPlayers:rosterPlayers(own),opponentPlayers:rosterPlayers(opp),
          // Lista explícita dos três picks, reconstruída das linhas da partida.
          // Evita perder os ícones aliados quando o resumo do time vier incompleto.
          ownPicks:unique((own.rows||[]).map(function(row){return text(row.pick);} ).filter(Boolean)).slice(0,3),
          enemyPicks:unique((opp.rows||[]).map(function(row){return text(row.pick);} ).filter(Boolean)).slice(0,3),
          teamPicks:unique((own.rows||[]).map(function(row){return text(row.pick);} ).filter(Boolean)).slice(0,3),
          opponentPicks:unique((opp.rows||[]).map(function(row){return text(row.pick);} ).filter(Boolean)).slice(0,3),
          gadget:choice(['gadget','gadget_name','gadgetName','gadget_used','gadgetUsed']),
          starPower:choice(['star_power','starPower','star_power_name','starPowerName','star_power_used','starPowerUsed']),
          timestamp:set.timestamp,seriesGames:series.played,seriesSets:series.played,seriesScore:scoreOwn+'–'+scoreOpp
        };
      }
      for(var si=0;si<sets.length;si++){
        var set=sets[si],sides=[set.teamA,set.teamB];
        for(var sideIndex=0;sideIndex<2;sideIndex++){
          var own=sides[sideIndex],opp=sides[1-sideIndex];
          if(own.picks.map(function(x){return x.toUpperCase();}).indexOf(target)<0)continue;
          var pickedRows=own.rows.filter(function(r){return text(r.pick).toUpperCase()===target;});
          pickedRows.forEach(function(r){
            var rowWon=n(r.win)===1;
            totalPicks++;if(rowWon)wins++;
            if(set.id!==undefined&&set.id!==null)pickedGames.add(String(set.id));
            // Distribuição geográfica do uso do Brawler.
            var regionValue=text(r.regiao||set.region||'ALL').toUpperCase().replace(/[^A-Z]/g,'');
            var regionEntry=regionUsageStats[regionValue]||(regionUsageStats[regionValue]={region:regionValue,picks:0,games:new Set()});
            regionEntry.picks++;
            if(set.id!==undefined&&set.id!==null)regionEntry.games.add(String(set.id));
            // Times são ranqueados pelo número de picks do Brawler no histórico.
            var teamName=text(own.name)||text(own.id)||'Unknown';
            if(norm(teamName).indexOf('unknown')!==0&&norm(teamName)!=='unknow'){
              var teamKey=text(own.id)||norm(teamName)||'unknown';
              var teamEntry=teamUsageStats[teamKey]||(teamUsageStats[teamKey]={id:text(own.id),name:teamName,picks:0,wins:0,games:new Set()});
              teamEntry.picks++;if(rowWon)teamEntry.wins++;
              if(set.id!==undefined&&set.id!==null)teamEntry.games.add(String(set.id));
            }
            accumulatePerformance(r);
            var map=text(r.mapa)||set.map||'Unknown',mode=text(r.modo)||set.mode||'Unknown',mapKey=modeKey(mode)+'||'+norm(map);
            var m=mapStats[mapKey]||(mapStats[mapKey]={map:map,mode:mode,picks:0,wins:0,games:new Set()});
            m.picks++;if(rowWon)m.wins++;if(set.id!==undefined&&set.id!==null)m.games.add(String(set.id));
            var modeKeyValue=norm(mode),modeItem=modeStats[modeKeyValue]||(modeStats[modeKeyValue]={mode:mode,picks:0,wins:0,games:new Set()});
            modeItem.picks++;if(rowWon)modeItem.wins++;if(set.id!==undefined&&set.id!==null)modeItem.games.add(String(set.id));
            var typeValue=text(r.tipo||set.type||'unknown'),typeKey=norm(typeValue)||'unknown';
            var typeItem=typeStats[typeKey]||(typeStats[typeKey]={type:typeValue,picks:0,wins:0,games:new Set()});
            typeItem.picks++;if(rowWon)typeItem.wins++;if(set.id!==undefined&&set.id!==null)typeItem.games.add(String(set.id));
            var tag=text(r.player_tag||r.tag).toUpperCase();
            if(tag){
              var player=playerStats[tag]||(playerStats[tag]={tag:tag,name:text(r.player_name||r.nome_jogador)||tag,picks:0,wins:0});
              player.picks++;if(n(r.win)===1)player.wins++;
              if(text(r.player_name||r.nome_jogador))player.name=text(r.player_name||r.nome_jogador);
            }
          });
          if(!set.winner)continue;
          var won=set.winner===own.id;
          var composition=unique((own.picks||[]).map(function(value){return text(value);}).filter(Boolean)).slice(0,3);
          if(composition.length===3&&composition.some(function(value){return norm(value)===norm(name);})){
            var compositionKey=composition.map(norm).sort().join('|');
            var compositionItem=compositionStats[compositionKey]||(compositionStats[compositionKey]={brawlers:composition.slice(),games:0,wins:0,modes:Object.create(null),maps:Object.create(null)});
            compositionItem.games++;if(won)compositionItem.wins++;
            var compositionMode=text(set.mode)||'Unknown',compositionModeKey=norm(compositionMode);
            var compositionModeItem=compositionItem.modes[compositionModeKey]||(compositionItem.modes[compositionModeKey]={mode:compositionMode,games:0,wins:0});
            compositionModeItem.games++;if(won)compositionModeItem.wins++;
            var compositionMap=text(set.map)||'Unknown',compositionMapKey=compositionModeKey+'||'+norm(compositionMap);
            var compositionMapItem=compositionItem.maps[compositionMapKey]||(compositionItem.maps[compositionMapKey]={map:compositionMap,mode:compositionMode,games:0,wins:0});
            compositionMapItem.games++;if(won)compositionMapItem.wins++;
          }
          opp.picks.forEach(function(enemy){
            var key=enemy.toUpperCase(),st=against[key]||(against[key]={
              name:enemy,matches:0,picks:0,wins:0,losses:0,winExamples:[],lossExamples:[],
              builds:Object.create(null),teams:Object.create(null),players:Object.create(null),
              regions:Object.create(null),performance:{kdKills:0,kdDeaths:0,kdSamples:0,kills:0,killsSamples:0,deaths:0,deathsSamples:0,dps:0,dpsSamples:0},
              seenMatches:{},seenBuilds:{},seenExampleSeries:{}
            });
            var matchKey=String(set.id||si);
            // Um set só conta uma vez para cada confronto de brawlers, mesmo
            // quando o mesmo brawler aparece dos dois lados da partida.
            if(st.seenMatches[matchKey])return;
            st.seenMatches[matchKey]=true;
            st.matches++;if(won)st.wins++;else st.losses++;
            var teamKey=String(own.id||own.name||'');
            var teamItem=st.teams[teamKey]||(st.teams[teamKey]={id:String(own.id||''),name:text(own.name)||text(own.id)||'Unknown',picks:0,wins:0,games:Object.create(null)});
            teamItem.picks++;if(won)teamItem.wins++;teamItem.games[matchKey]=true;
            pickedRows.forEach(function(pickedRow){
              st.picks++;
              var playerTag=text(pickedRow.player_tag||pickedRow.tag).toUpperCase();
              if(playerTag){
                var playerItem=st.players[playerTag]||(st.players[playerTag]={tag:playerTag,name:text(pickedRow.player_name||pickedRow.nome_jogador)||playerTag,picks:0,wins:0,games:Object.create(null)});
                playerItem.picks++;if(won)playerItem.wins++;playerItem.games[matchKey]=true;
                if(text(pickedRow.player_name||pickedRow.nome_jogador))playerItem.name=text(pickedRow.player_name||pickedRow.nome_jogador);
              }
              var rawRegion=text(pickedRow.regiao||set.region||'ALL').toUpperCase();
              var regionParts=rawRegion.split(/[\\/|,;\\s]+/).filter(Boolean);
              if(!regionParts.length)regionParts=['ALL'];
              regionParts.forEach(function(regionPart){
                var regionItem=st.regions[regionPart]||(st.regions[regionPart]={region:regionPart,picks:0,games:Object.create(null)});
                regionItem.picks++;regionItem.games[matchKey]=true;
              });
              var pstats=pickedRow&&(pickedRow.statistics||pickedRow.stats||pickedRow.playerStats)||pickedRow;
              var kills=numericMetric(pstats,['kills','killCount']),deaths=numericMetric(pstats,['deaths','deathCount']);
              var directDps=numericMetric(pstats,['dps','damagePerSecond']),damage=numericMetric(pstats,['damageDealt','damage','totalDamage','totalDamageDealt']);
              var duration=numericMetric(pstats,['duration','durationSeconds','duration_seconds','durationMs','duration_ms','gameDuration']);
              if(duration===null)duration=numericMetric(pickedRow,['duration','durationSeconds','duration_seconds','durationMs','duration_ms','gameDuration']);
              if(duration!==null&&duration>1000)duration=duration/1000;
              if(kills!==null){st.performance.kills+=kills;st.performance.killsSamples++;}
              if(deaths!==null){st.performance.deaths+=deaths;st.performance.deathsSamples++;}
              if(kills!==null&&deaths!==null){st.performance.kdKills+=kills;st.performance.kdDeaths+=deaths;st.performance.kdSamples++;}
              if(directDps!==null){st.performance.dps+=directDps;st.performance.dpsSamples++;}
              else if(damage!==null&&duration!==null&&duration>0){st.performance.dps+=damage/duration;st.performance.dpsSamples++;}
            });
            // Registra a eficácia do par Gadget + Star Power contra cada Brawler.
            // A contagem é por série/set, não por linha repetida do histórico.
            var buildChoice=function(row,keys){
              for(var bi=0;bi<keys.length;bi++){var value=text(row&&row[keys[bi]]);if(value&&value!=='0')return value;}
              return '';
            };
            pickedRows.forEach(function(pickedRow){
              var gadget=buildChoice(pickedRow,['gadget','gadget_name','gadgetName','gadget_used','gadgetUsed']);
              var starPower=buildChoice(pickedRow,['star_power','starPower','star_power_name','starPowerName','star_power_used','starPowerUsed']);
              if(!gadget||!starPower)return;
              var signature=norm(gadget)+'||'+norm(starPower),seenKey=matchKey+'|'+signature;
              if(st.seenBuilds[seenKey])return;
              st.seenBuilds[seenKey]=true;
              var build=st.builds[signature]||(st.builds[signature]={gadget:gadget,starPower:starPower,matches:0,wins:0,losses:0});
              build.matches++;if(won)build.wins++;else build.losses++;
            });
            var list=won?st.winExamples:st.lossExamples;
            var seriesInfo=seriesBySetId.get(String(set.id));
            var seriesExampleId=seriesInfo&&seriesInfo.completed?String(seriesInfo.id):'';
            // Um exemplo por série, não um exemplo para cada mapa/set da mesma série.
            // Mantém várias séries disponíveis para poder priorizar placares 2-0.
            if(seriesExampleId&&!st.seenExampleSeries[seriesExampleId]&&list.length<30){
              st.seenExampleSeries[seriesExampleId]=true;
              var example=matchupExample(own,opp,won,set);
              example.targetBrawler=name;
              example.counterBrawler=enemy;
              example.ownPicks=own.picks.slice(0,3);
              example.enemyPicks=opp.picks.slice(0,3);
              example.ownTeammatePicks=own.picks.filter(function(pick){return String(pick).toUpperCase()!==String(name).toUpperCase();}).slice(0,2);
              example.enemyTeammatePicks=opp.picks.filter(function(pick){return String(pick).toUpperCase()!==String(enemy).toUpperCase();}).slice(0,2);
              example.seriesId=seriesExampleId;
              example.seriesCompleted=true;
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
      // Os relatórios públicos Matcherino publicam K/D, dano e cura por jogador.
      // O DPS é derivado como dano/duração quando a fonte não envia um campo direto.
      var currentRegion=String(options&&options.region||region()).toUpperCase();
      var summaryRecords=[];
      try{summaryRecords=await loadMatcherinoBrawlerSummary();}catch(summaryError){
        console.warn('[BRAWLERS] Índice compacto Matcherino indisponível; tentando o histórico individual:',summaryError);
      }
      var useCompactSummary=Array.isArray(summaryRecords)&&summaryRecords.length>0&&
        matcherinoTypeAllowed(options)&&!(options&&(options.team||options.player||options.game));
      function addSummaryLoadout(store,choice,record){
        var value=text(choice&&choice.name);if(!value)return;
        var key=norm(value),item=store[key]||(store[key]={name:value,uses:0,wins:0,resultSamples:0,maps:Object.create(null),modes:Object.create(null)});
        var uses=Number(choice.uses)||0;
        item.uses+=uses;item.wins+=Number(choice.wins)||0;item.resultSamples+=Number(choice.result_samples)||0;
        var map=text(record.mapa)||'Unknown',mode=text(record.modo)||'Unknown';
        item.maps[map]=(item.maps[map]||0)+uses;item.modes[mode]=(item.modes[mode]||0)+uses;
      }
      if(useCompactSummary){
        summaryRecords.forEach(function(record){
          if(!record||norm(record.brawler)!==norm(name))return;
          var actualRegion=String(record.regiao||'ALL').toUpperCase();
          if(currentRegion==='ALL'?actualRegion!=='ALL':actualRegion!==currentRegion)return;
          if(options&&options.from&&dateValue(record.data_adicao)<dateValue(options.from))return;
          if(options&&options.to&&dateValue(record.data_adicao)>dateValue(options.to))return;
          if(options&&options.map&&norm(record.mapa)!==norm(options.map))return;
          if(options&&options.mode&&modeKey(record.modo)!==modeKey(options.mode))return;
          var mKey=norm(record.modo),modeItem=modePerformanceStats[mKey]||(modePerformanceStats[mKey]={
            mode:text(record.modo)||'Unknown',games:0,picks:0,wins:0,resultSamples:0,
            killsTotal:0,killsSamples:0,deathsTotal:0,deathsSamples:0,
            kdKillsTotal:0,kdDeathsTotal:0,kdSamples:0,
            damageTotal:0,damageSamples:0,healingTotal:0,healingSamples:0,
            dpsTotal:0,dpsSamples:0,maps:Object.create(null)
          });
          modeItem.games+=Number(record.games)||0;
          modeItem.picks+=Number(record.picks)||0;
          modeItem.wins+=Number(record.wins)||0;
          modeItem.resultSamples+=Number(record.result_samples)||0;
          modeItem.maps[record.mapa]=(modeItem.maps[record.mapa]||0)+(Number(record.games)||0);
          [['kills_total','kills_samples','killsTotal','killsSamples'],
           ['deaths_total','deaths_samples','deathsTotal','deathsSamples'],
           ['damage_total','damage_samples','damageTotal','damageSamples'],
           ['healing_total','healing_samples','healingTotal','healingSamples'],
           ['dps_total','dps_samples','dpsTotal','dpsSamples']].forEach(function(keys){
            modeItem[keys[2]]+=Number(record[keys[0]])||0;
            modeItem[keys[3]]+=Number(record[keys[1]])||0;
          });
          modeItem.kdKillsTotal+=Number(record.kd_kills_total)||0;
          modeItem.kdDeathsTotal+=Number(record.kd_deaths_total)||0;
          modeItem.kdSamples+=Number(record.kd_samples)||0;
          performance.killsTotal+=Number(record.kills_total)||0;
          performance.killsSamples+=Number(record.kills_samples)||0;
          performance.deathsTotal+=Number(record.deaths_total)||0;
          performance.deathsSamples+=Number(record.deaths_samples)||0;
          performance.kdKillsTotal+=Number(record.kd_kills_total)||0;
          performance.kdDeathsTotal+=Number(record.kd_deaths_total)||0;
          performance.kdSamples+=Number(record.kd_samples)||0;
          performance.damageTotal+=Number(record.damage_total)||0;
          performance.damageSamples+=Number(record.damage_samples)||0;
          performance.healingTotal+=Number(record.healing_total)||0;
          performance.healingSamples+=Number(record.healing_samples)||0;
          performance.damageReceivedTotal+=Number(record.damage_received_total)||0;
          performance.damageReceivedSamples+=Number(record.damage_received_samples)||0;
          performance.dpsTotal+=Number(record.dps_total)||0;
          performance.dpsSamples+=Number(record.dps_samples)||0;
          (record.gadgets||[]).forEach(function(choice){addSummaryLoadout(gadgetStats,choice,record);});
          (record.star_powers||[]).forEach(function(choice){addSummaryLoadout(starPowerStats,choice,record);});
          (record.gadgets||[]).forEach(function(gadget){
            (record.star_powers||[]).forEach(function(starPower){
              if(!gadget||!starPower)return;
              var key=norm(gadget.name)+'||'+norm(starPower.name);
              var item=loadoutStats[key]||(loadoutStats[key]={gadget:gadget.name,starPower:starPower.name,uses:0,wins:0,resultSamples:0});
              var uses=Math.min(Number(gadget.uses)||0,Number(starPower.uses)||0);
              item.uses+=uses;
              item.wins+=Math.min(Number(gadget.wins)||0,Number(starPower.wins)||0);
              item.resultSamples+=Math.min(Number(gadget.result_samples)||0,Number(starPower.result_samples)||0);
            });
          });
        });
      }else if(matcherinoTypeAllowed(options)&&options&&(options.team||options.player||options.game)){
        // A base individual bruta é grande; só é carregada quando o usuário
        // escolhe um filtro que o índice compacto ainda não detalha.
        var matcherinoRecords=[];
        try{matcherinoRecords=await loadMatcherinoPlayerStats();}catch(rawError){
          console.warn('[BRAWLERS] Estatísticas individuais Matcherino indisponíveis:',rawError);
        }
        var performanceSeen=new Set();
        matcherinoRecords.forEach(function(record){
          if(!record||norm(record.brawler)!==norm(name))return;
          if(currentRegion!=='ALL'&&!rowBelongsToRegion(record,currentRegion))return;
          if(options&&options.game&&String(record.id_partida)!==String(options.game))return;
          if(options&&options.map&&norm(record.mapa)!==norm(options.map))return;
          if(options&&options.mode&&modeKey(record.modo)!==modeKey(options.mode))return;
          if(options&&options.from&&dateValue(record.data_adicao)<dateValue(options.from))return;
          if(options&&options.to&&dateValue(record.data_adicao)>dateValue(options.to))return;
          if(options&&options.player&&norm(record.tag)!==norm(options.player)&&norm(record.name)!==norm(options.player))return;
          if(options&&options.team&&norm(record.id_time)!==norm(options.team)&&norm(record.nome_time)!==norm(options.team))return;
          var recordKey=[record.id_partida,record.game_number,record.set_number,record.tag,record.brawler].join('|');
          if(performanceSeen.has(recordKey))return;
          performanceSeen.add(recordKey);
          accumulatePerformance({
            kills:record.kills,deaths:record.deaths,dps:record.dps,damageDealt:record.damage,
            healingDone:record.healing,damageReceived:record.damage_received,duration:record.duration
          });
          var resultKnown=record.win!==undefined&&record.win!==null&&record.win!=='';
          var recordWon=record.win===1||record.win===true||String(record.win)==='1'||String(record.win).toLowerCase()==='true';
          function addRawLoadout(store,label,record){
            var value=text(label);if(!value||value==='0')return;
            var key=norm(value),item=store[key]||(store[key]={name:value,uses:0,wins:0,resultSamples:0,maps:Object.create(null),modes:Object.create(null)});
            item.uses++;if(resultKnown){item.resultSamples++;if(recordWon)item.wins++;}
            var map=text(record.mapa)||'Unknown',mode=text(record.modo)||'Unknown';
            item.maps[map]=(item.maps[map]||0)+1;item.modes[mode]=(item.modes[mode]||0)+1;
          }
          addRawLoadout(gadgetStats,record.gadget,record);
          addRawLoadout(starPowerStats,record.star_power,record);
        });
      }

      // Garante que o índice compacto esteja disponível antes de consultar META.
      try{await loadMatcherinoMapBans();}catch(matcherinoBanError){
        console.warn('[BRAWLERS] Índice de bans Matcherino indisponível:',matcherinoBanError);
      }
      var metaRow=meta(options).find(function(item){return norm(item.brawler)===norm(name);})||null;
      var banCount=metaRow?metaRow.bans:0;
      var combinedBanRate=metaRow?metaRow.banRate:0;
      var combinedBanGames=metaRow?metaRow.banGames:0;
      function prioritizeSeriesExamples(examples){
        return examples.slice().sort(function(a,b){
          function rank(example){
            var score=String(example.seriesScore||'').split(/[–-]/).map(Number);
            if(score.length!==2||!Number.isFinite(score[0])||!Number.isFinite(score[1]))return 2;
            return Math.min(score[0],score[1])===0&&Math.max(score[0],score[1])===2?0:1;
          }
          var difference=rank(a)-rank(b);
          return difference||((b.timestamp||0)-(a.timestamp||0));
        }).slice(0,6);
      }
      // data/rosters.json é gerado pelo gerador.py. Só listar times cadastrados nele.
      var generatorTeamIds=new Set();
      var generatorRosters=w.ROSTERS_AUTOMATICOS;
      if(generatorRosters&&typeof generatorRosters==='object'){
        Object.keys(generatorRosters).forEach(function(regionKey){
          var tiers=generatorRosters[regionKey]||{};
          Object.keys(tiers).forEach(function(tier){
            (Array.isArray(tiers[tier])?tiers[tier]:[]).forEach(function(team){
              var id=text(team&&team.id_time).toUpperCase();
              if(id)generatorTeamIds.add(id);
            });
          });
        });
      }
      var matchups=Object.keys(against).map(function(k){
        var st=against[k];
        var topTeams=Object.keys(st.teams||{}).map(function(key){var team=st.teams[key];return {id:team.id,name:team.name,picks:team.picks,wins:team.wins,games:Object.keys(team.games).length,winRate:pct(team.wins,team.picks)};})
          .filter(function(team){
            var id=String(team.id||'').toUpperCase();
            return generatorTeamIds.has(id)&&isTrackedTeam({id:team.id,name:team.name});
          }).sort(function(a,b){return b.picks-a.picks||b.games-a.games;}).slice(0,3);
        var topPlayers=Object.keys(st.players||{}).map(function(key){var player=st.players[key];return {tag:player.tag,name:player.name,picks:player.picks,wins:player.wins,winRate:pct(player.wins,player.picks)};}).sort(function(a,b){return b.picks-a.picks||b.winRate-a.winRate;}).slice(0,3);
        var topRegions=Object.keys(st.regions||{}).map(function(key){var item=st.regions[key];return {region:item.region,picks:item.picks,games:Object.keys(item.games).length,share:pct(item.picks,st.picks)};}).sort(function(a,b){return b.picks-a.picks;});
        var perf=st.performance||{};
        var matchupPerformance={
          avgKills:perf.killsSamples?+(perf.kills/perf.killsSamples).toFixed(2):null,
          avgDeaths:perf.deathsSamples?+(perf.deaths/perf.deathsSamples).toFixed(2):null,
          kdRatio:perf.kdSamples&&perf.kdDeaths>0?+(perf.kdKills/perf.kdDeaths).toFixed(2):null,
          kdSamples:perf.kdSamples||0,
          avgDps:perf.dpsSamples?+(perf.dps/perf.dpsSamples).toFixed(2):null,
          dpsSamples:perf.dpsSamples||0
        };
        var builds=Object.keys(st.builds||{}).map(function(buildKey){
          var build=st.builds[buildKey];
          return {gadget:build.gadget,starPower:build.starPower,matches:build.matches,wins:build.wins,losses:build.losses,winRate:pct(build.wins,build.matches)};
        }).sort(function(a,b){return b.matches-a.matches||b.winRate-a.winRate;}).slice(0,4);
        return {name:st.name,matches:st.matches,picks:st.picks,wins:st.wins,losses:st.losses,winRate:pct(st.wins,st.matches),pickRate:pct(st.matches,totalPicks),builds:builds,
          performance:matchupPerformance,topTeams:topTeams,topPlayers:topPlayers,topRegions:topRegions,primaryRegion:topRegions[0]||null,
          winExamples:prioritizeSeriesExamples(st.winExamples),lossExamples:prioritizeSeriesExamples(st.lossExamples)};
      }).sort(function(a,b){return b.matches-a.matches;});
      var synergiesTop=Object.keys(synergies).map(function(k){var st=synergies[k];return {name:st.name,matches:st.matches,wins:st.wins,winRate:pct(st.wins,st.matches)};}).sort(function(a,b){return b.matches-a.matches;}).slice(0,5);
      var playerList=Object.keys(playerStats).map(function(k){var p=playerStats[k];return {tag:p.tag,name:p.name,picks:p.picks,wins:p.wins,winRate:pct(p.wins,p.picks)};});
      var topPlayers=playerList.slice().sort(function(a,b){return b.picks-a.picks||Number(b.winRate)-Number(a.winRate)||a.name.localeCompare(b.name);}).slice(0,3);
      var topTeams=Object.keys(teamUsageStats).map(function(key){
        var team=teamUsageStats[key];return {id:team.id,name:team.name,picks:team.picks,wins:team.wins,games:team.games.size,winRate:pct(team.wins,team.picks)};
      }).sort(function(a,b){return b.picks-a.picks||b.games-a.games||a.name.localeCompare(b.name);}).slice(0,3);
      var topRegions=Object.keys(regionUsageStats).map(function(key){
        var regionItem=regionUsageStats[key];return {region:regionItem.region,picks:regionItem.picks,games:regionItem.games.size,share:pct(regionItem.picks,totalPicks)};
      }).sort(function(a,b){return b.picks-a.picks||a.region.localeCompare(b.region);});
      var primaryRegion=topRegions[0]||null;
      var bestPlayers=playerList.filter(function(p){return p.picks>=3;}).sort(function(a,b){return b.winRate-a.winRate||b.picks-a.picks;}).slice(0,5);
      if(!bestPlayers.length)bestPlayers=playerList.slice().sort(function(a,b){return b.winRate-a.winRate||b.picks-a.picks;}).slice(0,5);
      var mostUsedPlayers=playerList.slice().sort(function(a,b){return b.picks-a.picks||b.winRate-a.winRate;}).slice(0,5);
      var mapResult=Object.keys(mapStats).map(function(k){
        var m=mapStats[k];
        return {map:m.map,mode:m.mode,picks:m.picks,games:m.games.size,wins:m.wins,winRate:pct(m.wins,m.picks),pickRate:pct(m.picks,totalPicks)};
      }).sort(function(a,b){return b.picks-a.picks||b.winRate-a.winRate;});
      var modeResult=Object.keys(modeStats).map(function(k){
        var m=modeStats[k],extra=modePerformanceStats[k]||{};
        var topMap=Object.keys(extra.maps||{}).sort(function(a,b){return extra.maps[b]-extra.maps[a]||a.localeCompare(b);})[0]||'';
        return {mode:m.mode,picks:m.picks,games:m.games.size,wins:m.wins,winRate:pct(m.wins,m.picks),
          matcherinoPicks:Number(extra.picks)||0,matcherinoGames:Number(extra.games)||0,
          matcherinoWinRate:Number(extra.resultSamples)?pct(extra.wins,extra.resultSamples):null,
          avgKills:extra.killsSamples?+(extra.killsTotal/extra.killsSamples).toFixed(2):null,
          avgDeaths:extra.deathsSamples?+(extra.deathsTotal/extra.deathsSamples).toFixed(2):null,
          avgKd:extra.kdSamples&&extra.kdDeathsTotal>0?+(extra.kdKillsTotal/extra.kdDeathsTotal).toFixed(2):null,
          avgDamage:extra.damageSamples?+(extra.damageTotal/extra.damageSamples).toFixed(0):null,
          avgDps:extra.dpsSamples?+(extra.dpsTotal/extra.dpsSamples).toFixed(2):null,
          avgHealing:extra.healingSamples?+(extra.healingTotal/extra.healingSamples).toFixed(0):null,
          killsSamples:Number(extra.killsSamples)||0,deathsSamples:Number(extra.deathsSamples)||0,
          kdSamples:Number(extra.kdSamples)||0,damageSamples:Number(extra.damageSamples)||0,dpsSamples:Number(extra.dpsSamples)||0,
          mainMap:topMap};
      });
      Object.keys(modePerformanceStats).forEach(function(key){
        if(modeStats[key])return;
        var extra=modePerformanceStats[key],topMap=Object.keys(extra.maps||{}).sort(function(a,b){return extra.maps[b]-extra.maps[a]||a.localeCompare(b);})[0]||'';
        modeResult.push({mode:extra.mode,picks:0,games:0,wins:0,winRate:0,
          matcherinoPicks:Number(extra.picks)||0,matcherinoGames:Number(extra.games)||0,
          matcherinoWinRate:Number(extra.resultSamples)?pct(extra.wins,extra.resultSamples):null,
          avgKills:extra.killsSamples?+(extra.killsTotal/extra.killsSamples).toFixed(2):null,
          avgDeaths:extra.deathsSamples?+(extra.deathsTotal/extra.deathsSamples).toFixed(2):null,
          avgKd:extra.kdSamples&&extra.kdDeathsTotal>0?+(extra.kdKillsTotal/extra.kdDeathsTotal).toFixed(2):null,
          avgDamage:extra.damageSamples?+(extra.damageTotal/extra.damageSamples).toFixed(0):null,
          avgDps:extra.dpsSamples?+(extra.dpsTotal/extra.dpsSamples).toFixed(2):null,
          avgHealing:extra.healingSamples?+(extra.healingTotal/extra.healingSamples).toFixed(0):null,
          killsSamples:Number(extra.killsSamples)||0,deathsSamples:Number(extra.deathsSamples)||0,
          kdSamples:Number(extra.kdSamples)||0,damageSamples:Number(extra.damageSamples)||0,dpsSamples:Number(extra.dpsSamples)||0,
          mainMap:topMap});
      });
      modeResult.sort(function(a,b){return (b.games+b.matcherinoGames)-(a.games+a.matcherinoGames)||b.picks-b.picks;});
      var typeResult=Object.keys(typeStats).map(function(k){
        var item=typeStats[k];
        return {type:item.type,picks:item.picks,games:item.games.size,wins:item.wins,winRate:pct(item.wins,item.picks)};
      }).sort(function(a,b){return b.games-a.games||b.picks-a.picks;});
      function rankedLoadouts(source){
        return Object.keys(source).map(function(k){
          var item=source[k],mainMap=Object.keys(item.maps||{}).sort(function(a,b){return item.maps[b]-item.maps[a]||a.localeCompare(b);})[0]||'';
          var mainMode=Object.keys(item.modes||{}).sort(function(a,b){return item.modes[b]-item.modes[a]||a.localeCompare(b);})[0]||'';
          return {name:item.name||[item.gadget,item.starPower].filter(Boolean).join(' + '),gadget:item.gadget,starPower:item.starPower,
            uses:item.uses,wins:item.wins,resultSamples:item.resultSamples,
            winRate:item.resultSamples?pct(item.wins,item.resultSamples):null,mainMap:mainMap,mainMode:mainMode};
        }).sort(function(a,b){return b.uses-a.uses||((b.winRate||0)-(a.winRate||0));}).slice(0,6);
      }
      var topCompositions=Object.keys(compositionStats).map(function(k){
        var item=compositionStats[k];
        var modeBreakdown=Object.keys(item.modes).map(function(modeKeyValue){
          var modeItem=item.modes[modeKeyValue];
          return {mode:modeItem.mode,games:modeItem.games,wins:modeItem.wins,winRate:pct(modeItem.wins,modeItem.games)};
        }).sort(function(a,b){return b.games-a.games;});
        var mapBreakdown=Object.keys(item.maps||{}).map(function(mapKeyValue){
          var mapItem=item.maps[mapKeyValue];
          return {map:mapItem.map,mode:mapItem.mode,games:mapItem.games,wins:mapItem.wins,winRate:pct(mapItem.wins,mapItem.games)};
        }).sort(function(a,b){return b.games-a.games;});
        var preferred=mapBreakdown[0]||{};
        return {brawlers:item.brawlers,games:item.games,wins:item.wins,winRate:pct(item.wins,item.games),
          modes:modeBreakdown,maps:mapBreakdown,mainMap:preferred.map||'',mainMode:preferred.mode||'',mainMapGames:preferred.games||0};
      }).sort(function(a,b){return b.games-a.games||b.winRate-a.winRate;}).slice(0,8);
      var priorPicks=20,priorWins=priorPicks/2;
      var adjustedWinRate=totalPicks?+(((wins+priorWins)/(totalPicks+priorPicks))*100).toFixed(1):null;
      return {
        brawler:name,totalPicks:totalPicks,totalGames:pickedGames.size,wins:wins,winRate:pct(wins,totalPicks),
        pickRate:metaRow?metaRow.pickRate:0,adjustedWinRate:adjustedWinRate,metaScore:metaRow?metaRow.metaScore:0,
        adjustment:{priorPicks:priorPicks,priorWinRate:50},
        performance:{
          avgKills:performance.killsSamples?+(performance.killsTotal/performance.killsSamples).toFixed(2):null,
          avgDeaths:performance.deathsSamples?+(performance.deathsTotal/performance.deathsSamples).toFixed(2):null,
          kdRatio:performance.kdSamples>0&&performance.kdDeathsTotal>0?+(performance.kdKillsTotal/performance.kdDeathsTotal).toFixed(2):null,
          kdSamples:performance.kdSamples,
          avgDamage:performance.damageSamples?+(performance.damageTotal/performance.damageSamples).toFixed(0):null,
          avgHealing:performance.healingSamples?+(performance.healingTotal/performance.healingSamples).toFixed(0):null,
          avgDamageReceived:performance.damageReceivedSamples?+(performance.damageReceivedTotal/performance.damageReceivedSamples).toFixed(0):null,
          avgDps:(performance.dpsSamples+performance.derivedDpsSamples)>0
            ?+((performance.dpsTotal+performance.derivedDpsTotal)/(performance.dpsSamples+performance.derivedDpsSamples)).toFixed(2):null,
          killsSamples:performance.killsSamples,deathsSamples:performance.deathsSamples,
          damageSamples:performance.damageSamples,healingSamples:performance.healingSamples,
          damageReceivedSamples:performance.damageReceivedSamples,
          dpsSamples:performance.dpsSamples+performance.derivedDpsSamples,
          dpsDirectSamples:performance.dpsSamples,
          dpsDerivedSamples:performance.derivedDpsSamples,
          source:'relatórios públicos de partidas Matcherino'
        },
        bestPlayers:bestPlayers,mostUsedPlayers:mostUsedPlayers,topPlayers:topPlayers,topTeams:topTeams,
        primaryRegion:primaryRegion,topRegions:topRegions,
        bans:banCount,banSets:combinedBanGames,banRate:combinedBanRate,
        banSources:{battlelog:metaRow?metaRow.battlelogBans:0,matcherino:metaRow?metaRow.matcherinoBans:0},
        maps:mapResult,modeStats:modeResult,typeStats:typeResult,topCompositions:topCompositions,
        loadouts:{gadgets:rankedLoadouts(gadgetStats),starPowers:rankedLoadouts(starPowerStats),
          hypercharges:rankedLoadouts(hyperchargeStats),combinations:rankedLoadouts(loadoutStats)},
        loadoutTotals:{
          gadgets:Object.keys(gadgetStats).reduce(function(sum,key){return sum+(Number(gadgetStats[key].uses)||0);},0),
          starPowers:Object.keys(starPowerStats).reduce(function(sum,key){return sum+(Number(starPowerStats[key].uses)||0);},0)
        },
        countersTop:matchups.filter(function(m){return m.winRate>55||(m.builds||[]).some(function(build){return Number(build.winRate)>55;});}).map(function(m){return Object.assign({},m,{examples:m.winExamples});}).sort(function(a,b){var best=function(x){return Math.max(Number(x.winRate)||0,...(x.builds||[]).map(function(build){return Number(build.winRate)||0;}));};return best(b)-best(a)||b.matches-a.matches;}).slice(0,8),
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
    var classReady=w.BSC_BRAWLER_CLASS&&typeof w.BSC_BRAWLER_CLASS.load==='function'?w.BSC_BRAWLER_CLASS.load():Promise.resolve(true);
    return Promise.resolve(classReady).catch(function(){return false;}).then(function(){
      return Promise.all([
        buildSetsAsync(source),
        loadMatcherinoPlayerProfiles().catch(function(){return [];})
      ]);
    }).then(async function(inputs){
      var sets=inputs[0],matcherinoRecords=inputs[1]||[];
      var selectedRegion=String(options&&options.region||region()).toUpperCase();
      var matcherinoProfile=matcherinoRecords.find(function(item){return text(item.tag).toUpperCase()===target&&String(item.regiao||'ALL').toUpperCase()===selectedRegion;})||
        (selectedRegion==='ALL'?matcherinoRecords.find(function(item){return text(item.tag).toUpperCase()===target&&String(item.regiao||'').toUpperCase()==='ALL';}):null);
      var totalMatches=0,wins=0,totalPicks=0,starrGames=0,pickStats={},classStats={},teamStats={},duos={},mapStats={},last=null,recent=[];
      var memberName={},playerMatchIds=new Set(),banStats=Object.create(null);
      var performance={kills:0,deaths:0,kdSamples:0,dps:0,dpsSamples:0};
      function metric(object,keys){
        for(var k=0;k<keys.length;k++){
          var value=object&&object[keys[k]];
          if(value===null||value===undefined||value==='')continue;
          var parsed=Number(value);
          if(Number.isFinite(parsed))return parsed;
        }
        return null;
      }
      for(var i=0;i<sets.length;i++){
        var set=sets[i],own=set.teamA.players.indexOf(target)>=0?set.teamA:(set.teamB.players.indexOf(target)>=0?set.teamB:null);
        if(!own)continue;
        var opp=own.id===set.teamA.id?set.teamB:set.teamA;
        var playerRows=own.rows.filter(function(r){return text(r.player_tag).toUpperCase()===target;});
        if(!playerRows.length)continue;
        totalMatches++;playerMatchIds.add(String(set.id));var won=!!set.winner&&set.winner===own.id;if(won)wins++;
        var allSetRows=[].concat(own.rows||[],opp.rows||[]),starRecord=allSetRows.find(function(row){var nested=row&&(row.starPlayer||row.star_player);return row&&(row.star_player_tag||row.starPlayerTag||row.star_player_name||row.starPlayerName||(nested&&(nested.tag||nested.name)));})||set;
        var starObject=starRecord&&(starRecord.starPlayer||starRecord.star_player),starTag=text(starRecord&&(starRecord.star_player_tag||starRecord.starPlayerTag||(starObject&&starObject.tag))).toUpperCase();
        var starName=text(starRecord&&(starRecord.star_player_name||starRecord.starPlayerName||(starObject&&starObject.name)||starRecord.player_name||starRecord.name));
        var ownPlayerName=playerRows[0]&&text(playerRows[0].player_name);
        if(starTag?starTag===target:!!starName&&starName.toLowerCase()===(ownPlayerName||'').toLowerCase())starrGames++;
        var mapName=text(set.map)||'Unknown',mapItem=mapStats[mapName]||(mapStats[mapName]={map:mapName,games:0,wins:0});
        mapItem.games++;if(won)mapItem.wins++;
        playerRows.forEach(function(r){
          var nick=text(r.player_name);if(nick)memberName[target]=nick;
          var statObject=(r&&(r.statistics||r.stats||r.playerStats))||r||{};
          var kills=metric(statObject,['kills','killCount']),deaths=metric(statObject,['deaths','deathCount']);
          var directDps=metric(statObject,['dps','damagePerSecond']);
          var damage=metric(statObject,['damageDealt','damage','totalDamage','totalDamageDealt']);
          var duration=metric(statObject,['duration','durationSeconds','duration_seconds','durationMs','duration_ms','gameDuration']);
          if(duration===null)duration=metric(r,['duration','durationSeconds','duration_seconds','durationMs','duration_ms','gameDuration']);
          if(duration!==null&&duration>1000)duration=duration/1000;
          if(kills!==null&&deaths!==null){performance.kills+=kills;performance.deaths+=deaths;performance.kdSamples++;}
          if(directDps!==null){performance.dps+=directDps;performance.dpsSamples++;}
          else if(damage!==null&&duration!==null&&duration>0){performance.dps+=damage/duration;performance.dpsSamples++;}
          var b=text(r.pick);if(!b)return;
          totalPicks++;var key=b.toUpperCase(),ps=pickStats[key]||(pickStats[key]={name:b,picks:0,wins:0});
          ps.picks++;if(n(r.win)===1)ps.wins++;
          var classApi=w.BSC_BRAWLER_CLASS,className='';try{className=classApi&&typeof classApi.classOf==='function'?text(classApi.classOf(b)):'';}catch(_){}
          if(className){var classItem=classStats[className]||(classStats[className]={name:className,picks:0,wins:0,brawlers:{}});classItem.picks++;if(n(r.win)===1)classItem.wins++;var classBrawler=classItem.brawlers[key]||(classItem.brawlers[key]={brawler:b,picks:0,wins:0});classBrawler.picks++;if(n(r.win)===1)classBrawler.wins++;}
        });
        if(isTrackedTeam(own)){
          var ts=teamStats[own.id]||(teamStats[own.id]={id:own.id,name:own.name,games:new Set(),first:set.timestamp||0,last:set.timestamp||0});
          ts.games.add(String(set.id));
          ts.first=ts.first?Math.min(ts.first,set.timestamp||ts.first):(set.timestamp||0);
          ts.last=Math.max(ts.last,set.timestamp||0);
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
          brawler:text(playerRows[0]&&playerRows[0].pick),
          teamA:{id:set.teamA.id,name:set.teamA.name,players:(set.teamA.rows||[]).map(function(row){return {tag:text(row.player_tag||row.tag).toUpperCase(),name:text(row.player_name||row.nome_jogador)||text(row.player_tag||row.tag),pick:text(row.pick)};})},
          teamB:{id:set.teamB.id,name:set.teamB.name,players:(set.teamB.rows||[]).map(function(row){return {tag:text(row.player_tag||row.tag).toUpperCase(),name:text(row.player_name||row.nome_jogador)||text(row.player_tag||row.tag),pick:text(row.pick)};})},
          ownTeam:{id:own.id,name:own.name},opponent:{id:opp.id,name:opp.name}};
        recent.push(match);last={set:set,own:own,opp:opp,won:won,partners:partnerList};
        if(i>0&&i%260===0)await yieldUI();
      }
      recent.sort(function(a,b){return b.timestamp-a.timestamp;});
      var lastPartners=last?last.partners.slice(0,2):[];
      var bestDuo=Object.keys(duos).map(function(k){
        var d=duos[k];return {players:d.players.map(function(t){return {tag:t,name:memberName[t]||t};}),games:d.sets,sets:d.sets,wins:d.wins,winRate:pct(d.wins,d.sets)};
      }).sort(function(a,b){return b.sets-a.sets||b.winRate-a.winRate;})[0]||null;
      banRows(options).forEach(function(row){
        var gameId=text(row.id_partida),name=text(row.brawler_banido);
        if(!gameId||!name||!playerMatchIds.has(gameId))return;
        var key=norm(name),item=banStats[key]||(banStats[key]={brawler:name,bans:0,games:new Set()});
        item.bans++;item.games.add(gameId);
      });
      var topPicks=Object.keys(pickStats).map(function(k){
        var p=pickStats[k],ban=banStats[norm(p.name)]||{bans:0,games:new Set()};
        return {brawler:p.name,picks:p.picks,wins:p.wins,pickRate:pct(p.picks,totalPicks),winRate:pct(p.wins,p.picks),
          bans:ban.bans,banRate:pct(ban.games.size,totalMatches)};
      }).sort(function(a,b){return b.picks-a.picks;}).slice(0,5);
      var mapHistory=Object.keys(mapStats).map(function(k){var m=mapStats[k];return {map:m.map,mode:m.mode,games:m.games,wins:m.wins,winRate:pct(m.wins,m.games)};}).sort(function(a,b){return b.games-a.games||parseFloat(b.winRate)-parseFloat(a.winRate);});
      // "Melhor mapa" privilegia WR com amostra mínima de 2 partidas; evita eleger 100% em uma única partida.
      var mapCandidates=mapHistory.filter(function(m){return m.games>=2;});
      if(!mapCandidates.length)mapCandidates=mapHistory;
      var bestMap=mapCandidates.slice().sort(function(a,b){return parseFloat(b.winRate)-parseFloat(a.winRate)||b.games-a.games;})[0]||null;
      var previousTeams=Object.keys(teamStats).map(function(k){
        var item=teamStats[k];return {id:item.id,name:item.name,games:item.games.size,first:item.first,last:item.last};
      }).filter(function(item){return item.first&&item.last&&item.last-item.first>7*24*60*60*1000;})
        .sort(function(a,b){return b.last-a.last;});
      var latestRecent=recent[0]||null;
      var lastMatch=latestRecent?{
        id:latestRecent.id,date:latestRecent.date,timestamp:latestRecent.timestamp,mode:latestRecent.mode,map:latestRecent.map,type:latestRecent.type,won:latestRecent.won,
        brawler:latestRecent.brawler,teamA:latestRecent.teamA,teamB:latestRecent.teamB,winner:latestRecent.winner
      }:null;
      if(matcherinoProfile){
        performance.kills+=n(matcherinoProfile.kills_total);
        performance.deaths+=n(matcherinoProfile.deaths_total);
        performance.kdSamples+=n(matcherinoProfile.kd_samples);
        performance.dps+=n(matcherinoProfile.dps_total);
        performance.dpsSamples+=n(matcherinoProfile.dps_samples);
      }
      var classUsage=Object.keys(classStats).map(function(key){var item=classStats[key],brawlers=Object.keys(item.brawlers).map(function(b){return item.brawlers[b];}).sort(function(a,b){return b.picks-a.picks||a.brawler.localeCompare(b.brawler);});return {name:item.name,picks:item.picks,wins:item.wins,pickRate:pct(item.picks,totalPicks),winRate:pct(item.wins,item.picks),brawlers:brawlers};}).sort(function(a,b){return b.picks-a.picks||a.name.localeCompare(b.name);});
      var kd=performance.kdSamples?(performance.deaths>0?performance.kills/performance.deaths:null):null;
      var dps=performance.dpsSamples?performance.dps/performance.dpsSamples:null;
      return {tag:target,name:memberName[target]||target,games:totalMatches,matches:totalMatches,wins:wins,losses:totalMatches-wins,winRate:pct(wins,totalMatches),
        performance:{kd:kd,dps:dps,kdSamples:performance.kdSamples,dpsSamples:performance.dpsSamples},
        starrGames:starrGames,starrRate:pct(starrGames,totalMatches),totalPicks:totalPicks,classStats:classUsage,topPicks:topPicks,bestMap:bestMap,mapHistory:mapHistory,previousTeams:previousTeams,
        recentPartners:lastPartners,bestDuo:bestDuo,lastMatch:lastMatch,recentMatches:recent.slice(0,8),
        matcherinoMatches:matcherinoProfile?n(matcherinoProfile.matches):0,
        topBan:matcherinoProfile&&matcherinoProfile.top_ban?matcherinoProfile.top_ban:null};
    });
  }
  function headToHeadAnalysis(teamA,teamB,options){
    var a=text(teamA),b=text(teamB),source=rows(options);
    return buildSetsAsync(source).then(function(allSets){
      var sets=allSets.filter(function(s){return (s.teamA.id===a&&s.teamB.id===b)||(s.teamA.id===b&&s.teamB.id===a);});
      var winsA=0,winsB=0,modeStats={},streakA=0,streakB=0,bestA=0,bestB=0,trend=[];
      sets.forEach(function(s,index){
        var sideA=s.teamA.id===a?s.teamA:s.teamB,sideB=s.teamA.id===b?s.teamA:s.teamB;
        var mode=modeStats[s.mode]||(modeStats[s.mode]={mode:s.mode,games:0,sets:0,winsA:0,winsB:0});
        mode.games++;mode.sets++;
        if(s.winner===a){winsA++;mode.winsA++;streakA++;streakB=0;bestA=Math.max(bestA,streakA);}
        else if(s.winner===b){winsB++;mode.winsB++;streakB++;streakA=0;bestB=Math.max(bestB,streakB);}
        else{streakA=0;streakB=0;}
        var played=winsA+winsB;
        trend.push({index:index+1,date:s.date,winRateA:pct(winsA,played),winRateB:pct(winsB,played)});
      });
      var recent=sets.slice().sort(function(x,y){return y.timestamp-x.timestamp;});
      var scrims=recent.filter(function(s){return norm(s.type)==='scrim';}).slice(0,8);
      return {teamA:a,teamB:b,games:sets.length,sets:sets.length,winsA:winsA,winsB:winsB,winRateA:pct(winsA,sets.length),winRateB:pct(winsB,sets.length),
        bestStreakA:bestA,bestStreakB:bestB,longestStreak:Math.max(bestA,bestB),modeStats:Object.keys(modeStats).map(function(k){var m=modeStats[k];m.games=m.games||m.sets;return m;}).sort(function(x,y){return y.games-x.games;}),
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
        var s=item.set,mode=modeStats[s.mode]||(modeStats[s.mode]={mode:s.mode,games:0,sets:0,winsA:0,winsB:0});
        mode.games++;mode.sets++;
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
      return {playerA:a,playerB:b,games:sets.length,sets:sets.length,winsA:winsA,winsB:winsB,
        winRateA:pct(winsA,sets.length),winRateB:pct(winsB,sets.length),
        bestStreakA:bestA,bestStreakB:bestB,longestStreak:Math.max(bestA,bestB),
        modeStats:Object.keys(modeStats).map(function(k){var m=modeStats[k];m.games=m.games||m.sets;return m;}).sort(function(x,y){return y.games-x.games;}),
        trend:trend.slice(-40),recentScrims:scrims,history:history};
    });
  }

  function entityOverview(type,entity,options){
    var kind=norm(type)==='player'?'player':'team',target=text(entity);
    if(kind==='player')target=target.toUpperCase();
    if(!target)return Promise.resolve(null);
    var overviewRows=kind==='player'?playerRows(options):rows(options);
    return buildSetsAsync(overviewRows).then(function(sets){
      var games=0,wins=0,totalPicks=0,name=target,teamName='',modeStats={},mapStats={},pickStats={},history=[],trend=[];
      sets.forEach(function(set){
        var own=null,opp=null,ownRows=[];
        if(kind==='player'){
          own=set.teamA.players.indexOf(target)>=0?set.teamA:(set.teamB.players.indexOf(target)>=0?set.teamB:null);
          if(own)ownRows=own.rows.filter(function(row){return text(row.player_tag||row.tag).toUpperCase()===target;});
        }else{
          own=set.teamA.id===target?set.teamA:(set.teamB.id===target?set.teamB:null);
          if(own)ownRows=own.rows.slice();
        }
        if(!own||!ownRows.length)return;
        opp=own.id===set.teamA.id?set.teamB:set.teamA;
        if(kind==='player'){
          var found=ownRows.find(function(row){return text(row.player_name||row.nome_jogador);});
          if(found)name=text(found.player_name||found.nome_jogador);
          teamName=own.name||teamName;
        }else name=own.name||name;
        games++;
        var won=!!set.winner&&set.winner===own.id;
        if(won)wins++;
        var mode=text(set.mode)||'Unknown',modeItem=modeStats[mode]||(modeStats[mode]={mode:mode,games:0,wins:0,losses:0});
        modeItem.games++;if(won)modeItem.wins++;else modeItem.losses++;
        var map=text(set.map)||'Unknown',mapKey=norm(mode)+'||'+norm(map);
        var mapItem=mapStats[mapKey]||(mapStats[mapKey]={map:map,mode:mode,games:0,wins:0});
        mapItem.games++;if(won)mapItem.wins++;
        ownRows.forEach(function(row){
          var pick=text(row.pick);if(!pick||norm(pick)==='buzzlightyear')return;
          totalPicks++;
          var p=pickStats[norm(pick)]||(pickStats[norm(pick)]={brawler:pick,picks:0,wins:0});
          p.picks++;if(n(row.win)===1)p.wins++;
        });
        history.push({id:set.id,date:set.date,timestamp:set.timestamp,mode:set.mode,map:set.map,winner:won?'A':(set.winner?'B':''),won:won,
          ownTeam:{id:own.id,name:own.name},opponent:{id:opp.id,name:opp.name}});
        trend.push({index:games,date:set.date,winRateA:pct(wins,games),winRateB:pct(games-wins,games)});
      });
      var modeList=Object.keys(modeStats).map(function(k){var x=modeStats[k];x.winRate=pct(x.wins,x.games);return x;}).sort(function(a,b){return b.games-a.games;});
      var mapList=Object.keys(mapStats).map(function(k){var x=mapStats[k];x.winRate=pct(x.wins,x.games);return x;}).sort(function(a,b){return b.games-a.games;});
      var pickList=Object.keys(pickStats).map(function(k){var x=pickStats[k];x.winRate=pct(x.wins,x.picks);return x;}).sort(function(a,b){return b.picks-a.picks;}).slice(0,5);
      history.sort(function(a,b){return b.timestamp-a.timestamp;});
      return {type:kind,id:target,name:name,team:teamName,games:games,wins:wins,losses:games-wins,winRate:pct(wins,games),totalPicks:totalPicks,
        modeStats:modeList,mapStats:mapList,topPicks:pickList,trend:trend.slice(-40),history:history.slice(0,20)};
    });
  }
  function dataQuality(options){
    var source=rows(options),groups=new Map(),valid=buildSets(source),validIds=new Set(valid.map(function(set){return String(set.id);}));
    source.forEach(function(row){var id=text(row.id_partida);if(!id)return;if(!groups.has(id))groups.set(id,[]);groups.get(id).push(row);});
    var duplicatePickGames=0,incompleteGames=0,otherInvalidGames=0;
    groups.forEach(function(list,id){if(validIds.has(id))return;var uniqueRows=new Map();list.forEach(function(row){var tag=text(row.player_tag||row.tag).toUpperCase();if(tag&&!uniqueRows.has(tag))uniqueRows.set(tag,row);});
      var uniqueList=Array.from(uniqueRows.values()),sides={};uniqueList.forEach(function(row){var team=text(row.id_time).toUpperCase()||text(row.nome_time)||text(row.player_tag);if(!sides[team])sides[team]=[];sides[team].push(row);});
      var sideList=Object.keys(sides);if(uniqueList.length<6||sideList.length!==2||sideList.some(function(k){return sides[k].length!==3;})){incompleteGames++;return;}
      var repeated=sideList.some(function(k){var picks=sides[k].map(function(row){return norm(row.pick);}).filter(Boolean);return picks.length!==3||new Set(picks).size!==picks.length;});
      if(repeated)duplicatePickGames++;else otherInvalidGames++;
    });
    return {rows:source.length,gamesWithId:groups.size,validGames:valid.length,invalidGames:groups.size-valid.length,duplicatePickGames:duplicatePickGames,incompleteGames:incompleteGames,otherInvalidGames:otherInvalidGames,validRate:pct(valid.length,groups.size),updatedAt:new Date().toISOString()};
  }
  function pickOrderAnalysis(options){
    var sets=buildSets(rows(options)),stats={},positionGames={first:0,last:0},total=0;
    sets.forEach(function(set){
      [set.teamA,set.teamB].forEach(function(team){
        var ordered=(team.rows||[]).slice();
        if(ordered.length!==3)return;
        ordered.forEach(function(row,index){
          var name=text(row.pick);
          if(!name||norm(name)==='buzzlightyear')return;
          var pos=index+1,key=norm(name),item=stats[key]||(stats[key]={brawler:name,picks:0,wins:0,positionSum:0,firstPicks:0,firstWins:0,lastPicks:0,lastWins:0,positions:{1:{picks:0,wins:0},2:{picks:0,wins:0},3:{picks:0,wins:0}}});
          item.picks++;item.positionSum+=pos;total++;
          if(n(row.win)===1)item.wins++;
          item.positions[pos].picks++;
          if(n(row.win)===1)item.positions[pos].wins++;
          if(pos===1){item.firstPicks++;positionGames.first++;if(n(row.win)===1)item.firstWins++;}
          if(pos===3){item.lastPicks++;positionGames.last++;if(n(row.win)===1)item.lastWins++;}
        });
      });
    });
    var list=Object.keys(stats).map(function(key){
      var x=stats[key],p=x.positions;
      return {brawler:x.brawler,picks:x.picks,wins:x.wins,winRate:pct(x.wins,x.picks),
        averagePosition:+(x.positionSum/x.picks).toFixed(2),
        firstPicks:x.firstPicks,firstWins:x.firstWins,firstWinRate:pct(x.firstWins,x.firstPicks),
        middlePicks:p[2].picks,middleWins:p[2].wins,middleWinRate:pct(p[2].wins,p[2].picks),
        lastPicks:x.lastPicks,lastWins:x.lastWins,lastWinRate:pct(x.lastWins,x.lastPicks),
        positions:p};
    }).sort(function(a,b){return b.picks-a.picks||a.brawler.localeCompare(b.brawler);});
    return {games:sets.length,totalPicks:total,firstPickGames:positionGames.first,lastPickGames:positionGames.last,
      firstPickWinRate:pct(list.reduce(function(s,x){return s+x.firstWins;},0),positionGames.first),
      lastPickWinRate:pct(list.reduce(function(s,x){return s+x.lastWins;},0),positionGames.last),brawlers:list};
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
