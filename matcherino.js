(function () {
  'use strict';
  const REGION = String(window.REGIAO_ATUAL || 'ALL').toUpperCase();
  const REGION_ORDER = ['SA','EMEA','NA','EA','CN'];
  let matcherinoSelectedRegion = REGION === 'ALL' ? 'ALL' : REGION;
  let matcherinoCatalogs = { brawlers: [], modes: [], locations: [] };
  let matcherinoRegionCounts = {};
  let matcherinoStatsFilter = 'all';
  let matcherinoDetailCache = new Map();
  let matcherinoPlayerHistoryCache = new Map();
  let matcherinoEventsLoaded = false;
  let matcherinoEventsPromise = null;
  let matcherinoEventsData = null;
  window.addEventListener('bscinfos:data-ready', function () { matcherinoPlayerHistoryCache.clear(); });
  window.addEventListener('bscinfos:filters-applied', function () { matcherinoPlayerHistoryCache.clear(); });
  const $ = id => document.getElementById(id);
  const esc = value => String(value == null ? '' : value).replace(/[&<>"']/g, c => ({
    '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'
  })[c]);
  const clean = value => Array.isArray(value) ? value.filter(Boolean).join(' · ') : String(value == null ? '' : value);
  const hasValue = value => Array.isArray(value) ? value.length > 0 : !!String(value == null ? '' : value).trim();
  const shortValue = (value, fallback = '') => {
    const text = clean(value).trim();
    return text && text.length <= 110 && text.split(/\s+/).length <= 14 ? text : fallback;
  };

  function formatDateValue(value) {
    if (!value) return 'Data não informada';
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? clean(value) : date.toLocaleString('pt-BR');
  }
  function formatPrizeValue(value, label) {
    if (label) return clean(label);
    const number = Number(value);
    return Number.isFinite(number) && number > 0 ? number.toLocaleString('pt-BR') + ' Gold' : 'Não informado';
  }

  function installStyles() {
    if ($('matcherino-public-styles')) return;
    const style = document.createElement('style');
    style.id = 'matcherino-public-styles';
    style.textContent = `
      #battlelog-source-tabs{display:flex;gap:8px;flex-wrap:wrap;margin:0 0 16px}
      #battlelog-source-tabs button{border:1px solid var(--borda-destaque,#393945);background:var(--bg-cards,#171820);color:var(--texto,#fff);padding:10px 16px;border-radius:9px;font-weight:900;cursor:pointer}
      #battlelog-source-tabs button.active{background:#7527d7;border-color:#9c55ff;color:#fff}
      #matcherino-public-panel{display:none;margin:8px 0 24px}
      .matcherino-public-head{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;margin:8px 0 14px}
      .matcherino-public-head h2{font-size:16px;margin:0;font-weight:900}
      .matcherino-public-head small{color:var(--texto-secundario,#aaa)}
      .matcherino-public-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,280px),1fr));gap:12px}
      .matcherino-public-card{display:flex;flex-direction:column;gap:9px;padding:16px;text-align:left;border:1px solid var(--borda-destaque,#343541);border-radius:12px;background:var(--bg-cards,#171820);color:var(--texto,#fff);min-width:0;cursor:pointer}
      .matcherino-public-card:hover,.matcherino-public-card.active{border-color:#9a55ff;background:rgba(154,85,255,.08)}
      .matcherino-public-card h3{font-size:14px;line-height:1.35;margin:0;font-weight:900}
      .matcherino-public-meta{display:flex;gap:7px;flex-wrap:wrap;color:var(--texto-secundario,#aaa);font-size:11px}
      .matcherino-public-pill{font-size:9px;font-weight:900;letter-spacing:.5px;padding:4px 7px;border-radius:5px;background:rgba(160,90,255,.16);color:#c99bff;align-self:flex-start}
      .matcherino-public-empty{padding:20px;text-align:center;color:var(--texto-secundario,#aaa);border:1px dashed var(--borda-destaque,#393945);border-radius:10px}
      .matcherino-detail{margin-top:14px;padding:18px;border:1px solid var(--borda-destaque,#393945);border-radius:12px;background:var(--bg-cards,#171820)}
      .matcherino-detail-top{display:flex;justify-content:space-between;align-items:flex-start;gap:12px;flex-wrap:wrap}
      .matcherino-detail h3{margin:0 0 8px;font-size:18px}
      .matcherino-detail-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,220px),1fr));gap:10px;margin-top:14px}
      .matcherino-detail-section{padding:13px;border:1px solid rgba(255,255,255,.08);border-radius:9px;background:rgba(255,255,255,.025);min-width:0}
      .matcherino-detail-section h4{font-size:11px;color:#c99bff;text-transform:uppercase;margin:0 0 9px}
      .matcherino-detail-section p,.matcherino-detail-section li{font-size:11px;line-height:1.55;color:var(--texto,#ddd);white-space:normal;overflow-wrap:anywhere;max-height:260px;overflow:auto}
      .matcherino-detail-section ul{padding-left:17px;margin:0}
      .matcherino-detail-back{border:1px solid var(--borda-destaque,#555);border-radius:7px;padding:8px 11px;background:transparent;color:inherit;font-weight:800;cursor:pointer}
    `;
    style.textContent += "\n      .matcherino-region-tabs{display:flex;gap:6px;flex-wrap:wrap;margin:0 0 12px}\n      .matcherino-stats-filter{display:flex;gap:6px;flex-wrap:wrap;margin:0 0 12px}\n      .matcherino-stats-filter button{border:1px solid var(--borda-destaque,#344252);border-radius:7px;background:var(--bg-cards,#111b29);color:var(--texto,#fff);padding:7px 10px;font-size:9px;font-weight:800;cursor:pointer}\n      .matcherino-stats-filter button.active{border-color:#4387c0;background:#142d45;color:#b8d9f6}\n      .matcherino-region-tab{border:1px solid var(--borda-destaque,#3a4452);border-radius:7px;background:var(--bg-cards,#111b29);color:var(--texto,#fff);padding:6px 10px;font-size:10px;font-weight:800;cursor:pointer}\n      .matcherino-region-tab.active{border-color:#3289d6;background:#142d45}\n      .matcherino-event-card{min-width:0;border:1px solid var(--borda-destaque,#29384a);border-radius:10px;background:var(--bg-cards,#111b29);overflow:hidden}\n      .matcherino-public-card{display:grid;grid-template-columns:42px minmax(0,1fr) auto;align-items:center;gap:10px;width:100%;padding:11px;background:transparent;border:0;border-radius:0;text-align:left}\n      .matcherino-event-logo{width:40px;height:40px;object-fit:cover;border-radius:6px;background:#1a2c40}\n      .matcherino-event-copy{display:flex;flex-direction:column;gap:4px;min-width:0}\n      .matcherino-event-copy strong{font-size:12px;color:var(--texto,#fff);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}\n      .matcherino-event-copy small{font-size:9px;color:var(--texto-secundario,#8997aa)}\n      .matcherino-open-label{font-size:8px;color:#91bce9}\n      .matcherino-original-link{display:block;padding:0 12px 9px 63px;color:#70a8df;font-size:9px;text-decoration:none}\n      .matcherino-original-link:hover{text-decoration:underline}\n      .matcherino-detail-title{display:flex;align-items:center;gap:10px}\n      .matcherino-detail-title img{width:42px;height:42px;object-fit:cover;border-radius:7px}\n      .matcherino-detail-title a{color:#72a9e5;font-size:9px}\n      .matcherino-event-overview{display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:7px;margin-top:12px}\n      .matcherino-event-overview>div{padding:8px;border:1px solid var(--borda-destaque,#344252);border-radius:6px}\n      .matcherino-event-overview small{display:block;color:var(--texto-secundario,#8997aa);font-size:8px}\n      .matcherino-event-overview b{display:block;margin-top:3px;font-size:10px}\n      .matcherino-bracket-heading{display:flex;justify-content:space-between;align-items:center;margin:14px 0 7px;color:var(--texto,#fff);font-size:11px}\n      .matcherino-round-grid{display:grid;grid-auto-flow:column;grid-auto-columns:minmax(205px,1fr);grid-template-rows:1fr;gap:12px;overflow-x:auto;padding:3px 2px 10px;align-items:stretch}\n      .matcherino-round{display:flex;flex-direction:column;justify-content:space-around;gap:10px;min-height:240px;padding:9px;border:1px solid var(--borda-destaque,#344252);border-radius:7px;background:rgba(5,13,25,.16)}\n      .matcherino-round h5,.matcherino-match-section h5{margin:0 0 7px;color:#92b9e4;font-size:9px}\n      .matcherino-match{display:block;width:100%;padding:9px;margin:8px 0;background:rgba(255,255,255,.03);border:1px solid transparent;border-radius:6px;color:var(--texto,#fff);text-align:left;cursor:pointer}\n      .matcherino-match.active,.matcherino-match:hover{border-color:#4387c0;background:rgba(43,115,176,.12)}\n      .matcherino-team-line{display:flex;justify-content:space-between;gap:6px;font-size:9px}\n      .matcherino-team-line.winner{color:#88d5ab;font-weight:900}\n      .matcherino-team-line b{font-variant-numeric:tabular-nums}\n      .matcherino-match small,.matcherino-muted{display:block;margin-top:4px;color:var(--texto-secundario,#929eae);font-size:8px}\n      .matcherino-match-detail{display:none;margin-top:10px;padding:12px;border:1px solid #365b7a;border-radius:8px}\n      .matcherino-match-detail.active{display:block}\n      .matcherino-match-detail-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:8px}\n      .matcherino-match-section{min-width:0;padding:9px;border:1px solid var(--borda-destaque,#344252);border-radius:6px}\n      .matcherino-match-section p,.matcherino-match-section li{font-size:9px;line-height:1.45}\n      .matcherino-match-section ul{padding-left:15px}\n      .matcherino-chip-list{display:flex;flex-wrap:wrap;gap:4px}\n      .matcherino-chip{display:inline-block;padding:4px 6px;border:1px solid #35495f;border-radius:5px;background:#101e2d;color:#dce7f3;font-size:8px}\n      .matcherino-pick-json{white-space:pre-wrap;word-break:break-word;color:var(--texto,#ddd);font-size:8px;max-height:160px;overflow:auto}.matcherino-draft-section{grid-column:1/-1}.matcherino-pick-card{display:inline-flex;align-items:center;gap:6px;min-width:105px;margin:3px;padding:5px 7px;border:1px solid #35495f;border-radius:6px;background:#101e2d;vertical-align:top}.matcherino-pick-card img{width:28px;height:28px;object-fit:contain}.matcherino-pick-card span{display:flex;flex-direction:column;gap:2px}.matcherino-pick-card small{font-size:7px;color:var(--texto-secundario,#8997aa)}.matcherino-pick-card b{font-size:9px;color:var(--texto,#eee)}\n      .matcherino-player-list{display:grid;gap:5px}\n      .matcherino-player{display:flex;flex-direction:column;padding:5px;border:1px solid var(--borda-destaque,#344252);border-radius:5px}\n      .matcherino-player strong{font-size:9px}.matcherino-player small{font-size:8px;color:var(--texto-secundario,#8997aa)}\n      .matcherino-player-history{display:block;margin-top:4px;font-size:8px;line-height:1.45;color:#8fb7dc}\n      .matcherino-player-history.matcherino-muted{color:var(--texto-secundario,#8997aa)}\n      .matcherino-game-reports{grid-column:1/-1}\n      .matcherino-game-report{margin:6px 0;padding:7px;border:1px solid var(--borda-destaque,#344252);border-radius:6px;background:rgba(255,255,255,.02)}\n      .matcherino-game-report>summary{cursor:pointer;color:var(--texto,#e5edf7);font-size:9px;font-weight:800}\n      .matcherino-game-report-body{display:grid;grid-template-columns:repeat(auto-fit,minmax(190px,1fr));gap:8px;margin-top:9px}\n      .matcherino-game-team{padding:8px;border:1px solid var(--borda-destaque,#344252);border-radius:5px}\n      .matcherino-game-team h6{display:flex;justify-content:space-between;margin:0 0 7px;font-size:9px;color:#93bce4}\n      .matcherino-game-player{display:flex;gap:7px;align-items:flex-start;padding:6px 0;border-top:1px solid rgba(255,255,255,.05)}\n      .matcherino-game-brawler{width:30px;height:30px;object-fit:contain;flex:0 0 30px}\n      .matcherino-game-player-main{min-width:0;flex:1}\n      .matcherino-game-player-main>b{display:block;font-size:9px;color:var(--texto,#eee)}\n      .matcherino-game-player-main>small{display:block;margin-top:2px;font-size:8px;color:var(--texto-secundario,#95a1b1)}\n      .matcherino-game-player-metrics{display:flex;flex-wrap:wrap;gap:5px;margin-top:5px}\n      .matcherino-game-player-metrics span,.matcherino-stat-item{display:flex;flex-direction:column;gap:1px;padding:3px 5px;border:1px solid rgba(255,255,255,.07);border-radius:4px}\n      .matcherino-game-player-metrics small,.matcherino-stat-item small{font-size:7px;color:var(--texto-secundario,#8997aa)}\n      .matcherino-game-player-metrics b,.matcherino-stat-item b{font-size:8px;color:var(--texto,#eee)}\n      .matcherino-player-all-stats{margin-top:5px;font-size:8px}\n      .matcherino-player-all-stats summary{cursor:pointer;color:#8bb4dd}\n      .matcherino-player-all-stats>div{display:flex;flex-wrap:wrap;gap:4px;margin-top:5px}\n      @media(max-width:600px){.matcherino-public-card{grid-template-columns:36px minmax(0,1fr)}.matcherino-event-logo{width:34px;height:34px}.matcherino-open-label{grid-column:2;justify-self:start}}\n";

    style.textContent += `
      .matcherino-match-visual{display:grid;gap:12px}
      .matcherino-match-result-line{display:flex;align-items:center;justify-content:center;gap:12px;flex-wrap:wrap;padding:10px 14px;border:1px solid #344b64;border-radius:9px;background:#0d1929;color:#eaf2fc}
      .matcherino-match-result-line>span{font-size:12px;font-weight:900}
      .matcherino-match-result-line>b{font-size:21px;color:#f2f6ff;letter-spacing:1px}
      .matcherino-match-result-line>small{flex-basis:100%;text-align:center;color:#91a8c2;font-size:9px;text-transform:uppercase}
      .matcherino-stage{display:grid;grid-template-columns:minmax(0,1fr) minmax(170px,220px) minmax(0,1fr);gap:12px;align-items:center;padding:16px 12px;border:1px solid #2b4058;border-radius:12px;background:radial-gradient(ellipse at center,rgba(54,105,157,.18),rgba(9,20,34,.96) 68%)}
      .matcherino-stage-side{min-width:0}
      .matcherino-stage-team-name{display:flex;align-items:center;justify-content:space-between;gap:8px;margin:0 0 9px;padding:8px 10px;border:1px solid #344b64;border-radius:7px;background:#14253a;color:#e8f2ff}
      .matcherino-stage-team-name b{font-size:11px;overflow-wrap:anywhere}
      .matcherino-stage-team-name strong{font-size:16px;color:#b8d7fa}
      .matcherino-stage-team-name.winner{border-color:#4c9b75;background:rgba(38,116,78,.18)}
      .matcherino-stage-team-name.winner strong{color:#79e0a8}
      .matcherino-stage-side-content{display:grid;grid-template-columns:38px minmax(0,1fr);gap:7px;align-items:center}
      .matcherino-stage-side.team-b .matcherino-stage-side-content{grid-template-columns:minmax(0,1fr) 38px}
      .matcherino-stage-side.team-b .matcherino-stage-ban-stack{grid-column:2;grid-row:1}
      .matcherino-stage-side.team-b .matcherino-stage-picks{grid-column:1;grid-row:1}
      .matcherino-stage-ban-stack{display:flex;flex-direction:column;gap:7px;align-items:center}
      .matcherino-stage-ban{width:34px;height:34px;position:relative;overflow:hidden;border:1px solid #536174;border-radius:7px;background:#111b29;filter:grayscale(1);opacity:.72}
      .matcherino-stage-ban img{width:100%;height:100%;object-fit:cover}
      .matcherino-stage-ban span{display:grid;place-items:center;width:100%;height:100%;font-size:8px;font-weight:900;color:#aebdce}
      .matcherino-stage-picks{display:grid;grid-template-columns:minmax(0,1fr);gap:7px;min-width:0}
      .matcherino-stage-pick{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:5px;min-width:0;min-height:88px;padding:6px 4px;border:1px solid #354b64;border-radius:8px;background:linear-gradient(120deg,rgba(27,49,73,.96),rgba(14,27,43,.96))}
      .matcherino-stage-pick>img,.matcherino-stage-pick-placeholder{width:66px;height:66px;object-fit:contain;border-radius:7px;background:#0b1624}
      .matcherino-stage-pick>span{max-width:100%;font-size:9px;font-weight:900;color:#f2f6ff;overflow-wrap:anywhere;text-align:center}
      .matcherino-stage-pick>small{display:none}
      .matcherino-stage-pick-placeholder{display:grid;place-items:center;color:#8295aa;font-weight:900}
      .matcherino-stage-picks{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:5px;min-width:0}.matcherino-stage-pick{display:flex;align-items:center;justify-content:center;width:82px;min-height:0;padding:0;border:0;border-radius:0;background:transparent;box-shadow:none}.matcherino-stage-pick>img,.matcherino-stage-pick-placeholder{width:72px;height:72px;border:0;border-radius:0;background:transparent}.matcherino-stage-pick>span{display:none}
      .matcherino-stage{border:0;border-radius:0;background:transparent;box-shadow:none;padding:12px 4px}.matcherino-stage-team-name{border:0;border-bottom:1px solid rgba(135,170,204,.18);border-radius:0;background:transparent;padding:5px 2px}.matcherino-stage-ban{border:0;border-radius:0;background:transparent;filter:grayscale(1);opacity:.7}.matcherino-stage-map{border:0;border-radius:8px;box-shadow:none}
      .matcherino-stage-empty{padding:18px 7px;text-align:center;border:1px dashed #41556c;border-radius:8px;color:#93a9c1;font-size:9px}
      .matcherino-stage-map{position:relative;display:flex;flex-direction:column;align-items:center;justify-content:flex-end;gap:5px;min-width:0;min-height:290px;padding:8px 8px 12px;overflow:hidden;border:1px solid #52657d;border-radius:13px;background:#0c1828;box-shadow:0 8px 26px rgba(0,0,0,.3)}
      .matcherino-stage-map-image{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;opacity:.96}
      .matcherino-stage-map:after{content:"";position:absolute;inset:45% 0 0;background:linear-gradient(transparent,rgba(5,13,24,.94));pointer-events:none}
      .matcherino-stage-map>b,.matcherino-stage-map>small,.matcherino-stage-mode{position:relative;z-index:1}
      .matcherino-stage-map>b{font-size:12px;color:#fff;text-shadow:0 2px 4px #000;text-align:center}
      .matcherino-stage-map>small{font-size:8px;color:#d4e2f2;text-shadow:0 1px 3px #000}
      .matcherino-stage-mode{position:absolute;top:9px;left:9px;width:28px;height:28px;object-fit:contain;filter:drop-shadow(0 2px 3px #000)}
      .matcherino-stage-map-fallback{position:absolute;inset:0;display:grid;place-items:center;padding:12px;color:#d8e6f5;text-align:center;font-weight:900;background:linear-gradient(145deg,#244563,#101d2e)}
      .matcherino-match-extra{display:grid;grid-template-columns:minmax(0,1fr);gap:10px}
      .matcherino-match-extra .matcherino-game-reports{grid-column:1/-1}
      .matcherino-match-extra .matcherino-match-section{padding:11px}
      .matcherino-round-grid{grid-auto-columns:minmax(230px,260px);gap:18px;padding:8px 8px 16px;align-items:stretch;scroll-snap-type:x proximity}
      .matcherino-round{position:relative;justify-content:space-around;gap:12px;min-height:280px;padding:10px 9px;border:1px solid #344b64;background:linear-gradient(180deg,rgba(19,38,59,.82),rgba(8,18,31,.7));scroll-snap-align:start}
      .matcherino-round h5{position:sticky;top:0;z-index:2;padding:7px;margin:-2px -2px 3px;border-radius:5px;background:#152a41;font-size:10px}
      .matcherino-match{position:relative;margin:5px 0;padding:8px 9px;border:1px solid #31465d;border-radius:7px;background:#0e1d2e}
      .matcherino-match:after{content:"";position:absolute;right:-19px;top:50%;width:18px;border-top:1px solid #58718d;opacity:.8}
      .matcherino-round:last-child .matcherino-match:after{display:none}
      .matcherino-team-line{align-items:center;min-height:22px;font-size:9px}
      .matcherino-team-name-wrap{display:flex;align-items:center;gap:6px;min-width:0}
      .matcherino-team-avatar{width:19px;height:19px;flex:0 0 19px;object-fit:cover;border-radius:4px;background:#1a2b40}
      .matcherino-team-line>span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
      .matcherino-team-line.winner{color:#8be0ae}
      .matcherino-match small{font-size:8px}

      .matcherino-stage-map{padding-top:62px}
      .matcherino-stage-map-image{top:62px;height:calc(100% - 62px)}
      .matcherino-stage-map:after{inset:60% 0 0}
      .matcherino-stage-mode{top:70px}
      .matcherino-stage-map-fallback{top:62px}
      .matcherino-stage-map-score{position:absolute;z-index:3;top:8px;left:8px;right:8px;display:grid;grid-template-columns:minmax(0,1fr) auto minmax(0,1fr);align-items:center;gap:6px;padding:7px 8px;border:1px solid rgba(173,203,232,.4);border-radius:7px;background:rgba(7,17,29,.9);box-shadow:0 3px 12px rgba(0,0,0,.28)}
      .matcherino-stage-map-score span{min-width:0;font-size:8px;font-weight:900;color:#eaf3ff;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
      .matcherino-stage-map-score span:last-child{text-align:right}
      .matcherino-stage-map-score b{font-size:17px;font-weight:1000;color:#fff;white-space:nowrap}
      .matcherino-stage-team-logo{width:24px;height:24px;flex:0 0 24px;object-fit:contain;border-radius:5px;background:#0a1725}
      .matcherino-stage-team-name{justify-content:flex-start}
      .matcherino-stage-team-name b{flex:1;min-width:0}
      .matcherino-stage-status{margin-top:3px;color:#98aec7!important}
      .matcherino-match-extra{grid-template-columns:minmax(0,1fr)}
      .matcherino-match-extra .matcherino-game-reports{padding:0;border:0;background:transparent}
      .matcherino-stage-map:after{inset:40% 0 0}
      .matcherino-match-result-line{display:none}

      @media(max-width:760px){
        .matcherino-stage{grid-template-columns:minmax(0,1fr);gap:10px}
        .matcherino-stage-map{grid-row:1;min-height:230px;width:min(100%,260px);justify-self:center}
        .matcherino-stage-side-content{grid-template-columns:34px minmax(0,1fr)}
        .matcherino-stage-side.team-b .matcherino-stage-side-content{grid-template-columns:minmax(0,1fr) 34px}
        .matcherino-stage-picks{grid-template-columns:repeat(3,minmax(0,1fr))}
        .matcherino-stage-pick{min-height:82px;padding:5px 3px}
        .matcherino-stage-pick>img,.matcherino-stage-pick-placeholder{width:58px;height:58px}
        .matcherino-stage-pick>span{font-size:8px}
        .matcherino-match-extra{grid-template-columns:1fr}
      }
    `;
    style.textContent += `
      .matcherino-stage{grid-template-columns:minmax(0,1fr) minmax(280px, min(38vw,440px)) minmax(0,1fr);gap:8px}
      .matcherino-stage-map{min-height:390px;max-width:440px;width:100%;justify-self:center;padding-top:74px}
      .matcherino-stage-map-image{top:74px;height:calc(100% - 74px)}
      .matcherino-stage-map-fallback{top:74px}
      .matcherino-stage-mode{top:82px}
      .matcherino-stage-pick{width:100px;min-height:100px}
      .matcherino-stage-pick>img,.matcherino-stage-pick-placeholder{width:92px;height:92px}
      .matcherino-stage-pick>span{display:block;font-size:9px;color:#dce8f6;text-align:center}
      .matcherino-stage-ban-stack{gap:5px}
      .matcherino-stage-ban{width:44px;height:44px;border-radius:7px}
      .matcherino-stage-side-content{grid-template-columns:48px minmax(0,1fr);gap:5px}
      .matcherino-stage-side.team-b .matcherino-stage-side-content{grid-template-columns:minmax(0,1fr) 48px}
      .matcherino-map-navigation{position:absolute;z-index:5;top:42px;left:9px;right:9px;display:flex;align-items:center;justify-content:space-between;gap:8px;color:#e4f0ff}
      .matcherino-map-navigation button{width:38px;height:44px;border:1px solid rgba(164,201,235,.7);border-radius:8px;background:rgba(5,16,29,.9);color:#fff;font-size:29px;line-height:1;font-weight:900;cursor:pointer}
      .matcherino-map-navigation button:disabled{opacity:.3;cursor:default}
      .matcherino-map-navigation b,.matcherino-map-navigation>span{padding:5px 8px;border-radius:5px;background:rgba(5,16,29,.78);font-size:9px;letter-spacing:.08em}
      .matcherino-stage-map-score{top:7px;left:7px;right:7px}
      @media(max-width:760px){
        .matcherino-stage{grid-template-columns:minmax(0,1fr);gap:10px}
        .matcherino-stage-map{grid-row:1;width:min(100%,390px);max-width:390px;min-height:320px}
        .matcherino-stage-map-image{top:74px;height:calc(100% - 74px)}
        .matcherino-stage-picks{display:flex;flex-flow:row wrap;justify-content:center;gap:7px}
        .matcherino-stage-pick{width:78px}
        .matcherino-stage-pick>img,.matcherino-stage-pick-placeholder{width:66px;height:66px}
        .matcherino-stage-ban{width:36px;height:36px}
      }
    `;
    document.head.appendChild(style);
  }

  function matcherinoAssetUrl(path) {
    const script = Array.from(document.scripts).find(function (item) {
      return /(?:^|\/)matcherino\.js(?:\?|$)/.test(item.src || '');
    });
    const base = script && script.src ? script.src : new URL('./', window.location.href).href;
    return new URL(String(path || '').replace(/^\/+/, ''), base).href;
  }

  async function fetchMatcherinoJson(path) {
    const url = new URL(matcherinoAssetUrl(path));
    url.searchParams.set('v', window.__BSC_MATCHERINO_CACHE_VERSION || '20261212-v9');
    const response = await fetch(url.href, {
      method: 'GET',
      cache: 'no-store',
      credentials: 'same-origin',
      headers: { 'Accept': 'application/json' }
    });
    if (!response.ok) {
      const error = new Error('HTTP ' + response.status + ' ao ler ' + url.pathname);
      error.status = response.status;
      error.url = url.href;
      throw error;
    }
    const contentType = response.headers.get('content-type') || '';
    if (contentType.indexOf('json') === -1) {
      throw new Error('A resposta de ' + url.pathname + ' não é JSON (Content-Type: ' + contentType + ').');
    }
    return response.json();
  }

  async function loadEvents() {
    const results = await Promise.all([
      fetchMatcherinoJson('data/api/matcherino_brackets.json'),
      fetchMatcherinoJson('data/api/matcherino_catalogs.json')
    ]);
    const bracketData = results[0] || {};
    matcherinoCatalogs = results[1] || matcherinoCatalogs;
    matcherinoRegionCounts = bracketData.region_counts || {};

    const events = Array.isArray(bracketData.tournaments) ? bracketData.tournaments : [];
    window.BSC_MATCHERINO_BANS = Array.isArray(bracketData.bans) ? bracketData.bans : [];
    window.BSC_MATCHERINO_MATCHES = Array.isArray(bracketData.match_index) ? bracketData.match_index : [];
    window.BSC_MATCHERINO_TOURNAMENTS = events;
    window.BSC_MATCHERINO_CATALOGS = matcherinoCatalogs;
    window.dispatchEvent(new CustomEvent('bscinfos:matcherino-brackets-ready', {
      detail: { tournaments: events.length, bans: window.BSC_MATCHERINO_BANS.length }
    }));
    return {
      updated_at: bracketData.updated_at || '',
      region_counts: matcherinoRegionCounts,
      current_discovered: Number(bracketData.total_tournaments || events.length),
      events: events
    };
  }

  async function loadTournamentDetail(event) {
    const id = String(event && event.id || '').trim();
    if (!/^\d+$/.test(id)) throw new Error('Identificador do torneio inválido: ' + id);
    if (matcherinoDetailCache.has(id)) return matcherinoDetailCache.get(id);

    const detailUrl = String(event.detail_url || ('data/api/matcherino_bracket_details/' + id + '.json')).replace(/^(?:\.\/|\/)?api\//, 'data/api/');
    const pending = fetchMatcherinoJson(detailUrl).then(function (detail) {
      if (!detail || (detail.id != null && String(detail.id) !== id)) {
        throw new Error('O arquivo de detalhes não corresponde ao torneio ' + id + '.');
      }
      const merged = Object.assign({}, event, detail);
      if (!Array.isArray(merged.brackets)) merged.brackets = [];
      if (!Array.isArray(merged.matches)) merged.matches = [];
      return merged;
    }).catch(function (error) {
      matcherinoDetailCache.delete(id);
      console.error('[MATCHERINO] Falha ao abrir torneio', id, error);
      throw error;
    });
    matcherinoDetailCache.set(id, pending);
    return pending;
  }

function hasPrizeOrPin(event) {
    if (!event) return false;
    if (event.has_reward === true) return true;
    const amount = [
      event.prize_pool, event.prize_pool_balance, event.balance,
      event.totalGoldRewardPayout, event.totalCashRewardPayout
    ].some(function (value) {
      const parsed = Number(value);
      return Number.isFinite(parsed) && parsed > 0;
    });
    if (amount) return true;
    const rewardText = [
      event.prize_pool_label, event.reward_label, event.rewardLabel,
      event.reward, event.rewards, event.reward_description,
      event.rewardDescription, event.pin_reward, event.pinReward
    ].map(function (value) {
      if (Array.isArray(value)) return value.join(" ");
      if (value && typeof value === "object") return JSON.stringify(value);
      return String(value || "");
    }).join(" ").replace(/<[^>]*>/g, " ");
    return /\b(?:prize|reward|pin|pins|premiação|premio|recompensa)\b/i.test(rewardText);
  }

  function isSilverGoldTournament(event) {
    const tier = String(event && (event.tier || event.supercellTier) || "")
      .trim().toLowerCase();
    return ["silver", "gold", "prata", "ouro"].includes(tier);
  }

  function hasPublishedBracket(event) {
    if (!event || event.has_bracket !== true) return false;
    if (event.published === false || event.bracket_published === false) return false;
    // O endpoint público de eventos frequentemente omite bracketStatus mesmo
    // quando a bracket foi retornada pelo endpoint /brackets. Nesse caso,
    // has_bracket=true já confirma que o sincronizador encontrou e armazenou
    // a bracket; não devemos ocultar o torneio por status ausente.
    const status = String(event.bracket_status || '').toLowerCase().replace(/[_ ]/g, '-');
    if (!status) return true;
    return ['ready', 'in-progress', 'completed', 'published', 'live', 'finished'].includes(status);
  }

  function isEligibleTournament(event) {
    // Inclui todos os eventos Silver/Gold e qualquer evento com recompensa explícita.
    // Eventos sem tier e sem prêmio/recompensa não entram nos dados competitivos.
    return isSilverGoldTournament(event) || hasPrizeOrPin(event);
  }

  function hasIndividualPlayerStats(event) {
    const counts = event && event.counts || {};
    if (event && event.has_player_stats === true) return true;
    if (counts.player_stats != null || counts.player_stats_games != null) {
      return Number(counts.player_stats || counts.player_stats_games || 0) > 0;
    }
    // Compatibilidade com índices publicados antes da métrica individual:
    // games reportados indicam que há relatório para validar até a próxima sincronização.
    return Number(counts.reported_games || 0) > 0;
  }

  function regionMatches(event) {
    const selected = matcherinoSelectedRegion || REGION;
    if (selected === 'ALL') return true;
    return String(event.region_code || 'ALL').toUpperCase() === selected;
  }

function renderDetail(event) {
    const detail = $('matcherino-public-detail');
    if (!detail) return;
    const rawBrackets = Array.isArray(event.brackets) && event.brackets.length
      ? event.brackets : [];
    const allMatches = Array.isArray(event.matches) ? event.matches : [];
    const allRounds = Array.isArray(event.rounds) ? event.rounds : [];
    const brackets = rawBrackets.length
      ? rawBrackets.map(function (bracket, index) {
          const bracketId = String(bracket.bracket_id || bracket.id || index + 1);
          let matches = Array.isArray(bracket.matches) && bracket.matches.length
            ? bracket.matches
            : (rawBrackets.length === 1 ? allMatches : allMatches.filter(function (match) {
                return String(match.bracket_id || match.bracketId || match.bracket_number || '') === bracketId;
              }));
          if (!matches.length && index === 0 && allMatches.length) matches = allMatches;
          let rounds = Array.isArray(bracket.rounds) && bracket.rounds.length
            ? bracket.rounds
            : (rawBrackets.length === 1 ? allRounds : allRounds.filter(function (round) {
                return String(round.bracket_id || round.bracketId || '') === bracketId;
              }));
          if (!rounds.length && index === 0 && allRounds.length) rounds = allRounds;
          return Object.assign({}, bracket, { matches: matches, rounds: rounds });
        })
      : [{ bracket_id: 'principal', rounds: allRounds, matches: allMatches }];

    function brawlerName(value) {
      if (value && typeof value === 'object') return value.name || value.id || '';
      const found = matcherinoCatalogs.brawlers.find(function (item) { return String(item.id) === String(value); });
      return found ? found.name : String(value == null ? '' : value);
    }
    function listBans(values) {
      const list = Array.isArray(values) ? values : [];
      if (!list.length) return '<span class="matcherino-muted">Sem bans publicados</span>';
      return '<div class="matcherino-chip-list">' + list.map(function (item) {
        return '<span class="matcherino-chip">' + esc(brawlerName(item)) + '</span>';
      }).join('') + '</div>';
    }
    function playerHistory(player, match) {
      const rawTag = String(player && (player.player_tag || player.tag) || '').trim().toUpperCase();
      const tag = rawTag.replace(/[^A-Z0-9]/g, '');
      if (!tag) return null;
      if (matcherinoPlayerHistoryCache.has(tag)) return matcherinoPlayerHistoryCache.get(tag);
      // Detalhes de jogador também obedecem ao recorte global; não usar o histórico total.
      const rows = Array.isArray(window.dadosRawFiltradosAvancados) ? window.dadosRawFiltradosAvancados : [];
      const playerRows = rows.filter(function (row) {
        const rowTag = String(row && (row.player_tag || row.tag) || '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
        return rowTag === tag;
      });
      const games = new Map();
      const picks = new Map();
      playerRows.forEach(function (row) {
        const id = String(row.id_partida || row.battle_id || '');
        if (id) {
          const existing = games.get(id) || { wins: 0, row: row };
          if (Number(row.win) === 1) existing.wins = 1;
          if (!existing.row || String(row.data_adicao || '') > String(existing.row.data_adicao || '')) existing.row = row;
          games.set(id, existing);
        }
        const pick = String(row.pick || '').trim();
        if (pick) picks.set(pick, (picks.get(pick) || 0) + 1);
      });
      const total = games.size;
      const wins = Array.from(games.values()).filter(function (game) { return game.wins === 1; }).length;
      const favorite = Array.from(picks.entries()).sort(function (a, b) { return b[1] - a[1]; })[0] || null;
      const battleId = String(match && match.brawl_stars_match_id || '');
      const exact = battleId ? playerRows.filter(function (row) {
        return String(row.id_partida || row.battle_id || '') === battleId;
      }) : [];
      const result = {
        total: total,
        wins: wins,
        winRate: total ? (wins / total * 100) : 0,
        favorite: favorite ? favorite[0] : '',
        favoriteCount: favorite ? favorite[1] : 0,
        exactMatch: exact.length > 0,
        latest: Array.from(games.values()).map(function (game) { return game.row; })
          .sort(function (a, b) { return String(b.data_adicao || '').localeCompare(String(a.data_adicao || '')); })[0] || null
      };
      matcherinoPlayerHistoryCache.set(tag, result);
      return result;
    }

    function listPlayers(values, match) {
      const list = Array.isArray(values) ? values : [];
      if (!list.length) return '<span class="matcherino-muted">Jogadores não publicados</span>';
      return '<div class="matcherino-player-list">' + list.map(function (player) {
        const stats = playerHistory(player, match);
        const history = stats && stats.total
          ? '<small class="matcherino-player-history">BSCinfos: ' + stats.total + ' partidas · ' +
            stats.wins + ' vitórias · ' + stats.winRate.toFixed(1) + '% WR' +
            (stats.favorite ? ' · Mais usado: ' + esc(stats.favorite) + ' (' + stats.favoriteCount + ')' : '') +
            (stats.exactMatch ? ' · participou desta partida' : '') + '</small>'
          : '<small class="matcherino-player-history matcherino-muted">Sem histórico associado no BSCinfos</small>';
        return '<div class="matcherino-player">' +
          (player.avatar ? '<img src="' + esc(player.avatar) + '" alt="" loading="lazy" onerror="this.onerror=null;this.style.display=\'none\'">' : '') +
          '<b>' + esc(player.name || (stats && stats.latest && stats.latest.player_name) || 'Jogador') + '</b><small>' +
          esc(player.player_tag || 'Tag não publicada') +
          (player.captain ? ' · Capitão' : '') +
          (player.character && player.character.name ? ' · ' + esc(player.character.name) : '') +
          '</small>' + history + '</div>';
      }).join('') + '</div>';
    }
    function renderGameReport(game, match, index) {
      const properties = game && game.properties && typeof game.properties === 'object' ? game.properties : {};
      const sides = Array.isArray(properties.teams) ? properties.teams : [];
      const rosterNames = new Map();
      function cleanTag(value) { return String(value || '').trim().toUpperCase().replace(/[^A-Z0-9]/g, ''); }
      (Array.isArray(match.players) ? match.players : []).forEach(function (player) {
        const tag = cleanTag(player.player_tag || player.tag);
        if (tag) rosterNames.set(tag, player.name || tag);
      });
      [match.team_a, match.team_b].forEach(function (team) {
        (team && Array.isArray(team.players) ? team.players : []).forEach(function (player) {
          const tag = cleanTag(player.player_tag || player.tag);
          if (tag && !rosterNames.has(tag)) rosterNames.set(tag, player.name || tag);
        });
      });
      const metricLabels = {
        kills: 'K', deaths: 'D', damageDealt: 'Dano causado', healingDone: 'Cura',
        maxKillStreak: 'Sequência', averageLatency: 'Latência', damageReceived: 'Dano recebido',
        superUsedCount: 'Supers', gadgetUsedCount: 'Gadgets', bountyStarsGained: 'Estrelas +',
        bountyStarsLost: 'Estrelas −', gemGrabGemsCollected: 'Gemas', gemGrabGemsLost: 'Gemas perdidas',
        brawlBallGoalsScored: 'Gols', brawlBallShotsOnGoal: 'Chutes', brawlBallShotsSaved: 'Defesas',
        siegeBoltsCollected: 'Parafusos', siegeDamageToRobot: 'Dano no robô',
        totalDamageToSafe: 'Dano no cofre', objectivesStolen: 'Objetivos roubados',
        healingDoneToTeamMates: 'Cura aliados', dps: 'DPS', damagePerSecond: 'DPS',
        score: 'Pontuação', trophies: 'Troféus'
      };
      const sideNames = [match.team_a && match.team_a.name || 'Equipe A', match.team_b && match.team_b.name || 'Equipe B'];
      const durationRaw = properties.duration || properties.durationMs || properties.gameDuration || game.duration || game.duration_ms;
      const durationSeconds = Number(durationRaw) > 1000 ? Number(durationRaw) / 1000 : Number(durationRaw);
      const teamBlocks = sides.map(function (side, sideIndex) {
        const players = Array.isArray(side.players) ? side.players : [];
        const playerRows = players.map(function (player) {
          const tag = String(player.tag || player.player_tag || player.playerTag || '').trim().toUpperCase();
          const name = rosterNames.get(cleanTag(tag)) || player.name || tag || 'Jogador';
          const brawler = player.brawler || player.character || player.pickedBrawler || {};
          const brawlerImage = brawler.image
            ? '<img class="matcherino-game-brawler" src="' + esc(brawler.image) + '" alt="" loading="lazy" onerror="this.onerror=null;this.style.display=\'none\'">'
            : '';
          const stats = player.statistics && typeof player.statistics === 'object' ? player.statistics :
            player.stats && typeof player.stats === 'object' ? player.stats :
            player.playerStats && typeof player.playerStats === 'object' ? player.playerStats : {};
          const dps = stats.dps != null ? stats.dps : stats.damagePerSecond != null ? stats.damagePerSecond :
            (stats.damageDealt != null && durationSeconds > 0 ? Number(stats.damageDealt) / durationSeconds : null);
          const statValues = Object.assign({}, stats);
          if (dps != null && Number.isFinite(Number(dps))) statValues.dps = Number(dps);
          const visibleKeys = ['kills','deaths','damageDealt','dps','healingDone','maxKillStreak'];
          const primary = visibleKeys.filter(function (key) { return statValues[key] != null; }).map(function (key) {
            const numeric = Number(statValues[key]);
            const shown = Number.isFinite(numeric) ? numeric.toLocaleString('pt-BR', { maximumFractionDigits: key === 'dps' ? 1 : 0 }) : statValues[key];
            return '<span><small>' + esc(metricLabels[key] || key) + '</small><b>' + esc(shown) + '</b></span>';
          }).join('');
          const allStats = Object.keys(statValues).filter(function (key) {
            return statValues[key] !== null && statValues[key] !== undefined && typeof statValues[key] !== 'object';
          }).map(function (key) {
            const value = statValues[key], numeric = Number(value);
            const shown = typeof value === 'boolean' ? (value ? 'Sim' : 'Não') :
              (String(value).trim() !== '' && Number.isFinite(numeric) ? numeric.toLocaleString('pt-BR', { maximumFractionDigits: 1 }) : value);
            return '<span class="matcherino-stat-item"><small>' + esc(metricLabels[key] || key) + '</small><b>' + esc(shown) + '</b></span>';
          }).join('');
          const extras = allStats ? '<details class="matcherino-player-all-stats"><summary>Ver todas as estatísticas</summary><div>' + allStats + '</div></details>' : '';
          return '<div class="matcherino-game-player">' + brawlerImage +
            '<div class="matcherino-game-player-main"><b>' + esc(name) + '</b><small>' +
            esc(tag || 'Tag não publicada') + (brawler.name ? ' · ' + esc(brawler.name) : '') + '</small>' +
            (primary ? '<div class="matcherino-game-player-metrics">' + primary + '</div>' : '') + extras + '</div></div>';
        }).join('');
        const score = side.score == null ? '—' : side.score;
        return '<section class="matcherino-game-team"><h6>' + esc(sideNames[sideIndex] || ('Equipe ' + (sideIndex + 1))) +
          ' <b>' + esc(score) + '</b></h6>' + (playerRows || '<span class="matcherino-muted">Dados individuais não publicados</span>') + '</section>';
      }).join('');
      const location = properties.location || {};
      const mode = location.gameMode || location.mode || match.mode || '';
      const map = location.name || game.map || match.map || 'Mapa não informado';
      const gameNumber = game.game_number || index + 1;
      const setNumber = game.set_number ? ' · Série ' + game.set_number : '';
      return '<details class="matcherino-game-report"><summary>Jogo ' + esc(gameNumber) + setNumber + ' · ' +
        esc(map) + (mode ? ' · ' + esc(mode) : '') + ' · ' + esc(game.score_a == null ? '—' : game.score_a) +
        ' × ' + esc(game.score_b == null ? '—' : game.score_b) + '</summary><div class="matcherino-game-report-body">' +
        (teamBlocks || '<span class="matcherino-muted">O Matcherino não publicou estatísticas individuais para este jogo.</span>') +
        (game.created_at ? '<small class="matcherino-muted">Registrado: ' + esc(formatDateValue(game.created_at)) + '</small>' : '') +
        '</div></details>';
    }

    function detailForMatch(match, selectedGameIndex) {
      const a = match.team_a || {}, b = match.team_b || {};
      const games = Array.isArray(match.games) ? match.games : [];
      const picks = match.picks || {};
      const selected = picks.selected || [];
      const realtime = picks.realtime || {};
      const matchBans = match.bans || {};
      // Agrupa os games pelo mapa (e modo): a navegação mostra apenas mapas
      // diferentes, enquanto MATCH STATS soma todos os games daquele mapa.
      const mapGroups = [];
      const mapGroupKeys = new Map();
      games.forEach(function (game, index) {
        const props = game && game.properties && typeof game.properties === 'object' ? game.properties : {};
        const loc = props.location || {};
        const name = String(loc.name || game.map || match.map || 'Mapa não informado').trim();
        const mode = String(loc.gameMode || loc.mode || game.mode || match.mode || '').trim();
        const key = (name.normalize ? name.normalize('NFD').replace(/[\u0300-\u036f]/g, '') : name)
          .toLowerCase().replace(/[^a-z0-9]+/g, '');
        if (!mapGroupKeys.has(key)) {
          const group = { map: name, mode: mode, games: [], indices: [] };
          mapGroupKeys.set(key, group);
          mapGroups.push(group);
        }
        mapGroupKeys.get(key).games.push(game);
        mapGroupKeys.get(key).indices.push(index);
      });
      const safeIndex = mapGroups.length ? Math.max(0, Math.min(mapGroups.length - 1, Number(selectedGameIndex) || 0)) : 0;
      const currentGroup = mapGroups[safeIndex] || { map: match.map || 'Mapa não informado', mode: match.mode || '', games: [], indices: [] };
      const currentGame = currentGroup.games[0] || null;
      const properties = currentGame && currentGame.properties && typeof currentGame.properties === 'object' ? currentGame.properties : {};
      const reportTeams = Array.isArray(properties.teams) ? properties.teams : [];
      const location = properties.location || {};
      const mapName = currentGroup.map || location.name || (currentGame && currentGame.map) || match.map || 'Mapa não informado';
      const modeName = currentGroup.mode || location.gameMode || location.mode || (currentGame && currentGame.mode) || match.mode || '';
      const gameStatus = currentGroup.games.length > 1
        ? currentGroup.games.length + ' games neste mapa'
        : (currentGame ? (currentGame.status || match.status || 'Relatório publicado') : (match.status || 'Status não informado'));

      function brawlerNameForPlayer(player) {
        if (typeof player === 'string') return player.trim();
        const brawler = player && (player.brawler || player.character || player.pickedBrawler);
        return (typeof brawler === 'string' ? brawler : brawler && (brawler.name || brawler.id)) ||
          player && (player.brawlerName || player.characterName || player.brawlerId || player.pick) || '';
      }
      function assetBrawler(player) {
        const brawler = player && (player.brawler || player.character || player.pickedBrawler) || {};
        const name = brawlerNameForPlayer(player);
        const fromCatalog = window.BSC_ASSETS && name ? window.BSC_ASSETS.brawler(name) : null;
        return (typeof brawler === 'object' && (brawler.image || brawler.icon)) ||
          player && (player.brawlerImage || player.brawler_image) || (fromCatalog && fromCatalog.img) ||
          (window.BSC_ASSETS && name && typeof window.BSC_ASSETS.pin === 'function' ? window.BSC_ASSETS.pin(name) : '');
      }
      function renderPortrait(player) {
        const brawler = brawlerNameForPlayer(player);
        const playerName = player && typeof player === 'object'
          ? String(player.player_name || player.playerName || player.name || player.nick || player.tag || player.player_tag || '').trim()
          : '';
        const image = assetBrawler(player);
        return '<div class="matcherino-stage-pick" title="' + esc((playerName ? playerName + ' · ' : '') + (brawler || 'Brawler')) + '">' +
          (image ? '<img src="' + esc(image) + '" alt="' + esc(brawler || 'Brawler') + '" loading="lazy" onerror="this.onerror=null;this.style.visibility=\'hidden\'">' :
            '<div class="matcherino-stage-pick-placeholder">?</div>') +
          (playerName ? '<span>' + esc(playerName) + '</span>' : '') + '</div>';
      }
      function sideSource(source, index) {
        const keys = index === 0 ? ['team_a', 'teamA', 'blue', 'a', '0'] : ['team_b', 'teamB', 'red', 'b', '1'];
        if (Array.isArray(source)) return source[index] || {};
        if (source && typeof source === 'object') {
          for (const key of keys) if (source[key] != null) return source[key];
        }
        return {};
      }
      function sidePicks(index) {
        const reportSide = reportTeams[index] || {};
        let players = Array.isArray(reportSide.players) ? reportSide.players : [];
        if (!players.length) {
          const selectedSide = sideSource(selected, index);
          const realtimeSide = sideSource(realtime, index);
          const pickSide = selectedSide.players || selectedSide.brawlers || realtimeSide.players || realtimeSide.brawlers || [];
          players = Array.isArray(pickSide) ? pickSide : [];
        }
        return players.length
          ? players.slice(0, 3).map(renderPortrait).join('')
          : '<div class="matcherino-stage-empty">Picks não publicados neste mapa</div>';
      }
      function sideBans(index) {
        const reportSide = reportTeams[index] || {};
        if (Array.isArray(reportSide.bans) && reportSide.bans.length) return reportSide.bans;
        const selectedSide = sideSource(selected, index);
        if (Array.isArray(selectedSide.bans) && selectedSide.bans.length) return selectedSide.bans;
        const key = index === 0 ? 'team_a' : 'team_b';
        return Array.isArray(matchBans[key]) ? matchBans[key] : [];
      }
      function renderBanStack(values) {
        const list = Array.isArray(values) ? values : [];
        if (!list.length) return '<span class="matcherino-stage-no-bans">Sem bans</span>';
        return list.map(function (item) {
          const name = brawlerNameForPlayer(item);
          const image = item && typeof item === 'object' ? (item.image || '') : '';
          const catalog = window.BSC_ASSETS && name ? window.BSC_ASSETS.brawler(name) : null;
          const src = image || (catalog && catalog.img) || (window.BSC_ASSETS && name && window.BSC_ASSETS.pin ? window.BSC_ASSETS.pin(name) : '');
          return '<div class="matcherino-stage-ban" title="' + esc(name) + '">' +
            (src ? '<img src="' + esc(src) + '" alt="' + esc(name) + '" loading="lazy">' : '<span>' + esc(name.slice(0, 3)) + '</span>') +
            '</div>';
        }).join('');
      }
      function renderSide(side, selectedIndex, sideClass) {
        const team = side || {};
        const reportSide = reportTeams[selectedIndex] || {};
        const winnerId = String(match.winner || match.winner_id || match.winner_entrant_id ||
          seriesWinnerId ||
          (currentGame && currentGame.winner != null ? currentGame.winner : '') || '');
        const winnerName = String(match.winner_name || '');
        const teamIds = [team.entrant_id, team.id, team.team_id].filter(Boolean).map(String);
        const winner = !!reportSide.isWinner || (!!winnerId && teamIds.indexOf(winnerId) >= 0) ||
          (!!winnerName && winnerName.toLowerCase() === String(team.name || '').toLowerCase());
        const teamLogo = matcherinoTeamLogo(team);
        const sideFinalScore = team.score;
        const score = sideFinalScore != null ? sideFinalScore :
          (currentGame ? (selectedIndex === 0 ? currentGame.score_a : currentGame.score_b) : null);
        return '<section class="matcherino-stage-side ' + sideClass + (winner ? ' is-match-winner' : '') + '">' +
          '<div class="matcherino-stage-team-name ' + (winner ? 'winner' : '') + '">' +
          '<img class="matcherino-stage-team-logo" src="' + esc(teamLogo) + '" alt="" loading="lazy" onerror="this.onerror=null;this.src=\'element/teams/unknow.png\'">' +
          '<b>' + esc(team.name || 'Equipe') + '</b><strong>' + esc(score == null ? '—' : score) + '</strong>' +
          (winner ? '<i class="matcherino-stage-winner-light" title="Vencedor da série" aria-label="Vencedor da série"></i>' : '') + '</div>' +
          '<div class="matcherino-stage-side-content"><div class="matcherino-stage-ban-stack">' + renderBanStack(sideBans(selectedIndex)) + '</div>' +
          '<div class="matcherino-stage-picks">' + sidePicks(selectedIndex) + '</div></div></section>';
      }
      const mapAsset = window.BSC_ASSETS && window.BSC_ASSETS.mapa(mapName);
      const modeAsset = window.BSC_ASSETS && window.BSC_ASSETS.modo(modeName);
      const mapImage = mapAsset && mapAsset.img ? mapAsset.img : '';
      const modeImage = modeAsset && modeAsset.img ? modeAsset.img : '';
      function statsGame(game, index) {
        const props = game && game.properties && typeof game.properties === 'object' ? game.properties : {};
        const sides = Array.isArray(props.teams) ? props.teams : [];
        const rosterNames = new Map();
        function cleanTag(value) { return String(value || '').trim().toUpperCase().replace(/[^A-Z0-9]/g, ''); }
        (Array.isArray(match.players) ? match.players : []).forEach(function (player) {
          const tag = cleanTag(player.player_tag || player.tag);
          if (tag) rosterNames.set(tag, player.name || tag);
        });
        [a, b].forEach(function (team) {
          (team && Array.isArray(team.players) ? team.players : []).forEach(function (player) {
            const tag = cleanTag(player.player_tag || player.tag);
            if (tag && !rosterNames.has(tag)) rosterNames.set(tag, player.name || tag);
          });
        });
        const teams = sides.map(function (side, sideIndex) {
          const source = [a, b][sideIndex] || {};
          const players = (Array.isArray(side.players) ? side.players : []).map(function (player) {
            const tag = player.tag || player.player_tag || player.playerTag || '';
            const brawler = player.brawler || player.character || {};
            return {
              name: rosterNames.get(cleanTag(tag)) || player.name || player.player_name || tag || 'Jogador',
              tag: tag, brawler: brawler,
              gadget: player.gadget || player.gadget_name || player.gadgetName || player.gadget_used || player.gadgetUsed || '',
              starPower: player.star_power || player.starPower || player.star_power_name || player.starPowerName || player.star_power_used || player.starPowerUsed || '',
              statistics: player.statistics || player.stats || player.playerStats || {},
            };
          });
          return {
            name: source.name || (sideIndex === 0 ? 'Equipe A' : 'Equipe B'),
            logo: matcherinoTeamLogo(source),
            score: side.score,
            players: players
          };
        });
        const gameLocation = props.location || {};
        return {
          gameNumber: game.game_number || index + 1,
          setNumber: game.set_number || '',
          map: gameLocation.name || game.map || mapName,
          mode: gameLocation.gameMode || gameLocation.mode || game.mode || modeName,
          duration: props.duration || props.durationMs || props.gameDuration || game.duration || game.duration_ms || 0,
          createdAt: game.created_at || '',
          teams: teams
        };
      }
      // O placar da série deve contar mapas/jogos vencidos, e não somar
      // os pontos internos de cada mapa (por exemplo, gols ou gems).
      const teamAIds=[a.entrant_id,a.id,a.team_id].filter(Boolean).map(String);
      const teamBIds=[b.entrant_id,b.id,b.team_id].filter(Boolean).map(String);
      let winsA=0,winsB=0,decidedGames=0;
      games.forEach(function(game){
        if(!game||typeof game!=='object')return;
        const winner=String(game.winner||game.winner_id||game.winner_entrant_id||'');
        let side='';
        if(winner==='A'||teamAIds.indexOf(winner)>=0||winner.toLowerCase()==String(a.name||'').toLowerCase())side='A';
        else if(winner==='B'||teamBIds.indexOf(winner)>=0||winner.toLowerCase()===String(b.name||'').toLowerCase())side='B';
        else{
          const sa=Number(game.score_a),sb=Number(game.score_b);
          if(Number.isFinite(sa)&&Number.isFinite(sb)&&sa!==sb)side=sa>sb?'A':'B';
        }
        if(side==='A'){winsA++;decidedGames++;}
        else if(side==='B'){winsB++;decidedGames++;}
      });
      const scoreA=decidedGames?winsA:(a.score!=null?a.score:null);
      const scoreB=decidedGames?winsB:(b.score!=null?b.score:null);
      const seriesWinnerId=scoreA!=null&&scoreB!=null&&Number(scoreA)!==Number(scoreB)
        ?(Number(scoreA)>Number(scoreB)?(a.entrant_id||a.id||a.team_id):(b.entrant_id||b.id||b.team_id)):'';

      const mapScore = '<div class="matcherino-stage-map-score"><span>' + esc(a.name || 'Equipe A') + '</span><b>' +
        esc(scoreA == null ? '—' : scoreA) + ' × ' + esc(scoreB == null ? '—' : scoreB) +
        '</b><span>' + esc(b.name || 'Equipe B') + '</span></div>';
      const mapNavigation = mapGroups.length > 1
        ? '<div class="matcherino-map-navigation"><button type="button" data-matcherino-map-step="-1" ' + (safeIndex <= 0 ? 'disabled' : '') + ' aria-label="Mapa anterior">‹</button><b>MAPA ' + (safeIndex + 1) + ' / ' + mapGroups.length + '</b><button type="button" data-matcherino-map-step="1" ' + (safeIndex >= mapGroups.length - 1 ? 'disabled' : '') + ' aria-label="Próximo mapa">›</button></div>'
        : '<div class="matcherino-map-navigation"><span>MAPA 1 / 1</span></div>';
      const mapCard = '<div class="matcherino-stage-map" data-selected-game-index="' + safeIndex + '">' + mapScore + mapNavigation +
        (modeImage ? '<img class="matcherino-stage-mode" src="' + esc(modeImage) + '" alt="" loading="lazy">' : '') +
        (mapImage ? '<img class="matcherino-stage-map-image" src="' + esc(mapImage) + '" alt="' + esc(mapName) + '" loading="lazy">' :
          '<div class="matcherino-stage-map-fallback">' + esc(mapName) + '</div>') +
        '<b>' + esc(mapName) + '</b><small>' + esc(modeName || 'Modo não informado') + '</small>' +
        '<small class="matcherino-stage-status">' + esc(gameStatus) + '</small></div>';
      const reports = currentGroup.games.length
        ? (window.BSC_MATCH_PAGE && typeof window.BSC_MATCH_PAGE.statsButtonMarkup === 'function'
          ? window.BSC_MATCH_PAGE.statsButtonMarkup(currentGroup.games.map(function (game, index) {
              return statsGame(game, currentGroup.indices[index] == null ? index : currentGroup.indices[index]);
            }))
          : currentGroup.games.map(function (game, index) {
              return renderGameReport(game, match, currentGroup.indices[index] == null ? index : currentGroup.indices[index]);
            }).join(''))
        : '<span class="matcherino-muted">Sem relatório individual publicado para esta partida.</span>';
      return '<div class="matcherino-match-visual">' +
        '<div class="matcherino-stage">' +
        renderSide(a, 0, 'team-a') + mapCard + renderSide(b, 1, 'team-b') +
        '</div>' +
        '<div class="matcherino-match-extra">' +
        '<section class="matcherino-match-section matcherino-game-reports">' + reports + '</section>' +
        '</div></div>';
    }

    function renderMatchDetailHost(host, match, gameIndex) {
      if (!host) return;
      host.__matcherinoCurrentMatch = match;
      host.innerHTML = detailForMatch(match, gameIndex);
      if (host.dataset.matcherinoMapNavBound === '1') return;
      host.dataset.matcherinoMapNavBound = '1';
      host.addEventListener('click', function (event) {
        const button = event.target && event.target.closest ? event.target.closest('[data-matcherino-map-step]') : null;
        if (!button || button.disabled) return;
        const currentMatch = host.__matcherinoCurrentMatch;
        const mapCard = host.querySelector('[data-selected-game-index]');
        const currentIndex = Number(mapCard && mapCard.getAttribute('data-selected-game-index') || 0);
        const nextIndex = currentIndex + Number(button.getAttribute('data-matcherino-map-step') || 0);
        const total = currentMatch && Array.isArray(currentMatch.games) ? (function () {
          const unique = new Set();
          currentMatch.games.forEach(function (game) {
            const props = game && game.properties && typeof game.properties === 'object' ? game.properties : {};
            const loc = props.location || {};
            const map = String(loc.name || game.map || currentMatch.map || 'Mapa não informado').trim();
            const mode = String(loc.gameMode || loc.mode || game.mode || currentMatch.mode || '').trim();
            const norm = function (value) { return value.normalize ? value.normalize('NFD').replace(/[\u0300-\u036f]/g, '') : value; };
            unique.add(norm(map).toLowerCase().replace(/[^a-z0-9]+/g, ''));
          });
          return unique.size;
        })() : 0;
        if (nextIndex < 0 || nextIndex >= total) return;
        renderMatchDetailHost(host, currentMatch, nextIndex);
      });
    }

    const matcherinoEntrantsById = new Map();
    brackets.forEach(function (bracket) {
      (Array.isArray(bracket.entrants) ? bracket.entrants : []).forEach(function (entrant) {
        if (entrant && entrant.id != null) matcherinoEntrantsById.set(String(entrant.id), entrant);
      });
    });
    function matcherinoTeamLogo(team) {
      team = team || {};
      const entrant = matcherinoEntrantsById.get(String(team.entrant_id || team.entrantId || '')) || {};
      const info = team.team || entrant.team || {};
      const candidate = info.avatar || info.logo || info.image || info.logo_url || info.logoUrl ||
        team.avatar || team.logo || team.image || team.logo_url || team.logoUrl ||
        entrant.avatar || entrant.logo || entrant.image || '';
      if (candidate) return candidate;
      const teamId = team.team_id || team.teamId || info.id || entrant.team_id || '';
      return teamId ? 'element/teams/' + String(teamId).replace(/[^a-z0-9_-]/gi, '') + '.png' : 'element/teams/unknow.png';
    }

    const roundBlocks = brackets.map(function (bracket, bracketIndex) {
      const matches = bracket.matches || [];
      const byRound = new Map();
      matches.forEach(function (match) {
        const number = String(match.round_number == null ? '—' : match.round_number);
        if (!byRound.has(number)) byRound.set(number, []);
        byRound.get(number).push(match);
      });
      const roundNumbers = (bracket.rounds || []).map(function (round) { return String(round.number); });
      const keys = roundNumbers.length ? roundNumbers : Array.from(byRound.keys()).sort(function (a,b) { return Number(a)-Number(b); });
      const cards = keys.map(function (roundNumber) {
        const items = byRound.get(roundNumber) || [];
        const matchCards = items.map(function (match) {
          const a=match.team_a||{}, b=match.team_b||{}, winner=String(match.winner||'');
          const winA=winner && winner===String(a.entrant_id||''), winB=winner && winner===String(b.entrant_id||'');
          function teamLine(team, isWinner) {
            const avatar = matcherinoTeamLogo(team);
            return '<span class="matcherino-team-line ' + (isWinner?'winner':'') + '">' +
              '<span class="matcherino-team-name-wrap">' +
              '<img class="matcherino-team-avatar" src="' + esc(avatar) + '" alt="" loading="lazy" onerror="this.onerror=null;this.src=\'element/teams/unknow.png\'">' +
              '<span>' + esc(team.name || 'A definir') + '</span></span><b>' +
              esc(team.score==null?'—':team.score) + '</b></span>';
          }
          return '<button type="button" class="matcherino-match" data-match-id="' + esc(match.id) +
            '" data-bracket-index="' + bracketIndex + '">' + teamLine(a,winA) + teamLine(b,winB) +
            '<small>' + esc(match.status||'Aguardando') + (match.is_bye?' · BYE':'') +
            (match.games && match.games.length ? ' · ' + match.games.length + ' games' : '') + '</small></button>';
        }).join('');
        return '<section class="matcherino-round"><h5>RODADA ' + esc(roundNumber) +
          ' <span style="float:right;opacity:.7">' + items.length + ' confrontos</span></h5>' +
          (matchCards || '<span class="matcherino-muted">Sem confrontos nesta rodada.</span>') + '</section>';
      }).join('');
      return '<div class="matcherino-bracket-heading"><b>' + esc(bracket.title || event.title || 'Bracket') +
        '</b><small>' + esc(bracket.bracket_kind || event.bracket_kind || '') + '</small></div>' +
        '<div class="matcherino-round-grid">' + cards + '</div>';
    }).join('');

    const logo = event.logo_url || event.thumbnail_url || event.background_url || 'element/matcherino.png';
    const link = event.url || ('https://matcherino.com/tournaments/' + event.id);
    const fields = [
      ['Região', (event.region_code || 'ALL') + ' · ' + (event.region || '')],
      ['Data', formatDateValue(event.start_at || event.date)],
      ['Status', event.status || 'Não informado'],
      ['Formato', event.format || event.bracket_kind || 'Não informado'],
      ['Participantes', event.bracket_entrants || (event.counts || {}).entrants || '—']
    ];
    detail.innerHTML = '<div class="matcherino-detail"><div class="matcherino-detail-top">' +
      '<div class="matcherino-detail-title"><img src="' + esc(logo) + '" alt="" onerror="this.onerror=null;this.src=\'element/matcherino.png\'">' +
      '<div><span class="matcherino-public-pill">TORNEIO MATCHERINO</span><h3>' + esc(event.title || 'Torneio') +
      '</h3><a href="' + esc(link) + '" target="_blank" rel="noopener noreferrer">Abrir página original ↗</a></div></div>' +
      '<button type="button" class="matcherino-detail-back" id="matcherino-detail-back">VOLTAR À LISTA</button></div>' +
      '<div class="matcherino-event-overview">' + fields.map(function (item) {
        return '<div><small>' + esc(item[0]) + '</small><b>' + esc(item[1]) + '</b></div>';
      }).join('') + '</div>' +
      (event.rules ? '<section class="matcherino-detail-section"><h4>Regras</h4><p>' + esc(clean(event.rules)) + '</p></section>' : '') +
      (event.description ? '<section class="matcherino-detail-section"><h4>Sobre o torneio</h4><p>' + esc(clean(event.description)) + '</p></section>' : '') +
      '<div class="matcherino-bracket-heading"><b>BRACKET E CONFRONTOS</b></div>' + roundBlocks +
      '<div class="matcherino-match-detail" id="matcherino-selected-match"></div></div>';

    detail.querySelectorAll('[data-match-id]').forEach(function (button) {
      button.addEventListener('click', function () {
        const bracket = brackets[Number(button.dataset.bracketIndex)] || {};
        const match = (bracket.matches || []).find(function (item) { return String(item.id) === String(button.dataset.matchId); });
        const host = $('matcherino-selected-match');
        if (!match) return;
        detail.querySelectorAll('.matcherino-match').forEach(function (item) { item.classList.toggle('active', item === button); });
        const teamA = match.team_a || {}, teamB = match.team_b || {};
        if (window.BSC_MATCH_PAGE && typeof window.BSC_MATCH_PAGE.open === 'function') {
          const page = window.BSC_MATCH_PAGE.open({
            title: (teamA.name || 'Equipe A') + ' × ' + (teamB.name || 'Equipe B'),
            subtitle: (event.title || 'MATCHERINO') + ' · RODADA ' + String(match.round_number == null ? '—' : match.round_number)
          });
          renderMatchDetailHost(page.content, match, 0);
        } else if (host) {
          renderMatchDetailHost(host, match, 0);
          host.classList.add('active');
        }
      });
    });
    $('matcherino-detail-back').addEventListener('click', function () {
      detail.innerHTML = '';
      document.querySelectorAll('.matcherino-public-card').forEach(function (card) { card.classList.remove('active'); });
    });
  }

function renderEvents(events) {
    const panel = $('matcherino-public-panel');
    if (!panel) return;
    const eligible = (events || []).filter(isEligibleTournament);
    const regionEligible = eligible.filter(regionMatches);
    const visible = regionEligible.filter(function (event) {
      if (matcherinoStatsFilter === 'with') return hasIndividualPlayerStats(event);
      if (matcherinoStatsFilter === 'without') return !hasIndividualPlayerStats(event);
      return true;
    });
    const withStatsCount = regionEligible.filter(hasIndividualPlayerStats).length;
    const withoutStatsCount = regionEligible.length - withStatsCount;
    const updated = window.__BSC_MATCHERINO_UPDATED || '';
    const hasChina = eligible.some(function (event) { return String(event.region_code || '').toUpperCase() === 'CN'; });
    const visibleRegionOrder = REGION_ORDER.filter(function (code) { return code !== 'CN' || hasChina; });
    const regionChoices = REGION === 'ALL' ? ['ALL'].concat(visibleRegionOrder) : [REGION];
    const tabs = regionChoices.map(function (code) {
      const count = code === 'ALL' ? eligible.length :
        eligible.filter(function (event) { return String(event.region_code || '').toUpperCase() === code; }).length;
      return '<button type="button" class="matcherino-region-tab ' +
        (matcherinoSelectedRegion === code ? 'active' : '') + '" data-region="' + code + '">' +
        (code === 'ALL' ? 'TODAS' : code) + ' <small>' + count + '</small></button>';
    }).join('');

    const cards = visible.length ? visible.map(function (event) {
      const counts = event.counts || {};
      const matches = Number(counts.played_matches || counts.completed_matches || 0);
      const logo = event.logo_url || event.thumbnail_url || event.background_url || 'element/matcherino.png';
      const link = event.url || ('https://matcherino.com/tournaments/' + event.id);
      return '<article class="matcherino-event-card"><button type="button" class="matcherino-public-card" data-event-id="' +
        esc(event.id) + '"><img class="matcherino-event-logo" src="' + esc(logo) +
        '" alt="" loading="lazy" onerror="this.onerror=null;this.src=\'element/matcherino.png\'">' +
        '<span class="matcherino-event-copy"><strong>' + esc(event.title || 'Torneio Matcherino') +
        '</strong><small>' + esc(event.status || 'Status não informado') + ' · ' +
        esc(event.region_code || 'ALL') + ' · ' + esc(formatDateValue(event.start_at || event.date)) +
        '</small><small>' + (matches ? matches + ' confrontos armazenados' : 'Bracket não publicado') +
        '</small></span><b class="matcherino-open-label">ABRIR</b></button>' +
        '<a class="matcherino-original-link" href="' + esc(link) +
        '" target="_blank" rel="noopener noreferrer">Página original do torneio ↗</a></article>';
    }).join('') : '<div class="matcherino-public-empty">Nenhum torneio encontrado nesta região nesta leitura.</div>';

    panel.innerHTML = '<div class="matcherino-public-head"><div><h2>MATCHERINO · TORNEIOS</h2>' +
      '<small>Somente torneios com bracket publicada · ' + visible.length + ' encontrados</small></div><small>' +
      (updated ? 'Atualizado: ' + esc(new Date(updated).toLocaleString('pt-BR')) : 'Catálogo armazenado') +
      '</small></div><div class="matcherino-region-tabs">' + tabs + '</div>' +
      '<div class="matcherino-stats-filter">' +
      '<button type="button" data-stats-filter="all" class="' + (matcherinoStatsFilter === 'all' ? 'active' : '') + '">TODOS · ' + regionEligible.length + '</button>' +
      '<button type="button" data-stats-filter="with" class="' + (matcherinoStatsFilter === 'with' ? 'active' : '') + '">COM K/D · DPS · ' + withStatsCount + '</button>' +
      '<button type="button" data-stats-filter="without" class="' + (matcherinoStatsFilter === 'without' ? 'active' : '') + '">SEM K/D · DPS · ' + withoutStatsCount + '</button>' +
      '</div><div class="matcherino-public-grid">' + cards + '</div><div id="matcherino-public-detail"></div>';

    panel.querySelectorAll('[data-region]').forEach(function (button) {
      button.addEventListener('click', function () {
        matcherinoSelectedRegion = button.dataset.region;
        renderEvents(events);
      });
    });
    panel.querySelectorAll('[data-stats-filter]').forEach(function (button) {
      button.addEventListener('click', function () {
        matcherinoStatsFilter = button.dataset.statsFilter || 'all';
        renderEvents(events);
      });
    });
    if (panel.dataset.matcherinoOpenHandler !== '1') {
      panel.dataset.matcherinoOpenHandler = '1';
      panel.addEventListener('click', function (clickEvent) {
        const card = clickEvent.target.closest('[data-event-id]');
        if (!card || !panel.contains(card)) return;
        clickEvent.preventDefault();
        clickEvent.stopPropagation();
        const event = (eligible || []).find(function (item) {
          return String(item.id) === String(card.dataset.eventId);
        });
        if (!event) return;
        panel.querySelectorAll('.matcherino-public-card').forEach(function (item) {
          item.classList.toggle('active', item === card);
        });
        const host = $('matcherino-public-detail');
        if (!host) {
          console.error('[MATCHERINO] Área de detalhes não foi criada.');
          return;
        }
        host.innerHTML = '<div class="matcherino-public-empty">Carregando bracket e detalhes do torneio…</div>';
        if (typeof host.scrollIntoView === 'function') host.scrollIntoView({ behavior: 'smooth', block: 'start' });

        function showFailure(error) {
          console.error('[MATCHERINO] Não foi possível abrir o torneio ' + event.id, error);
          host.innerHTML = '<div class="matcherino-public-empty"><b>Não foi possível abrir este torneio.</b><br>' +
            esc(error && error.message || 'Erro de leitura.') +
            '<br><button type="button" id="matcherino-detail-retry">Tentar novamente</button></div>';
          const retry = $('matcherino-detail-retry');
          if (retry) retry.addEventListener('click', function () {
            matcherinoDetailCache.delete(String(event.id));
            host.innerHTML = '<div class="matcherino-public-empty">Carregando novamente…</div>';
            loadTournamentDetail(event).then(renderDetail).catch(showFailure);
          }, { once: true });
        }
        loadTournamentDetail(event).then(function (detail) {
          renderDetail(detail);
          host.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }).catch(showFailure);
      });
    }
  }

function install() {
    const screen = $('tela-scrims');
    const list = $('scrims-lista');
    const detail = $('scrims-detalhe');
    const typeSelect = $('select-tipo');
    if (!screen || !list || !detail || screen.dataset.matcherinoInstalled === '1') return;
    screen.dataset.matcherinoInstalled = '1';
    installStyles();

    const sourceTabs = document.createElement('nav');
    sourceTabs.id = 'battlelog-source-tabs';
    sourceTabs.setAttribute('aria-label', 'Tipo de partida');
    sourceTabs.innerHTML =
      '<button type="button" data-battlelog-source="todos">TODOS</button>' +
      '<button type="button" data-battlelog-source="scrim">SCRIMS</button>' +
      '<button type="button" data-battlelog-source="tournament">TORNEIOS</button>' +
      '<button type="button" data-battlelog-source="matcherino">MATCHERINO</button>';
    list.parentNode.insertBefore(sourceTabs, list);

    const panel = document.createElement('section');
    panel.id = 'matcherino-public-panel';
    detail.insertAdjacentElement('afterend', panel);

    if (typeSelect && !Array.from(typeSelect.options).some(option => option.value === 'matcherino')) {
      const option = document.createElement('option');
      option.value = 'matcherino';
      option.textContent = 'Matcherino';
      typeSelect.appendChild(option);
    }

    function screenIsVisible() {
      if (!screen || !screen.isConnected) return false;
      const style = window.getComputedStyle ? window.getComputedStyle(screen) : null;
      if (style && (style.display === 'none' || style.visibility === 'hidden')) return false;
      return !!(screen.getClientRects && screen.getClientRects().length);
    }

    function ensureEventsLoaded() {
      if (!screenIsVisible()) return Promise.resolve(null);
      if (matcherinoEventsLoaded) {
        if (panel.style.display !== 'none' && matcherinoEventsData) {
          renderEvents(Array.isArray(matcherinoEventsData.events) ? matcherinoEventsData.events : []);
        }
        return Promise.resolve(matcherinoEventsData);
      }
      if (matcherinoEventsPromise) return matcherinoEventsPromise;
      panel.innerHTML = '<div class="matcherino-public-empty">Carregando catálogo Matcherino…</div>';
      matcherinoEventsPromise = loadEvents().then(data => {
        matcherinoEventsData = data || {};
        matcherinoEventsLoaded = true;
        window.__BSC_MATCHERINO_UPDATED = matcherinoEventsData.updated_at || '';
        if (panel.style.display !== 'none' && screenIsVisible()) {
          renderEvents(Array.isArray(matcherinoEventsData.events) ? matcherinoEventsData.events : []);
        }
        return matcherinoEventsData;
      }).catch(error => {
        panel.innerHTML = '<div class="matcherino-public-empty">Não foi possível carregar o catálogo armazenado. ' + esc(error.message) + '</div>';
        throw error;
      }).finally(() => {
        matcherinoEventsPromise = null;
      });
      return matcherinoEventsPromise;
    }

    function normalizeKind(kind) {
      kind = String(kind || 'todos').toLowerCase();
      return ['todos', 'scrim', 'tournament', 'matcherino'].indexOf(kind) >= 0 ? kind : 'todos';
    }
    // O estado do BSC_FILTROS é a fonte de verdade. Antes, os eventos
    // data-ready/filters-applied liam o select legado (que podia continuar em
    // "todos") e reativavam visualmente TODOS enquanto o filtro interno seguia
    // em "tournament" ou "scrim".
    function currentKind() {
      if (window.BSC_FILTROS && typeof window.BSC_FILTROS.estado === 'function') {
        const state = window.BSC_FILTROS.estado();
        if (state && state.tipo) return normalizeKind(state.tipo);
      }
      return normalizeKind(typeSelect ? typeSelect.value : 'todos');
    }
    function selectKind(kind) {
      kind = normalizeKind(kind);
      if (typeSelect && typeSelect.value !== kind) typeSelect.value = kind;
      const showPanel = kind === 'matcherino' || kind === 'todos';
      panel.style.display = showPanel ? 'block' : 'none';
      list.style.display = kind === 'matcherino' ? 'none' : '';
      detail.style.display = kind === 'matcherino' ? 'none' : '';
      sourceTabs.querySelectorAll('[data-battlelog-source]').forEach(button => {
        const active = button.getAttribute('data-battlelog-source') === kind;
        button.classList.toggle('active', active);
        button.setAttribute('aria-pressed', String(active));
      });
      const visibleFilterType = $('bsc-f-type');
      if (visibleFilterType && visibleFilterType.value !== kind) visibleFilterType.value = kind;
      if (showPanel) ensureEventsLoaded().catch(function () {});
    }
    function changeSource(kind) {
      kind = normalizeKind(kind);
      if (typeSelect && !Array.from(typeSelect.options).some(option => option.value === kind)) {
        const option = document.createElement('option');
        option.value = kind;
        option.textContent = kind === 'matcherino' ? 'Matcherino' : kind;
        typeSelect.appendChild(option);
      }
      // Atualiza o select legado ANTES de aplicar o filtro. A aplicação dispara
      // filters-applied/data-ready sincronamente e não pode ler o valor antigo.
      if (typeSelect) typeSelect.value = kind;
      const visibleFilterType = $('bsc-f-type');
      if (visibleFilterType) visibleFilterType.value = kind;
      if (window.BSC_FILTROS && typeof window.BSC_FILTROS.setType === 'function') {
        window.BSC_FILTROS.setType(kind);
      } else if (typeSelect) {
        typeSelect.dispatchEvent(new Event('change', { bubbles: true }));
      } else {
        selectKind(kind);
      }
      selectKind(kind);
    }
    sourceTabs.addEventListener('click', function (event) {
      const button = event.target.closest('[data-battlelog-source]');
      if (!button) return;
      changeSource(button.getAttribute('data-battlelog-source'));
    });
    if (typeSelect) {
      // Captura antes do onchange legado do HTML; assim o estado global é
      // atualizado antes que processarDadosGlobais emita data-ready.
      typeSelect.addEventListener('change', function () {
        const kind = normalizeKind(this.value);
        if (window.BSC_FILTROS && typeof window.BSC_FILTROS.setType === 'function') {
          window.BSC_FILTROS.setType(kind);
        } else {
          selectKind(kind);
        }
      }, true);
    }
    // Reaplica sempre a origem que está realmente filtrando os dados.
    window.addEventListener('bscinfos:data-ready', function () {
      selectKind(currentKind());
    });
    window.addEventListener('bscinfos:filters-applied', function () {
      selectKind(currentKind());
    });

    selectKind(currentKind());
    // O catálogo completo contém brackets, bans e índices grandes. Só o busca
    // quando a área SCRIMS realmente está aberta, nunca durante a navegação geral.
    if (typeof window.IntersectionObserver === 'function') {
      const observer = new IntersectionObserver(function (entries) {
        if (entries.some(entry => entry.isIntersecting)) {
          if (typeSelect ? (typeSelect.value === 'todos' || typeSelect.value === 'matcherino') : true) {
            ensureEventsLoaded().catch(function () {});
          }
        }
      }, { threshold: 0.01 });
      observer.observe(screen);
    } else if (typeof MutationObserver === 'function') {
      const observer = new MutationObserver(function () {
        if (screenIsVisible() && (typeSelect ? (typeSelect.value === 'todos' || typeSelect.value === 'matcherino') : true)) {
          ensureEventsLoaded().catch(function () {});
        }
      });
      observer.observe(screen, { attributes: true, attributeFilter: ['class', 'style', 'hidden'] });
      if (screenIsVisible()) ensureEventsLoaded().catch(function () {});
    } else if (screenIsVisible()) {
      ensureEventsLoaded().catch(function () {});
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', install);
  else install();
})();