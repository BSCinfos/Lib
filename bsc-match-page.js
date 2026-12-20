(function (w, d) {
  'use strict';

  var activePage = null;
  var statsSequence = 0;

  function esc(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, function (char) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char];
    });
  }

  function slug(value) {
    return String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '')
      .toLowerCase().replace(/[^a-z0-9]+/g, '');
  }

  function imageUrl(value) {
    var raw = String(value || '').trim();
    if (!raw || /^(?:javascript|data|vbscript):/i.test(raw) || raw.indexOf('//') === 0) return '';
    return raw;
  }

  function fmt(value) {
    if (value === null || value === undefined || value === '') return '—';
    var number = Number(value);
    return Number.isFinite(number) ? number.toLocaleString('pt-BR', { maximumFractionDigits: 1 }) : String(value);
  }

  function metricValue(stats, keys) {
    for (var i = 0; i < keys.length; i++) {
      var value = stats && stats[keys[i]];
      if (value !== null && value !== undefined && value !== '') return value;
    }
    return null;
  }

  function normalizeMode(value) {
    return String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '')
      .toUpperCase().replace(/[^A-Z0-9]+/g, ' ').trim();
  }

  function modeMetrics(mode) {
    var key = normalizeMode(mode);
    if (key.indexOf('GEM GRAB') >= 0) return [
      ['GEMAS', ['gemGrabGemsCollected', 'gemsCollected']],
      ['GEMAS PERDIDAS', ['gemGrabGemsLost', 'gemsLost']]
    ];
    if (key.indexOf('BRAWL BALL') >= 0) return [
      ['GOLS', ['brawlBallGoalsScored', 'goalsScored']],
      ['CHUTES', ['brawlBallShotsOnGoal', 'shotsOnGoal']],
      ['DEFESAS', ['brawlBallShotsSaved', 'shotsSaved']]
    ];
    if (key.indexOf('HOT ZONE') >= 0) return [
      ['CONTROLE DA ZONA', ['hotZoneInsideZonePercentage', 'zoneControlPercentage']]
    ];
    if (key.indexOf('HEIST') >= 0) return [
      ['DANO NO COFRE', ['totalDamageToSafe', 'damageToSafe']]
    ];
    if (key.indexOf('BOUNTY') >= 0) return [
      ['ESTRELAS GANHAS', ['bountyStarsGained', 'starsGained']],
      ['ESTRELAS PERDIDAS', ['bountyStarsLost', 'starsLost']]
    ];
    if (key.indexOf('SIEGE') >= 0) return [
      ['PARAFUSOS', ['siegeBoltsCollected', 'boltsCollected']],
      ['DANO NO ROBÔ', ['siegeDamageToRobot', 'damageToRobot']]
    ];
    return [
      ['OBJETIVOS ROUBADOS', ['objectivesStolen']],
      ['CURA EM ALIADOS', ['healingDoneToTeamMates']]
    ];
  }

  function brawlerSource(player) {
    var brawler = player && (player.brawler || player.character || player.pickedBrawler) || {};
    var name = (typeof brawler === 'string' ? brawler : brawler.name || brawler.id) ||
      player && (player.brawlerName || player.characterName || player.brawlerId || player.pick) || '';
    var src = imageUrl((typeof brawler === 'object' && (brawler.image || brawler.icon)) ||
      player && (player.brawlerImage || player.brawler_image) || '');
    if (!src && name) {
      try {
        if (w.BSC_ASSETS && typeof w.BSC_ASSETS.pin === 'function') src = imageUrl(w.BSC_ASSETS.pin(name));
        if (!src && w.BSC_ASSETS && typeof w.BSC_ASSETS.brawler === 'function') {
          var asset = w.BSC_ASSETS.brawler(name);
          src = imageUrl(asset && (asset.img || asset.image));
        }
      } catch (_) {}
    }
    if (!src && name) src = 'brawlers/' + slug(name) + '.png';
    return { name: name, src: src };
  }

  function numberMetric(stats, keys) {
    var value = metricValue(stats, keys);
    if (value === null) return null;
    var parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : null;
  }

  function playerKey(player, index) {
    var tag = String(player && (player.tag || player.player_tag || player.playerTag) || '')
      .trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (tag) return 'tag:' + tag;
    var name = String(player && (player.name || player.playerName || player.displayName || player.player_name) || '')
      .trim().toLowerCase().replace(/[^a-z0-9]/g, '');
    return name ? 'name:' + name : 'index:' + index;
  }

  function gameDurationSeconds(game) {
    var value = Number(game && (game.duration || game.durationMs || game.duration_ms ||
      game.gameDuration || game.game_duration) || 0);
    if (!Number.isFinite(value) || value <= 0) return 0;
    return value > 1000 ? value / 1000 : value;
  }

  function aggregateMatchStats(games) {
    var teams = [0, 1].map(function (index) {
      return { name: index === 0 ? 'Equipe A' : 'Equipe B', logo: '', players: [], byKey: Object.create(null) };
    });
    var modes = Object.create(null), maps = [], gamesWithStats = 0;

    (games || []).forEach(function (game) {
      game = game || {};
      var mode = String(game.mode || game.gameMode || '').trim();
      var map = String(game.map || game.mapName || '').trim();
      if (map && maps.indexOf(map) < 0) maps.push(map);
      var duration = gameDurationSeconds(game);
      var gameHasStats = false;
      var sourceTeams = Array.isArray(game.teams) ? game.teams : [];

      sourceTeams.slice(0, 2).forEach(function (team, teamIndex) {
        team = team || {};
        var target = teams[teamIndex];
        if (team.name) target.name = team.name;
        if (team.logo || team.avatar || team.teamLogo || team.team_logo) {
          target.logo = imageUrl(team.logo || team.avatar || team.teamLogo || team.team_logo);
        }
        (Array.isArray(team.players) ? team.players : []).forEach(function (player, playerIndex) {
          player = player || {};
          var key = playerKey(player, playerIndex);
          var entry = target.byKey[key];
          if (!entry) {
            entry = target.byKey[key] = {
              key: key,
              name: player.name || player.playerName || player.displayName || player.player_name ||
                player.tag || player.player_tag || 'Jogador ' + (playerIndex + 1),
              tag: player.tag || player.player_tag || player.playerTag || '',
              brawlers: [],
              builds: [],
              kills: 0, killsSamples: 0,
              deaths: 0, deathsSamples: 0,
              healing: 0, healingSamples: 0,
              damage: 0, damageSamples: 0,
              directDps: 0, directDpsSamples: 0,
              derivedDpsDamage: 0, derivedDpsSeconds: 0,
              modeStats: Object.create(null)
            };
            target.players.push(entry);
          } else if (player.name || player.playerName || player.displayName || player.player_name) {
            entry.name = player.name || player.playerName || player.displayName || player.player_name;
          }

          var brawler = brawlerSource(player);
          if (brawler.name && !entry.brawlers.some(function (item) { return slug(item.name) === slug(brawler.name); })) {
            entry.brawlers.push(brawler);
          }
          var gadget = player.gadget || player.gadget_name || player.gadgetName || player.gadget_used || player.gadgetUsed || '';
          var starPower = player.star_power || player.starPower || player.star_power_name || player.starPowerName || player.star_power_used || player.starPowerUsed || '';
          if ((gadget || starPower) && !entry.builds.some(function (item) { return String(item.gadget) === String(gadget) && String(item.starPower) === String(starPower); })) {
            entry.builds.push({ gadget: String(gadget || ''), starPower: String(starPower || '') });
          }

          var stats = player.statistics || player.stats || player.playerStats || player;
          var kills = numberMetric(stats, ['kills', 'killCount']);
          var deaths = numberMetric(stats, ['deaths', 'deathCount']);
          var damage = numberMetric(stats, ['damageDealt', 'damage', 'totalDamage']);
          var healing = numberMetric(stats, ['healingDone', 'healing', 'heals', 'healingDoneToTeamMates']);
          var dps = numberMetric(stats, ['dps', 'damagePerSecond']);

          if (kills !== null) { entry.kills += kills; entry.killsSamples++; gameHasStats = true; }
          if (deaths !== null) { entry.deaths += deaths; entry.deathsSamples++; gameHasStats = true; }
          if (healing !== null) { entry.healing += healing; entry.healingSamples++; gameHasStats = true; }
          if (damage !== null) { entry.damage += damage; entry.damageSamples++; gameHasStats = true; }
          if (dps !== null) {
            entry.directDps += dps;
            entry.directDpsSamples++;
            gameHasStats = true;
          } else if (damage !== null && duration > 0) {
            entry.derivedDpsDamage += damage;
            entry.derivedDpsSeconds += duration;
            gameHasStats = true;
          }

          if (mode) {
            var modeKey = slug(mode);
            var modeBucket = entry.modeStats[modeKey] ||
              (entry.modeStats[modeKey] = { name: mode, metrics: Object.create(null) });
            modeMetrics(mode).forEach(function (metric) {
              var value = numberMetric(stats, metric[1]);
              if (value === null) return;
              var metricBucket = modeBucket.metrics[metric[0]] ||
                (modeBucket.metrics[metric[0]] = { sum: 0, count: 0, average: /PERCENT|RATE/i.test(metric[1].join(' ')) || /%|PERCENT/i.test(metric[0]) });
              metricBucket.sum += value;
              metricBucket.count++;
              gameHasStats = true;
            });
          }
        });
      });

      if (gameHasStats) gamesWithStats++;
      if (mode && !modes[slug(mode)]) modes[slug(mode)] = mode;
    });

    return {
      teams: teams,
      games: (games || []).length,
      gamesWithStats: gamesWithStats,
      modes: Object.keys(modes).map(function (key) { return modes[key]; }),
      maps: maps
    };
  }

  function displayTotal(player, key) {
    if (!player) return '—';
    if (key === 'dps') {
      if (player.directDpsSamples) return fmt(player.directDps / player.directDpsSamples);
      if (player.derivedDpsSeconds > 0) return fmt(player.derivedDpsDamage / player.derivedDpsSeconds);
      return '—';
    }
    var value = player[key];
    var samples = player[key + 'Samples'];
    return samples ? fmt(value) : '—';
  }

  function playerCardMarkup(player, index) {
    if (!player) return '<div class="bsc-match-stats-player is-empty">—</div>';
    var portraits = (player.brawlers || []).map(function (brawler) {
      return brawler.src
        ? '<img src="' + esc(brawler.src) + '" alt="' + esc(brawler.name) + '" title="' + esc(brawler.name) + '" loading="lazy" onerror="this.onerror=null;this.style.display=\'none\'">'
        : '<span title="' + esc(brawler.name) + '">' + esc(String(brawler.name).slice(0, 2).toUpperCase()) + '</span>';
    }).join('');
    var brawlerName = player.brawlers && player.brawlers[0] ? player.brawlers[0].name : '';
    var buildIcons = (player.builds || []).map(function(build){
      var api = w.BSC_BRAWLER_CLASS;
      if(!api || typeof api.abilityIconMarkup !== 'function' || !brawlerName)return '';
      return (build.gadget ? api.abilityIconMarkup(brawlerName,build.gadget,'gadget','bsc-match-stats-build-icon') : '') +
        (build.starPower ? api.abilityIconMarkup(brawlerName,build.starPower,'starPower','bsc-match-stats-build-icon') : '');
    }).join('');
    return '<div class="bsc-match-stats-player">' +
      '<div class="bsc-match-stats-player-brawlers">' + (portraits || '<span>?</span>') + '</div>' +
      '<b>' + esc(player.name || 'Jogador ' + (index + 1)) + '</b>' +
      (buildIcons ? '<span class="bsc-match-stats-build-icons" title="Build utilizada">' + buildIcons + '</span>' : '') +
      (player.tag ? '<small>' + esc(player.tag) + '</small>' : '') +
      '</div>';
  }

  function metricRowMarkup(label, key, teams) {
    var left = teams[0].players.slice(0, 3);
    var right = teams[1].players.slice(0, 3);
    var cells = [0, 1, 2].map(function (index) { return '<span>' + esc(displayTotal(left[index], key)) + '</span>'; }).join('');
    var rightCells = [0, 1, 2].map(function (index) { return '<span>' + esc(displayTotal(right[index], key)) + '</span>'; }).join('');
    return '<div class="bsc-match-stats-metric-row">' + cells +
      '<b class="bsc-match-stats-metric-label">' + esc(label) + '</b>' + rightCells + '</div>';
  }

  function modeRowsMarkup(mode, teams) {
    var modeKey = slug(mode);
    var definitions = modeMetrics(mode);
    var modeImage = '';
    try {
      modeImage = w.BSC_ASSETS && typeof w.BSC_ASSETS.modoUrl === 'function'
        ? w.BSC_ASSETS.modoUrl(mode)
        : 'element/modes/' + slug(mode) + '.png';
    } catch (_) { modeImage = 'element/modes/' + slug(mode) + '.png'; }
    var objective = definitions.length ? definitions[0][0] : 'OBJETIVO DO MODO';
    var rows = definitions.map(function (definition) {
      var key = definition[0];
      function value(player) {
        var bucket = player && player.modeStats[modeKey] && player.modeStats[modeKey].metrics[key];
        if (!bucket || !bucket.count) return '—';
        return fmt(bucket.average ? bucket.sum / bucket.count : bucket.sum);
      }
      var cellsA = [0, 1, 2].map(function (index) { return '<span>' + esc(value(teams[0].players[index])) + '</span>'; }).join('');
      var cellsB = [0, 1, 2].map(function (index) { return '<span>' + esc(value(teams[1].players[index])) + '</span>'; }).join('');
      var hasData = teams.some(function (team) {
        return team.players.some(function (player) {
          return !!(player.modeStats[modeKey] && player.modeStats[modeKey].metrics[key] &&
            player.modeStats[modeKey].metrics[key].count);
        });
      });
      if (!hasData) return '';
      return '<div class="bsc-match-stats-metric-row is-mode">' + cellsA +
        '<b class="bsc-match-stats-metric-label">' + esc(key) + '</b>' + cellsB + '</div>';
    }).join('');
    return rows ? '<section class="bsc-match-stats-mode-block">' +
      '<div class="bsc-match-stats-mode-head"><img src="' + esc(modeImage) + '" alt="" loading="lazy" onerror="this.onerror=null;this.style.display=\'none\'">' +
      '<strong>' + esc(mode) + '</strong><small>' + esc(objective) + '</small></div>' +
      rows + '</section>' : '';
  }

  function statsButtonMarkup(games) {
    var list = Array.isArray(games) ? games : [];
    if (!list.length) return '';
    var summary = aggregateMatchStats(list);
    var teams = summary.teams;
    var id = 'bsc-match-stats-' + (++statsSequence);
    var teamHeader = function (team, side) {
      var logo = team.logo
        ? '<img src="' + esc(team.logo) + '" alt="" loading="lazy" onerror="this.onerror=null;this.style.display=\'none\'">'
        : '';
      return '<div class="bsc-match-stats-team-head ' + side + '">' + logo +
        '<b>' + esc(team.name) + '</b></div>';
    };
    var playerCellsA = [0, 1, 2].map(function (index) { return playerCardMarkup(teams[0].players[index], index); }).join('');
    var playerCellsB = [0, 1, 2].map(function (index) { return playerCardMarkup(teams[1].players[index], index); }).join('');
    var commonRows = [
      ['KILLS', 'kills'],
      ['DEATHS', 'deaths'],
      ['CURA', 'healing'],
      ['DPS', 'dps'],
      ['DANO', 'damage']
    ].map(function (row) { return metricRowMarkup(row[0], row[1], teams); }).join('');
    var modeRows = summary.modes.map(function (mode) { return modeRowsMarkup(mode, teams); }).join('');
    var modesLabel = summary.modes.length ? summary.modes.join(' · ') : 'MODO NÃO INFORMADO';
    var mapsLabel = summary.maps.length ? summary.maps.join(' · ') : 'MAPA NÃO INFORMADO';
    var hasStats = summary.gamesWithStats > 0;
    return '<div class="bsc-match-stats-wrap">' +
      '<button type="button" class="bsc-match-stats-toggle" data-bsc-match-stats="' + id +
      '" aria-controls="' + id + '" aria-expanded="false"><span>☷</span> MATCH STATS</button>' +
      '<section class="bsc-match-stats-panel" id="' + id + '" hidden>' +
      '<h2>MATCH STATS</h2>' +
      '<p class="bsc-match-stats-subtitle">TOTAL CONSOLIDADO · ' + esc(summary.games) + ' GAMES · ' +
      esc(mapsLabel) + ' · ' + esc(modesLabel) + '</p>' +
      '<div class="bsc-match-stats-board-scroll"><div class="bsc-match-stats-board">' +
      teamHeader(teams[0], 'is-blue') + '<div class="bsc-match-stats-vs">TOTAL · ' + esc(summary.games) + ' GAMES</div>' +
      teamHeader(teams[1], 'is-red') +
      '<div class="bsc-match-stats-players-row">' + playerCellsA +
      '<span class="bsc-match-stats-player-separator"> </span>' + playerCellsB + '</div>' +
      commonRows +
      '</div></div>' +
      (modeRows ? '<div class="bsc-match-stats-mode-list">' + modeRows + '</div>' : '') +
      (!hasStats ? '<p class="bsc-match-stats-source-note">A fonte publicou os jogadores e picks, mas não forneceu K/D, DPS ou cura para estes games.</p>' : '') +
      '</section></div>';
  }

  function installStyles() {
    if (d.getElementById('bsc-match-page-styles')) return;
    var style = d.createElement('style');
    style.id = 'bsc-match-page-styles';
    style.textContent = [
      '#bsc-match-page-root{position:fixed;inset:0;z-index:100000;background:var(--bg-app,#0b1421);color:var(--texto,#edf4ff);overflow:auto;padding:clamp(12px,2vw,28px);box-sizing:border-box}',
      '#bsc-match-page-root[hidden]{display:none!important}',
      '.bsc-match-page-shell{max-width:1500px;margin:0 auto;min-height:100%;display:flex;flex-direction:column;gap:16px}',
      '.bsc-match-page-header{display:flex;align-items:center;gap:14px;padding:4px 0 14px;border-bottom:1px solid var(--borda-destaque,#2b4058)}',
      '.bsc-match-page-back{border:1px solid #42658a;background:#142b43;color:#dcecff;border-radius:8px;padding:10px 15px;font-size:11px;font-weight:900;cursor:pointer;white-space:nowrap}',
      '.bsc-match-page-heading{min-width:0;flex:1}',
      '.bsc-match-page-heading small{display:block;color:#78a9d7;font-size:9px;font-weight:900;letter-spacing:.09em;text-transform:uppercase}',
      '.bsc-match-page-heading h1{margin:3px 0 0;font-size:clamp(17px,2.1vw,25px);font-weight:900;overflow-wrap:anywhere}',
      '.bsc-match-page-content{width:100%;min-width:0;flex:1}',
      '.bsc-match-page-content .matcherino-match-visual,.bsc-match-page-content .round-details-view{max-width:100%;margin:0 auto}',
      '.bsc-match-page-content .round-details-view{padding:clamp(10px,2vw,22px);border:1px solid #314760;border-radius:12px;background:var(--bg-cards,#122138);box-sizing:border-box}',
      '.bsc-match-page-content .picks-container{display:grid!important;grid-template-columns:minmax(100px,1fr) minmax(220px,330px) minmax(100px,1fr)!important;align-items:start!important;justify-items:stretch!important;gap:clamp(10px,2vw,28px)!important;width:100%!important;margin:12px 0 0!important}',
      '.bsc-match-page-content .scrim-pick-side{display:grid;grid-template-columns:repeat(1,minmax(0,1fr));gap:8px;min-width:0}',
      '.bsc-match-page-content .scrim-pick-player{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:6px;min-width:0;padding:7px;border:1px solid #334b66;border-radius:9px;background:linear-gradient(145deg,#172d47,#0d1b2c)}',
      '.bsc-match-page-content .scrim-pick-player img{width:clamp(82px,8vw,112px)!important;height:clamp(82px,8vw,112px)!important;object-fit:contain!important;border:0!important;border-radius:8px!important;background:#081524}',
      '.bsc-match-page-content .scrim-pick-side-b .scrim-pick-player img{transform:scaleX(-1)}',
      '.bsc-match-page-content .scrim-pick-player>span{max-width:100%;font-size:10px;font-weight:900;color:#edf5ff;text-align:center;overflow-wrap:anywhere}',
      '.bsc-match-page-content .scrim-pick-player.is-starr-player{border-color:#e1b951;box-shadow:0 0 0 1px rgba(225,185,81,.25)}',
      '.bsc-match-page-content .scrim-round-score{display:grid;grid-template-columns:minmax(0,1fr) auto minmax(0,1fr);align-items:center;gap:7px;margin:0 auto 9px;padding:9px 10px;border:1px solid #38516d;border-radius:8px;background:#0b1828}',
      '.bsc-match-page-content .scrim-round-score span{min-width:0;font-size:9px;font-weight:900;color:#eaf2fd;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
      '.bsc-match-page-content .scrim-round-score span:last-child{text-align:right}',
      '.bsc-match-page-content .scrim-round-score b{font-size:19px;font-weight:1000;color:#fff;white-space:nowrap}',
      '.bsc-match-page-content .scrim-map-wrap{min-width:0;width:100%;text-align:center}',
      '.bsc-match-page-content .scrim-map-image-box{position:relative;width:100%;max-width:480px;margin:0 auto;overflow:hidden;border:1px solid #4c647f;border-radius:12px;background:#0b1725}',
      '.bsc-match-page-content .scrim-map-image-box .scrim-map-image{display:block;width:100%;height:auto;aspect-ratio:1/1;object-fit:cover}',
      '.bsc-match-page-content .scrim-map-overlay{position:absolute;top:8px;left:8px;right:8px;display:flex;justify-content:flex-start;pointer-events:none}',
      '.bsc-match-page-content .scrim-map-overlay .scrim-mode-icon{width:31px;height:31px;object-fit:contain;filter:drop-shadow(0 2px 3px #000)}',
      '.bsc-match-page-content .scrim-map-title{margin:8px 0 0;font-size:12px;font-weight:900;color:#eff6ff}',
      '.bsc-match-page-content .scrim-map-title small{display:block;margin-top:3px;color:#9db3ca;font-size:9px}',
      '.bsc-match-page-content .bsc-match-stats-wrap{max-width:100%}',
      '.bsc-match-stats-wrap{margin-top:14px}',
      '.bsc-match-stats-toggle{display:flex;justify-content:center;align-items:center;gap:9px;width:100%;min-height:48px;padding:12px 18px;border:1px solid #3d83c4;border-radius:9px;background:linear-gradient(100deg,#10365b,#154f80);color:#f2f8ff;font-size:13px;font-weight:1000;letter-spacing:.12em;cursor:pointer}',
      '.bsc-match-stats-toggle:hover{filter:brightness(1.15)}',
      '.bsc-match-stats-panel{margin-top:12px;padding:clamp(10px,2vw,24px);border:1px solid #324966;border-radius:12px;background:radial-gradient(ellipse at top,#1e395b,#101d31 72%)}',
      '.bsc-match-stats-panel[hidden]{display:none!important}',
      '.bsc-match-stats-panel>h2{text-align:center;margin:0 0 18px;font-size:clamp(25px,4vw,48px);font-weight:1000;letter-spacing:.05em;color:#f5f8ff;text-shadow:0 3px 0 #091421}',
      '.bsc-match-stats-game{margin:0 0 16px;padding:12px;border:1px solid rgba(152,188,224,.25);border-radius:10px;background:rgba(5,15,28,.52)}',
      '.bsc-match-stats-game:last-child{margin-bottom:0}',
      '.bsc-match-stats-game-head{display:flex;align-items:center;justify-content:center;flex-wrap:wrap;gap:8px;margin-bottom:12px;text-align:center}',
      '.bsc-match-stats-game-head span{padding:5px 9px;border-radius:5px;background:#223e5d;color:#d9eaff;font-size:9px;font-weight:900}',
      '.bsc-match-stats-game-head b{font-size:12px;color:#fff}',
      '.bsc-match-stats-game-head small{font-size:9px;color:#8eb4dc;font-weight:800}',
      '.bsc-match-stats-teams{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}',
      '.bsc-match-stat-team{min-width:0;border:1px solid #2d6596;border-radius:9px;background:linear-gradient(150deg,rgba(19,72,115,.38),rgba(11,29,48,.85));overflow:hidden}',
      '.bsc-match-stat-team-red{border-color:#9b3f4c;background:linear-gradient(150deg,rgba(116,35,49,.38),rgba(37,16,26,.82))}',
      '.bsc-match-stat-team>header{display:flex;align-items:center;gap:8px;padding:9px 11px;border-bottom:1px solid rgba(255,255,255,.1);font-size:11px}',
      '.bsc-match-stat-team>header img{width:28px;height:28px;object-fit:contain;border-radius:5px}',
      '.bsc-match-stat-team>header b{min-width:0;flex:1;overflow-wrap:anywhere}',
      '.bsc-match-stat-team>header strong{font-size:15px;font-weight:1000}',
      '.bsc-match-stat-players{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;padding:9px}',
      '.bsc-match-stat-player{display:flex;flex-direction:column;align-items:center;min-width:0;padding:8px 5px;border:1px solid rgba(255,255,255,.12);border-radius:8px;background:rgba(3,11,20,.45);text-align:center}',
      '.bsc-match-stat-brawler,.bsc-match-stat-brawler-fallback{width:clamp(48px,5vw,72px);height:clamp(48px,5vw,72px);object-fit:contain;border-radius:7px;background:#091421}',
      '.bsc-match-stat-brawler-fallback{display:grid;place-items:center;color:#9bb5d1;font-size:20px;font-weight:900}',
      '.bsc-match-stat-player-info{width:100%;min-width:0}',
      '.bsc-match-stat-player-info>b{display:block;margin-top:6px;font-size:11px;overflow-wrap:anywhere}',
      '.bsc-match-stat-player-info>small{display:block;margin-top:3px;color:#91a8c2;font-size:8px;overflow-wrap:anywhere}',
      '.bsc-match-stat-metrics,.bsc-match-stat-mode-metrics{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:4px;margin-top:7px}',
      '.bsc-match-stat-metric,.bsc-match-stat-mode-metric{display:flex;flex-direction:column;align-items:center;justify-content:center;min-width:0;padding:5px 3px;border:1px solid rgba(184,210,239,.15);border-radius:5px;background:rgba(17,37,59,.75)}',
      '.bsc-match-stat-metric small,.bsc-match-stat-mode-metric small{font-size:7px;color:#9ab6d5;font-weight:900}',
      '.bsc-match-stat-metric b,.bsc-match-stat-mode-metric b{font-size:12px;color:#fff;font-weight:1000;overflow-wrap:anywhere}',
      '.bsc-match-stat-mode-metric{background:rgba(20,54,76,.85)}',
      '.bsc-match-stat-not-published,.bsc-match-stats-source-note{display:block;margin-top:8px;color:#a5b8ce;font-size:8px;line-height:1.5}',
      '.bsc-match-stats-date{display:block;margin-top:7px;color:#8298b0;font-size:8px}',
      '.bsc-match-stats-empty{padding:15px;border:1px dashed #3b5877;border-radius:8px;color:#a8bad0;font-size:10px}',
      '@media(max-width:760px){.bsc-match-stats-teams{grid-template-columns:1fr}.bsc-match-stat-players{grid-template-columns:repeat(3,minmax(0,1fr))}.bsc-match-stats-player-brawlers img,.bsc-match-stats-player-brawlers span{width:62px;height:62px}.bsc-match-page-content .picks-container{grid-template-columns:minmax(0,1fr)!important;gap:12px!important}.bsc-match-page-content .scrim-map-wrap{grid-row:1;max-width:340px;justify-self:center}.bsc-match-page-content .scrim-pick-side{grid-template-columns:repeat(3,minmax(0,1fr))}.bsc-match-page-content .scrim-pick-player img{width:64px!important;height:64px!important}}',
      '@media(max-width:420px){#bsc-match-page-root{padding:10px}.bsc-match-page-header{align-items:flex-start;gap:8px}.bsc-match-page-back{padding:8px 10px}.bsc-match-stat-players{grid-template-columns:repeat(2,minmax(0,1fr))}}'
    ].join('\n') + '\n' + [
      '.bsc-match-page-content .picks-container{grid-template-columns:minmax(0,1fr) minmax(185px,260px) minmax(0,1fr)!important;gap:clamp(8px,1.5vw,20px)!important}',
      '.bsc-match-page-content .round-details-view{border:0!important;background:transparent!important}',
      '.bsc-match-page-content .scrim-round-score{border:0!important;background:transparent!important;padding:5px 2px}',
      '.bsc-match-page-content .scrim-map-image-box{border:0!important;box-shadow:none!important}',

      '.bsc-match-page-content .scrim-pick-side{grid-template-columns:minmax(0,1fr)!important;gap:7px!important;align-items:center!important}',
      '.bsc-match-page-content .scrim-pick-player{padding:0!important;border:0!important;border-radius:0!important;background:transparent!important;box-shadow:none!important}',
      '.bsc-match-page-content .scrim-pick-player img{width:clamp(66px,6vw,88px)!important;height:clamp(66px,6vw,88px)!important;border:0!important;border-radius:0!important;background:transparent!important}',
      '.bsc-match-stats-panel{padding:clamp(12px,2vw,22px);border:0;border-radius:12px;background:linear-gradient(145deg,rgba(21,47,76,.84),rgba(8,20,34,.96))}',
      '.bsc-match-stats-panel>h2{text-align:center;margin:0;font-size:clamp(23px,3vw,38px);letter-spacing:.08em}',
      '.bsc-match-stats-subtitle{text-align:center;margin:5px 0 18px;color:#9db8d4;font-size:9px;font-weight:850;letter-spacing:.06em}',
      '.bsc-match-stats-board-scroll{width:100%;overflow-x:auto}',
      '.bsc-match-stats-board{min-width:820px;display:grid;grid-template-columns:repeat(3,minmax(0,1fr)) 92px repeat(3,minmax(0,1fr));column-gap:7px;row-gap:5px;align-items:stretch}',
      '.bsc-match-stats-team-head{display:flex;align-items:center;gap:8px;min-width:0;padding:7px 4px;border-bottom:2px solid #387cb7;color:#eef6ff;font-size:11px}',
      '.bsc-match-stats-team-head.is-blue{grid-column:1/4}',
      '.bsc-match-stats-team-head.is-red{grid-column:5/8;justify-content:flex-end;text-align:right;border-bottom-color:#a34b60}',
      '.bsc-match-stats-team-head img{width:34px;height:34px;object-fit:contain;border:0;background:transparent;flex:0 0 34px}',
      '.bsc-match-stats-team-head b{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
      '.bsc-match-stats-vs{grid-column:4;grid-row:1;align-self:center;text-align:center;color:#c7d8ea;font-size:8px;font-weight:950}',
      '.bsc-match-stats-players-row{grid-column:1/8;display:grid;grid-template-columns:repeat(3,minmax(0,1fr)) 92px repeat(3,minmax(0,1fr));gap:7px;align-items:start}',
      '.bsc-match-stats-player{display:flex;flex-direction:column;align-items:center;justify-content:flex-start;gap:5px;min-width:0;padding:5px 2px;text-align:center;background:transparent;border:0}',
      '.bsc-match-stats-player-brawlers{display:flex;align-items:center;justify-content:center;flex-wrap:wrap;gap:3px;min-height:88px}',
      '.bsc-match-stats-player-brawlers img,.bsc-match-stats-player-brawlers span{width:84px;height:84px;object-fit:contain;border:0;border-radius:0;background:transparent}',
      '.bsc-match-stats-player-brawlers span{display:grid;place-items:center;color:#a9c0d8;font-size:12px;font-weight:950}',
      '.bsc-match-stats-player>b{font-size:10px;color:#f3f7fc;overflow-wrap:anywhere}',
      '.bsc-match-stats-player>small{font-size:7px;color:#91a8c2}',
      '.bsc-match-stats-player.is-empty{opacity:.35;justify-content:center}',
      '.bsc-match-stats-player-separator{grid-column:4;grid-row:1}',
      '.bsc-match-stats-metric-row{grid-column:1/8;display:grid;grid-template-columns:repeat(3,minmax(0,1fr)) 92px repeat(3,minmax(0,1fr));gap:7px;align-items:center;padding:6px 0;border-bottom:1px solid rgba(145,180,213,.12);text-align:center}',
      '.bsc-match-stats-metric-row>span{padding:5px 2px;color:#f4f8ff;font-size:13px;font-weight:950;font-variant-numeric:tabular-nums}',
      '.bsc-match-stats-metric-label{grid-column:4;grid-row:1;align-self:center;color:#8fbbe5;font-size:8px;font-weight:1000;letter-spacing:.05em}',
      '.bsc-match-stats-metric-row.is-mode{border-bottom-color:rgba(145,180,213,.07)}',
      '.bsc-match-stats-metric-row.is-mode>span{font-size:11px;color:#c7d8e9}',
      '.bsc-match-stats-mode-list{margin-top:16px}',
      '.bsc-match-stats-mode-block{display:grid;grid-template-columns:repeat(3,minmax(0,1fr)) 92px repeat(3,minmax(0,1fr));margin-top:12px;padding-top:10px;border-top:1px solid rgba(145,180,213,.16)}',
      '.bsc-match-stats-mode-head{grid-column:1/8;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;margin:0 0 9px;text-align:center}',
      '.bsc-match-stats-mode-head img{width:38px;height:38px;object-fit:contain;filter:drop-shadow(0 2px 4px #0008)}',
      '.bsc-match-stats-mode-head strong{color:#dceeff;font-size:10px;font-weight:1000;letter-spacing:.08em}',
      '.bsc-match-stats-mode-head small{color:#8fbbe5;font-size:9px;font-weight:900;text-transform:uppercase;letter-spacing:.07em}',
      '.bsc-match-stats-source-note{text-align:center;margin:12px 0 0;color:#a5b8ce;font-size:9px}',
      '.bsc-match-stats-wrap{margin-top:14px}',
      '.bsc-match-page-content .scrim-map-wrap .bsc-match-stats-toggle{min-height:42px;padding:9px 12px;font-size:11px}',
      '.bsc-match-stats-toggle{min-height:46px;border:1px solid rgba(83,151,208,.55);border-radius:8px;box-shadow:none}',
      '@media(max-width:760px){.bsc-match-page-content .picks-container{grid-template-columns:minmax(0,1fr)!important}.bsc-match-page-content .scrim-pick-side{grid-template-columns:repeat(3,minmax(0,1fr))!important}.bsc-match-page-content .scrim-map-wrap{grid-row:1;max-width:300px;justify-self:center}}'
    ].join('\n');
    d.head.appendChild(style);
  }

  function ensureRoot() {
    var root = d.getElementById('bsc-match-page-root');
    if (!root) {
      root = d.createElement('section');
      root.id = 'bsc-match-page-root';
      root.hidden = true;
      d.body.appendChild(root);
    }
    return root;
  }

  function closePage(fromPopstate) {
    if (!activePage) return;
    var current = activePage;
    activePage = null;
    var root = ensureRoot();
    root.hidden = true;
    root.innerHTML = '';
    d.body.style.overflow = current.previousOverflow;
    if (!fromPopstate && current.historyPushed && w.history && typeof w.history.back === 'function') w.history.back();
    if (typeof current.onClose === 'function') {
      try { current.onClose(); } catch (error) { console.error('[BSC MATCH PAGE] onClose:', error); }
    }
  }

  function openPage(options) {
    options = options || {};
    if (activePage) closePage(true);
    installStyles();
    var root = ensureRoot();
    var token = 'match-' + Date.now() + '-' + (++statsSequence);
    var previousOverflow = d.body.style.overflow;
    root.innerHTML =
      '<div class="bsc-match-page-shell">' +
      '<header class="bsc-match-page-header">' +
      '<button type="button" class="bsc-match-page-back" data-bsc-match-page-back>← VOLTAR</button>' +
      '<div class="bsc-match-page-heading"><small>' + esc(options.subtitle || 'DETALHES DA PARTIDA') + '</small>' +
      '<h1>' + esc(options.title || 'Partida') + '</h1></div></header>' +
      '<div class="bsc-match-page-content"></div></div>';
    var content = root.querySelector('.bsc-match-page-content');
    activePage = {
      token: token,
      previousOverflow: previousOverflow,
      onClose: options.onClose,
      historyPushed: false
    };
    d.body.style.overflow = 'hidden';
    root.hidden = false;
    if (w.history && typeof w.history.pushState === 'function') {
      try {
        w.history.pushState({ bscMatchPageToken: token }, '', w.location.href);
        activePage.historyPushed = true;
      } catch (_) {}
    }
    root.querySelector('[data-bsc-match-page-back]').addEventListener('click', function () { closePage(false); });
    return { root: root, content: content, close: function () { closePage(false); } };
  }

  d.addEventListener('click', function (event) {
    var statsButton = event.target && event.target.closest ? event.target.closest('[data-bsc-match-stats]') : null;
    if (statsButton) {
      var panel = d.getElementById(statsButton.getAttribute('data-bsc-match-stats'));
      if (panel) {
        panel.hidden = !panel.hidden;
        statsButton.setAttribute('aria-expanded', panel.hidden ? 'false' : 'true');
        if (!panel.hidden && typeof panel.scrollIntoView === 'function') panel.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }
      return;
    }
    var back = event.target && event.target.closest ? event.target.closest('[data-bsc-match-page-back]') : null;
    if (back && activePage) closePage(false);
  });

  w.addEventListener('popstate', function () {
    if (activePage) closePage(true);
  });

  w.BSC_MATCH_PAGE = {
    open: openPage,
    close: function () { closePage(false); },
    statsButtonMarkup: statsButtonMarkup
  };
})(window, document);
