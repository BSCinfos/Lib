/**
 * BSCinfos — entrada de cadastros de times privados.
 * A planilha fica privada na conta do administrador.
 * Senhas são verificadas contra users.js e nunca são gravadas na planilha.
 */
const USERS_URL = "https://raw.githubusercontent.com/BSCinfos/Lib/main/users.js";
const SHEET_NAME = "cadastros";
const HEADERS = [
  "request_id", "owner", "team_name", "abbreviation", "player_tag",
  "region", "created_at", "status", "submitted_at", "processed_at"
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
  }

  // Executar esta função uma vez também solicita a autorização do UrlFetchApp,
  // necessária depois quando o Web App verificar logins em users.js.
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

function doGet(e) {
  try {
    const p = (e && e.parameter) || {};
    const mode = String(p.mode || "health");
    if (mode === "health") return outputJson({ ok: true, service: "BSCinfos private teams" });
    requireFeedToken_(p.token);

    if (mode === "pending") {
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
          createdAt: row[6] instanceof Date ? row[6].toISOString() : String(row[6] || "")
        });
      }
      return outputJson({ ok: true, items: items });
    }

    if (mode === "ack") {
      const ids = String(p.ids || "").split(",").map(function (x) { return x.trim(); }).filter(Boolean);
      return outputJson({ ok: true, acked: acknowledge_(ids) });
    }
    return outputJson({ ok: false, error: "Ação desconhecida." });
  } catch (err) {
    return outputJson({ ok: false, error: String(err && err.message || err) });
  }
}

function doPost(e) {
  try {
    const raw = e && e.postData && e.postData.contents;
    if (!raw || raw.length > 12000) throw new Error("Cadastro vazio ou muito grande.");
    const data = JSON.parse(raw);
    if (String(data.action || "") !== "register") throw new Error("Ação inválida.");

    const account = String(data.account || "").trim();
    const password = String(data.password || "");
    const owner = account.toLowerCase();
    if (!account || !password) throw new Error("Entre novamente para confirmar sua conta.");
    if (owner === "admin" || owner === "teste grátis") throw new Error("Esta conta não pode cadastrar times.");
    if (!verifyAccount_(account, password)) throw new Error("Conta ou senha inválida.");

    const team = {
      id: clean_(data.id, 100),
      owner: owner,
      nome: clean_(data.nome, 50),
      sigla: clean_(data.sigla, 10).toUpperCase(),
      anchor: normalizeTag_(data.anchor),
      regiao: String(data.regiao || "SA").trim().toUpperCase(),
      createdAt: clean_(data.createdAt, 40)
    };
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
          if (existingOwner === owner) return outputJson({ ok: true, duplicate: true });
          throw new Error("Esse identificador de cadastro já está em uso.");
        }
        if (existingOwner === owner) ownerCount++;
        if (existingTag === team.anchor) {
          throw new Error("Esse jogador já está vinculado a outro time privado.");
        }
      }
      if (ownerCount >= 3) throw new Error("Este login já atingiu o limite de 3 times.");
      sheet.appendRow([
        team.id, team.owner, team.nome, team.sigla, team.anchor,
        team.regiao, team.createdAt, "PENDENTE", new Date(), ""
      ]);
    } finally {
      lock.releaseLock();
    }
    return outputJson({ ok: true, status: "PENDENTE" });
  } catch (err) {
    // Não registrar o payload nem a senha nos logs.
    return outputJson({ ok: false, error: String(err && err.message || err) });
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
  const salt = Utilities.base64Decode(user.sa);
  const calculated = pbkdf2Sha256_(password, salt, Number(cfg.iter) || 200000);
  return constantTimeEqual_(calculated, String(user.h || ""));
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
  }
  return sheet;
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

function outputJson(value) {
  return ContentService.createTextOutput(JSON.stringify(value))
    .setMimeType(ContentService.MimeType.JSON);
}