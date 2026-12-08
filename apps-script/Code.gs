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
  Logger.log("PRIVATE_TEAMS_FEED_TOKEN: " + feedToken);
  Logger.log("Não compartilhe a planilha nem o token publicamente.");
  return spreadsheet.getUrl();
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
  const key = Utilities.newBlob(password, "text/plain").getBytes();
  let u = Utilities.computeHmacSha256Signature(salt.concat([0, 0, 0, 1]), key);
  const result = u.slice();
  for (let i = 1; i < iterations; i++) {
    u = Utilities.computeHmacSha256Signature(u, key);
    for (let j = 0; j < result.length; j++) result[j] = result[j] ^ u[j];
  }
  return Utilities.base64Encode(result);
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
  return "https://drive.google.com/uc?export=view&id=" + file.getId();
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