/* * MAPAS - BSCinfos * ------------------------------------------------------------ * Esta tela NÃO substitui nenhuma função do app.js. * Ela usa: * - ROTACAO_MAPAS já existente no app.js * - data/historico_bruto.csv já carregado pelo app.js * - _estatisticasPorSetCache, quando o app.js disponibilizar * - data/rosters.json/ROSTERS_AUTOMATICOS, quando disponível * * As estatísticas são contabilizadas por SET. * Um SET é formado por 2 ou 3 games do mesmo confronto, * no mesmo modo/mapa e com a mesma composição. */

(function () {
  "use strict";

  let mapaSelecionado = null;
  let mapaDadosCache = {};

  const escapeHtml = (valor) =>
    String(valor ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#039;");

  const chaveNormalizada = (valor) =>
    String(valor || "")
      .toLowerCase()
      .replace(/[^a-z0-9]/g, "");

  const MODOS_PRINCIPAIS = [
    { key: "brawlball", name: "Brawl Ball" },
    { key: "gemgrab", name: "Gem Grab" },
    { key: "hotzone", name: "Hot Zone" },
    { key: "heist", name: "Heist" },
    { key: "bounty", name: "Bounty" },
    { key: "knockout", name: "Knockout" },
  ];
  function modoCanonico(value) {
    const key = chaveNormalizada(value);
    if (key === "brawlball" || key === "brawlballv2") return "Brawl Ball";
    const found = MODOS_PRINCIPAIS.find((item) => item.key === key);
    return found ? found.name : "";
  }

  const numero = (valor) => {
    const n = Number(valor);
    return Number.isFinite(n) ? n : 0;
  };

  const pct = (wins, total) =>
    total > 0 ? ((wins / total) * 100).toFixed(1) + "%" : "0.0%";

  function obterRegiaoAtualMapas() {
    return String(
      typeof _REGIAO !== "undefined" ? _REGIAO : window.REGIAO_ATUAL || "SA"
    ).toUpperCase();
  }

  function obterRotacaoCompleta() {
    const rotacao =
      typeof ROTACAO_MAPAS !== "undefined"
        ? ROTACAO_MAPAS
        : window.ROTACAO_MAPAS;

    if (!rotacao || typeof rotacao !== "object") return {};

    const resultado = {};

    Object.keys(rotacao).forEach((ano) => {
      const meses = rotacao[ano];
      if (!meses || typeof meses !== "object") return;

      Object.keys(meses).forEach((mes) => {
        const modos = meses[mes];
        if (!modos || typeof modos !== "object") return;

        Object.keys(modos).forEach((modo) => {
          if (!Array.isArray(modos[modo])) return;

          if (!resultado[modo]) resultado[modo] = [];

          modos[modo].forEach((mapa) => {
            const nome = String(mapa || "").trim();
            if (
              nome &&
              !resultado[modo].some(
                (x) => chaveNormalizada(x) === chaveNormalizada(nome)
              )
            ) {
              resultado[modo].push(nome);
            }
          });
        });
      });
    });

    return resultado;
  }

  function obterNomeTimeAutomatico(idTime) {
    const id = String(idTime || "");
    const rosters =
      typeof ROSTERS_AUTOMATICOS !== "undefined"
        ? ROSTERS_AUTOMATICOS
        : window.ROSTERS_AUTOMATICOS;

    if (rosters && typeof rosters === "object") {
      for (const item of Object.values(rosters)) {
        if (item && String(item.id_time || "") === id && item.nome_time) {
          return item.nome_time;
        }
      }
    }

    return id || "Unknow";
  }

  function estaNaRegiaoAtual(idTime) {
    const regiao = obterRegiaoAtualMapas();

    if (regiao === "ALL") return true;

    try {
      if (typeof isTimeDaRegiaoAtual === "function") {
        return isTimeDaRegiaoAtual(idTime);
      }
    } catch (_) {}

    const rosters =
      typeof ROSTERS_AUTOMATICOS !== "undefined"
        ? ROSTERS_AUTOMATICOS
        : window.ROSTERS_AUTOMATICOS;

    if (rosters && typeof rosters === "object") {
      return Object.values(rosters).some(
        (item) =>
          item &&
          String(item.id_time || "") === String(idTime || "") &&
          String(item.regiao || "SA").toUpperCase() === regiao
      );
    }

    return true;
  }

  function obterLinhasFonte() {
    /* * Preferimos os dados já condensados por SET quando o app.js * disponibilizar o cache. Isso evita contar os 3 jogadores * ou os games individualmente. */
    try {
      const cache = window._estatisticasPorSetCache;
      if (cache && Array.isArray(cache.linhas) && cache.linhas.length) {
        return cache.linhas.map((x) => ({ ...x }));
      }
    } catch (_) {}

    /* * Fallback: usa o histórico bruto e monta os SETs aqui. */
    let bruto = [];
    try {
      if (typeof dadosBrutos !== "undefined" && Array.isArray(dadosBrutos)) {
        bruto = dadosBrutos;
      }
    } catch (_) {}

    if (!bruto.length) {
      try {
        if (
          typeof dadosFiltrados !== "undefined" &&
          Array.isArray(dadosFiltrados)
        ) {
          bruto = dadosFiltrados;
        }
      } catch (_) {}
    }

    return condensarHistoricoEmSets(bruto);
  }

  function agruparGames(bruto) {
    const grupos = new Map();

    bruto.forEach((row) => {
      const id = String(row.id_partida || "").trim();
      if (!id) return;

      if (!grupos.has(id)) grupos.set(id, []);
      grupos.get(id).push(row);
    });

    const games = [];

    grupos.forEach((linhas) => {
      if (linhas.length < 6) return;

      const ladoA = linhas.slice(0, 3);
      const ladoB = linhas.slice(3, 6);

      if (ladoA.length !== 3 || ladoB.length !== 3) return;

      const teamA = String(ladoA[0].id_time || "").trim();
      const teamB = String(ladoB[0].id_time || "").trim();

      if (!teamA || !teamB || teamA === teamB) return;

      const tagsA = ladoA.map((x) => x.player_tag).filter(Boolean);
      const tagsB = ladoB.map((x) => x.player_tag).filter(Boolean);

      const compA = ladoA
        .map((x) => String(x.pick || "").toUpperCase())
        .filter(Boolean);

      const compB = ladoB
        .map((x) => String(x.pick || "").toUpperCase())
        .filter(Boolean);

      if (compA.length !== 3 || compB.length !== 3) return;

      const vencedor = numero(ladoA[0].win) === 1 ? teamA : teamB;

      const timestamp = (() => {
        try {
          if (typeof parseDateBR === "function") {
            return parseDateBR(ladoA[0].data_adicao);
          }
        } catch (_) {}
        return 0;
      })();

      games.push({
        id: String(ladoA[0].id_partida),
        modo: modoCanonico(ladoA[0].modo),
        mapa: String(ladoA[0].mapa || "Desconhecido"),
        teamA,
        teamB,
        nomeA: ladoA[0].nome_time || obterNomeTimeAutomatico(teamA),
        nomeB: ladoB[0].nome_time || obterNomeTimeAutomatico(teamB),
        tagsA,
        tagsB,
        compA,
        compB,
        vencedor,
        timestamp,
        linhas: [...ladoA, ...ladoB],
      });
    });

    return games.sort((a, b) => a.timestamp - b.timestamp);
  }

  function assinaturaComposicao(comp) {
    return [...comp].sort().join("|");
  }

  function condensarHistoricoEmSets(bruto) {
    if (!Array.isArray(bruto) || !bruto.length) return [];

    const games = agruparGames(bruto);
    const sets = [];

    /* * Um SET: * - mesmo confronto; * - mesmo modo; * - mesmo mapa; * - mesma composição dos dois lados; * - máximo de 3 games; * - termina em 2 vitórias de um lado ou após o 3º game. */
    games.forEach((game) => {
      const chave = [
        [game.teamA, game.teamB].sort().join("::"),
        chaveNormalizada(game.modo),
        chaveNormalizada(game.mapa),
        assinaturaComposicao(game.compA),
        assinaturaComposicao(game.compB),
      ].join("###");

      let ultimo = null;

      for (let i = sets.length - 1; i >= 0; i--) {
        const candidato = sets[i];
        if (candidato.chave === chave) {
          ultimo = candidato;
          break;
        }
        if (
          game.timestamp &&
          candidato.ultimoTimestamp &&
          game.timestamp - candidato.ultimoTimestamp > 2 * 60 * 60 * 1000
        ) {
          break;
        }
      }

      if (
        ultimo &&
        ultimo.games.length < 3 &&
        (!game.timestamp ||
          !ultimo.ultimoTimestamp ||
          game.timestamp - ultimo.ultimoTimestamp <= 2 * 60 * 60 * 1000)
      ) {
        ultimo.games.push(game);
        ultimo.ultimoTimestamp = game.timestamp;

        if (game.vencedor === ultimo.teamA) ultimo.winsA++;
        if (game.vencedor === ultimo.teamB) ultimo.winsB++;
      } else {
        const novo = {
          chave,
          games: [game],
          teamA: game.teamA,
          teamB: game.teamB,
          nomeA: game.nomeA,
          nomeB: game.nomeB,
          modo: game.modo,
          mapa: game.mapa,
          compA: game.compA,
          compB: game.compB,
          winsA: game.vencedor === game.teamA ? 1 : 0,
          winsB: game.vencedor === game.teamB ? 1 : 0,
          ultimoTimestamp: game.timestamp,
        };

        sets.push(novo);
      }
    });

    /* * Só consideramos SET completo quando terminou 2-0, 2-1 ou 1-2. * Assim uma partida isolada não vira artificialmente um SET. */
    return sets
      .filter((set) => {
        const n = set.games.length;
        return n >= 2 && n <= 3 && (set.winsA === 2 || set.winsB === 2);
      })
      .map((set, index) => ({
        ...set,
        id_set: `${set.modo}|${set.mapa}|${set.teamA}|${set.teamB}|${index}`,
        vencedor: set.winsA > set.winsB ? set.teamA : set.teamB,
      }));
  }

  function obterLinhasAtivasMapas() {
    // Um filtro sem resultados é válido: nunca substituir [] pelo histórico completo.
    try {
      if (typeof dadosRawFiltradosAvancados !== "undefined" && Array.isArray(dadosRawFiltradosAvancados))
        return dadosRawFiltradosAvancados;
    } catch (_) {}
    if (Array.isArray(window.dadosRawFiltradosAvancados))
      return window.dadosRawFiltradosAvancados;
    try {
      if (typeof dadosFiltrados !== "undefined" && Array.isArray(dadosFiltrados))
        return dadosFiltrados;
    } catch (_) {}
    try {
      if (typeof dadosBrutos !== "undefined" && Array.isArray(dadosBrutos))
        return dadosBrutos;
    } catch (_) {}
    return [];
  }

  function obterSetsParaMapa(modo, mapa) {
    const linhas = obterLinhasAtivasMapas();
    return condensarHistoricoEmSets(linhas).filter((set) =>
      (String(modo).toUpperCase() === "ALL" || modoCanonico(set.modo) === modoCanonico(modo)) &&
      chaveNormalizada(set.mapa) === chaveNormalizada(mapa)
    );
  }

  function obterTimesCadastrados() {
    const mapa = new Map();
    const registrar = (item, regiaoInformada) => {
      if (!item || typeof item !== "object") return;
      const id = String(item.id_time || item.id || "").trim();
      const nome = String(item.nome_time || item.nome || "").trim();
      const regiao = String(
        item.regiao || regiaoInformada || "SA"
      ).toUpperCase();
      if (!id || /^UNK/i.test(id) || /desconhecid|unknown|unknow/i.test(nome))
        return;
      // Um mesmo ID pode aparecer em mais de um registro do roster.
      // Não sobrescreva a região anterior: acumule todas as regiões explícitas.
      const existente = mapa.get(id);
      if (existente) {
        existente.regioes.add(regiao);
        if ((!existente.nome || existente.nome === id) && nome) existente.nome = nome;
      } else {
        mapa.set(id, {
          id,
          nome: nome || obterNomeTimeAutomatico(id),
          regioes: new Set([regiao]),
        });
      }
    };
    const percorrer = (obj, regiaoInformada) => {
      if (!obj || typeof obj !== "object") return;
      if (Array.isArray(obj)) {
        obj.forEach((x) => percorrer(x, regiaoInformada));
        return;
      }
      if (obj.id_time || obj.id) registrar(obj, regiaoInformada);
      Object.keys(obj).forEach((chave) => {
        const valor = obj[chave];
        const novaRegiao = /^(SA|NA|EA|EMEA|CN|ALL)$/i.test(chave)
          ? chave.toUpperCase()
          : regiaoInformada;
        if (valor && typeof valor === "object") percorrer(valor, novaRegiao);
      });
    };
    try {
      const rosters =
        typeof ROSTERS_AUTOMATICOS !== "undefined"
          ? ROSTERS_AUTOMATICOS
          : window.ROSTERS_AUTOMATICOS;
      percorrer(rosters, null);
    } catch (_) {}
    try {
      const cfg =
        typeof CONFIGURACAO_MANUAL_TIMES !== "undefined"
          ? CONFIGURACAO_MANUAL_TIMES
          : window.CONFIGURACAO_MANUAL_TIMES;
      percorrer(cfg, null);
    } catch (_) {}
    return mapa;
  }

  function timeRegistradoNaRegiao(idTime) {
    const id = String(idTime || "").trim();
    if (!id || /^UNK/i.test(id)) return false;
    const item = obterTimesCadastrados().get(id);
    if (!item) return false;
    const regiao = obterRegiaoAtualMapas();
    return regiao === "ALL" || Boolean(item.regioes && item.regioes.has(regiao));
  }

  function construirEstatisticas(modo, mapa) {
    const sets = obterSetsParaMapa(modo, mapa);
    const times = new Map(),
      sinergias = new Map(),
      comps = new Map(),
      firstPicks = new Map(),
      lastPicks = new Map();
    let totalFirstPicks = 0, totalLastPicks = 0;
    const registrarOrdem = (map, row, venceu) => {
      const brawler = String(row && row.pick || "").trim();
      if (!brawler || chaveNormalizada(brawler) === "buzzlightyear") return;
      const key = chaveNormalizada(brawler), item = map.get(key) || {brawler, picks:0, wins:0};
      item.picks++; if (venceu) item.wins++;
      map.set(key, item);
    };

    const registrarTime = (id, nome) => {
      if (!id || !timeRegistradoNaRegiao(id)) return null;
      if (!times.has(id))
        times.set(id, {
          id,
          nome: nome || obterNomeTimeAutomatico(id),
          games: 0,
          wins: 0,
          losses: 0,
        });
      return times.get(id);
    };

    const registrarSinergia = (time, a, b, venceu) => {
      if (!time) return;
      const nomes = [a, b].map((x) => String(x || "").toUpperCase()).sort();
      if (!nomes[0] || nomes[0] === nomes[1]) return;
      const chave = String(time.id) + "|||" + nomes.join(" + ");
      if (!sinergias.has(chave))
        sinergias.set(chave, {
          nome: chave,
          teamId: time.id,
          teamName: time.nome,
          brawlers: nomes,
          games: 0,
          wins: 0,
          losses: 0,
        });
      const x = sinergias.get(chave);
      x.games++;
      venceu ? x.wins++ : x.losses++;
    };

    const registrarComp = (time, comp, venceu) => {
      if (!time || !Array.isArray(comp) || comp.length !== 3) return;
      const trio = [
        ...new Set(comp.map((x) => String(x).toUpperCase())),
      ].sort();
      if (trio.length !== 3) return;
      const chave = `${time.id}|||${trio.join(" + ")}`;
      if (!comps.has(chave))
        comps.set(chave, {
          chave,
          teamId: time.id,
          teamName: time.nome,
          comp: trio,
          games: 0,
          wins: 0,
          losses: 0,
        });
      const x = comps.get(chave);
      x.games++;
      venceu ? x.wins++ : x.losses++;
    };

    // Cada GAME real entra uma única vez. SETS não são usados nas tabelas.
    sets.forEach((set) => {
      const games = Array.isArray(set.games) ? set.games : [];
      games.forEach((game) => {
        const a = registrarTime(game.teamA, game.nomeA),
          b = registrarTime(game.teamB, game.nomeB);
        if (!a || !b) return; // não mostra partidas com time não cadastrado
        const venceuA = String(game.vencedor) === String(game.teamA);
        const venceuB = String(game.vencedor) === String(game.teamB);
        a.games++;
        b.games++;
        if (venceuA) {
          a.wins++;
          b.losses++;
        } else if (venceuB) {
          b.wins++;
          a.losses++;
        }
        const ca = game.compA || [],
          cb = game.compB || [];
        for (let i = 0; i < ca.length; i++)
          for (let j = i + 1; j < ca.length; j++)
            registrarSinergia(a, ca[i], ca[j], venceuA);
        for (let i = 0; i < cb.length; i++)
          for (let j = i + 1; j < cb.length; j++)
            registrarSinergia(b, cb[i], cb[j], venceuB);
        registrarComp(a, ca, venceuA);
        registrarComp(b, cb, venceuB);
        const lines = Array.isArray(game.linhas) ? game.linhas : [];
        if (lines.length >= 6) {
          const sideA = lines.slice(0, 3), sideB = lines.slice(3, 6);
          registrarOrdem(firstPicks, sideA[0], venceuA);
          registrarOrdem(firstPicks, sideB[0], venceuB);
          registrarOrdem(lastPicks, sideA[2], venceuA);
          registrarOrdem(lastPicks, sideB[2], venceuB);
          totalFirstPicks += 2;
          totalLastPicks += 2;
        }
      });
    });

    const timesArray = Array.from(times.values())
      .filter((t) => t.games > 0)
      .map((t) => ({ ...t, winRate: (t.wins / t.games) * 100 }));
    const sinergiasArray = Array.from(sinergias.values())
      .filter((x) => x.games > 0)
      .map((x) => ({ ...x, winRate: (x.wins / x.games) * 100 }));
    const compsArray = Array.from(comps.values())
      .filter((x) => x.games > 0)
      .map((x) => ({ ...x, winRate: (x.wins / x.games) * 100 }));
    return {
      sets,
      times: timesArray,
      sinergias: sinergiasArray,
      comps: compsArray,
      firstPicks: Array.from(firstPicks.values()),
      lastPicks: Array.from(lastPicks.values()),
      totalFirstPicks,
      totalLastPicks,
    };
  }

  function criarTabelaTimes(lista) {
    if (!lista.length)
      return `<div class="mapas-empty">Sem dados suficientes.</div>`;
    return `<div class="mapas-table-wrap"><table class="excel-table mapas-table"><thead><tr><th>TIME</th><th>WINRATE%</th><th>WINS</th><th>LOSSES</th><th>GAMES</th></tr></thead><tbody> ${lista .map( (t) => `<tr><td style="text-align:left;"><div class="mapas-team-cell"><img src="${escapeHtml( teamLogoUrlSafe(t.id) )}" onerror="this.onerror=null;this.src='${escapeHtml( teamLogoFallbackSafe(t.id) )}'"><span>${escapeHtml( t.nome )}</span></div></td><td class="winrate-cell">${t.winRate.toFixed( 1 )}%</td><td>${t.wins}</td><td>${t.losses}</td><td>${ t.games }</td></tr>` ) .join("")} </tbody></table></div>`;
  }

  function brawlerPinUrlSafe(nome) {
    try {
      if (window.BSC_ASSETS && typeof window.BSC_ASSETS.pin === 'function') {
        var assetPin = window.BSC_ASSETS.pin(nome);
        if (assetPin) return assetPin;
      }
      if (window.BSC_BRAWLER_CLASS && typeof window.BSC_BRAWLER_CLASS.pin === 'function') {
        var classPin = window.BSC_BRAWLER_CLASS.pin(nome);
        if (classPin) return classPin;
      }
      var info = window.BSC_ASSETS && window.BSC_ASSETS.brawler ? window.BSC_ASSETS.brawler(nome) : null;
      if (info && info.pin) return info.pin;
      if (info && info.id) return 'https://cdn.brawlify.com/brawlers/emoji/' + info.id + '.png';
    } catch (_) {}
    return 'brawlers/default.png';
  }

  // Usa o ícone/emoji oficial do brawler, sem aplicar o tratamento de foto.
  function brawlerIconUrlSafe(nome) {
    try {
      if (window.BSC_ASSETS && typeof window.BSC_ASSETS.pin === 'function') {
        var icon = window.BSC_ASSETS.pin(nome);
        if (icon) return icon;
      }
      if (window.BSC_BRAWLER_CLASS && typeof window.BSC_BRAWLER_CLASS.pin === 'function') {
        var classIcon = window.BSC_BRAWLER_CLASS.pin(nome);
        if (classIcon) return classIcon;
      }
    } catch (_) {}
    return 'brawlers/default.png';
  }

  function criarTabelaSinergias(lista) {
    if (!lista.length)
      return '<div class="mapas-empty">Sem sinergias suficientes.</div>';
    return '<div class="mapas-table-wrap"><table class="excel-table mapas-table"><thead><tr><th>TIMES / SINERGIA</th><th>WINRATE%</th><th>WINS</th><th>LOSSES</th><th>GAMES</th></tr></thead><tbody>' +
      lista.map(function(s){
        var logos='<span class="mapas-team-logo-stack">'+(s.teams||[]).slice(0,3).map(function(team){
          return '<img src="'+escapeHtml(teamLogoUrlSafe(team.id))+'" alt="" title="'+escapeHtml(team.name||team.id)+' · '+team.games+' games" loading="lazy" onerror="this.onerror=null;this.src=&quot;element/teams/unknow.png&quot;">';
        }).join('')+'</span>';
        var pins='<span class="mapas-synergy-cell">'+s.brawlers.map(function(b){
          return '<span class="mapas-brawler-pill"><img data-brawler="'+escapeHtml(b)+'" src="'+escapeHtml(brawlerIconUrlSafe(b))+'" loading="lazy" alt="'+escapeHtml(b)+'" onerror="this.onerror=null;this.src=&quot;brawlers/default.png&quot;">'+escapeHtml(b)+'</span>';
        }).join('')+'</span>';
        return '<tr><td style="text-align:left;font-weight:900;"><div class="mapas-aggregate-line">'+logos+pins+'</div></td><td class="winrate-cell">'+Number(s.winRate||0).toFixed(1)+'%</td><td>'+s.wins+'</td><td>'+s.losses+'</td><td>'+s.games+'</td></tr>';
      }).join('')+'</tbody></table></div>';
  }

  function criarTabelaComps(lista) {
    if (!lista.length)
      return '<div class="mapas-empty">Sem comps suficientes.</div>';
    return '<div class="mapas-table-wrap"><table class="excel-table mapas-table"><thead><tr><th>TIMES / COMP</th><th>WINRATE%</th><th>WINS</th><th>LOSSES</th><th>GAMES</th></tr></thead><tbody>' +
      lista.map(function(c){
        var logos='<span class="mapas-team-logo-stack">'+(c.teams||[]).slice(0,3).map(function(team){
          return '<img src="'+escapeHtml(teamLogoUrlSafe(team.id))+'" alt="" title="'+escapeHtml(team.name||team.id)+' · '+team.games+' games" loading="lazy" onerror="this.onerror=null;this.src=&quot;element/teams/unknow.png&quot;">';
        }).join('')+'</span>';
        var pins=c.comp.map(function(b){
          return '<span class="mapas-brawler-pill"><img data-brawler="'+escapeHtml(b)+'" src="'+escapeHtml(brawlerIconUrlSafe(b))+'" loading="lazy" alt="'+escapeHtml(b)+'" onerror="this.onerror=null;this.src=&quot;brawlers/default.png&quot;">'+escapeHtml(b)+'</span>';
        }).join('');
        return '<tr><td style="text-align:left;"><div class="mapas-aggregate-line">'+logos+'<span class="mapas-comp-cell">'+pins+'</span></div></td><td class="winrate-cell">'+Number(c.winRate||0).toFixed(1)+'%</td><td>'+c.wins+'</td><td>'+c.losses+'</td><td>'+c.games+'</td></tr>';
      }).join('')+'</tbody></table></div>';
  }

  function teamLogoUrlSafe(id) {
    try {
      if (typeof teamLogoUrl === "function") return teamLogoUrl(id);
    } catch (_) {}
    return `element/teams/${String(id || "").toLowerCase()}.png`;
  }

  function teamLogoFallbackSafe(id) {
    try {
      if (typeof teamLogoFallback === "function") return teamLogoFallback(id);
    } catch (_) {}
    return "element/teams/default.png";
  }

  function formatImgSafe(nome) {
    try {
      if (typeof formatImg === "function") return formatImg(nome);
    } catch (_) {}
    return String(nome || "default")
      .toLowerCase()
      .replace(/[^a-z0-9]/g, "");
  }

  function renderizarSidebarMapas() {
    const sidebar = document.getElementById("sidebar-mapas");
    if (!sidebar) return;

    const rows = obterLinhasAtivasMapas();
    const counts = {};
    const allMapCounts = {};
    const seen = new Set();
    rows.forEach((row) => {
      const modo = modoCanonico(row.modo);
      const mapa = String(row.mapa || "").trim();
      const id = String(row.id_partida || "").trim();
      if (!modo || !mapa || !id) return;
      const key = chaveNormalizada(modo) + "|||" + chaveNormalizada(mapa);
      const unique = key + "|||" + id;
      if (seen.has(unique)) return;
      seen.add(unique);
      if (!counts[modo]) counts[modo] = {};
      counts[modo][mapa] = (counts[modo][mapa] || 0) + 1;
      allMapCounts[mapa] = (allMapCounts[mapa] || 0) + 1;
    });

    const mapaPorModo = {};
    let html = "";
    MODOS_PRINCIPAIS.forEach((mode, modeIndex) => {
      const topMaps = Object.keys(counts[mode.name] || {}).map((mapa) => ({ mapa, games: counts[mode.name][mapa] }))
        .sort((a, b) => b.games - a.games || a.mapa.localeCompare(b.mapa)).slice(0, 3);
      mapaPorModo[mode.name] = topMaps.map((item) => item.mapa);
      html += '<div class="mapas-modo-title"><img src="element/modes/' + escapeHtml(formatImgSafe(mode.name)) + '.png" alt="" loading="lazy" onerror="this.style.display=\'none\'"><span>' + escapeHtml(mode.name) + '</span></div>';
      if (!topMaps.length) {
        html += '<div class="mapas-empty mapas-mode-empty">Sem mapas no filtro atual.</div>';
      }
      topMaps.forEach((entry, mapIndex) => {
        const id = "mapa-" + modeIndex + "-" + mapIndex;
        html += '<button type="button" id="' + id + '" class="mapas-sidebar-item" data-modo="' + escapeHtml(mode.name) + '" data-mapa="' + escapeHtml(entry.mapa) + '"><img src="element/maps/' + escapeHtml(formatImgSafe(entry.mapa)) + '.png" alt="" loading="lazy" onerror="this.style.display=\'none\'"><span>' + escapeHtml(entry.mapa) + '</span><small>' + entry.games + '</small></button>';
      });
    });

    const generalMaps = Object.keys(allMapCounts).map((mapa) => ({ mapa, games: allMapCounts[mapa] }))
      .sort((a, b) => b.games - a.games || a.mapa.localeCompare(b.mapa)).slice(0, 3);
    html += '<div class="mapas-modo-title mapas-all-maps-title"><span>ALL MAPS (GERAL)</span></div>';
    generalMaps.forEach((entry, index) => {
      html += '<button type="button" id="mapa-all-' + index + '" class="mapas-sidebar-item" data-modo="ALL" data-mapa="' + escapeHtml(entry.mapa) + '"><img src="element/maps/' + escapeHtml(formatImgSafe(entry.mapa)) + '.png" alt="" loading="lazy" onerror="this.style.display=\'none\'"><span>' + escapeHtml(entry.mapa) + '</span><small>' + entry.games + '</small></button>';
    });

    sidebar.innerHTML = html;
    const selectedMode = mapaSelecionado && (String(mapaSelecionado.modo).toUpperCase() === "ALL"
      ? "ALL"
      : (modoCanonico(mapaSelecionado.modo) || ""));
    const selectedMaps = selectedMode === "ALL"
      ? generalMaps.map((item) => item.mapa)
      : (mapaPorModo[selectedMode] || []);
    const selectedMap = selectedMaps.find((item) => chaveNormalizada(item) === chaveNormalizada(mapaSelecionado && mapaSelecionado.mapa));
    const firstModeWithMap = MODOS_PRINCIPAIS.find((mode) => (mapaPorModo[mode.name] || []).length);
    if (selectedMode && selectedMap) window.selecionarMapaAnalise(selectedMode, selectedMap);
    else if (generalMaps[0]) window.selecionarMapaAnalise("ALL", generalMaps[0].mapa);
    else if (firstModeWithMap) window.selecionarMapaAnalise(firstModeWithMap.name, mapaPorModo[firstModeWithMap.name][0]);
    else {
      mapaSelecionado = null;
      const panel = document.getElementById("painel-info-mapa");
      if (panel) panel.innerHTML = '<div class="mapas-empty">Sem partidas nos seis modos principais.</div>';
    }
  }

  window.selecionarMapaAnalise = function (modo, mapa) {
    if (!modo || !mapa) return;

    mapaSelecionado = { modo, mapa };

    document.querySelectorAll(".mapas-sidebar-item").forEach((btn) => {
      const ativo =
        chaveNormalizada(btn.dataset.modo) === chaveNormalizada(modo) &&
        chaveNormalizada(btn.dataset.mapa) === chaveNormalizada(mapa);

      btn.classList.toggle("active", ativo);
    });

    renderizarDetalhesMapa(modo, mapa);
  };

  function criarRadarClassesMapas(dados) {
    const api = window.BSC_BRAWLER_CLASS;
    if (!api || typeof api.classOf !== "function" || typeof api.brawlers !== "function") return "";
    const names = Array.from(new Set(api.brawlers().map((b) => b && b.class && b.class.name).filter(Boolean))).sort();
    if (!names.length) return "";
    const counts = {}, brawlers = {};
    names.forEach((name) => { counts[name] = 0; brawlers[name] = {}; });
    (dados.sets || []).forEach((set) => (set.games || []).forEach((game) => {
      [game.compA || [], game.compB || []].forEach((teamComp) => teamComp.forEach((pick) => {
        const className = api.classOf(pick);
        if (!className || counts[className] == null) return;
        counts[className]++;
        brawlers[className][pick] = (brawlers[className][pick] || 0) + 1;
      }));
    }));
    const max = Math.max(1, ...names.map((name) => counts[name]));
    const cx = 160, cy = 126, radius = 75, n = names.length;
    const point = (level, index) => { const angle = -Math.PI / 2 + Math.PI * 2 * index / n; return [cx + Math.cos(angle) * radius * level, cy + Math.sin(angle) * radius * level, Math.cos(angle), Math.sin(angle)]; };
    const ring = (level) => names.map((name, index) => point(level, index).slice(0, 2).map((v) => v.toFixed(1)).join(",")).join(" ");
    const grid = [0.25, 0.5, 0.75, 1].map((level) => '<polygon points="' + ring(level) + '" fill="none" stroke="rgba(150,170,200,.2)" stroke-width="1"/>').join("");
    const axes = names.map((name, index) => { const p = point(1, index); return '<line x1="' + cx + '" y1="' + cy + '" x2="' + p[0].toFixed(1) + '" y2="' + p[1].toFixed(1) + '" stroke="rgba(150,170,200,.2)"/>'; }).join("");
    const values = names.map((name, index) => point(counts[name] / max, index).slice(0, 2).map((v) => v.toFixed(1)).join(",")).join(" ");
    const labels = names.map((name, index) => {
      const p = point(1.28, index), anchor = p[2] > 0.25 ? "start" : p[2] < -0.25 ? "end" : "middle";
      const best = Object.keys(brawlers[name]).sort((a, b) => brawlers[name][b] - brawlers[name][a])[0] || "";
      const classImage = typeof api.classIcon === "function" ? api.classIcon(name) : "";
      const pin = best && typeof api.pin === "function" ? api.pin(best) : "";
      const icons = (classImage ? '<image href="' + escapeHtml(classImage) + '" x="' + (p[0] - 18).toFixed(1) + '" y="' + (p[1] - 11).toFixed(1) + '" width="17" height="17" preserveAspectRatio="xMidYMid meet"><title>' + escapeHtml(name) + '</title></image>' : '') +
        (pin ? '<image href="' + escapeHtml(pin) + '" x="' + (p[0] + 1).toFixed(1) + '" y="' + (p[1] - 11).toFixed(1) + '" width="19" height="19" preserveAspectRatio="xMidYMid meet"><title>' + escapeHtml(best) + '</title></image>' : '');
      return icons +
        '<text x="' + p[0].toFixed(1) + '" y="' + (p[1] + 18).toFixed(1) + '" text-anchor="' + anchor + '" fill="#c9d9ed" font-size="9" font-weight="850">' + escapeHtml(name) + '</text>' +
        '<text x="' + p[0].toFixed(1) + '" y="' + (p[1] + 30).toFixed(1) + '" text-anchor="' + anchor + '" fill="#8fb5df" font-size="8" font-weight="750">' + counts[name] + ' picks</text>';
    }).join("");
    return '<section class="mapas-section mapas-class-radar"><div class="mapas-section-title"><span>USO DE CADA CLASSE</span><small>Distribuição dos picks neste mapa</small></div><svg viewBox="0 0 320 270" role="img" aria-label="Radar de picks por classe">' + grid + axes + '<polygon points="' + values + '" fill="rgba(84,150,255,.22)" stroke="#68aaff" stroke-width="2"/><circle cx="' + cx + '" cy="' + cy + '" r="2.5" fill="#68aaff"/>' + labels + '</svg></section>';
  }

  function criarTabelaPickOrder(lista, total, titulo) {
    const ranked = (lista || []).filter((item) => item.picks > 0).slice().sort((a, b) =>
      (b.wins / Math.max(1, b.picks)) - (a.wins / Math.max(1, a.picks)) || b.picks - a.picks
    );
    const qualified = ranked.filter((item) => item.picks >= 2);
    const visible = (qualified.length ? qualified : ranked).slice(0, 5);
    if (!visible.length) return '<section class="mapas-section mapas-pick-order-card"><div class="mapas-section-title"><span>' + titulo + '</span></div><div class="mapas-empty">Sem dados suficientes.</div></section>';
    const api = window.BSC_BRAWLER_CLASS;
    const rows = visible.map((item) => {
      let cls = "Não classificado", classIcon = "";
      try {
        if (api && typeof api.classOf === "function") cls = api.classOf(item.brawler) || cls;
        if (api && typeof api.classIcon === "function") classIcon = api.classIcon(cls) || "";
      } catch (_) {}
      const pr = total ? item.picks / total * 100 : 0, wr = item.picks ? item.wins / item.picks * 100 : 0;
      return '<tr><td class="mapas-pick-order-brawler"><img src="' + escapeHtml(brawlerIconUrlSafe(item.brawler)) + '" alt="" title="' + escapeHtml(item.brawler) + '" loading="lazy"><strong>' + escapeHtml(item.brawler) + '</strong></td><td><span class="mapas-pick-order-class">' + (classIcon ? '<img src="' + escapeHtml(classIcon) + '" alt="" loading="lazy">' : '') + escapeHtml(cls) + '</span></td><td>' + pr.toFixed(1) + '%</td><td>' + item.picks + '</td><td class="winrate-cell">' + wr.toFixed(1) + '%</td></tr>';
    }).join("");
    return '<section class="mapas-section mapas-pick-order-card"><div class="mapas-section-title"><span>' + titulo + '</span></div><div class="mapas-table-wrap"><table class="excel-table mapas-table"><thead><tr><th>BRAWLER</th><th>CLASSE</th><th>PR%</th><th>PICKS</th><th>WR%</th></tr></thead><tbody>' + rows + '</tbody></table></div></section>';
  }

  let matcherinoMapStatsPromise = null;
  let matcherinoMapStats = null;
  let matcherinoBrawlerStatsPromise = null;
  let matcherinoBrawlerStats = null;
  function carregarMatcherinoBrawlerStats() {
    if (Array.isArray(matcherinoBrawlerStats)) return Promise.resolve(matcherinoBrawlerStats);
    if (!matcherinoBrawlerStatsPromise) {
      const fetchJson = (url) => fetch(url, { cache: "no-cache" }).then((response) => {
        if (!response.ok) throw new Error("HTTP " + response.status + " em " + url);
        return response.json();
      });
      const loadLegacy = () => fetchJson("data/api/matcherino_player_brawler_stats.json?v=20270101-objectives-legacy-fallback")
        .then((payload) => Array.isArray(payload && payload.records) ? payload.records : []);
      matcherinoBrawlerStatsPromise = fetchJson("data/api/matcherino_player_brawler_stats_index.json?v=20270101-set-filtered-objectives2")
        .then((index) => {
          if (!index || !Array.isArray(index.files) || !index.files.length) {
            if (Array.isArray(index && index.records)) return index.records;
            return loadLegacy();
          }
          const files = index.files.map((file) => String(file || ""));
          if (files.some((file) => !/^matcherino_player_brawler_stats\d+\.json$/.test(file))) {
            throw new Error("Índice Matcherino contém uma parte inválida.");
          }
          return Promise.all(files.map((file) => fetchJson("data/api/" + file)))
            .then((parts) => {
              const records = [];
              parts.forEach((part) => {
                if (!part || !Array.isArray(part.records)) throw new Error("Parte Matcherino inválida.");
                records.push.apply(records, part.records);
              });
              return records;
            });
        })
        .catch((indexError) => {
          console.warn("[MAPAS] Índice segmentado Matcherino indisponível; tentando arquivo legado:", indexError);
          return loadLegacy();
        })
        .then((records) => {
          matcherinoBrawlerStats = Array.isArray(records) ? records : [];
          return matcherinoBrawlerStats;
        })
        .catch((error) => {
          matcherinoBrawlerStatsPromise = null;
          console.warn("[MAPAS] Objetivos Matcherino indisponíveis:", error);
          return [];
        });
    }
    return matcherinoBrawlerStatsPromise;
  }

  function carregarMatcherinoMapStats() {
    if (Array.isArray(matcherinoMapStats)) return Promise.resolve(matcherinoMapStats);
    if (!matcherinoMapStatsPromise) {
      matcherinoMapStatsPromise = fetch("data/api/matcherino_map_brawler_stats.json?v=20261226-md3-picks-bans1", { cache: "no-store" })
        .then((response) => {
          if (!response.ok) throw new Error("HTTP " + response.status);
          return response.json();
        })
        .then((payload) => {
          matcherinoMapStats = Array.isArray(payload && payload.records) ? payload.records : [];
          return matcherinoMapStats;
        })
        .catch((error) => {
          matcherinoMapStatsPromise = null;
          console.warn("[MAPAS] Picks/bans Matcherino por mapa indisponíveis:", error);
          return [];
        });
    }
    return matcherinoMapStatsPromise;
  }

  function criarDestaqueObjetivoMapa(modo, mapa) {
    const modoAtual = modoCanonico(modo);
    const gemGrab = modoAtual === "Gem Grab";
    const heist = modoAtual === "Heist";
    const hotZone = modoAtual === "Hot Zone";
    if (!gemGrab && !heist && !hotZone) return "";

    const titulo = gemGrab ? "GEM CARRIER" : heist ? "SAFE BREAKER" : "ZONE TIMER";
    const state = (window.BSC_FILTROS && typeof window.BSC_FILTROS.estado === "function")
      ? window.BSC_FILTROS.estado() : (window.FILTROS_AVANCADOS || {});
    const pageRegion = obterRegiaoAtualMapas();
    const regiao = String(state.regiao || pageRegion || "ALL").toUpperCase();
    const tipo = chaveNormalizada(state.tipo || "todos");
    const matcherinoAllowed = !tipo || ["todos", "all", "matcherino"].includes(tipo);
    const brawlers = new Map();
    let hasGem10PlusData = false;
    const exactDay = String(state.data || "").slice(0, 10);
    const fromDay = String(state.de || state.inicio || "").slice(0, 10);
    const toDay = String(state.ate || state.fim || "").slice(0, 10);
    const wantedTeam = String(state.time || "").trim();
    const wantedPlayer = String(state.player || "").trim();
    const wantedMode = String(state.modo || "").trim();
    const wantedMap = String(state.mapa || "").trim();
    const unsupportedGranularFilter = !!(state.game || state.set);

    (matcherinoAllowed && !unsupportedGranularFilter && Array.isArray(matcherinoBrawlerStats)
      ? matcherinoBrawlerStats : [])
      .filter((record) => {
        const actualRegion = String(record.regiao || "ALL").toUpperCase();
        if (regiao === "ALL" ? actualRegion !== "ALL" : actualRegion !== regiao) return false;
        if (chaveNormalizada(record.mapa) !== chaveNormalizada(mapa)) return false;
        if (modoCanonico(record.modo) !== modoAtual) return false;
        const day = String(record.data_adicao || "").slice(0, 10);
        if (exactDay && day !== exactDay) return false;
        if (fromDay && (!day || day < fromDay)) return false;
        if (toDay && (!day || day > toDay)) return false;
        if (wantedMode && chaveNormalizada(record.modo) !== chaveNormalizada(wantedMode)) return false;
        if (wantedMap && chaveNormalizada(record.mapa) !== chaveNormalizada(wantedMap)) return false;
        if (wantedTeam && chaveNormalizada(record.id_time) !== chaveNormalizada(wantedTeam) &&
            chaveNormalizada(record.nome_time) !== chaveNormalizada(wantedTeam)) return false;
        if (wantedPlayer && chaveNormalizada(record.tag) !== chaveNormalizada(wantedPlayer) &&
            chaveNormalizada(record.name) !== chaveNormalizada(wantedPlayer)) return false;
        return true;
      })
      .forEach((record) => {
        const nome = String(record.brawler || "").trim();
        const key = chaveNormalizada(nome);
        if (!key) return;
        const item = brawlers.get(key) || {
          brawler: nome,
          gemTotal: 0, gemSamples: 0, gem10plusGames: 0,
          safeTotal: 0, safeSamples: 0,
          zoneSecondsTotal: 0, zoneSamples: 0,
          builds: new Map(),
        };
        item.gemTotal += numero(record.gems_collected_total);
        item.gemSamples += numero(record.gems_collected_samples);
        if (Object.prototype.hasOwnProperty.call(record, "gem_10plus_games")) {
          hasGem10PlusData = true;
          item.gem10plusGames += numero(record.gem_10plus_games);
        }
        item.safeTotal += numero(record.safe_damage_total);
        item.safeSamples += numero(record.safe_damage_samples);
        item.zoneSecondsTotal += numero(record.zone_time_seconds_total);
        item.zoneSamples += numero(record.zone_time_samples);

        (record.builds || []).forEach((build) => {
          const gadget = String(build && build.gadget || "").trim();
          const starPower = String(build && build.star_power || "").trim();
          if (!gadget && !starPower) return;
          const buildKey = chaveNormalizada(gadget) + "||" + chaveNormalizada(starPower);
          const choice = item.builds.get(buildKey) || { gadget, starPower, uses: 0 };
          choice.uses += numero(build.uses);
          item.builds.set(buildKey, choice);
        });
        brawlers.set(key, item);
      });

    const ranking = Array.from(brawlers.values()).map((item) => ({
      ...item,
      gemAverage: item.gemSamples ? item.gemTotal / item.gemSamples : 0,
      safeAverage: item.safeSamples ? item.safeTotal / item.safeSamples : 0,
      zoneAverageSeconds: item.zoneSamples ? item.zoneSecondsTotal / item.zoneSamples : 0,
    })).filter((item) => gemGrab
      ? item.gemSamples > 0
      : heist ? item.safeSamples > 0
        : item.zoneSamples > 0
    ).sort((a, b) => {
      if (gemGrab) return hasGem10PlusData
        ? b.gem10plusGames - a.gem10plusGames ||
          b.gemAverage - a.gemAverage || b.gemSamples - a.gemSamples ||
          a.brawler.localeCompare(b.brawler)
        : b.gemAverage - a.gemAverage || b.gemSamples - a.gemSamples ||
          a.brawler.localeCompare(b.brawler);
      if (heist) return b.safeAverage - a.safeAverage ||
        b.safeTotal - a.safeTotal || b.safeSamples - a.safeSamples ||
        a.brawler.localeCompare(b.brawler);
      return b.zoneAverageSeconds - a.zoneAverageSeconds ||
        b.zoneSecondsTotal - a.zoneSecondsTotal || b.zoneSamples - a.zoneSamples ||
        a.brawler.localeCompare(b.brawler);
    }).slice(0, 3);

    const empty = (message) =>
      '<section class="mapas-section mapas-objective-highlight">' +
        '<div class="mapas-section-title"><span>' + titulo + '</span><small>' + escapeHtml(mapa) + '</small></div>' +
        '<div class="mapas-empty">' + message + '</div></section>';
    if (!ranking.length) {
      const reason = !matcherinoAllowed
        ? "O filtro atual não inclui Matcherino."
        : unsupportedGranularFilter
          ? "Não há dados de objetivo disponíveis para esse filtro de Game/Set."
          : "Ainda não há amostras de objetivo para este mapa com os filtros atuais.";
      return empty(reason);
    }

    const formatInteger = (value) => Math.trunc(Number(value) || 0).toLocaleString("pt-BR", {
      maximumFractionDigits: 0,
    });
    const formatOneDecimal = (value) => Number(value || 0).toLocaleString("pt-BR", {
      maximumFractionDigits: 1,
    });
    const formatTimer = (value) => {
      let seconds = Math.max(0, Math.round(Number(value) || 0));
      const minutes = Math.floor(seconds / 60);
      seconds %= 60;
      return String(minutes).padStart(2, "0") + ":" + String(seconds).padStart(2, "0");
    };

    const rows = ranking.map((item, index) => {
      const build = Array.from(item.builds.values())
        .sort((a, b) => b.uses - a.uses ||
          a.gadget.localeCompare(b.gadget) || a.starPower.localeCompare(b.starPower))[0] || null;
      let buildIcons = "";
      if (build) {
        try {
          const api = window.BSC_BRAWLER_CLASS;
          if (api && typeof api.abilityIconMarkup === "function") {
            if (build.gadget) buildIcons += api.abilityIconMarkup(item.brawler, build.gadget, "gadget", "mapas-objective-build-icon");
            if (build.starPower) buildIcons += api.abilityIconMarkup(item.brawler, build.starPower, "starPower", "mapas-objective-build-icon");
          }
        } catch (_) {}
      }
      const buildName = build
        ? [build.gadget, build.starPower].filter(Boolean).map(escapeHtml).join(" + ")
        : "Sem build registrada neste mapa";

      let metricLabel = "";
      let metricValue = "";
      let metricDetail = "";
      if (gemGrab) {
        metricLabel = hasGem10PlusData
          ? "PARTIDAS COM 10+ GEMAS"
          : "GEMAS MÉDIAS POR GAME · ATUALIZANDO CONTAGEM 10+";
        metricValue = hasGem10PlusData
          ? formatInteger(item.gem10plusGames)
          : formatOneDecimal(item.gemAverage);
        metricDetail = formatOneDecimal(item.gemAverage) + " gemas médias por game · " +
          formatInteger(item.gemSamples) + " games com estatística";
      } else if (heist) {
        metricLabel = "DANO MÉDIO NO COFRE POR GAME";
        metricValue = formatInteger(item.safeAverage);
        metricDetail = formatInteger(item.safeSamples) + " games com estatística";
      } else {
        metricLabel = "ZONE TIMER MÉDIO POR GAME";
        metricValue = formatTimer(item.zoneAverageSeconds);
        metricDetail = formatInteger(item.zoneSamples) + " games com estatística";
      }

      return '<div class="mapas-objective-row">' +
        '<span class="mapas-objective-rank">' + (index + 1) + '</span>' +
        '<div class="mapas-objective-brawler">' +
          '<img src="' + escapeHtml(brawlerPinUrlSafe(item.brawler)) + '" alt="' + escapeHtml(item.brawler) + '" loading="lazy" onerror="this.onerror=null;this.src=\'brawlers/default.png\'">' +
          '<div><strong>' + escapeHtml(item.brawler) + '</strong><small>' + titulo + '</small></div>' +
        '</div>' +
        '<div class="mapas-objective-stat"><small>' + metricLabel + '</small><strong>' + metricValue + '</strong><span>' + metricDetail + '</span></div>' +
        '<div class="mapas-objective-build"><small>BUILD MAIS UTILIZADA NO MAPA</small><div>' + buildIcons + '<strong>' + buildName + '</strong></div>' +
          (build ? '<span>' + formatInteger(build.uses) + ' usos registrados</span>' : '') +
        '</div>' +
      '</div>';
    }).join("");

    return '<section class="mapas-section mapas-objective-highlight">' +
      '<div class="mapas-section-title"><span>' + titulo + '</span><small>' + escapeHtml(mapa) + '</small></div>' +
      '<div class="mapas-objective-list">' + rows + '</div>' +
    '</section>';
  }

  function criarTabelaPicksBansUnificada(dados, modo, mapa) {
    const historical = new Map();
    const seen = new Set();
    (dados.sets || []).forEach((set) => (set.games || []).forEach((game) => {
      (game.linhas || []).forEach((row) => {
        const name = String(row && row.pick || "").trim();
        const matchId = String(row && row.id_partida || game.id || "");
        const tag = String(row && (row.player_tag || row.tag) || "");
        const teamId = String(row && row.id_time || "");
        if (!name || !matchId || chaveNormalizada(name) === "buzzlightyear") return;
        if (String(row.tipo || "").toLowerCase() === "matcherino" || matchId.toLowerCase().startsWith("mtcr_")) return;
        const unique = [matchId, teamId, tag || name, chaveNormalizada(name)].join("|");
        if (seen.has(unique)) return;
        seen.add(unique);
        const key = chaveNormalizada(name);
        const item = historical.get(key) || { brawler: name, scrim: 0, tournament: 0 };
        const type = String(row.tipo || "").toLowerCase();
        if (type.indexOf("tournament") >= 0 || type.indexOf("torneio") >= 0) item.tournament++;
        else item.scrim++;
        historical.set(key, item);
      });
    }));

    const region = obterRegiaoAtualMapas();
    const matcherino = new Map();
    const matcherinoRecords = (matcherinoMapStats || []).filter((record) =>
      String(record.regiao || "ALL").toUpperCase() === region &&
      chaveNormalizada(record.mapa) === chaveNormalizada(mapa) &&
      (String(modo).toUpperCase() === "ALL" || modoCanonico(record.modo) === modoCanonico(modo))
    );
    const loadouts = new Map();
    (matcherinoBrawlerStats || []).filter((record) =>
      String(record.regiao || "ALL").toUpperCase() === region &&
      chaveNormalizada(record.mapa) === chaveNormalizada(mapa) &&
      (String(modo).toUpperCase() === "ALL" || modoCanonico(record.modo) === modoCanonico(modo))
    ).forEach((record) => {
      const key = chaveNormalizada(record.brawler);
      if (!key) return;
      const bucket = loadouts.get(key) || { gadget: {}, starPower: {} };
      (record.gadgets || []).forEach((choice) => {
        const name = String(choice && choice.name || "").trim();
        if (name) bucket.gadget[name] = (bucket.gadget[name] || 0) + (Number(choice.uses) || 0);
      });
      (record.star_powers || []).forEach((choice) => {
        const name = String(choice && choice.name || "").trim();
        if (name) bucket.starPower[name] = (bucket.starPower[name] || 0) + (Number(choice.uses) || 0);
      });
      loadouts.set(key, bucket);
    });
    const bestChoice = (source) => Object.keys(source || {}).sort((a, b) => source[b] - source[a] || a.localeCompare(b))[0] || "—";
    const matcherinoTotals = matcherinoRecords.reduce((total, record) => ({
      picks: total.picks + (Number(record.total_picks) || 0),
      games: total.games + (Number(record.games) || 0),
      matches: total.matches + (Number(record.matches) || Math.ceil((Number(record.games) || 0) / 3)),
    }), { picks: 0, games: 0, matches: 0 });
    matcherinoRecords.forEach((record) => (record.brawlers || []).forEach((item) => {
      const key = chaveNormalizada(item.brawler);
      if (!key) return;
      const bucket = matcherino.get(key) || { brawler: item.brawler, picks: 0, bans: 0, pickGames: 0, banGames: 0, banMatches: 0 };
      bucket.picks += Number(item.picks) || 0;
      bucket.bans += Number(item.bans) || 0;
      bucket.pickGames += Number(item.pick_games) || 0;
      bucket.banGames += Number(item.ban_games) || 0;
      bucket.banMatches += Number(item.ban_matches) || Math.ceil((Number(item.ban_games) || 0) / 3);
      matcherino.set(key, bucket);
    }));

    const keys = new Set([...historical.keys(), ...matcherino.keys()]);
    const rows = Array.from(keys).map((key) => {
      const old = historical.get(key) || { brawler: "", scrim: 0, tournament: 0 };
      const current = matcherino.get(key) || { brawler: "", picks: 0, bans: 0, pickGames: 0, banGames: 0, banMatches: 0 };
      const name = old.brawler || current.brawler;
      const kit = loadouts.get(key) || { gadget: {}, starPower: {} };
      return {
        name, scrim: old.scrim, tournament: old.tournament,
        picks: current.picks, bans: current.bans,
        pickRate: matcherinoTotals.picks ? current.picks / matcherinoTotals.picks * 100 : 0,
        banRate: matcherinoTotals.matches ? current.banMatches / matcherinoTotals.matches * 100 : 0,
        gadget: bestChoice(kit.gadget), starPower: bestChoice(kit.starPower),
      };
    }).filter((item) => (item.scrim + item.tournament + item.picks) > 0)
      .sort((a, b) => (b.scrim + b.tournament + b.picks) - (a.scrim + a.tournament + a.picks) ||
        b.picks - a.picks || a.name.localeCompare(b.name)).slice(0, 15);

    const abilityIcon = (item, kind) => {
      try {
        const api = window.BSC_BRAWLER_CLASS;
        if (item && api && typeof api.abilityIconMarkup === "function") {
          return api.abilityIconMarkup(item.name, kind === "gadget" ? item.gadget : item.starPower, kind, "mapas-build-icon");
        }
      } catch (_) {}
      return "";
    };
    return '<section class="mapas-section mapas-unified-picks-bans"><div class="mapas-section-title"><span>PICKS E BANS POR BRAWLER</span><small>Scrims · Torneios · Matcherino · ' + escapeHtml(region) + '</small></div>' +
      (rows.length
        ? '<div class="mapas-table-wrap"><table class="excel-table mapas-table"><thead><tr><th>BRAWLER</th><th>SCRIM PICKS</th><th>TOURNAMENT PICKS</th><th>MATCHERINO PICKS</th><th>MATCHERINO BANS</th><th>PICK RATE</th><th>BAN RATE</th><th>GADGET MAIS USADO</th><th>STAR POWER MAIS USADA</th></tr></thead><tbody>' +
          rows.map((item) => '<tr><td class="mapas-pick-order-brawler"><img src="' + escapeHtml(brawlerIconUrlSafe(item.name)) + '" alt="" title="' + escapeHtml(item.name) + '" loading="lazy"><strong>' + escapeHtml(item.name) + '</strong></td><td>' + item.scrim + '</td><td>' + item.tournament + '</td><td>' + item.picks + '</td><td>' + item.bans + '</td><td>' + item.pickRate.toFixed(1) + '%</td><td>' + item.banRate.toFixed(1) + '%</td><td>' + abilityIcon(item, "gadget") + '</td><td>' + abilityIcon(item, "starPower") + '</td></tr>').join("") +
          '</tbody></table></div>'
        : '<div class="mapas-empty">Ainda não há picks ou bans publicados para este mapa.</div>') + '</section>';
  }

  function renderizarDetalhesMapa(modo, mapa) {
    const painel = document.getElementById("painel-info-mapa");
    if (!painel) return;
    window.__BSC_MAP_DETAIL_SELECTION = { mode: modo, map: mapa };

    const chave = `${chaveNormalizada(modo)}|||${chaveNormalizada(mapa)}`;
    const selectedTableKey = chaveNormalizada(chave);

    if (!mapaDadosCache[chave]) {
      mapaDadosCache[chave] = construirEstatisticas(modo, mapa);
    }

    const dados = mapaDadosCache[chave];

    const melhoresTimes = [...dados.times]
      .sort(
        (a, b) => b.winRate - a.winRate || b.wins - a.wins || b.games - a.games
      )
      .slice(0, 5);

    const pioresTimes = [...dados.times]
      .sort(
        (a, b) => a.winRate - b.winRate || a.wins - b.wins || b.games - a.games
      )
      .slice(0, 5);

    const agregarEntreTimes = (lista, pickField) => {
      const agrupados = new Map();
      (lista || []).forEach(function(item){
        const picks = (item[pickField] || []).slice().sort(function(a,b){return String(a).localeCompare(String(b));});
        if(!picks.length)return;
        const key = picks.map(chaveNormalizada).join('|||');
        const group = agrupados.get(key) || { brawlers: pickField === 'brawlers' ? picks : undefined,
          comp: pickField === 'comp' ? picks : undefined, games:0, wins:0, losses:0, teamMap:new Map() };
        group.games += Number(item.games)||0;
        group.wins += Number(item.wins)||0;
        group.losses += Number(item.losses)||0;
        const teamId=String(item.teamId||'');
        if(teamId){
          const team=group.teamMap.get(teamId)||{id:teamId,name:item.teamName||teamId,games:0};
          team.games += Number(item.games)||0;
          group.teamMap.set(teamId,team);
        }
        agrupados.set(key,group);
      });
      return Array.from(agrupados.values()).map(function(group){
        group.teams=Array.from(group.teamMap.values()).sort(function(a,b){return b.games-a.games||a.name.localeCompare(b.name);}).slice(0,3);
        group.winRate=group.games?100*group.wins/group.games:0;
        delete group.teamMap;
        return group;
      }).sort(function(a,b){return b.games-a.games||b.winRate-a.winRate;}).slice(0,5);
    };
    const melhoresSinergias = agregarEntreTimes(dados.sinergias,'brawlers');
    const melhoresComps = agregarEntreTimes(dados.comps,'comp');

    painel.innerHTML = ` <div class="mapas-header"> <div> <div class="mapas-mode-label">${escapeHtml(modo)}</div> <h2>${escapeHtml(mapa)}</h2> <div class="mapas-subtitle"> ${dados.sets.reduce( (total, set) => total + (Array.isArray(set.games) ? set.games.length : 0), 0 )} GAMES analisados </div> </div> <img class="mapas-main-image" src="element/maps/${escapeHtml(formatImgSafe(mapa))}.png" onerror="this.style.display='none'" > </div> <div data-map-objective-highlight></div> ${criarRadarClassesMapas(dados)} <section class="mapas-section mapas-pick-order-grid">${criarTabelaPickOrder(dados.firstPicks,dados.totalFirstPicks,"MELHORES FIRST PICKS")}${criarTabelaPickOrder(dados.lastPicks,dados.totalLastPicks,"MELHORES LAST PICKS")}</section> <section class="mapas-section"> <div class="mapas-section-title"> <span>MELHORES TIMES</span> <small>Contado por GAME</small> </div> ${criarTabelaTimes(melhoresTimes)} </section> <section class="mapas-section"> <div class="mapas-section-title"> <span>PIORES TIMES</span> <small>Top 5 com menor WinRate</small> </div> ${criarTabelaTimes(pioresTimes)} </section> <section class="mapas-section"> <div class="mapas-section-title"> <span>MELHORES SINERGIAS</span> <small>Par de brawlers do mesmo time, contado por GAME</small> </div> ${criarTabelaSinergias(melhoresSinergias)} </section> <section class="mapas-section"> <div class="mapas-section-title"> <span>MELHORES COMPS</span> <small>Trio do mesmo time, contado por GAME</small> </div> ${criarTabelaComps(melhoresComps)} </section> `;
    const tableHost = document.createElement("div");
    tableHost.setAttribute("data-map-pick-ban-table", selectedTableKey);
    tableHost.innerHTML = criarTabelaPicksBansUnificada(dados, modo, mapa);
    const mapHeader = painel.querySelector(".mapas-header");
    const objectiveHost = painel.querySelector("[data-map-objective-highlight]");
    if (objectiveHost) {
      objectiveHost.setAttribute("data-map-objective-key", selectedTableKey);
      objectiveHost.insertAdjacentElement("afterend", tableHost);
    } else if (mapHeader) {
      mapHeader.insertAdjacentElement("afterend", tableHost);
    }
    const classCatalogReady = window.BSC_BRAWLER_CLASS && typeof window.BSC_BRAWLER_CLASS.load === "function"
      ? window.BSC_BRAWLER_CLASS.load().catch((error) => { console.warn("[MAPAS] Catálogo de ícones de builds indisponível:", error); return false; })
      : Promise.resolve(false);
    Promise.all([carregarMatcherinoMapStats(), carregarMatcherinoBrawlerStats(), classCatalogReady]).then(() => {
      const host = painel.querySelector("[data-map-pick-ban-table]");
      if (!host || chaveNormalizada(host.getAttribute("data-map-pick-ban-table")) !== selectedTableKey) return;
      host.innerHTML = criarTabelaPicksBansUnificada(dados, modo, mapa);
      const objective = painel.querySelector("[data-map-objective-highlight]");
      if (objective && chaveNormalizada(objective.getAttribute("data-map-objective-key")) === selectedTableKey) {
        objective.innerHTML = criarDestaqueObjetivoMapa(modo, mapa);
      }
    });

  }

  function limparCacheEAtualizarMapas() {
    mapaDadosCache = {};
    renderizarSidebarMapas();
  }

  // O radar depende do catálogo de classes carregado de forma assíncrona.
  window.addEventListener("bsc:class-ready", () => {
    if (mapaSelecionado) renderizarDetalhesMapa(mapaSelecionado.modo, mapaSelecionado.mapa);
  });

  function telaMapasEstaAtiva() {
    const screen = document.getElementById("tela-mapas");
    return Boolean(
      window.__BSC_ACTIVE_SCREEN === "tela-mapas" ||
      (screen && screen.classList.contains("tela-ativa"))
    );
  }

  function instalarIntegracaoComApp() {
    if (window.__MAPAS_FILTER_LISTENER) return;
    window.__MAPAS_FILTER_LISTENER = true;

    // Atualiza sempre que o utilizador abre MAPS. O app já dispara este evento
    // no BSC_RENDER_SCREEN(), inclusive quando o CSV terminou de carregar
    // enquanto a tela estava oculta.
    window.addEventListener("bscinfos:maps-screen-active", function () {
      limparCacheEAtualizarMapas();
    });

    // Se os dados terminarem de carregar já com MAPS aberta, redesenha.
    window.addEventListener("bscinfos:data-ready", function () {
      if (telaMapasEstaAtiva()) limparCacheEAtualizarMapas();
    });

    // Mudanças nos filtros só atualizam a tela quando ela está visível.
    window.addEventListener("bscinfos:filters-applied", function () {
      if (telaMapasEstaAtiva()) limparCacheEAtualizarMapas();
    });
  }

  document.addEventListener("DOMContentLoaded", () => {
    instalarIntegracaoComApp();
    renderizarSidebarMapas();

    /* * O CSV é carregado de forma assíncrona pelo app.js. * Fazemos pequenas verificações até os dados aparecerem, * sem alterar o fluxo original do aplicativo. */
    let tentativas = 0;

    const timer = setInterval(() => {
      tentativas++;

      instalarIntegracaoComApp();

      let quantidade = 0;

      try {
        if (typeof dadosBrutos !== "undefined") {
          quantidade = Array.isArray(dadosBrutos) ? dadosBrutos.length : 0;
        }
      } catch (_) {}

      if (quantidade > 0 || tentativas >= 30) {
        limparCacheEAtualizarMapas();
        clearInterval(timer);
      }
    }, 500);
  });

  /* * Se o usuário entrar na tela MAPAS depois do carregamento, * ela é renderizada novamente. */
  /* * NAVEGAÇÃO DOS MAPAS * -------------------------------------------------------- * Não usamos mais onclick inline nos botões. * O app.js possui outros listeners de clique e, dependendo * da ordem em que os arquivos são carregados, o clique podia * não chegar à função de seleção. * * Este listener usa CAPTURE e fica no document para garantir * que qualquer mapa clicado seja selecionado, mesmo depois * que a sidebar seja reconstruída dinamicamente. */
  document.addEventListener(
    "click",
    (event) => {
      const alvo = event.target.closest?.("#sidebar-mapas .mapas-sidebar-item");

      if (alvo) {
        event.preventDefault();
        event.stopPropagation();

        const modo = alvo.getAttribute("data-modo") || "";
        const mapa = alvo.getAttribute("data-mapa") || "";

        if (
          modo &&
          mapa &&
          typeof window.selecionarMapaAnalise === "function"
        ) {
          window.selecionarMapaAnalise(modo, mapa);
        }

        return;
      }

      // A navegação de MAPAS dispara bscinfos:maps-screen-active; sem segundo redesenho.
    },
    true
  );

  /* * Também suporta chamadas programáticas/teclado nos botões * criados dinamicamente pela sidebar. */
  document.addEventListener(
    "keydown",
    (event) => {
      if (event.key !== "Enter" && event.key !== " ") return;

      const alvo = event.target.closest?.("#sidebar-mapas .mapas-sidebar-item");
      if (!alvo) return;

      event.preventDefault();

      const modo = alvo.getAttribute("data-modo") || "";
      const mapa = alvo.getAttribute("data-mapa") || "";

      if (modo && mapa && typeof window.selecionarMapaAnalise === "function") {
        window.selecionarMapaAnalise(modo, mapa);
      }
    },
    true
  );
  window.addEventListener("bsc:class-ready", function () {
    const selected = window.__BSC_MAP_DETAIL_SELECTION;
    const panel = document.getElementById("painel-info-mapa");
    if (selected && panel && panel.isConnected) renderizarDetalhesMapa(selected.mode, selected.map);
  });

})();
