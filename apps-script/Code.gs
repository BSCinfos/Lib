/**
 * BSCinfos — entrada de cadastros de times privados.
 * A planilha fica privada na conta do administrador.
 * Senhas são verificadas contra users.js e nunca são gravadas na planilha.
 */
const USERS_URL = "https://raw.githubusercontent.com/BSCinfos/Lib/main/users.js";
const SHEET_NAME = "cadastros";
const HEADERS = [
  "request_id", "owner", "team_name", "abbreviation", "player_tag",
  "region", "created_at", "status", "submitted_at", "processed_at", "logo_url"
];

function configurarSistema() {
  const props = PropertiesService.getScriptProperties();
  let spreadsheetId = props.getProperty("SPREADSHEET_ID");
  let spreadsheet;
  if (spreadsheetId) {
    spreadsheet = SpreadsheetApp.openById(spreadsheetId);
  } else {
    spreadsheet = SpreadsheetApp.create("BSCinfos - Times privados");
    spreadsheetId = spreadsheet.getId();
    props.setProperty("SPREADSHEET_ID", spreadsheetId);
  }

  let sheet = spreadsheet.getSheetByName(SHEET_NAME);
  if (!sheet) sheet = spreadsheet.insertSheet(SHEET_NAME);
  if (sheet.getLastRow() === 0) {
    sheet.getRange(1, 1, 1, HEADERS.length).setValues([HEADERS]);
    sheet.setFrozenRows(1);
  } else {
    ensureLogoColumn_(sheet);
  }

  // Solicita antecipadamente as permissões de rede, planilha e Drive.
  // O Drive é usado para guardar logos privadas com link de visualização.
  DriveApp.getRootFolder().getId();
  const usersCheck = UrlFetchApp.fetch(USERS_URL, { muteHttpExceptions: true });
  if (usersCheck.getResponseCode() !== 200) {
    throw new Error("Não foi possível acessar users.js para validar as contas.");
  }

  let feedToken = props.getProperty("FEED_TOKEN");
  if (!feedToken) {
    feedToken = Utilities.getUuid().replace(/-/g, "") +
      Utilities.getUuid().replace(/-/g, "") +
      Utilities.getUuid().replace(/-/g, "");
    props.setProperty("FEED_TOKEN", feedToken);
  }

  Logger.log("PLANILHA PRIVADA: " + spreadsheet.getUrl());
  Logger.log("Token privado: " + (feedToken ? "já configurado (não será exibido)" : "não configurado"));
  Logger.log("Não compartilhe a planilha nem tokens privados.");
  return spreadsheet.getUrl();
}

/**
 * Invalida o token do feed anterior e gera um novo.
 * Execute manualmente uma vez quando o token anterior tiver sido exposto.
 * Copie o token do Registro de execução diretamente para o segredo do GitHub.
 */
function rotacionarTokenFeedPrivado() {
  const token = Utilities.getUuid().replace(/-/g, "") +
    Utilities.getUuid().replace(/-/g, "") +
    Utilities.getUuid().replace(/-/g, "");
  PropertiesService.getScriptProperties().setProperty("FEED_TOKEN", token);
  Logger.log("NOVO PRIVATE_TEAMS_FEED_TOKEN: " + token);
  Logger.log("Token anterior invalidado. Atualize o segredo do GitHub e não compartilhe este registro.");
  return "Token rotacionado. Atualize o segredo PRIVATE_TEAMS_FEED_TOKEN no GitHub.";
}

function doGet() {
  return outputJson({ ok: true, service: "BSCinfos private teams" });
}

