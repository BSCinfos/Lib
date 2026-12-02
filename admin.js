/* Administração de logins sem terminal.
   Gera as entradas de usuário no mesmo formato do proteger_dados.py (PBKDF2-SHA256 + chave dos dados embrulhada em AES-GCM)
   e publica o users.js pela API do GitHub com um token que fica só na memória desta aba. */
(function (w, d) {
  'use strict';
  var $ = function (id) { return d.getElementById(id); };
  var enc = new TextEncoder(), dec = new TextDecoder();
  var original = w.BSC_USERS_V2 || null, cfg = null, nomes = {}, dirty = false;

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
    var sa = rand(16), sw = rand(16), iv = rand(12), ivn = rand(12), dk = ub64(w.BSC_DATA_KEY());
    return Promise.all([uid(nome), pbkdf2(senha, sa), pbkdf2(senha, sw)]).then(function (r) {
      return Promise.all([aes(r[2], iv, dk), chaveDados(['encrypt']).then(function (k) { return crypto.subtle.encrypt({ name: 'AES-GCM', iv: ivn }, k, enc.encode(nome)); })]).then(function (c) {
        return { u: r[0], sa: b64(sa), h: b64(r[1]), sw: b64(sw), iv: b64(iv), wk: b64(c[0]), n: { iv: b64(ivn), ct: b64(c[1]) } };
      });
    });
  }
  function lerNomes() {
    return chaveDados(['decrypt']).then(function (k) {
      return Promise.all(cfg.users.map(function (u) {
        if (!u.n) return null;
        return crypto.subtle.decrypt({ name: 'AES-GCM', iv: ub64(u.n.iv) }, k, ub64(u.n.ct)).then(function (p) { nomes[u.u] = dec.decode(p); }).catch(function () {});
      }));
    });
  }

  function marcar(v) { dirty = v; $('adm-pendente').hidden = !v; }

  function desenhar() {
    var me = (w.BSC_USER && w.BSC_USER()) || '';
    var tb = $('adm-lista'); tb.innerHTML = '';
    cfg.users.slice().sort(function (a, b) { return String(nomes[a.u] || '~' + a.u).localeCompare(String(nomes[b.u] || '~' + b.u)); }).forEach(function (u) {
      var tr = d.createElement('tr'), nome = nomes[u.u];
      var td = d.createElement('td'); td.textContent = nome || ('(nome não identificado · #' + u.u.slice(0, 8) + ')'); if (!nome) td.className = 'adm-desc'; tr.appendChild(td);
      var ac = d.createElement('td'); ac.className = 'adm-acoes-col';
      var bt = function (t, cls, fn) { var b = d.createElement('button'); b.type = 'button'; b.className = 'adm-btn ' + (cls || ''); b.textContent = t; b.addEventListener('click', fn); ac.appendChild(b); };
      if (nome) bt('Redefinir senha', '', function () { $('adm-nome').value = nome; $('adm-senha').value = ''; $('adm-senha').focus(); $('adm-form-titulo').scrollIntoView({ behavior: 'smooth' }); });
      else bt('Identificar', '', function () {
        var n = prompt('Digite o nome exato deste usuário:'); if (!n) return;
        uid(n.trim()).then(function (h) { if (h === u.u) { nomes[u.u] = n.trim(); u.n = null; reescreverNome(u, n.trim()).then(function () { marcar(true); desenhar(); }); } else alert('Esse nome não corresponde a este usuário.'); });
      });
      if (nome !== me) bt('Excluir', 'adm-perigo', function () {
        if (!confirm('Excluir o usuário ' + (nome || u.u.slice(0, 8)) + '? Ele não conseguirá mais entrar depois da publicação.')) return;
        cfg.users = cfg.users.filter(function (x) { return x.u !== u.u; }); marcar(true); desenhar();
      });
      tr.appendChild(ac); tb.appendChild(tr);
    });
  }
  function reescreverNome(u, nome) {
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
    if (!s) { el.textContent = ''; return; }
    var rot = ['muito fraca', 'fraca', 'razoável', 'boa', 'forte', 'forte'][n];
    el.textContent = 'Força da senha: ' + rot + (s.length < 10 ? ' (mínimo 10 caracteres)' : '');
    el.className = 'adm-forca f' + n;
  }
  function gerar() {
    var al = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789-_!?', r = rand(18), s = '';
    for (var i = 0; i < 16; i++) s += al[r[i] % al.length];
    $('adm-senha').value = s; pintarForca();
  }

  function salvar() {
    var nome = $('adm-nome').value.trim(), senha = $('adm-senha').value;
    if (!nome) return msg('Digite o nome do usuário.', 'erro');
    if (senha.length < 10) return msg('A senha precisa ter pelo menos 10 caracteres.', 'erro');
    if (forca(senha) < 2) return msg('Senha fraca demais. Use o botão Gerar ou misture letras, números e símbolos.', 'erro');
    novaEntrada(nome, senha).then(function (e) {
      var i = cfg.users.findIndex(function (x) { return x.u === e.u; });
      if (i >= 0) cfg.users[i] = e; else cfg.users.push(e);
      nomes[e.u] = nome; marcar(true); desenhar();
      msg('Usuário "' + nome + '" salvo. Senha: ' + senha + ' — anote agora e publique as alterações.', 'ok');
      $('adm-senha').value = ''; pintarForca();
    }).catch(function () { msg('Não foi possível gerar o usuário neste navegador.', 'erro'); });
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

  function iniciar() {
    var admin = w.BSC_USER && w.BSC_USER() === 'admin' && !(w.BSC_IS_TRIAL && w.BSC_IS_TRIAL());
    if (!admin || !original || !w.BSC_DATA_KEY || !w.BSC_DATA_KEY()) { $('adm-bloqueio').hidden = false; return; }
    cfg = JSON.parse(JSON.stringify(original));
    var host = (location.hostname || '').split('.')[0], rep = (location.pathname.split('/')[1] || '').replace(/\.html$/, '');
    $('adm-owner').value = host || ''; $('adm-repo').value = rep || '';
    $('adm-app').hidden = false;
    $('adm-senha').addEventListener('input', pintarForca);
    $('adm-gerar').addEventListener('click', gerar);
    $('adm-salvar').addEventListener('click', salvar);
    $('adm-limpar').addEventListener('click', function () { $('adm-nome').value = ''; $('adm-senha').value = ''; pintarForca(); msg(''); });
    $('adm-baixar').addEventListener('click', baixar);
    $('adm-publicar').addEventListener('click', publicar);
    $('adm-bot').addEventListener('click', rodarBot);
    w.addEventListener('beforeunload', function (e) { if (dirty) { e.preventDefault(); e.returnValue = ''; } });
    lerNomes().then(desenhar);
  }
  if (d.readyState === 'loading') d.addEventListener('DOMContentLoaded', iniciar); else iniciar();
})(window, document);
