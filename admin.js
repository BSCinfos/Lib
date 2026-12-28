/* Administração de logins sem terminal.
   As operações de conta usam a sessão ADMIN autenticada no Apps Script (sem token pessoal do GitHub).
   O token GitHub fica separado e é usado somente na integração do registro de times privados e no acionamento do bot.
   As credenciais continuam protegidas com PBKDF2-SHA256 e AES-GCM. */
(function (w, d) {
  'use strict';
  var $ = function (id) { return d.getElementById(id); };
  var enc = new TextEncoder(), dec = new TextDecoder();
  var original = w.BSC_USERS_V2 || {}, cfg = null, nomes = {};

  function ub64(s) { var b = atob(s), a = new Uint8Array(b.length); for (var i = 0; i < b.length; i++) a[i] = b.charCodeAt(i); return a; }
  function b64(buf) { var a = new Uint8Array(buf), s = ''; for (var i = 0; i < a.length; i++) s += String.fromCharCode(a[i]); return btoa(s); }
  function hex(buf) { return Array.prototype.map.call(new Uint8Array(buf), function (x) { return ('0' + x.toString(16)).slice(-2); }).join(''); }
  function rand(n) { return crypto.getRandomValues(new Uint8Array(n)); }
  function uid(nome) { return crypto.subtle.digest('SHA-256', enc.encode('bsc|' + nome)).then(hex); }
  function pbkdf2(senha, salt) {
    return crypto.subtle.importKey('raw', enc.encode(senha), 'PBKDF2', false, ['deriveBits']).then(function (k) {
      return crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: salt, iterations: cfg.iter }, k, 256);
    });
  }
  function chaveDados(usos) { return crypto.subtle.importKey('raw', ub64(w.BSC_DATA_KEY()), 'AES-GCM', false, usos); }
  function aes(chaveRaw, iv, dados) {
    return crypto.subtle.importKey('raw', chaveRaw, 'AES-GCM', false, ['encrypt']).then(function (k) { return crypto.subtle.encrypt({ name: 'AES-GCM', iv: iv }, k, dados); });
  }

  function msg(t, tipo) { var s = $('adm-status'); s.textContent = t; s.className = 'adm-status' + (tipo ? ' is-' + tipo : ''); }

  /* ---- entradas ---- */
  function novaEntrada(nome, senha) {
    if (!w.BSC_DATA_KEY || !w.BSC_DATA_KEY()) return Promise.reject(new Error('A chave de dados da sessão ADMIN não está disponível. Saia e entre novamente.'));
    var sa = rand(16), sw = rand(16), iv = rand(12), ivn = rand(12), dk = ub64(w.BSC_DATA_KEY());
    return Promise.all([uid(nome), pbkdf2(senha, sa), pbkdf2(senha, sw)]).then(function (r) {
      return Promise.all([aes(r[2], iv, dk), chaveDados(['encrypt']).then(function (k) { return crypto.subtle.encrypt({ name: 'AES-GCM', iv: ivn }, k, enc.encode(nome)); })]).then(function (c) {
        return { u: r[0], sa: b64(sa), h: b64(r[1]), sw: b64(sw), iv: b64(iv), wk: b64(c[0]), n: { iv: b64(ivn), ct: b64(c[1]) } };
      });
    });
  }
  function lerNomes() {
    if (!w.BSC_DATA_KEY || !w.BSC_DATA_KEY()) return Promise.resolve();
    return chaveDados(['decrypt']).then(function (k) {
      return Promise.all(cfg.users.map(function (u) {
        if (!u.n) return null;
        return crypto.subtle.decrypt({ name: 'AES-GCM', iv: ub64(u.n.iv) }, k, ub64(u.n.ct)).then(function (p) {
          nomes[u.u] = dec.decode(p);
        }).catch(function () {});
      }));
    }).catch(function (error) {
      console.warn('[BSC ADMIN] Não foi possível descriptografar os nomes; exibindo identificadores.', error);
    });
  }

  function accountRequest(payload) {
    if (typeof w.BSC_PRIVATE_API_REQUEST !== 'function') {
      return Promise.reject(new Error('O serviço seguro de contas não foi carregado. Atualize a página e entre novamente.'));
    }
    return w.BSC_PRIVATE_API_REQUEST(payload);
  }

  function mostrarErroContas(error) {
    var body = $('adm-lista');
    if (body) {
      body.replaceChildren();
      var row = d.createElement('tr'), cell = d.createElement('td');
      cell.colSpan = 3;
      cell.textContent = 'Não foi possível carregar o cadastro: ' + String(error && error.message || 'falha de comunicação') + '. Use “Atualizar contas” para tentar novamente.';
      row.appendChild(cell); body.appendChild(row);
    }
  }

  function carregarContas() {
    msg('Consultando o cadastro privado de contas…');
    return accountRequest({ action: 'adminAccountsList' }).then(function (result) {
      cfg.users = Array.isArray(result.users) ? result.users : [];
      cfg.iter = Number(result.iter) || cfg.iter || 200000;
      return lerNomes();
    }).then(function () {
      desenhar();
      msg(cfg.users.length + ' conta(s) carregada(s) do armazenamento privado.', 'ok');
      return cfg.users;
    }).catch(function (error) {
      mostrarErroContas(error);
      msg(error && error.message || 'Não foi possível carregar as contas.', 'erro');
      throw error;
    });
  }

  function desenhar() {
    var me = (w.BSC_USER && w.BSC_USER()) || '';
    var tb = $('adm-lista'); tb.innerHTML = '';
    cfg.users.slice().sort(function (a, b) {
      return String(nomes[a.u] || '~' + a.u).localeCompare(String(nomes[b.u] || '~' + b.u));
    }).forEach(function (u) {
      var tr = d.createElement('tr'), nome = nomes[u.u];
      var td = d.createElement('td');
      td.textContent = nome || ('(nome não identificado · #' + u.u.slice(0, 8) + ')');
      if (!nome) td.className = 'adm-desc';
      tr.appendChild(td);

      var statusCell = d.createElement('td');
      var until = u.blockedUntil ? new Date(u.blockedUntil) : null;
      var blocked = !!(until && !isNaN(until.getTime()) && until.getTime() > Date.now());
      statusCell.textContent = blocked
        ? 'Bloqueado até ' + until.toLocaleString('pt-BR')
        : 'Ativo';
      statusCell.className = blocked ? 'adm-account-blocked' : 'adm-account-active';
      tr.appendChild(statusCell);

      var ac = d.createElement('td'); ac.className = 'adm-acoes-col';
      var bt = function (t, cls, fn) {
        var b = d.createElement('button');
        b.type = 'button'; b.className = 'adm-btn ' + (cls || '');
        b.textContent = t; b.addEventListener('click', fn); ac.appendChild(b);
      };

      if (nome) {
        bt('Redefinir senha', '', function () {
          $('adm-nome').value = nome; $('adm-senha').value = '';
          $('adm-senha').focus();
          $('adm-form-titulo').scrollIntoView({ behavior: 'smooth' });
        });
      } else {
        bt('Identificar', '', function () {
          var n = prompt('Digite o nome exato desta conta:'); if (!n) return;
          uid(n.trim()).then(function (h) {
            if (h !== u.u) { alert('Esse nome não corresponde a esta conta.'); return; }
            return reescreverNome(u, n.trim()).then(function () {
              return accountRequest({ action: 'adminAccountName', u: u.u, n: u.n });
            }).then(carregarContas).catch(function (error) {
              msg(error.message || 'Não foi possível identificar a conta.', 'erro');
            });
          });
        });
      }

      if (nome !== me) {
        if (blocked) {
          bt('Desbloquear', '', function () {
            if (!confirm('Desbloquear a conta ' + (nome || u.u.slice(0, 8)) + '?')) return;
            accountRequest({ action: 'adminAccountUnblock', u: u.u })
              .then(carregarContas)
              .catch(function (error) { msg(error.message || 'Não foi possível desbloquear.', 'erro'); });
          });
        } else {
          bt('Bloquear temporariamente', '', function () {
            var hours = prompt('Duração do bloqueio em horas: 1, 24 ou 168 (7 dias).', '24');
            if (hours === null) return;
            hours = Number(hours);
            if ([1, 24, 168].indexOf(hours) < 0) {
              msg('Escolha 1, 24 ou 168 horas.', 'erro'); return;
            }
            accountRequest({ action: 'adminAccountBlock', u: u.u, hours: hours })
              .then(carregarContas)
              .catch(function (error) { msg(error.message || 'Não foi possível bloquear.', 'erro'); });
          });
        }
        bt('Excluir', 'adm-perigo', function () {
          if (!confirm('Excluir permanentemente a conta ' + (nome || u.u.slice(0, 8)) + '?')) return;
          accountRequest({ action: 'adminAccountDelete', u: u.u })
            .then(carregarContas)
            .catch(function (error) { msg(error.message || 'Não foi possível excluir.', 'erro'); });
        });
      }
      tr.appendChild(ac);
      tb.appendChild(tr);
    });
  }
  function reescreverNome(u, nome) {
    if (!w.BSC_DATA_KEY || !w.BSC_DATA_KEY()) return Promise.reject(new Error('A chave de dados da sessão ADMIN não está disponível.'));
    var iv = rand(12);
    return chaveDados(['encrypt']).then(function (k) { return crypto.subtle.encrypt({ name: 'AES-GCM', iv: iv }, k, enc.encode(nome)); }).then(function (ct) { u.n = { iv: b64(iv), ct: b64(ct) }; });
  }

  /* ---- senha ---- */
  function forca(s) {
    var n = 0; if (s.length >= 10) n++; if (s.length >= 14) n++; if (/[a-z]/.test(s) && /[A-Z]/.test(s)) n++; if (/\d/.test(s)) n++; if (/[^A-Za-z0-9]/.test(s)) n++;
    if (/^(.)\1+$/.test(s) || /bscinfos|senha|1234|qwert/i.test(s)) n = Math.min(n, 1);
    return n;
  }
  function pintarForca() {
    var s = $('adm-senha').value, n = forca(s), el = $('adm-forca');
    if (!s) {
      el.textContent = 'Digite qualquer senha não vazia. Não há tamanho ou força mínima.';
      el.className = 'adm-forca';
      return;
    }
    var rot = ['muito fraca', 'fraca', 'razoável', 'boa', 'forte', 'forte'][n];
    el.textContent = 'Força estimada: ' + rot + ' · apenas informativa; não bloqueia o salvamento.';
    el.className = 'adm-forca f' + n;
  }
  function gerar() {
    var al = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789-_!?', r = rand(18), s = '';
    for (var i = 0; i < 16; i++) s += al[r[i] % al.length];
    $('adm-senha').value = s; pintarForca();
  }

  function salvar() {
    if (!w.BSC_DATA_KEY || !w.BSC_DATA_KEY()) return msg('A sessão ADMIN está sem a chave de dados. Saia e entre novamente para criar ou redefinir contas.', 'erro');
    var nome = $('adm-nome').value.trim(), senha = $('adm-senha').value;
    if (!nome) return msg('Digite o nome do usuário.', 'erro');
    if (!/^[A-Za-z0-9._-]{3,40}$/.test(nome)) {
      return msg('Use de 3 a 40 caracteres: letras, números, ponto, hífen ou sublinhado.', 'erro');
    }
    if (senha.length === 0) return msg('Digite uma senha. Qualquer tamanho e combinação são aceitos; o campo não pode ficar vazio.', 'erro');
    $('adm-salvar').disabled = true;
    msg('Criptografando e salvando a conta no armazenamento privado…');
    novaEntrada(nome, senha).then(function (entry) {
      return accountRequest({ action: 'adminAccountSave', entry: entry });
    }).then(function () {
      $('adm-senha').value = ''; pintarForca();
      $('adm-nome').value = '';
      return carregarContas();
    }).then(function () {
      msg('Conta "' + nome + '" salva no armazenamento privado. Senha exibida apenas agora: ' + senha, 'ok');
    }).catch(function (error) {
      msg(error.message || 'Não foi possível salvar a conta.', 'erro');
    }).finally(function () {
      $('adm-salvar').disabled = false;
    });
  }

  /* ---- publicar ---- */
  function conteudo() {
    var c = { v: cfg.v || 2, iter: cfg.iter, users: cfg.users }; if (cfg.trial) c.trial = cfg.trial;
    return '// Gerado pela página de administração — não contém senhas, só hashes e chaves embrulhadas.\nwindow.BSC_USERS_V2 = ' + JSON.stringify(c, null, 1) + ';\n';
  }
  function baixar() {
    var a = d.createElement('a'); a.href = URL.createObjectURL(new Blob([conteudo()], { type: 'text/javascript' })); a.download = 'users.js'; a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
    msg('users.js baixado. Envie-o ao repositório (Add file > Upload files) para valer para todos.', 'ok');
  }
  function gh(caminho, opc) {
    var tk = $('adm-token').value.trim(); if (!tk) return Promise.reject(new Error('Cole o token do GitHub.'));
    opc = opc || {}; opc.headers = Object.assign({ Authorization: 'Bearer ' + tk, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28' }, opc.headers || {});
    return fetch('https://api.github.com/repos/' + $('adm-owner').value.trim() + '/' + $('adm-repo').value.trim() + caminho, opc);
  }
  function utf8b64(s) { var by = enc.encode(s), r = ''; for (var i = 0; i < by.length; i++) r += String.fromCharCode(by[i]); return btoa(r); }
  function publicar() {
    var branch = $('adm-branch').value.trim() || 'main';
    msg('Publicando…');
    gh('/contents/users.js?ref=' + encodeURIComponent(branch)).then(function (r) {
      if (r.status === 401 || r.status === 403) throw new Error('Token recusado ou sem permissão de Contents (leitura e escrita).');
      if (!r.ok) throw new Error('Não encontrei users.js no repositório (HTTP ' + r.status + ').');
      return r.json();
    }).then(function (info) {
      // evita sobrescrever uma alteração feita por outra pessoa depois que esta página abriu
      var remoto = JSON.parse(dec.decode(ub64(info.content.replace(/\n/g, ''))).replace(/^[\s\S]*?window\.BSC_USERS_V2\s*=\s*/, '').replace(/;\s*$/, ''));
      var antes = original.users.map(function (u) { return u.u; }).sort().join(), agora = remoto.users.map(function (u) { return u.u; }).sort().join();
      if (antes !== agora) throw new Error('O users.js do GitHub mudou desde que você abriu esta página. Recarregue a página e refaça a alteração.');
      return gh('/contents/users.js', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ message: 'Admin: atualização de logins', content: utf8b64(conteudo()), sha: info.sha, branch: branch }) });
    }).then(function (r) {
      if (!r.ok) throw new Error('O GitHub recusou a publicação (HTTP ' + r.status + ').');
      marcar(false); msg('Publicado! O GitHub Pages leva de 1 a 3 minutos para valer. Recarregue depois para ver o estado atual.', 'ok');
    }).catch(function (e) { msg(e.message || 'Falha ao publicar.', 'erro'); });
  }
  function rodarBot() {
    msg('Pedindo ao GitHub para executar o bot…');
    gh('/actions/workflows/bot.yml/dispatches', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ref: $('adm-branch').value.trim() || 'main' }) }).then(function (r) {
      if (r.status === 204) msg('Bot iniciado. Acompanhe na aba Actions do repositório; o contador da página inicial atualiza quando ele terminar.', 'ok');
      else if (r.status === 401 || r.status === 403 || r.status === 404) msg('Sem permissão: o token precisa de "Actions: Read and write".', 'erro');
      else msg('O GitHub respondeu HTTP ' + r.status + '.', 'erro');
    }).catch(function (e) { msg(e.message || 'Falha ao chamar o GitHub.', 'erro'); });
  }

  /* ---- times privados e histórico reservado ---- */
  var PRIVATE_PREFIX = 'bscinfos_custom_teams_';
  var privateRegistry = { versao: 1, times: [] };
  var privateHistory = [];
  var importedPrivateTeams = [];
  var privateBusy = false;

  function privateTag(value) {
    var tag = String(value || '').trim().toUpperCase().replace(/[^A-Z0-9#]/g, '');
    if (tag && tag.charAt(0) !== '#') tag = '#' + tag;
    return tag;
  }
  function privateSlug(value) {
    return String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '')
      .toUpperCase().replace(/[^A-Z0-9]+/g, '').slice(0, 12) || 'TEAM';
  }
  function privateTeamId(team, owner, index) {
    if (team && (team.privateId || team.id)) return String(team.privateId || team.id);
    var date = String(team && team.createdAt || new Date(0).toISOString());
    var stamp = date.replace(/[^0-9]/g, '').slice(-14) || String(index + 1);
    return 'PRV_' + privateSlug(owner) + '_' + privateSlug(team && (team.abbreviation || team.name)) + '_' + stamp;
  }
  function privateRoster(team) {
    var roster = Array.isArray(team && team.roster) ? team.roster.slice() :
      (Array.isArray(team && team.jogadores) ? team.jogadores.slice() : []);
    var seen = {};
    var parsed = roster.map(function (p) {
      if (typeof p === 'string') return { tag: privateTag(p), name: privateTag(p) };
      return { tag: privateTag(p && p.tag), name: String(p && (p.name || p.nick || p.nome) || p && p.tag || '') };
    }).filter(function (p) {
      if (!p.tag || seen[p.tag]) return false;
      seen[p.tag] = 1; return true;
    }).slice(0, 3);
    // Antes da primeira leitura, o ID âncora é a única tag conhecida.
    if (!parsed.length) {
      var anchor = privateTag(team && (team.playerTag || team.player_tag || team.anchor));
      if (anchor) parsed.push({ tag: anchor, name: String(team.playerName || team.player_name || anchor) });
    }
    return parsed;
  }
  function readLocalPrivateTeams() {
    var out = [], owners = new Set();
    try {
      for (var i = 0; i < localStorage.length; i++) {
        var key = localStorage.key(i) || '';
        if (key.indexOf(PRIVATE_PREFIX) === 0) owners.add(key.slice(PRIVATE_PREFIX.length).trim().toLowerCase());
      }
    } catch (_) {}
    owners.forEach(function (owner) {
      try {
        var stored = JSON.parse(localStorage.getItem(PRIVATE_PREFIX + owner) || '[]');
        if (!Array.isArray(stored)) return;
        stored.slice(0, 3).forEach(function (team, index) {
          var anchor = privateTag(team && (team.playerTag || team.player_tag));
          if (!team || !anchor) return;
          var roster = privateRoster(team);
          out.push({
            id: privateTeamId(team, owner, index),
            nome: String(team.name || team.nome || 'Time privado').trim(),
            owner: owner,
            regiao: String(team.region || team.regiao || 'SA').toUpperCase(),
            anchor: anchor,
            roster: roster,
            logo: String(team.logo || ''),
            sigla: String(team.abbreviation || ''),
            createdAt: String(team.createdAt || '')
          });
        });
      } catch (e) {}
    });
    return out;
  }
  function mergePrivateTeams(localTeams, remoteTeams) {
    var byId = new Map();
    (Array.isArray(remoteTeams) ? remoteTeams : []).forEach(function (team) {
      var id = String(team && (team.id || team.id_time) || '').trim();
      if (id) byId.set(id, Object.assign({}, team, { id: id }));
    });
    (localTeams || []).forEach(function (local) {
      var id = String(local.id || '').trim();
      if (!id) return;
      var current = byId.get(id);
      if (!current) {
        byId.set(id, Object.assign({}, local, { roster: local.roster }));
        return;
      }
      current.nome = local.nome || current.nome;
      current.owner = local.owner || current.owner;
      current.regiao = local.regiao || current.regiao || 'SA';
      current.anchor = local.anchor || current.anchor;
      current.createdAt = local.createdAt || current.createdAt;
      current.sigla = local.sigla || current.sigla;
      // Nunca substitua o roster de 3 jogadores do histórico por apenas o ID âncora local.
      if (!Array.isArray(current.roster) || !current.roster.length) current.roster = local.roster;
    });
    return Array.from(byId.values()).sort(function (a, b) {
      return String(a.owner || '').localeCompare(String(b.owner || ''), 'pt-BR') ||
        String(a.nome || '').localeCompare(String(b.nome || ''), 'pt-BR');
    });
  }
  function privateCsvRows() {
    return new Promise(function (resolve, reject) {
      if (!w.BSC_DADOS || typeof w.BSC_DADOS.papaHistoricoPrivado !== 'function') {
        resolve([]); return;
      }
      w.BSC_DADOS.papaHistoricoPrivado({
        header: true, skipEmptyLines: true,
        complete: function (result) { resolve(result && Array.isArray(result.data) ? result.data : []); },
        error: reject
      });
    });
  }
  function privateDate(value) {
    var str = String(value || '').trim(), match = str.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})(?:\s+(\d{1,2}):(\d{2})(?::(\d{2}))?)?/);
    if (match) return new Date(+match[3], +match[2] - 1, +match[1], +(match[4] || 0), +(match[5] || 0), +(match[6] || 0)).getTime();
    var parsed = Date.parse(str); return Number.isFinite(parsed) ? parsed : 0;
  }
  function privateStats(team, rows) {
    var owner = String(team.owner || '').trim().toLowerCase(), id = String(team.id || '').trim();
    var own = (rows || []).filter(function (row) {
      return String(row.owner_time || '').trim().toLowerCase() === owner &&
        String(row.id_time || '').trim() === id && String(row.id_partida || '').trim();
    });
    var ids = new Set(own.map(function (row) { return String(row.id_partida).trim(); }));
    own.sort(function (a, b) { return privateDate(b.data_adicao) - privateDate(a.data_adicao); });
    var latestId = own.length ? String(own[0].id_partida).trim() : '';
    var latestRows = latestId ? own.filter(function (row) { return String(row.id_partida).trim() === latestId; }) : [];
    var storedRoster = privateRoster(team);
    var latestRoster = [], seen = new Set();
    latestRows.forEach(function (row) {
      var tag = privateTag(row.player_tag);
      if (!tag || seen.has(tag) || latestRoster.length >= 3) return;
      seen.add(tag);
      latestRoster.push({ tag: tag, name: String(row.player_name || tag) });
    });

    // O gerador só troca o roster quando encontra os 3 jogadores da partida.
    var roster = latestRoster.length === 3 ? latestRoster : storedRoster.slice();
    var anchor = privateTag(team.anchor || team.playerTag || team.player_tag);
    if (anchor) {
      var currentMain = roster.find(function (player) { return privateTag(player.tag) === anchor; });
      var storedMain = storedRoster.find(function (player) { return privateTag(player.tag) === anchor; });
      var mainPlayer = currentMain || storedMain || { tag: anchor, name: anchor };
      var partners = roster.filter(function (player) {
        return privateTag(player.tag) && privateTag(player.tag) !== anchor;
      }).slice(0, 2);
      roster = [mainPlayer].concat(partners).slice(0, 3);
    }
    return { matches: ids.size, roster: roster, lastDate: latestRows[0] && latestRows[0].data_adicao || '' };
  }
    function renderPrivateTeams() {
    var body = $('adm-private-list');
    if (!body) return;
    var teams = mergePrivateTeams(readLocalPrivateTeams().concat(importedPrivateTeams), privateRegistry.times || []);
    body.replaceChildren();
    if (!teams.length) {
      var emptyRow = d.createElement('tr'), emptyCell = d.createElement('td');
      emptyCell.colSpan = 4; emptyCell.textContent = 'Nenhum time privado cadastrado.';
      emptyRow.appendChild(emptyCell); body.appendChild(emptyRow); return;
    }
    teams.forEach(function (team) {
      var stats = privateStats(team, privateHistory);
      var tr = d.createElement('tr');
      var ownerCell = d.createElement('td'); ownerCell.textContent = team.owner || 'Não informado';
      var teamCell = d.createElement('td');
      var title = d.createElement('span'); title.className = 'adm-private-team-name';
      title.textContent = (team.nome || 'Time privado') + (team.sigla ? ' · ' + String(team.sigla).toUpperCase() : '');
      var id = d.createElement('span'); id.className = 'adm-private-team-id';
      id.textContent = String(team.id || '') + (team.anchor ? ' · jogador âncora: ' + String(team.anchor) : '');
      teamCell.append(title, id);
      var rosterCell = d.createElement('td'); rosterCell.className = 'adm-private-roster';
      (stats.roster || []).forEach(function (player) {
        var item = d.createElement('span'); item.className = 'adm-private-player';
        item.textContent = (player.name || player.tag) + ' · ' + player.tag; rosterCell.appendChild(item);
      });
      if (!stats.roster.length) { rosterCell.textContent = 'Sem leitura ainda'; rosterCell.className += ' adm-private-empty'; }
      var matchesCell = d.createElement('td'); matchesCell.className = 'adm-private-count';
      matchesCell.textContent = stats.matches.toLocaleString('pt-BR') + (stats.lastDate ? ' · última: ' + stats.lastDate : ' · sem leitura');
      tr.append(ownerCell, teamCell, rosterCell, matchesCell);
      body.appendChild(tr);
    });
  }
  function privateStatus(message, type) {
    var el = $('adm-private-status');
    if (!el) return;
    el.textContent = message;
    el.className = 'adm-status' + (type ? ' is-' + type : '');
  }
  function privateDecodeContent(content) {
    var clean = String(content || '').replace(/\s/g, '');
    return dec.decode(ub64(clean));
  }
  function privateDecryptRegistryContent(content) {
    var clean = String(content || '').replace(/\s/g, '');
    var bytes = ub64(clean);
    if (bytes.length < 32 || dec.decode(bytes.slice(0, 4)) !== 'BSC1') {
      return Promise.reject(new Error('Arquivo de times privados criptografado inválido.'));
    }
    var iv = bytes.slice(4, 16), cipher = bytes.slice(16);
    return chaveDados(['decrypt']).then(function (key) {
      return crypto.subtle.decrypt({ name: 'AES-GCM', iv: iv }, key, cipher);
    }).then(function (plain) { return dec.decode(plain); });
  }
  function privateEncryptRegistryContent(content) {
    var iv = rand(12);
    return chaveDados(['encrypt']).then(function (key) {
      return crypto.subtle.encrypt({ name: 'AES-GCM', iv: iv }, key, enc.encode(content));
    }).then(function (cipher) {
      var bytes = new Uint8Array(16 + cipher.byteLength);
      bytes.set(enc.encode('BSC1'), 0);
      bytes.set(iv, 4);
      bytes.set(new Uint8Array(cipher), 16);
      return b64(bytes);
    });
  }
  function fetchPrivateRegistry(branch) {
    var owner = $('adm-owner').value.trim(), repo = $('adm-repo').value.trim();
    if (!owner || !repo) return Promise.reject(new Error('Informe o dono e o repositório do GitHub.'));
    var base = 'https://api.github.com/repos/' + encodeURIComponent(owner) + '/' +
      encodeURIComponent(repo) + '/contents/';
    var headers = { Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28' };
    var encryptedUrl = base + 'data/times_privados.enc?ref=' + encodeURIComponent(branch);
    var legacyUrl = base + 'data/times_privados.json?ref=' + encodeURIComponent(branch);

    function readLegacy() {
      return fetch(legacyUrl, { headers: headers }).then(function (response) {
        if (response.status === 404) return { registry: { versao: 1, times: [] }, sha: null, legacySha: null };
        if (!response.ok) throw new Error('Não foi possível ler o registro de times privados (HTTP ' + response.status + ').');
        return response.json().then(function (info) {
          var parsed = JSON.parse(privateDecodeContent(info.content));
          if (!parsed || !Array.isArray(parsed.times)) throw new Error('data/times_privados.json está em formato inválido.');
          // O SHA antigo nunca deve ser usado para substituir o arquivo .enc.
          return { registry: parsed, sha: null, legacySha: info.sha, legacy: true };
        });
      });
    }

    return fetch(encryptedUrl, { headers: headers }).then(function (response) {
      if (response.status === 404) return readLegacy();
      if (!response.ok) throw new Error('Não foi possível ler data/times_privados.enc (HTTP ' + response.status + ').');
      return response.json().then(function (info) {
        return privateDecryptRegistryContent(info.content).then(function (plain) {
          var parsed = JSON.parse(plain);
          if (!parsed || !Array.isArray(parsed.times)) throw new Error('data/times_privados.enc está em formato inválido.');
          return { registry: parsed, sha: info.sha, legacy: false };
        });
      });
    });
  }
  function refreshPrivateAdminData() {
    var refreshButton = $('adm-private-refresh');
    if (privateBusy) return;
    if (refreshButton) refreshButton.disabled = true;
    privateStatus('Carregando times e partidas…');
    var branch = $('adm-branch').value.trim() || 'main';
    Promise.all([fetchPrivateRegistry(branch), privateCsvRows()]).then(function (result) {
      privateRegistry = result[0].registry;
      privateHistory = result[1] || [];
      renderPrivateTeams();
      privateStatus('Times: ' + (privateRegistry.times || []).length + ' · Partidas: ' +
        new Set(privateHistory.map(function (row) { return row.id_partida; }).filter(Boolean)).size + '.', 'ok');
    }).catch(function (error) {
      privateStatus(error && error.message || 'Falha ao atualizar dados privados.', 'erro');
      renderPrivateTeams();
    }).finally(function () { if (refreshButton) refreshButton.disabled = false; });
  }
  function validatePrivateRegistry(teams) {
    var ownersByTag = new Map(), duplicate = [];
    (teams || []).forEach(function (team) {
      var owner = String(team.owner || '').trim().toLowerCase(), id = String(team.id || '').trim();
      if (!owner || !id) throw new Error('Cada time privado precisa ter um ID estável e um login proprietário.');
      var tags = privateRoster(team).map(function (player) { return player.tag; });
      var anchor = privateTag(team.anchor || team.playerTag || team.player_tag);
      if (anchor) tags.push(anchor);
      Array.from(new Set(tags)).forEach(function (tag) {
        var previous = ownersByTag.get(tag);
        if (previous && (previous.id !== id || previous.owner !== owner)) {
          duplicate.push(tag + ' (' + previous.owner + '/' + previous.id + ' e ' + owner + '/' + id + ')');
        } else ownersByTag.set(tag, { id: id, owner: owner });
      });
    });
    if (duplicate.length) throw new Error('Há tags vinculadas a mais de um time privado. Corrija antes de publicar: ' + Array.from(new Set(duplicate)).join(', '));
  }
  function importPrivateTeamFile() {
    var input = $('adm-private-file'), file = input && input.files && input.files[0];
    if (!file) {
      privateStatus('Escolha o arquivo JSON exportado pelo login proprietário.', 'erro');
      return;
    }
    var reader = new FileReader();
    reader.onerror = function () { privateStatus('Não foi possível ler o arquivo selecionado.', 'erro'); };
    reader.onload = function () {
      try {
        var payload = JSON.parse(String(reader.result || ''));
        var list = Array.isArray(payload) ? payload : (payload.times || payload.teams);
        if (!Array.isArray(list) || !list.length) throw new Error('O arquivo não contém uma lista de times.');
        var payloadOwner = String(payload.owner || payload.proprietario || '').trim().toLowerCase();
        var incoming = list.map(function (team, index) {
          var owner = String(team.owner || payloadOwner || '').trim().toLowerCase();
          var anchor = privateTag(team.anchor || team.playerTag || team.player_tag);
          if (!owner) throw new Error('Um time está sem o login proprietário. Exporte novamente pela conta que o criou.');
          if (!anchor && !(Array.isArray(team.roster) && team.roster.length)) {
            throw new Error('O time "' + String(team.nome || team.name || index + 1) + '" não tem ID de jogador nem roster.');
          }
          var createdAt = String(team.createdAt || team.criadoEm || new Date(0).toISOString());
          var normalized = {
            id: String(team.id || team.privateId || team.id_time || '').trim(),
            nome: String(team.nome || team.name || 'Time privado').trim(),
            owner: owner,
            regiao: String(team.regiao || team.region || 'SA').toUpperCase(),
            anchor: anchor,
            roster: Array.isArray(team.roster) ? team.roster : (Array.isArray(team.jogadores) ? team.jogadores : []),
            sigla: String(team.sigla || team.abbreviation || ''),
            createdAt: createdAt
          };
          if (!normalized.id) normalized.id = privateTeamId({
            createdAt: createdAt,
            abbreviation: normalized.sigla,
            name: normalized.nome
          }, owner, index);
          if (!normalized.roster.length && anchor) normalized.roster = [{ tag: anchor, name: anchor }];
          return normalized;
        });
        var candidate = mergePrivateTeams(readLocalPrivateTeams().concat(importedPrivateTeams).concat(incoming), privateRegistry.times || []);
        validatePrivateRegistry(candidate);
        importedPrivateTeams = mergePrivateTeams(incoming, importedPrivateTeams);
        renderPrivateTeams();
        privateStatus(incoming.length + ' time(s) importado(s) para esta sessão. Clique em “Publicar cadastro de times privados” para gravar no registro central.', 'ok');
        input.value = '';
      } catch (error) {
        privateStatus(error && error.message || 'Arquivo de times inválido.', 'erro');
      }
    };
    reader.readAsText(file);
  }

  function syncPrivateTeams() {
    if (privateBusy) return;
    var button = $('adm-private-sync');
    privateBusy = true;
    if (button) button.disabled = true;
    privateStatus('Validando cadastros e publicando o registro central…');
    var branch = $('adm-branch').value.trim() || 'main';
    fetchPrivateRegistry(branch).then(function (remote) {
      var teams = mergePrivateTeams(readLocalPrivateTeams().concat(importedPrivateTeams), remote.registry.times || []);
      validatePrivateRegistry(teams);
      var registry = { versao: Math.max(1, Number(remote.registry.versao) || 1), times: teams };
      var body = JSON.stringify(registry, null, 2) + '\n';
      if (remote.sha && JSON.stringify(remote.registry) === JSON.stringify(registry)) {
        privateRegistry = remote.registry;
        privateStatus('Todos os cadastros locais já estão publicados no registro central.', 'ok');
        return null;
      }
      return privateEncryptRegistryContent(body).then(function (encryptedContent) {
        return gh('/contents/times_privados.enc', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            message: 'Admin: sincroniza registro privado criptografado',
            content: encryptedContent,
            sha: remote.sha || undefined,
            branch: branch
          })
        });
      }).then(function (response) {
        if (!response.ok) return response.json().catch(function () { return {}; }).then(function (detail) {
          throw new Error('GitHub recusou a publicação do registro privado (HTTP ' + response.status + '): ' + (detail.message || 'verifique o token e Contents: Read and write.'));
        });
        return response.json().then(function (result) {
          privateRegistry = registry;
          privateStatus('Registro criptografado publicado (' + teams.length + ' times). O próximo ciclo do bot processará as partidas e rosters.', 'ok');
          return result;
        });
      });
    }).then(function () {
      renderPrivateTeams();
    }).catch(function (error) {
      privateStatus(error && error.message || 'Não foi possível publicar os times privados.', 'erro');
    }).finally(function () {
      privateBusy = false;
      if (button) button.disabled = false;
    });
  }

  function carregarFluxoAcesso() {
    var body = $('adm-access-list'), status = $('adm-access-status');
    if (!body) return Promise.resolve();
    body.innerHTML = '<tr><td colspan="5">Consultando eventos…</td></tr>';
    return accountRequest({ action: 'adminAccessLog' }).then(function(result) {
      var events = Array.isArray(result.events) ? result.events : [];
      body.replaceChildren();
      if (!events.length) {
        var empty = d.createElement('tr'), cell = d.createElement('td');
        cell.colSpan = 5; cell.textContent = 'Nenhum acesso registrado ainda.';
        empty.appendChild(cell); body.appendChild(empty);
      }
      events.forEach(function(ev) {
        var tr = d.createElement('tr');
        [ev.at ? new Date(ev.at).toLocaleString('pt-BR') : '—', ev.user || 'Convidado',
         ev.page || '—', ev.kind || 'pageview', ev.sessionId ? ev.sessionId.slice(0, 12) : '—'].forEach(function(value) {
          var td = d.createElement('td'); td.textContent = value; tr.appendChild(td);
        });
        body.appendChild(tr);
      });
      if (status) status.textContent = events.length + ' evento(s) carregado(s).';
    }).catch(function(error) {
      body.innerHTML = '<tr><td colspan="5">Não foi possível carregar o fluxo de acesso.</td></tr>';
      if (status) status.textContent = error.message || 'Falha ao consultar eventos.';
    });
  }

  function iniciar() {
    var admin = w.BSC_USER && String(w.BSC_USER() || '').trim().toLowerCase() === 'admin' && !(w.BSC_IS_TRIAL && w.BSC_IS_TRIAL());
    if (!admin) {
      $('adm-bloqueio').hidden = false; return;
    }
    cfg = { v: 2, iter: Number(original.iter) || 200000, users: [] };
    var host = (location.hostname || '').split('.')[0], rep = (location.pathname.split('/')[1] || '').replace(/\.html$/, '');
    $('adm-owner').value = host || '';
    $('adm-repo').value = rep || '';
    $('adm-app').hidden = false;
    $('adm-senha').addEventListener('input', pintarForca);
    if ($('adm-access-refresh')) $('adm-access-refresh').addEventListener('click', carregarFluxoAcesso);
    carregarFluxoAcesso();
    $('adm-gerar').addEventListener('click', gerar);
    if ($('adm-account-refresh')) $('adm-account-refresh').addEventListener('click', function () {
      $('adm-account-refresh').disabled = true;
      carregarContas().catch(function () {}).finally(function () { $('adm-account-refresh').disabled = false; });
    });
    if (!w.BSC_DATA_KEY || !w.BSC_DATA_KEY()) {
      $('adm-salvar').disabled = true;
      $('adm-gerar').disabled = true;
      msg('Lista disponível. Para criar ou redefinir contas, saia e entre novamente para restaurar a chave de dados da sessão ADMIN.', 'erro');
    }
    $('adm-senha').addEventListener('input', pintarForca);
    $('adm-salvar').addEventListener('click', salvar);
    $('adm-limpar').addEventListener('click', function () {
      $('adm-nome').value = ''; $('adm-senha').value = ''; pintarForca(); msg('');
    });
    $('adm-bot').addEventListener('click', rodarBot);
    if ($('adm-private-refresh')) $('adm-private-refresh').addEventListener('click', refreshPrivateAdminData);
    if ($('adm-private-sync')) $('adm-private-sync').addEventListener('click', syncPrivateTeams);
    if ($('adm-private-import')) $('adm-private-import').addEventListener('click', importPrivateTeamFile);
    $('adm-branch').addEventListener('change', refreshPrivateAdminData);
    carregarContas().then(function () {
      refreshPrivateAdminData();
    }).catch(function () {
      // O erro já aparece na tabela e no status de contas.
    });
  }
  if (d.readyState === 'loading') d.addEventListener('DOMContentLoaded', iniciar); else iniciar();
})(window, document);
