let dadosBrutos = [];
let dadosFiltrados = [];
let dadosBans = [];
let dadosBansFiltrados = [];
let listaBrawlers = [];
let brawlerSelecionado = null;
let timeSelecionado = null;
let cacheDetalhesBrawlerFonte = null;
let cacheDetalhesBrawlerBansFonte = null;
let cacheDetalhesBrawlerHtml = new Map();
let _timesDesconhecidosProcessados = false;
let _historicoPartidasFonte = null;
let _historicoPartidasIndex = null;
// Índices por referência de array: trocar de filtro/tela não deve reagrupar o mesmo histórico.
const _historicoIndicesPorFonte = new WeakMap();
const _historicoMetadadosPorFonte = new WeakMap();
const _bscFiltroMetadadosPorLinha = new WeakMap();

function obterMetadadosFiltroLinha(row){
    if(!row||typeof row!=='object')return {year:'',month:'',day:'',isMatcherino:false,isTournament:false,type:''};
    const cached=_bscFiltroMetadadosPorLinha.get(row);
    if(cached)return cached;
    const rawDate=String(row.data_adicao||'').split(' ')[0];
    const isoParts=rawDate.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    const brParts=rawDate.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
    const id=String(row.id_partida||'').toLowerCase();
    const type=String(row.tipo||'');
    const meta={
        hasDate:!!row.data_adicao,
        year:isoParts?isoParts[1]:brParts?brParts[3]:'',
        month:isoParts?isoParts[2]:brParts?brParts[2].padStart(2,'0'):'',
        day:isoParts?isoParts[3]:brParts?brParts[1].padStart(2,'0'):'',
        isMatcherino:type==='matcherino'||id.startsWith('mtcr_'),
        isTournament:type==='tournament'&&!id.startsWith('mtcr_'),
        type:type
    };
    _bscFiltroMetadadosPorLinha.set(row,meta);
    return meta;
}

function obterMatcherinoMatchesNormalizadas(source){
    source=Array.isArray(source)?source:[];
    if(window.__BSC_MATCHERINO_MATCHES_SOURCE===source&&Array.isArray(window.__BSC_MATCHERINO_MATCHES_NORMALIZED)){
        return window.__BSC_MATCHERINO_MATCHES_NORMALIZED;
    }
    const normalized=source.map(function(row){
        const copy=Object.assign({},row);
        const rawDate=String(copy.data_adicao||'');
        if(rawDate&&rawDate.indexOf('/')<0){
            const date=new Date(rawDate);
            if(!Number.isNaN(date.getTime())){
                const pad=value=>String(value).padStart(2,'0');
                copy.data_adicao=pad(date.getDate())+'/'+pad(date.getMonth()+1)+'/'+date.getFullYear()+' '+pad(date.getHours())+':'+pad(date.getMinutes());
            }
        }
        copy.tipo='matcherino';
        return copy;
    });
    window.__BSC_MATCHERINO_MATCHES_SOURCE=source;
    window.__BSC_MATCHERINO_MATCHES_NORMALIZED=normalized;
    return normalized;
}

window.__BSC_CSV_READY = false;
// O catálogo completo Matcherino agora carrega sob demanda na tela SCRIMS.
// Não refaça todo o histórico principal quando o catálogo de torneios abrir.

const _REGIAO = window.REGIAO_ATUAL ? window.REGIAO_ATUAL.toUpperCase() : "SA";
// ========================================================
// 1. CONFIGURAÇÃO DE ROTAÇÃO DE MAPAS MENSAL
// ========================================================
const ROTACAO_MAPAS = {
    "2026": {
        "06": { 
            "Brawl Ball": ["Pinhole Punt", "Sneaky Fields", "Triple Dribble"], 
            "Gem Grab": ["Hard Rock Mine", "Crystal Arcade", "Gem Fort"],
            "Hot Zone": ["Dueling Beetles", "Open Business", "Ring of Fire"],
            "Heist": ["Safe Zone", "Kaboom Canyon", "Pit Stop"],
            "Bounty": ["Hideout", "Shooting Star", "Layer Cake"],
            "Knockout": ["Goldarm Gulch", "Out in the Open", "New Horizons"]
            },
        "07": { 
            "Brawl Ball": ["Pinhole Punt", "Pinball Dreams", "Triple Dribble"], 
            "Gem Grab": ["Hard Rock Mine", "Crystal Arcade", "Gem Fort"],
            "Hot Zone": ["Dueling Beetles", "Open Business", "Ring of Fire"],
            "Heist": ["Safe Zone", "Kaboom Canyon", "Pit Stop"],
            "Bounty": ["Hideout", "Dry Season", "Layer Cake"],
            "Knockout": ["Goldarm Gulch", "Out in the Open", "New Horizons"]        
            },
        "08": { 
            "Brawl Ball": ["Beach Ball", "Pinball Dreams", "Triple Dribble"], 
            "Gem Grab": ["Hard Rock Mine", "Crystal Arcade", "Deathcap Trap"],
            "Hot Zone": ["Dueling Beetles", "Open Business", "Ring of Fire"],
            "Heist": ["Hot Potato", "Safe Zone", "Kaboom Canyon"],
            "Bounty": ["Dry Season", "Hideout", "Layer Cake"],
            "Knockout": ["Goldarm Gulch", "Out in the Open", "Belle's Rock"]        
            }
        }
    };

       
// ========================================================
// 2. ROSTER AUTOMÁTICO DO GERADOR.PY
// --------------------------------------------------------
// NÃO existe mais roster por ano/mês/data aqui.
// A fonte oficial dos players é o data/rosters.json gerado pelo
// gerador.py a partir do IGL cadastrado em MAPEAMENTO_PLAYERS.
//
// Cada registro do data/rosters.json tem:
//   IGL/principal -> nome, id_time, nome_time, regiao
//   jogadores[]   -> os 2 companheiros encontrados no histórico
//
// A tela TIMES transforma isso em:
//   principal + companheiro 1 + companheiro 2
// ========================================================
let ROSTERS_AUTOMATICOS = {};

function normalizarTagRoster(tag) {
    if (!tag) return '';
    let valor = String(tag).trim().toUpperCase();
    if (!valor || valor === '#') return '';
    // Corrige tags que eventualmente vierem como 2UQV...#
    if (valor.endsWith('#') && !valor.startsWith('#')) valor = '#' + valor.slice(0, -1);
    if (!valor.startsWith('#')) valor = '#' + valor;
    return valor;
}

function copiarJogadorRoster(jogador) {
    if (!jogador || typeof jogador !== 'object') return null;
    const tag = normalizarTagRoster(jogador.tag || jogador.id || jogador.player_tag);
    if (!tag) return null;
    return {
        tag,
        nick: jogador.nick || jogador.nome || jogador.name || jogador.player_name || 'Player',
        stats_since: String(jogador.stats_since || jogador.statsSince || '').trim().slice(0, 10)
    };
}

function adicionarJogadorUnico(lista, jogador) {
    const j = copiarJogadorRoster(jogador);
    if (!j) return;
    if (!lista.some(x => normalizarTagRoster(x.tag) === j.tag)) lista.push(j);
}

function normalizarRostersAutomaticos(dados) {
    const resultado = {};
    if (!dados || typeof dados !== 'object' || Array.isArray(dados)) return resultado;

    // Aceita também { ROSTERS_AUTOMATICOS: {...} } caso o arquivo venha nesse formato.
    if (dados.ROSTERS_AUTOMATICOS && typeof dados.ROSTERS_AUTOMATICOS === 'object') {
        dados = dados.ROSTERS_AUTOMATICOS;
    }

    // Tags que aparecem como chave/principal no gerador nunca podem ser
    // reutilizadas como companheiros de outro time.
    const tagsPrincipais = new Set(Object.entries(dados).map(([tagChave, registro]) =>
        normalizarTagRoster(registro && (registro.tag || registro.id || tagChave))
    ).filter(Boolean));

    // Tags principais publicadas pelo gerador.py para cada time/região.
    const chavesPorTime = new Map();
    Object.entries(dados).forEach(([tagChave, registro]) => {
        if (!registro || typeof registro !== 'object' || registro.player_chave !== true) return;
        const id = String(registro.id_time || '').trim().toUpperCase();
        const region = String(registro.regiao || 'SA').trim().toUpperCase();
        if (!id || /^(?:UNK|OPONENTE_|MIX_)/i.test(id)) return;
        const key = region + '::' + id;
        if (!chavesPorTime.has(key)) chavesPorTime.set(key, []);
        const tag = normalizarTagRoster(registro.tag || registro.id || tagChave);
        if (tag && !chavesPorTime.get(key).includes(tag)) chavesPorTime.get(key).push(tag);
    });
    // Compatibilidade enquanto o histórico JSON antigo ainda não tem a flag.
    const temMarcadoresChave = Object.values(dados).some(registro =>
        registro && typeof registro === 'object' &&
        Object.prototype.hasOwnProperty.call(registro, 'player_chave')
    );
    if (!temMarcadoresChave) {
        Object.entries(dados).forEach(([tagChave, registro]) => {
            if (!registro || typeof registro !== 'object') return;
            const id = String(registro.id_time || '').trim().toUpperCase();
            const region = String(registro.regiao || 'SA').trim().toUpperCase();
            if (!id || /^(?:UNK|OPONENTE_|MIX_)/i.test(id)) return;
            const key = region + '::' + id;
            if (chavesPorTime.has(key)) return;
            const tag = normalizarTagRoster(registro.tag || registro.id || tagChave);
            if (tag) chavesPorTime.set(key, [tag]);
        });
    }

    // Agrupa pelo ID DO TIME. Assim, se houver mais de um registro principal
    // para o mesmo time, os jogadores continuam pertencendo ao mesmo time.
    const timesPorId = new Map();

    Object.entries(dados).forEach(([tagChave, registro]) => {
        if (!registro || typeof registro !== 'object') return;

        const principal = copiarJogadorRoster({
            tag: registro.tag || registro.id || tagChave,
            nome: registro.nome || registro.nick || registro.name || 'Player',
            stats_since: registro.stats_since || registro.statsSince || ''
        });
        if (!principal) return;

        const idOriginal = String(registro.id_time || '').trim().toUpperCase();
        const nomeOriginal = String(registro.nome_time || '').trim();
        const idDesconhecido = !idOriginal || idOriginal.startsWith('UNK') || idOriginal.startsWith('OPONENTE_');
        const nomeDesconhecido = !nomeOriginal || /^(?:time\s+)?(?:desconhecid[oa]|unknown|unknow)(?:\s+t?\d+)?$/i.test(nomeOriginal);
        // Sem ID/nome real, cada principal recebe uma identidade própria: não agrupa todos os UNK num time só.
        const idTime = idDesconhecido || nomeDesconhecido ? 'PLAYER_' + principal.tag : idOriginal;
        const nomeTime = idDesconhecido || nomeDesconhecido ? (principal.nick || principal.nome || 'Player') + ' +2' : nomeOriginal;
        const regiao = String(registro.regiao || 'SA').trim().toUpperCase();

        // IDs de times podem se repetir entre regiões; mantenha CN separado.
        const chaveTime = `${regiao}::${idTime}`;
        if (!timesPorId.has(chaveTime)) {
            timesPorId.set(chaveTime, {
                id_time: idTime,
                nome_time: nomeTime,
                regiao,
                jogadores: [],
                player_chaves: chavesPorTime.get(chaveTime) || []
            });
        }

        const time = timesPorId.get(chaveTime);
        if (!time.nome_time || (time.nome_time === 'TIME DESCONHECIDO' || time.nome_time === 'Unknow')) time.nome_time = nomeTime;
        if (!time.regiao) time.regiao = regiao;

        // O IGL/principal sempre entra primeiro.
        adicionarJogadorUnico(time.jogadores, principal);

        // Depois entram EXATAMENTE os companheiros calculados pelo gerador.py.
        if (Array.isArray(registro.jogadores)) {
            registro.jogadores.slice(0, 2).forEach(j => {
                const tagCompanheiro = normalizarTagRoster(j && (j.tag || j.id || j.player_tag));
                if (!tagCompanheiro || (tagsPrincipais.has(tagCompanheiro) && tagCompanheiro !== principal.tag)) return;
                adicionarJogadorUnico(time.jogadores, j);
            });
        }

        // O roster oficial exibido pela tela TIMES é de no máximo 3 players.
        time.jogadores = time.jogadores.slice(0, 3);
    });

    // Converte para a estrutura que o restante do app já utiliza.
    timesPorId.forEach(time => {
        const regiao = time.regiao || 'SA';
        if (!resultado[regiao]) resultado[regiao] = {};
        if (!resultado[regiao]['TIMES AUTOMÁTICOS']) resultado[regiao]['TIMES AUTOMÁTICOS'] = [];
        resultado[regiao]['TIMES AUTOMÁTICOS'].push({
            id_time: time.id_time,
            nome_time: time.nome_time,
            regiao,
            jogadores: time.jogadores,
            player_chaves: time.player_chaves || [],
            tier: 'TIMES AUTOMÁTICOS'
        });
    });

    return resultado;
}

async function carregarRostersAutomaticos() {
    const fontes = ['data/rosters.json'];

    for (const fonte of fontes) {
        try {
            const resposta = await fetch(fonte, { cache: 'no-cache' });

            if (!resposta.ok) throw new Error(`HTTP ${resposta.status}`);

            const texto = await resposta.text();
            if (!texto.trim()) throw new Error('arquivo vazio');

            const dados = JSON.parse(texto);
            const normalizado = normalizarRostersAutomaticos(dados);
            const quantidadeTimes = Object.values(normalizado).reduce((total, reg) => {
                const lista = reg && Array.isArray(reg['TIMES AUTOMÁTICOS']) ? reg['TIMES AUTOMÁTICOS'] : [];
                return total + lista.length;
            }, 0);

            if (quantidadeTimes === 0) throw new Error('nenhum time válido encontrado no data/rosters.json');

            ROSTERS_AUTOMATICOS = normalizado;
            window.ROSTERS_AUTOMATICOS = normalizado;

            console.log(`[ROSTERS] ${quantidadeTimes} times carregados automaticamente de ${fonte}.`);
            return true;
        } catch (erro) {
            console.warn(`[ROSTERS] Falha ao carregar ${fonte}:`, erro);
        }
    }

    ROSTERS_AUTOMATICOS = {};
    window.ROSTERS_AUTOMATICOS = {};
    console.warn('[ROSTERS] data/rosters.json não pôde ser carregado. Nenhum roster automático foi criado.');
    return false;
}

let CONFIGURACAO_MANUAL_TIMES = {};

function atualizarRostersAtuais() {
    // O roster é ÚNICO e vem diretamente do rosters.json.
    // Filtros de ano/mês/dia continuam existindo para as ESTATÍSTICAS,
    // mas nunca alteram os players oficiais de um time.
    CONFIGURACAO_MANUAL_TIMES = JSON.parse(JSON.stringify(ROSTERS_AUTOMATICOS || {}));

    if (_REGIAO !== 'ALL' && !CONFIGURACAO_MANUAL_TIMES[_REGIAO]) {
        CONFIGURACAO_MANUAL_TIMES[_REGIAO] = { 'TIMES AUTOMÁTICOS': [] };
    }

    if (_REGIAO === 'ALL' && !CONFIGURACAO_MANUAL_TIMES.ALL) {
        CONFIGURACAO_MANUAL_TIMES.ALL = { 'TIMES AUTOMÁTICOS': [] };
    }

    carregarTimesSalvosLocal();
}

function carregarTimesSalvosLocal() {
    let salvos = JSON.parse(localStorage.getItem('customTeams_' + _REGIAO)) || [];
    if (!CONFIGURACAO_MANUAL_TIMES[_REGIAO] && _REGIAO !== "ALL") CONFIGURACAO_MANUAL_TIMES[_REGIAO] = {};
    if (_REGIAO === "ALL" && !CONFIGURACAO_MANUAL_TIMES["ALL"]) CONFIGURACAO_MANUAL_TIMES["ALL"] = { "TIMES AUTOMÁTICOS": [], "TIER ?": [], "TIMES REGISTRADOS": [] };

    let regAlvo = _REGIAO === "ALL" ? "ALL" : _REGIAO;
    if (!CONFIGURACAO_MANUAL_TIMES[regAlvo]) CONFIGURACAO_MANUAL_TIMES[regAlvo] = {};
    if (!CONFIGURACAO_MANUAL_TIMES[regAlvo]["TIMES REGISTRADOS"]) CONFIGURACAO_MANUAL_TIMES[regAlvo]["TIMES REGISTRADOS"] = [];

    salvos.forEach(t => {
        let tierAlvo = t.tier && t.tier.trim() !== '' ? t.tier : 'TIMES REGISTRADOS';
        if (!CONFIGURACAO_MANUAL_TIMES[regAlvo][tierAlvo]) CONFIGURACAO_MANUAL_TIMES[regAlvo][tierAlvo] = [];
        if (!CONFIGURACAO_MANUAL_TIMES[regAlvo][tierAlvo].find(e => e.id_time === t.id_time)) {
            CONFIGURACAO_MANUAL_TIMES[regAlvo][tierAlvo].push(t);
        }
    });

    // Mantemos o nome da função por compatibilidade com o restante do app,
    // mas ela NÃO trabalha mais com ano/mês/data.
    mesclarTimesSalvosEmRostersPorData();
}

function mesclarTimesSalvosEmRostersPorData() {
    if (_REGIAO === "ALL") return;

    let salvos = JSON.parse(localStorage.getItem('customTeams_' + _REGIAO)) || [];
    if (salvos.length === 0) return;

    const regAlvo = _REGIAO;
    if (!CONFIGURACAO_MANUAL_TIMES[regAlvo]) CONFIGURACAO_MANUAL_TIMES[regAlvo] = {};

    salvos.forEach(t => {
        let tierAlvo = t.tier && t.tier.trim() !== '' ? t.tier : 'TIMES REGISTRADOS';
        if (!CONFIGURACAO_MANUAL_TIMES[regAlvo][tierAlvo]) CONFIGURACAO_MANUAL_TIMES[regAlvo][tierAlvo] = [];

        const lista = CONFIGURACAO_MANUAL_TIMES[regAlvo][tierAlvo];
        if (!lista.find(e => e.id_time === t.id_time)) {
            lista.push({
                id_time: t.id_time,
                nome_time: t.nome_time,
                jogadores: t.jogadores,
                tier: tierAlvo
            });
        }
    });
}

function obterTiersDisponiveis() {
    let regAlvo = _REGIAO === "ALL" ? "ALL" : _REGIAO;
    let base = CONFIGURACAO_MANUAL_TIMES[regAlvo] || {};
    let tiers = Object.keys(base).filter(t => t !== 'TIER ?');
    let padrao = ['TIER S', 'TIER A', 'TIER B', 'TIER B-/C+', 'TIER C', 'TIMES REGISTRADOS'];
    padrao.forEach(p => { if (!tiers.includes(p)) tiers.push(p); });
    return tiers;
}

const formatImg = n => { if(!n) return 'default'; return n.toLowerCase().replace(/[^a-z0-9]/g, ''); };
const normalizarChave = n => { if(!n) return ''; return n.toLowerCase().replace(/[^a-z0-9]/g, ''); };

// ========================================================
// HELPERS DE LOGO DE TIME
// ========================================================
const teamLogoUrl = (id) => /^(?:UNK|OPONENTE_|MIX_|PLAYER_)/i.test(String(id || '').trim()) ? 'element/teams/unknow.png' : `element/teams/${String(id || '').toLowerCase()}.png`;
// ==========================================
// LIMITE DE FALLBACK DE IMAGENS
// Evita que brawlers/default.png (ou outros fallbacks)
// sejam solicitados infinitamente quando a imagem original não existe.
// Máximo de 10 requisições ao arquivo de fallback por carregamento da página.
// ==========================================
let _fallbackImagemCount = 0;
function fallbackImagem(img, fallback) {
    if (!img) return;

    // Cada imagem pode tentar o fallback somente uma vez.
    if (img.dataset.fallbackTentado === '1') {
        img.onerror = null;
        img.src = 'about:blank';
        return;
    }

    img.dataset.fallbackTentado = '1';

    // Depois de 10 requisições de fallback, não solicita mais default.png.
    if (_fallbackImagemCount >= 10) {
        img.onerror = null;
        img.src = 'about:blank';
        return;
    }

    _fallbackImagemCount++;
    img.onerror = null;
    img.src = fallback;

    // Se o próprio fallback também não existir, não tenta novamente.
    img.onerror = function() {
        this.onerror = null;
        this.src = 'about:blank';
    };
}

// "Desconhecido" / "Unknown" -> "Unknow" (ex.: "DESCONHECIDO T1" -> "Unknow T1")
function normalizarNomeTime(nome, linha) {
    const s = String(nome == null ? '' : nome).trim();
    const m = s.match(/^(?:time\s+)?(desconhecid[oa]|unknown|unknow)\s*(?:t?(\d+))?\s*$/i);
    if (!m) return s || 'Player +2';

    // Se o nome original é desconhecido, usa o nick de um dos três integrantes.
    const row = linha && typeof linha === 'object' ? linha : {};
    const tags = String(row.id_players || '').split(';').map(value => String(value || '').trim().toUpperCase());
    const names = String(row.name_players || '').split(';').map(value => String(value || '').trim());
    const ownTag = String(row.player_tag || '').trim().toUpperCase();
    const ownIndex = tags.findIndex(tag => tag === ownTag);
    const sideStart = ownIndex >= 0 ? Math.floor(ownIndex / 3) * 3 : 0;
    const sideNames = names.slice(sideStart, sideStart + 3);
    const generic = /^(?:unknow|unknown|desconhecid[oa]|player|bot|none|null)(?:\b|\s|$)/i;
    const nick = sideNames.find(value => value && !generic.test(value))
        || [row.player_name, row.nick, row.name].map(value => String(value || '').trim()).find(value => value && !generic.test(value))
        || tags[sideStart]
        || ownTag
        || 'Player';
    return String(nick).replace(/\s*\+\s*2$/i, '').trim() + ' +2';
}
const _idEhDesconhecido = (id) => { const u = String(id || '').toUpperCase(); return !u || u.startsWith('UNK') || u.startsWith('OPONENTE_'); };
const teamLogoFallback = (id) => 'element/teams/unknow.png';
const teamLogoOnError = (id) => `this.onerror=null; this.src='${teamLogoFallback(id)}';`;

function usuarioEhAdmin() {
    try {
        return typeof window.BSC_USER === 'function' &&
            String(window.BSC_USER() || '').trim().toLowerCase() === 'admin';
    } catch (_) { return false; }
}

function ehTimeDesconhecido(time) {
    const id = String(time && time.id_time || '').trim();
    const nome = String(time && time.nome_time || '').trim();
    return /^UNK|^OPONENTE_/i.test(id) ||
        /^(?:time\s+)?(?:unknow|unknown|desconhecid[oa])(?:\s+t?\d+)?$/i.test(nome);
}

const isTimeDaRegiaoAtual = (id) => {
    const regiaoEfetiva = (typeof FILTROS_AVANCADOS !== "undefined" && FILTROS_AVANCADOS.regiao) ? FILTROS_AVANCADOS.regiao : _REGIAO;
    if (regiaoEfetiva === "ALL") {
        for (let reg in CONFIGURACAO_MANUAL_TIMES) {
            for (let tier in CONFIGURACAO_MANUAL_TIMES[reg]) {
                if (CONFIGURACAO_MANUAL_TIMES[reg][tier].find(t => t.id_time === id)) return true;
            }
        }
        return false;
    }
    let reg = CONFIGURACAO_MANUAL_TIMES[regiaoEfetiva];
    if(!reg) return false;
    for(let tier in reg) {
        if(reg[tier].find(t => t.id_time === id)) return true;
    }
    return false;
};

function obterTimeValidoDoGerador(tagsArray, idTimeOpcional) {
    const tagsJogo = new Set((Array.isArray(tagsArray) ? tagsArray : []).map(normalizarTagRoster).filter(Boolean));
    const idAlvo = String(idTimeOpcional || '').trim().toUpperCase();
    // Somente data/rosters.json do gerador.py. Ignora times salvos/local/privados.
    for (const reg of Object.keys(ROSTERS_AUTOMATICOS || {})) {
        const tiers = ROSTERS_AUTOMATICOS[reg] || {};
        for (const tier of Object.keys(tiers)) {
            const teams = Array.isArray(tiers[tier]) ? tiers[tier] : [];
            for (const team of teams) {
                const id = String(team && team.id_time || '').trim().toUpperCase();
                if (!id || (idAlvo && id !== idAlvo) || /^(?:UNK|OPONENTE_|MIX_)/i.test(id)) continue;
                const keys = (Array.isArray(team.player_chaves) ? team.player_chaves : []).map(normalizarTagRoster).filter(Boolean);
                if (!keys.length || !keys.some(tag => tagsJogo.has(tag))) continue;
                const roster = (Array.isArray(team.jogadores) ? team.jogadores : [])
                    .map(p => normalizarTagRoster(p && (p.tag || p.id || p.player_tag))).filter(Boolean);
                const matches = roster.filter(tag => tagsJogo.has(tag)).length;
                if (roster.length >= 2 && matches >= 2) return { id: id, nome: team.nome_time, regiao: String(team.regiao || reg).toUpperCase() };
            }
        }
    }
    return null;
}

function encontrarTimePorRoster(tagsArray) {
    return obterTimeValidoDoGerador(tagsArray, '') || null;
}

// ========================================================
// CoreStats considera uma equipe identificada quando pelo menos
// 2 dos 3 jogadores da partida pertencem ao roster acompanhado.
// O terceiro pode ser substituto. IDs UNK/OPONENTE são tratados
// como lineups mistos, não como equipes profissionais conhecidas.
// ========================================================
function timeRosterCompleto(tagsDaPartida, idTime) {
    return !!obterTimeValidoDoGerador(tagsDaPartida, idTime);
}

// Nomes de lineups mistos:// Nomes de lineups mistos: um nickname identifica um único lineup.
const _BSC_MIXED_TEAM_NAMES = new Map();
const _BSC_MIXED_PLAYER_NAME_OWNER = new Map();

function nomearLineupMisto(partida, lado, tags, idMisto) {
    if (_BSC_MIXED_TEAM_NAMES.has(idMisto)) return _BSC_MIXED_TEAM_NAMES.get(idMisto);
    const ladoRows = lado === 'A' ? (partida.t0Full || []) : (partida.t1Full || []);
    const origem = ladoRows.concat(partida.linhasOriginais || []);
    const jogadores = tags.map(tag => {
        const row = origem.find(r => String(r.player_tag || r.tag || '').trim().toUpperCase() === tag);
        const nome = String(row && (row.player_name || row.nick || row.name || row.nome) || tag).trim();
        return { tag, nome: nome || tag };
    });
    const nomeEhPlayer = value => {
        const name = String(value || '').trim();
        return !!name && !/^(?:unknow|unknown|desconhecid[oa]|player|bot|none|null)(?:\b|\s|$)/i.test(name);
    };
    let escolhido = jogadores.find(p => nomeEhPlayer(p.nome) && !_BSC_MIXED_PLAYER_NAME_OWNER.has(p.tag))
        || jogadores.find(p => nomeEhPlayer(p.nome))
        || jogadores.find(p => !_BSC_MIXED_PLAYER_NAME_OWNER.has(p.tag))
        || jogadores[0];
    if (!escolhido) return 'Player +2';
    let nome = escolhido.nome;
    const nomeNormalizado = nome.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
    const nomeJaUsado = Array.from(_BSC_MIXED_TEAM_NAMES.values()).some(v => {
        const base = String(v).replace(/\s+\+\d+.*$/i, '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
        return base === nomeNormalizado;
    });
    if (nomeJaUsado) nome += ' [' + escolhido.tag.slice(-4) + ']';
    const nomeTime = nome + ' +2';
    _BSC_MIXED_PLAYER_NAME_OWNER.set(escolhido.tag, idMisto);
    _BSC_MIXED_TEAM_NAMES.set(idMisto, nomeTime);
    return nomeTime;
}

// Converte o lado sem 2/3 jogadores de um roster acompanhado em lineup
// mista. A assinatura mantém lineups diferentes separados na listagem.
function alinharOrientacaoDaPartida(partida, idTimeA) {
    if (!partida) return partida;
    const alvo = String(idTimeA || '');
    if (String(partida.tAId || '') === alvo) return partida;
    if (String(partida.tBId || '') !== alvo) return partida;

    // O battlelog pode devolver os seis jogadores em ordem diferente em cada jogo.
    // Ao agrupar os mapas da mesma série, os lados A/B precisam continuar fixos.
    const trocar = (campoA, campoB) => {
        const valor = partida[campoA];
        partida[campoA] = partida[campoB];
        partida[campoB] = valor;
    };
    trocar('tAId', 'tBId');
    trocar('tANome', 'tBNome');
    trocar('picksA', 'picksB');
    trocar('tagsA', 'tagsB');
    trocar('t0Full', 't1Full');
    return partida;
}

function marcarLadoMisto(partida, lado) {
    const ladoA = lado === 'A';
    const tags = (ladoA ? partida.tagsA : partida.tagsB).map(t => String(t || '').trim().toUpperCase()).filter(Boolean);
    const assinatura = tags.slice().sort().map(t => t.replace(/[^A-Z0-9]/g, '')).join('_') || 'SEM_TAGS';
    const idAntigo = ladoA ? partida.tAId : partida.tBId;
    const idMisto = 'MIX_' + assinatura;
    const nomeMisto = nomearLineupMisto(partida, lado, tags, idMisto);
    const pertence = new Set(tags);

    if (ladoA) {
        partida.tAId = idMisto;
        partida.tANome = nomeMisto;
        partida.t0Full = partida.t0Full.map(r => ({ ...r, id_time: idMisto, nome_time: nomeMisto }));
    } else {
        partida.tBId = idMisto;
        partida.tBNome = nomeMisto;
        partida.t1Full = partida.t1Full.map(r => ({ ...r, id_time: idMisto, nome_time: nomeMisto }));
    }
    if (partida.vencedor === idAntigo) partida.vencedor = idMisto;
    partida.linhasOriginais = partida.linhasOriginais.map(r =>
        pertence.has(String(r.player_tag || '').trim().toUpperCase())
            ? ({ ...r, id_time: idMisto, nome_time: nomeMisto })
            : ({ ...r })
    );
}

function parseDateBR(dataStr) {
    if (!dataStr) return 0;
    try {
        let p = dataStr.split(' '); let dp = p[0].split('/');
        let t = p[1] ? p[1].split(':') : [0,0,0];
        return new Date(dp[2], dp[1]-1, dp[0], t[0], t[1], t[2]).getTime();
    } catch (e) { return 0; }
}


// ========================================================
// PAINEL GLOBAL DE FILTROS (META, BRAWLERS, MAPAS, TIMES, SCRIMS)
// ========================================================
const FILTROS_AVANCADOS = { data:'', inicio:'', fim:'', regiao:'', classe:'', time:'', player:'', modo:'', mapa:'', game:'', set:'' };
window.FILTROS_AVANCADOS = FILTROS_AVANCADOS;
function criarPainelFiltrosAvancados() {
    if (document.getElementById('bsc-filter-toggle')) return;
    const style = document.createElement('style');
    style.id = 'bsc-filter-runtime-style';
    style.textContent = `
      .filter-container{display:none!important}
      #bsc-filter-toggle{position:fixed;top:14px;right:18px;z-index:1200;display:flex;align-items:center;gap:9px;padding:10px 15px;border:1px solid rgba(239,83,99,.76);border-radius:10px;background:linear-gradient(135deg,#a71f32,#e33b4d);color:#fff;font-weight:900;cursor:pointer;box-shadow:0 5px 18px rgba(103,13,26,.28)}
      #bsc-filter-toggle:hover{border-color:#ff8290;background:linear-gradient(135deg,#c52c40,#f04b5d)}
      #bsc-filter-toggle .bsc-filter-count{background:#13894d;color:#fff;border:1px solid #43d98b;border-radius:20px;padding:2px 7px;font-size:11px}
      #bsc-filter-overlay{position:fixed;inset:0;background:rgba(0,0,0,.68);z-index:1290;opacity:0;visibility:hidden;transition:.22s}
      #bsc-filter-overlay.open{opacity:1;visibility:visible}
      #bsc-filter-drawer{position:fixed;z-index:1300;right:0;top:0;height:100dvh;width:min(410px,94vw);background:linear-gradient(180deg,#0b2919,#07190f);border-left:1px solid rgba(47,150,88,.62);box-shadow:-15px 0 45px #0008;transform:translateX(105%);transition:transform .25s ease;display:flex;flex-direction:column;color:#f4f6fa}
      #bsc-filter-drawer.open{transform:translateX(0)}
      .bsc-filter-head{display:flex;justify-content:space-between;align-items:center;padding:21px 22px;border-bottom:1px solid rgba(47,150,88,.34)}
      .bsc-filter-head strong{font-size:16px;letter-spacing:.7px;color:#ff6876}
      .bsc-filter-close{background:linear-gradient(135deg,#10472a,#0b321d);border:1px solid #2d8b51;color:#fff;border-radius:8px;width:34px;height:34px;cursor:pointer;font-size:19px}
      .bsc-filter-body{padding:18px 22px 24px;overflow:auto;display:grid;gap:15px}
      .bsc-filter-group{display:grid;gap:7px}
      .bsc-filter-label{font-size:10px;font-weight:900;letter-spacing:1.1px;color:#a9c8b2;text-transform:uppercase}
      .bsc-filter-control{width:100%;box-sizing:border-box;background:linear-gradient(135deg,#0a2d1b,#104329);color:#f5f7fb;border:1px solid rgba(54,178,105,.58);border-radius:8px;padding:11px 12px;min-height:41px;font:600 12px inherit;outline:none}
      .bsc-filter-control:focus{border-color:#ff6573;box-shadow:0 0 0 2px rgba(237,57,75,.2)}
      .bsc-filter-dates{display:grid;grid-template-columns:1fr 1fr;gap:8px}
      .bsc-filter-divider{height:1px;background:rgba(47,150,88,.34);margin:1px 0}
      .bsc-filter-foot{padding:15px 22px;border-top:1px solid rgba(47,150,88,.34);display:grid;gap:9px}
      #bsc-filter-clear{background:linear-gradient(135deg,#861a2b,#c52c40);color:#fff;border:1px solid rgba(255,112,124,.72);border-radius:8px;padding:12px;font-weight:900;letter-spacing:.5px;cursor:pointer}
      #bsc-filter-clear:hover{border-color:#ff8290;background:linear-gradient(135deg,#a81e32,#e33b4d)}
      #bsc-filter-active{font-size:11px;color:#a9c8b2;text-align:center}
      @media(max-width:600px){#bsc-filter-toggle{top:9px;right:9px;padding:9px 11px}.bsc-filter-head{padding:17px}.bsc-filter-body{padding:16px 17px}.bsc-filter-foot{padding:13px 17px}}
    `;
    document.head.appendChild(style);
    const toggle=document.createElement('button'); toggle.id='bsc-filter-toggle'; toggle.innerHTML='<span>☷</span> FILTROS <span class="bsc-filter-count" id="bsc-filter-count">0</span>';
    const overlay=document.createElement('div'); overlay.id='bsc-filter-overlay';
    const drawer=document.createElement('aside'); drawer.id='bsc-filter-drawer'; drawer.setAttribute('aria-label','Filtros globais');
    drawer.innerHTML=`
      <div class="bsc-filter-head"><strong>FILTROS</strong><button class="bsc-filter-close" id="bsc-filter-close" aria-label="Fechar">×</button></div>
      <div class="bsc-filter-body">
        <div class="bsc-filter-group"><label class="bsc-filter-label" for="bsc-f-date">Data específica</label><input class="bsc-filter-control" type="date" id="bsc-f-date"></div>
        <div class="bsc-filter-group"><label class="bsc-filter-label">Período</label><div class="bsc-filter-dates"><input class="bsc-filter-control" type="date" id="bsc-f-start" aria-label="Data inicial"><input class="bsc-filter-control" type="date" id="bsc-f-end" aria-label="Data final"></div></div>
        <div class="bsc-filter-divider"></div>
        <div class="bsc-filter-group"><label class="bsc-filter-label" for="bsc-f-region">Região</label><select class="bsc-filter-control" id="bsc-f-region"><option value="">Região da página</option><option>SA</option><option>NA</option><option>EMEA</option><option>EA</option><option>CN</option><option>ALL</option></select></div>
        <div class="bsc-filter-group" id="bsc-f-class-group"><label class="bsc-filter-label" for="bsc-f-class">Classe</label><div style="display:flex;align-items:center;gap:9px"><span id="bsc-f-class-icon" style="display:flex;align-items:center;justify-content:center;min-width:30px"></span><select class="bsc-filter-control" id="bsc-f-class"><option value="all">Todas as classes</option></select></div></div>
        <div class="bsc-filter-group"><label class="bsc-filter-label" for="bsc-f-type">Tipo</label><select class="bsc-filter-control" id="bsc-f-type"><option value="todos">Todos</option><option value="scrim">Scrim</option><option value="tournament">Tournament</option><option value="matcherino">Matcherino</option></select></div>
        <div class="bsc-filter-group"><label class="bsc-filter-label" for="bsc-f-team">Time</label><select class="bsc-filter-control" id="bsc-f-team"><option value="">Todos os times</option></select></div>
        <div class="bsc-filter-group"><label class="bsc-filter-label" for="bsc-f-player">Player</label><select class="bsc-filter-control" id="bsc-f-player"><option value="">Todos os jogadores</option></select></div>
        <div class="bsc-filter-group"><label class="bsc-filter-label" for="bsc-f-mode">Modo</label><select class="bsc-filter-control" id="bsc-f-mode"><option value="">Todos os modos</option></select></div>
        <div class="bsc-filter-group"><label class="bsc-filter-label" for="bsc-f-map">Mapa</label><select class="bsc-filter-control" id="bsc-f-map"><option value="">Todos os mapas</option></select></div>
        <div class="bsc-filter-divider"></div>
        <div class="bsc-filter-group"><label class="bsc-filter-label" for="bsc-f-game">Partida</label><select class="bsc-filter-control" id="bsc-f-game"><option value="">Todos</option></select></div>
        <div class="bsc-filter-group"><label class="bsc-filter-label" for="bsc-f-set">Série</label><select class="bsc-filter-control" id="bsc-f-set"><option value="">Todas</option></select></div>
      </div>
      <div class="bsc-filter-foot"><button id="bsc-filter-clear">LIMPAR</button><div id="bsc-filter-active">Sem filtros ativos</div></div>`;
    document.body.append(toggle,overlay,drawer);
    // O seletor de região existe somente em GERAL (REGIAO_ATUAL = ALL).
    const grupoRegiao = drawer.querySelector('#bsc-f-region')?.closest('.bsc-filter-group');
    if (grupoRegiao && _REGIAO !== 'ALL') {
        grupoRegiao.style.display = 'none';
        const divisorRegiao = grupoRegiao.previousElementSibling;
        if (divisorRegiao && divisorRegiao.classList.contains('bsc-filter-divider')) divisorRegiao.style.display = 'none';
    }
    if (window.BSC_I18N) { window.BSC_I18N.apply(toggle); window.BSC_I18N.apply(drawer); window.BSC_I18N.onChange(() => { window.BSC_I18N.apply(toggle); window.BSC_I18N.apply(drawer); }); }
    const abrir=()=>{overlay.classList.add('open');drawer.classList.add('open');};
    const fechar=()=>{overlay.classList.remove('open');drawer.classList.remove('open');};
    toggle.onclick=abrir; overlay.onclick=fechar; drawer.querySelector('#bsc-filter-close').onclick=fechar;
    const ids={data:'bsc-f-date',inicio:'bsc-f-start',fim:'bsc-f-end',regiao:'bsc-f-region',time:'bsc-f-team',player:'bsc-f-player',modo:'bsc-f-mode',mapa:'bsc-f-map',game:'bsc-f-game',set:'bsc-f-set'};
    Object.entries(ids).forEach(([key,id])=>{if(key!=='set')document.getElementById(id).addEventListener('change',e=>{FILTROS_AVANCADOS[key]=e.target.value;processarDadosGlobais();});});
    document.getElementById('bsc-f-type').addEventListener('change',e=>{const legacy=document.getElementById('select-tipo');if(legacy){legacy.value=e.target.value;legacy.dispatchEvent(new Event('change',{bubbles:true}));}processarDadosGlobais();});
    document.getElementById('bsc-f-class').addEventListener('change',e=>{
      window.BSC_META_CLASS_FILTER=e.target.value||'all';
      FILTROS_AVANCADOS.classe=window.BSC_META_CLASS_FILTER==='all'?'':window.BSC_META_CLASS_FILTER;
      atualizarContadorFiltros();
      const metaScreen=document.getElementById('tela-meta');if(metaScreen&&metaScreen.classList.contains('tela-ativa')&&typeof renderizarMeta==='function')renderizarMeta();
      const tierScreen=document.getElementById('tela-tierlist');if(tierScreen&&tierScreen.classList.contains('tela-ativa')&&window.BSC_TIER_LIST)window.BSC_TIER_LIST.render();
    });
    drawer.querySelector('#bsc-filter-clear').onclick=()=>{
      Object.keys(FILTROS_AVANCADOS).forEach(k=>FILTROS_AVANCADOS[k]='');
      Object.entries(ids).forEach(([k,id])=>document.getElementById(id).value='');
      const tipo=document.getElementById('select-tipo'); if(tipo){tipo.value='todos';tipo.dispatchEvent(new Event('change',{bubbles:true}));} const tipoPainel=document.getElementById('bsc-f-type');if(tipoPainel)tipoPainel.value='todos'; const classPainel=document.getElementById('bsc-f-class');if(classPainel)classPainel.value='all';window.BSC_META_CLASS_FILTER='all';
      atualizarContadorFiltros(); processarDadosGlobais();
    };

    // Nas páginas de regiões (incluindo GERAL), inicia o recorte no primeiro
    // dia do mês local. É um valor inicial comum, não uma regra permanente:
    // apagar o campo ou usar LIMPAR deixa a data realmente vazia.
    const regioesComFiltroMensal = new Set(['SA','NA','EMEA','EA','CN','ALL']);
    const regiaoDaPagina = String(window.REGIAO_ATUAL || '').trim().toUpperCase();
    if (regioesComFiltroMensal.has(regiaoDaPagina) &&
        !FILTROS_AVANCADOS.data && !FILTROS_AVANCADOS.inicio && !FILTROS_AVANCADOS.fim) {
        const hojeLocal = new Date();
        const primeiroDiaMes = [
            hojeLocal.getFullYear(),
            String(hojeLocal.getMonth() + 1).padStart(2, '0'),
            '01'
        ].join('-');
        FILTROS_AVANCADOS.inicio = primeiroDiaMes;
        document.getElementById('bsc-f-start').value = primeiroDiaMes;
        atualizarContadorFiltros();
    }
}
function dataISOdaLinha(row){
    const s=String(row.data_adicao||'').trim();
    const iso=s.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if(iso)return iso[1]+'-'+iso[2]+'-'+iso[3];
    const m=s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/);
    return m?`${m[3]}-${m[2].padStart(2,'0')}-${m[1].padStart(2,'0')}`:'';
}
function chaveSetFiltro(rows){
    const r=rows[0]||{};
    return [String(r.id_players||''),String(r.modo||''),String(r.mapa||''),String(r.tipo||''),String(r.regiao||'')].join('::');
}
function atualizarOpcoesFiltrosAvancados(){
    const rows=dadosBrutos||[];
    const podeVerDesconhecidos = usuarioEhAdmin();
    const defs=[['time','bsc-f-team','nome_time'],['player','bsc-f-player','player_name'],['mapa','bsc-f-map','mapa']];
    defs.forEach(([key,id,field])=>{
      const el=document.getElementById(id); if(!el)return;
      const fonte = key === 'time' && !podeVerDesconhecidos ? rows.filter(r => !ehTimeDesconhecido(r)) : rows;
      const atual=FILTROS_AVANCADOS[key], vals=[...new Set(fonte.map(r=>String(r[field]||'').trim()).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'pt-BR'));
      const labels={time:'Todos os times',player:'Todos os jogadores',mapa:'Todos os mapas'};
      el.innerHTML='<option value="">'+labels[key]+'</option>'+vals.map(v=>'<option value="'+String(v).replace(/&/g,'&amp;').replace(/"/g,'&quot;').replace(/</g,'&lt;')+'">'+String(v).replace(/&/g,'&amp;').replace(/</g,'&lt;')+'</option>').join('');
      if(vals.includes(atual))el.value=atual;else FILTROS_AVANCADOS[key]='';
    });

    // Somente os seis modos principais, mais a opção ALL MODES.
    // O value mantém a grafia original encontrada no histórico para comparar
    // o mesmo texto armazenado na coluna "modo".
    const modosPrincipais=[
      {key:'brawlball',label:'BrawlBall'},
      {key:'gemgrab',label:'GemGrab'},
      {key:'hotzone',label:'HotZone'},
      {key:'heist',label:'Heist'},
      {key:'bounty',label:'Bounty'},
      {key:'knockout',label:'Knockout'}
    ];
    const normalizarModo=valor=>String(valor||'').toLowerCase().replace(/[^a-z0-9]/g,'');
    const modoEl=document.getElementById('bsc-f-mode');
    if(modoEl){
      const atual=FILTROS_AVANCADOS.modo;
      const opcoes=modosPrincipais.map(m=>{
        const encontrado=rows.find(r=>normalizarModo(r.modo)===m.key);
        return {value:encontrado?String(encontrado.modo).trim():m.label,label:m.label};
      });
      modoEl.innerHTML='<option value="">ALL MODES</option>'+opcoes.map(m=>
        '<option value="'+m.value.replace(/&/g,'&amp;').replace(/"/g,'&quot;').replace(/</g,'&lt;')+'">'+m.label+'</option>'
      ).join('');
      const selecionado=opcoes.find(m=>m.value===atual);
      if(selecionado)modoEl.value=selecionado.value;
      else FILTROS_AVANCADOS.modo='';
    }

    const porId=new Map(); rows.forEach(r=>{if(!porId.has(r.id_partida))porId.set(r.id_partida,[]);porId.get(r.id_partida).push(r);});
    const games=[...porId.entries()].map(([id,rs])=>({id,rs})).sort((a,b)=>dataISOdaLinha(b.rs[0]).localeCompare(dataISOdaLinha(a.rs[0]))).slice(0,500);
    const gameEl=document.getElementById('bsc-f-game'), setEl=document.getElementById('bsc-f-set');
    const setMap=new Map(); games.forEach(g=>{const k=chaveSetFiltro(g.rs);if(!setMap.has(k))setMap.set(k,[]);setMap.get(k).push(g.id);});
    const gameLabel=g=>{const r=g.rs[0]||{};const teamLabel=!usuarioEhAdmin()&&ehTimeDesconhecido(r)?'Time não identificado':(r.nome_time||r.id_time||'?');return (dataISOdaLinha(r)||'Sem data')+' · '+(r.modo||'?')+' / '+(r.mapa||'?')+' · '+teamLabel+' · '+String(g.id).slice(0,24);};
    gameEl.innerHTML='<option value="">Todos</option>'+games.map(g=>'<option value="'+String(g.id).replace(/&/g,'&amp;').replace(/"/g,'&quot;')+'">'+gameLabel(g).replace(/</g,'&lt;')+'</option>').join('');
    if(games.some(g=>g.id===FILTROS_AVANCADOS.game))gameEl.value=FILTROS_AVANCADOS.game;else FILTROS_AVANCADOS.game='';
    const sets=[...setMap.entries()].sort((a,b)=>a[0].localeCompare(b[0]));
    setEl.innerHTML='<option value="">Todas</option>'+sets.map(([k,ids],i)=>{
      const primeiro=games.find(g=>ids.includes(g.id));
      const r=primeiro&&primeiro.rs[0]||{};
      return '<option value="'+i+'">'+(r.modo||'Modo')+' · '+(r.mapa||'Mapa')+' · '+ids.length+' game(s)</option>';
    }).join('');
    const setIndex=sets.findIndex(([k])=>k===FILTROS_AVANCADOS.set);
    if(setIndex>=0)setEl.value=String(setIndex);else if(FILTROS_AVANCADOS.set)FILTROS_AVANCADOS.set='';
    setEl.onchange=()=>{const n=Number(setEl.value);FILTROS_AVANCADOS.set=setEl.value===''?'':(sets[n]?.[0]||'');processarDadosGlobais();};
}

function atualizarContadorFiltros(){
    if (window.BSC_I18N) window.BSC_I18N.apply(document.getElementById('bsc-filter-drawer'));
    const tipoAtivo=(document.getElementById('select-tipo')?.value||'todos')!=='todos'; const n=Object.values(FILTROS_AVANCADOS).filter(Boolean).length+(tipoAtivo?1:0), el=document.getElementById('bsc-filter-count');
    if(el)el.textContent=n;
    const info=document.getElementById('bsc-filter-active');if(info)info.textContent=n?`${n} filtro(s) ativo(s)`:'Sem filtros ativos';
}
function mapaRegioesDosTimes(){
    const mapa={}, porTag={};
    // gerador.py grava regiao por jogador no MAPEAMENTO_PLAYERS. A coluna
    // "regiao" do histórico é reg_final (união das regiões dos seis jogadores),
    // portanto a região da linha deve vir do ID/tag do time, nunca desse campo.
    [CONFIGURACAO_MANUAL_TIMES, ROSTERS_AUTOMATICOS].forEach(fonte=>{
        if(!fonte || typeof fonte!=='object')return;
        Object.keys(fonte).forEach(reg=>{
            const tiers=fonte[reg]||{};
            Object.keys(tiers).forEach(tier=>{
                (Array.isArray(tiers[tier])?tiers[tier]:[]).forEach(time=>{
                    const id=String(time&&time.id_time||'').trim().toUpperCase();
                    if(!id)return;
                    const codigo=String(time.regiao||reg).trim().toUpperCase();
                    if(!mapa[id])mapa[id]=new Set();
                    if(codigo)mapa[id].add(codigo);
                    const jogadores=Array.isArray(time.jogadores)?time.jogadores:[];
                    jogadores.forEach(j=>{
                        const tag=String(j&&j.tag||'').trim().toUpperCase();
                        if(!tag)return;
                        if(!porTag[tag])porTag[tag]=new Set();
                        if(codigo)porTag[tag].add(codigo);
                    });
                });
            });
        });
    });
    mapa.__porTag=porTag;
    return mapa;
}
function regioesDaLinhaHistorico(row,mapaTimes){
    const tag=String(row&&row.player_tag||'').trim().toUpperCase();
    const porTag=mapaTimes&&mapaTimes.__porTag&&mapaTimes.__porTag[tag];
    // A tag é a associação mais precisa; quando aparece em mais de uma região,
    // ainda tentamos resolver pelo ID do time, desde que ele seja único.
    if(porTag&&porTag.size===1)return Array.from(porTag);
    const id=String(row&&row.id_time||'').trim().toUpperCase();
    if(!id || /^UNK|^OPONENTE_|^MIX_/i.test(id))return porTag?Array.from(porTag):[];
    const regs=mapaTimes&&mapaTimes[id];
    if(regs&&regs.size===1)return Array.from(regs);
    // Tags associadas a mais de uma região não entram no catálogo regional
    // sem um ID de equipe que resolva a região de forma única.
    return [];
}
function partidaNoEscopoRegional(rows,regiao,mapaTimes){
    if(!regiao||regiao==='ALL')return true;
    const linhas=Array.isArray(rows)?rows:[];
    if(linhas.some(row=>regioesDaLinhaHistorico(row,mapaTimes).includes(regiao)))return true;
    // regiao/reg_final é a união regional das seis pessoas da partida. No nível
    // da partida, é fallback seguro para não perder jogos CN com roster incompleto.
    return linhas.some(row=>String(row&&row.regiao||'').toUpperCase().split(/[\/|,;\s]+/).map(part=>part.trim()).includes(String(regiao).toUpperCase()));
}
window.BSC_REGION = (function(){
    let mapaCache=null;
    function pagina(){
        const page=String(_REGIAO||'SA').toUpperCase();
        const selected=String((window.FILTROS_AVANCADOS||{}).regiao||'').toUpperCase();
        return page==='ALL'?(selected||'ALL'):page;
    }
    function mapa(){
        if(!mapaCache)mapaCache=mapaRegioesDosTimes();
        return mapaCache;
    }
    return {
        refresh:function(){if(!mapaCache)mapaCache=mapaRegioesDosTimes();return mapaCache;},
        invalidate:function(){mapaCache=null;},
        pageRegion:pagina,
        regionsForRow:function(row){return regioesDaLinhaHistorico(row,mapa());},
        includesRow:function(row){
            const region=pagina();
            return region==='ALL'||regioesDaLinhaHistorico(row,mapa()).includes(region);
        }
    };
})();
function obterIndiceHistoricoPorPartida(rows){
    if(!Array.isArray(rows))return new Map();
    const cached=_historicoIndicesPorFonte.get(rows);
    if(cached){
        if(rows===dadosBrutos){_historicoPartidasFonte=rows;_historicoPartidasIndex=cached;}
        return cached;
    }
    const porId=new Map();
    for(let i=0;i<rows.length;i++){
        const row=rows[i],id=row&&row.id_partida;
        if(!id)continue;
        let grupo=porId.get(id);
        if(!grupo){grupo=[];porId.set(id,grupo);}
        grupo.push(row);
    }
    _historicoIndicesPorFonte.set(rows,porId);
    if(rows===dadosBrutos){_historicoPartidasFonte=rows;_historicoPartidasIndex=porId;}
    return porId;
}
function obterMetadadosPartidas(rows,porId){
    if(!Array.isArray(rows))return new Map();
    const cached=_historicoMetadadosPorFonte.get(rows);
    if(cached)return cached;
    porId=porId||obterIndiceHistoricoPorPartida(rows);
    const metadados=new Map();
    porId.forEach((grupo,id)=>{
        const sample=grupo[0]||{};
        const nomesTimes=new Set(),nomesPlayers=new Set(),modos=new Set(),mapas=new Set(),tipos=new Set();
        for(let i=0;i<grupo.length;i++){
            const row=grupo[i]||{};
            const nomeTime=String(row.nome_time||'').trim();
            const nomePlayer=String(row.player_name||'').trim();
            const modo=String(row.modo||'').trim();
            const mapa=String(row.mapa||'').trim();
            const tipo=String(row.tipo||'').toLowerCase();
            if(nomeTime)nomesTimes.add(nomeTime);
            if(nomePlayer)nomesPlayers.add(nomePlayer);
            if(modo)modos.add(modo);
            if(mapa)mapas.add(mapa);
            if(tipo)tipos.add(tipo);
        }
        const idTexto=String(id);
        metadados.set(id,{
            date:dataISOdaLinha(sample),
            setKey:chaveSetFiltro(grupo),
            nomesTimes:nomesTimes,
            nomesPlayers:nomesPlayers,
            modos:modos,
            mapas:mapas,
            tipos:tipos,
            matcherino:idTexto.toLowerCase().indexOf('mtcr_')===0||tipos.has('matcherino')
        });
    });
    _historicoMetadadosPorFonte.set(rows,metadados);
    return metadados;
}
function obterIdsPartidasFiltradas(mapaTimes){
    const porId=obterIndiceHistoricoPorPartida(dadosBrutos);
    const metadados=obterMetadadosPartidas(dadosBrutos,porId);
    const f=FILTROS_AVANCADOS;
    mapaTimes=mapaTimes||mapaRegioesDosTimes();
    const regiaoPagina=String(_REGIAO||'SA').toUpperCase();
    // Em páginas regionais, a região da página é obrigatória. Em ALL, o
    // filtro de região pode restringir o conjunto; sem ele, todas entram.
    const regiaoObrigatoria=regiaoPagina==='ALL'?(String(f.regiao||'').toUpperCase()):regiaoPagina;
    const tipo=String(document.getElementById('select-tipo')?.value||'todos').toLowerCase();
    const tipoExtra=tipo!=='todos'&&tipo!=='matcherino'&&tipo!=='tournament'?tipo:'';
    const ids=new Set();
    porId.forEach((grupo,id)=>{
        const meta=metadados.get(id);
        if(!meta)return;
        if(f.data&&meta.date!==f.data)return;
        if(f.inicio&&(!meta.date||meta.date<f.inicio))return;
        if(f.fim&&(!meta.date||meta.date>f.fim))return;
        if(regiaoObrigatoria&&!partidaNoEscopoRegional(grupo,regiaoObrigatoria,mapaTimes))return;
        if(regiaoPagina!=='ALL'&&f.regiao&&String(f.regiao).toUpperCase()!==regiaoPagina)return;
        if(f.time&&!meta.nomesTimes.has(String(f.time).trim()))return;
        if(f.player&&!meta.nomesPlayers.has(String(f.player).trim()))return;
        if(f.modo&&!meta.modos.has(String(f.modo).trim()))return;
        if(f.mapa&&!meta.mapas.has(String(f.mapa).trim()))return;
        if(f.game&&id!==f.game)return;
        if(f.set&&meta.setKey!==f.set)return;
        if(tipo==='matcherino'&&!meta.matcherino)return;
        if(tipo==='tournament'&&(meta.matcherino||!meta.tipos.has('tournament')))return;
        if(tipoExtra&&!meta.tipos.has(tipoExtra))return;
        ids.add(id);
    });
    return ids;
}

document.addEventListener("DOMContentLoaded", () => {
    criarPainelFiltrosAvancados();

    // O histórico não deve ficar bloqueado pela rede de rosters.
    // Inicia as duas leituras em paralelo e reprocessa os dados quando
    // os rosters terminarem, caso o histórico já tenha sido carregado.
    const rostersProntos = carregarRostersAutomaticos().then(() => {
        atualizarRostersAtuais();
        _timesDesconhecidosProcessados = false;
        if (window.BSC_REGION && typeof window.BSC_REGION.invalidate === 'function') window.BSC_REGION.invalidate();
    });
    window.__BSC_ROSTERS_READY = rostersProntos;

    atualizarRostersAtuais();
    carregarCSV();
});

// ==========================================
// 3. CARREGAMENTO E PROCESSAMENTO
// ==========================================
function carregarCSV() {
    // O histórico principal é a fonte essencial da página. Feeds auxiliares
    // (Battlelog/Matcherino) nunca podem bloquear sua primeira renderização.
    const processarHistoricoPrincipal = function (results) {
        const linhas = results && Array.isArray(results.data) ? results.data : [];
        if (linhas.length > 0 && linhas[0].pick !== undefined) {
            dadosBrutos = linhas;
            _historicoPartidasFonte = null;
            _historicoPartidasIndex = null;
            _timesDesconhecidosProcessados = false;
            dadosBrutos.forEach(r => { if (r.nome_time) r.nome_time = normalizarNomeTime(r.nome_time, r); });
        } else {
            dadosBrutos = [];
            _historicoPartidasFonte = null;
            _historicoPartidasIndex = null;
            _timesDesconhecidosProcessados = false;
            console.error('[BSC] O histórico foi lido, mas não contém linhas válidas.');
            window.dispatchEvent(new CustomEvent('bscinfos:data-error', {
                detail: { message: 'O histórico retornou vazio ou em formato inválido. Atualize a página em instantes.' }
            }));
            return;
        }

        window.__BSC_CSV_READY = true;
        popularFiltrosGlobais();
        atualizarOpcoesFiltrosAvancados();

        // Renderiza assim que o histórico e os rosters estiverem prontos.
        // Uma falha de roster não impede a exibição do histórico.
        Promise.resolve(window.__BSC_ROSTERS_READY).catch(function (error) {
            console.warn('[BSC] Roster não ficou disponível; continuando com os dados existentes.', error);
        }).then(function () {
            try { processarDadosGlobais(); }
            catch (error) { console.error('[BSC] Falha ao processar o histórico principal:', error); }
        });

        // Carrega feeds secundários em paralelo, sem segurar o histórico.
        const lerJsonPublico = function (url, timeoutMs) {
            const limite = timeoutMs || 12000;
            const requisicao = fetch(url, { cache: 'no-store' }).then(function (response) {
                if (!response.ok) throw new Error('HTTP ' + response.status + ' em ' + url);
                return response.json();
            });
            const timeout = new Promise(function (_, reject) {
                window.setTimeout(function () { reject(new Error('Tempo limite ao carregar ' + url)); }, limite);
            });
            return Promise.race([requisicao, timeout]).catch(function (error) {
                console.warn('[BSC] Feed secundário indisponível; a página continuará funcionando:', url, error);
                return null;
            });
        };

        // O feed grande do Matcherino é opcional para a primeira pintura.
        // Quando chega, atualiza as análises que dependem dele sem reiniciar a página.
        // Cada feed carrega de forma independente: falha no feed por time não
        // bloqueia o feed de bans por mapa utilizado diretamente pela META.
        lerJsonPublico('data/api/matcherino_map_bans.json?v=20261226-meta-ban-fix2', 15000).then(function (mapFeed) {
            const mapFeedValid = !!(mapFeed && Array.isArray(mapFeed.records));
            window.BSC_MATCHERINO_MAP_BANS = mapFeedValid ? mapFeed.records : [];
            window.__BSC_META_MAP_BANS_LOADED = mapFeedValid;
            if (window.__BSC_CSV_READY) {
                const metaPanel = document.getElementById('conteudo-meta');
                const metaScreen = document.getElementById('tela-meta');
                if (metaPanel && metaPanel.isConnected && metaScreen && metaScreen.classList.contains('tela-ativa')) {
                    renderizarMeta();
                }
            }
            window.dispatchEvent(new CustomEvent('bscinfos:matcherino-feed-ready'));
        });

        lerJsonPublico('data/api/matcherino_team_bans.json', 12000).then(function (teamFeed) {
            window.BSC_MATCHERINO_TEAM_BANS = teamFeed && Array.isArray(teamFeed.records) ? teamFeed.records : [];
            if (window.__BSC_CSV_READY && typeof timeSelecionado !== 'undefined' && timeSelecionado) {
                const teamPanel = document.getElementById('painel-info-time');
                if (teamPanel && teamPanel.getClientRects().length) {
                    try { renderizarDetalhesTime(timeSelecionado); }
                    catch (error) { console.warn('[BSC] Não foi possível atualizar os bans do time:', error); }
                }
            }
        });

        // Bans do Battlelog também são carregados sem bloquear o conteúdo principal.
        lerJsonPublico('data/api/bans_battlelog.json', 9000).then(function (battlelogData) {
            const rows = battlelogData && Array.isArray(battlelogData.bans)
                ? battlelogData.bans
                : (battlelogData && Array.isArray(battlelogData.data) ? battlelogData.data : []);
            dadosBans = rows.filter(row => row && row.brawler_banido);
            window.dispatchEvent(new CustomEvent('bscinfos:battlelog-bans-ready'));
        });
    };

    BSC_DADOS.papaHistorico({
        header: true,
        skipEmptyLines: true,
        complete: processarHistoricoPrincipal,
        error: function (error) {
            console.error('[BSC] Não foi possível carregar o histórico principal:', error);
            dadosBrutos = [];
            window.__BSC_CSV_READY = false;
            window.dispatchEvent(new CustomEvent('bscinfos:data-error', {
                detail: { message: 'Não foi possível carregar os dados principais. Verifique sua conexão e tente atualizar a página.' }
            }));
        }
    });
}

function processarTimesDesconhecidos(dados) {
    let regAlvo = _REGIAO === "ALL" ? "ALL" : _REGIAO;
    if (!CONFIGURACAO_MANUAL_TIMES[regAlvo]) CONFIGURACAO_MANUAL_TIMES[regAlvo] = {};
    CONFIGURACAO_MANUAL_TIMES[regAlvo]["TIER ?"] = [];

    const mapUNK = new Map();
    let counter = 1;
    let pMap = {};

    dados.forEach(r => {
        if(!pMap[r.id_partida]) pMap[r.id_partida] = { tagsA: [], tagsB: [], tA: null, tB: null };
        if(pMap[r.id_partida].tagsA.length < 3 && (pMap[r.id_partida].tA === null || pMap[r.id_partida].tA === r.id_time)) {
            pMap[r.id_partida].tagsA.push(r.player_tag); pMap[r.id_partida].tA = r.id_time;
        } else {
            pMap[r.id_partida].tagsB.push(r.player_tag); pMap[r.id_partida].tB = r.id_time;
        }
    });

    dados.forEach(linha => {
        let isKnown = encontrarTimePorRoster([linha.player_tag]);
        if (!isKnown && linha.id_players && linha.name_players && linha.player_tag) {
            const ids = linha.id_players.split(';'), names = linha.name_players.split(';');
            const pIdx = ids.indexOf(linha.player_tag);
            if (pIdx !== -1) {
                const sIdx = pIdx < 3 ? 0 : 3;
                const tTags = ids.slice(sIdx, sIdx + 3), tNames = names.slice(sIdx, sIdx + 3);
                if (tTags.length === 3 && !tTags.includes("None") && !tTags.includes("")) {
                    let teamReg = encontrarTimePorRoster(tTags);
                    if (teamReg) {
                        linha.id_time = teamReg.id; linha.nome_time = teamReg.nome;
                    } else {
                        let opTags = (sIdx < 3) ? pMap[linha.id_partida].tagsB : pMap[linha.id_partida].tagsA;
                        let opTeam = encontrarTimePorRoster(opTags);
                        if (opTeam && (_REGIAO === "ALL" || opTeam.regiao === _REGIAO)) {
                            const sig = tTags.slice().sort().join('_');
                            if (!mapUNK.has(sig)) {
                                const nomesValidos = tNames.map((name, index) => ({
                                    nome: String(name || '').trim(),
                                    tag: tTags[index]
                                })).filter(player =>
                                    player.nome &&
                                    !/^(?:unknow|unknown|desconhecid[oa]|player|bot|none|null)(?:\b|\s|$)/i.test(player.nome)
                                );
                                const jogadorBase = nomesValidos[0] || { nome: String(tTags[0] || 'Player').trim(), tag: tTags[0] };
                                const nomeBase = String(jogadorBase.nome || jogadorBase.tag || 'Player').replace(/\s*\\+\s*2$/i, '').trim();
                                const nId = `UNK${counter}`, nName = nomeBase + ' +2';
                                mapUNK.set(sig, { id: nId, nome: nName });
                                CONFIGURACAO_MANUAL_TIMES[regAlvo]["TIER ?"].push({
                                    id_time: nId, nome_time: nName,
                                    jogadores: [ { nick: tNames[0], tag: tTags[0] }, { nick: tNames[1], tag: tTags[1] }, { nick: tNames[2], tag: tTags[2] } ]
                                });
                                counter++;
                            }
                            const gen = mapUNK.get(sig);
                            linha.id_time = gen.id; linha.nome_time = gen.nome;
                        }
                    }
                }
            }
        }
    });
}

function popularFiltrosGlobais() {
    let anos = new Set(), meses = new Set(), dias = new Set();
    dadosBrutos.forEach(row => {
        if(row.data_adicao) {
            let partes = row.data_adicao.split(' ')[0].split('/');
            if(partes.length === 3) { dias.add(partes[0]); meses.add(partes[1]); anos.add(partes[2]); }
        }
    });
    const sAno = document.getElementById('select-ano'), sMes = document.getElementById('select-mes'), sDia = document.getElementById('select-dia');
    if (sAno) { sAno.innerHTML = '<option value="todos">Todos os Anos</option>'; Array.from(anos).sort().forEach(a => sAno.innerHTML += `<option value="${a}">${a}</option>`); }
    if (sMes) { sMes.innerHTML = '<option value="todos">Todos os Meses</option>'; Array.from(meses).sort().forEach(m => sMes.innerHTML += `<option value="${m}">${m}</option>`); }
    if (sDia) { sDia.innerHTML = '<option value="todos">Todos os Dias</option>'; Array.from(dias).sort().forEach(d => sDia.innerHTML += `<option value="${d}">${d}</option>`); }

    const sTipo = document.getElementById('select-tipo');
    if (sTipo && !document.getElementById('scrims-team-filter')) {
        let fScrim = document.createElement('select');
        fScrim.id = 'scrims-team-filter'; fScrim.className = 'filter-select'; fScrim.style.display = 'none'; 
        fScrim.innerHTML = '<option value="todos">Todos os Times (Scrims)</option>';
        fScrim.onchange = () => { if (window.currentScrims) renderizarListaScrims(window.currentScrims); };
        sTipo.parentNode.insertBefore(fScrim, sTipo.nextSibling);

        let customWrap = document.createElement('div');
        customWrap.id = 'scrims-team-filter-custom';
        customWrap.style.cssText = 'position:relative; display:none; min-width:230px; user-select:none;';
        customWrap.innerHTML = `
            <div id="scrims-team-filter-trigger" class="filter-select" style="display:flex; align-items:center; gap:8px; cursor:pointer;">
                <img id="scrims-team-filter-trigger-logo" src="" style="width:20px; height:20px; object-fit:contain; border-radius:4px; display:none;">
                <span id="scrims-team-filter-trigger-label" style="flex:1; text-align:left;">Todos os Times (Scrims)</span>
                <span style="font-size:10px; opacity:0.7;">▼</span>
            </div>
            <div id="scrims-team-filter-options" style="display:none; position:absolute; top:108%; left:0; right:0; min-width:230px; max-height:300px; overflow-y:auto; background:var(--bg-cards, #181820); border:1px solid var(--borda-destaque, #3a3a45); border-radius:8px; z-index:1000; box-shadow:0 8px 24px rgba(0,0,0,0.4);"></div>
        `;
        sTipo.parentNode.insertBefore(customWrap, fScrim.nextSibling);

        customWrap.querySelector('#scrims-team-filter-trigger').onclick = (e) => {
            e.stopPropagation();
            let box = document.getElementById('scrims-team-filter-options');
            box.style.display = box.style.display === 'none' ? 'block' : 'none';
        };
        document.addEventListener('click', () => {
            let box = document.getElementById('scrims-team-filter-options');
            if (box) box.style.display = 'none';
        });

        let iSample = document.createElement('input');
        iSample.type = 'number'; iSample.id = 'sample-picks-meta'; iSample.className = 'filter-select'; iSample.style.display = 'none'; 
        iSample.value = '1'; iSample.min = '1'; iSample.placeholder = 'Sample Picks';
        iSample.onchange = processarDadosGlobais;
        sTipo.parentNode.insertBefore(iSample, customWrap.nextSibling);

        document.body.addEventListener('click', () => {
            setTimeout(() => {
                let eS = document.getElementById('tela-scrims'), eM = document.getElementById('tela-meta');
                customWrap.style.display = (eS && !eS.classList.contains('tela-oculta')) ? 'inline-block' : 'none';
                iSample.style.display = (eM && !eM.classList.contains('tela-oculta')) ? 'inline-block' : 'none';
            }, 50);
        });
    }
}

function atualizarDropdownTimesScrims(timesNaScrimMap, valorAtual) {
    const selectFiltro = document.getElementById('scrims-team-filter');
    const optionsBox = document.getElementById('scrims-team-filter-options');
    const triggerLabel = document.getElementById('scrims-team-filter-trigger-label');
    const triggerLogo = document.getElementById('scrims-team-filter-trigger-logo');
    if (!selectFiltro || !optionsBox) return;

    const aplicarSelecao = (nome, id) => {
        selectFiltro.value = nome;
        if (triggerLabel) triggerLabel.innerText = nome === 'todos' ? 'Todos os Times (Scrims)' : nome;
        if (triggerLogo) {
            if (id) { triggerLogo.src = teamLogoUrl(id); triggerLogo.onerror = () => { triggerLogo.onerror = null; triggerLogo.src = teamLogoFallback(id); }; triggerLogo.style.display = 'inline-block'; }
            else triggerLogo.style.display = 'none';
        }
        optionsBox.style.display = 'none';
        if (window.currentScrims) renderizarListaScrims(window.currentScrims);
    };

    optionsBox.innerHTML = '';
    let optTodos = document.createElement('div');
    optTodos.style.cssText = 'display:flex; align-items:center; gap:8px; padding:9px 14px; cursor:pointer; font-weight:bold;';
    optTodos.innerText = 'Todos os Times (Scrims)';
    optTodos.onmouseenter = () => optTodos.style.background = 'rgba(255,255,255,0.06)';
    optTodos.onmouseleave = () => optTodos.style.background = 'transparent';
    optTodos.onclick = (e) => { e.stopPropagation(); aplicarSelecao('todos', null); };
    optionsBox.appendChild(optTodos);

    Array.from(timesNaScrimMap.entries()).sort((a, b) => a[0].localeCompare(b[0])).forEach(([nome, id]) => {
        let opt = document.createElement('div');
        opt.style.cssText = 'display:flex; align-items:center; gap:8px; padding:9px 14px; cursor:pointer; font-weight:bold;';
        let img = document.createElement('img');
        img.src = teamLogoUrl(id); img.style.cssText = 'width:20px; height:20px; object-fit:contain; border-radius:4px;';
        img.onerror = () => { img.onerror = null; img.src = teamLogoFallback(id); };
        let span = document.createElement('span'); span.innerText = nome;
        opt.appendChild(img); opt.appendChild(span);
        opt.onmouseenter = () => opt.style.background = 'rgba(255,255,255,0.06)';
        opt.onmouseleave = () => opt.style.background = 'transparent';
        opt.onclick = (e) => { e.stopPropagation(); aplicarSelecao(nome, id); };
        optionsBox.appendChild(opt);
    });

    if (valorAtual === 'todos') {
        if (triggerLabel) triggerLabel.innerText = 'Todos os Times (Scrims)';
        if (triggerLogo) triggerLogo.style.display = 'none';
    } else {
        let id = timesNaScrimMap.get(valorAtual);
        if (triggerLabel) triggerLabel.innerText = valorAtual;
        if (triggerLogo) {
            if (id) { triggerLogo.src = teamLogoUrl(id); triggerLogo.onerror = () => { triggerLogo.onerror = null; triggerLogo.src = teamLogoFallback(id); }; triggerLogo.style.display = 'inline-block'; }
            else triggerLogo.style.display = 'none';
        }
    }
}


// ==========================================
// 4. NOVA LÓGICA MD3: ESTRUTURAR E PROCESSAR DADOS
// ==========================================

function estruturarMD3(dadosPeriodo) {
    // Agrupa todas as seis linhas antes de qualquer filtro regional.
    // O CSV contém linhas de ambos os times; filtrar por região antes daqui
    // removia o adversário e fazia a partida parecer incompleta.
    const porPartida = new Map();
    const qualidadeLinha = linha => {
        const id = String(linha && linha.id_time || '').trim().toUpperCase();
        let score = id && !/^UNK|^OPONENTE_|^MIX_/i.test(id) ? 8 : 0;
        if (linha && linha.nome_time && !/^unknow|desconhecid/i.test(String(linha.nome_time))) score += 2;
        if (linha && linha.player_name) score += 1;
        if (linha && linha.pick) score += 2;
        if (linha && linha.modo && linha.mapa) score += 1;
        if (linha && linha.data_adicao) score += 1;
        if (linha && (String(linha.win) === '0' || String(linha.win) === '1')) score += 1;
        return score;
    };
    (dadosPeriodo || []).forEach(linha => {
        if (!linha || !linha.id_partida || !linha.player_tag || !linha.id_time) return;
        const idPartida = String(linha.id_partida);
        if (!porPartida.has(idPartida)) porPartida.set(idPartida, new Map());
        const porTag = porPartida.get(idPartida);
        const tag = String(linha.player_tag).trim().toUpperCase();
        const anterior = porTag.get(tag);
        // Battlelogs de três jogadores do mesmo time repetem o mesmo jogo.
        // Mantemos apenas uma linha por tag, privilegiando o registro completo.
        if (!anterior || qualidadeLinha(linha) > qualidadeLinha(anterior)) porTag.set(tag, linha);
    });
    porPartida.forEach((porTag, id) => porPartida.set(id, Array.from(porTag.values())));

    const mapaRegioesEstruturacao = window.BSC_REGION && typeof window.BSC_REGION.refresh === 'function'
        ? window.BSC_REGION.refresh()
        : mapaRegioesDosTimes();
    const partidasEstruturadas = [];
    const idsPartidasComPickDuplicado = new Set();
    const normalizarPickBattlelog = valor => String(valor || '').trim().normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/[^A-Z0-9]/g, '');
    porPartida.forEach((linhas, idPartida) => {
        // Battlelogs de treino contra bots podem chegar como 3v3 na estrutura,
        // mas não representam uma partida competitiva real. O jogo nomeia esses
        // participantes como "Bot 1", "Bot 2", etc. Excluímos o confronto inteiro
        // quando há no máximo um jogador humano entre os seis participantes.
        const ehBot = linha => {
            const nome = String(linha && linha.player_name || '').trim();
            return /^bot\\s*#?\\s*\d+$/i.test(nome) || /^bot$/i.test(nome);
        };
        const jogadoresReais = linhas.filter(linha => !ehBot(linha));
        if (jogadoresReais.length <= 1) return;

        const porTime = new Map();
        linhas.forEach(linha => {
            const idNormalizado = String(linha.id_time || '').trim().toUpperCase();
            if (!idNormalizado) return;
            if (!porTime.has(idNormalizado)) porTime.set(idNormalizado, []);
            porTime.get(idNormalizado).push(linha);
        });
        const lados = Array.from(porTime.entries())
            .map(([id, jogadores]) => ({ id, jogadores }))
            .filter(lado => lado.jogadores.length === 3 &&
                new Set(lado.jogadores.map(j => String(j.player_tag || '').trim().toUpperCase())).size === 3);
        if (lados.length !== 2 || linhas.length !== 6) return;

        // Determina qual time pertence à região selecionada, sem excluir
        // previamente as três linhas do adversário.
        if (!FILTROS_AVANCADOS.regiao && _REGIAO !== 'ALL' && !partidaNoEscopoRegional(linhas, _REGIAO, mapaRegioesEstruturacao)) return;

        // Mantém ordem original dos jogadores dentro de cada lado.
        const [ladoA, ladoB] = lados;
        const tA = ladoA.jogadores, tB = ladoB.jogadores;
        const temBrawlerRepetido = lado => {
            const picks = lado.jogadores.map(j => normalizarPickBattlelog(j.pick)).filter(Boolean);
            return new Set(picks).size !== picks.length;
        };
        if (temBrawlerRepetido(ladoA) || temBrawlerRepetido(ladoB)) {
            idsPartidasComPickDuplicado.add(String(idPartida));
            return;
        }
        const votosA = tA.filter(p => parseInt(p.win, 10) === 1).length;
        const votosB = tB.filter(p => parseInt(p.win, 10) === 1).length;
        // O CSV deve indicar o mesmo resultado para os três integrantes do time.
        // Se houver divergência, não inventamos o vencedor: descartamos apenas
        // essa partida inconsistente e preservamos as demais.
        if (votosA !== 0 && votosA !== 3) return;
        if (votosB !== 0 && votosB !== 3) return;
        if (!((votosA === 3 && votosB === 0) || (votosA === 0 && votosB === 3))) return;

        const referencia = tA[0];
        partidasEstruturadas.push({
            id: idPartida,
            modo: referencia.modo,
            mapa: referencia.mapa,
            tAId: ladoA.id, tBId: ladoB.id,
            tANome: tA[0].nome_time, tBNome: tB[0].nome_time,
            picksA: tA.map(p => (p.pick || '').toUpperCase()),
            picksB: tB.map(p => (p.pick || '').toUpperCase()),
            tagsA: tA.map(p => p.player_tag), tagsB: tB.map(p => p.player_tag),
            t0Full: tA, t1Full: tB,
            vencedor: votosA === 3 ? ladoA.id : ladoB.id,
            timestamp: parseDateBR(referencia.data_adicao),
            dataFormatada: referencia.data_adicao,
            tipo: referencia.tipo || 'scrim',
            isMatcherino: String(idPartida).toLowerCase().startsWith('mtcr_') || String(referencia.tipo || '').toLowerCase() === 'matcherino',
            linhasOriginais: linhas
        });
    });

    const scrims = [];
    // Só a série mais recente de cada par de equipes pode receber o próximo jogo.
    // O Map evita procurar linearmente por toda a lista de séries a cada partida.
    const ultimaSeriePorPar = new Map();
    partidasEstruturadas.sort((a,b) => a.timestamp - b.timestamp).forEach(partida => {
        const timeAReconhecido = timeRosterCompleto(partida.tagsA, partida.tAId);
        const timeBReconhecido = timeRosterCompleto(partida.tagsB, partida.tBId);
        if (!timeAReconhecido) marcarLadoMisto(partida, 'A');
        if (!timeBReconhecido) marcarLadoMisto(partida, 'B');

        const chaveTimes = [partida.tAId, partida.tBId].sort().join(' VS ');
        const scrimExistente = ultimaSeriePorPar.get(chaveTimes) || null;
        if (scrimExistente &&
            partida.timestamp >= scrimExistente.ultimoUpdate &&
            (partida.timestamp - scrimExistente.ultimoUpdate) <= (2 * 60 * 60 * 1000)) {
            alinharOrientacaoDaPartida(partida, scrimExistente.tAId);
            scrimExistente.sets.push(partida);
            scrimExistente.ultimoUpdate = partida.timestamp;
            if (partida.isMatcherino) scrimExistente.temMatcherino = true;
        } else {
            const novaSerie = {
                chave: chaveTimes, tAId: partida.tAId, tBId: partida.tBId,
                tANome: partida.tANome, tBNome: partida.tBNome,
                inicio: partida.timestamp, ultimoUpdate: partida.timestamp,
                dataFormatada: (partida.dataFormatada || '').split(' ')[0],
                sets: [partida], tipo: partida.tipo,
                temMatcherino: partida.isMatcherino || false
            };
            scrims.push(novaSerie);
            ultimaSeriePorPar.set(chaveTimes, novaSerie);
        }
    });

    const dadosMD3Condensados = [];
    scrims.forEach(scrim => {
        const roundsMD3 = [];
        let currentSets = [], winsA = 0, winsB = 0;
        let scoreScrimA = 0, scoreScrimB = 0;

        const fecharRound = setsDoRound => {
            if (!setsDoRound.length) return;
            const empate = winsA === winsB;
            const vencedorRound = empate ? null : (winsA > winsB ? scrim.tAId : scrim.tBId);
            if (!empate) {
                if (winsA > winsB) scoreScrimA++;
                else scoreScrimB++;
            }
            const firstSet = setsDoRound[0];
            roundsMD3.push({
                sets: setsDoRound, vencedor: vencedorRound, empate: empate,
                scoreA: winsA, scoreB: winsB,
                modo: firstSet.modo, mapa: firstSet.mapa,
                dataFormatada: firstSet.dataFormatada,
                tAId: scrim.tAId, tBId: scrim.tBId,
                tANome: scrim.tANome, tBNome: scrim.tBNome,
                firstSet
            });
            // Em empate, preserva o resultado original de cada partida.
            setsDoRound.forEach(set => {
                (set.linhasOriginais || []).forEach(linha => {
                    dadosMD3Condensados.push({
                        ...linha,
                        win: empate ? String(linha.win) : (linha.id_time === vencedorRound ? '1' : '0')
                    });
                });
            });
        };

        scrim.sets.forEach(set => {
            if (currentSets.length &&
                (currentSets[0].mapa !== set.mapa || currentSets[0].modo !== set.modo)) {
                fecharRound(currentSets); currentSets = []; winsA = 0; winsB = 0;
            }
            currentSets.push(set);
            if (set.vencedor === scrim.tAId) winsA++;
            else if (set.vencedor === scrim.tBId) winsB++;
            if (winsA === 2 || winsB === 2) {
                fecharRound(currentSets); currentSets = []; winsA = 0; winsB = 0;
            }
        });
        if (currentSets.length) fecharRound(currentSets);
        scrim.roundsMD3 = roundsMD3;
        scrim.scoreA = scoreScrimA;
        scrim.scoreB = scoreScrimB;

        // ID de Match compartilhado entre os Games/Sets do mesmo confronto.
        // O roster completo + data + região + tipo permite reconstruir a série
        // mesmo quando o CSV não traz um identificador oficial de Match.
        const firstGame = scrim.sets[0] || {};
        const firstRows = Array.isArray(firstGame.linhasOriginais) ? firstGame.linhasOriginais : [];
        const firstRow = firstRows[0] || {};
        const rosterSource = String(firstRow.id_players || '').trim();
        const rosterTags = rosterSource
            ? rosterSource.split(/[;,|]/).map(value => value.trim().toUpperCase()).filter(Boolean).sort()
            : [...(firstGame.tagsA || []), ...(firstGame.tagsB || [])].map(value => String(value || '').trim().toUpperCase()).filter(Boolean).sort();
        const rawDate = String(firstRow.data_adicao || firstGame.dataFormatada || '').trim();
        const brDate = rawDate.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/);
        const isoDate = rawDate.match(/^(\d{4})-(\d{1,2})-(\d{2})/);
        const dayKey = brDate
            ? brDate[3] + '-' + String(brDate[2]).padStart(2, '0') + '-' + String(brDate[1]).padStart(2, '0')
            : (isoDate ? isoDate[1] + '-' + isoDate[2] + '-' + isoDate[3] : '');
        const rosterKey = rosterTags.join('|') || [scrim.tAId, scrim.tBId].sort().join('|');
        const regionKey = String(firstRow.regiao || '').toUpperCase();
        const typeKey = String(firstGame.tipo || scrim.tipo || 'scrim').toLowerCase();
        const firstGameId = String(firstGame.id || firstRow.id_partida || '');
        scrim.matchId = [
            'BSC_MATCH', firstGameId, rosterKey, dayKey, regionKey, typeKey
        ].join('::');
        scrim.matchWinner = scoreScrimA === scoreScrimB
            ? null
            : (scoreScrimA > scoreScrimB ? scrim.tAId : scrim.tBId);
        scrim.matchScoreA = scoreScrimA;
        scrim.matchScoreB = scoreScrimB;

        const gameToSet = new Map();
        roundsMD3.forEach((round, roundIndex) => {
            const setId = scrim.matchId + '::SET::' + String(roundIndex + 1);
            round.matchId = scrim.matchId;
            round.setId = setId;
            round.matchWinner = scrim.matchWinner;
            round.matchScoreA = scoreScrimA;
            round.matchScoreB = scoreScrimB;
            round.sets.forEach(game => {
                game.matchId = scrim.matchId;
                game.setId = setId;
                game.matchWinner = scrim.matchWinner;
                game.matchScoreA = scoreScrimA;
                game.matchScoreB = scoreScrimB;
                gameToSet.set(String(game.id), setId);
                (game.linhasOriginais || []).forEach(row => {
                    row.bsc_match_id = scrim.matchId;
                    row.bsc_set_id = setId;
                    row.bsc_match_winner = scrim.matchWinner || '';
                    row.bsc_match_score_a = scoreScrimA;
                    row.bsc_match_score_b = scoreScrimB;
                });
            });
        });
        // Os registros condensados são cópias das linhas originais; carregam
        // os mesmos IDs de Match/Set para todas as telas que consomem o CSV.
        dadosMD3Condensados.forEach(row => {
            const setId = gameToSet.get(String(row.id_partida || ''));
            if (!setId) return;
            row.bsc_match_id = scrim.matchId;
            row.bsc_set_id = setId;
            row.bsc_match_winner = scrim.matchWinner || '';
            row.bsc_match_score_a = scoreScrimA;
            row.bsc_match_score_b = scoreScrimB;
        });
    });

    return {
        dadosCondensados: dadosMD3Condensados,
        scrimsMD3: scrims.filter(s => (s.sets || []).length > 0).reverse(),
        idsPartidasValidas: new Set(partidasEstruturadas.map(partida => String(partida.id))),
        idsPartidasComPickDuplicado: idsPartidasComPickDuplicado
    };
}

// Agrupa mudanças de filtros ocorridas no mesmo frame e evita recálculos redundantes.
let _bscProcessamentoAgendado = false;
function processarDadosGlobais() {
    if (_bscProcessamentoAgendado) return;
    _bscProcessamentoAgendado = true;
    const executar = function () {
        _bscProcessamentoAgendado = false;
        processarDadosGlobaisAgora();
    };
    if (typeof window.requestAnimationFrame === 'function') window.requestAnimationFrame(executar);
    else window.setTimeout(executar, 0);
}
function processarDadosGlobaisAgora() {
    window.BSC_ALL_RAW_ROWS = dadosBrutos;
    window.BSC_ALL_FILTERED_ROWS = dadosFiltrados;
    // Reconhece times desconhecidos uma vez por versão do histórico/roster.
    // Antes isso refazia duas passagens por todo o CSV a cada troca de filtro.
    if (!_timesDesconhecidosProcessados) {
        processarTimesDesconhecidos(dadosBrutos);
        _timesDesconhecidosProcessados = true;
    }

    const ano = document.getElementById('select-ano') ? document.getElementById('select-ano').value : 'todos';
    const mes = document.getElementById('select-mes') ? document.getElementById('select-mes').value : 'todos';
    const dia = document.getElementById('select-dia') ? document.getElementById('select-dia').value : 'todos';
    const tipo = document.getElementById('select-tipo') ? document.getElementById('select-tipo').value : 'todos';

    const mesFiltro=String(mes).padStart(2,'0');
    const diaFiltro=String(dia).padStart(2,'0');
    let filterFn = row => {
        const meta=obterMetadadosFiltroLinha(row);
        if(meta.hasDate){
            if(ano!=='todos'&&meta.year!==ano)return false;
            if(mes!=='todos'&&meta.month!==mesFiltro)return false;
            if(dia!=='todos'&&meta.day!==diaFiltro)return false;
        }
        if(tipo==='matcherino'&&!meta.isMatcherino)return false;
        if(tipo==='tournament'&&!meta.isTournament)return false;
        if(tipo!=='todos'&&tipo!=='matcherino'&&tipo!=='tournament'&&meta.type!==tipo)return false;
        return true;
    };

    // Mantém a mesma regra regional usada para selecionar as partidas.
    // Estas variáveis precisam existir antes de filtrar as linhas; sem elas
    // processarDadosGlobais interrompia com ReferenceError e deixava as telas vazias.
    const mapaTimes = window.BSC_REGION && typeof window.BSC_REGION.refresh === 'function' ? window.BSC_REGION.refresh() : mapaRegioesDosTimes();
    const regiaoPagina = String(_REGIAO || 'SA').toUpperCase();
    const regiaoSelecionada = String(FILTROS_AVANCADOS.regiao || '').toUpperCase();
    const regiaoObrigatoria = regiaoPagina === 'ALL'
        ? regiaoSelecionada
        : regiaoPagina;
    const idsPartidasAvancadas = obterIdsPartidasFiltradas(mapaTimes);
    // A seleção regional é feita no nível da partida em obterIdsPartidasFiltradas().
    // Aqui mantemos as seis linhas de cada partida válida: estruturarMD3 e os
    // counters precisam dos dois lados. TEAMS/CLASS/Rostermania filtram cada
    // linha pelo ID/tag do próprio time.
    // Reaproveita o índice agrupado por partida; em regiões menores só percorre
    // as partidas selecionadas em vez de testar todas as linhas do CSV de novo.
    const indicePartidas = obterIndiceHistoricoPorPartida(dadosBrutos);
    const dadosRaw = [];
    idsPartidasAvancadas.forEach(function(id){
        const grupo = indicePartidas.get(id);
        if (grupo) Array.prototype.push.apply(dadosRaw, grupo);
    });
    window.dadosRawFiltradosAvancados = dadosRaw;
    const idsPermitidos = new Set(dadosRaw.map(row => row.id_partida));
    const bansHistoricos = dadosBans.filter(row => idsPermitidos.has(row.id_partida) && filterFn(row));

    // As bans do bracket Matcherino chegam de uma fonte pública separada do CSV
    // de battlelogs. Normaliza a data para o mesmo formato DD/MM/AAAA usado nos filtros.
    // Bans Matcherino são lidos de índices compactos por mapa/equipe.
    // O feed original de 13 MB não é baixado na abertura das páginas.
    const bansMatcherino = [];

    const chaveBanPorTime = row =>
        String(row.id_partida || '') + '|' +
        String(row.id_time || row.nome_time || '').toUpperCase() + '|' +
        String(row.brawler_banido || '').toUpperCase();
    const keysBansHistoricas = new Set(bansHistoricos.map(chaveBanPorTime));
    dadosBansFiltrados = bansHistoricos;

    // Índice de TODOS os confrontos Matcherino, inclusive os que não reportaram bans.
    // Será usado como denominador de BanRate, evitando superestimar jogos com ban.
    const matcherinoMatchesFiltradas = obterMatcherinoMatchesNormalizadas(window.BSC_MATCHERINO_MATCHES)
        .filter(function (row) {
            const rowRegion = String(row.regiao || '').toUpperCase();
            if (regiaoObrigatoria && regiaoObrigatoria !== 'ALL' && rowRegion !== regiaoObrigatoria) return false;
            return filterFn(row);
        });
    window.BSC_MATCHERINO_MATCHES_FILTERED = matcherinoMatchesFiltradas;

    atualizarContadorFiltros();
    let estruturado = estruturarMD3(dadosRaw);
    window.BSC_META_MD3_ROUNDS = (estruturado.scrimsMD3 || []).reduce(function(all, scrim) {
        return all.concat(Array.isArray(scrim.roundsMD3) ? scrim.roundsMD3 : []);
    }, []);
    window.BSC_MATCH_INFO_BY_ID = new Map();
    window.BSC_GAME_TO_MATCH_ID = new Map();
    (estruturado.scrimsMD3 || []).forEach(function(scrim) {
        if (!scrim || !scrim.matchId) return;
        window.BSC_MATCH_INFO_BY_ID.set(String(scrim.matchId), {
            id: String(scrim.matchId),
            teamA: String(scrim.tAId || ''),
            teamB: String(scrim.tBId || ''),
            winner: String(scrim.matchWinner || ''),
            scoreA: Number(scrim.matchScoreA) || 0,
            scoreB: Number(scrim.matchScoreB) || 0,
            sets: Array.isArray(scrim.roundsMD3) ? scrim.roundsMD3.length : 0
        });
        (scrim.sets || []).forEach(function(game) {
            if (game && game.id != null) window.BSC_GAME_TO_MATCH_ID.set(String(game.id), String(scrim.matchId));
        });
    });
    const idsBattlelogValidos = estruturado.idsPartidasValidas || new Set();
    const dadosRawBattlelog = dadosRaw.filter(row => idsBattlelogValidos.has(String(row.id_partida || '')));
    window.__BSC_BATTLELOG_INVALID_DUPLICATE_PICKS = Array.from(estruturado.idsPartidasComPickDuplicado || []);
    dadosFiltrados = estruturado.dadosCondensados;
    window.BSC_ALL_FILTERED_ROWS = dadosFiltrados;

    // Guarda os últimos dados estruturados. Navegar entre telas usa esse
    // resultado sem repetir o processamento pesado do histórico.
    window.__BSC_LAST_SCRIMS_MD3 = estruturado.scrimsMD3;
    window.__BSC_LAST_RAW_BATTLELOG = dadosRawBattlelog;
    window.__BSC_LAST_RAW_FILTERED = dadosRaw;

    // Atualiza somente a tela visível. Antes cada filtro reconstruía todas as telas.
    const telaVisivel = document.querySelector('.tela-secao.tela-ativa');
    const telaId = telaVisivel ? telaVisivel.id : 'tela-meta';
    window.__BSC_ACTIVE_SCREEN = telaId;
    if (telaId === 'tela-meta') {
        renderizarMeta();
    } else if (telaId === 'tela-brawlers') {
        renderizarSidebarBrawlers();
        if (brawlerSelecionado) renderizarDetalhesBrawler(brawlerSelecionado);
    } else if (telaId === 'tela-times') {
        if (window.BSC_ROSTER) window.BSC_ROSTER.atualizar(dadosRaw);
        renderizarSidebarTimes();
        if (timeSelecionado) renderizarDetalhesTime(timeSelecionado);
    } else if (telaId === 'tela-scrims') {
        processarScrimesMD3(estruturado.scrimsMD3);
    }

    if (window.BSC_INSIGHTS && ['tela-meta','tela-brawlers','tela-mapas','tela-times','tela-scrims'].includes(telaId)) {
        window.BSC_INSIGHTS.atualizar(dadosFiltrados, dadosRawBattlelog, telaId);
    }

    // Mantém os painéis analíticos sincronizados com os filtros e dados já processados.
    try {
        window.dispatchEvent(new CustomEvent("bscinfos:filters-applied"));
        window.dispatchEvent(new CustomEvent("bscinfos:data-ready", {
            detail: { region: String(typeof _REGIAO !== "undefined" ? _REGIAO : "ALL") }
        }));
    } catch (error) {
        console.warn("[BSC ANALYTICS] Não foi possível notificar a atualização dos dados.", error);
    }
}

// Renderiza uma tela sob demanda ao navegar sem mudar os filtros.
window.BSC_RENDER_SCREEN = function (screen) {
    if (!window.__BSC_CSV_READY) return;
    const key = String(screen || '').replace(/^tela-/, '');
    const id = 'tela-' + key;
    window.__BSC_ACTIVE_SCREEN = id;
    if (key === 'meta') {
        renderizarMeta();
    } else if (key === 'brawlers') {
        renderizarSidebarBrawlers();
        if (brawlerSelecionado) renderizarDetalhesBrawler(brawlerSelecionado);
    } else if (key === 'times') {
        renderizarSidebarTimes();
        if (timeSelecionado) renderizarDetalhesTime(timeSelecionado);
        if (window.BSC_ROSTER) window.BSC_ROSTER.atualizar(window.__BSC_LAST_RAW_FILTERED || []);
    } else if (key === 'scrims') {
        processarScrimesMD3(window.__BSC_LAST_SCRIMS_MD3 || []);
    } else if (key === 'mapas') {
        window.dispatchEvent(new CustomEvent('bscinfos:maps-screen-active'));
    }
    if (window.BSC_INSIGHTS && ['meta','brawlers','mapas','times','scrims'].includes(key)) {
        window.BSC_INSIGHTS.atualizar(dadosFiltrados, window.__BSC_LAST_RAW_BATTLELOG || [], id);
    }
};

// ==========================================
// 5. TELA META
// ==========================================
window.toggleModoMeta = function(idModo) {
    const c = document.getElementById(`modo-content-${idModo}`);
    if(c) c.style.display = (c.style.display === 'none' || !c.style.display) ? 'block' : 'none';
}

function obterRotacaoAtiva(ano, mes) {
    let mapasAgregados = {};

    // Função auxiliar para juntar mapas sem duplicá-los
    const adicionarMapas = (rotacao) => {
        for (let modo in rotacao) {
            if (!mapasAgregados[modo]) mapasAgregados[modo] = new Set();
            rotacao[modo].forEach(mapa => mapasAgregados[modo].add(mapa));
        }
    };

    if (ano !== 'todos' && mes !== 'todos') {
        // Filtro específico (Ex: Ano 2026, Mês 07)
        if (ROTACAO_MAPAS[ano] && ROTACAO_MAPAS[ano][mes]) {
            adicionarMapas(ROTACAO_MAPAS[ano][mes]);
        }
    } else if (ano !== 'todos' && mes === 'todos') {
        // Filtro de ano específico, mas pegando todos os meses
        if (ROTACAO_MAPAS[ano]) {
            for (let m in ROTACAO_MAPAS[ano]) {
                adicionarMapas(ROTACAO_MAPAS[ano][m]);
            }
        }
    } else {
        // Filtro "TODOS": Agrega todos os anos e todos os meses cadastrados
        for (let a in ROTACAO_MAPAS) {
            for (let m in ROTACAO_MAPAS[a]) {
                adicionarMapas(ROTACAO_MAPAS[a][m]);
            }
        }
    }

    // Converte os Sets (que evitaram repetição) de volta para Arrays para a renderização
    let resultado = {};
    for (let modo in mapasAgregados) {
        resultado[modo] = Array.from(mapasAgregados[modo]);
    }

    return Object.keys(resultado).length > 0 ? resultado : null;
}

// Ano/mês efetivos para a rotação de mapas: usa o painel de filtros quando a data cabe em um único mês.
function anoMesDosFiltros() {
    const f = window.FILTROS_AVANCADOS || {};
    const a = f.data || f.inicio || '', b = f.data || f.fim || f.inicio || '';
    if (a && b && a.slice(0, 7) === b.slice(0, 7)) return { ano: a.slice(0, 4), mes: a.slice(5, 7) };
    return { ano: null, mes: null };
}

function corWinRateMeta(valor) {
    const wr = Math.max(0, Math.min(100, Number(valor) || 0));
    if (wr >= 80.1) return '#07552f';
    if (wr >= 50.1) return '#168347';
    if (wr >= 35.1) return '#e4c52d';
    if (wr >= 15.1) return '#e88724';
    if (wr >= 5.1) return '#df4148';
    return '#851b2b';
}

function renderizarMeta() {
    const container = document.getElementById('conteudo-meta');
    // Picks e bans Matcherino são fornecidos pelo mesmo índice compacto por mapa.
    // Carrega esse feed em separado para não deixar P/PR dependentes do CSV de Battlelog.
    if (!window.__BSC_META_MAP_STATS_LOADED && !window.__BSC_META_MAP_STATS_PROMISE) {
        window.__BSC_META_MAP_STATS_PROMISE = fetch('data/api/matcherino_map_brawler_stats.json?v=20270101-set-map-picks1', { cache: 'no-cache' })
            .then(response => {
                if (!response.ok) throw new Error('HTTP ' + response.status);
                return response.json();
            })
            .then(payload => {
                const records = payload && Array.isArray(payload.records) ? payload.records : [];
                window.BSC_MATCHERINO_MAP_STATS = records;
                window.__BSC_META_MAP_STATS_LOADED = true;
                const metaScreen = document.getElementById('tela-meta');
                if (container && container.isConnected && metaScreen && metaScreen.classList.contains('tela-ativa')) renderizarMeta();
                return records;
            })
            .catch(error => {
                window.__BSC_META_MAP_STATS_PROMISE = null;
                console.warn('[META] Não foi possível carregar picks/bans compactos do Matcherino:', error);
                return [];
            })
            .finally(() => { window.__BSC_META_MAP_STATS_PROMISE = null; });
    }

    // O feed de bans compacto pode terminar de carregar depois do CSV.
    // Revalida de forma independente para que B/BR% não dependam da visita
    // prévia ao BATTLELOG nem de um timeout do carregamento secundário.
    if ((!Array.isArray(window.BSC_MATCHERINO_MAP_BANS) || !window.BSC_MATCHERINO_MAP_BANS.length) &&
        !window.__BSC_META_MAP_BANS_LOADED && !window.__BSC_META_MAP_BANS_PROMISE) {
        window.__BSC_META_MAP_BANS_PROMISE = fetch('data/api/matcherino_map_bans.json?v=20261226-meta-ban-fix2', { cache: 'no-cache' })
            .then(response => {
                if (!response.ok) throw new Error('HTTP ' + response.status);
                return response.json();
            })
            .then(payload => {
                const records = payload && Array.isArray(payload.records) ? payload.records : [];
                window.BSC_MATCHERINO_MAP_BANS = records;
                window.__BSC_META_MAP_BANS_LOADED = true;
                const metaScreen = document.getElementById('tela-meta');
                if (records.length && container && container.isConnected && metaScreen && metaScreen.classList.contains('tela-ativa')) renderizarMeta();
                return records;
            })
            .catch(error => {
                window.__BSC_META_MAP_BANS_PROMISE = null;
                console.warn('[META] Não foi possível carregar o índice compacto de bans Matcherino:', error);
                return [];
            })
            .finally(() => { window.__BSC_META_MAP_BANS_PROMISE = null; });
    }
    const modoPrincipalMeta = function (value) {
        const key = normalizarChave(value);
        if (key === 'brawlball' || key === 'brawlballv2') return 'Brawl Ball';
        if (key === 'gemgrab') return 'Gem Grab';
        if (key === 'hotzone') return 'Hot Zone';
        if (key === 'heist') return 'Heist';
        if (key === 'bounty') return 'Bounty';
        if (key === 'knockout') return 'Knockout';
        return '';
    };
    const classApi = window.BSC_BRAWLER_CLASS;
    const selectedClass = window.BSC_META_CLASS_FILTER || 'all';
    const metaRows = selectedClass === 'all' || !classApi || typeof classApi.classOf !== 'function'
        ? dadosFiltrados
        : dadosFiltrados.filter(row => classApi.classOf(row.pick) === selectedClass);
    const classNames = classApi && typeof classApi.brawlers === 'function'
        ? Array.from(new Set(classApi.brawlers().map(b => b && b.class && b.class.name).filter(Boolean))).sort()
        : [];
    const classIcon = selectedClass !== 'all' && classApi && classApi.classIconMarkup
        ? classApi.classIconMarkup(selectedClass)
        : '';
    let sMap = {}, sAll = {}, bMap = {}, bAll = {}, mSet = new Set(), pMap = {}, pSetMap = {}, tPU = 0, jBMap = {}, jBT = new Set();
    let jBByBrawlerMap = {}, jBByBrawlerAll = {};
    let iS = document.getElementById('sample-picks-meta'), samplePicks = iS ? parseInt(iS.value) || 1 : 1;
    const _am = anoMesDosFiltros();
    const ano = _am.ano || (document.getElementById('select-ano') ? document.getElementById('select-ano').value : 'todos');
    const mes = _am.mes || (document.getElementById('select-mes') ? document.getElementById('select-mes').value : 'todos');
    const rotacaoAtiva = obterRotacaoAtiva(ano, mes);
    // Contagem por mapa (ids distintos) separada em amistosas, torneio e matcherino.
    const tiposMapa = {};

    // Contagens Matcherino são adicionadas uma única vez pelos resumos compactos
    // de mapa abaixo; não some novamente o match_index bruto nesta tabela.

    const filtrosMeta = window.FILTROS_AVANCADOS || {};
    const estadoMeta = window.BSC_FILTROS && typeof window.BSC_FILTROS.estado === 'function'
        ? window.BSC_FILTROS.estado()
        : {};
    const tipoSelectMeta = document.getElementById('select-tipo');
    // O painel lateral é a fonte de verdade; o select legado oculto pode estar desatualizado.
    const filtroMetaTipo = String(estadoMeta.tipo || (tipoSelectMeta && tipoSelectMeta.value) || 'todos').toLowerCase();
    const filtroMetaTipoNorm = normalizarChave(filtroMetaTipo);
    const incluiMatcherino = ['todos','all','matcherino',''].includes(filtroMetaTipoNorm);
    const metaDataExata = String(estadoMeta.data || filtrosMeta.data || '').slice(0, 10);
    const metaDataInicio = String(estadoMeta.de || filtrosMeta.inicio || filtrosMeta.de || '').slice(0, 10);
    const metaDataFim = String(estadoMeta.ate || filtrosMeta.fim || filtrosMeta.ate || '').slice(0, 10);
    const matcherinoDatePasses = function (value) {
        const day = String(value || '').slice(0, 10);
        if (!day) return !(metaDataExata || metaDataInicio || metaDataFim || ano !== 'todos' || mes !== 'todos');
        if (ano !== 'todos' && day.slice(0, 4) !== String(ano)) return false;
        if (mes !== 'todos' && day.slice(5, 7) !== String(mes).padStart(2, '0')) return false;
        if (metaDataExata && day !== metaDataExata) return false;
        if (metaDataInicio && day < metaDataInicio) return false;
        if (metaDataFim && day > metaDataFim) return false;
        return true;
    };
    const regiaoMatcherino = String(_REGIAO === 'ALL'
        ? (estadoMeta.regiao || filtrosMeta.regiao || 'ALL')
        : _REGIAO).toUpperCase();
    const brawlerEntraNaClasse = name =>
        selectedClass === 'all' || !classApi || typeof classApi.classOf !== 'function' ||
        classApi.classOf(name) === selectedClass;
    const mapaKeyCanonico = (mode, map) => {
        const candidates = Object.keys(pMap[mode] || {}).concat(Object.keys(sMap[mode] || {}), Object.keys(bMap[mode] || {}));
        return candidates.find(value => normalizarChave(value) === normalizarChave(map)) || map;
    };
    const gameToRoundId = new Map();
    const selectedMetaRows = new Set(metaRows.map(row =>
        String(row.id_partida || '') + '|' + String(row.player_tag || row.tag || '').trim().toUpperCase() + '|' + normalizarChave(row.pick)
    ));
    const seenMatchAllPicks = new Set();
    const seenMatchMapPicks = new Set();
    const addMetaDenominator = (matchKey, mode, map, type) => {
        if (!matchKey || !mode || !map) return;
        const key = matchKey + '|' + normalizarChave(mode) + '|' + normalizarChave(map);
        if (mSet.has(key)) return;
        mSet.add(key);
        tPU++;
        if (!pMap[mode]) pMap[mode] = {};
        pMap[mode][map] = (pMap[mode][map] || 0) + 1;
        if (!pSetMap[mode]) pSetMap[mode] = {};
        pSetMap[mode][map] = (pSetMap[mode][map] || 0) + 1;
        if (!tiposMapa[mode]) tiposMapa[mode] = {};
        if (!tiposMapa[mode][map]) tiposMapa[mode][map] = { amistoso: 0, torneio: 0, matcherino: 0 };
        const label = String(type || '').toLowerCase();
        if (label === 'matcherino' || label.startsWith('mtcr')) tiposMapa[mode][map].matcherino++;
        else if (label === 'tournament' || label === 'torneio') tiposMapa[mode][map].torneio++;
        else tiposMapa[mode][map].amistoso++;
    };
    const addMetaPick = (brawler, mode, map, won, matchId, teamId) => {
        if (!brawler || !mode || !map || !matchId || !teamId) return;
        const name = String(brawler).trim().toUpperCase();
        if (!name || name === 'BUZZ LIGHTYEAR' || name === 'BUZZLIGHTYEAR') return;
        const allKey = matchId + '|' + teamId + '|' + name;
        if (!seenMatchAllPicks.has(allKey)) {
            seenMatchAllPicks.add(allKey);
            if (!sAll[name]) sAll[name] = { picks: 0, wins: 0 };
            sAll[name].picks++;
            if (won) sAll[name].wins++;
        }
        const mapPickKey = matchId + '|' + normalizarChave(mode) + '|' + normalizarChave(map) + '|' + teamId + '|' + name;
        if (seenMatchMapPicks.has(mapPickKey)) return;
        seenMatchMapPicks.add(mapPickKey);
        if (!sMap[mode]) sMap[mode] = {};
        if (!sMap[mode][map]) sMap[mode][map] = {};
        if (!sMap[mode][map][name]) sMap[mode][map][name] = { picks: 0, wins: 0 };
        sMap[mode][map][name].picks++;
        if (won) sMap[mode][map][name].wins++;
    };

    // Uma série MD3 (2–0 ou 2–1) conta como uma partida, não como dois/três games.
    const md3Rounds = Array.isArray(window.BSC_META_MD3_ROUNDS) ? window.BSC_META_MD3_ROUNDS : [];
    md3Rounds.forEach((round, roundIndex) => {
        const sets = Array.isArray(round.sets) ? round.sets : [];
        if (!sets.length) return;
        const mode = modoPrincipalMeta(round.modo || (round.firstSet && round.firstSet.modo));
        const map = String(round.mapa || (round.firstSet && round.firstSet.mapa) || '').trim();
        if (!mode || !map) return;
        const matchId = String(round.matchId || (round.firstSet && round.firstSet.matchId) ||
            ('BSC_MATCH_LEGACY|' + sets.map(set => String(set.id || '')).join('|') +
            '|' + String(round.tAId || '') + '|' + String(round.tBId || '') + '|' + roundIndex));
        const matchWinner = String(round.matchWinner || (round.firstSet && round.firstSet.matchWinner) || '');
        const matchPicks = new Map();
        sets.forEach(set => {
            const gameId = String(set.id || '');
            if (gameId) gameToRoundId.set(gameId, matchId);
            const sides = [
                { rows: Array.isArray(set.t0Full) ? set.t0Full : [], id: String(set.tAId || (set.t0Full && set.t0Full[0] && set.t0Full[0].id_time) || '') },
                { rows: Array.isArray(set.t1Full) ? set.t1Full : [], id: String(set.tBId || (set.t1Full && set.t1Full[0] && set.t1Full[0].id_time) || '') }
            ];
            sides.forEach(side => side.rows.forEach(row => {
                const rowGameId = String(row.id_partida || gameId);
                if (rowGameId) gameToRoundId.set(rowGameId, matchId);
                const sourceRowKey = rowGameId + '|' + String(row.player_tag || row.tag || '').trim().toUpperCase() + '|' + normalizarChave(row.pick);
                if (!selectedMetaRows.has(sourceRowKey)) return;
                const brawler = String(row.pick || '').trim().toUpperCase();
                const teamId = String(row.id_time || side.id || '');
                if (!brawler || !teamId) return;
                const key = teamId + '|' + brawler;
                if (!matchPicks.has(key)) matchPicks.set(key, {
                    brawler: brawler, teamId: teamId,
                    won: matchWinner ? matchWinner === teamId : parseInt(row.win, 10) === 1
                });
            }));
        });
        if (!matchPicks.size) return;
        addMetaDenominator(matchId, mode, map, (round.firstSet && round.firstSet.tipo) || sets[0].tipo || (sets[0].isMatcherino ? 'matcherino' : 'scrim'));
        matchPicks.forEach(item => addMetaPick(item.brawler, mode, map, item.won, matchId, item.teamId));
    });

    // Compatibilidade com registros antigos sem o resumo MD3/Match já calculado.
    const inferredMatchId = row => {
        const explicit = String(row.bsc_match_id || row.match_id || '').trim();
        if (explicit) return explicit;
        const roster = String(row.id_players || '').trim().split(/[;,|]/).map(x => x.trim().toUpperCase()).filter(Boolean).sort().join('|');
        const rawDate = String(row.data_adicao || '').trim();
        const br = rawDate.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/);
        const iso = rawDate.match(/^(\d{4})-(\d{1,2})-(\d{2})/);
        const day = br ? br[3] + '-' + String(br[2]).padStart(2,'0') + '-' + String(br[1]).padStart(2,'0')
            : (iso ? iso[1] + '-' + String(iso[2]).padStart(2,'0') + '-' + iso[3] : '');
        if (roster && roster.split('|').length >= 6) {
            return 'BSC_MATCH::' + roster + '::' + day + '::' + String(row.regiao || '').toUpperCase() + '::' + String(row.tipo || 'scrim').toLowerCase();
        }
        return 'GAME::' + String(row.id_partida || '');
    };
    const fallbackPicks = new Map();
    metaRows.forEach(row => {
        const gameId = String(row.id_partida || '');
        if (!gameId) return;
        const matchId = inferredMatchId(row);
        const mode = modoPrincipalMeta(row.modo), map = String(row.mapa || 'Desconhecido').trim();
        const teamId = String(row.id_time || row.nome_time || ''), brawler = String(row.pick || '').trim().toUpperCase();
        if (!matchId || !mode || !map || !teamId || !brawler) return;
        if (!gameToRoundId.has(gameId)) gameToRoundId.set(gameId, matchId);
        const key = matchId + '|' + mode + '|' + map + '|' + teamId + '|' + brawler;
        if (!fallbackPicks.has(key)) fallbackPicks.set(key, {
            matchId: matchId, mode: mode, map: map, teamId: teamId, brawler: brawler,
            won: String(row.bsc_match_winner || '') ? String(row.bsc_match_winner) === teamId : parseInt(row.win, 10) === 1,
            type: row.tipo
        });
    });
    fallbackPicks.forEach(item => {
        addMetaDenominator(item.matchId, item.mode, item.map, item.type);
        addMetaPick(item.brawler, item.mode, item.map, item.won, item.matchId, item.teamId);
    });

    // Bans Battlelog: um ban por Match + mapa + equipe + Brawler.
    const seenBattlelogBan = new Set();
    const seenBattlelogBanAll = new Set();
    (selectedClass === 'all' || !classApi || typeof classApi.classOf !== 'function'
        ? dadosBansFiltrados
        : dadosBansFiltrados.filter(row => classApi.classOf(row.brawler_banido) === selectedClass)
    ).forEach(row => {
        const b = String(row.brawler_banido || '').trim().toUpperCase();
        const mode = modoPrincipalMeta(row.modo);
        const map = String(row.mapa || 'Unknown');
        const sourceId = String(row.id_partida || '');
        if (!b || !mode || !sourceId) return;
        const matchId = gameToRoundId.get(sourceId) || inferredMatchId(row);
        const banTeam = String(row.id_time || row.nome_time || '').trim().toUpperCase();
        const banKey = matchId + '|' + normalizarChave(mode) + '|' + normalizarChave(map) + '|' + banTeam + '|' + b;
        if (seenBattlelogBan.has(banKey)) return;
        seenBattlelogBan.add(banKey);
        addMetaDenominator(matchId, mode, map, row.tipo || 'scrim');
        if (!bMap[mode]) bMap[mode] = {};
        if (!bMap[mode][map]) bMap[mode][map] = {};
        bMap[mode][map][b] = (bMap[mode][map][b] || 0) + 1;
        if (!jBMap[mode]) jBMap[mode] = {};
        if (!jBMap[mode][map]) jBMap[mode][map] = new Set();
        jBMap[mode][map].add(matchId);
        if (!jBByBrawlerMap[mode]) jBByBrawlerMap[mode] = {};
        if (!jBByBrawlerMap[mode][map]) jBByBrawlerMap[mode][map] = {};
        if (!jBByBrawlerMap[mode][map][b]) jBByBrawlerMap[mode][map][b] = new Set();
        jBByBrawlerMap[mode][map][b].add(matchId);
        const globalBanKey = matchId + '|' + banTeam + '|' + b;
        if (!seenBattlelogBanAll.has(globalBanKey)) {
            seenBattlelogBanAll.add(globalBanKey);
            if (!jBByBrawlerAll[b]) jBByBrawlerAll[b] = new Set();
            jBByBrawlerAll[b].add(matchId);
            bAll[b] = (bAll[b] || 0) + 1;
        }
        jBT.add(matchId);
    });


    const matcherinoMapStatsAvailable = window.__BSC_META_MAP_STATS_LOADED &&
        Array.isArray(window.BSC_MATCHERINO_MAP_STATS) && window.BSC_MATCHERINO_MAP_STATS.length > 0;

    if (incluiMatcherino && matcherinoMapStatsAvailable) {
        const seenMatcherinoMapRecords = new Set();
        window.BSC_MATCHERINO_MAP_STATS.forEach(record => {
            const region = String(record.regiao || 'ALL').toUpperCase();
            if (regiaoMatcherino !== 'ALL' ? region !== regiaoMatcherino : region !== 'ALL') return;
            if (!matcherinoDatePasses(record.data_adicao)) return;
            const mode = modoPrincipalMeta(record.modo);
            const mapRaw = String(record.mapa || '').trim();
            if (!mode || !mapRaw) return;
            const map = mapaKeyCanonico(mode, mapRaw);
            const recordKey = [region, normalizarChave(mode), normalizarChave(map),
                String(record.data_adicao || '')].join('|');
            if (seenMatcherinoMapRecords.has(recordKey)) return;
            seenMatcherinoMapRecords.add(recordKey);

            const matchCount = Math.max(0, Number(record.matches) || 0);
            const setCount = Math.max(0, Number(record.sets) || matchCount);
            if (!pMap[mode]) pMap[mode] = {};
            if (!pSetMap[mode]) pSetMap[mode] = {};
            pMap[mode][map] = (pMap[mode][map] || 0) + matchCount;
            pSetMap[mode][map] = (pSetMap[mode][map] || 0) + setCount;
            tPU += setCount;
            if (!tiposMapa[mode]) tiposMapa[mode] = {};
            if (!tiposMapa[mode][map]) tiposMapa[mode][map] = { amistoso: 0, torneio: 0, matcherino: 0 };
            tiposMapa[mode][map].matcherino += matchCount;

            (Array.isArray(record.brawlers) ? record.brawlers : []).forEach(item => {
                const brawlerName = String(item.brawler || '').trim().toUpperCase();
                if (!brawlerName || !brawlerEntraNaClasse(brawlerName)) return;
                const picks = Math.max(0, Number(item.picks) || 0);
                const wins = Math.max(0, Number(item.wins) || 0);
                if (picks > 0) {
                    if (!sMap[mode]) sMap[mode] = {};
                    if (!sMap[mode][map]) sMap[mode][map] = {};
                    if (!sMap[mode][map][brawlerName]) sMap[mode][map][brawlerName] = { picks: 0, wins: 0 };
                    sMap[mode][map][brawlerName].picks += picks;
                    sMap[mode][map][brawlerName].wins += Math.min(wins, picks);

                    if (!sAll[brawlerName]) sAll[brawlerName] = { picks: 0, wins: 0 };
                    sAll[brawlerName].picks += picks;
                    sAll[brawlerName].wins += Math.min(wins, picks);
                }

                const bans = Math.max(0, Number(item.bans) || 0);
                const banSets = Math.max(0, Number(item.ban_sets) || Number(item.ban_matches) || 0);
                if (bans > 0) {
                    if (!bMap[mode]) bMap[mode] = {};
                    if (!bMap[mode][map]) bMap[mode][map] = {};
                    bMap[mode][map][brawlerName] = (bMap[mode][map][brawlerName] || 0) + bans;
                    if (!jBMap[mode]) jBMap[mode] = {};
                    if (!jBMap[mode][map]) jBMap[mode][map] = new Set();
                    if (!jBByBrawlerMap[mode]) jBByBrawlerMap[mode] = {};
                    if (!jBByBrawlerMap[mode][map]) jBByBrawlerMap[mode][map] = {};
                    if (!jBByBrawlerMap[mode][map][brawlerName]) jBByBrawlerMap[mode][map][brawlerName] = new Set();
                    if (!jBByBrawlerAll[brawlerName]) jBByBrawlerAll[brawlerName] = new Set();
                    for (let index = 0; index < banSets; index++) {
                        const syntheticId = 'matcherino-set|' + region + '|' + normalizarChave(mode) + '|' +
                            normalizarChave(map) + '|' + String(record.data_adicao || '') + '|' + brawlerName + '|' + index;
                        jBMap[mode][map].add(syntheticId);
                        jBByBrawlerMap[mode][map][brawlerName].add(syntheticId);
                        jBByBrawlerAll[brawlerName].add(syntheticId);
                        jBT.add(syntheticId);
                    }
                    bAll[brawlerName] = (bAll[brawlerName] || 0) + bans;
                }
            });
        });
    }

    // Compatibilidade: usa o feed antigo de bans somente quando o índice unificado
    // de picks/bans ainda não foi publicado ou veio vazio.
    if (incluiMatcherino && !matcherinoMapStatsAvailable) {
        (Array.isArray(window.BSC_MATCHERINO_MAP_BANS) ? window.BSC_MATCHERINO_MAP_BANS : []).forEach(record => {
            const region = String(record.regiao || 'ALL').toUpperCase();
            if (regiaoMatcherino !== 'ALL' && region !== regiaoMatcherino) return;
            if (!matcherinoDatePasses(record.data_adicao)) return;
            const mode = modoPrincipalMeta(record.modo);
            const mapRaw = String(record.mapa || '').trim();
            if (!mode || !mapRaw) return;
            const map = mapaKeyCanonico(mode, mapRaw);
            const matchCount = Number.isFinite(Number(record.matches))
                ? Math.max(0, Number(record.matches))
                : Math.ceil(Math.max(0, Number(record.games) || 0) / 3);
            const setCount = Math.max(0, Number(record.sets) || matchCount);
            if (!pMap[mode]) pMap[mode] = {};
            pMap[mode][map] = (pMap[mode][map] || 0) + matchCount;
            if (!pSetMap[mode]) pSetMap[mode] = {};
            pSetMap[mode][map] = (pSetMap[mode][map] || 0) + setCount;
            tPU += setCount;
            if (!tiposMapa[mode]) tiposMapa[mode] = {};
            if (!tiposMapa[mode][map]) tiposMapa[mode][map] = { amistoso: 0, torneio: 0, matcherino: 0 };
            tiposMapa[mode][map].matcherino += matchCount;

            (Array.isArray(record.brawlers) ? record.brawlers : []).forEach(item => {
                const brawlerName = String(item.brawler || '').trim().toUpperCase();
                if (!brawlerName || !brawlerEntraNaClasse(brawlerName)) return;
                const banMatches = Number.isFinite(Number(item.ban_sets))
                    ? Math.max(0, Number(item.ban_sets))
                    : (Number.isFinite(Number(item.ban_matches))
                        ? Math.max(0, Number(item.ban_matches))
                        : Math.ceil(Math.max(0, Number(item.ban_games) || 0) / 3));
                const banCount = Number.isFinite(Number(item.bans)) ? Math.max(0, Number(item.bans)) : banMatches;
                if (!bMap[mode]) bMap[mode] = {};
                if (!bMap[mode][map]) bMap[mode][map] = {};
                bMap[mode][map][brawlerName] = (bMap[mode][map][brawlerName] || 0) + banCount;
                if (!jBMap[mode]) jBMap[mode] = {};
                if (!jBMap[mode][map]) jBMap[mode][map] = new Set();
                if (!jBByBrawlerMap[mode]) jBByBrawlerMap[mode] = {};
                if (!jBByBrawlerMap[mode][map]) jBByBrawlerMap[mode][map] = {};
                if (!jBByBrawlerMap[mode][map][brawlerName]) jBByBrawlerMap[mode][map][brawlerName] = new Set();
                if (!jBByBrawlerAll[brawlerName]) jBByBrawlerAll[brawlerName] = new Set();
                for (let index = 0; index < banMatches; index++) {
                    const syntheticId = 'matcherino-match|' + region + '|' + normalizarChave(mode) + '|' +
                        normalizarChave(map) + '|' + String(record.data_adicao || '') + '|' + brawlerName + '|' + index;
                    jBMap[mode][map].add(syntheticId);
                    jBByBrawlerMap[mode][map][brawlerName].add(syntheticId);
                    jBByBrawlerAll[brawlerName].add(syntheticId);
                    jBT.add(syntheticId);
                }
                bAll[brawlerName] = (bAll[brawlerName] || 0) + banCount;
            });
        });
    }

    const montarCardMapa = (modeKeyReal, mapaConfig, infoPartidas) => {
        let mapaKeyReal = modeKeyReal
            ? (Object.keys(sMap[modeKeyReal] || {}).concat(Object.keys(bMap[modeKeyReal] || {}))
                .find(m => normalizarChave(m) === normalizarChave(mapaConfig)) || null)
            : null;
        let brawlers = mapaKeyReal && sMap[modeKeyReal] ? sMap[modeKeyReal][mapaKeyReal] : null;
        let bNMap = (modeKeyReal && mapaKeyReal && bMap[modeKeyReal] && bMap[modeKeyReal][mapaKeyReal]) ? bMap[modeKeyReal][mapaKeyReal] : {};
        let validMap = Object.entries(brawlers || {});
        Object.keys(bNMap).forEach(brawler => {
            if (!validMap.some(item => item[0] === brawler)) validMap.push([brawler, {picks:0,wins:0}]);
        });
        let valid = validMap.filter(x => x[1].picks >= samplePicks || (bNMap[x[0]] || 0) > 0)
            .sort((a,b) => b[1].picks - a[1].picks || (bNMap[b[0]] || 0) - (bNMap[a[0]] || 0)).slice(0, 20);
        let tJM = pSetMap[modeKeyReal] && pSetMap[modeKeyReal][mapaKeyReal]
            ? pSetMap[modeKeyReal][mapaKeyReal]
            : (pMap[modeKeyReal] && pMap[modeKeyReal][mapaKeyReal] ? pMap[modeKeyReal][mapaKeyReal] : 0);
        let tBM = tJM > 0;
        // PR% = picks do brawler / soma dos picks de TODOS os brawlers desta mesma tabela (mesmo modo+mapa, respeitando os filtros ativos)
        let totalPicksTabela = brawlers ? Object.values(brawlers).reduce((acc, x) => acc + x.picks, 0) : 0;

        return `
            <div style="background:var(--bg-geral); border:1px solid var(--borda-destaque); border-radius:8px; padding:15px; min-width:0;">
                <img class="map-banner" data-map="${mapaConfig}" src="element/maps/${formatImg(mapaConfig)}.png" alt="" onerror="this.style.display='none'">
                <div style="text-align:center; font-weight:bold; margin-bottom:${infoPartidas ? '2px' : '10px'}; color:var(--texto-secundario);">${mapaConfig.toUpperCase()}</div>
                ${infoPartidas ? `<div style="text-align:center; font-size:10px; font-weight:700; color:#6f7690; margin-bottom:10px;">${infoPartidas}</div>` : ''}
                ${valid.length > 0 ? `
                <div style="overflow-x:auto;">
                <table class="excel-table" style="width:100%; table-layout:auto; border-collapse:collapse;">
                    <thead><tr>
                        <th style="text-align:left; white-space:nowrap; padding:5px 8px; color:#898989;">BRAWLER</th>
                        <th style="white-space:nowrap; padding:5px 8px; color:#898989;" >P</th>
                        <th style="white-space:nowrap; padding:5px 8px; color:#46d98e;">PR%</th>
                        <th style="white-space:nowrap; padding:5px 8px; color:#898989;">W</th>
                        <th style="white-space:nowrap; padding:5px 8px; color:#00ff00;">WR%</th>
                        <th style="white-space:nowrap; padding:5px 8px; color:#898989;" title="Quantidade de bans deste brawler neste mapa">BANS</th>
                        <th style="white-space:nowrap; padding:5px 8px; color:#ff0000;" title="Ban Rate deste brawler neste mapa">BAN RATE</th>
                    </tr></thead>
                    <tbody>
                        ${valid.map(([b, s]) => {
                            let bc = bNMap[b] || 0;
                            let wrValue = s.picks ? (s.wins / s.picks * 100) : 0;
                            let wrColor = corWinRateMeta(wrValue);
                            let banGames = jBByBrawlerMap[modeKeyReal] && jBByBrawlerMap[modeKeyReal][mapaKeyReal] && jBByBrawlerMap[modeKeyReal][mapaKeyReal][b]
                                ? jBByBrawlerMap[modeKeyReal][mapaKeyReal][b].size : 0;
                            let brPct = tBM ? ((banGames / tJM) * 100).toFixed(1) : '0.0';
                            return `<tr>
                                <td style="text-align:left; font-weight:bold; color:var(#898989); white-space:nowrap; padding:5px 8px;"><img src="brawlers/${formatImg(b)}.png" style="width:24px; vertical-align:middle; margin-right:5px; border-radius:4px;" onerror="fallbackImagem(this,'brawlers/default.png')">${b}</td>
                                <td style="padding:5px 8px;">${s.picks}</td><td style="color:#46d98e;padding:5px 8px;">${(totalPicksTabela > 0 ? ((s.picks/totalPicksTabela)*100) : 0).toFixed(1)}%</td><td style="padding:5px 8px;">${s.wins}</td><td class="meta-winrate-cell" style="color:${wrColor};font-weight:900;padding:5px 8px;">${wrValue.toFixed(1)}%</td>
                                <td style="color:#898989; font-weight:bold; padding:5px 8px;">${bc}</td><td style="color:#ff0000; font-weight:bold; padding:5px 8px;">${brPct}%</td>
                            </tr>`;
                        }).join('')}
                    </tbody>
                </table>
                </div>` : `<p style="text-align:center; color:var(--texto-secundario); font-size:12px; font-weight:bold; padding:25px 0;">Sem dados suficientes no filtro atual.</p>`}
            </div>`;
    };

    let html = '';

    // TOP 3 mapas mais jogados de cada modo (contagem de id_partida) — amistosas + torneio + matcherino.
    const ORDEM_MODOS = ['Brawl Ball', 'Gem Grab', 'Hot Zone', 'Heist', 'Bounty', 'Knockout'];
    // Os dados são canonizados acima; aliases, Unknown e modos extras não aparecem.
    let listaModos = ORDEM_MODOS.map(nome => ({
        nome: nome,
        real: nome,
        partidas: Object.values(pMap[nome] || {}).reduce((total, quantidade) => total + quantidade, 0)
    })).filter(item => item.partidas > 0);
    if (_REGIAO === 'EMEA') {
        listaModos = listaModos.filter(item => !['deathmatch','showdown'].includes(normalizarChave(item.nome || item.real || '')));
    }

    listaModos.forEach(({ nome, real }) => {
        const cleanMode = formatImg(nome);
        const top3 = (real && pMap[real])
            ? Object.entries(pMap[real]).sort((a, b) => b[1] - a[1]).slice(0, 3).map(x => x[0])
            : [];
        const conteudoMapa = top3.length
            ? top3.map(mapa => {
                const t = (tiposMapa[real] && tiposMapa[real][mapa]) || { amistoso: 0, torneio: 0, matcherino: 0 };
                const total = pMap[real][mapa];
                return montarCardMapa(real, mapa, `${total} matchs · ${t.amistoso} amistosas · ${t.torneio} torneio · ${t.matcherino} matcherino`);
            }).join('')
            : `<p style="grid-column:1/-1; text-align:center; color:var(--texto-secundario); font-size:12px; font-weight:bold; padding:25px 0;">Sem matchs neste modo no filtro atual.</p>`;

        const somaModo = {};
        top3.forEach(mapa => {
            Object.entries((sMap[real] && sMap[real][mapa]) || {}).forEach(([b, st]) => {
                const atual = somaModo[b] || (somaModo[b] = {picks:0,wins:0});
                atual.picks += st.picks;
                atual.wins += st.wins;
            });
            Object.keys((bMap[real] && bMap[real][mapa]) || {}).forEach(b => {
                if (!somaModo[b]) somaModo[b] = {picks:0,wins:0};
            });
        });
        const totalPicksTop3 = Object.values(somaModo).reduce((acc, x) => acc + x.picks, 0);
        const totalMatchesTop3 = top3.reduce((acc, mapa) => acc + Number((pSetMap[real] || {})[mapa] || (pMap[real] || {})[mapa] || 0), 0);
        const resumoModo = Object.entries(somaModo).sort((a,b) =>
            b[1].picks-a[1].picks ||
            top3.reduce((n,mapa) => n + Number((((bMap[real] || {})[mapa] || {})[b[0]]) || 0), 0) -
            top3.reduce((n,mapa) => n + Number((((bMap[real] || {})[mapa] || {})[a[0]]) || 0), 0)
        ).slice(0,20);
        const resumoModoHtml = resumoModo.length
            ? `<section class="meta-mode-summary"><h3>GERAL DO MODO · SOMA DOS 3 MAPAS MAIS JOGADOS</h3><div class="meta-mode-summary-table"><table class="excel-table"><thead><tr><th>BRAWLER</th><th>P</th><th>PR%</th><th>W</th><th>WR%</th><th>B</th><th>BR%</th></tr></thead><tbody>${resumoModo.map(([b,st]) => {
                const bansTop3 = top3.reduce((n,mapa) => n + Number((((bMap[real] || {})[mapa] || {})[b]) || 0), 0);
                const banGamesTop3 = top3.reduce((n,mapa) => n + Number(((((jBByBrawlerMap[real] || {})[mapa] || {})[b] || new Set()).size) || 0), 0);
                const banRateTop3 = totalMatchesTop3 ? (banGamesTop3 / totalMatchesTop3 * 100) : 0;
                const winRateTop3 = st.picks ? (st.wins / st.picks * 100) : 0;
                const winRateColorTop3 = corWinRateMeta(winRateTop3);
                return `<tr><td><img src="brawlers/${formatImg(b)}.png" alt="" onerror="this.style.display='none'"> ${b}</td><td>${st.picks}</td><td>${(totalPicksTop3 ? st.picks/totalPicksTop3*100 : 0).toFixed(1)}%</td><td>${st.wins}</td><td class="meta-winrate-cell" style="color:${winRateColorTop3};font-weight:900">${winRateTop3.toFixed(1)}%</td><td>${bansTop3}</td><td>${banRateTop3.toFixed(1)}%</td></tr>`;
            }).join('')}</tbody></table></div></section>`
            : '';
        html += `<div class="modo-card" onclick="toggleModoMeta('${cleanMode}')"><img src="element/modes/${cleanMode}.png" style="width:40px; margin-right:15px;" onerror="fallbackImagem(this,'element/modes/default.png')">${nome}</div><div id="modo-content-${cleanMode}" class="modo-section" style="display:none; padding:15px;"><div class="mapa-content" style="display:grid; grid-template-columns:repeat(3, minmax(300px, 1fr)); gap:15px; align-items:start;">${conteudoMapa}</div>${resumoModoHtml}</div>`;
    });

    let bAllVal = Object.entries(sAll).filter(x => x[1].picks >= samplePicks);
    Object.keys(bAll).forEach(brawler => {
        if (!bAllVal.some(item => item[0] === brawler)) bAllVal.push([brawler, {picks:0,wins:0}]);
    });
    bAllVal.sort((a,b) => b[1].picks - a[1].picks || (bAll[b[0]] || 0) - (bAll[a[0]] || 0));
    // PR% = picks do brawler / soma dos picks de TODOS os brawlers desta mesma tabela (ALL MAPS), respeitando os filtros ativos
    let totalPicksAllMaps = Object.values(sAll).reduce((acc, x) => acc + x.picks, 0);
    if (bAllVal.length > 0) {
        html += `<div class="modo-card" style="margin-top:40px; border-color:var(--winrate-color); color:var(--winrate-color);" onclick="toggleModoMeta('allmaps')">ALL MAPS (GERAL)</div><div id="modo-content-allmaps" class="modo-section" style="display:none; padding:15px;"><div class="mapa-content" style="display:block;">
            <table class="excel-table">
                <thead><tr><th style="text-align:left;">BRAWLER</th><th>P</th><th>PR%</th><th>W</th><th>WR%</th><th style="color:#ff6876;">B</th><th style="color:#ff6876;">BR%</th></tr></thead>
                <tbody>
                    ${bAllVal.map(([b, s]) => {
                        let bc = bAll[b] || 0;
                        let wrValue = s.picks ? (s.wins / s.picks * 100) : 0;
                        let wrColor = corWinRateMeta(wrValue);
                        let banGames = jBByBrawlerAll[b] ? jBByBrawlerAll[b].size : 0;
                        let brPct = tPU > 0 ? ((banGames / tPU) * 100).toFixed(1) : '0.0';
                        let prPct = totalPicksAllMaps > 0 ? ((s.picks/totalPicksAllMaps)*100).toFixed(1) : '0.0';
                        return `<tr>
                            <td style="text-align:left; font-weight:bold; color:var(--winrate-color)"><img src="brawlers/${formatImg(b)}.png" style="width:28px; vertical-align:middle; margin-right:10px; border-radius:4px;" onerror="fallbackImagem(this,'brawlers/default.png')">${b}</td>
                            <td>${s.picks}</td><td style="color:var(--texto-secundario);">${prPct}%</td><td>${s.wins}</td><td class="meta-winrate-cell" style="color:${wrColor};font-weight:900">${wrValue.toFixed(1)}%</td><td style="color:#ff6876;font-weight:bold;">${bc}</td><td style="color:#ff6876; font-weight:bold;">${brPct}%</td>
                        </tr>`;
                    }).join('')}
                </tbody>
            </table></div></div>`;
    }
   if (container) {
        container.innerHTML = html || `<p style="padding:20px; text-align:center;">Nenhum dado encontrado para os filtros atuais na ${_REGIAO}.</p>`;

    }

    tornarTabelasOrdenaveis();
}

// ==========================================
// 6. TELA BRAWLERS
// ==========================================
function renderizarSidebarBrawlers() {
    let pickCounts = {};
    dadosFiltrados.forEach(r => { let b = (r.pick||'').trim().toUpperCase(); if(b && b !== 'BUZZ LIGHTYEAR' && b !== 'BUZZLIGHTYEAR') pickCounts[b] = (pickCounts[b] || 0) + 1; });
    listaBrawlers = Object.keys(pickCounts).filter(b => pickCounts[b] >= 1).sort();

    const sidebar = document.getElementById('lista-brawlers-sidebar');
    if(sidebar) {
        sidebar.innerHTML = '';
        listaBrawlers.forEach(b => {
            let div = document.createElement('div'); div.className = 'sidebar-item';
            div.innerHTML = `<img class="bsc-pin-image" data-brawler="${b}" src="${urlPinBrawler(b)}" style="width:30px; height:30px; object-fit:contain; border-radius:6px;" alt="PIN ${b}" onerror="this.onerror=null;this.src='brawlers/default.png'"> <span>${b}</span>`;
            div.onclick = () => {
                document.querySelectorAll('#lista-brawlers-sidebar .sidebar-item').forEach(i => i.classList.remove('active'));
                div.classList.add('active');
                brawlerSelecionado = b;
                const painel = document.getElementById('painel-info-brawler');
                if (painel) painel.innerHTML = '<div class="placeholder-text" style="padding:18px;">Carregando análise de ' + b + '…</div>';
                // Deixa o navegador pintar o estado de carregamento antes do cálculo.
                window.setTimeout(() => {
                    try {
                        renderizarDetalhesBrawler(b);
                    } catch (erro) {
                        console.error('[BRAWLERS] Falha ao abrir ' + b, erro);
                        if (painel) painel.innerHTML = '<div class="placeholder-text" style="padding:18px;">Não foi possível montar esta análise. Os demais painéis continuam disponíveis. Abra o console para ver o erro.</div>';
                    }
                }, 0);
            };
            sidebar.appendChild(div);
        });
    }
}

function filtrarBrawlersSidebar() {
    const termo = document.getElementById('search-brawler-sidebar').value.toLowerCase();
    const items = document.getElementById('lista-brawlers-sidebar').children;
    Array.from(items).forEach(item => { item.style.display = item.querySelector('span').innerText.toLowerCase().includes(termo) ? 'flex' : 'none'; });
}

// Índice de confrontos reutilizável: construído uma vez por conjunto de filtros.
function obterConfrontosBrawler(brawler) {
    if (!Array.isArray(dadosFiltrados)) return [];
    const alvo = String(brawler || '').trim().toUpperCase();
    let cache = window.__BSC_BRAWLER_MATCHUP_INDEX;
    if (!cache || cache.source !== dadosFiltrados) {
        cache = { source: dadosFiltrados, index: new Map() };
        window.__BSC_BRAWLER_MATCHUP_INDEX = cache;
    }
    if (cache.index.has(alvo)) return cache.index.get(alvo);

    // Primeiro descobre apenas os IDs de partidas em que o Brawler foi escolhido.
    const idsAlvo = new Set();
    for (const row of dadosFiltrados) {
        if (String(row.pick || '').trim().toUpperCase() !== alvo) continue;
        const id = String(row.id_partida || '');
        if (id) idsAlvo.add(id);
    }
    if (!idsAlvo.size) {
        cache.index.set(alvo, []);
        return [];
    }

    // Só monta os lados dessas partidas; não cria milhares de Maps/Sets para o
    // restante do histórico. Isso evita o pico de memória que congelava a tela.
    const jogos = new Map();
    for (const row of dadosFiltrados) {
        const id = String(row.id_partida || '');
        if (!idsAlvo.has(id)) continue;
        const team = String(row.id_time || '');
        const pick = String(row.pick || '').trim().toUpperCase();
        if (!team || !pick) continue;
        let teams = jogos.get(id);
        if (!teams) { teams = new Map(); jogos.set(id, teams); }
        let side = teams.get(team);
        if (!side) { side = { picks: new Set(), win: parseInt(row.win, 10) === 1 }; teams.set(team, side); }
        side.picks.add(pick);
    }

    const confrontos = [];
    jogos.forEach(teams => {
        const sides = Array.from(teams.values());
        if (sides.length !== 2) return;
        sides.forEach((own, sideIndex) => {
            if (!own.picks.has(alvo)) return;
            const enemy = sides[1 - sideIndex];
            confrontos.push({
                won: own.win,
                teammates: Array.from(own.picks).filter(name => name !== alvo),
                enemies: Array.from(enemy.picks)
            });
        });
    });
    cache.index.set(alvo, confrontos);
    return confrontos;
}

function renderizarDetalhesBrawler(brawler) {
    const painel = document.getElementById('painel-info-brawler');
    if (!painel) return;
    if (cacheDetalhesBrawlerFonte !== dadosFiltrados || cacheDetalhesBrawlerBansFonte !== dadosBansFiltrados) {
        cacheDetalhesBrawlerFonte = dadosFiltrados;
        cacheDetalhesBrawlerBansFonte = dadosBansFiltrados;
        cacheDetalhesBrawlerHtml.clear();
    }
    if (cacheDetalhesBrawlerHtml.has(brawler)) {
        painel.innerHTML = cacheDetalhesBrawlerHtml.get(brawler);
        if (window.BSC_ASSETS) window.BSC_ASSETS.decorar(painel);
        return;
    }
    const requestId = (window.__BSC_BRAWLER_DETAIL_REQUEST || 0) + 1;
    window.__BSC_BRAWLER_DETAIL_REQUEST = requestId;
    painel.innerHTML = '<div class="placeholder-text" style="padding:18px;">Preparando análise de ' + brawler + '…</div>';
    const api = window.BSC_ANALYSIS_API;
    if (!api || typeof api.getBrawlerAnalysis !== 'function') {
        painel.innerHTML = '<div class="placeholder-text">A API analítica ainda está inicializando. Tente novamente em instantes.</div>';
        return;
    }
    const esc = value => String(value == null ? '' : value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
    // Ícone PIN reutilizado nos confrontos e nas combinações de sinergia.
    const brawlerPin = (name, sizeClass) => {
        let pinUrl = '';
        try {
            pinUrl = window.BSC_ASSETS && typeof window.BSC_ASSETS.pin === 'function'
                ? window.BSC_ASSETS.pin(name)
                : '';
        } catch (_) {}
        return '<img class="bsc-pin-image bsc-example-brawler-pin ' + (sizeClass || '') +
            '" data-brawler="' + esc(name) + '" src="' + esc(pinUrl || 'brawlers/default.png') +
            '" alt="' + esc(name) + '" title="' + esc(name) +
            '" loading="lazy" onerror="this.onerror=null;this.src=&quot;brawlers/default.png&quot;">';
    };
    function renderCounter(item, positive) {
        const photoAvatar = player => {
            const tag = String(player && player.tag || '').trim().toUpperCase();
            const rowName = String(player && player.name || '').trim();
            let photo = null;
            try { photo = window.BSC_PLAYER_PHOTO_FOR && window.BSC_PLAYER_PHOTO_FOR(tag, rowName); } catch (_) {}
            const name = rowName && rowName !== tag ? rowName : String(photo && photo.name || rowName || tag || 'Player');
            const initial = esc((name.trim().charAt(0) || '?').toUpperCase());
            const image = photo && photo.image
                ? '<img src="' + esc(String(photo.image).replace(/["<>]/g, '')) + '" alt="' + esc(name) + '" title="' + esc(photo.credit || 'Foto de jogador') + '" loading="lazy" onload="var f=this.nextElementSibling;if(f)f.remove()" onerror="this.style.display=\'none\';this.nextElementSibling.style.display=\'grid\';var f=this.nextElementSibling;f.setAttribute(\'data-bsc-remote-photo-tag\',\''+esc(tag)+'\');f.setAttribute(\'data-bsc-remote-photo-name\',\''+esc(name)+'\');if(window.BSC_HYDRATE_PLAYER_PHOTOS)window.BSC_HYDRATE_PLAYER_PHOTOS(this.parentNode,true)">' 
                : '';
            const remoteAttrs = image ? '' : ' data-bsc-remote-photo-tag="' + esc(tag) + '" data-bsc-remote-photo-name="' + esc(name) + '"';
            const avatar = '<span class="bsc-brawler-example-player">' + image +
                '<i class="bsc-player-avatar-fallback bsc-player-avatar-pending"' + (image ? ' style="display:none"' : '') + remoteAttrs + '>' + initial + '</i><small>' + esc(name) + '</small></span>';
            return photo && photo.source && !photo.image
                ? '<a class="bsc-brawler-example-player-source" href="' + esc(photo.source) + '" target="_blank" rel="noopener noreferrer" title="Ver perfil e foto na Liquipedia">' + avatar + '</a>'
                : avatar;
        };
        const sideMarkup = (name, id, players) => {
            const safeId = String(id || '').replace(/[^a-z0-9_-]/gi, '');
            const logo = '<img class="bsc-brawler-example-team-logo" src="element/teams/' + safeId.toLowerCase() + '.png" alt="" loading="lazy" onerror="this.onerror=null;this.src=\'element/teams/unknow.png\'">';
            const roster = (players || []).slice(0, 3).map(photoAvatar).join('');
            return '<div class="bsc-brawler-example-side">' + logo + '<strong>' + esc(name || 'Equipe não identificada') + '</strong>' +
                '<div class="bsc-brawler-example-roster">' + (roster || '<small>Players não identificados</small>') + '</div></div>';
        };
        const exemplosUnicos = [];
        const idsExemplos = new Set();
        (item.examples || []).forEach(ex => {
            const idExemplo = String(ex && (ex.seriesId || ex.id) || '');
            if (ex && ex.seriesCompleted !== false && idExemplo && !idsExemplos.has(idExemplo) && exemplosUnicos.length < 6) {
                idsExemplos.add(idExemplo);
                exemplosUnicos.push(ex);
            }
        });
        const examples = exemplosUnicos.map(ex => {
            const modeImage = (() => {
                try { if (window.BSC_ASSETS && typeof window.BSC_ASSETS.modoUrl === 'function') return window.BSC_ASSETS.modoUrl(ex.mode); } catch (_) {}
                return 'element/modes/' + formatImg(ex.mode) + '.png';
            })();
            const brawlerCluster = (primary, picks, sideClass) => {
                const extras = (picks || []).filter(name => formatImg(name) !== formatImg(primary)).slice(0, 2);
                return '<span class="bsc-brawler-icon-cluster ' + sideClass + '">' +
                    (sideClass === 'is-left'
                        ? '<span class="bsc-brawler-icon-extras">' + extras.map(name => brawlerPin(name, 'is-teammate')).join('') + '</span>' + brawlerPin(primary, 'is-primary')
                        : brawlerPin(primary, 'is-primary') + '<span class="bsc-brawler-icon-extras">' + extras.map(name => brawlerPin(name, 'is-teammate')).join('') + '</span>') +
                    '</span>';
            };
            const ownPicks = Array.isArray(ex.ownPicks) ? ex.ownPicks : [brawler];
            const enemyPicks = Array.isArray(ex.enemyPicks) ? ex.enemyPicks : [item.name];
            const totalGames = Number(ex.seriesGames || ex.seriesSets || 1);
            const gameId = String(ex.id || '').trim();
            const gameLabel = gameId.length > 18 ? gameId.slice(0, 18) + '…' : (gameId || 'ID indisponível');
            const seriesLabel = 'GAME ' + gameLabel + ' · SETS ' + totalGames + ' · SÉRIE ' + (ex.seriesScore || 'PLACAR INDISPONÍVEL');
            const buildIcons = (() => {
                const classApi = window.BSC_BRAWLER_CLASS;
                if (!classApi || typeof classApi.abilityIconMarkup !== 'function') return '';
                return '<span class="bsc-brawler-example-build-icons">' +
                    (ex.gadget ? classApi.abilityIconMarkup(brawler, ex.gadget, 'gadget', 'bsc-brawler-example-build-icon') : '') +
                    (ex.starPower ? classApi.abilityIconMarkup(brawler, ex.starPower, 'starPower', 'bsc-brawler-example-build-icon') : '') +
                    '</span>';
            })();
            const versus = '<div class="bsc-brawler-example-vs">' +
                '<b class="bsc-brawler-example-result ' + (ex.result === 'Vitória' ? 'is-win' : 'is-loss') + '">' + esc(ex.result || 'Resultado indisponível') + '</b>' + buildIcons +
                '<small class="bsc-brawler-example-series" title="' + esc(gameId) + '">' + esc(seriesLabel) + '</small>' +
                '<div class="bsc-brawler-example-versus-icons">' +
                brawlerCluster(brawler, ownPicks, 'is-left') + '<b>VS</b>' +
                brawlerCluster(item.name, enemyPicks, 'is-right') + '</div>' +
                '<small class="bsc-brawler-example-date">' + esc(ex.date || 'Data indisponível') + '</small></div>';
            return '<article class="bsc-brawler-example" style="--bsc-example-map-image:url(element/maps/'+formatImg(ex.map)+'.png)">' +
                '<header class="bsc-brawler-example-meta"><span><img src="' + esc(modeImage) + '" alt="" loading="lazy" onerror="this.style.visibility=\'hidden\'">' + esc(ex.mode || 'Modo não informado') +
                '</span><span>' + esc(ex.map || 'Mapa não informado') + '</span></header>' +
                '<div class="bsc-brawler-example-sides">' +
                sideMarkup(ex.team, ex.teamId, ex.teamPlayers) + versus +
                sideMarkup(ex.opponent, ex.opponentId, ex.opponentPlayers) + '</div>' +
                '</article>';
        }).join('');
        return '<article class="bsc-brawler-counter-row ' + (positive ? 'is-positive' : 'is-negative') + '">' +
            '<div class="bsc-brawler-counter-main">' + brawlerPin(item.name, 'is-counter-row-icon') +
            '<strong>' + esc(item.name) + '</strong><span>' + item.matches + ' jogos</span><b>' + item.winRate.toFixed(1) + '% WR</b></div>' +
            '<details><summary>Ver até 6 partidas de exemplo</summary><div class="bsc-brawler-counter-examples">' +
            (examples || '<span>Sem exemplos disponíveis.</span>') + '</div></details></article>';
    }
    // Os detalhes respeitam os mesmos filtros da página BRAWLERS: região, período,
    // time, jogador, tipo, modo, mapa e partida. Mantém a região fixa da página.
    const activeFilters = window.FILTROS_AVANCADOS || {};
    const analysisOptions = { filtered: false, region: String(_REGIAO || 'ALL').toUpperCase() };
    if (activeFilters.time) analysisOptions.team = activeFilters.time;
    if (activeFilters.player) analysisOptions.player = activeFilters.player;
    if (activeFilters.inicio) analysisOptions.from = activeFilters.inicio;
    if (activeFilters.fim) analysisOptions.to = activeFilters.fim;
    if (activeFilters.data) { analysisOptions.from = activeFilters.data; analysisOptions.to = activeFilters.data; }
    if (activeFilters.tipo && String(activeFilters.tipo).toLowerCase() !== 'todos') analysisOptions.type = activeFilters.tipo;
    if (activeFilters.modo || activeFilters.mode) analysisOptions.mode = activeFilters.modo || activeFilters.mode;
    if (activeFilters.mapa || activeFilters.map) analysisOptions.map = activeFilters.mapa || activeFilters.map;
    if (activeFilters.game) analysisOptions.game = activeFilters.game;
    const calculoDetalhes = Promise.resolve().then(() => api.getBrawlerAnalysis(brawler, analysisOptions)).catch(erroFiltrado => {
        console.warn('[BRAWLERS] Falha no recorte filtrado; tentando o histórico bruto da região:', erroFiltrado);
        return api.getBrawlerAnalysis(brawler, Object.assign({}, analysisOptions, { filtered: false, region: String(_REGIAO || 'ALL').toUpperCase() }));
    });
    calculoDetalhes.then(data => {
        if (requestId !== window.__BSC_BRAWLER_DETAIL_REQUEST || !painel.isConnected) return;
        if (!data || !data.totalPicks) {
            painel.innerHTML = '<div class="placeholder-text">Nenhuma partida encontrada para este Brawler com os filtros atuais.</div>';
            return;
        }
        const synergies = (data.synergiesTop || []).map(x =>
            '<article class="bsc-brawler-synergy-card">' +
            '<div class="bsc-brawler-synergy-pair">' + brawlerPin(brawler, 'is-primary') +
            '<b>+</b>' + brawlerPin(x.name, 'is-teammate') + '</div>' +
            '<strong>' + esc(x.name) + '</strong><span>' + x.matches + ' jogos juntos</span><b>' + x.winRate.toFixed(1) + '% WR</b></article>'
        ).join('') || '<p class="bsc-analysis-empty">Sem dados suficientes de sinergia.</p>';
        const playerLeaderCards = (items, label) => (items || []).map(player => {
            let avatar = '';
            try { avatar = window.BSC_PLAYER_AVATAR ? window.BSC_PLAYER_AVATAR(player.tag, player.name) : ''; } catch (_) {}
            return '<article class="bsc-brawler-player-leader">' + avatar +
                '<span><strong>' + esc(player.name) + '</strong><small>' + player.picks + ' picks · ' + player.wins + ' vitórias</small></span>' +
                '<b>' + player.winRate.toFixed(1) + '% WR</b></article>';
        }).join('') || '<p class="bsc-analysis-empty">Sem jogadores com dados suficientes.</p>';
        const playerLeaders = '<section class="bsc-brawler-detail-section"><h3>JOGADORES DE DESTAQUE</h3>' +
            '<div class="bsc-brawler-player-leaders-grid"><div><h4>MELHOR DESEMPENHO (mín. 5 picks)</h4>' +
            playerLeaderCards(data.bestPlayers, 'wr') + '</div><div><h4>MAIS UTILIZARAM</h4>' +
            playerLeaderCards(data.mostUsedPlayers, 'picks') + '</div></div></section>';
        const performance = data.performance || {};
        const performanceValue = value => value === null || value === undefined || !Number.isFinite(Number(value))
            ? '—' : Number(value).toLocaleString('pt-BR', { maximumFractionDigits: 2 });
        const sampleText = count => Number(count) > 0
            ? Number(count).toLocaleString('pt-BR') + ' games com relatório'
            : 'Sem relatório disponível';
        const metricCard = (label, value, samples, suffix, accent) =>
            '<article class="bsc-brawler-metric-card ' + (accent || '') + '">' +
              '<span>' + esc(label) + '</span><strong>' + performanceValue(value) + (suffix || '') + '</strong>' +
              '<small>' + sampleText(samples) + '</small></article>';
        const summaryHtml = '<section class="bsc-brawler-summary-grid">' +
            '<article><small>GAMES</small><strong>' + Number(data.totalGames || 0).toLocaleString('pt-BR') + '</strong></article>' +
            '<article><small>PICK RATE</small><strong>' + Number(data.pickRate || 0).toFixed(1) + '%</strong></article>' +
            '<article><small>WIN RATE</small><strong>' + Number(data.winRate || 0).toFixed(1) + '%</strong></article>' +
            '<article class="is-highlight"><small>WR AJUSTADO</small><strong>' + performanceValue(data.adjustedWinRate) + (data.adjustedWinRate == null ? '' : '%') + '</strong><em title="Estimativa suavizada com prior de 20 picks a 50%">amostra suavizada</em></article>' +
            '<article><small>BAN RATE</small><strong>' + Number(data.banRate || 0).toFixed(1) + '%</strong></article>' +
            '<article><small>BANS</small><strong>' + Number(data.bans || 0).toLocaleString('pt-BR') + '</strong></article>' +
            '</section>';
        const performanceHtml = '<section class="bsc-brawler-detail-section bsc-brawler-performance-section">' +
            '<header class="bsc-brawler-section-head"><div><h3>IMPACTO EM PARTIDA</h3><p>Médias individuais dos relatórios competitivos disponíveis.</p></div>' +
            '<span class="bsc-brawler-data-source">MATCHERINO REPORTS</span></header>' +
            '<div class="bsc-brawler-performance-grid">' +
            metricCard('KILLS', performance.avgKills, performance.killsSamples, '') +
            metricCard('DEATHS', performance.avgDeaths, performance.deathsSamples, '') +
            metricCard('K/D RATIO', performance.kdRatio, performance.kdSamples, '', 'is-accent') +
            metricCard('DANO CAUSADO', performance.avgDamage, performance.damageSamples, '') +
            metricCard('DPS', performance.avgDps, performance.dpsSamples, '') +
            metricCard('CURA', performance.avgHealing, performance.healingSamples, '') +
            metricCard('DANO RECEBIDO', performance.avgDamageReceived, performance.damageReceivedSamples, '') +
            '</div><p class="bsc-brawler-performance-note">Cada indicador mostra sua própria quantidade de games com dados. O DPS usa o valor publicado ou, quando ausente, dano dividido pela duração.</p></section>';

        const mainModeOrder=['brawlball','gemgrab','hotzone','heist','bounty','knockout'];
        const normalizedMode=value=>String(value||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]/g,'').replace('brawlballv2','brawlball');
        const modeRows = (data.modeStats || []).filter(item=>mainModeOrder.indexOf(normalizedMode(item.mode))>=0)
          .sort((a,b)=>(Number(b.games||0)+Number(b.matcherinoGames||0))-(Number(a.games||0)+Number(a.matcherinoGames||0)))
          .slice(0,6).map(item => {
            const localGames = Number(item.games || 0), matcherinoGames = Number(item.matcherinoGames || 0);
            const totalGames = localGames + matcherinoGames;
            const matcherinoWr = item.matcherinoWinRate == null ? '' :
                ' · ' + Number(item.matcherinoWinRate).toFixed(1) + '% Matcherino WR';
            const stats = [
                item.avgKills != null ? 'K ' + Number(item.avgKills).toFixed(1) : '',
                item.avgDeaths != null ? 'D ' + Number(item.avgDeaths).toFixed(1) : '',
                item.avgKd != null ? 'K/D ' + Number(item.avgKd).toFixed(2) : '',
                item.avgDamage != null ? 'Dano ' + Number(item.avgDamage).toFixed(0) : '',
                item.avgDps != null ? 'DPS ' + Number(item.avgDps).toFixed(0) : '',
                item.avgHealing != null ? 'Cura ' + Number(item.avgHealing).toFixed(0) : ''
            ].filter(Boolean).join(' · ');
            const primaryWr = Number(item.winRate || 0).toFixed(1) + '% histórico WR';
            const modeIcon = (() => {
                try { if (window.BSC_ASSETS && typeof window.BSC_ASSETS.modoUrl === 'function') return window.BSC_ASSETS.modoUrl(item.mode); } catch (_) {}
                return 'element/modes/' + formatImg(item.mode) + '.png';
            })();
            return '<article class="bsc-brawler-mode-card">' +
                '<div class="bsc-brawler-mode-card-head bsc-brawler-mode-card-head-context"><span class="bsc-brawler-mode-context"><img src="' + esc(modeIcon) + '" alt="" loading="lazy" onerror="this.style.visibility=\'hidden\'"><strong>' + esc(item.mode) + '</strong>' +
                (item.mainMap ? '<em>' + esc(item.mainMap) + '</em>' : '') + '</span><b>' + esc(primaryWr) + '</b></div>' +
                '<div class="bsc-brawler-mode-bar"><i style="width:' + Math.max(0, Math.min(100, Number(item.winRate || 0))).toFixed(1) + '%"></i></div>' +
                '<div class="bsc-brawler-mode-card-meta"><span>' + totalGames.toLocaleString('pt-BR') + ' games analisados</span>' +
                (item.mainMap ? '<small>Mapa mais usado: ' + esc(item.mainMap) + '</small>' : '') + '</div>' +
                '<p>' + esc(stats || 'Sem relatório individual para este modo.') + '</p>' +
                (matcherinoGames ? '<small class="bsc-brawler-mode-source">' + matcherinoGames.toLocaleString('pt-BR') +
                  ' games Matcherino' + matcherinoWr + '</small>' : '') + '</article>';
        }).join('') || '<p class="bsc-analysis-empty">Sem dados de modo neste recorte.</p>';
        const modeHtml = '<section class="bsc-brawler-detail-section"><header class="bsc-brawler-section-head"><div><h3>DESEMPENHO POR MODO</h3><p>Os seis modos competitivos principais, ordenados por volume de partidas.</p></div></header>' +
            '<div class="bsc-brawler-mode-grid">' + modeRows + '</div></section>';

        const typeRows = (data.typeStats || []).filter(item => String(item.type || '').toLowerCase() !== 'unknown').map(item => {
            const raw = String(item.type || '').toLowerCase();
            const label = raw.indexOf('scrim') >= 0 ? 'SCRIMS' : (raw.indexOf('tourn') >= 0 || raw.indexOf('matcherino') >= 0 ? 'TORNEIOS' : String(item.type).toUpperCase());
            return '<article class="bsc-brawler-breakdown-row"><span>' + esc(label) + '</span><b>' +
                Number(item.winRate || 0).toFixed(1) + '% WR</b><small>' + Number(item.games || 0) + ' games</small></article>';
        }).join('');
        const typeHtml = typeRows ? '<section class="bsc-brawler-detail-section"><header class="bsc-brawler-section-head"><div><h3>SCRIMS VS TORNEIOS</h3><p>Compare o rendimento conforme a origem das partidas registradas.</p></div></header>' +
            '<div class="bsc-brawler-breakdown-grid">' + typeRows + '</div></section>' : '';

        const compositionCards = (data.topCompositions || []).map(item => {
            let modeIcon='element/modes/'+formatImg(item.mainMode||'')+'.png';
            try{if(window.BSC_ASSETS&&typeof window.BSC_ASSETS.modoUrl==='function')modeIcon=window.BSC_ASSETS.modoUrl(item.mainMode)||modeIcon;}catch(_){}
            return '<article class="bsc-brawler-composition-card"><div class="bsc-brawler-composition-pins">' +
            (item.brawlers || []).slice(0, 3).map(name => brawlerPin(name, 'is-teammate')).join('') +
            '</div><strong>' + (item.brawlers || []).map(esc).join(' + ') + '</strong>' +
            '<div class="bsc-brawler-composition-context"><span class="bsc-brawler-mode-context">' +
            '<img src="'+esc(modeIcon)+'" alt="" loading="lazy" onerror="this.style.visibility=\'hidden\'">' +
            '<strong>' + esc(item.mainMode || 'Modo não identificado') + '</strong>' +
            (item.mainMap ? '<em>' + esc(item.mainMap) + '</em>' : '') + '</span><small>' + Number(item.mainMapGames || 0) + ' games neste mapa principal</small></div>' +
            '<div><b>' + Number(item.winRate || 0).toFixed(1) + '% WR</b><small>' +
            Number(item.games || 0) + ' games no total</small></div></article>';
        }).join('');
        const compositionHtml = '<section class="bsc-brawler-detail-section"><header class="bsc-brawler-section-head"><div><h3>COMPOSIÇÕES MAIS UTILIZADAS</h3><p>Trios em que este Brawler participou e respectivos resultados.</p></div></header>' +
            (compositionCards ? '<div class="bsc-brawler-composition-grid">' + compositionCards + '</div>' :
                '<p class="bsc-analysis-empty">Ainda não há trios completos com amostra suficiente.</p>') + '</section>';

        const loadouts = data.loadouts || {};
        const abilityIcon = (abilityName, kind) => {
            try {
                const api = window.BSC_BRAWLER_CLASS;
                if (api && typeof api.abilityIconMarkup === 'function') return api.abilityIconMarkup(brawler, abilityName, kind, 'bsc-brawler-loadout-icon');
            } catch (_) {}
            return '';
        };
        const renderLoadoutList = (items, label, kind) => {
            const rows = (items || []).slice(0, 2).map((item, index) => {
                const name = item.name || item.gadget || item.starPower || 'Escolha não identificada';
                const icon = abilityIcon(name, kind);
                return '<article class="bsc-brawler-loadout-row"><span class="bsc-brawler-loadout-rank">' + (index + 1) + '</span>' +
                (icon || '<span class="bsc-brawler-loadout-icon-fallback">◆</span>') +
                '<div><strong>' + esc(name) + '</strong><small>' +
                esc([item.mainMode, item.mainMap].filter(Boolean).join(' · ') || 'Mapa principal indisponível') +
                '</small></div><b>' + Number(item.uses || 0) + ' usos</b><small>' +
                (item.winRate == null ? 'WR indisponível' : Number(item.winRate).toFixed(1) + '% WR · ' + Number(item.resultSamples || 0) + ' games') +
                '</small></article>';
            }).join('');
            return '<div class="bsc-brawler-loadout-column"><h4>' + esc(label) + '</h4>' +
                (rows || '<p class="bsc-analysis-empty">Sem escolhas registradas nas builds ou relatórios Matcherino.</p>') + '</div>';
        };
        const loadoutHtml = '<section class="bsc-brawler-detail-section"><header class="bsc-brawler-section-head"><div><h3>GADGETS E STAR POWERS MAIS UTILIZADOS</h3><p>Top 2 de cada categoria, com mapa e modo de maior utilização.</p></div></header>' +
            '<div class="bsc-brawler-loadout-grid">' +
            renderLoadoutList(loadouts.gadgets, 'GADGETS · TOP 2', 'gadget') +
            renderLoadoutList(loadouts.starPowers, 'STAR POWERS · TOP 2', 'starPower') +
            '</div><p class="bsc-brawler-performance-note">Ícones obtidos do catálogo externo BrawlAPI/Brawlify; escolhas sem correspondência no catálogo mantêm apenas o nome.</p></section>';
        const compactLoadoutList = (items,label,kind) => {
            const list=(items||[]).slice(0,3),total=(items||[]).reduce((sum,item)=>sum+(Number(item.uses)||0),0);
            return '<div class="bsc-brawler-build-summary-group"><h4>'+esc(label)+'</h4>'+
             (list.length?list.map(item=>{
              const icon=abilityIcon(item.name,kind),share=total?Number(item.uses||0)/total*100:0;
              return '<div class="bsc-brawler-build-summary-row">'+(icon||'<span class="bsc-brawler-loadout-icon-fallback">◆</span>')+
               '<span><b>'+esc(item.name)+'</b><small>'+Number(item.uses||0).toLocaleString('pt-BR')+' usos</small></span>'+
               '<strong>'+share.toFixed(1)+'%</strong></div>';
             }).join(''):'<small class="bsc-analysis-empty">Sem dados de uso.</small>')+'</div>';
        };
        const buildSummaryHtml='<aside class="bsc-brawler-build-summary"><header><h3>BUILDS MAIS UTILIZADAS</h3><small>Uso relativo entre as escolhas registradas</small></header>'+
          compactLoadoutList(loadouts.gadgets,'GADGETS','gadget')+
          compactLoadoutList(loadouts.starPowers,'STAR POWERS','starPower')+'</aside>';
        const topSummaryHtml='<div class="bsc-brawler-top-summary-layout"><div class="bsc-brawler-top-summary-main">'+summaryHtml+'</div>'+buildSummaryHtml+'</div>';

        painel.innerHTML =
            '<header class="bsc-brawler-detail-head"><img src="brawlers/' + formatImg(brawler) + '.png" class="brawler-large-avatar" alt="" onerror="fallbackImagem(this,\'brawlers/default.png\')"><div><span class="bsc-analysis-eyebrow">BRAWLER INTELLIGENCE</span><h2>' + esc(brawler) + '</h2><p><b>' +
            Number(data.totalPicks || 0).toLocaleString('pt-BR') + '</b> picks · <b>' + Number(data.wins || 0).toLocaleString('pt-BR') +
            '</b> vitórias · <strong>' + Number(data.winRate || 0).toFixed(1) + '% WR</strong></p></div></header>' +
            topSummaryHtml + performanceHtml + modeHtml + typeHtml +
            playerLeaders +
            '<section class="bsc-brawler-detail-section"><h3>TOP 5 SINERGIAS</h3><div class="bsc-brawler-synergy-grid">' + synergies + '</div></section>' +
            compositionHtml;
        cacheDetalhesBrawlerHtml.set(brawler, painel.innerHTML);
        try { if (window.BSC_ASSETS && typeof window.BSC_ASSETS.decorar === 'function') window.BSC_ASSETS.decorar(painel); }
        catch (decorError) { console.warn('[BRAWLERS] Dados carregados; falha ao decorar imagens:', decorError); }
    }).catch(error => {
        console.error('[BRAWLERS] Falha ao calcular/renderizar detalhes:', error);
        if (requestId === window.__BSC_BRAWLER_DETAIL_REQUEST && painel.isConnected) {
            const motivo = error && error.message ? String(error.message) : 'erro desconhecido';
            painel.innerHTML = '<div class="placeholder-text" style="padding:18px;">Não foi possível carregar os detalhes. <small style="display:block;margin-top:6px;opacity:.7;">' + esc(motivo).slice(0,220) + '</small></div>';
        }
    });
}

// Atualiza os retratos dos exemplos depois de carregar o índice de fotos.
window.addEventListener('bscinfos:player-photos-ready', function () {
    if (!brawlerSelecionado) return;
    if (cacheDetalhesBrawlerHtml && typeof cacheDetalhesBrawlerHtml.clear === 'function') {
        cacheDetalhesBrawlerHtml.clear();
    }
    renderizarDetalhesBrawler(brawlerSelecionado);
});
window.addEventListener('bsc:class-ready', function () {
    if (!brawlerSelecionado) return;
    if (cacheDetalhesBrawlerHtml && typeof cacheDetalhesBrawlerHtml.clear === 'function') {
        cacheDetalhesBrawlerHtml.clear();
    }
    renderizarDetalhesBrawler(brawlerSelecionado);
});

// Reabre os detalhes se a seleção aconteceu antes da chegada da API analítica.
window.addEventListener('bscinfos:analytics-api-ready', function () {
    if (!brawlerSelecionado) return;
    if (cacheDetalhesBrawlerHtml && typeof cacheDetalhesBrawlerHtml.clear === 'function') {
        cacheDetalhesBrawlerHtml.clear();
    }
    renderizarDetalhesBrawler(brawlerSelecionado);
});

// ==========================================
// 7. TELA TIMES
// ==========================================
function renderizarSidebarTimes() {
    const sidebar = document.getElementById('lista-times-sidebar');
    if(!sidebar)return;
    sidebar.innerHTML='';
    const podeVerDesconhecidos = usuarioEhAdmin();
    const timePermitido = t => podeVerDesconhecidos || !ehTimeDesconhecido(t);
    const linhasAtivas=Array.isArray(dadosFiltrados)?dadosFiltrados:[];
    const mapaTimesAtivos=mapaRegioesDosTimes();

    // Uma única passagem pelas partidas constrói o índice usado por todos os times.
    const regioesAtivasPorId=new Map();
    linhasAtivas.forEach(row=>{
        const id=String(row.id_time||'').toUpperCase();
        if(!id)return;
        let regioes=regioesAtivasPorId.get(id);
        if(!regioes){regioes=new Set();regioesAtivasPorId.set(id,regioes);}
        regioesDaLinhaHistorico(row,mapaTimesAtivos).forEach(regiao=>regioes.add(String(regiao).toUpperCase()));
    });
    const idsAtivos=new Set(regioesAtivasPorId.keys());
    const regiaoFiltro=String((FILTROS_AVANCADOS&&FILTROS_AVANCADOS.regiao)||'').toUpperCase();
    const regiaoEscopo=_REGIAO==='ALL'?(regiaoFiltro||'ALL'):_REGIAO;
    const timeEstaAtivoNaRegiao=(id,regiao)=>{
        const regioes=regioesAtivasPorId.get(String(id||'').toUpperCase());
        return !!regioes&&(regioes.has(String(regiao||'').toUpperCase())||regiao==='ALL');
    };
    let timesRegiao={};

    if(regiaoEscopo==='ALL'){
        for(let reg in CONFIGURACAO_MANUAL_TIMES){
            for(let tier in CONFIGURACAO_MANUAL_TIMES[reg]){
                if(!timesRegiao[tier])timesRegiao[tier]=[];
                CONFIGURACAO_MANUAL_TIMES[reg][tier].forEach(t=>{
                    const id=String(t.id_time||'').toUpperCase();
                    const regTime=String(t.regiao||reg).toUpperCase();
                    if(idsAtivos.has(id)&&timeEstaAtivoNaRegiao(id,regTime)&&timePermitido(t)&&
                       !timesRegiao[tier].some(e=>String(e.id_time).toUpperCase()===id&&String(e._regiao||e.regiao||'').toUpperCase()===regTime)){
                        timesRegiao[tier].push(Object.assign({},t,{_regiao:regTime}));
                    }
                });
            }
        }
    }else{
        const origem=CONFIGURACAO_MANUAL_TIMES[regiaoEscopo]||{};
        for(let tier in origem){
            const lista=(origem[tier]||[]).filter(t=>{
                const id=String(t.id_time||'').toUpperCase();
                return idsAtivos.has(id)&&timeEstaAtivoNaRegiao(id,regiaoEscopo)&&timePermitido(t);
            });
            if(lista.length)timesRegiao[tier]=lista.map(t=>Object.assign({},t,{_regiao:regiaoEscopo}));
        }
    }

    let totalTimes=0, selecionadoVisivel=false;
    for(let tier in timesRegiao){
        if(!timesRegiao[tier].length)continue;
        const header=document.createElement('div');header.className='sidebar-header';header.innerText=tier;sidebar.appendChild(header);
        timesRegiao[tier].forEach(t=>{
            totalTimes++;
            const id=String(t.id_time||'').toUpperCase(), region=String(t._regiao||t.regiao||regiaoEscopo).toUpperCase();
            if(timeSelecionado&&
               String(timeSelecionado.id_time||'').toUpperCase()===id&&
               String(timeSelecionado._regiao||timeSelecionado.regiao||region).toUpperCase()===region){
                timeSelecionado=t;
                selecionadoVisivel=true;
            }
            const div=document.createElement('div');div.className='sidebar-item';
            div.innerHTML=`<img src="${teamLogoUrl(t.id_time)}" style="width:24px;height:24px;object-fit:contain;border-radius:4px;" onerror="${teamLogoOnError(t.id_time)}"> <span style="font-weight:bold;">${t.nome_time}</span>`;
            if(timeSelecionado===t)div.classList.add('active');
            div.onclick=()=>{
                document.querySelectorAll('#lista-times-sidebar .sidebar-item').forEach(i=>i.classList.remove('active'));
                div.classList.add('active');timeSelecionado=t;renderizarDetalhesTime(t);
            };
            sidebar.appendChild(div);
        });
    }
    if(!totalTimes)sidebar.innerHTML='<p style="padding:16px;color:var(--texto-secundario);font-size:12px;">Nenhum time nos filtros atuais.</p>';
    if(timeSelecionado&&!selecionadoVisivel){
        timeSelecionado=null;
        const painel=document.getElementById('painel-info-time');
        if(painel)painel.innerHTML='<div class="placeholder-text" style="color:var(--texto-secundario);text-align:center;">Selecione um time para ver os dados.</div>';
    }
}

function urlPinBrawler(nome) {
    try {
        if (window.BSC_ASSETS && typeof window.BSC_ASSETS.pin === 'function') {
            const url = window.BSC_ASSETS.pin(nome);
            if (url) return url;
        }
        if (window.BSC_BRAWLER_CLASS && typeof window.BSC_BRAWLER_CLASS.pin === 'function') {
            const url = window.BSC_BRAWLER_CLASS.pin(nome);
            if (url) return url;
        }
    } catch (e) {}
    return 'brawlers/' + formatImg(nome) + '.png';
}

function renderizarDetalhesTime(time) {
    const painel = document.getElementById('painel-info-time');
    if (ehTimeDesconhecido(time) && !usuarioEhAdmin()) {
        timeSelecionado = null;
        if (painel) painel.innerHTML = '<div class="placeholder-text">Time não disponível.</div>';
        return;
    }
    if(painel){
        painel.dataset.bscTeamId=String(time&&time.id_time||'');
        const teamAnalyticsApi=window.BSC_ANALYSIS_API;
        const currentTeamId=String(time&&time.id_time||'');
        if(teamAnalyticsApi&&typeof teamAnalyticsApi.getMatcherinoTeamBans==='function'&&
           (!Array.isArray(window.BSC_MATCHERINO_TEAM_BANS)||!window.BSC_MATCHERINO_TEAM_BANS.length)&&
           !window.__BSC_TEAM_BANS_RETRY){
            window.__BSC_TEAM_BANS_RETRY=teamAnalyticsApi.getMatcherinoTeamBans({
                region:String(time&&time._regiao||_REGIAO||'ALL').toUpperCase()
            }).then(function(){
                if(painel.isConnected&&painel.dataset.bscTeamId===currentTeamId)renderizarDetalhesTime(time);
            }).catch(function(error){
                window.__BSC_TEAM_BANS_RETRY=null;
                console.warn('[BSC TEAM] Não foi possível recarregar os bans Matcherino:',error);
            });
        }
        const classApi=window.BSC_BRAWLER_CLASS;
        if(classApi&&typeof classApi.load==='function'&&typeof classApi.brawlers==='function'&&!classApi.brawlers().length&&!painel.dataset.bscTeamClassLoadRequested){
            painel.dataset.bscTeamClassLoadRequested='1';
            classApi.load().then(function(ok){
                const currentTime=(typeof timeSelecionado!=='undefined'&&timeSelecionado)?timeSelecionado:time;
                if(ok&&classApi.brawlers().length&&painel.dataset.bscTeamId===String(currentTime&&currentTime.id_time||''))renderizarDetalhesTime(currentTime);
            }).catch(function(error){console.warn('[BSC TEAM RADAR] Catálogo de classes indisponível:',error);});
        }
    }
    const mapaRegiaoTime = mapaRegioesDosTimes();
    // O roster e as estatísticas devem usar EXCLUSIVAMENTE as partidas do
    // recorte atual. Um array vazio é um resultado válido dos filtros e não
    // pode provocar fallback para o histórico completo.
    const teamRowsSource = Array.isArray(window.dadosRawFiltradosAvancados)
        ? window.dadosRawFiltradosAvancados
        : [];
    let partidasDoTime = teamRowsSource.filter(r =>
        String(r.id_time || '').toUpperCase() === String(time.id_time || '').toUpperCase() &&
        (!time._regiao || regioesDaLinhaHistorico(r,mapaRegiaoTime).includes(String(time._regiao).toUpperCase()))
    );

    // Inclusive a última partida do jogador-chave respeita o recorte global.
    const teamRowsHistoricoCompleto = teamRowsSource;
    const normalizarTagDataTime = valor => {
        const tag = String(valor || '').trim().toUpperCase();
        if (!tag || tag === 'NAN') return '';
        return tag.startsWith('#') ? tag : '#' + tag;
    };
    const tagJogadorChave = normalizarTagDataTime(
        Array.isArray(time.jogadores) && time.jogadores[0] ? time.jogadores[0].tag : ''
    );
    const linhasJogadorChave = tagJogadorChave
        ? teamRowsHistoricoCompleto.filter(r =>
            normalizarTagDataTime(r.player_tag || r.tag) === tagJogadorChave &&
            (!time._regiao || regioesDaLinhaHistorico(r,mapaRegiaoTime).includes(String(time._regiao).toUpperCase()))
        )
        : [];
    const partidasTimeHistoricoCompleto = teamRowsHistoricoCompleto.filter(r =>
        String(r.id_time || '').toUpperCase() === String(time.id_time || '').toUpperCase() &&
        (!time._regiao || regioesDaLinhaHistorico(r,mapaRegiaoTime).includes(String(time._regiao).toUpperCase()))
    );
    const linhasParaDataUltimaPartida = linhasJogadorChave.length
        ? linhasJogadorChave
        : partidasTimeHistoricoCompleto;
    let logoUrl = teamLogoUrl(time.id_time);

    if (time.id_time.startsWith("UNK")) {
        let tiersDisponiveis = obterTiersDisponiveis();
        if(painel) painel.innerHTML = `<div style="background:var(--bg-cards); padding:30px; border-radius:12px; border:2px dashed var(--accent-purple);">
            <div style="display:flex; align-items:center; gap:15px; margin-bottom:20px;">
                <img src="element/teams/unknow.png" style="width:48px; height:48px; object-fit:contain; border-radius:8px; background:var(--bg-paineis); border:1px solid var(--borda-suave);" onerror="this.style.display='none'">
                <h2 style="color:var(--accent-hover); margin:0;">Cadastrar time desconhecido</h2>
            </div>
            <div class="form-group"><label>ID DO TIME</label><input type="text" id="custom-id" value="${time.id_time}"></div>
            <div class="form-group"><label>NOME</label><input type="text" id="custom-name" value="${time.nome_time}"></div>
            <div class="form-group">
                <label>TIER</label>
                <select id="custom-tier" style="width:100%; padding:8px; background:var(--bg-paineis); color:#fff; border:1px solid var(--borda-suave); border-radius:6px; font-weight:bold;" onchange="document.getElementById('custom-tier-novo-wrap').style.display = this.value === '__NOVO__' ? 'block' : 'none';">
                    ${tiersDisponiveis.map(t => `<option value="${t}">${t}</option>`).join('')}
                    <option value="__NOVO__">+ Criar novo tier...</option>
                </select>
                <div id="custom-tier-novo-wrap" style="display:none; margin-top:8px;">
                    <input type="text" id="custom-tier-novo" placeholder="Novo tier (ex.: TIER C)" style="width:100%;">
                </div>
            </div>
            <h4 style="margin:20px 0 10px; color:#fff;">JOGADORES:</h4>
            <div style="display:flex; gap:10px; margin-bottom:25px;">${time.jogadores.map((j, idx) => `<div style="flex:1; background:var(--bg-paineis); padding:10px; border-radius:6px; border:1px solid var(--borda-suave);"><label style="font-size:11px; color:var(--texto-secundario); display:block; margin-bottom:5px;">${j.tag}</label><input type="text" id="nick-${idx}" value="${j.nick}" style="width:100%; background:transparent; border:none; border-bottom:1px solid var(--borda-destaque); color:#fff; font-weight:bold; outline:none;"></div>`).join('')}</div>
            <button class="btn-register" onclick="registrarTimeCustom('${time.id_time}')">CADASTRAR TIME</button>
            <div id="custom-team-export-box" style="display:none; margin-top:20px;"></div>
        </div>`;
        return;
    }

    const idsPartidasDoTimeNoRecorte = new Set(
        partidasDoTime.map(r => String(r.id_partida || '')).filter(Boolean)
    );
    const timestampsJogadorChave = linhasParaDataUltimaPartida.map(r => parseDateBR(r.data_adicao));
    const ultimoDadoTimestamp = timestampsJogadorChave.length > 0 ? Math.max(...timestampsJogadorChave) : 0;
    const dataFormatadaUltimo = ultimoDadoTimestamp > 0
        ? new Date(ultimoDadoTimestamp).toLocaleDateString('pt-BR', {day: '2-digit', month: '2-digit', year: '2-digit'})
        : 'N/A';

    let timeBrawlers = {};
    partidasDoTime.forEach(r => { let b = (r.pick||'').toUpperCase(); if(b) { timeBrawlers[b] = (timeBrawlers[b] || 0) + 1; } });
    let top10Time = Object.entries(timeBrawlers).sort((a,b) => b[1] - a[1]).slice(0,10);

    const buildTeamClassAnalyticsMarkup = (classRows) => {
        const classApi=window.BSC_BRAWLER_CLASS;
        const catalog=classApi&&typeof classApi.brawlers==='function'?classApi.brawlers():[];
        const names=[...new Set(catalog.map(b=>b&&b.class&&b.class.name).filter(Boolean))].sort();
        if(!names.length)return '';
        const normalizeClass=value=>String(value||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]/g,'');
        const classNameByKey={};names.forEach(name=>classNameByKey[normalizeClass(name)]=name);
        const safe=value=>String(value==null?'':value).replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
        const pinUrl=name=>{try{return typeof urlPinBrawler==='function'?urlPinBrawler(name):'brawlers/'+formatImg(name)+'.png';}catch(_){return 'brawlers/'+formatImg(name)+'.png';}};
        const classFile=name=>{
            const key=normalizeClass(name);
            const files={tank:'tank',assassin:'assassin',controller:'controller',damagedealer:'damage',damage:'damage',marksman:'marksmen',marksmen:'marksmen',artillery:'artillery'};
            return 'element/classes/'+(files[key]||'support')+(files[key]?'.png':'.svg');
        };
        const classColor=name=>{
            const key=normalizeClass(name);
            const colors={tank:'#f4c542',assassin:'#ff647c',controller:'#50b8ff',damagedealer:'#ff994f',damage:'#ff994f',marksman:'#a58bff',marksmen:'#a58bff',artillery:'#40d7b0',support:'#7bd0e8'};
            return colors[key]||'#a7b7ff';
        };
        const classFilter=name=>{
            const key=normalizeClass(name);
            const filters={
                tank:'brightness(0) saturate(100%) invert(81%) sepia(73%) saturate(690%) hue-rotate(359deg) brightness(103%) contrast(103%)',
                assassin:'brightness(0) saturate(100%) invert(54%) sepia(55%) saturate(1880%) hue-rotate(309deg) brightness(101%) contrast(101%)',
                controller:'brightness(0) saturate(100%) invert(64%) sepia(68%) saturate(1030%) hue-rotate(174deg) brightness(100%) contrast(101%)',
                damagedealer:'brightness(0) saturate(100%) invert(67%) sepia(60%) saturate(1260%) hue-rotate(337deg) brightness(102%) contrast(101%)',
                damage:'brightness(0) saturate(100%) invert(67%) sepia(60%) saturate(1260%) hue-rotate(337deg) brightness(102%) contrast(101%)',
                marksman:'brightness(0) saturate(100%) invert(65%) sepia(30%) saturate(1197%) hue-rotate(214deg) brightness(101%) contrast(100%)',
                marksmen:'brightness(0) saturate(100%) invert(65%) sepia(30%) saturate(1197%) hue-rotate(214deg) brightness(101%) contrast(100%)',
                artillery:'brightness(0) saturate(100%) invert(77%) sepia(38%) saturate(700%) hue-rotate(111deg) brightness(96%) contrast(98%)',
                support:'brightness(0) saturate(100%) invert(81%) sepia(33%) saturate(800%) hue-rotate(145deg) brightness(97%) contrast(96%)'
            };
            return filters[key]||'brightness(0) saturate(100%) invert(78%) sepia(20%) saturate(900%) hue-rotate(185deg)';
        };
        const blankCounts=()=>{const counts={};names.forEach(name=>counts[name]=0);return counts;};
        const currentCounts=blankCounts(),currentBrawlers={};names.forEach(name=>currentBrawlers[name]={});
        let currentTotal=0;
        classRows.forEach(row=>{
            const pick=String(row.pick||'').trim();
            if(!pick||/^(BUZZ ?LIGHTYEAR)$/i.test(pick))return;
            const cls=classApi&&typeof classApi.classOf==='function'?classApi.classOf(pick):'';
            const canonical=classNameByKey[normalizeClass(cls)];
            if(!canonical)return;
            currentCounts[canonical]++;
            currentBrawlers[canonical][pick]=(currentBrawlers[canonical][pick]||0)+1;
            currentTotal++;
        });
        const currentTop={};
        names.forEach(name=>{currentTop[name]=Object.keys(currentBrawlers[name]).sort((a,b)=>currentBrawlers[name][b]-currentBrawlers[name][a]||a.localeCompare(b))[0]||'';});

        const radarCx=160,radarCy=138,radarRadius=76,radarN=names.length;
        const radarPoint=(level,index)=>{const angle=(-Math.PI/2)+(Math.PI*2*index/radarN),radius=radarRadius*level;return [radarCx+Math.cos(angle)*radius,radarCy+Math.sin(angle)*radius,Math.cos(angle),Math.sin(angle)];};
        const radarPolygon=level=>names.map((name,index)=>radarPoint(level,index).slice(0,2).map(v=>v.toFixed(1)).join(',')).join(' ');
        const radarScale=Math.max(1,...names.map(name=>currentCounts[name]));
        const radarData=names.map((name,index)=>radarPoint(currentCounts[name]/radarScale,index).slice(0,2).map(v=>v.toFixed(1)).join(',')).join(' ');
        const radarGrid=[.25,.5,.75,1].map(level=>'<polygon points="'+radarPolygon(level)+'" fill="none" stroke="rgba(150,170,200,.2)" stroke-width="1"/>').join('');
        const radarAxes=names.map((name,index)=>{const p=radarPoint(1,index);return '<line x1="'+radarCx+'" y1="'+radarCy+'" x2="'+p[0].toFixed(1)+'" y2="'+p[1].toFixed(1)+'" stroke="rgba(150,170,200,.2)"/>';}).join('');
        const radarLabels=names.map((name,index)=>{
            const tip=radarPoint(1.08,index),label=radarPoint(1.48,index);
            const anchor=label[2]>.25?'start':(label[2]<-.25?'end':'middle');
            const top=currentTop[name],icon=top?'<image href="'+safe(pinUrl(top))+'" x="'+(tip[0]-10).toFixed(1)+'" y="'+(tip[1]-10).toFixed(1)+'" width="20" height="20" preserveAspectRatio="xMidYMid meet"><title>'+safe(name)+': '+safe(top)+'</title></image>':'';
            const labelY=label[1]+(label[3]<-.25?-4:(label[3]>.25?8:2));
            const share=currentTotal?currentCounts[name]/currentTotal*100:0;
            return icon+
              '<text x="'+label[0].toFixed(1)+'" y="'+labelY.toFixed(1)+'" text-anchor="'+anchor+'" fill="#c9d9ed" font-size="10" font-weight="850">'+safe(name)+'</text>'+
              '<text x="'+label[0].toFixed(1)+'" y="'+(labelY+12).toFixed(1)+'" text-anchor="'+anchor+'" fill="#a9c8b2" font-size="9" font-weight="750">'+share.toFixed(1)+'%</text>';
        }).join('');

        const DAY=86400000,now=Date.now(),today=new Date(now);
        const todayStart=new Date(today.getFullYear(),today.getMonth(),today.getDate()).getTime();
        const yesterdayStart=todayStart-DAY;
        const periods=[
            {label:'Hoje',from:todayStart,to:now},
            {label:'Ontem',from:yesterdayStart,to:todayStart},
            {label:'3 dias',from:now-3*DAY,to:now},
            {label:'7 dias',from:now-7*DAY,to:now},
            {label:'15 dias',from:now-15*DAY,to:now},
            {label:'30 dias',from:now-30*DAY,to:now},
            {label:'60 dias',from:now-60*DAY,to:now}
        ];
        const timestampOf=row=>{
            try{const parsed=parseDateBR(row.data_adicao);if(Number.isFinite(Number(parsed))&&Number(parsed)>0)return Number(parsed);}catch(_){}
            const fallback=Date.parse(row.data_adicao||'');
            return Number.isFinite(fallback)?fallback:0;
        };
        const periodStats=periods.map(period=>{
            const counts=blankCounts(),brawlers={};names.forEach(name=>brawlers[name]={});
            let total=0;
            classRows.forEach(row=>{
                const timestamp=timestampOf(row);
                if(!timestamp||timestamp<period.from||timestamp>=period.to)return;
                const pick=String(row.pick||'').trim();
                if(!pick||/^(BUZZ ?LIGHTYEAR)$/i.test(pick))return;
                const cls=classApi&&typeof classApi.classOf==='function'?classApi.classOf(pick):'';
                const canonical=classNameByKey[normalizeClass(cls)];
                if(!canonical)return;
                counts[canonical]++;
                brawlers[canonical][pick]=(brawlers[canonical][pick]||0)+1;
                total++;
            });
            const top={};names.forEach(name=>{top[name]=Object.keys(brawlers[name]).sort((a,b)=>brawlers[name][b]-brawlers[name][a]||a.localeCompare(b))[0]||'';});
            const usage={};names.forEach(name=>{usage[name]=total?counts[name]/total*100:0;});
            return {counts:counts,total:total,top:top,usage:usage};
        });
        const linePalette=names.map(classColor);
        const maxUsage=Math.max(10,...periodStats.flatMap(item=>names.map(name=>item.usage[name])));
        const lineMax=Math.min(100,Math.ceil(maxUsage/10)*10||10);
        const chartWidth=1280,chartHeight=300,left=88,right=1255,top=42,bottom=230,step=(right-left)/(periods.length-1);
        const xAt=index=>left+step*index;
        const yAt=value=>bottom-(value/lineMax)*(bottom-top);
        const gridLines=[0,.25,.5,.75,1].map(level=>{
            const y=bottom-level*(bottom-top);
            return '<line x1="'+left+'" y1="'+y.toFixed(1)+'" x2="'+right+'" y2="'+y.toFixed(1)+'" stroke="rgba(150,170,200,.16)" stroke-dasharray="3 4"/><text x="5" y="'+(y+3).toFixed(1)+'" fill="#a9c8b2" font-size="9">'+Math.round(level*lineMax)+'%</text>';
        }).join('');
        const series=names.map((name,classIndex)=>{
            const color=linePalette[classIndex];
            const pts=periodStats.map((item,index)=>[xAt(index),yAt(item.usage[name])]);
            const line=pts.map(point=>point.map(v=>v.toFixed(1)).join(',')).join(' ');
            const markers=pts.map((point,index)=>{
                const brawler=periodStats[index].top[name];
                const icon=brawler?'<image href="'+safe(pinUrl(brawler))+'" x="'+(point[0]-8.5).toFixed(1)+'" y="'+(point[1]-29-(classIndex%3)*5).toFixed(1)+'" width="17" height="17" preserveAspectRatio="xMidYMid meet"><title>'+safe(name)+': '+safe(brawler)+' · '+periods[index].label+'</title></image>':'';
                return '<circle cx="'+point[0].toFixed(1)+'" cy="'+point[1].toFixed(1)+'" r="4" fill="'+color+'" stroke="#092719" stroke-width="1.4"/>'+icon;
            }).join('');
            const classIcon='<circle cx="'+(left-18+classIndex*22)+'" cy="'+(top-20)+'" r="10" fill="#092719" stroke="'+color+'" stroke-width="1.4"/><image href="'+safe(classFile(name))+'" x="'+(left-26+classIndex*22)+'" y="'+(top-28)+'" width="16" height="16" preserveAspectRatio="xMidYMid meet" style="filter:'+classFilter(name)+' drop-shadow(1px 0 0 #000) drop-shadow(-1px 0 0 #000) drop-shadow(0 1px 0 #000) drop-shadow(0 -1px 0 #000)"><title>'+safe(name)+'</title></image>';
            return '<polyline points="'+line+'" fill="none" stroke="'+color+'" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>'+classIcon+markers;
        }).join('');
        const xLabels=periods.map((period,index)=>'<text x="'+xAt(index).toFixed(1)+'" y="264" text-anchor="middle" fill="#9db2ce" font-size="11">'+period.label+'</text>').join('');
        const legend=names.map(name=>'<span class="team-class-line-legend-item"><span class="team-class-line-class-icon" role="img" aria-label="'+safe(name)+'" title="'+safe(name)+'" style="--team-class-line-color:'+classColor(name)+';--team-class-icon-url:url('+safe(classFile(name))+')"><img class="team-class-line-class-original" src="'+safe(classFile(name))+'" alt="" loading="lazy"></span><b>'+safe(name)+'</b></span>').join('');
        return '<div class="team-class-analytics-grid">'+
            '<section class="team-class-radar-card"><h3>USO DE CADA CLASSE</h3>'+
            '<svg class="team-class-radar-svg" viewBox="0 0 320 280" role="img" aria-label="Radar de picks por classe">'+radarGrid+radarAxes+
            '<polygon points="'+radarData+'" fill="rgba(227,59,73,.22)" stroke="#ff6876" stroke-width="2"/>'+
            '<circle cx="'+radarCx+'" cy="'+radarCy+'" r="2.5" fill="#ff6876"/>'+radarLabels+'</svg></section>'+
            '<section class="team-class-line-card"><h3>USO DAS CLASSES AO LONGO DO TEMPO</h3><p>Percentual de picks em cada período. O ícone sobre os pontos identifica o Brawler mais usado de cada classe.</p>'+
            '<svg class="team-class-line-svg" viewBox="0 0 '+chartWidth+' '+chartHeight+'" role="img" aria-label="Constância de uso das classes em sete períodos">'+gridLines+series+xLabels+'</svg>'+
            '<div class="team-class-line-legend">'+legend+'</div></section></div>';
    };
    const radarMarkup = buildTeamClassAnalyticsMarkup(partidasDoTime);
    let html = `
        <div class="bsc-team-overview-head" style="display:flex; align-items:center; gap:20px; margin-bottom:30px; border-bottom:1px solid var(--borda-destaque); padding-bottom:20px;">
            <img src="${logoUrl}" style="width:80px; height:80px; object-fit:contain; background:var(--bg-cards); border-radius:12px; border:2px solid var(--borda-destaque);" onerror="${teamLogoOnError(time.id_time)}">
            <div>
                <h2 style="color:var(--accent-purple); font-size:32px; font-weight:900;">${time.nome_time} <span style="font-size:14px; color:var(--texto-secundario)">(${time.id_time})</span></h2>
                <p class="bsc-team-overview-meta" style="font-size:11px; color:var(--texto-secundario); font-weight:bold; margin-top:5px;">PARTIDAS NO RECORTE: <span style="color:#fff">${idsPartidasDoTimeNoRecorte.size}</span> | ÚLTIMA PARTIDA DO JOGADOR-CHAVE (HISTÓRICO COMPLETO): <span style="color:#fff">${dataFormatadaUltimo}</span></p>
            </div>
        </div>
        <div style="background:var(--bg-cards); padding:20px; border-radius:12px; border:1px solid var(--borda-destaque); margin-bottom:30px;"><h3 style="color:var(--texto); margin-bottom:15px; font-size:16px;">TOP 10 BRAWLERS DA EQUIPE</h3><div style="display:flex; flex-wrap:wrap; gap:10px;">${top10Time.length > 0 ? top10Time.map(([b, qtd]) => `<div style="background:var(--bg-paineis); padding:8px 12px; border-radius:6px; border:1px solid var(--borda-suave); display:flex; align-items:center; gap:10px;"><img class="bsc-pin-image" data-brawler="${b}" src="${urlPinBrawler(b)}" style="width:30px; height:30px; object-fit:contain; border-radius:6px;" alt="PIN ${b}" onerror="this.onerror=null;this.src='brawlers/default.png'"><span style="font-weight:bold; font-size:13px;">${b}</span><span style="color:var(--texto-secundario); font-size:12px; font-weight:bold;">(${qtd})</span></div>`).join('') : '<span style="color:var(--texto-secundario); font-size:13px;">Sem dados suficientes no filtro.</span>'}</div></div>
        <div style="background:var(--bg-cards); padding:14px 18px; border-radius:10px; border:1px solid var(--borda-destaque); margin-bottom:22px;"><h3 style="color:var(--texto); margin:0 0 14px; font-size:16px;">Roster atual</h3><div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,270px),1fr));gap:16px;">
    `;


    // Player-chave do time: primeiro jogador registrado no Gerador.
    // Os dois parceiros são escolhidos pelas partidas compartilhadas no recorte atual.
    const rosterBase = Array.isArray(time.jogadores) ? time.jogadores : [];
    const principalBase = rosterBase[0] || null;
    const principalTagAtual = normalizarTagRoster(principalBase && (principalBase.tag || principalBase.player_tag || principalBase.id));
    const parceirosNoRecorte = new Map();

    if (principalTagAtual) {
        const jogosComPrincipal = new Map();
        partidasDoTime.forEach(row => {
            const gameId = String(row.id_partida || '').trim();
            if (!gameId) return;
            if (!jogosComPrincipal.has(gameId)) jogosComPrincipal.set(gameId, []);
            jogosComPrincipal.get(gameId).push(row);
        });

        jogosComPrincipal.forEach(rowsDoJogo => {
            const principalParticipou = rowsDoJogo.some(row =>
                normalizarTagRoster(row.player_tag || row.tag) === principalTagAtual
            );
            if (!principalParticipou) return;

            const vistosNoJogo = new Set();
            rowsDoJogo.forEach(row => {
                const tag = normalizarTagRoster(row.player_tag || row.tag);
                if (!tag || tag === principalTagAtual || vistosNoJogo.has(tag)) return;
                vistosNoJogo.add(tag);

                const current = parceirosNoRecorte.get(tag) || {
                    tag: tag,
                    nick: String(row.player_name || row.nome_jogador || tag).trim(),
                    games: 0
                };
                current.games++;
                if (row.player_name) current.nick = String(row.player_name).trim();
                parceirosNoRecorte.set(tag, current);
            });
        });
    }

    const principalDoTime = principalTagAtual ? {
        tag: principalTagAtual,
        nick: String(principalBase.nick || principalBase.nome || principalBase.name || principalBase.player_name || principalTagAtual).trim(),
        role: 'PLAYER-CHAVE',
        games: 0
    } : null;
    const melhoresParceiros = Array.from(parceirosNoRecorte.values())
        .sort((a,b) => b.games - a.games || a.nick.localeCompare(b.nick))
        .slice(0, 2)
        .map((player, index) => Object.assign({}, player, { role: 'PARCEIRO #' + (index + 1) }));

    // Nunca substituir os dois parceiros mais frequentes por um roster fixo.
    const jogadoresRosterFiltrado = [principalDoTime].concat(melhoresParceiros).filter(Boolean);
    const tagsRosterDoTime = new Set(jogadoresRosterFiltrado.map(player => player.tag));
    const partidasDosJogadores = teamRowsSource.filter(row =>
        tagsRosterDoTime.has(normalizarTagRoster(row.player_tag || row.tag))
    );

    if (!jogadoresRosterFiltrado.length) {
        html += '<div style="grid-column:1/-1;padding:22px;text-align:center;color:var(--texto-secundario);">Player-chave não cadastrado no roster deste time.</div>';
    } else {
        jogadoresRosterFiltrado.forEach(jogador => {
            const pJ = partidasDosJogadores.filter(row =>
                normalizarTagRoster(row.player_tag || row.tag) === jogador.tag
            );
            const totalPicks = pJ.length;
            const brawlers = {};
            pJ.forEach(row => {
                const name = String(row.pick || '').trim().toUpperCase();
                if (name) brawlers[name] = (brawlers[name] || 0) + 1;
            });
            const top5 = Object.entries(brawlers).sort((a,b) => b[1] - a[1]).slice(0,5);
            let avatar = '';
            try {
                avatar = window.BSC_PLAYER_AVATAR ? window.BSC_PLAYER_AVATAR(jogador.tag, jogador.nick) : '';
            } catch (_) {}
            if (!avatar) avatar = '<span class="bsc-player-avatar-fallback">' +
                String(jogador.nick || '?').charAt(0).toUpperCase() + '</span>';

            const roleLabel = jogador.role === 'PLAYER-CHAVE'
                ? 'PLAYER-CHAVE'
                : jogador.role + ' · ' + jogador.games + ' PARTIDAS COM O PLAYER-CHAVE';

            html += `<div style="background:var(--bg-cards);padding:17px;border-radius:12px;border:1px solid var(--borda-destaque);min-width:0;">
                <div style="display:flex;align-items:center;gap:7px;margin-bottom:12px;">
                    <span style="font-size:9px;font-weight:900;letter-spacing:.5px;color:var(--accent-green,#45c78a);background:var(--bg-paineis);padding:5px 7px;border-radius:5px;">${roleLabel}</span>
                </div>
                <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:8px;min-width:0;">
                    <span style="display:flex;align-items:center;gap:9px;min-width:0;">
                        <span class="bsc-team-player-photo" style="width:38px;height:38px;flex:0 0 38px;overflow:hidden;border-radius:50%;">${avatar}</span>
                        <button type="button" class="bsc-team-player-link" data-player-tag="${encodeURIComponent(jogador.tag || '')}" style="min-width:0;overflow:hidden;text-overflow:ellipsis;">${jogador.nick}</button>
                    </span>
                    <span style="font-size:10px;background:#000;padding:4px 6px;border-radius:4px;color:var(--texto-secundario);white-space:nowrap;">${jogador.tag}</span>
                </div>
                <p style="color:var(--texto-secundario);font-size:11px;margin:0 0 12px;font-weight:bold;">TOTAL DE PICKS NO FILTRO: ${totalPicks}</p>
                <div style="display:flex;flex-direction:column;gap:7px;">
                    ${top5.length ? top5.map(([brawler,count],index) => `<div style="display:flex;justify-content:space-between;align-items:center;background:var(--bg-paineis);padding:7px 9px;border-radius:6px;border:1px solid var(--borda-suave);">
                        <div style="display:flex;align-items:center;gap:8px;min-width:0;">
                            <span style="font-weight:900;color:var(--texto-secundario);font-size:10px;">#${index+1}</span>
                            <img class="bsc-pin-image" data-brawler="${brawler}" src="${urlPinBrawler(brawler)}" style="width:28px;height:28px;object-fit:contain;border-radius:5px;" alt="PIN ${brawler}" loading="lazy" onerror="this.onerror=null;this.src='brawlers/default.png'">
                            <span style="font-size:12px;font-weight:bold;">${brawler}</span>
                        </div>
                        <span style="font-size:11px;color:var(--texto-secundario);font-weight:bold;">${count}</span>
                    </div>`).join('') : '<span style="color:var(--texto-secundario);font-size:12px;">Sem picks no filtro.</span>'}
                </div>
            </div>`;
        });
    }
    html += '</div></div>';

    // Os gráficos de classes ficam abaixo do roster oficial.
    html += radarMarkup;

    // Painel de desempenho do time: modos, mapas e partidas recentes.
    // Cada id_partida distinto é contado uma única vez para evitar duplicar sets pelos picks dos jogadores.
    const partidasUnicas = new Map();
    const indicePartidasDoRecorte = obterIndiceHistoricoPorPartida(dadosFiltrados);
    const idTimeAtual = String(time.id_time || '');
    partidasDoTime.forEach(r => {
        const id = String(r.id_partida || '');
        if (!id || partidasUnicas.has(id)) return;
        // Busca o grupo da partida no índice, sem filtrar todo o histórico para cada jogo.
        const grupo = indicePartidasDoRecorte.get(id) || [];
        const doTime = [], adversarios = [];
        for(let i=0;i<grupo.length;i++){
            const row=grupo[i];
            if(String(row.id_time||'')===idTimeAtual)doTime.push(row);
            else adversarios.push(row);
        }
        if (!doTime.length) return;
        const primeiraLinhaTime = doTime[0];
        const win = Number(primeiraLinhaTime.win) === 1 || String(primeiraLinhaTime.win).toLowerCase() === 'true';
        const modo = String(primeiraLinhaTime.modo || 'Desconhecido');
        const mapa = String(primeiraLinhaTime.mapa || 'Desconhecido');
        const data = parseDateBR(primeiraLinhaTime.data_adicao) || 0;
        const registroAdversario = adversarios[0] || {};
        const nomeAdversario = registroAdversario.nome_time || 'Adversário não identificado';
        const idAdversario = registroAdversario.id_time || '';
        const picksTime = [...new Set(doTime.map(x => String(x.pick || '').trim().toUpperCase()).filter(Boolean))].slice(0, 3);
        const picksAdversario = [...new Set(adversarios.map(x => String(x.pick || '').trim().toUpperCase()).filter(Boolean))].slice(0, 3);
        partidasUnicas.set(id, { id, win, modo, mapa, data, nomeAdversario, idAdversario, picksTime, picksAdversario });
    });
    const jogos = [...partidasUnicas.values()].sort((a,b) => b.data - a.data);
    const chaveImagem = valor => {
        try { return formatImg(String(valor || '').trim()); } catch (_) {
            return String(valor || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '');
        }
    };
    const imgModo = modo => `<img src="element/modes/${chaveImagem(modo)}.png" alt="${modo}" title="${modo}" style="width:24px;height:24px;object-fit:contain;vertical-align:middle" onerror="this.style.display='none'">`;
    const imgMapa = mapa => `<img src="element/maps/${chaveImagem(mapa)}.png" alt="${mapa}" title="${mapa}" style="width:34px;height:34px;object-fit:cover;border-radius:5px;vertical-align:middle" onerror="this.style.display='none'">`;
    const imgBrawler = b => `<img src="element/brawlers/${chaveImagem(b)}.png" alt="${b}" title="${b}" style="width:29px;height:29px;object-fit:contain;border-radius:5px" onerror="this.onerror=null;this.src='brawlers/${chaveImagem(b)}.png';this.onerror=function(){this.style.display='none'}">`;
    const modoPrincipalTime = value => {
        const key = normalizarChave(value);
        if (key === 'brawlball' || key === 'brawlballv2') return 'Brawl Ball';
        if (key === 'gemgrab') return 'Gem Grab';
        if (key === 'hotzone') return 'Hot Zone';
        if (key === 'heist') return 'Heist';
        if (key === 'bounty') return 'Bounty';
        if (key === 'knockout') return 'Knockout';
        return '';
    };
    const modosStats = {};
    const mapasStats = {};
    jogos.forEach(j => {
        const modo = modoPrincipalTime(j.modo);
        if (!modo) return;
        if (!modosStats[modo]) modosStats[modo] = { played: 0, wins: 0, losses: 0 };
        modosStats[modo].played++;
        modosStats[modo][j.win ? 'wins' : 'losses']++;
        if (!mapasStats[j.mapa]) mapasStats[j.mapa] = { played: 0, wins: 0, modo: modo };
        mapasStats[j.mapa].played++;
        if (j.win) mapasStats[j.mapa].wins++;
    });
    const pickStatsFor = (listaJogos, slot) => {
        const stats = {};
        listaJogos.forEach(j => { const b = (j.picksTime || [])[slot]; if (!b) return; if (!stats[b]) stats[b] = { played: 0, wins: 0 }; stats[b].played++; if (j.win) stats[b].wins++; });
        return Object.entries(stats).map(([brawler, st]) => ({ brawler, ...st, pct: st.played ? st.wins / st.played * 100 : 0 })).sort((a,b) => b.pct-a.pct || b.played-a.played).slice(0,5);
    };
    const pickStatsRows = (listaJogos, slot) => {
        const stats = pickStatsFor(listaJogos, slot);
        return stats.length ? stats.map((x,i) => `<div class="team-pick-stat-row"><span class="team-pick-stat-name"><b>${i+1}.</b>${imgBrawler(x.brawler)}<strong>${x.brawler}</strong></span><span>${x.played} jogos</span><span>${x.wins} vitórias</span><strong>${x.pct.toFixed(1)}%</strong></div>`).join('') : '<p class="team-empty">Sem dados suficientes para esta ordem de pick.</p>';
    };
    const modoCards = Object.entries(modosStats).sort((a,b) => b[1].played - a[1].played).map(([modo, st]) => {
        const pct = st.played ? Math.round(st.wins / st.played * 100) : 0;
        const modeAttr = String(modo).replace(/&/g,'&amp;').replace(/"/g,'&quot;');
        return `<article class="team-mode-stat team-mode-stat-clickable" role="button" tabindex="0" data-mode="${modeAttr}" onclick="window.bscShowModeDetail(this)" onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();window.bscShowModeDetail(this)}"><div class="team-mode-title">${imgModo(modo)}<b>${modo}</b><span class="team-mode-open-hint">VER DETALHES ↗</span></div><div class="team-mode-chart" style="--win-pct:${pct}%"><div><strong>${st.played}</strong><small>games</small></div></div><div class="team-mode-numbers"><span>Jogados <b>${st.played}</b></span><span style="color:#47df91">Ganhos <b>${st.wins}</b></span><span style="color:#ff5277">Perdidos <b>${st.losses}</b></span></div></article>`;
    }).join('');
    const mapaRows = (melhores) => Object.entries(mapasStats).map(([mapa, st]) => ({ mapa, ...st, pct: st.played ? st.wins / st.played * 100 : 0 }))
        .filter(x => x.played > 0)
        .sort((a,b) => melhores ? (b.pct-a.pct || b.played-a.played) : (a.pct-b.pct || b.played-a.played))
        .slice(0,5).map((x,i) => `<div class="team-map-row"><span class="team-map-name">${imgMapa(x.mapa)}<span>${i+1}. ${x.mapa}<small class="team-map-mode-logo" title="${x.modo}">${imgModo(x.modo)}</small></span></span><span>${x.played}</span><span>${x.wins}</span><span><b>${x.pct.toFixed(1)}%</b><i><em style="width:${x.pct}%"></em></i></span></div>`).join('') || '<p class="team-empty">Sem dados de mapas para os filtros atuais.</p>';
    // RECENT BATTLES: cinco scrims mais recentes do time, agrupadas por série.
    const scrimsParaRecentBattles = Array.isArray(window.__BSC_LAST_SCRIMS_MD3)
        ? window.__BSC_LAST_SCRIMS_MD3
        : (Array.isArray(window.currentScrims) ? window.currentScrims : []);
    const scrimsRecentesTime = scrimsParaRecentBattles
        .filter(s => String(s.tAId) === String(time.id_time) || String(s.tBId) === String(time.id_time))
        .sort((a,b) => (Number(b.ultimoUpdate || b.inicio) || 0) - (Number(a.ultimoUpdate || a.inicio) || 0))
        .slice(0,5);
    const formatarDataScrim = partida => {
        const ts = Number(partida && partida.timestamp) || 0;
        return ts ? new Date(ts).toLocaleString('pt-BR', {day:'2-digit',month:'2-digit',year:'2-digit',hour:'2-digit',minute:'2-digit'})
                  : ((partida && partida.dataFormatada) || 'Data indisponível');
    };
    const firstSetTeamId = (set,scrim,side) => side==='A' ? (set.tAId||set.teamAId||scrim.tAId) : (set.tBId||set.teamBId||scrim.tBId);
    const renderJogoScrimTime = (scrim, round) => {
        const primeiroSet = round.firstSet || (round.sets && round.sets[0]) || {};
        const meuTimeA = String(scrim.tAId) === String(time.id_time);
        const meuId = String(time.id_time);
        const venceuMeuTime = String(round.vencedor) === meuId;
        const picksA = primeiroSet.picksA || [];
        const picksB = primeiroSet.picksB || [];
        const meuPicks = meuTimeA ? picksA : picksB;
        const advPicks = meuTimeA ? picksB : picksA;
        const adversarioId = meuTimeA ? scrim.tBId : scrim.tAId;
        const adversarioNome = meuTimeA ? scrim.tBNome : scrim.tANome;
        const picksHtml = arr => (arr || []).length ? arr.map(b=>'<img class="bsc-pin-image" data-brawler="'+String(b).replace(/["<>]/g,'')+'" src="'+urlPinBrawler(b)+'" alt="'+String(b).replace(/["<>]/g,'')+'" title="'+String(b).replace(/["<>]/g,'')+'" style="width:29px;height:29px;object-fit:contain" loading="lazy" onerror="this.onerror=null;this.src=\'brawlers/default.png\'">').join('') : '<small>Sem picks</small>';
        const rowsA=Array.isArray(primeiroSet.t0Full)?primeiroSet.t0Full:[];
        const rowsB=Array.isArray(primeiroSet.t1Full)?primeiroSet.t1Full:[];
        const starRows=rowsA.concat(rowsB);
        const starRow=starRows.find(row=>row&&(row.star_player_tag||row.starPlayerTag||row.star_player_name||row.starPlayerName));
        let starMarkup='',starOnMySide=false;
        if(starRow){
            const starTag=String(starRow.star_player_tag||starRow.starPlayerTag||'').trim().toUpperCase();
            const starName=String(starRow.star_player_name||starRow.starPlayerName||starRow.player_name||starRow.name||starTag||'Starr Player').trim();
            const starTeam=String(starRow.id_time||starRow.team_id||'');
            const teamAId=String(firstSetTeamId(primeiroSet,scrim,'A')||scrim.tAId);
            const tagA=starTag&&rowsA.some(row=>String(row.player_tag||row.tag||'').trim().toUpperCase()===starTag);
            const tagB=starTag&&rowsB.some(row=>String(row.player_tag||row.tag||'').trim().toUpperCase()===starTag);
            const onSideA=tagA!==tagB?tagA:(starTeam?starTeam===teamAId:rowsA.indexOf(starRow)>=0);
            starOnMySide=onSideA===meuTimeA;
            let photo=null,avatar='';
            try{photo=window.BSC_PLAYER_PHOTO_FOR&&window.BSC_PLAYER_PHOTO_FOR(starTag,starName);}catch(_){}
            if(photo&&photo.image)avatar='<img src="'+String(photo.image).replace(/["<>]/g,'')+'" alt="'+starName.replace(/["<>]/g,'')+'" style="width:35px;height:35px;object-fit:cover;border-radius:50%;border:2px solid #f2c84b" loading="lazy">';
            else {try{avatar=window.BSC_PLAYER_AVATAR?window.BSC_PLAYER_AVATAR(starTag,starName):'';}catch(_){}}
            if(!avatar)avatar='<span style="width:35px;height:35px;display:flex;align-items:center;justify-content:center;border-radius:50%;background:#12452a;border:2px solid #f2c84b;">'+(starName.charAt(0)||'?')+'</span>';
            starMarkup='<span class="team-battle-star-player" title="Starr Player" style="display:inline-flex;align-items:center;gap:6px;padding:3px 7px;border:1px solid rgba(242,200,75,.55);border-radius:9px;background:rgba(242,200,75,.08);">'+avatar+'<b style="font-size:10px;white-space:nowrap;">'+starName.replace(/[&<>"]/g,'')+'</b></span>';
        }
        const modoJogo = round.modo || primeiroSet.modo || '';
        const mapaJogo = round.mapa || primeiroSet.mapa || '';
        return `<div class="team-battle-row">
            <span class="team-battle-date">${formatarDataScrim(primeiroSet)}</span>
            <span class="team-battle-mode" title="${modoJogo}">${imgModo(modoJogo)}</span>
            <span class="team-battle-map" title="${mapaJogo}">${imgMapa(mapaJogo)}<small>${mapaJogo}</small></span>
            <span class="team-battle-picks" title="${time.nome_time}"><span>${picksHtml(meuPicks)}</span></span>
            <img class="team-battle-team-logo" src="${teamLogoUrl(time.id_time)}" alt="${time.nome_time}" title="${time.nome_time}" onerror="${teamLogoOnError(time.id_time)}">
            <b class="team-battle-vs">VS</b>
            <img class="team-battle-team-logo" src="${teamLogoUrl(adversarioId)}" alt="${adversarioNome}" title="${adversarioNome}" onerror="${teamLogoOnError(adversarioId)}">
            <span class="team-battle-picks" title="${adversarioNome}"><span>${picksHtml(advPicks)}</span></span>
            <b class="team-battle-result ${venceuMeuTime ? 'is-win' : 'is-loss'}">${venceuMeuTime ? 'VITÓRIA' : 'DERROTA'}</b>
            <span class="team-battle-star-cell">${starMarkup}</span>
        </div>`;
    };
    const recentRows = scrimsRecentesTime.map((scrim, index) => {
        const meuTimeA = String(scrim.tAId) === String(time.id_time);
        const adversarioId = meuTimeA ? scrim.tBId : scrim.tAId;
        const adversarioNome = meuTimeA ? scrim.tBNome : scrim.tANome;
        const meuScore = meuTimeA ? Number(scrim.scoreA || 0) : Number(scrim.scoreB || 0);
        const advScore = meuTimeA ? Number(scrim.scoreB || 0) : Number(scrim.scoreA || 0);
        const jogosDaScrim = [...(scrim.roundsMD3 || [])].sort((a,b) =>
            (Number((a.firstSet || {}).timestamp) || 0) - (Number((b.firstSet || {}).timestamp) || 0));
        const primeiro = jogosDaScrim[0] && jogosDaScrim[0].firstSet;
        const ultimo = jogosDaScrim[jogosDaScrim.length - 1] && jogosDaScrim[jogosDaScrim.length - 1].firstSet;
        const periodo = `Primeiro jogo: ${formatarDataScrim(primeiro)} · Último jogo: ${formatarDataScrim(ultimo)}`;
        const painelId = `team-scrim-${chaveImagem(time.id_time)}-${index}`;
        const jogosHtml = jogosDaScrim.map(round => renderJogoScrimTime(scrim, round)).join('') ||
            '<p class="team-empty">Esta scrim não possui jogos detalhados.</p>';
        return `<section class="team-scrim-group">
            <button type="button" class="team-scrim-summary" aria-expanded="false" aria-controls="${painelId}" onclick="window.bscToggleTeamScrim(this)">
                <span class="team-scrim-side"><img src="${teamLogoUrl(time.id_time)}" alt="${time.nome_time}" onerror="${teamLogoOnError(time.id_time)}"><strong>${time.nome_time}</strong></span>
                <strong class="team-scrim-score">${meuScore} - ${advScore}</strong>
                <span class="team-scrim-side is-opponent"><img src="${teamLogoUrl(adversarioId)}" alt="${adversarioNome}" onerror="${teamLogoOnError(adversarioId)}"><strong>${adversarioNome}</strong></span>
                <small>${periodo}</small><span class="team-scrim-count">${jogosDaScrim.length} jogos⌄</span>
            </button>
            <div class="team-scrim-games" id="${painelId}" hidden>${jogosHtml}</div>
        </section>`;
    }).join('') || '<p class="team-empty">Nenhuma scrim recente encontrada para este time.</p>';
    const recentRowsForMode = j => {
        const dataTxt = j.data ? new Date(j.data).toLocaleString('pt-BR', {day:'2-digit',month:'2-digit',year:'2-digit',hour:'2-digit',minute:'2-digit'}) : 'Data indisponível';
        const picks = arr => arr.length ? arr.map(imgBrawler).join('') : '<small>Sem picks</small>';
        return `<div class="team-battles-box"><div class="team-battle-row"><span class="team-battle-date">${dataTxt}</span><span class="team-battle-mode" title="${j.modo}">${imgModo(j.modo)}</span><span class="team-battle-map" title="${j.mapa}">${imgMapa(j.mapa)}<small>${j.mapa}</small></span><span class="team-battle-picks" title="${time.nome_time}"><span>${picks(j.picksTime)}</span></span><img class="team-battle-team-logo" src="${teamLogoUrl(time.id_time)}" alt="${time.nome_time}" title="${time.nome_time}" onerror="${teamLogoOnError(time.id_time)}"><b class="team-battle-vs">VS</b><img class="team-battle-team-logo" src="${teamLogoUrl(j.idAdversario)}" alt="${j.nomeAdversario}" title="${j.nomeAdversario}" onerror="${teamLogoOnError(j.idAdversario)}"><span class="team-battle-picks" title="${j.nomeAdversario}"><span>${picks(j.picksAdversario)}</span></span><b class="team-battle-result ${j.win ? 'is-win' : 'is-loss'}">${j.win ? 'VITÓRIA' : 'DERROTA'}</b></div></div>`;
    };
    const modeDetailPanels = Object.keys(modosStats).map(modo => {
        const modeGames = jogos.filter(j => modoPrincipalTime(j.modo) === modo);
        const modeMaps = {};
        modeGames.forEach(j => { if (!modeMaps[j.mapa]) modeMaps[j.mapa] = {played:0,wins:0}; modeMaps[j.mapa].played++; if(j.win) modeMaps[j.mapa].wins++; });
        const ranks = Object.entries(modeMaps).map(([mapa,st])=>({mapa,...st,pct:st.played?st.wins/st.played*100:0}));
        const best = [...ranks].sort((a,b)=>b.pct-a.pct||b.played-a.played)[0];
        const worst = [...ranks].sort((a,b)=>a.pct-b.pct||b.played-a.played)[0];
        const recent = modeGames.slice(0,5);
        const modeAttr = String(modo).replace(/&/g,'&amp;').replace(/"/g,'&quot;');
        return `<div class="team-mode-detail" data-mode-detail="${modeAttr}" hidden><div class="team-mode-detail-head"><h3>${imgModo(modo)} ${modo}</h3><button type="button" onclick="window.bscHideModeDetail(this)">FECHAR ×</button></div><div class="team-mode-detail-stats"><div><small>Melhor mapa</small><strong>${best ? `${imgMapa(best.mapa)} ${best.mapa}` : 'Sem dados'}</strong><span>${best ? `${best.pct.toFixed(1)}% de vitórias (${best.wins}/${best.played})` : ''}</span></div><div><small>Pior mapa</small><strong>${worst ? `${imgMapa(worst.mapa)} ${worst.mapa}` : 'Sem dados'}</strong><span>${worst ? `${worst.pct.toFixed(1)}% de vitórias (${worst.wins}/${worst.played})` : ''}</span></div></div><div class="team-mode-detail-picks"><section><h4>MELHORES FIRST PICKS</h4>${pickStatsRows(modeGames,0)}</section><section><h4>MELHORES LAST PICKS</h4>${pickStatsRows(modeGames,2)}</section></div><div class="team-mode-detail-recent"><h4>PARTIDAS MAIS RECENTES NESTE MODO</h4>${recent.length ? recent.map(recentRowsForMode).join('') : '<p class="team-empty">Sem partidas neste modo.</p>'}</div></div>`;
    }).join('');

    html += `<style>
    @media(max-width:1050px){#painel-info-time > div > div[style*="grid-template-columns:repeat(3"]{grid-template-columns:repeat(2,minmax(0,1fr))!important}}
    @media(max-width:650px){#painel-info-time > div > div[style*="grid-template-columns:repeat(3"]{grid-template-columns:minmax(0,1fr)!important}.team-tabs{display:grid;grid-template-columns:repeat(2,minmax(0,1fr))}.team-tab{white-space:normal}}
    .team-scrim-group{border:1px solid var(--borda-destaque,#30313b);border-radius:10px;overflow:hidden;margin:10px 0;background:var(--bg-cards,#17181f)}
    .team-scrim-summary{width:100%;display:grid;grid-template-columns:minmax(0,1fr) auto minmax(0,1fr);align-items:center;gap:12px;padding:12px 14px;background:transparent;border:0;color:inherit;text-align:left;cursor:pointer}
    .team-scrim-side{display:flex;align-items:center;gap:9px;min-width:0;font-size:12px}
    .team-scrim-side img{width:34px;height:34px;object-fit:contain;flex-shrink:0}
    .team-scrim-side strong{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
    .team-scrim-side.is-opponent{flex-direction:row-reverse;text-align:right}
    .team-scrim-score{font-size:21px;white-space:nowrap}
    .team-scrim-summary small{grid-column:1/3;color:var(--texto-secundario,#aaa);font-size:10px}
    .team-scrim-count{grid-column:3;text-align:right;color:var(--accent-purple,#e33b49);font-size:10px;font-weight:800}
    .team-scrim-games{padding:0 10px 10px;border-top:1px solid var(--borda-destaque,#30313b)}
    .team-scrim-games .team-battle-row{margin-top:8px}
    .team-mode-detail-recent .team-battles-box{margin:8px 0}
    @media(max-width:700px){.team-scrim-summary{grid-template-columns:minmax(0,1fr) auto minmax(0,1fr);gap:6px;padding:10px}.team-scrim-side{font-size:10px}.team-scrim-side img{width:27px;height:27px}.team-scrim-score{font-size:17px}.team-scrim-summary small{font-size:9px}}

        .team-analytics{width:100%;min-width:0;box-sizing:border-box;margin:26px 0 24px;color:var(--texto,#f5f5f7)}.team-tabs{display:flex;gap:6px;flex-wrap:wrap;border-bottom:1px solid var(--borda-destaque,#30313a);margin-bottom:14px}.team-tab{background:var(--bg-paineis,#17181e);color:#c9c9d6;border:1px solid var(--borda-destaque,#30313a);padding:11px 15px;border-radius:9px 9px 0 0;font-weight:800;cursor:pointer}.team-tab.active{background:#8500dc;color:#fff;border-color:#b72bff}.team-tab-panel{display:none}.team-tab-panel.active{display:block}.team-mode-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px}.team-mode-stat,.team-map-box,.team-battles-box{background:var(--bg-cards,#15161c);border:1px solid var(--borda-destaque,#30313a);border-radius:10px;padding:14px}.team-mode-title{display:flex;align-items:center;gap:8px;text-transform:uppercase;font-size:12px}.team-mode-chart{width:94px;height:94px;border-radius:50%;margin:14px auto;background:conic-gradient(#47df91 0 var(--win-pct),#ff5277 var(--win-pct) 100%);display:grid;place-items:center}.team-mode-chart>div{width:67px;height:67px;border-radius:50%;background:var(--bg-cards,#15161c);display:flex;flex-direction:column;align-items:center;justify-content:center}.team-mode-chart strong{font-size:21px}.team-mode-chart small{font-size:10px;color:#aaa}.team-mode-numbers{display:grid;gap:7px;font-size:12px}.team-mode-numbers span{display:flex;justify-content:space-between}.team-map-columns,.team-map-row{display:grid;grid-template-columns:minmax(150px,2fr) 42px 52px minmax(90px,1fr);gap:8px;align-items:center}.team-map-columns{font-size:10px;color:#aaa;padding:5px 0 10px}.team-map-row{padding:9px 0;border-top:1px solid #282a33;font-size:12px}.team-map-name{display:flex;align-items:center;gap:8px;min-width:0}.team-map-name>span{overflow-wrap:anywhere}.team-map-name small{display:flex;align-items:center;color:#9a9aaa;font-size:10px;margin-top:3px}.team-map-mode-logo img{width:20px!important;height:20px!important}.team-map-row i{display:block;height:4px;background:#292b35;border-radius:5px;margin-top:5px;overflow:hidden}.team-map-row em{display:block;height:100%;background:#47df91}.team-battles-box{overflow-x:auto}.team-battle-row{min-width:900px;display:grid;grid-template-columns:105px 32px 115px minmax(95px,1fr) 42px 24px 42px minmax(95px,1fr) 72px 105px;gap:7px;align-items:center;padding:10px 0;border-bottom:1px solid #282a33;font-size:11px}.team-battle-date{color:#aaa}.team-battle-mode,.team-battle-map{display:flex;align-items:center;gap:6px}.team-battle-mode small,.team-battle-map small{overflow-wrap:anywhere}.team-battle-picks>small{display:block;color:#aaa;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;margin-bottom:4px}.team-battle-picks>span{display:flex;gap:3px}.team-battle-row>.team-battle-picks:nth-child(4){justify-self:end}.team-battle-row>.team-battle-picks:nth-child(4)>span{justify-content:flex-end}.team-battle-vs{color:#aaa;text-align:center}.team-battle-team-logo{width:38px;height:38px;object-fit:contain;border-radius:6px;background:#101116;border:1px solid #30313a;padding:3px;box-sizing:border-box;justify-self:center}.team-battle-result{font-size:10px;text-align:center;padding:5px 3px;border-radius:5px}.team-battle-star-cell{display:flex;align-items:center;justify-content:flex-start;min-width:0}.team-battle-star-cell .team-battle-star-player{max-width:105px;overflow:hidden}.team-battle-star-cell .team-battle-star-player b{overflow:hidden;text-overflow:ellipsis}.team-battle-result.is-win{color:#47df91;border:1px solid #16834e}.team-battle-result.is-loss{color:#ff5277;border:1px solid #a32d49}.team-empty{color:#999;font-size:12px;padding:12px 0}.team-mode-stat-clickable{cursor:pointer;transition:transform .15s,border-color .15s}.team-mode-stat-clickable:hover,.team-mode-stat-clickable:focus{transform:translateY(-2px);border-color:#b72bff;outline:none}.team-mode-open-hint{margin-left:auto;font-size:9px;color:#aaa;white-space:nowrap}.team-mode-detail{margin-top:14px;padding:16px;background:var(--bg-cards,#15161c);border:1px solid var(--accent-purple,#8500dc);border-radius:10px}.team-mode-detail[hidden]{display:none}.team-mode-detail-head{display:flex;align-items:center;justify-content:space-between;gap:10px}.team-mode-detail-head h3{display:flex;align-items:center;gap:8px;margin:0;text-transform:uppercase}.team-mode-detail-head h3 img{width:28px;height:28px;object-fit:contain}.team-mode-detail-head button{background:transparent;color:#c9c9d6;border:1px solid #555;padding:7px 10px;border-radius:6px;cursor:pointer}.team-mode-detail-stats,.team-mode-detail-picks{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;margin-top:14px}.team-mode-detail-stats>div,.team-mode-detail-picks>section{padding:12px;border:1px solid #30313a;border-radius:8px;min-width:0}.team-mode-detail-stats small{display:block;color:#aaa;margin-bottom:8px}.team-mode-detail-stats strong{display:flex;align-items:center;gap:7px}.team-mode-detail-stats strong img{width:32px;height:32px;object-fit:cover;border-radius:4px}.team-mode-detail-stats span{display:block;color:#aaa;font-size:11px;margin-top:6px}.team-mode-detail-picks h4,.team-mode-detail-recent h4{font-size:12px;color:#c9a0ff;margin:0 0 10px}.team-pick-stat-row{display:grid;grid-template-columns:minmax(100px,1fr) auto auto 48px;gap:8px;align-items:center;padding:7px 0;border-top:1px solid #282a33;font-size:10px}.team-pick-stat-name{display:flex;align-items:center;gap:5px;min-width:0}.team-pick-stat-name img{width:26px;height:26px;object-fit:contain}.team-pick-stat-name strong{overflow:hidden;text-overflow:ellipsis}.team-mode-detail-recent{margin-top:15px}.team-mode-detail-recent .team-battles-box{padding:0;border:0}.team-mode-detail-recent .team-battle-row{min-width:900px}@media(max-width:700px){.team-mode-detail-stats,.team-mode-detail-picks{grid-template-columns:minmax(0,1fr)}.team-pick-stat-row{grid-template-columns:minmax(90px,1fr) auto 42px}.team-pick-stat-row>span:nth-child(3){display:none}}@media(max-width:1000px){.team-mode-grid{grid-template-columns:repeat(2,minmax(0,1fr))}}@media(max-width:700px){.team-mode-grid{grid-template-columns:minmax(0,1fr)}.team-tab{font-size:10px;padding:9px 8px}}
    </style><section class="team-analytics"><nav class="team-tabs"><button class="team-tab active" onclick="window.bscTeamTab(this,'team-modes-${chaveImagem(time.id_time)}')">ESTATÍSTICAS POR MODO</button><button class="team-tab" onclick="window.bscTeamTab(this,'team-best-${chaveImagem(time.id_time)}')">MELHORES MAPAS</button><button class="team-tab" onclick="window.bscTeamTab(this,'team-worst-${chaveImagem(time.id_time)}')">PIORES MAPAS</button><button class="team-tab" onclick="window.bscTeamTab(this,'team-picks-${chaveImagem(time.id_time)}')">MELHORES PICKS</button><button class="team-tab" onclick="window.bscTeamTab(this,'team-recent-${chaveImagem(time.id_time)}')">RECENT BATTLES</button></nav><div id="team-modes-${chaveImagem(time.id_time)}" class="team-tab-panel active"><div class="team-mode-grid">${modoCards || '<p class="team-empty">Sem partidas registradas por modo.</p>'}</div>${modeDetailPanels}</div><div id="team-best-${chaveImagem(time.id_time)}" class="team-tab-panel"><div class="team-map-box"><h3>MELHORES MAPAS</h3><div class="team-map-columns"><span>MAPA / MODO</span><span>GAMES</span><span>GANHOS</span><span>APROVEITAMENTO</span></div>${mapaRows(true)}</div></div><div id="team-worst-${chaveImagem(time.id_time)}" class="team-tab-panel"><div class="team-map-box"><h3>PIORES MAPAS</h3><div class="team-map-columns"><span>MAPA / MODO</span><span>GAMES</span><span>GANHOS</span><span>APROVEITAMENTO</span></div>${mapaRows(false)}</div></div><div id="team-picks-${chaveImagem(time.id_time)}" class="team-tab-panel"><div class="team-mode-detail-picks"><section><h3>MELHORES FIRST PICKS</h3>${pickStatsRows(jogos,0)}</section><section><h3>MELHORES LAST PICKS</h3>${pickStatsRows(jogos,2)}</section></div><p class="team-empty">Cálculo baseado no primeiro e no terceiro pick registrados por partida, preservando a ordem dos dados de origem.</p></div><div id="team-recent-${chaveImagem(time.id_time)}" class="team-tab-panel"><div class="team-battles-box"><h3>RECENT BATTLES</h3>${recentRows}</div></div></section>`;

    const teamBanCounts = {};
    const teamNameKey = value => String(value || '').normalize('NFD').replace(/[\\u0300-\\u036f]/g, '')
        .toLowerCase().replace(/[^a-z0-9]/g, '');
    const selectedTeamNameKey = teamNameKey(time.nome_time);
    const nomesTimesDosJogadores = new Set(partidasDosJogadores.map(row => teamNameKey(row.nome_time)).filter(Boolean));
    const idsTimesDosJogadores = new Set(partidasDosJogadores.map(row => String(row.id_time || '').toUpperCase()).filter(Boolean));
    const selectedTeamId = String(time.id_time || '').trim().toUpperCase();
    const teamBanType = document.getElementById('select-tipo') ? document.getElementById('select-tipo').value : 'todos';
    const teamBanTypeKey = String(teamBanType || 'todos').toLowerCase();
    const addTeamBan = (nameValue, countValue, mapsValue) => {
        const name = String(nameValue || '').trim();
        if (!name) return;
        const key = name.toUpperCase();
        if (!teamBanCounts[key]) teamBanCounts[key] = { name, bans: 0, maps: new Set() };
        teamBanCounts[key].bans += Math.max(0, Number(countValue) || 0);
        (Array.isArray(mapsValue) ? mapsValue : []).forEach(map => { if (map) teamBanCounts[key].maps.add(String(map)); });
    };
    const ladosDosJogadores = new Set(partidasDosJogadores.map(row =>
        String(row.id_partida || '') + '|' + String(row.id_time || row.nome_time || '').toUpperCase()
    ));
    const bansIndividuaisVistos = new Set();
    (teamBanTypeKey === 'matcherino' ? [] : (Array.isArray(dadosBansFiltrados) ? dadosBansFiltrados : [])).forEach(row => {
        const sideKey = String(row.id_partida || '') + '|' + String(row.id_time || row.nome_time || '').toUpperCase();
        if (!ladosDosJogadores.has(sideKey)) return;
        if (teamBanTypeKey === 'scrim' && !/scrim|amistos/i.test(String(row.tipo || ''))) return;
        if (['torneio','tournament'].includes(teamBanTypeKey) && !/torneio|tournament|matcherino/i.test(String(row.tipo || ''))) return;
        if (time._regiao && String(row.regiao || '').toUpperCase() !== String(time._regiao).toUpperCase()) return;
        const actionKey = sideKey + '|' + String(row.brawler_banido || '').toUpperCase();
        if (bansIndividuaisVistos.has(actionKey)) return;
        bansIndividuaisVistos.add(actionKey);
        addTeamBan(row.brawler_banido, 1, row.mapa ? [row.mapa] : []);
    });

    // O ID numérico de entrant do Matcherino não é o ID do time BSCinfos.
    // Faz o vínculo pelo nome público da equipe e também aceita IDs que coincidam.
    const teamBanFilters = window.FILTROS_AVANCADOS || {};
    const teamBanDatePasses = function (value) {
        const day = String(value || '');
        if (!day) return !(teamBanFilters.data || teamBanFilters.inicio || teamBanFilters.fim);
        if (teamBanFilters.data && day !== String(teamBanFilters.data)) return false;
        if (teamBanFilters.inicio && day < String(teamBanFilters.inicio)) return false;
        if (teamBanFilters.fim && day > String(teamBanFilters.fim)) return false;
        return true;
    };

    if (['todos', 'all', 'matcherino', 'torneio', 'tournament', ''].includes(teamBanTypeKey)) {
        (Array.isArray(window.BSC_MATCHERINO_TEAM_BANS) ? window.BSC_MATCHERINO_TEAM_BANS : []).forEach(record => {
            const recordId = String(record.id_time || '').toUpperCase();
            const recordNameKey = teamNameKey(record.nome_time);
            const idMatches = recordId && idsTimesDosJogadores.has(recordId);
            const nameMatches = recordNameKey && (nomesTimesDosJogadores.has(recordNameKey) || recordNameKey === selectedTeamNameKey);
            if (!idMatches && !nameMatches) return;
            const region = String(record.regiao || '').toUpperCase();
            const wantedRegion = String(time._regiao || _REGIAO || 'ALL').toUpperCase();
            if (wantedRegion !== 'ALL' && region !== wantedRegion) return;
            if (!teamBanDatePasses(record.data_adicao)) return;
            (Array.isArray(record.brawlers) ? record.brawlers : []).forEach(item => {
                addTeamBan(item.brawler, item.bans, item.maps);
            });
        });
    }
    const teamBanRows = Object.values(teamBanCounts).sort((a,b) => b.bans-a.bans).slice(0,8);
    const teamBansHtml = `<section class="team-map-box" style="margin-top:14px">
      <h3>BANS MAIS UTILIZADOS PELO TIME</h3>
      ${teamBanRows.length ? '<div class="team-pick-stat-row"><strong>BRAWLER</strong><strong>BANS</strong><strong>MAPAS</strong></div>' +
        teamBanRows.map(item => '<div class="team-pick-stat-row"><span class="team-pick-stat-name"><img src="brawlers/' + formatImg(item.name) + '.png" onerror="fallbackImagem(this,\'brawlers/default.png\')"><strong>' + item.name + '</strong></span><b>' + item.bans + '</b><small>' + item.maps.size + ' mapas</small></div>').join('')
        : '<p class="team-empty">Nenhum ban registrado para este time nos filtros atuais.</p>'}
    </section>`;

    // Sinergias e trios são reconstruídos pelos games do time no recorte ativo.
    // Uma partida entra uma única vez por lado em que um integrante do roster atuou.
    // Assim, os dados continuam acompanhando cada jogador quando ele muda de equipe.
    const ladosElegiveisComps = new Set(partidasDosJogadores.map(row =>
        String(row.id_partida || '').trim() + '|' + String(row.id_time || row.nome_time || '').toUpperCase()
    ));
    const teamGamesForComps = new Map();
    teamRowsSource.forEach(row => {
        const gameId = String(row.id_partida || '').trim();
        const sideKey = gameId + '|' + String(row.id_time || row.nome_time || '').toUpperCase();
        const pick = String(row.pick || '').trim();
        if (!gameId || !pick || /^BUZZ ?LIGHTYEAR$/i.test(pick) || !ladosElegiveisComps.has(sideKey)) return;
        let game = teamGamesForComps.get(sideKey);
        if (!game) {
            game = { picks: new Map(), mode: String(row.modo || 'Unknown'), map: String(row.mapa || 'Unknown'), wins: [] };
            teamGamesForComps.set(sideKey, game);
        }
        const key = String(pick).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '');
        if (key && !game.picks.has(key)) game.picks.set(key, pick);
        if (String(row.win) === '1') game.wins.push(true);
        else if (String(row.win) === '0') game.wins.push(false);
        if (!game.mode || game.mode === 'Unknown') game.mode = String(row.modo || 'Unknown');
        if (!game.map || game.map === 'Unknown') game.map = String(row.mapa || 'Unknown');
    });
    const teamSynergyStats = new Map(), teamCompositionStats = new Map();
    teamGamesForComps.forEach(game => {
        const picks = Array.from(game.picks.values());
        if (picks.length !== 3) return;
        const won = game.wins.length ? game.wins.filter(Boolean).length >= Math.ceil(game.wins.length / 2) : false;
        for (let i = 0; i < picks.length; i++) {
            for (let j = i + 1; j < picks.length; j++) {
                const pair = [picks[i], picks[j]].sort((a,b) => a.localeCompare(b));
                const key = pair.map(value => value.toLowerCase()).join('||');
                const item = teamSynergyStats.get(key) || { picks: pair, games: 0, wins: 0 };
                item.games++; if (won) item.wins++;
                teamSynergyStats.set(key, item);
            }
        }
        const trio = picks.slice().sort((a,b) => a.localeCompare(b));
        const compKey = trio.map(value => value.toLowerCase()).join('||');
        const comp = teamCompositionStats.get(compKey) || { picks: trio, games: 0, wins: 0, contexts: new Map() };
        comp.games++; if (won) comp.wins++;
        const contextKey = String(game.mode || 'Unknown') + '||' + String(game.map || 'Unknown');
        const context = comp.contexts.get(contextKey) || { mode: game.mode || 'Unknown', map: game.map || 'Unknown', games: 0 };
        context.games++; comp.contexts.set(contextKey, context);
        teamCompositionStats.set(compKey, comp);
    });
    const teamSynergyTop = Array.from(teamSynergyStats.values()).sort((a,b) => b.games-a.games || (b.wins/Math.max(1,b.games))-(a.wins/Math.max(1,a.games))).slice(0,3);
    const teamCompositionTop = Array.from(teamCompositionStats.values()).filter(item => item.games > 0)
        .sort((a,b) => (b.wins/Math.max(1,b.games))-(a.wins/Math.max(1,a.games)) || b.games-a.games).slice(0,3);
    const brawlerPinSmall = name => '<img src="' + (window.BSC_ASSETS && window.BSC_ASSETS.pin ? window.BSC_ASSETS.pin(name) : 'brawlers/' + formatImg(name) + '.png') +
        '" alt="" title="' + String(name).replace(/[&<>"]/g, '') + '" loading="lazy" onerror="fallbackImagem(this,\'brawlers/default.png\')">';
    const teamSynergiesHtml = '<section class="team-map-box" style="margin-top:14px"><h3>TOP 3 SINERGIAS MAIS UTILIZADAS</h3>' +
        (teamSynergyTop.length ? teamSynergyTop.map(item =>
            '<div class="team-comp-analysis-row"><span class="team-comp-icons">' + item.picks.map(brawlerPinSmall).join('') + '</span><strong>' +
            item.picks.join(' + ') + '</strong><b>' + item.games + ' games</b><small>' + (item.games ? (100*item.wins/item.games).toFixed(1) : '0.0') + '% WR</small></div>'
        ).join('') : '<p class="team-empty">Sem trios completos suficientes para calcular sinergias.</p>') + '</section>';
    const teamCompsHtml = '<section class="team-map-box" style="margin-top:14px"><h3>TOP 3 MELHORES COMPOSIÇÕES</h3>' +
        (teamCompositionTop.length ? teamCompositionTop.map(item => {
            const context = Array.from(item.contexts.values()).sort((a,b) => b.games-a.games)[0] || {};
            return '<div class="team-comp-analysis-row"><span class="team-comp-icons">' + item.picks.map(brawlerPinSmall).join('') + '</span><strong>' +
                item.picks.join(' + ') + '</strong><b>' + (100*item.wins/Math.max(1,item.games)).toFixed(1) + '% WR</b><small>' +
                item.wins + '/' + item.games + ' wins · ' + (context.mode || 'Modo não identificado') + ' · ' + (context.map || 'Mapa não identificado') +
                (context.games ? ' · ' + context.games + ' games' : '') + '</small></div>';
        }).join('') : '<p class="team-empty">Sem composições completas no recorte atual.</p>') + '</section>';
    html += teamBansHtml + teamSynergiesHtml + teamCompsHtml;
    if(painel) {
        painel.innerHTML = html + `</div>`;
        painel.querySelectorAll('.team-mode-detail').forEach(detail => {
            const modeName = detail.getAttribute('data-mode-detail') || '';
            detail.__bscClassChartRenderer = function () {
                return buildTeamClassAnalyticsMarkup(partidasDoTime.filter(row => modoPrincipalTime(row.modo) === modePrincipalTime(modeName)));
            };
        });
        painel.querySelectorAll('.bsc-team-player-link').forEach(button => {
            button.addEventListener('click', () => {
                if (window.BSC_ANALYSIS_PANELS) window.BSC_ANALYSIS_PANELS.openPlayer(decodeURIComponent(button.dataset.playerTag || ''));
            });
        });
    }
}

window.bscToggleTeamScrim = function(button) {
    const panelId = button && button.getAttribute('aria-controls');
    const panel = panelId ? document.getElementById(panelId) : null;
    if (!panel) return;
    const abrir = panel.hidden;
    panel.hidden = !abrir;
    button.setAttribute('aria-expanded', abrir ? 'true' : 'false');
};

window.bscTeamTab = function(button, panelId) {
    const root = button && button.closest('.team-analytics');
    if (!root) return;
    root.querySelectorAll('.team-tab').forEach(tab => tab.classList.toggle('active', tab === button));
    root.querySelectorAll('.team-tab-panel').forEach(panel => panel.classList.toggle('active', panel.id === panelId));
};

window.bscShowModeDetail = function(card) {
    const root = card && card.closest('.team-tab-panel');
    if (!root) return;
    const mode = card.getAttribute('data-mode');
    root.querySelectorAll('.team-mode-detail').forEach(panel => { panel.hidden = panel.getAttribute('data-mode-detail') !== mode; });
    const detail = Array.from(root.querySelectorAll('.team-mode-detail')).find(panel => panel.getAttribute('data-mode-detail') === mode);
    if (detail) {
        if (!detail.dataset.bscClassChartLoaded && typeof detail.__bscClassChartRenderer === 'function') {
            const markup = detail.__bscClassChartRenderer();
            const recent = detail.querySelector('.team-mode-detail-recent');
            if (recent) recent.insertAdjacentHTML('beforebegin', markup);
            else detail.insertAdjacentHTML('beforeend', markup);
            detail.dataset.bscClassChartLoaded = '1';
        }
        detail.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
};
window.bscHideModeDetail = function(button) {
    const detail = button && button.closest('.team-mode-detail');
    if (detail) detail.hidden = true;
};

window.registrarTimeCustom = function(idAntigo) {
    let inputId = document.getElementById('custom-id'), inputName = document.getElementById('custom-name'), selectTier = document.getElementById('custom-tier');
    if (!inputId || !inputName) return;

    let novoId = (inputId.value || idAntigo).trim().toUpperCase();
    let novoNome = (inputName.value || '').trim();
    if (!novoNome) { alert('Informe o nome do time.'); return; }

    let tierEscolhido = selectTier ? selectTier.value : 'TIMES REGISTRADOS';
    if (tierEscolhido === '__NOVO__') {
        let novoTierInput = document.getElementById('custom-tier-novo');
        tierEscolhido = novoTierInput && novoTierInput.value.trim() !== '' ? novoTierInput.value.trim() : 'TIMES REGISTRADOS';
    }

    let timeOriginal = timeSelecionado && timeSelecionado.id_time === idAntigo ? timeSelecionado : null;
    let jogadoresFinais = (timeOriginal ? timeOriginal.jogadores : []).map((j, idx) => {
        let inputNick = document.getElementById(`nick-${idx}`);
        return { nick: inputNick ? inputNick.value : j.nick, tag: j.tag };
    });

    let novoTime = { id_time: novoId, nome_time: novoNome, jogadores: jogadoresFinais, tier: tierEscolhido };

    let salvos = JSON.parse(localStorage.getItem('customTeams_' + _REGIAO)) || [];
    salvos = salvos.filter(t => t.id_time !== novoId && t.id_time !== idAntigo);
    salvos.push(novoTime);
    localStorage.setItem('customTeams_' + _REGIAO, JSON.stringify(salvos));

    let regAlvo = _REGIAO === "ALL" ? "ALL" : _REGIAO;
    if (CONFIGURACAO_MANUAL_TIMES[regAlvo] && CONFIGURACAO_MANUAL_TIMES[regAlvo]["TIER ?"]) {
        CONFIGURACAO_MANUAL_TIMES[regAlvo]["TIER ?"] = CONFIGURACAO_MANUAL_TIMES[regAlvo]["TIER ?"].filter(t => t.id_time !== idAntigo);
    }
    if (!CONFIGURACAO_MANUAL_TIMES[regAlvo][tierEscolhido]) CONFIGURACAO_MANUAL_TIMES[regAlvo][tierEscolhido] = [];
    CONFIGURACAO_MANUAL_TIMES[regAlvo][tierEscolhido].push(novoTime);
    mesclarTimesSalvosEmRostersPorData();

    let exportBox = document.getElementById('custom-team-export-box');
    if (exportBox) {
        let regiaoPy = _REGIAO === "ALL" ? "SA" : _REGIAO;
        let linhasPy = jogadoresFinais.filter(j => j.tag && j.tag !== '#').map(j =>
            `        "${j.tag}": {"nome": "${j.nick}", "id_time": "${novoId}", "nome_time": "${novoNome.toUpperCase()}", "regiao": "${regiaoPy}"},`
        ).join('\n');
        exportBox.style.display = 'block';
        exportBox.innerHTML = `
            <div style="background:rgba(176,0,255,0.07); border:1px dashed var(--accent-purple); border-radius:8px; padding:15px;">
                <p style="font-size:12px; color:var(--texto-secundario); font-weight:bold; margin-bottom:10px;">
                    Time registrado! Para que o GERADOR.PY também reconheça este time nas próximas mineradas,
                    copie as linhas abaixo e cole dentro de <strong>MAPEAMENTO_PLAYERS</strong> em gerador.py:
                </p>
                <textarea readonly style="width:100%; min-height:90px; background:#000; color:#0f0; font-family:monospace; font-size:11px; padding:10px; border-radius:6px; border:1px solid var(--borda-suave);">${linhasPy}</textarea>
                <button type="button" style="margin-top:8px; background:transparent; border:1px solid var(--accent-purple); color:var(--accent-purple); padding:6px 14px; border-radius:6px; cursor:pointer; font-weight:bold;" onclick="this.previousElementSibling.select(); document.execCommand('copy');">COPIAR</button>
            </div>`;
    }

    processarDadosGlobais();
    renderizarSidebarTimes();
    let novoSelecionado = CONFIGURACAO_MANUAL_TIMES[regAlvo][tierEscolhido].find(t => t.id_time === novoId);
    if (novoSelecionado) { timeSelecionado = novoSelecionado; renderizarDetalhesTime(novoSelecionado); }
};

// ==========================================
// 8. TELA SCRIMS (MD3)
// ==========================================

function processarScrimesMD3(scrims) {
    scrims = Array.isArray(scrims) ? scrims : [];
    window.currentScrims = scrims;
    if (typeof carregarCampeonatosBSC === 'function') carregarCampeonatosBSC();
    const lista = document.getElementById('scrims-lista');
    const rawRows = Array.isArray(window.dadosRawFiltradosAvancados) ? window.dadosRawFiltradosAvancados : [];
    const rawScrimIds = new Set(rawRows.filter(row => String(row.tipo || '').trim().toLowerCase() === 'scrim').map(row => String(row.id_partida || '')).filter(Boolean));
    window.__BSC_BATTLELOG_DIAGNOSTICS = {
        region: String(_REGIAO || 'ALL'),
        filteredRows: rawRows.length,
        scrimMatchIds: rawScrimIds.size,
        renderedSeries: scrims.length,
        renderedSets: scrims.reduce((sum, item) => sum + (Array.isArray(item.sets) ? item.sets.length : 0), 0)
    };

    // Falha no seletor não pode impedir a lista de partidas de ser desenhada.
    try {
        const selectFiltro = document.getElementById('scrims-team-filter');
        if (selectFiltro) {
            const timesNaScrim = new Map();
            const podeVerDesconhecidos = usuarioEhAdmin();
            scrims.forEach(item => {
                if (podeVerDesconhecidos || !ehTimeDesconhecido({ id_time: item.tAId, nome_time: item.tANome })) {
                    timesNaScrim.set(item.tANome, item.tAId);
                }
                if (podeVerDesconhecidos || !ehTimeDesconhecido({ id_time: item.tBId, nome_time: item.tBNome })) {
                    timesNaScrim.set(item.tBNome, item.tBId);
                }
            });
            const valorAtual = selectFiltro.value || 'todos';
            selectFiltro.innerHTML = '<option value="todos">Todos os Times (Scrims)</option>';
            Array.from(timesNaScrim.keys()).sort().forEach(nome => {
                const option = document.createElement('option');
                option.value = nome;
                option.textContent = nome;
                option.selected = nome === valorAtual;
                selectFiltro.appendChild(option);
            });
            try { atualizarDropdownTimesScrims(timesNaScrim, valorAtual); }
            catch (erroDropdown) { console.warn('[BATTLELOG] Falha ao atualizar o filtro de times; lista preservada.', erroDropdown); }
        }
    } catch (erroFiltro) {
        console.warn('[BATTLELOG] Falha no filtro de times; lista preservada.', erroFiltro);
    }

    try {
        renderizarListaScrims(scrims);
        if (!scrims.length && rawScrimIds.size && lista) {
            lista.innerHTML = '<p style="padding:20px;color:var(--texto-secundario);font-weight:bold;grid-column:1/-1;text-align:center;"></p>';
            lista.firstElementChild.textContent = rawScrimIds.size + ' partidas do tipo scrim estão no histórico, mas nenhuma série passou pela estruturação. Diagnóstico disponível no console em window.__BSC_BATTLELOG_DIAGNOSTICS.';
            console.error('[BATTLELOG] Partidas brutas encontradas, mas nenhuma série foi montada.', window.__BSC_BATTLELOG_DIAGNOSTICS);
        }
    } catch (erroRender) {
        console.error('[BATTLELOG] Falha ao renderizar partidas:', erroRender, window.__BSC_BATTLELOG_DIAGNOSTICS);
        if (lista) {
            lista.innerHTML = '<p style="padding:20px;color:var(--texto-secundario);font-weight:bold;grid-column:1/-1;text-align:center;"></p>';
            lista.firstElementChild.textContent = 'Falha ao montar os cards do BATTLELOG: ' + String(erroRender && erroRender.message || erroRender);
        }
    }
}

function jogadoresMaisUsadosDaScrim(scrim, sideKey) {
    const contagem = new Map();
    const sets = Array.isArray(scrim && scrim.sets) ? scrim.sets : [];
    sets.forEach((set, setIndex) => {
        const rows = Array.isArray(set && set[sideKey]) ? set[sideKey] : [];
        rows.forEach((player, position) => {
            player = player || {};
            const tag = String(player.player_tag || player.tag || '').trim().toUpperCase();
            const name = String(player.player_name || player.name || player.nick || tag || 'Player').trim();
            const key = tag || name.toLowerCase();
            if (!key) return;
            let item = contagem.get(key);
            if (!item) {
                item = { tag: tag, name: name, count: 0, lastSeen: setIndex, position: position };
                contagem.set(key, item);
            }
            item.count++;
            item.lastSeen = setIndex;
            item.position = Math.min(item.position, position);
            if (name && (!item.name || item.name === item.tag)) item.name = name;
        });
    });
    return Array.from(contagem.values())
        .sort((a, b) => b.count - a.count || b.lastSeen - a.lastSeen || a.position - b.position)
        .slice(0, 3);
}

var BSC_SCRIM_SUMMARY_CACHE = new WeakMap();
function resumoVisualScrim(scrim) {
    if (scrim && typeof scrim === 'object' && BSC_SCRIM_SUMMARY_CACHE.has(scrim))
        return BSC_SCRIM_SUMMARY_CACHE.get(scrim);

    var gamesList = Array.isArray(scrim && scrim.sets) ? scrim.sets : [];
    var rounds = Array.isArray(scrim && scrim.roundsMD3) ? scrim.roundsMD3 : [];
    // roundsMD3 representa os Sets MD3; scrim.sets contém os Games individuais.
    // Em objetos antigos, reconstruímos os Sets pelo setId gravado em cada Game.
    if (!rounds.length && gamesList.length) {
        var grouped = new Map();
        gamesList.forEach(function(game, index) {
            var key = String(game && game.setId || 'LEGACY_GAME::' + (game && game.id || index));
            if (!grouped.has(key)) grouped.set(key, []);
            grouped.get(key).push(game);
        });
        rounds = Array.from(grouped.values()).map(function(setGames) {
            var first = setGames[0] || {}, winsA = 0, winsB = 0;
            setGames.forEach(function(game) {
                if (String(game.vencedor) === String(scrim.tAId)) winsA++;
                else if (String(game.vencedor) === String(scrim.tBId)) winsB++;
            });
            return {
                sets: setGames,
                modo: first.modo || 'Unknown',
                mapa: first.mapa || 'Unknown',
                vencedor: winsA === winsB ? null : (winsA > winsB ? scrim.tAId : scrim.tBId),
                tAId: scrim.tAId,
                tBId: scrim.tBId
            };
        });
    }

    var setsCount = 0, gamesCount = 0, modos = {}, brawlers = {};
    rounds.forEach(function(round) {
        var roundGames = Array.isArray(round && round.sets) ? round.sets : [];
        if (!roundGames.length) return;

        var picksByTeam = new Map();
        var regionApi = window.BSC_REGION;
        var hasScopedRows = false;

        roundGames.forEach(function(game) {
            [['t0Full', game && game.tAId || round.tAId],
             ['t1Full', game && game.tBId || round.tBId]].forEach(function(side) {
                var sideKey = side[0], fallbackTeamId = String(side[1] || sideKey).trim();
                var rows = Array.isArray(game && game[sideKey]) ? game[sideKey] : [];
                rows.forEach(function(row) {
                    row = row || {};
                    if (regionApi && typeof regionApi.includesRow === 'function' &&
                        !regionApi.includesRow(row)) return;
                    var name = String(row.pick || '').trim();
                    if (!name) return;
                    hasScopedRows = true;
                    var teamId = String(row.id_time || row.nome_time || fallbackTeamId).trim();
                    if (!picksByTeam.has(teamId)) picksByTeam.set(teamId, new Set());
                    picksByTeam.get(teamId).add(name.toUpperCase());
                });
            });
        });

        if (!hasScopedRows) return;
        setsCount++;
        gamesCount += roundGames.length;
        var mode = String(round.modo || (roundGames[0] && roundGames[0].modo) || 'Unknown');
        modos[mode] = (modos[mode] || 0) + 1;

        // Um Brawler conta uma vez por equipe em cada Set, mesmo que apareça
        // em vários Games daquele MD3. O WR usa o vencedor do Set, não do Game.
        picksByTeam.forEach(function(teamPicks, teamId) {
            var wonSet = !!round.vencedor && String(round.vencedor) === String(teamId);
            teamPicks.forEach(function(name) {
                var item = brawlers[name] || (brawlers[name] = { name: name, picks: 0, wins: 0 });
                item.picks++;
                if (wonSet) item.wins++;
            });
        });
    });

    var listaBrawlers = Object.keys(brawlers).map(function(key) { return brawlers[key]; });
    var starPlayers = {};
    var vistosStar = new Set();
    // Star Player continua sendo uma estatística de Game, pois é entregue por Game.
    gamesList.forEach(function(game) {
        var rows = [].concat(game.t0Full || [], game.t1Full || []);
        var first = rows.find(function(row) {
            return row.star_player_tag || row.starPlayerTag || row.star_player_name;
        });
        if (!first) return;
        var tag = String(first.star_player_tag || first.starPlayerTag || '').trim().toUpperCase();
        var name = String(first.star_player_name || first.starPlayerName || '').trim();
        if (!tag && !name) return;
        var key = tag || name.toLowerCase();
        var gameId = String(game.id_partida || game.id || game.timestamp || '');
        if (gameId && vistosStar.has(gameId)) return;
        if (gameId) vistosStar.add(gameId);
        var item = starPlayers[key] || (starPlayers[key] = { tag: tag, name: name, count: 0 });
        item.count++;
        if (!item.name && name) item.name = name;
    });

    var starPlayer = Object.keys(starPlayers).map(function(key) { return starPlayers[key]; })
        .sort(function(a, b) { return b.count - a.count || a.name.localeCompare(b.name); })[0] || null;
    var starPlayerHtml = '<span class="scrim-stat-empty">—</span>';
    if (starPlayer) {
        var playerPhoto = null;
        try { playerPhoto = window.BSC_PLAYER_PHOTO_FOR && window.BSC_PLAYER_PHOTO_FOR(starPlayer.tag, starPlayer.name); } catch (e) {}
        var playerName = String(starPlayer.name || starPlayer.tag || 'Player').replace(/[&<>"']/g, function(ch) {
            return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch];
        });
        var safeStarTag = String(starPlayer.tag || '').replace(/["<>]/g, '');
        var playerImage = playerPhoto && playerPhoto.image
            ? '<img class="scrim-star-player-avatar" src="' + String(playerPhoto.image).replace(/["<>]/g, '') + '" alt="' + playerName + '" loading="lazy" onerror="this.style.display=\'none\'">'
            : '<span class="scrim-star-player-avatar scrim-star-player-initial" data-bsc-remote-photo-tag="' + safeStarTag + '" data-bsc-remote-photo-name="' + playerName + '">' + playerName.charAt(0).toUpperCase() + '</span>';
        starPlayerHtml = '<span class="scrim-star-player">' + playerImage +
            '<span class="scrim-star-player-info"><b>' + playerName + '</b><small>' + starPlayer.count + '× STAR PLAYER</small></span></span>';
    }

    var maisPickado = listaBrawlers.slice().sort(function(a, b) {
        return b.picks - a.picks || a.name.localeCompare(b.name);
    })[0] || null;
    var candidatosWR = listaBrawlers.filter(function(item) { return item.picks >= 2; });
    if (!candidatosWR.length) candidatosWR = listaBrawlers;
    var maiorWR = candidatosWR.slice().sort(function(a, b) {
        var wrA = a.picks ? a.wins / a.picks : 0, wrB = b.picks ? b.wins / b.picks : 0;
        return wrB - wrA || b.picks - a.picks || a.name.localeCompare(b.name);
    })[0] || null;
    var asset = window.BSC_ASSETS;
    var pin = function(name) {
        try {
            if (asset && typeof asset.pin === 'function') {
                var assetPin = asset.pin(name); if (assetPin) return assetPin;
            }
            if (window.BSC_BRAWLER_CLASS && typeof window.BSC_BRAWLER_CLASS.pin === 'function') {
                var classPin = window.BSC_BRAWLER_CLASS.pin(name); if (classPin) return classPin;
            }
        } catch (e) {}
        return '';
    };
    var modeIcon = function(name) {
        try { if (asset && typeof asset.modoUrl === 'function') return asset.modoUrl(name); } catch (e) {}
        return 'element/modes/' + formatImg(name) + '.png';
    };
    var modosHtml = Object.keys(modos).sort(function(a, b) { return modos[b] - modos[a]; }).map(function(mode) {
        return '<span class="scrim-stat-mode" title="' + mode + '"><img src="' + modeIcon(mode) +
            '" alt="" loading="lazy" onerror="this.style.display=\'none\'"><b>' + modos[mode] +
            '</b><small>' + mode + '</small></span>';
    }).join('');
    var metric = function(item, kind) {
        if (!item) return '<span class="scrim-stat-empty">—</span>';
        var wr = item.picks ? item.wins / item.picks * 100 : 0;
        var icon = pin(item.name);
        var detail = kind === 'wr'
            ? '<small class="scrim-stat-brawler-wr">' + wr.toFixed(1) + '% WR</small><small class="scrim-stat-brawler-games">' + item.wins + ' SETS</small>'
            : '<small class="scrim-stat-brawler-picks">' + item.picks + ' PICKS · SETS</small>';
        return '<span class="scrim-stat-brawler">' +
            (icon ? '<img class="bsc-pin-image" data-brawler="' + item.name + '" src="' + icon +
                '" alt="" loading="lazy" onerror="this.style.display=\'none\'">' : '') +
            '<span class="scrim-stat-brawler-info"><b>' + item.name + '</b>' + detail + '</span></span>';
    };

    var resumo = {
        sets: setsCount,
        games: gamesCount,
        modesHtml: modosHtml || '<small class="scrim-stat-empty">Sem modos</small>',
        bestWR: metric(maiorWR, 'wr'),
        starPlayer: starPlayerHtml,
        mostPicked: metric(maisPickado, 'pick')
    };
    if (scrim && typeof scrim === 'object') BSC_SCRIM_SUMMARY_CACHE.set(scrim, resumo);
    return resumo;
}

var BSC_CHAMPIONSHIPS_CACHE = null;
function carregarCampeonatosBSC(){
    if(BSC_CHAMPIONSHIPS_CACHE)return BSC_CHAMPIONSHIPS_CACHE;
    BSC_CHAMPIONSHIPS_CACHE=fetch('data/api/championships.json?v=20261207',{cache:'force-cache'})
      .then(function(r){if(!r.ok)throw new Error('HTTP '+r.status);return r.json();})
      .then(function(data){window.BSC_CHAMPIONSHIPS=Array.isArray(data.events)?data.events:[];if(Array.isArray(window.currentScrims))renderizarListaScrims(window.currentScrims);return window.BSC_CHAMPIONSHIPS;})
      .catch(function(e){console.warn('[BATTLELOG] Não foi possível carregar campeonatos:',e);window.BSC_CHAMPIONSHIPS=[];return [];});
    return BSC_CHAMPIONSHIPS_CACHE;
}
var BSC_SCRIM_CHAMPIONSHIP_CACHE = new WeakMap();
function campeonatoDaScrim(scrim){
    var events=Array.isArray(window.BSC_CHAMPIONSHIPS)?window.BSC_CHAMPIONSHIPS:[];
    if (scrim && typeof scrim === 'object') {
        var cached = BSC_SCRIM_CHAMPIONSHIP_CACHE.get(scrim);
        if (cached && cached.events === events) return cached.value;
    }
    var ids=new Set([String(scrim.tAId||''),String(scrim.tBId||'')]);
    var matchIds=new Set((scrim.sets||[]).map(function(s){return String(s.id||s.id_partida||'');}));
    var day=scrim.inicio&&Number.isFinite(new Date(scrim.inicio).getTime())?new Date(scrim.inicio).toISOString().slice(0,10):'';
    var result = events.find(function(event){
        var eventTeams=(event.teams||[]).map(String);
        var exactIds=(event.matchIds||[]).some(function(id){return matchIds.has(String(id));});
        var sameTeams=ids.size===2&&eventTeams.length>=2&&eventTeams.indexOf(String(scrim.tAId))>=0&&eventTeams.indexOf(String(scrim.tBId))>=0;
        var eventDay=event.start&&Number.isFinite(Date.parse(event.start))?new Date(event.start).toISOString().slice(0,10):'';
        var dayDelta=eventDay&&day?Math.floor((Date.parse(day+'T00:00:00Z')-Date.parse(eventDay+'T00:00:00Z'))/86400000):0;
        var tournamentType=/tournament|matcherino/i.test(String(event.type||''));
        return (exactIds||(sameTeams&&tournamentType))&&(!eventDay||!day||dayDelta>=0&&dayDelta<=7);
    })||null;
    if (scrim && typeof scrim === 'object') BSC_SCRIM_CHAMPIONSHIP_CACHE.set(scrim, { events: events, value: result });
    return result;
}
function renderizarListaScrims(scrimsOriginais) {
    // Escape local: esta função não compartilha o escopo da tela BRAWLERS.
    const esc = value => String(value == null ? '' : value).replace(/[&<>"']/g, ch => ({
        '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'
    }[ch]));
    window.__BSC_LAST_SCRIMS = scrimsOriginais;
    const lista = document.getElementById('scrims-lista'), detalhe = document.getElementById('scrims-detalhe');
    if(!lista || !detalhe) return;
    lista.style.display='grid';
    lista.style.gridTemplateColumns='repeat(auto-fill,minmax(min(100%,480px),1fr))';
    lista.style.gap='18px';
    detalhe.style.display='none';
    lista.innerHTML='';

    let filtroValor=document.getElementById('scrims-team-filter')?document.getElementById('scrims-team-filter').value:'todos';
    // Filtro de campeonato integrado ao filtro de times do BATTLELOG.
    var teamSelect=document.getElementById('scrims-team-filter');
    if(teamSelect&&teamSelect.parentElement&&!document.getElementById('scrims-championship-filter')){
        var wrap=document.createElement('label');wrap.id='scrims-championship-filter-wrap';wrap.style.cssText='display:inline-flex;align-items:center;gap:7px;margin-left:10px;font-size:12px;font-weight:800;';
        var label=document.createElement('span');label.textContent='CAMPEONATO';wrap.appendChild(label);
        var select=document.createElement('select');select.id='scrims-championship-filter';select.style.cssText='max-width:210px;min-height:34px;padding:6px 9px;border-radius:8px;';
        select.innerHTML='<option value="todos">Todos os campeonatos</option>';
        (window.BSC_CHAMPIONSHIPS||[]).forEach(function(e){var o=document.createElement('option');o.value=e.id;o.textContent=e.name||'Campeonato';select.appendChild(o);});
        var logoPreview=document.createElement('img');logoPreview.id='scrims-championship-logo-preview';logoPreview.alt='';logoPreview.style.cssText='width:24px;height:24px;object-fit:contain;display:none;';
        select.addEventListener('change',function(){var event=(window.BSC_CHAMPIONSHIPS||[]).find(function(x){return x.id===select.value;});logoPreview.src=event&&event.logo?event.logo:'';logoPreview.style.display=event&&event.logo?'inline-block':'none';renderizarListaScrims(window.currentScrims||[]);});
        wrap.appendChild(select);wrap.appendChild(logoPreview);teamSelect.parentElement.appendChild(wrap);
    } else if(document.getElementById('scrims-championship-filter')){
        var championshipSelect=document.getElementById('scrims-championship-filter');
        var previous=championshipSelect.value;
        championshipSelect.innerHTML='<option value="todos">Todos os campeonatos</option>';
        (window.BSC_CHAMPIONSHIPS||[]).forEach(function(e){var o=document.createElement('option');o.value=e.id;o.textContent=e.name||'Campeonato';championshipSelect.appendChild(o);});
        championshipSelect.value=previous;
    }
    var championshipValue=document.getElementById('scrims-championship-filter')?document.getElementById('scrims-championship-filter').value:'todos';
    var scrims=scrimsOriginais.filter(function(s){
        var teamOk=filtroValor==='todos'||s.tANome===filtroValor||s.tBNome===filtroValor;
        var championship=campeonatoDaScrim(s);
        s.championship=championship;
        var eventOk=championshipValue==='todos'||(championship&&championship.id===championshipValue);
        return teamOk&&eventOk;
    });
    if(scrims.length===0){
        lista.innerHTML='<p style="padding:20px;color:var(--texto-secundario);font-weight:bold;grid-column:1/-1;text-align:center;">Nenhuma scrim encontrada no filtro atual.</p>';
        return;
    }
    scrims=[...scrims].sort((a,b)=>(b.ultimoUpdate||b.inicio||0)-(a.ultimoUpdate||a.inicio||0));
    var renderIndex=0, pageSize=12, moreButton=null;
    var renderNextBatch=function(){
        if(moreButton&&moreButton.parentNode)moreButton.parentNode.removeChild(moreButton);
        var fragment=document.createDocumentFragment(),batchCards=[];
        var renderEnd=Math.min(renderIndex+pageSize,scrims.length);
        for(;renderIndex<renderEnd;renderIndex++){
        const scrim=scrims[renderIndex];
        var jogosOrdenados=Array.isArray(scrim.sets)?scrim.sets:[];
        var dataJogo=function(jogo){
            return jogo&&jogo.timestamp?new Date(jogo.timestamp).toLocaleString('pt-BR',{day:'2-digit',month:'2-digit',year:'2-digit',hour:'2-digit',minute:'2-digit'}):(jogo&&jogo.dataFormatada)||'Data indisponível';
        };
        var periodoScrim='Primeiro jogo: '+dataJogo(jogosOrdenados[0])+' · Último jogo: '+dataJogo(jogosOrdenados[jogosOrdenados.length-1]);
        var isTournament=(scrim.sets||[]).some(function(r){return String(r.tipo||'').toLowerCase()==='tournament';})||scrim.temMatcherino;
        var championship=scrim.championship||campeonatoDaScrim(scrim);
        var championshipLogo=championship&&championship.logo?championship.logo:'element/tournament.png';
        var icon=(isTournament||championship)?'<img src="'+esc(championshipLogo)+'" style="position:absolute;top:10px;right:12px;width:28px;height:28px;object-fit:contain;" onerror="this.style.display=\'none\'" title="'+esc(championship&&championship.name||'Torneio')+'">':'';
        var championshipLabel=championship?'<small style="display:block;color:var(--texto-secundario);font-size:10px;font-weight:800;margin-top:4px;">'+esc(championship.name)+'</small>':'';
        var aGanhou=scrim.scoreA>scrim.scoreB,bGanhou=scrim.scoreB>scrim.scoreA;
        var corA=aGanhou?'var(--winrate-color, #2ecc71)':'#fff';
        var corB=bGanhou?'var(--winrate-color, #2ecc71)':'#fff';
        var resumo=resumoVisualScrim(scrim);
        var rosterBadges=function(side){
            var key=side==='A'?'t0Full':'t1Full';
            var players=jogadoresMaisUsadosDaScrim(scrim,key);
            return '<div class="scrim-team-players">'+players.map(function(p){
                var photo=null;try{photo=window.BSC_PLAYER_PHOTO_FOR&&window.BSC_PLAYER_PHOTO_FOR(p.tag,p.name);}catch(e){}
                var initial=(p.name||'?').charAt(0).toUpperCase(),safeTag=esc(p.tag||''),safeName=esc(p.name||p.tag||'Player');
                var fallback='<span class="scrim-player-avatar scrim-player-initial bsc-player-avatar-fallback bsc-player-avatar-pending" data-bsc-remote-photo-tag="'+safeTag+'" data-bsc-remote-photo-name="'+safeName+'" title="'+safeName+'">'+initial+'</span>';
                if(!photo||!photo.image)return fallback;
                return '<span class="scrim-player-photo-wrap"><img class="scrim-player-avatar" src="'+String(photo.image).replace(/["<>]/g,'')+'" alt="'+safeName+'" title="'+safeName+'" loading="lazy" onload="var f=this.nextElementSibling;if(f)f.remove()" onerror="this.style.display=&#39;none&#39;;var f=this.nextElementSibling;f.style.display=&#39;flex&#39;;f.classList.add(&#39;bsc-player-avatar-fallback&#39;);f.classList.add(&#39;bsc-player-avatar-pending&#39;);f.setAttribute(&#39;data-bsc-remote-photo-tag&#39;,&#39;'+safeTag+'&#39;);f.setAttribute(&#39;data-bsc-remote-photo-name&#39;,&#39;'+safeName+'&#39;);if(window.BSC_HYDRATE_PLAYER_PHOTOS)window.BSC_HYDRATE_PLAYER_PHOTOS(this.parentNode,true)"><span class="scrim-player-avatar scrim-player-initial" style="display:none">'+initial+'</span></span>';
            }).join('')+'</div>';
        };
        var div=document.createElement('div');
        div.className='scrim-card';
        div.style.cssText='position:relative;display:flex;flex-direction:column;gap:12px;min-width:0;padding:20px 17px 14px;cursor:pointer;';
        div.innerHTML=
          icon+
          '<div class="scrim-card-scoreline">'+
            '<div class="scrim-team-info" style="display:flex;align-items:center;gap:9px;min-width:0;">'+
              '<img loading="lazy" src="'+teamLogoUrl(scrim.tAId)+'" class="scrim-team-logo" style="width:40px;height:40px;object-fit:contain;border-radius:6px;flex-shrink:0;" onerror="'+teamLogoOnError(scrim.tAId)+'">'+
              '<div class="scrim-team-name-wrap"><span style="font-weight:900;font-size:12px;color:'+corA+';overflow:hidden;text-overflow:ellipsis;white-space:nowrap;" title="'+scrim.tANome+'">'+scrim.tANome+'</span>'+championshipLabel+rosterBadges('A')+'</div>'+
            '</div>'+
            '<div class="scrim-score" style="font-size:25px;font-weight:900;white-space:nowrap;text-align:center;"><span style="color:'+corA+';">'+scrim.scoreA+'</span> <span style="color:var(--texto-secundario);">-</span> <span style="color:'+corB+';">'+scrim.scoreB+'</span></div>'+
            '<div class="scrim-team-info" style="display:flex;flex-direction:row-reverse;align-items:center;gap:9px;min-width:0;">'+
              '<img loading="lazy" src="'+teamLogoUrl(scrim.tBId)+'" class="scrim-team-logo" style="width:40px;height:40px;object-fit:contain;border-radius:6px;flex-shrink:0;" onerror="'+teamLogoOnError(scrim.tBId)+'">'+
              '<div class="scrim-team-name-wrap"><span style="font-weight:900;font-size:12px;color:'+corB+';overflow:hidden;text-overflow:ellipsis;white-space:nowrap;" title="'+scrim.tBNome+'">'+scrim.tBNome+'</span>'+rosterBadges('B')+'</div>'+
            '</div>'+
          '</div>'+
          '<div class="scrim-stats-strip">'+
            '<div class="scrim-stat-games"><div class="scrim-stat-count"><strong>'+resumo.sets+'</strong><small>SETS</small></div><div class="scrim-stat-count scrim-stat-count-sets"><strong>'+resumo.games+'</strong><small>GAMES</small></div></div>'+
            '<div class="scrim-stat-modes"><small>MODOS</small><div class="scrim-stat-mode-list">'+resumo.modesHtml+'</div></div>'+
            '<div class="scrim-stat-featured">'+
              '<div class="scrim-stat-highlight"><small>MAIOR WR</small>'+resumo.bestWR+'</div>'+
              '<div class="scrim-stat-highlight"><small>MAIS PICKADO</small>'+resumo.mostPicked+'</div>'+
              '<div class="scrim-stat-highlight"><small>STARR PLAYER</small>'+resumo.starPlayer+'</div>'+
            '</div>'+
          '</div>'+
          '<div class="scrim-card-foot"><span title="'+periodoScrim+'">'+periodoScrim+'</span><b>Games: '+resumo.games+'</b></div>';
        div.onclick=function(){renderizarDetalheScrim(scrim);};
        fragment.appendChild(div);
        batchCards.push(div);
        }
        lista.appendChild(fragment);
        if(batchCards.length&&window.BSC_HYDRATE_PLAYER_PHOTOS){
            var hydrateBatch=function(){
                batchCards.forEach(function(card){
                    if(card.isConnected)window.BSC_HYDRATE_PLAYER_PHOTOS(card);
                });
            };
            if(typeof window.requestIdleCallback==='function')window.requestIdleCallback(hydrateBatch,{timeout:900});
            else window.setTimeout(hydrateBatch,80);
        }
        if(renderIndex<scrims.length){
            moreButton=document.createElement('button');
            moreButton.type='button';
            moreButton.className='scrim-load-more';
            moreButton.textContent='CARREGAR MAIS ('+(scrims.length-renderIndex)+')';
            moreButton.style.cssText='grid-column:1/-1;justify-self:center;padding:11px 22px;margin:8px auto 18px;border:1px solid var(--borda-destaque);border-radius:9px;background:var(--bg-cards);color:var(--texto);font-weight:900;cursor:pointer;';
            moreButton.addEventListener('click',renderNextBatch);
            lista.appendChild(moreButton);
        }
    };
    renderNextBatch();
}

function renderizarDetalheScrim(scrim) {
    const lista = document.getElementById('scrims-lista'), detalhe = document.getElementById('scrims-detalhe');
    if (!lista || !detalhe || !scrim) return;
    scrim.sets = Array.isArray(scrim.sets) ? scrim.sets : [];
    scrim.roundsMD3 = Array.isArray(scrim.roundsMD3) ? scrim.roundsMD3 : [];
    const matchSource = scrim.temMatcherino ? 'MATCHERINO' :
        (scrim.sets.some(function (item) { return String(item.tipo || '').toLowerCase() === 'tournament'; }) ? 'TORNEIO' : 'SCRIM');
    const pageTitle = (scrim.tANome || 'Equipe A') + ' × ' + (scrim.tBNome || 'Equipe B');
    const matchPage = window.BSC_MATCH_PAGE && typeof window.BSC_MATCH_PAGE.open === 'function'
        ? window.BSC_MATCH_PAGE.open({
            title: pageTitle,
            subtitle: matchSource + ' · PLACAR ' + String(scrim.scoreA == null ? '—' : scrim.scoreA) + ' × ' +
                String(scrim.scoreB == null ? '—' : scrim.scoreB),
            onClose: function () { window.scrimAtual = null; }
        })
        : null;
    const target = matchPage ? matchPage.content : detalhe;
    if (!matchPage) { lista.style.display = 'none'; detalhe.style.display = 'block'; }

    let playersA = jogadoresMaisUsadosDaScrim(scrim, 't0Full').map(p => p.name);
    let playersB = jogadoresMaisUsadosDaScrim(scrim, 't1Full').map(p => p.name);

    let aGanhou = scrim.scoreA > scrim.scoreB, bGanhou = scrim.scoreB > scrim.scoreA;
    let corA = aGanhou ? 'var(--winrate-color, #2ecc71)' : '#fff';
    let corB = bGanhou ? 'var(--winrate-color, #2ecc71)' : '#fff';

    target.innerHTML = `
        <div class="scrim-detail-header">
            <div style="display:flex; justify-content:center; align-items:flex-start; gap:40px;">
                <div style="text-align:center;">
                    <!-- Logos maiores e sem moldura no fundo -->
                    <img src="${teamLogoUrl(scrim.tAId)}" style="height:120px; object-fit:contain; background:transparent; border:none;" onerror="${teamLogoOnError(scrim.tAId)}">
                    <div style="font-size:11px; color:var(--texto-secundario); display:flex; gap:8px; justify-content:center; margin-top:8px; font-weight:bold;">${playersA.map(p => `<span>${p}</span>`).join('')}</div>
                </div>
                <div style="font-size:42px; font-weight:900; line-height:120px;">
                    <span style="color:${corA};">${scrim.scoreA}</span> <span style="color:var(--accent-purple)">-</span> <span style="color:${corB};">${scrim.scoreB}</span>
                </div>
                <div style="text-align:center;">
                    <!-- Logos maiores e sem moldura no fundo -->
                    <img src="${teamLogoUrl(scrim.tBId)}" style="height:120px; object-fit:contain; background:transparent; border:none;" onerror="${teamLogoOnError(scrim.tBId)}">
                    <div style="font-size:11px; color:var(--texto-secundario); display:flex; gap:8px; justify-content:center; margin-top:8px; font-weight:bold;">${playersB.map(p => `<span>${p}</span>`).join('')}</div>
                </div>
            </div>
        </div>
        
        <aside class="scrim-matches-sidebar">
            <div class="scrim-matches-title">PARTIDAS JOGADAS <span>${scrim.roundsMD3.length}</span><b class="scrim-sets-total">SETS ${scrim.sets.length}</b></div>
            <div class="scrim-rounds-container" id="rounds-scroll">
        ${scrim.roundsMD3.map((r, i) => {
            const empate = !!r.empate || r.scoreA === r.scoreB;
            let venceuA = !empate && r.vencedor === r.tAId;
            let corRound = empate ? 'var(--texto-secundario, #9aa9bd)' : (venceuA ? 'var(--winrate-color, #2ecc71)' : 'var(--loss-color, #e74c3c)');
            let nomeVencedorRound = empate ? 'EMPATE' : (venceuA ? r.tANome : r.tBNome);
            let idVencedorRound = empate ? 'unknow' : (venceuA ? r.tAId : r.tBId);
            return `<div class="scrim-round-btn ${i === 0 ? 'active' : ''}" onclick="window.selecionarRoundMD3(${i}, this)" style="flex:0 0 auto; padding: 10px;">
                <div style="display: flex; align-items: baseline; gap: 6px; margin-bottom: 5px;">
                    <!-- Número do round maior -->
                    <span style="font-size:15px; font-weight:900; color:var(--accent-purple);">ROUND ${i+1}</span>
                    <!-- Placar da série ao lado e menor -->
                    <span style="font-size:11px; font-weight:bold; color:var(--texto-secundario);">(Série: ${r.scoreA}-${r.scoreB})</span>
                </div>
                <div class="scrim-round-team-logo-wrap" title="${nomeVencedorRound}">
                    <img class="scrim-round-team-logo" src="${teamLogoUrl(idVencedorRound)}" onerror="${teamLogoOnError(idVencedorRound)}">
                    <img class="scrim-round-mode-logo" src="element/modes/${formatImg(r.modo)}.png" onerror="this.style.display='none'" title="${r.modo}">
                </div>
                <span style="display:block; margin-top:4px; font-size:11px; font-weight:900; color:${corRound}; max-width:120px; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;" title="${nomeVencedorRound}">${nomeVencedorRound}</span>
            </div>`;
        }).join('')}
            </div>
        </aside>
        <div id="round-view-container" style="margin-top: 25px;"></div>
    `;
    window.scrimAtual = scrim; 
    if (scrim.roundsMD3.length) window.selecionarRoundMD3(0, target.querySelector('.scrim-round-btn'));
    else target.querySelector('#round-view-container').innerHTML = '<div class="bsc-analysis-empty">Não há rounds completos disponíveis para esta série.</div>';
}

window.selecionarRoundMD3 = function(index, btnElement) {
    window.__BSC_SELECTED_ROUND_INDEX = Number(index) || 0;
    const matchPageRoot = document.getElementById('bsc-match-page-root');
    const roundScope = matchPageRoot && !matchPageRoot.hidden ? matchPageRoot : document;
    roundScope.querySelectorAll('.scrim-round-btn').forEach(b => b.classList.remove('active'));
    if(btnElement) btnElement.classList.add('active');
    if (!window.scrimAtual || !Array.isArray(window.scrimAtual.roundsMD3)) return;
    let roundMD3 = window.scrimAtual.roundsMD3[index];
    if (!roundMD3 || !roundMD3.firstSet) return;
    let firstSet = roundMD3.firstSet;
    firstSet.t0Full = Array.isArray(firstSet.t0Full) ? firstSet.t0Full : [];
    firstSet.t1Full = Array.isArray(firstSet.t1Full) ? firstSet.t1Full : [];
    const container = document.getElementById('round-view-container');
    if (!container) return;

    const empateRound = !!roundMD3.empate || roundMD3.scoreA === roundMD3.scoreB;
    let venceuA = !empateRound && roundMD3.vencedor === window.scrimAtual.tAId;
    let corSetA = empateRound ? '#fff' : (venceuA ? 'var(--winrate-color, #2ecc71)' : '#fff');
    let corSetB = empateRound ? '#fff' : (!venceuA ? 'var(--winrate-color, #2ecc71)' : '#fff');
    const safeRoundText=value=>String(value==null?'':value).replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
    const rowsA=Array.isArray(firstSet.t0Full)?firstSet.t0Full:[];
    const rowsB=Array.isArray(firstSet.t1Full)?firstSet.t1Full:[];
    const hasStarValue=value=>{
      const text=String(value==null?'':value).trim();
      return !!text&&!/^(?:nan|null|undefined|none|n\/a|-)$/i.test(text);
    };
    const nestedStar=row=>row&&(row.starPlayer||row.star_player)||null;
    const taggedStar=row=>{
      if(!row)return false;
      const nested=nestedStar(row);
      return hasStarValue(row.star_player_tag)||hasStarValue(row.starPlayerTag)||
        hasStarValue(row.star_player_name)||hasStarValue(row.starPlayerName)||
        !!(nested&&(hasStarValue(nested.tag)||hasStarValue(nested.name)));
    };
    const normalizedStarTag=value=>String(value||'').trim().replace(/^#/,'').toUpperCase();
    const normalizedStarName=value=>String(value||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]/g,'');
    const starInfoFromSet=set=>{
      if(!set)return null;
      const setRows=[].concat(Array.isArray(set.t0Full)?set.t0Full:[],Array.isArray(set.t1Full)?set.t1Full:[]);
      const record=setRows.find(taggedStar)||(taggedStar(set)?set:null);
      if(!record)return null;
      const nested=nestedStar(record)||nestedStar(set);
      const tag=String(record.star_player_tag||record.starPlayerTag||(nested&&nested.tag)||
        set.star_player_tag||set.starPlayerTag||'').trim().toUpperCase();
      const name=String(record.star_player_name||record.starPlayerName||(nested&&nested.name)||
        set.star_player_name||set.starPlayerName||'').trim();
      if(!hasStarValue(tag)&&!hasStarValue(name))return null;
      const playerRow=setRows.find(row=>{
        const rowTag=normalizedStarTag(row&&(row.player_tag||row.tag));
        const rowName=normalizedStarName(row&&(row.player_name||row.nome_jogador||row.name));
        return (tag&&rowTag===normalizedStarTag(tag))||(name&&rowName===normalizedStarName(name));
      })||null;
      return {
        tag:hasStarValue(tag)?tag:'',
        name:hasStarValue(name)?name:'',
        brawler:String((playerRow&&(playerRow.pick||playerRow.brawler))||
          record.star_player_brawler||record.starPlayerBrawler||set.star_player_brawler||set.starPlayerBrawler||'').trim(),
        teamId:String((playerRow&&playerRow.id_time)||record.star_player_team_id||record.starPlayerTeamId||
          set.star_player_team_id||set.starPlayerTeamId||''),
        record:record
      };
    };
    const bestStarFromSets=sets=>{
      const counts=new Map();
      (Array.isArray(sets)?sets:[]).forEach(set=>{
        const info=starInfoFromSet(set);
        if(!info)return;
        const gameId=String(set.id_partida||set.id||set.timestamp||'');
        const key=normalizedStarTag(info.tag)||normalizedStarName(info.name);
        if(!key)return;
        const current=counts.get(key)||{info:info,count:0,seen:new Set()};
        if(gameId&&current.seen.has(gameId))return;
        if(gameId)current.seen.add(gameId);
        current.count++;
        if(!current.info.name&&info.name)current.info.name=info.name;
        counts.set(key,current);
      });
      return Array.from(counts.values()).sort((a,b)=>b.count-a.count||
        String(a.info.name||a.info.tag).localeCompare(String(b.info.name||b.info.tag)))[0]?.info||null;
    };
    // O primeiro jogo é a fonte correta. Se não tiver MVP informado, procura
    // nos outros jogos do mesmo round e depois usa o destaque agregado da série,
    // que é exatamente o que aparece na prévia do BATTLELOG.
    const starInfo=starInfoFromSet(firstSet)||
      bestStarFromSets(roundMD3.sets)||
      bestStarFromSets(window.scrimAtual&&window.scrimAtual.sets);
    const starRow=starInfo&&starInfo.record||null;
    const starTag=String(starInfo&&starInfo.tag||'').trim().toUpperCase();
    const starName=String(starInfo&&starInfo.name||starTag||'').trim();
    const matchesStarPlayer=row=>{
      const rowTag=normalizedStarTag(row&&(row.player_tag||row.tag));
      const rowName=normalizedStarName(row&&(row.player_name||row.nome_jogador||row.name));
      return (starTag&&rowTag===normalizedStarTag(starTag))||
        (!starTag&&starName&&rowName===normalizedStarName(starName));
    };
    const starIndexA=rowsA.findIndex(matchesStarPlayer);
    const starIndexB=rowsB.findIndex(matchesStarPlayer);
    const starRowA=starIndexA>=0?rowsA[starIndexA]:null;
    const starRowB=starIndexB>=0?rowsB[starIndexB]:null;
    const starPlayerRow=starRowA||starRowB;
    const starSideA=starIndexA>=0?true:starIndexB>=0?false:
      (starInfo&&starInfo.teamId?String(starInfo.teamId)===String(firstSet.tAId||roundMD3.tAId||window.scrimAtual.tAId):
      (starRow&&rowsA.includes(starRow)));
    const starPicks=starSideA?(firstSet.picksA||[]):(firstSet.picksB||[]);
    const starBrawler=String((starPlayerRow&&(starPlayerRow.pick||starPlayerRow.brawler))||
      (starInfo&&starInfo.brawler)||starPicks[starSideA?Math.max(0,starIndexA):Math.max(0,starIndexB)]||'').trim();
    let starPhoto=null,starAvatar='';
    try{starPhoto=window.BSC_PLAYER_PHOTO_FOR&&window.BSC_PLAYER_PHOTO_FOR(starTag,starName);}catch(_){}
    if(starPhoto&&starPhoto.image)starAvatar='<img class="bsc-round-star-avatar" src="'+safeRoundText(starPhoto.image)+'" alt="'+safeRoundText(starName)+'" loading="lazy">';
    else{try{starAvatar=window.BSC_PLAYER_AVATAR?window.BSC_PLAYER_AVATAR(starTag,starName):'';}catch(_){}}
    if(!starAvatar)starAvatar='<span class="bsc-round-star-avatar bsc-round-star-fallback">'+safeRoundText((starName.charAt(0)||'?').toUpperCase())+'</span>';
    let starPinUrl='';
    try{if(starBrawler&&window.BSC_ASSETS&&typeof window.BSC_ASSETS.pin==='function')starPinUrl=window.BSC_ASSETS.pin(starBrawler);}catch(_){}
    if(!starPinUrl&&starBrawler)starPinUrl='brawlers/'+formatImg(starBrawler)+'.png';
    const starPin=starBrawler?'<img class="bsc-round-star-brawler" src="'+safeRoundText(starPinUrl)+'" alt="'+safeRoundText(starBrawler)+'" title="'+safeRoundText(starBrawler)+'" loading="lazy" onerror="this.style.display=&#39;none&#39;">':'';
    const hasStarrPlayer=!!starInfo&&(hasStarValue(starTag)||hasStarValue(starName));
    const winnerBrawlerLabel=starBrawler?'<span class="bsc-round-star-brawler-name">'+safeRoundText(starBrawler)+'</span>':'';
    const featuredStarTeamId=String(starSideA?(roundMD3.tAId||window.scrimAtual.tAId):(roundMD3.tBId||window.scrimAtual.tBId));
    const featuredStarTeamName=String(starSideA?(roundMD3.tANome||window.scrimAtual.tANome):(roundMD3.tBNome||window.scrimAtual.tBNome));
    const featuredStarTeamLogo='<img class="bsc-round-star-team-logo" src="'+safeRoundText(teamLogoUrl(featuredStarTeamId))+'" alt="'+safeRoundText(featuredStarTeamName)+'" title="'+safeRoundText(featuredStarTeamName)+'" loading="lazy" onerror="this.onerror=null;this.src=\'element/teams/unknow.png\'">';
    const roundFeatured=hasStarrPlayer
      ?'<div class="bsc-round-featured"><span class="bsc-round-star-person"><span class="bsc-round-star-team-label">'+safeRoundText(featuredStarTeamName)+'</span><span class="bsc-round-star-identity-icons">'+featuredStarTeamLogo+'<span class="bsc-round-star-avatar-wrap">'+starAvatar+'</span></span><span class="bsc-round-star-player-name"><b>'+safeRoundText(starName||starTag||'Starr Player')+'</b><small>STARR PLAYER · CRAQUE DO GAME</small></span></span><span class="bsc-round-star-brawler-wrap">'+starPin+winnerBrawlerLabel+'</span></div>'
      :'<div class="bsc-round-featured is-empty"><span class="bsc-round-featured-empty">STARR PLAYER não registrado neste game</span></div>';
    const roundSpotlight='<div class="bsc-round-spotlight">'+roundFeatured+'</div>';

    const roundStatus = String(roundMD3.status || (roundMD3.empate ? 'EMPATE' : (roundMD3.vencedor ? 'FINALIZADO' : 'EM ANDAMENTO'))).toUpperCase();
    const roundPositionLabel = 'MAPA ' + (Number(index) + 1) + ' / ' + window.scrimAtual.roundsMD3.length;
    const scoreTeamAId = String(roundMD3.tAId || firstSet.tAId || window.scrimAtual.tAId || '');
    const scoreTeamBId = String(roundMD3.tBId || firstSet.tBId || window.scrimAtual.tBId || '');
    const scoreTeamAName = String(roundMD3.tANome || window.scrimAtual.tANome || '');
    const scoreTeamBName = String(roundMD3.tBNome || window.scrimAtual.tBNome || '');
    const scoreLogoA = '<img class="scrim-round-score-logo" src="' + safeRoundText(teamLogoUrl(scoreTeamAId)) +
        '" alt="" loading="lazy" onerror="' + teamLogoOnError(scoreTeamAId) + '">';
    const scoreLogoB = '<img class="scrim-round-score-logo" src="' + safeRoundText(teamLogoUrl(scoreTeamBId)) +
        '" alt="" loading="lazy" onerror="' + teamLogoOnError(scoreTeamBId) + '">';
    const roundScoreHtml = '<div class="scrim-round-score">' +
        '<span class="scrim-round-score-team is-a">' + scoreLogoA + '<strong>' + safeRoundText(scoreTeamAName) + '</strong></span>' +
        '<b>' + safeRoundText(roundMD3.scoreA == null ? '—' : roundMD3.scoreA) + ' × ' +
        safeRoundText(roundMD3.scoreB == null ? '—' : roundMD3.scoreB) + '</b>' +
        '<span class="scrim-round-score-team is-b"><strong>' + safeRoundText(scoreTeamBName) + '</strong>' + scoreLogoB + '</span>' +
        '</div>';
    const picksHtml = function (rows, picks, starIndex) {
        const findRosterNick = function (tag) {
            if (!tag) return '';
            const sources = [CONFIGURACAO_MANUAL_TIMES, ROSTERS_AUTOMATICOS];
            for (const source of sources) {
                if (!source || typeof source !== 'object') continue;
                for (const region of Object.keys(source)) {
                    const tiers = source[region] || {};
                    for (const tier of Object.keys(tiers)) {
                        const teams = Array.isArray(tiers[tier]) ? tiers[tier] : [];
                        for (const team of teams) {
                            const players = Array.isArray(team && team.jogadores) ? team.jogadores : [];
                            const found = players.find(function (item) {
                                return normalizarTagRoster(item && item.tag) === tag;
                            });
                            if (found && (found.nick || found.nome || found.name || found.player_name)) {
                                return String(found.nick || found.nome || found.name || found.player_name).trim();
                            }
                        }
                    }
                }
            }
            return '';
        };
        return rows.map(function (player, index) {
            const brawler = String(player && (player.pick || player.brawler) || picks[index] || '').trim();
            const rawName = String(player && (player.player_name || player.playerName || player.displayName || player.display_name) || '').trim();
            const tag = normalizarTagRoster(player && (player.player_tag || player.tag || player.playerTag));
            const rosterName = findRosterNick(tag);
            const fallbackName = String(player && (player.name || '') || '').trim();
            const name = rawName && normalizarChave(rawName) !== normalizarChave(brawler)
                ? rawName
                : (rosterName || (fallbackName && normalizarChave(fallbackName) !== normalizarChave(brawler) ? fallbackName : 'Jogador ' + (index + 1)));
            const image = 'brawlers/' + formatImg(brawler) + '.png';
            const isMvp = index === starIndex && hasStarrPlayer;
            return '<div class="scrim-pick-player ' + (isMvp ? 'is-starr-player is-mvp' : '') + '">' +
                '<img class="bsc-round-pick-brawler" src="' + safeRoundText(image) + '" alt="' + safeRoundText(brawler) +
                '" title="' + safeRoundText(brawler) + '" loading="lazy" onerror="fallbackImagem(this,\'brawlers/default.png\')">' +
                '<span class="scrim-pick-player-name">' + safeRoundText(name) + '</span>' +
                (isMvp ? '<small class="scrim-pick-player-mvp-label">MVP</small>' : '') +
                '</div>';
        }).join('');
    };container.innerHTML = `
    <div class="round-details-view">
        ${roundSpotlight}
        <div class="picks-container">
            <div class="scrim-pick-side scrim-pick-side-a">${picksHtml(rowsA, firstSet.picksA || [], starIndexA)}</div>
            <div class="scrim-map-wrap">
                ${roundScoreHtml}
                <div class="scrim-map-image-box" data-round-index="${Number(index)}">
                    <img src="element/maps/${formatImg(roundMD3.mapa)}.png" class="scrim-map-image" alt="${safeRoundText(roundMD3.mapa)}" onerror="fallbackImagem(this,'element/maps/default.png')">
                    <button type="button" class="scrim-map-nav scrim-map-nav-prev" data-round-step="-1" aria-label="Mapa anterior" title="Mapa anterior" ${Number(index) <= 0 ? 'disabled' : ''}>‹</button>
                    <button type="button" class="scrim-map-nav scrim-map-nav-next" data-round-step="1" aria-label="Próximo mapa" title="Próximo mapa" ${Number(index) >= window.scrimAtual.roundsMD3.length - 1 ? 'disabled' : ''}>›</button>
                    <div class="scrim-map-overlay">
                        <img src="element/modes/${formatImg(roundMD3.modo)}.png" class="scrim-mode-icon" alt="" onerror="this.style.display='none'">
                    </div>
                </div>
                <p class="scrim-map-title">${safeRoundText(String(roundMD3.mapa || 'MAPA NÃO INFORMADO').toUpperCase())}<small>${safeRoundText(roundMD3.modo || '')} · ${safeRoundText(roundPositionLabel)} · ${safeRoundText(roundStatus)}</small></p>
            </div>
            <div class="scrim-pick-side scrim-pick-side-b">${picksHtml(rowsB, firstSet.picksB || [], starIndexB)}</div>
        </div>
    </div>
`;
    container.querySelectorAll('[data-round-step]').forEach(function (button) {
        button.addEventListener('click', function () {
            const nextIndex = Number(window.__BSC_SELECTED_ROUND_INDEX || 0) + Number(button.getAttribute('data-round-step') || 0);
            const matchRoot = document.getElementById('bsc-match-page-root');
            const roundScope = matchRoot && !matchRoot.hidden ? matchRoot : document;
            const roundButtons = Array.from(roundScope.querySelectorAll('.scrim-round-btn'));
            if (nextIndex < 0 || nextIndex >= window.scrimAtual.roundsMD3.length) return;
            const nextButton = roundButtons[nextIndex] || null;
            window.selecionarRoundMD3(nextIndex, nextButton);
            if (nextButton && typeof nextButton.scrollIntoView === 'function') nextButton.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
        });
    });
};



// ========================================================
// RESPONSIVIDADE DA TELA SCRIMS
// Rounds = sidebar lateral. Conteúdo do round = mapa + picks ao lado.
// A mesma composição é mantida em PC/tablet/mobile, apenas escalando dimensões.
// ========================================================
(function aplicarResponsividadeScrims() {
    if (document.getElementById('scrims-responsive-style')) return;

    const style = document.createElement('style');
    style.id = 'scrims-responsive-style';
    style.textContent = `
        #scrims-detalhe {
            width: 100%;
            min-width: 0;
            display: grid !important;
            grid-template-columns: minmax(145px, 175px) minmax(0, 1fr) !important;
            grid-template-rows: auto auto !important;
            gap: 14px !important;
            align-items: start !important;
        }

        #scrims-detalhe > button,
        #scrims-detalhe > .scrim-detail-header {
            grid-column: 1 / -1 !important;
            grid-row: auto !important;
            min-width: 0;
        }

        #scrims-detalhe > .scrim-matches-sidebar {
            grid-column: 1 !important;
            grid-row: 3 !important;
            width: 100% !important;
            min-width: 0 !important;
            max-width: 100% !important;
            box-sizing: border-box !important;
            background: var(--bg-cards, #181820);
            border: 1px solid var(--borda-destaque, #30303b);
            border-radius: 10px;
            padding: 10px;
            position: sticky !important;
            top: 12px;
            align-self: start !important;
            overflow: hidden !important;
            z-index: 2;
        }

        #scrims-detalhe > #round-view-container {
            grid-column: 2 !important;
            grid-row: 3 !important;
            min-width: 0 !important;
            width: 100% !important;
            margin-top: 0 !important;
            align-self: start !important;
        }

        .scrim-matches-title {
            display: flex;
            align-items: center;
            justify-content: space-between;
            gap: 6px;
            color: #fff;
            font-size: 11px;
            font-weight: 900;
            padding: 2px 2px 9px;
            border-bottom: 1px solid var(--borda-destaque, #30303b);
            margin-bottom: 8px;
        }

        .scrim-matches-title span { color: var(--accent-purple, #e33b49); }

        #scrims-detalhe .scrim-rounds-container {
            width: 100% !important;
            min-width: 0 !important;
            max-width: 100% !important;
            display: flex !important;
            flex-direction: column !important;
            flex-wrap: nowrap !important;
            gap: 8px !important;
            margin: 0 !important;
            overflow-x: hidden !important;
            overflow-y: auto !important;
            max-height: 560px !important;
            padding-right: 3px !important;
        }

        .scrim-round-btn {
            width: 100% !important;
            min-width: 0 !important;
            flex: 0 0 auto !important;
            padding: 10px !important;
            overflow: hidden !important;
            box-sizing: border-box !important;
        }

        .scrim-round-btn img:not(.scrim-round-team-logo):not(.scrim-round-mode-logo) {
            width: 30px !important;
            height: 30px !important;
            object-fit: contain !important;
            display: block;
            margin: 2px auto 0;
        }

        .scrim-round-team-logo-wrap {
            width: 58px !important;
            height: 58px !important;
        }

        .scrim-round-team-logo {
            width: 52px !important;
            height: 52px !important;
        }

        .scrim-round-mode-logo {
            top: -6px !important;
            right: -9px !important;
            width: 18px !important;
            height: 18px !important;
        }

        .scrim-round-btn > div { min-width: 0; flex-wrap: wrap; }
        .scrim-round-btn span { overflow: hidden; text-overflow: ellipsis; }

        /* Cards de round compactos, sem ocupar toda a largura disponível. */
        #scrims-detalhe .scrim-rounds-container,
        .bsc-match-page-content .scrim-rounds-container {
            display: grid !important;
            grid-template-columns: repeat(auto-fill, minmax(118px, 150px)) !important;
            grid-auto-rows: minmax(140px, auto) !important;
            justify-content: start !important;
            align-content: start !important;
            gap: 8px !important;
            overflow-x: hidden !important;
            overflow-y: auto !important;
            max-height: 430px !important;
        }
        #scrims-detalhe .scrim-round-btn,
        .bsc-match-page-content .scrim-round-btn {
            display: flex !important;
            flex-direction: column !important;
            align-items: center !important;
            justify-content: space-between !important;
            width: 100% !important;
            max-width: 150px !important;
            min-width: 0 !important;
            min-height: 140px !important;
            aspect-ratio: 1 / 1.08 !important;
            padding: 9px 7px !important;
            gap: 7px !important;
        }
        #scrims-detalhe .scrim-round-btn > div:first-child,
        .bsc-match-page-content .scrim-round-btn > div:first-child {
            display: flex !important;
            flex-direction: column !important;
            align-items: center !important;
            justify-content: center !important;
            gap: 3px !important;
            margin: 0 !important;
        }
        #scrims-detalhe .scrim-round-team-logo-wrap,
        .bsc-match-page-content .scrim-round-team-logo-wrap {
            width: 54px !important;
            height: 54px !important;
            flex: 0 0 54px !important;
        }
        #scrims-detalhe .scrim-round-team-logo,
        .bsc-match-page-content .scrim-round-team-logo {
            width: 48px !important;
            height: 48px !important;
        }

        /* Nome abaixo do brawler e destaque dourado para o MVP/Starr Player. */
        #scrims-detalhe .scrim-pick-player,
        .bsc-match-page-content .scrim-pick-player {
            display: flex !important;
            flex-direction: column !important;
            align-items: center !important;
            justify-content: flex-start !important;
            gap: 5px !important;
            min-width: 0 !important;
            padding: 0 3px 5px !important;
            border: 0 !important;
            border-radius: 0 !important;
            background: transparent !important;
            box-shadow: none !important;
        }
        #scrims-detalhe .scrim-pick-player-name,
        .bsc-match-page-content .scrim-pick-player-name {
            display: block !important;
            max-width: 100%;
            color: #dce8f7 !important;
            font-size: 10px !important;
            line-height: 1.25 !important;
            font-weight: 850 !important;
            text-align: center !important;
            overflow: hidden;
            text-overflow: ellipsis;
            white-space: nowrap;
        }
        #scrims-detalhe .scrim-pick-player.is-mvp .bsc-round-pick-brawler,
        .bsc-match-page-content .scrim-pick-player.is-mvp .bsc-round-pick-brawler {
            outline: 3px solid #edc45b !important;
            outline-offset: 2px !important;
            filter: drop-shadow(0 0 5px rgba(237,196,91,.42));
        }
        #scrims-detalhe .scrim-pick-player.is-mvp .scrim-pick-player-name,
        .bsc-match-page-content .scrim-pick-player.is-mvp .scrim-pick-player-name {
            color: #f5cc63 !important;
            font-weight: 1000 !important;
            text-shadow: 0 0 8px rgba(237,196,91,.25);
        }
        .scrim-pick-player-mvp-label {
            display: inline-block;
            margin-top: -2px;
            color: #f5cc63;
            font-size: 8px;
            font-weight: 1000;
            letter-spacing: .1em;
        }

        .scrim-detail-header > div:first-child {
            width: 100%;
            min-width: 0;
            justify-content: center !important;
            gap: clamp(22px, 5vw, 55px) !important;
        }

        .scrim-detail-header img {
            max-width: min(160px, 18vw);
        }

        .round-details-view {
            width: 100% !important;
            min-width: 0 !important;
            overflow: hidden !important;
            box-sizing: border-box !important;
        }

        .picks-container {
            width: 100% !important;
            min-width: 0 !important;
            display: grid !important;
            grid-template-columns: minmax(120px, 1fr) minmax(250px, 330px) minmax(120px, 1fr) !important;
            align-items: center !important;
            justify-items: center !important;
            gap: clamp(18px, 4vw, 55px) !important;
            margin-top: 5px !important;
        }

        .picks-container > div { min-width: 0; max-width: 100%; }
        .picks-container > div:first-child,
        .picks-container > div:last-child {
            width: 100%;
            align-items: center !important;
            gap: 12px !important;
        }

        .picks-container > div:first-child img,
        .picks-container > div:last-child img {
            width: clamp(78px, 7vw, 105px) !important;
            height: clamp(78px, 7vw, 105px) !important;
        }

        .picks-container > div:first-child span:last-child,
        .picks-container > div:last-child span:last-child {
            max-width: 100%;
            overflow: hidden;
            text-overflow: ellipsis;
            white-space: nowrap;
            font-size: clamp(9px, 1vw, 13px) !important;
        }

        .picks-container > div:first-child > div > span:first-child,
        .picks-container > div:last-child > div > span:first-child {
            font-size: clamp(8px, .9vw, 11px) !important;
            padding: 2px 5px !important;
            top: -6px !important;
            left: -5px !important;
        }

        .picks-container > div:nth-child(2) {
            width: 100% !important;
            max-width: 330px !important;
        }

        .scrim-map-wrap { width: 100%; }

        .scrim-map-image-box {
            position: relative;
            width: min(330px, 100%);
            margin: 0 auto;
            display: inline-block;
        }

        .scrim-map-image {
            display: block;
            width: 100% !important;
            max-width: 330px !important;
            height: auto !important;
            max-height: 430px !important;
            object-fit: contain !important;
            border-radius: 10px;
            border: 2px solid var(--borda-destaque);
        }

        .scrim-map-overlay {
            position: absolute;
            top: 7px;
            left: 7px;
            display: flex;
            flex-direction: column;
            align-items: center;
            gap: 5px;
            z-index: 4;
        }

        .scrim-mode-icon {
            width: 30px !important;
            height: 30px !important;
            object-fit: contain !important;
            filter: drop-shadow(0 2px 3px rgba(0,0,0,.65));
        }

        .scrim-pick-order {
            width: 25px;
            height: 25px;
            border-radius: 50%;
            display: flex;
            align-items: center;
            justify-content: center;
            background: rgba(10,10,15,.88);
            border: 2px solid #fff;
            color: #fff;
            font-size: 12px;
            font-weight: 900;
            box-shadow: 0 2px 5px rgba(0,0,0,.6);
        }

        @media (max-width: 1100px) {
            #scrims-detalhe { grid-template-columns: 140px minmax(0, 1fr) !important; }
            .picks-container {
                grid-template-columns: minmax(85px, 1fr) minmax(180px, 280px) minmax(85px, 1fr) !important;
                gap: 12px !important;
            }
            .picks-container > div:first-child img,
            .picks-container > div:last-child img {
                width: 72px !important;
                height: 72px !important;
            }
            .scrim-map-image-box { width: min(280px, 100%); }
            .scrim-map-image { max-width: 280px !important; max-height: 360px !important; }
        }

        @media (max-width: 700px) {
            #scrims-detalhe {
                grid-template-columns: clamp(86px, 24vw, 115px) minmax(0, 1fr) !important;
                gap: 7px !important;
            }
            #scrims-detalhe > .scrim-matches-sidebar { padding: 7px !important; }
            #scrims-detalhe .scrim-rounds-container { max-height: 440px !important; }
            .scrim-round-btn { padding: 7px 5px !important; }
            .scrim-round-btn img:not(.scrim-round-team-logo):not(.scrim-round-mode-logo) { width: 24px !important; height: 24px !important; }
            .scrim-round-team-logo-wrap { width: 44px !important; height: 44px !important; }
            .scrim-round-team-logo { width: 40px !important; height: 40px !important; }
            .scrim-round-mode-logo { width: 15px !important; height: 15px !important; top: -5px !important; right: -7px !important; }
            .scrim-detail-header > div:first-child { gap: 10px !important; }
            .scrim-detail-header img { height: 62px !important; width: 76px !important; }
            .scrim-detail-header div[style*="font-size:42px"] { font-size: 28px !important; line-height: 1 !important; }
            .scrim-matches-title { font-size: 9px !important; }
            .picks-container {
                grid-template-columns: minmax(55px, 1fr) minmax(95px, 29%) minmax(55px, 1fr) !important;
                gap: 4px !important;
            }
            .picks-container > div:first-child,
            .picks-container > div:last-child { gap: 5px !important; }
            .picks-container > div:first-child img,
            .picks-container > div:last-child img {
                width: clamp(38px, 10vw, 55px) !important;
                height: clamp(38px, 10vw, 55px) !important;
            }
            .picks-container > div:first-child span:last-child,
            .picks-container > div:last-child span:last-child { font-size: 8px !important; }
            .scrim-map-image-box { width: min(155px, 100%); }
            .scrim-map-image { max-width: 155px !important; max-height: 255px !important; }
            .scrim-map-overlay { top: 4px; left: 4px; gap: 3px; }
            .scrim-mode-icon { width: 21px !important; height: 21px !important; }
            .scrim-pick-order { width: 19px; height: 19px; font-size: 9px; border-width: 1px; }
        }

        @media (max-width: 380px) {
            #scrims-detalhe { grid-template-columns: 76px minmax(0, 1fr) !important; gap: 5px !important; }
            #scrims-detalhe > .scrim-matches-sidebar { padding: 5px !important; }
            #scrims-detalhe .scrim-rounds-container { max-height: 360px !important; }
            .scrim-round-btn > div { display: block !important; }
            .scrim-round-btn > div span { display: block; text-align: center; width: 100%; }
            .scrim-map-image-box { width: 125px; }
            .scrim-map-image { max-width: 125px !important; max-height: 220px !important; }
            .picks-container > div:first-child img,
            .picks-container > div:last-child img { width: 32px !important; height: 32px !important; }
        }
    `;
    style.textContent += `
      /* Rounds em uma única faixa horizontal, sem quebrar em várias linhas. */
      #scrims-detalhe { grid-template-columns: minmax(0,1fr) !important; gap: 12px !important; }
      #scrims-detalhe > .scrim-matches-sidebar { grid-column: 1 / -1 !important; grid-row: 2 !important; position: relative !important; top: auto !important; overflow: visible !important; padding: 8px 10px !important; }
      #scrims-detalhe > #round-view-container { grid-column: 1 / -1 !important; grid-row: 3 !important; width: 100% !important; }
      #scrims-detalhe .scrim-rounds-container, .bsc-match-page-content .scrim-rounds-container { display: flex !important; flex-flow: row nowrap !important; justify-content: flex-start !important; align-items: stretch !important; gap: 9px !important; overflow-x: auto !important; overflow-y: hidden !important; max-height: none !important; padding: 4px 2px 12px !important; scroll-snap-type: x proximity; }
      #scrims-detalhe .scrim-round-btn, .bsc-match-page-content .scrim-round-btn { flex: 0 0 112px !important; width: 112px !important; max-width: 112px !important; min-width: 112px !important; min-height: 128px !important; aspect-ratio: 1 / 1.12 !important; scroll-snap-align: start; }
      .bsc-match-page-content .round-details-view { width: 100% !important; }
      .bsc-match-page-content .picks-container, #round-view-container .picks-container { grid-template-columns: minmax(0,1fr) minmax(300px, min(42vw, 460px)) minmax(0,1fr) !important; gap: clamp(8px,1.5vw,18px) !important; align-items: center !important; }
      .bsc-match-page-content .scrim-map-image-box, #round-view-container .scrim-map-image-box { width: min(460px,100%) !important; max-width: 460px !important; }
      .bsc-match-page-content .scrim-map-image, #round-view-container .scrim-map-image { width: 100% !important; max-width: 460px !important; max-height: 600px !important; }
      .bsc-match-page-content .scrim-pick-side, #round-view-container .scrim-pick-side { display: flex !important; flex-direction: column !important; align-items: center !important; justify-content: center !important; gap: 8px !important; }
      .bsc-match-page-content .scrim-pick-player img, #round-view-container .scrim-pick-player img, #scrims-detalhe .scrim-pick-player img { width: clamp(88px,9vw,120px) !important; height: clamp(88px,9vw,120px) !important; }
      .bsc-match-page-content .scrim-pick-side-b .scrim-pick-player img, #round-view-container .scrim-pick-side-b .scrim-pick-player img, #scrims-detalhe .scrim-pick-side-b .scrim-pick-player img { transform: scaleX(-1) !important; }
      .scrim-round-score-team { display:flex!important; align-items:center!important; gap:7px!important; min-width:0!important; font-size:10px!important; font-weight:900!important; color:#eaf2fd!important; overflow:hidden!important; }
      .scrim-round-score-team.is-b { justify-content:flex-end!important; text-align:right!important; }
      .scrim-round-score-team strong { min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
      .scrim-round-score-logo { width:34px!important; height:34px!important; flex:0 0 34px; object-fit:contain!important; }
      .scrim-round-score-team.is-b .scrim-round-score-logo { order:2; }
      .scrim-pick-bans { display: flex; align-items: center; justify-content: center; flex-wrap: wrap; gap: 5px; margin: 0 0 4px; max-width: 100%; }
      .scrim-pick-bans>b { flex-basis: 100%; color: #8eb9e1; font-size: 8px; letter-spacing: .08em; text-align: center; }
      .scrim-pick-bans>small { color: #8297ae; font-size: 8px; }
      .scrim-pick-ban { display: inline-flex; align-items: center; gap: 3px; padding: 2px 4px; border: 1px solid #6b5360; border-radius: 5px; background: rgba(75,35,48,.3); }
      .scrim-pick-ban img { width: 30px !important; height: 30px !important; object-fit: contain; filter: grayscale(1); opacity: .85; }
      .scrim-pick-ban small { max-width: 55px; color: #c0aab5; font-size: 7px; overflow: hidden; text-overflow: ellipsis; }
      .scrim-map-image-box { position: relative; }
      .scrim-map-nav { position: absolute; z-index: 7; top: 50%; transform: translateY(-50%); width: 38px; height: 56px; border: 1px solid rgba(54,178,105,.65); border-radius: 9px; background: rgba(7,25,15,.92); color: #f5f7f1; font-size: 34px; line-height: 1; font-weight: 900; cursor: pointer; box-shadow: 0 4px 14px rgba(0,0,0,.35); }
      .scrim-map-nav:hover { background: rgba(26,103,58,.96); }
      .scrim-map-nav:disabled { opacity: .28; cursor: not-allowed; }
      .scrim-map-nav-prev { left: 8px; }
      .scrim-map-nav-next { right: 8px; }
      .scrim-map-title small { display: block; margin-top: 4px; color: #9bb5cf; font-size: 9px; }
      @media(max-width:900px){
        .bsc-match-page-content .picks-container, #round-view-container .picks-container { grid-template-columns: minmax(0,1fr) minmax(240px,38vw) minmax(0,1fr) !important; gap: 6px !important; }
        .bsc-match-page-content .scrim-pick-player img, #round-view-container .scrim-pick-player img { width: 68px !important; height: 68px !important; }
        .scrim-pick-ban img { width: 24px !important; height: 24px !important; }
      }
      @media(max-width:620px){
        #scrims-detalhe .scrim-round-btn, .bsc-match-page-content .scrim-round-btn { flex-basis: 98px !important; width: 98px !important; min-width: 98px !important; max-width: 98px !important; min-height: 118px !important; }
        .bsc-match-page-content .picks-container, #round-view-container .picks-container { grid-template-columns: minmax(0,1fr) minmax(165px,34vw) minmax(0,1fr) !important; gap: 3px !important; }
        .bsc-match-page-content .scrim-map-image-box, #round-view-container .scrim-map-image-box { width: min(100%,260px) !important; }
        .bsc-match-page-content .scrim-map-image, #round-view-container .scrim-map-image { max-width: 260px !important; max-height: 350px !important; }
        .bsc-match-page-content .scrim-pick-player img, #round-view-container .scrim-pick-player img { width: clamp(42px,10vw,60px) !important; height: clamp(42px,10vw,60px) !important; }
        .scrim-map-nav { width: 28px; height: 42px; font-size: 26px; }
        .scrim-pick-ban img { width: 19px !important; height: 19px !important; }
      }
    `;
    document.head.appendChild(style);
})();

// ==========================================
// 9. FUNÇÃO PARA ORDENAR TABELAS (META)
// ==========================================
function tornarTabelasOrdenaveis() {
    document.querySelectorAll('table.excel-table').forEach(table => {
        const headers = table.querySelectorAll('th');
        headers.forEach((th, index) => {
            th.style.cursor = 'pointer';
            th.title = "Clique para ordenar";
            
            // Remove listener antigo se existir (evita duplicidade caso seja chamado várias vezes)
            const newTh = th.cloneNode(true);
            th.parentNode.replaceChild(newTh, th);
            
            newTh.addEventListener('click', () => {
                const tbody = table.querySelector('tbody');
                if (!tbody) return;
                const rows = Array.from(tbody.querySelectorAll('tr'));
                const isAscending = newTh.classList.contains('asc');
                
                table.querySelectorAll('th').forEach(h => h.classList.remove('asc', 'desc'));
                newTh.classList.add(isAscending ? 'desc' : 'asc');
                
                rows.sort((rowA, rowB) => {
                    let cellA = rowA.children[index].innerText.trim();
                    let cellB = rowB.children[index].innerText.trim();
                    
                    const parseCell = (val) => {
                        let num = parseFloat(val.replace('%', '').replace(',', '.'));
                        return isNaN(num) ? val : num;
                    };
                    
                    let valA = parseCell(cellA);
                    let valB = parseCell(cellB);
                    
                    if (typeof valA === 'string' && typeof valB === 'string') {
                        return isAscending ? valB.localeCompare(valA) : valA.localeCompare(valB);
                    } else {
                        return isAscending ? valA - valB : valB - valA;
                    }
                });
                tbody.append(...rows);
            });
        });
    });
}

// ==========================================
// MÓDULO MAPAS: RENDERIZAÇÃO E ESTATÍSTICAS
// ==========================================

function renderizarSidebarMapas() {
    const sidebar = document.getElementById('sidebar-mapas');
    if (!sidebar) return;

    // dadosFiltrados já respeita os filtros de data e demais filtros ativos.
    // Cada id_partida conta uma única vez por mapa, não uma vez por jogador.
    const mapas = new Map();
    (dadosFiltrados || []).forEach(row => {
        const modo = row.modo || "Desconhecido";
        const mapa = row.mapa || "Desconhecido";
        if (mapa === "Desconhecido") return;
        if (!mapas.has(mapa)) mapas.set(mapa, {count:0, modes:new Map(), seen:new Set()});
        const item = mapas.get(mapa);
        const id = String(row.id_partida || "");
        if (id && !item.seen.has(id)) {
            item.seen.add(id);
            item.count++;
            item.modes.set(modo, (item.modes.get(modo) || 0) + 1);
        }
    });
    const top3 = Array.from(mapas.entries())
        .map(([name,data]) => ({name,count:data.count,modes:data.modes}))
        .sort((a,b) => b.count-a.count || a.name.localeCompare(b.name,'pt-BR'))
        .slice(0,3);
    if (!top3.length) {
        sidebar.innerHTML = '<h3>TOP 3 MAPAS MAIS JOGADOS</h3><p>Sem mapas nos filtros atuais.</p>';
        return;
    }
    const modeOrder = Array.from(new Set(top3.flatMap(x => Array.from(x.modes.keys())))).sort();
    let html = '<h3 style="margin-bottom:15px;color:var(--accent-hover,#fff)">TOP 3 MAPAS MAIS JOGADOS</h3>';
    modeOrder.forEach(modo => {
        const maps = top3.filter(x => x.modes.has(modo));
        if (!maps.length) return;
        html += '<div style="margin-bottom:15px"><div style="display:flex;align-items:center;gap:10px;font-weight:bold;font-size:14px;background:rgba(255,255,255,.05);padding:8px;border-radius:4px"><img src="element/modes/' + formatImg(modo) + '.png" style="width:20px" onerror="fallbackImagem(this,\'element/modes/default.png\')">' + String(modo).toUpperCase() + '</div><div style="padding-left:10px;margin-top:5px">';
        maps.forEach(item => {
            const safeMode = String(modo).replace(/\\/g,'\\\').replace(/'/g,"\'");
            const safeMap = String(item.name).replace(/\\/g,'\\\').replace(/'/g,"\'");
            html += '<div class="sidebar-item" onclick="selecionarMapa(\'' + safeMode + '\',\'' + safeMap + '\')" style="display:flex;align-items:center;gap:8px;padding:6px;cursor:pointer;font-size:13px"><img src="element/maps/' + formatImg(item.name) + '.png" style="width:30px;height:30px;object-fit:cover;border-radius:4px" onerror="fallbackImagem(this,\'element/maps/default.png\')"><span>' + item.name + '</span><small style="margin-left:auto">' + item.count + ' partidas</small></div>';
        });
        html += '</div></div>';
    });
    sidebar.innerHTML = html;
}
function selecionarMapa(modo, mapa) {
    mapaSelecionadoInfo = { modo, mapa };
    renderizarDetalhesMapa(modo, mapa);
}

function renderizarDetalhesMapa(modo, mapa) {
    const painel = document.getElementById('painel-info-mapa');
    if(!painel) return;

    // 1. Filtrar dados exclusivos deste mapa e modo
    let dadosMapa = dadosFiltrados.filter(r => r.modo === modo && r.mapa === mapa);
    const bansDoMapa = (Array.isArray(dadosBansFiltrados) ? dadosBansFiltrados : [])
        .filter(r => normalizarChave(r.modo) === normalizarChave(modo) &&
                     normalizarChave(r.mapa) === normalizarChave(mapa));
    if(dadosMapa.length === 0 && bansDoMapa.length === 0) {
        painel.innerHTML = `<p>Sem dados para este mapa nos filtros atuais.</p>`;
        return;
    }

    // 2. Agrupar por Partida e por Time para formar as Composições (3 Brawlers)
    let partidasAgrupadas = {}; 
    dadosMapa.forEach(r => {
        if(!partidasAgrupadas[r.id_partida]) partidasAgrupadas[r.id_partida] = {};
        if(!partidasAgrupadas[r.id_partida][r.id_time]) partidasAgrupadas[r.id_partida][r.id_time] = { brawlers: [], win: parseInt(r.win) === 1, timeNome: r.nome_time, data: r.data_adicao };
        partidasAgrupadas[r.id_partida][r.id_time].brawlers.push((r.pick||'').toUpperCase());
    });

    let statsBrawlers = {};
    let statsClasses = {};
    let statsComps = {};
    let statsSinergias = {};
    let statsTimes = {};
    let historicoTimes = {}; // Para guardar as últimas comps de cada time

    let totalTimesJogaram = 0; // Usado para calcular o PickRate% base de Comps e Times

    Object.values(partidasAgrupadas).forEach(timesNaPartida => {
        Object.entries(timesNaPartida).forEach(([idTime, dadosTime]) => {
            if(dadosTime.brawlers.length !== 3) return; // Só avalia times com 3 picks registrados
            totalTimesJogaram++;

            let win = dadosTime.win;
            let brawlersOrdenados = [...dadosTime.brawlers].sort();
            
            // --- Brawlers Individuais ---
            brawlersOrdenados.forEach(b => {
                if(!statsBrawlers[b]) statsBrawlers[b] = { picks: 0, wins: 0 };
                statsBrawlers[b].picks++;
                if(win) statsBrawlers[b].wins++;
                const classeBrawler = window.BSC_BRAWLER_CLASS && window.BSC_BRAWLER_CLASS.classOf
                    ? window.BSC_BRAWLER_CLASS.classOf(b) : (window.BSC_ASSETS && window.BSC_ASSETS.brawler(b) ? window.BSC_ASSETS.brawler(b).cls : '');
                if (classeBrawler) {
                    if(!statsClasses[classeBrawler]) statsClasses[classeBrawler] = {picks:0,wins:0};
                    statsClasses[classeBrawler].picks++;
                    if(win) statsClasses[classeBrawler].wins++;
                }
            });

            // --- Composições (3 Juntos) ---
            let compKey = brawlersOrdenados.join(' + ');
            if(!statsComps[compKey]) statsComps[compKey] = { picks: 0, wins: 0, brawlers: brawlersOrdenados };
            statsComps[compKey].picks++;
            if(win) statsComps[compKey].wins++;

            // --- Sinergias (2 Juntos) ---
            let pares = [
                [brawlersOrdenados[0], brawlersOrdenados[1]].join(' + '),
                [brawlersOrdenados[0], brawlersOrdenados[2]].join(' + '),
                [brawlersOrdenados[1], brawlersOrdenados[2]].join(' + ')
            ];
            pares.forEach(par => {
                if(!statsSinergias[par]) statsSinergias[par] = { picks: 0, wins: 0, brawlers: par.split(' + ') };
                statsSinergias[par].picks++;
                if(win) statsSinergias[par].wins++;
            });

            // --- Times ---
            if(!statsTimes[idTime]) statsTimes[idTime] = { nome: dadosTime.timeNome, matches: 0, wins: 0 };
            statsTimes[idTime].matches++;
            if(win) statsTimes[idTime].wins++;

            // --- Histórico de Comps do Time (Para o click) ---
            if(!historicoTimes[idTime]) historicoTimes[idTime] = [];
            historicoTimes[idTime].push({ comp: brawlersOrdenados, win: win, data: parseDateBR(dadosTime.data) || 0 });
        });
    });

    // Ordenar históricos (mais recentes primeiro)
    Object.keys(historicoTimes).forEach(id => {
        historicoTimes[id].sort((a,b) => b.data - a.data);
    });

    // Formatar arrays para renderização
    const formatRow = (obj, totalBase) => {
        let pr = ((obj.picks || obj.matches) / totalBase * 100).toFixed(1);
        let wr = ((obj.wins / (obj.picks || obj.matches)) * 100).toFixed(1);
        return { ...obj, pr, wr };
    };

    let arrBrawlers = Object.entries(statsBrawlers).map(([nome, d]) => formatRow({...d, nome}, totalTimesJogaram)).sort((a,b) => b.picks - a.picks);
    let arrComps = Object.values(statsComps).map(d => formatRow(d, totalTimesJogaram)).sort((a,b) => b.picks - a.picks).slice(0,5);
    let arrSinergias = Object.values(statsSinergias).map(d => formatRow(d, totalTimesJogaram)).sort((a,b) => b.picks - a.picks).slice(0,5);
    let arrTimes = Object.entries(statsTimes).map(([id, d]) => formatRow({...d, id}, totalTimesJogaram)).sort((a,b) => b.matches - a.matches).slice(0, 10);

    let cleanMap = formatImg(mapa);
    let cleanMode = formatImg(modo);

    // Salvar o histórico globalmente para o popup de clique
    window.historicoTimesMapa = historicoTimes;

    let html = `
        <!-- Cabeçalho do Mapa (Foto Média + Título) -->
        <div style="display: flex; gap: 20px; align-items: center; margin-bottom: 25px; background: rgba(0,0,0,0.2); padding: 15px; border-radius: 8px;">
            <img src="element/maps/${cleanMap}.png" style="width: 250px; height: 140px; object-fit: cover; border-radius: 8px; border: 2px solid var(--borda-destaque);" onerror="fallbackImagem(this,'element/maps/default.png')">
            <div>
                <div style="display:flex; align-items:center; gap:8px; margin-bottom:5px;">
                    <img src="element/modes/${cleanMode}.png" style="width:24px;" onerror="fallbackImagem(this,'element/modes/default.png')">
                    <span style="color:var(--texto-secundario); font-weight:bold;">${modo.toUpperCase()}</span>
                </div>
                <h2 style="font-size: 32px; margin: 0;">${mapa}</h2>
                <div style="margin-top:10px; font-size:12px; color:#888;">Total de Partidas no Filtro: ${totalTimesJogaram / 2}</div>
            </div>
        </div>



        <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 20px;">
            
            <!-- Principais Comps (3 Brawlers) -->
            <div style="background: var(--bg-geral); padding: 15px; border-radius: 8px; border: 1px solid var(--borda-destaque);">
                <h3 style="margin-bottom: 15px; font-size: 14px;">👑 PRINCIPAIS COMPS (3 JUNTOS)</h3>
                <table class="excel-table" style="width: 100%;">
                    <thead><tr><th style="text-align:left;">Composição</th><th>P</th><th>PR%</th><th>W</th><th>WR%</th></tr></thead>
                    <tbody>
                        ${arrComps.map(c => `
                            <tr>
                                <td style="text-align:left; display:flex; gap:5px;">
                                    <img src="brawlers/${formatImg(c.brawlers[0])}.png" style="width:24px; border-radius:4px;" onerror="fallbackImagem(this,'brawlers/default.png')">
                                    <img src="brawlers/${formatImg(c.brawlers[1])}.png" style="width:24px; border-radius:4px;" onerror="fallbackImagem(this,'brawlers/default.png')">
                                    <img src="brawlers/${formatImg(c.brawlers[2])}.png" style="width:24px; border-radius:4px;" onerror="fallbackImagem(this,'brawlers/default.png')">
                                </td>
                                <td>${c.picks}</td><td style="color:gray;">${c.pr}%</td><td>${c.wins}</td><td class="winrate-cell">${c.wr}%</td>
                            </tr>
                        `).join('')}
                    </tbody>
                </table>
            </div>

            <!-- Principais Sinergias (2 Brawlers) -->
            <div style="background: var(--bg-geral); padding: 15px; border-radius: 8px; border: 1px solid var(--borda-destaque);">
                <h3 style="margin-bottom: 15px; font-size: 14px;">🤝 PRINCIPAIS SINERGIAS (2 JUNTOS)</h3>
                <table class="excel-table" style="width: 100%;">
                    <thead><tr><th style="text-align:left;">Sinergia</th><th>P</th><th>PR%</th><th>W</th><th>WR%</th></tr></thead>
                    <tbody>
                        ${arrSinergias.map(c => `
                            <tr>
                                <td style="text-align:left; display:flex; gap:5px; align-items:center;">
                                    <img src="brawlers/${formatImg(c.brawlers[0])}.png" style="width:24px; border-radius:4px;" onerror="fallbackImagem(this,'brawlers/default.png')">
                                    <span style="font-size:12px; color:gray;">+</span>
                                    <img src="brawlers/${formatImg(c.brawlers[1])}.png" style="width:24px; border-radius:4px;" onerror="fallbackImagem(this,'brawlers/default.png')">
                                </td>
                                <td>${c.picks}</td><td style="color:gray;">${c.pr}%</td><td>${c.wins}</td><td class="winrate-cell">${c.wr}%</td>
                            </tr>
                        `).join('')}
                    </tbody>
                </table>
            </div>
            
            <!-- Melhores Brawlers no Mapa -->
            <div style="background: var(--bg-geral); padding: 15px; border-radius: 8px; border: 1px solid var(--borda-destaque);">
                <h3 style="margin-bottom: 15px; font-size: 14px;">⭐ MELHORES BRAWLERS</h3>
                <div style="max-height: 250px; overflow-y: auto;">
                    <table class="excel-table" style="width: 100%;">
                        <thead><tr><th style="text-align:left;">Brawler</th><th>P</th><th>PR%</th><th>W</th><th>WR%</th></tr></thead>
                        <tbody>
                            ${arrBrawlers.map(b => `
                                <tr>
                                    <td style="text-align:left; font-weight:bold;">
                                        <img src="brawlers/${formatImg(b.nome)}.png" style="width:20px; vertical-align:middle; margin-right:5px; border-radius:4px;" onerror="fallbackImagem(this,'brawlers/default.png')">
                                        ${b.nome}
                                    </td>
                                    <td>${b.picks}</td><td style="color:gray;">${b.pr}%</td><td>${b.wins}</td><td class="winrate-cell">${b.wr}%</td>
                                </tr>
                            `).join('')}
                        </tbody>
                    </table>
                </div>
            </div>

            <!-- Melhores Times no Mapa -->
            <div style="background: var(--bg-geral); padding: 15px; border-radius: 8px; border: 1px solid var(--borda-destaque);">
                <h3 style="margin-bottom: 15px; font-size: 14px;">🛡️ MELHORES TIMES NESTE MAPA</h3>
                <div style="max-height: 250px; overflow-y: auto;">
                    <table class="excel-table" style="width: 100%;">
                        <thead><tr><th style="text-align:left;">Time (Clique)</th><th>Partidas</th><th>W</th><th>WR%</th></tr></thead>
                        <tbody>
                            ${arrTimes.map(t => `
                                <tr style="cursor:pointer;" onclick="mostrarHistoricoTimeMapa('${String(t.id).replace(/'/g, "\'")}', '${String(t.nome).replace(/'/g, "\'")}', '${String(modo).replace(/'/g, "\'")}')" onmouseover="this.style.background='rgba(255,255,255,0.05)'" onmouseout="this.style.background='transparent'">
                                    <td style="text-align:left; font-weight:bold; display:flex; align-items:center; gap:8px;">
                                        <img src="${teamLogoUrl(t.id)}" style="width:20px; border-radius:4px;" onerror="this.onerror=null; this.src='${teamLogoFallback(t.id)}';">
                                        ${t.nome}
                                    </td>
                                    <td>${t.matches}</td><td>${t.wins}</td><td class="winrate-cell">${t.wr}%</td>
                                </tr>
                            `).join('')}
                        </tbody>
                    </table>
                </div>
            </div>

        </div>
        
        <!-- Container Modal para Histórico de Time (escondido por padrão) -->
        <div id="modal-historico-time-mapa" style="display:none; margin-top:20px; padding:15px; background:rgba(0,0,0,0.4); border-radius:8px; border:1px solid var(--borda-destaque);">
            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:10px;">
                <h3 id="modal-historico-titulo" style="font-size:14px; margin:0;">ÚLTIMAS COMPS DO TIME</h3>
                <button onclick="document.getElementById('modal-historico-time-mapa').style.display='none'" style="background:transparent; border:none; color:white; cursor:pointer;">❌</button>
            </div>
            <div id="modal-historico-conteudo" style="display:flex; gap:15px; overflow-x:auto;"></div>
        </div>
        <section class="map-class-ranking">
            <h3>CLASSES MAIS UTILIZADAS NESTE MAPA</h3>
            <div class="map-class-ranking-grid">
                ${Object.entries(statsClasses).map(([classe, st]) => ({
                    classe, ...st, pr: Object.values(statsClasses).reduce((n,x)=>n+x.picks,0) ? st.picks/Object.values(statsClasses).reduce((n,x)=>n+x.picks,0)*100 : 0,
                    wr: st.picks ? st.wins/st.picks*100 : 0,
                    icon: window.BSC_BRAWLER_CLASS && window.BSC_BRAWLER_CLASS.classIconMarkup ? window.BSC_BRAWLER_CLASS.classIconMarkup(classe) : '<span class="bscbc-class-symbol">◆</span>'
                })).sort((a,b)=>b.picks-a.picks).map(x => `<article class="map-class-ranking-item">${x.icon}<strong>${x.classe}</strong><span>P ${x.picks}</span><span>PR ${x.pr.toFixed(1)}%</span><span>W ${x.wins}</span><b>WR ${x.wr.toFixed(1)}%</b></article>`).join('')}
            </div>
        </section>
    `;
    
    const mapBanCounts = {};
    bansDoMapa.forEach(row => {
        const name = String(row.brawler_banido || '').trim();
        if (!name) return;
        const key = name.toUpperCase();
        if (!mapBanCounts[key]) mapBanCounts[key] = { name, bans: 0, matches: new Set() };
        mapBanCounts[key].bans++;
        if (row.id_partida) mapBanCounts[key].matches.add(String(row.id_partida));
    });
    const mapBanRows = Object.values(mapBanCounts).sort((a,b) => b.bans-a.bans).slice(0,10);
    const mapBansHtml = `<section style="margin-top:18px;padding:15px;background:var(--bg-geral);border:1px solid var(--borda-destaque);border-radius:8px">
      <h3 style="margin:0 0 12px">BANS NESTE MAPA</h3>
      ${mapBanRows.length ? '<div style="overflow-x:auto"><table class="excel-table" style="width:100%"><thead><tr><th style="text-align:left">BRAWLER</th><th>BANS</th><th>PARTIDAS</th></tr></thead><tbody>' +
        mapBanRows.map(item => '<tr><td style="text-align:left"><img src="brawlers/' + formatImg(item.name) + '.png" style="width:24px;vertical-align:middle;margin-right:6px" onerror="fallbackImagem(this,\'brawlers/default.png\')">' + item.name + '</td><td>' + item.bans + '</td><td>' + item.matches.size + '</td></tr>').join('') +
        '</tbody></table></div>' : '<p style="color:var(--texto-secundario)">Nenhum ban registrado neste mapa nos filtros atuais.</p>'}
    </section>`;
    html += mapBansHtml;
    painel.innerHTML = html;
    
    // ==========================================
    // ALTERAÇÃO: Chamar a função de ordenação aqui
    // ==========================================
    tornarTabelasOrdenaveis();
}

// Mostra as 5 scrims mais recentes do time dentro do modo selecionado.
function mostrarHistoricoTimeMapa(idTime, nomeTime, modoSelecionado) {
    const modal = document.getElementById('modal-historico-time-mapa');
    const titulo = document.getElementById('modal-historico-titulo');
    const conteudo = document.getElementById('modal-historico-conteudo');
    if (!modal || !titulo || !conteudo) return;

    const escapar = valor => String(valor == null ? '' : valor).replace(/[&<>"']/g, c => ({
        '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[c]));
    const modoNorm = String(modoSelecionado || '').trim().toLowerCase();
    const scrims = Array.isArray(window.currentScrims) ? window.currentScrims : [];

    const historico = scrims.map(scrim => {
        const setsDoModo = (scrim.sets || []).filter(partida =>
            String(partida.modo || '').trim().toLowerCase() === modoNorm &&
            (String(partida.tAId) === String(idTime) || String(partida.tBId) === String(idTime))
        );
        if (!setsDoModo.length) return null;

        const timestamps = setsDoModo.map(p => Number(p.timestamp) || 0);
        const ultimoTimestamp = Math.max(...timestamps);
        const maisRecente = setsDoModo.reduce((a, b) =>
            (Number(a.timestamp) || 0) >= (Number(b.timestamp) || 0) ? a : b
        );
        const adversario = String(scrim.tAId) === String(idTime) ? scrim.tBNome : scrim.tANome;
        const vitorias = setsDoModo.filter(p => String(p.vencedor) === String(idTime)).length;
        const derrotas = setsDoModo.length - vitorias;

        return {
            adversario: adversario || 'Adversário',
            vitorias,
            derrotas,
            total: setsDoModo.length,
            ultimoTimestamp,
            data: maisRecente.dataFormatada || scrim.dataFormatada || '',
            partidas: setsDoModo.slice().sort((a, b) => (Number(b.timestamp) || 0) - (Number(a.timestamp) || 0))
        };
    }).filter(Boolean).sort((a, b) => b.ultimoTimestamp - a.ultimoTimestamp).slice(0, 5);

    titulo.textContent = `ÚLTIMAS 5 SCRIMS DE ${String(nomeTime || 'TIME').toUpperCase()} — ${String(modoSelecionado || 'MODO').toUpperCase()}`;
    conteudo.style.display = 'grid';
    conteudo.style.gridTemplateColumns = 'repeat(auto-fit, minmax(170px, 1fr))';
    conteudo.style.gap = '12px';
    conteudo.style.overflowX = 'visible';

    if (!historico.length) {
        conteudo.innerHTML = `<p style="font-size:12px;color:gray;">Nenhuma scrim recente encontrada para este time neste modo.</p>`;
    } else {
        conteudo.innerHTML = historico.map((scrim, i) => {
            const cor = scrim.vitorias === scrim.derrotas ? '#aaa' : (scrim.vitorias > scrim.derrotas ? '#4caf50' : '#f44336');
            const jogosHtml = scrim.partidas.slice(0, 3).map(partida => {
                const ganhou = String(partida.vencedor) === String(idTime);
                return `<div style="display:flex;justify-content:space-between;gap:6px;margin-top:5px;font-size:10px;color:var(--texto-secundario, #aaa);">
                    <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escapar(partida.mapa || 'Mapa')}</span>
                    <span style="white-space:nowrap;color:${ganhou ? '#4caf50' : '#f44336'};">${ganhou ? 'VITÓRIA' : 'DERROTA'}</span>
                </div>`;
            }).join('');
            const data = scrim.data ? escapar(scrim.data) : (scrim.ultimoTimestamp ? new Date(scrim.ultimoTimestamp).toLocaleString('pt-BR') : 'Data indisponível');
            return `<div style="background:var(--bg-geral, #181820);padding:12px;border-radius:8px;text-align:left;min-width:0;border:1px solid ${cor}55;">
                <div style="display:flex;justify-content:space-between;gap:8px;align-items:center;margin-bottom:7px;">
                    <span style="font-size:10px;color:gray;">SCRIM ${i + 1}</span>
                    <span style="font-size:10px;color:gray;">${data}</span>
                </div>
                <div style="font-size:12px;font-weight:bold;overflow-wrap:anywhere;">vs ${escapar(scrim.adversario)}</div>
                <div style="font-size:23px;font-weight:900;text-align:center;color:${cor};margin:7px 0;">${scrim.vitorias} - ${scrim.derrotas}</div>
                <div style="font-size:10px;color:var(--texto-secundario, #aaa);text-align:center;">${scrim.total} partida(s) neste modo</div>
                <div style="margin-top:8px;border-top:1px solid var(--borda-destaque, #333);padding-top:5px;">${jogosHtml}</div>
            </div>`;
        }).join('');
    }
    modal.style.display = 'block';
}

function aplicarCoresTabelaMeta() {
    // Nota: Os seletores (.meta-table, .brawler-name, etc.) precisarão corresponder às suas classes reais no HTML
    const linhas = document.querySelectorAll('.meta-table tbody tr'); 

    linhas.forEach(linha => {
        const nomeCell = linha.querySelector('.brawler-name');
        const prCell = linha.querySelector('.pr-cell');
        const banCell = linha.querySelector('.ban-cell');
        const brCell = linha.querySelector('.br-cell');
        const wrCell = linha.querySelector('.wr-cell');

        // Aplicando cores estáticas
        if (nomeCell) nomeCell.style.color = 'white';
        if (prCell) prCell.style.color = 'cyan';
        if (banCell) banCell.style.color = 'red';
        if (brCell) brCell.style.color = 'red';

        // Aplicando cores dinâmicas no Win Rate (WR%)
        if (wrCell) {
            const wrTexto = wrCell.textContent.replace('%', '').trim();
            const wrValor = parseFloat(wrTexto);
            
            if (!isNaN(wrValor)) {
                if (wrValor >= 90 && wrValor <= 100) {
                    wrCell.style.color = 'darkgreen';
                } else if (wrValor >= 51 && wrValor <= 89) {
                    wrCell.style.color = 'green';
                } else if (wrValor >= 40 && wrValor <= 50) {
                    wrCell.style.color = 'yellow';
                } else if (wrValor >= 21 && wrValor <= 39) {
                    wrCell.style.color = 'orange';
                } else if (wrValor >= 10 && wrValor <= 20) {
                    wrCell.style.color = 'red';
                } else if (wrValor >= 0 && wrValor <= 9) {
                    wrCell.style.color = 'darkred';
                }
            }
        }
    });
}

window.addEventListener('bscinfos:player-photos-ready',function(){if(Array.isArray(window.__BSC_LAST_SCRIMS))renderizarListaScrims(window.__BSC_LAST_SCRIMS);});

window.addEventListener('bscinfos:matcherino-brackets-ready', function () {
    if (typeof processarDadosGlobais === 'function') processarDadosGlobais();
});
