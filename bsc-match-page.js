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
    var name = brawler.name || brawler.id || player && (player.brawlerName || player.characterName || player.brawlerId) || player && player.pick || '';
    var src = imageUrl(brawler.image || brawler.icon || player && (player.brawlerImage || player.brawler_image) || '');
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

  function playerStatsMarkup(player, mode, duration) {
    var brawler = brawlerSource(player);
    var stats = player && (player.statistics || player.stats || player.playerStats) || player || {};
    var damage = metricValue(stats, ['damageDealt', 'damage', 'totalDamage']);
    var seconds = Number(duration || 0);
    if (seconds > 1000) seconds = seconds / 1000;
    var dps = metricValue(stats, ['dps', 'damagePerSecond']);
    if (dps == null && damage != null && seconds > 0) dps = Number(damage) / seconds;

    var common = [
      ['K', metricValue(stats, ['kills', 'killCount'])],
      ['D', metricValue(stats, ['deaths', 'deathCount'])],
      ['DPS', dps],
      ['CURA', metricValue(stats, ['healingDone', 'healing', 'heals'])],
      ['DANO', damage]
    ];
    var extras = modeMetrics(mode).map(function (item) {
      return [item[0], metricValue(stats, item[1])];
    }).filter(function (item) { return item[1] !== null; });
    var commonHtml = common.map(function (item) {
      return '<span class="bsc-match-stat-metric"><small>' + esc(item[0]) +
        '</small><b>' + esc(fmt(item[1])) + '</b></span>';
    }).join('');
    var extraHtml = extras.map(function (item) {
      return '<span class="bsc-match-stat-mode-metric"><small>' + esc(item[0]) +
        '</small><b>' + esc(fmt(item[1])) + '</b></span>';
    }).join('');
    var hasMetric = common.some(function (item) { return item[1] !== null; }) || extras.length > 0;
    var name = player && (player.name || player.playerName || player.displayName || player.player_name) || player && (player.tag || player.player_tag) || 'Jogador';
    var tag = player && (player.tag || player.player_tag || player.playerTag) || '';
    var portrait = brawler.src
      ? '<img class="bsc-match-stat-brawler" src="' + esc(brawler.src) + '" alt="' + esc(brawler.name) + '" loading="lazy" onerror="this.onerror=null;this.style.visibility=\'hidden\'">'
      : '<span class="bsc-match-stat-brawler-fallback">?</span>';

    return '<article class="bsc-match-stat-player">' + portrait +
      '<div class="bsc-match-stat-player-info"><b>' + esc(name) + '</b>' +
      '<small>' + esc(tag) + (brawler.name ? (tag ? ' · ' : '') + esc(brawler.name) : '') + '</small>' +
      '<div class="bsc-match-stat-metrics">' + commonHtml + '</div>' +
      (extraHtml ? '<div class="bsc-match-stat-mode-metrics">' + extraHtml + '</div>' : '') +
      (!hasMetric ? '<small class="bsc-match-stat-not-published">Métricas individuais não publicadas nesta fonte.</small>' : '') +
      '</div></article>';
  }

  function teamStatsMarkup(team, mode, duration, index) {
    var players = Array.isArray(team && team.players) ? team.players : [];
    var logo = imageUrl(team && (team.logo || team.avatar || team.teamLogo || team.team_logo) || '');
    var teamHead = (logo ? '<img src="' + esc(logo) + '" alt="" loading="lazy" onerror="this.style.display=\'none\'">' : '') +
      '<b>' + esc(team && (team.name || team.teamName) || (index === 0 ? 'Equipe A' : 'Equipe B')) + '</b>' +
      '<strong>' + esc(fmt(team && team.score)) + '</strong>';
    return '<section class="bsc-match-stat-team bsc-match-stat-team-' + (index === 0 ? 'blue' : 'red') + '">' +
      '<header>' + teamHead + '</header>' +
      '<div class="bsc-match-stat-players">' +
      (players.length ? players.map(function (player) { return playerStatsMarkup(player, mode, duration); }).join('') :
        '<p class="bsc-match-stats-empty">Jogadores não publicados para esta equipe.</p>') +
      '</div></section>';
  }

  function statsGameMarkup(game, index) {
    game = game || {};
    var mode = game.mode || game.gameMode || '';
    var map = game.map || game.mapName || '';
    var number = game.gameNumber || game.game_number || (index + 1);
    var setNumber = game.setNumber || game.set_number;
    var duration = game.duration || game.durationMs || game.duration_ms || 0;
    var teams = Array.isArray(game.teams) ? game.teams : [];
    var populated = teams.some(function (team) {
      return (team.players || []).some(function (player) {
        var stats = player.statistics || player.stats || player.playerStats || player;
        return metricValue(stats, ['kills', 'deaths', 'dps', 'damagePerSecond', 'damageDealt', 'healingDone']) !== null;
      });
    });
    return '<article class="bsc-match-stats-game">' +
      '<header class="bsc-match-stats-game-head"><span>GAME ' + esc(number) +
      (setNumber ? ' · SÉRIE ' + esc(setNumber) : '') + '</span><b>' + esc(map || 'MAPA NÃO INFORMADO') +
      '</b><small>' + esc(mode || 'MODO NÃO INFORMADO') + '</small></header>' +
      '<div class="bsc-match-stats-teams">' + teams.slice(0, 2).map(function (team, teamIndex) {
        return teamStatsMarkup(team, mode, duration, teamIndex);
      }).join('') + '</div>' +
      (!populated ? '<p class="bsc-match-stats-source-note">Esta fonte não publicou K/D, DPS ou cura para este game. Os dados disponíveis do modo aparecem quando registrados.</p>' : '') +
      (game.createdAt || game.created_at ? '<small class="bsc-match-stats-date">Registrado: ' + esc(game.createdAt || game.created_at) + '</small>' : '') +
      '</article>';
  }

  function statsButtonMarkup(games) {
    var list = Array.isArray(games) ? games : [];
    if (!list.length) return '<p class="bsc-match-stats-empty">Não há games individuais publicados para esta partida.</p>';
    var id = 'bsc-match-stats-' + (++statsSequence);
    return '<div class="bsc-match-stats-wrap">' +
      '<button type="button" class="bsc-match-stats-toggle" data-bsc-match-stats="' + id + '" aria-controls="' + id + '" aria-expanded="false">' +
      '<span>☷</span> MATCH STATS</button>' +
      '<section class="bsc-match-stats-panel" id="' + id + '" hidden>' +
      '<h2>MATCH STATS</h2>' + list.map(statsGameMarkup).join('') +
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
      '.bsc-match-page-content .scrim-pick-player img{width:clamp(64px,6vw,88px)!important;height:clamp(64px,6vw,88px)!important;object-fit:contain!important;border:0!important;border-radius:8px!important;background:#081524}',
      '.bsc-match-page-content .scrim-pick-player>span{max-width:100%;font-size:10px;font-weight:900;color:#edf5ff;text-align:center;overflow-wrap:anywhere}',
      '.bsc-match-page-content .scrim-pick-player.is-starr-player{border-color:#e1b951;box-shadow:0 0 0 1px rgba(225,185,81,.25)}',
      '.bsc-match-page-content .scrim-round-score{display:grid;grid-template-columns:minmax(0,1fr) auto minmax(0,1fr);align-items:center;gap:7px;margin:0 auto 9px;padding:9px 10px;border:1px solid #38516d;border-radius:8px;background:#0b1828}',
      '.bsc-match-page-content .scrim-round-score span{min-width:0;font-size:9px;font-weight:900;color:#eaf2fd;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
      '.bsc-match-page-content .scrim-round-score span:last-child{text-align:right}',
      '.bsc-match-page-content .scrim-round-score b{font-size:19px;font-weight:1000;color:#fff;white-space:nowrap}',
      '.bsc-match-page-content .scrim-map-wrap{min-width:0;width:100%;text-align:center}',
      '.bsc-match-page-content .scrim-map-image-box{position:relative;width:100%;max-width:330px;margin:0 auto;overflow:hidden;border:1px solid #4c647f;border-radius:12px;background:#0b1725}',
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
      '@media(max-width:760px){.bsc-match-stats-teams{grid-template-columns:1fr}.bsc-match-stat-players{grid-template-columns:repeat(3,minmax(0,1fr))}.bsc-match-page-content .picks-container{grid-template-columns:minmax(0,1fr)!important;gap:12px!important}.bsc-match-page-content .scrim-map-wrap{grid-row:1;max-width:340px;justify-self:center}.bsc-match-page-content .scrim-pick-side{grid-template-columns:repeat(3,minmax(0,1fr))}.bsc-match-page-content .scrim-pick-player img{width:58px!important;height:58px!important}}',
      '@media(max-width:420px){#bsc-match-page-root{padding:10px}.bsc-match-page-header{align-items:flex-start;gap:8px}.bsc-match-page-back{padding:8px 10px}.bsc-match-stat-players{grid-template-columns:repeat(2,minmax(0,1fr))}}'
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