function doPost(e) {
  let data = null;
  try {
    const raw = e && e.parameter && e.parameter.payload
      ? String(e.parameter.payload)
      : String(e && e.postData && e.postData.contents || "");
    if (!raw || raw.length > 650000) throw new Error("Solicitação vazia ou muito grande.");
    data = JSON.parse(raw);
    const action = String(data.action || "");

    // Emite uma sessão curta para leitura remota dos times da própria conta.
    if (action === "auth") {
      const account = String(data.account || "").trim();
      const password = String(data.password || "");
      if (!account || !password || !verifyAccount_(account, password)) {
        throw new Error("Conta ou senha inválida.");
      }
      const token = Utilities.getUuid().replace(/-/g, "") + Utilities.getUuid().replace(/-/g, "");
      const sessionKey = "private_team_session_" + sha256Hex_(token);
      CacheService.getScriptCache().put(sessionKey, account.toLowerCase(), 21600);
      return outputFrameMessage_({ ok: true, token: token }, data.nonce);
    }

    // Migra logos antigas automaticamente, usando a sessão autenticada do proprietário.
    if (action === "logoUpdate") {
      const token = String(data.token || "");
      const sessionKey = "private_team_session_" + sha256Hex_(token);
      const cache = CacheService.getScriptCache();
      const sessionOwner = token ? cache.get(sessionKey) : "";
      if (!sessionOwner) throw new Error("Sessão privada expirada. Entre novamente.");
      const teamId = clean_(data.id, 100);
      const logoData = String(data.logo || "");
      if (!/^data:image\/(png|jpeg|webp|gif);base64,[A-Za-z0-9+/=]+$/.test(logoData) || logoData.length > 550000) {
        throw new Error("A imagem da logo é inválida ou muito grande.");
      }
      const lock = LockService.getScriptLock();
      lock.waitLock(20000);
      try {
        const sheet = getSheet_();
        const values = sheet.getDataRange().getValues();
        let rowNumber = -1;
        for (let i = 1; i < values.length; i++) {
          const rowOwner = String(values[i][1] || "").trim().toLowerCase();
          if (String(values[i][0] || "") !== teamId) continue;
          if (sessionOwner !== "admin" && rowOwner !== sessionOwner) {
            throw new Error("Este time não pertence a esta conta.");
          }
          rowNumber = i + 1;
          break;
        }
        if (rowNumber < 0) throw new Error("O time não foi encontrado no cadastro central.");
        const logoUrl = saveTeamLogo_(logoData, teamId);
        ensureLogoColumn_(sheet);
        sheet.getRange(rowNumber, 11).setValue(logoUrl);
        sheet.getRange(rowNumber, 8).setValue("PENDENTE");
        sheet.getRange(rowNumber, 10).setValue("");
        cache.put(sessionKey, sessionOwner, 21600);
        return outputFrameMessage_({ ok: true, logoUrl: logoUrl }, data.nonce);
      } finally {
        lock.releaseLock();
      }
    }

    // O proprietário só recebe seus próprios times; admin recebe todos.
    if (action === "list") {
      const token = String(data.token || "");
      if (!token) throw new Error("Sessão privada ausente. Entre novamente.");
      const sessionKey = "private_team_session_" + sha256Hex_(token);
      const cache = CacheService.getScriptCache();
      const owner = cache.get(sessionKey);
      if (!owner) throw new Error("Sessão privada expirada. Entre novamente.");
      cache.put(sessionKey, owner, 21600);
      const values = getSheet_().getDataRange().getValues();
      const items = [];
      for (let i = 1; i < values.length; i++) {
        const row = values[i];
        const rowOwner = String(row[1] || "").trim().toLowerCase();
        if (owner !== "admin" && rowOwner !== owner) continue;
        items.push({
          id: String(row[0] || ""),
          owner: rowOwner,
          nome: String(row[2] || ""),
          sigla: String(row[3] || ""),
          anchor: String(row[4] || ""),
          regiao: String(row[5] || "SA"),
          createdAt: row[6] instanceof Date ? row[6].toISOString() : String(row[6] || ""),
          logoUrl: String(row[10] || "")
        });
      }
      return outputFrameMessage_({ ok: true, items: items }, data.nonce);
    }
    if (action === "register" && raw.length > 600000) {
      throw new Error("Cadastro muito grande.");
    }

    // Exporta todos os cadastros ao bot para reconciliar a planilha com o registro criptografado.
    if (action === "registry") {
      requireFeedToken_(data.token);
      const values = getSheet_().getDataRange().getValues();
      const items = [];
      for (let i = 1; i < values.length; i++) {
        const row = values[i];
        if (!row[0] || !row[1]) continue;
        items.push({
          id: String(row[0] || ""),
          owner: String(row[1] || "").trim().toLowerCase(),
          nome: String(row[2] || ""),
          sigla: String(row[3] || ""),
          anchor: String(row[4] || ""),
          regiao: String(row[5] || "SA"),
          createdAt: row[6] instanceof Date ? row[6].toISOString() : String(row[6] || ""),
          logoUrl: String(row[10] || "")
        });
      }
      return outputJson({ ok: true, items: items });
    }

    // A fila é consultada pelo GitHub Actions com o segredo no corpo, nunca na URL.
    if (action === "pending") {
      requireFeedToken_(data.token);
      const values = getSheet_().getDataRange().getValues();
      const items = [];
      for (let i = 1; i < values.length; i++) {
        const row = values[i];
        if (String(row[7] || "") !== "PENDENTE") continue;
        items.push({
          id: String(row[0] || ""),
          owner: String(row[1] || ""),
          nome: String(row[2] || ""),
          sigla: String(row[3] || ""),
          anchor: String(row[4] || ""),
          regiao: String(row[5] || "SA"),
          createdAt: row[6] instanceof Date ? row[6].toISOString() : String(row[6] || ""),
          logoUrl: String(row[10] || "")
        });
      }
      return outputJson({ ok: true, items: items });
    }
    if (action === "ack") {
      requireFeedToken_(data.token);
      const ids = Array.isArray(data.ids) ? data.ids.map(String) : [];
      return outputJson({ ok: true, acked: acknowledge_(ids) });
    }
    if (action !== "register") throw new Error("Ação inválida.");

    const account = String(data.account || "").trim();
    const password = String(data.password || "");
    const owner = account.toLowerCase();
    if (!account || !password) throw new Error("Entre novamente para confirmar sua conta.");
    if (owner === "teste grátis") throw new Error("Esta conta não pode cadastrar times.");
    if (!verifyAccount_(account, password)) throw new Error("Conta ou senha inválida.");

    const team = {
      id: clean_(data.id, 100),
      owner: owner,
      nome: clean_(data.nome, 50),
      sigla: clean_(data.sigla, 10).toUpperCase(),
      anchor: normalizeTag_(data.anchor),
      regiao: String(data.regiao || "SA").trim().toUpperCase(),
      createdAt: clean_(data.createdAt, 40),
      logoData: String(data.logo || "")
    };
    if (team.logoData && (!/^data:image\/(png|jpeg|webp|gif);base64,[A-Za-z0-9+/=]+$/.test(team.logoData) || team.logoData.length > 550000)) {
      throw new Error("A imagem da logo é inválida ou muito grande.");
    }
    if (!team.id || !team.nome || !team.sigla || !team.anchor) {
      throw new Error("Nome, sigla, ID de jogador e identificador do time são obrigatórios.");
    }
    if (!/^[A-Z0-9]{3,15}$/.test(team.anchor.replace(/^#/, ""))) {
      throw new Error("O ID do jogador não parece válido.");
    }
    if (["SA", "NA", "EMEA", "EA", "CN"].indexOf(team.regiao) < 0) {
      throw new Error("Região inválida.");
    }

    const lock = LockService.getScriptLock();
    lock.waitLock(20000);
    let logoUrl = "";
    try {
      const sheet = getSheet_();
      const values = sheet.getDataRange().getValues();
      let ownerCount = 0;
      for (let i = 1; i < values.length; i++) {
        const row = values[i];
        const existingId = String(row[0] || "");
        const existingOwner = String(row[1] || "").toLowerCase();
        const existingTag = normalizeTag_(row[4]);
        if (existingId === team.id) {
          if (existingOwner === owner) {
            let logoUrl = String(row[10] || "");
            if (team.logoData) {
              logoUrl = saveTeamLogo_(team.logoData, team.id);
              ensureLogoColumn_(sheet);
              sheet.getRange(i + 1, 11).setValue(logoUrl);
              sheet.getRange(i + 1, 8).setValue("PENDENTE");
              sheet.getRange(i + 1, 10).setValue("");
            }
            return outputFrameMessage_({
              ok: true, duplicate: true, logoUpdated: !!team.logoData, logoUrl: logoUrl
            }, data.nonce);
          }
          throw new Error("Esse identificador de cadastro já está em uso.");
        }
        if (existingOwner === owner) ownerCount++;
        if (existingTag === team.anchor) {
          throw new Error("Esse jogador já está vinculado a outro time privado.");
        }
      }
      if (ownerCount >= 3) throw new Error("Este login já atingiu o limite de 3 times.");
      logoUrl = team.logoData ? saveTeamLogo_(team.logoData, team.id) : "";
      ensureLogoColumn_(sheet);
      sheet.appendRow([
        team.id, team.owner, team.nome, team.sigla, team.anchor,
        team.regiao, team.createdAt, "PENDENTE", new Date(), "", logoUrl
      ]);
    } finally {
      lock.releaseLock();
    }
    return outputFrameMessage_({
      ok: true, status: "PENDENTE", logoUrl: logoUrl
    }, data.nonce);
  } catch (err) {
    // Não registrar o payload nem a senha nos logs.
    const error = String(err && err.message || err);
    if (data && (data.action === "auth" || data.action === "list" ||
        data.action === "logoUpdate" || data.action === "register")) {
      return outputFrameMessage_({ ok: false, error: error }, data.nonce);
    }
    return outputJson({ ok: false, error: error });
  }
}

function verifyAccount_(username, password) {
  const cache = CacheService.getScriptCache();
  let cfgText = cache.get("bsc_users_v2");
  if (!cfgText) {
    const response = UrlFetchApp.fetch(USERS_URL, { muteHttpExceptions: true });
    if (response.getResponseCode() !== 200) throw new Error("Não foi possível validar a conta no cadastro do site.");
    const source = response.getContentText();
    const marker = "window.BSC_USERS_V2 =";
    const start = source.indexOf(marker);
    const end = source.lastIndexOf(";");
    if (start < 0 || end <= start) throw new Error("O arquivo users.js está em formato inesperado.");
    cfgText = source.substring(start + marker.length, end).trim();
    cache.put("bsc_users_v2", cfgText, 300);
  }

  const cfg = JSON.parse(cfgText);
  const uid = sha256Hex_("bsc|" + username);
  const user = (cfg.users || []).find(function (item) { return item.u === uid; });
  if (!user) return false;

  // PBKDF2 no Apps Script é caro. Depois de uma verificação correta,
  // armazena somente a impressão SHA-256 da senha, vinculada ao hash atual
  // da conta. Isso evita repetir 200 mil HMACs no cadastro feito logo após login.
  const verifiedKey = "bsc_verified_" + uid + "_" + sha256Hex_(String(user.h || "")).slice(0, 16);
  const passwordFingerprint = sha256Hex_(String(password || ""));
  const knownFingerprint = cache.get(verifiedKey);
  if (knownFingerprint && constantTimeEqual_(knownFingerprint, passwordFingerprint)) {
    return true;
  }

  const salt = Utilities.base64Decode(user.sa);
  const calculated = pbkdf2Sha256_(password, salt, Number(cfg.iter) || 200000);
  const valid = constantTimeEqual_(calculated, String(user.h || ""));
  if (valid) cache.put(verifiedKey, passwordFingerprint, 21600);
  return valid;
}

function pbkdf2Sha256_(password, salt, iterations) {
  // Implementação PBKDF2-HMAC-SHA256 otimizada em JavaScript puro.
  // A versão anterior chamava Utilities.computeHmacSha256Signature 200 mil
  // vezes por login, mantendo o doPost do Web App em execução por muito tempo.
  // Esta versão produz exatamente o mesmo PBKDF2-SHA256, sem reduzir iterações.
  var rounds = Math.max(1, Math.floor(Number(iterations) || 200000));

  var keySource = Utilities.newBlob(String(password), "text/plain").getBytes();
  var key = new Uint8Array(keySource.length);
  for (var ki = 0; ki < keySource.length; ki++) key[ki] = keySource[ki] & 255;

  if (key.length > 64) {
    var hashedKey = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, keySource);
    key = new Uint8Array(hashedKey.length);
    for (var hk = 0; hk < hashedKey.length; hk++) key[hk] = hashedKey[hk] & 255;
  }

  var saltBytes = new Uint8Array(salt.length);
  for (var si = 0; si < salt.length; si++) saltBytes[si] = salt[si] & 255;

  var K = new Uint32Array([
    0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,
    0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,
    0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,
    0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,
    0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,
    0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,
    0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,
    0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2
  ]);
  var IV = new Uint32Array([
    0x6a09e667,0xbb67ae85,0x3c6ef372,0xa54ff53a,
    0x510e527f,0x9b05688c,0x1f83d9ab,0x5be0cd19
  ]);

  function rotr(value, bits) {
    return (value >>> bits) | (value << (32 - bits));
  }

  function compress(state, block, schedule, output) {
    for (var wi = 0; wi < 16; wi++) {
      var offset = wi * 4;
      schedule[wi] = (
        (block[offset] << 24) |
        (block[offset + 1] << 16) |
        (block[offset + 2] << 8) |
        block[offset + 3]
      ) >>> 0;
    }
    for (var wj = 16; wj < 64; wj++) {
      var x = schedule[wj - 15];
      var y = schedule[wj - 2];
      var sigma0 = rotr(x, 7) ^ rotr(x, 18) ^ (x >>> 3);
      var sigma1 = rotr(y, 17) ^ rotr(y, 19) ^ (y >>> 10);
      schedule[wj] = (schedule[wj - 16] + sigma0 + schedule[wj - 7] + sigma1) >>> 0;
    }

    var a = state[0], b = state[1], c = state[2], d = state[3];
    var e = state[4], f = state[5], g = state[6], h = state[7];
    for (var round = 0; round < 64; round++) {
      var sum1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
      var choose = (e & f) ^ (~e & g);
      var temp1 = (h + sum1 + choose + K[round] + schedule[round]) >>> 0;
      var sum0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
      var majority = (a & b) ^ (a & c) ^ (b & c);
      var temp2 = (sum0 + majority) >>> 0;
      h = g; g = f; f = e; e = (d + temp1) >>> 0;
      d = c; c = b; b = a; a = (temp1 + temp2) >>> 0;
    }

    output[0] = (state[0] + a) >>> 0;
    output[1] = (state[1] + b) >>> 0;
    output[2] = (state[2] + c) >>> 0;
    output[3] = (state[3] + d) >>> 0;
    output[4] = (state[4] + e) >>> 0;
    output[5] = (state[5] + f) >>> 0;
    output[6] = (state[6] + g) >>> 0;
    output[7] = (state[7] + h) >>> 0;
  }

  function stateToBytes(state, destination) {
    for (var wi = 0; wi < 8; wi++) {
      var value = state[wi];
      var offset = wi * 4;
      destination[offset] = (value >>> 24) & 255;
      destination[offset + 1] = (value >>> 16) & 255;
      destination[offset + 2] = (value >>> 8) & 255;
      destination[offset + 3] = value & 255;
    }
  }

  var ipad = new Uint8Array(64);
  var opad = new Uint8Array(64);
  for (var pi = 0; pi < 64; pi++) {
    var keyByte = pi < key.length ? key[pi] : 0;
    ipad[pi] = keyByte ^ 0x36;
    opad[pi] = keyByte ^ 0x5c;
  }

  var schedule = new Uint32Array(64);
  var innerBase = new Uint32Array(8);
  var outerBase = new Uint32Array(8);
  var innerState = new Uint32Array(8);
  var outerState = new Uint32Array(8);
  compress(IV, ipad, schedule, innerBase);
  compress(IV, opad, schedule, outerBase);

  var innerBlock = new Uint8Array(64);
  var outerBlock = new Uint8Array(64);
  var u = new Uint8Array(32);
  var result = new Uint8Array(32);

  function hmac(message, messageLength, destination) {
    innerBlock.fill(0);
    for (var mi = 0; mi < messageLength; mi++) innerBlock[mi] = message[mi] & 255;
    innerBlock[messageLength] = 0x80;

    // O bloco ipad (64 bytes) já foi comprimido; soma-se o tamanho dele
    // ao comprimento da mensagem antes de finalizar o SHA-256 interno.
    var innerBits = (64 + messageLength) * 8;
    innerBlock[60] = (innerBits >>> 24) & 255;
    innerBlock[61] = (innerBits >>> 16) & 255;
    innerBlock[62] = (innerBits >>> 8) & 255;
    innerBlock[63] = innerBits & 255;
    compress(innerBase, innerBlock, schedule, innerState);

    stateToBytes(innerState, outerBlock);
    outerBlock[32] = 0x80;
    outerBlock.fill(0, 33, 60);
    outerBlock[60] = 0;
    outerBlock[61] = 0;
    outerBlock[62] = 3;
    outerBlock[63] = 0; // (64 + 32) * 8 = 768 bits
    compress(outerBase, outerBlock, schedule, outerState);
    stateToBytes(outerState, destination);
  }

  var firstMessage = new Uint8Array(saltBytes.length + 4);
  firstMessage.set(saltBytes);
  firstMessage[firstMessage.length - 1] = 1; // INT_32_BE(1)
  hmac(firstMessage, firstMessage.length, u);
  result.set(u);

  for (var iteration = 1; iteration < rounds; iteration++) {
    // A função suporta a mesma área de entrada/saída para reduzir alocações.
    hmac(u, 32, u);
    for (var bi = 0; bi < 32; bi++) result[bi] ^= u[bi];
  }

  var signedBytes = [];
  for (var ri = 0; ri < result.length; ri++) {
    signedBytes.push(result[ri] > 127 ? result[ri] - 256 : result[ri]);
  }
  return Utilities.base64Encode(signedBytes);
}
function sha256Hex_(value) {
  return Utilities.computeDigest(
    Utilities.DigestAlgorithm.SHA_256,
    value,
    Utilities.Charset.UTF_8
  ).map(function (b) {
    return ("0" + ((b + 256) % 256).toString(16)).slice(-2);
  }).join("");
}

function constantTimeEqual_(a, b) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

function getSheet_() {
  const id = PropertiesService.getScriptProperties().getProperty("SPREADSHEET_ID");
  if (!id) throw new Error("Execute configurarSistema() uma vez no editor do Apps Script.");
  const spreadsheet = SpreadsheetApp.openById(id);
  let sheet = spreadsheet.getSheetByName(SHEET_NAME);
  if (!sheet) {
    sheet = spreadsheet.insertSheet(SHEET_NAME);
    sheet.getRange(1, 1, 1, HEADERS.length).setValues([HEADERS]);
    sheet.setFrozenRows(1);
  } else {
    ensureLogoColumn_(sheet);
  }
  return sheet;
}

function ensureLogoColumn_(sheet) {
  if (sheet.getMaxColumns() < 11) sheet.insertColumnsAfter(sheet.getMaxColumns(), 11 - sheet.getMaxColumns());
  if (String(sheet.getRange(1, 11).getValue() || "") !== "logo_url") {
    sheet.getRange(1, 11).setValue("logo_url");
  }
}

function saveTeamLogo_(dataUrl, teamId) {
  const match = String(dataUrl || "").match(/^data:image\/(png|jpeg|webp|gif);base64,([A-Za-z0-9+/=]+)$/);
  if (!match) throw new Error("Formato de logo não aceito.");
  const mime = "image/" + match[1];
  const bytes = Utilities.base64Decode(match[2]);
  if (bytes.length > 400 * 1024) throw new Error("A logo deve ter no máximo 400 KB.");
  const extension = match[1] === "jpeg" ? "jpg" : match[1];
  const blob = Utilities.newBlob(bytes, mime, "bsc-team-" + String(teamId).replace(/[^A-Za-z0-9_-]/g, "_") + "." + extension);
  const file = DriveApp.createFile(blob);
  file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
  return "https://drive.google.com/thumbnail?id=" + file.getId() + "&sz=w512";
}

function requireFeedToken_(provided) {
  const expected = PropertiesService.getScriptProperties().getProperty("FEED_TOKEN") || "";
  if (!expected || !provided || !constantTimeEqual_(String(provided), expected)) {
    throw new Error("Acesso não autorizado.");
  }
}

function acknowledge_(ids) {
  if (!ids.length) return 0;
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const sheet = getSheet_();
    const values = sheet.getDataRange().getValues();
    const wanted = new Set(ids);
    let count = 0;
    for (let i = 1; i < values.length; i++) {
      if (wanted.has(String(values[i][0] || "")) && String(values[i][7] || "") === "PENDENTE") {
        sheet.getRange(i + 1, 8, 1, 3).setValues([["PROCESSADO", values[i][8] || new Date(), new Date()]]);
        count++;
      }
    }
    return count;
  } finally {
    lock.releaseLock();
  }
}

function normalizeTag_(value) {
  let tag = String(value || "").trim().toUpperCase().replace(/\s/g, "");
  if (tag && tag.charAt(0) !== "#") tag = "#" + tag;
  return tag;
}

function clean_(value, maxLength) {
  return String(value || "").replace(/[\u0000-\u001F\u007F]/g, "").trim().slice(0, maxLength);
}

function outputFrameMessage_(value, nonce) {
  const message = {
    type: "BSC_PRIVATE_API_RESPONSE",
    nonce: String(nonce || ""),
    payload: value
  };
  const encoded = JSON.stringify(message)
    .replace(/</g, "\\u003c")
    .replace(/>/g, "\\u003e")
    .replace(/&/g, "\\u0026");
  const html = "<!doctype html><html><head><meta charset='utf-8'></head><body>" +
    "<script>(function(){var message=" + encoded + ";" +
    "try{window.top.postMessage(message,'*');}" +
    "catch(error){window.parent.postMessage(message,'*');}" +
    "})();</script>" +
    "</body></html>";
  return HtmlService.createHtmlOutput(html)
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

function outputJson(value) {
  return ContentService.createTextOutput(JSON.stringify(value))
    .setMimeType(ContentService.MimeType.JSON);
}