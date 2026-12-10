// =====================================================================
// AUTH BSCinfos — contas normais e teste temporário de 30 minutos.
// O bloqueio do teste é local ao navegador (localStorage), não é antifraude.
// =====================================================================
(function () {
    'use strict';
    var SESSION_KEY = 'bsc_auth_user_v3';
    var TRIAL_USED_KEY = 'bsc_trial_device_used';
    var TRIAL_MS = 30 * 60 * 1000;
    var SESSION_HOURS = 6;

    function getSessao() {
        try {
            var raw = sessionStorage.getItem(SESSION_KEY);
            if (!raw) return null;
            var obj = JSON.parse(raw);
            if (!obj || !obj.username || !obj.exp) return null;
            if (Date.now() >= Number(obj.exp)) {
                sessionStorage.removeItem(SESSION_KEY);
                sessionStorage.removeItem('bsc_dk');
                sessionStorage.removeItem('bsc_private_session_token');
                if (obj.isTrial && window.location.pathname.split('/').pop().toLowerCase() !== 'login.html') {
                    window.location.replace('login.html');
                }
                return null;
            }
            return obj;
        } catch (e) { return null; }
    }

    function saveSession(obj) {
        try { sessionStorage.setItem(SESSION_KEY, JSON.stringify(obj)); return true; }
        catch (e) { return false; }
    }

    // ---------- criptografia (WebCrypto) ----------
    var DK_KEY = 'bsc_dk';
    var enc = new TextEncoder();
    function ub64(b64) { var bin = atob(b64), a = new Uint8Array(bin.length); for (var i = 0; i < bin.length; i++) a[i] = bin.charCodeAt(i); return a; }
    function b64(buf) { var a = new Uint8Array(buf), s = ''; for (var i = 0; i < a.length; i++) s += String.fromCharCode(a[i]); return btoa(s); }
    function hex(buf) { return Array.prototype.map.call(new Uint8Array(buf), function (x) { return ('0' + x.toString(16)).slice(-2); }).join(''); }
    function pbkdf2(senha, salt, iter) {
        return crypto.subtle.importKey('raw', enc.encode(senha), 'PBKDF2', false, ['deriveBits']).then(function (k) {
            return crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: salt, iterations: iter }, k, 256);
        });
    }
    function iguais(a, b) { if (a.length !== b.length) return false; var r = 0; for (var i = 0; i < a.length; i++) r |= a[i] ^ b[i]; return r === 0; }
    // Abre a chave dos dados com a senha (AES-GCM). Retorna a chave (base64) ou null.
    function abrirChave(senha, pacote, iter) {
        return pbkdf2(senha, ub64(pacote.sw), iter).then(function (kw) {
            return crypto.subtle.importKey('raw', kw, 'AES-GCM', false, ['decrypt']);
        }).then(function (k) {
            return crypto.subtle.decrypt({ name: 'AES-GCM', iv: ub64(pacote.iv) }, k, ub64(pacote.wk));
        }).then(function (raw) { return b64(raw); }).catch(function () { return null; });
    }
    var SENHA_TESTE = 'bsc-teste-gratis-v1'; // igual ao proteger_dados.py

    // Comunicação autenticada com o Apps Script por iframe/form POST.
    // Assim a resposta JSON pode voltar ao navegador sem expor senha ou token na URL.
    var PRIVATE_API_URL = 'https://script.google.com/macros/s/AKfycbwptXfpK-RslQopG-B_YlLQrNISaGGaKqNvoEC3aSviyD-fPHeazlbYNOdYpXJ7q3QeQQ/exec';
    function warmPrivateApiConnection() {
        if (window.location.pathname.split('/').pop().toLowerCase() !== 'login.html') return;
        ['https://script.google.com', 'https://script.googleusercontent.com'].forEach(function (origin) {
            try {
                var link = document.createElement('link');
                link.rel = 'preconnect'; link.href = origin; link.crossOrigin = 'anonymous';
                document.head.appendChild(link);
            } catch (e) {}
        });
        // GET público e sem credenciais para aquecer DNS/TLS e evitar o arranque frio
        // do Web App somente depois que o usuário enviar o formulário.
        try {
            window.fetch(PRIVATE_API_URL, { method: 'GET', mode: 'no-cors', credentials: 'omit', cache: 'no-store' }).catch(function () {});
        } catch (e) {}
    }
    warmPrivateApiConnection();
    function privateApiRequest(payload) {
        return new Promise(function (resolve, reject) {
            if (!document.body) { reject(new Error('Documento ainda não está pronto.')); return; }
            var nonceBytes = new Uint8Array(24);
            var nonce;
            try {
                window.crypto.getRandomValues(nonceBytes);
                nonce = 'bsc_' + Array.prototype.map.call(nonceBytes, function (value) {
                    return ('0' + value.toString(16)).slice(-2);
                }).join('');
            } catch (e) {
                nonce = 'bsc_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2);
            }
            var target = 'bsc_private_' + nonce.replace(/[^a-z0-9_]/gi, '');
            var frame = document.createElement('iframe');
            frame.name = target;
            frame.setAttribute('aria-hidden', 'true');
            frame.tabIndex = -1;
            frame.style.cssText = 'position:absolute;width:1px;height:1px;left:-10000px;top:-10000px;border:0;';
            var form = document.createElement('form');
            form.method = 'POST';
            form.action = PRIVATE_API_URL;
            form.target = target;
            form.acceptCharset = 'UTF-8';
            form.style.display = 'none';
            var input = document.createElement('input');
            input.type = 'hidden';
            input.name = 'payload';
            var request = {};
            Object.keys(payload || {}).forEach(function (key) { request[key] = payload[key]; });
            request.nonce = nonce;
            input.value = JSON.stringify(request);
            form.appendChild(input);

            var finished = false;
            var timeoutId = window.setTimeout(function () {
                finish(new Error('O servidor de times privados não respondeu. Confira a implantação do Apps Script.'));
            }, 60000);
            function finish(error, result) {
                if (finished) return;
                finished = true;
                window.clearTimeout(timeoutId);
                window.removeEventListener('message', onMessage);
                if (form.parentNode) form.parentNode.removeChild(form);
                if (frame.parentNode) frame.parentNode.removeChild(frame);
                if (error) reject(error);
                else resolve(result);
            }
            function onMessage(event) {
                var message = event.data;
                if (!message || message.type !== 'BSC_PRIVATE_API_RESPONSE' || message.nonce !== nonce) return;
                // O HtmlService pode responder por um iframe sandboxed do Google.
                // O nonce aleatório autentica a resposta mesmo quando event.source
                // não é o WindowProxy do iframe externo.
                var trustedOrigin = event.origin === 'null' || event.origin === 'https://script.google.com';
                try {
                    var originHost = new URL(event.origin).hostname.toLowerCase();
                    trustedOrigin = trustedOrigin || originHost === 'googleusercontent.com' || originHost.endsWith('.googleusercontent.com');
                } catch (e) {}
                if (event.source !== frame.contentWindow && !trustedOrigin) return;
                var result = message.payload || {};
                if (!result.ok) finish(new Error(result.error || 'Falha ao consultar os times da conta.'));
                else finish(null, result);
            }
            window.addEventListener('message', onMessage);
            document.body.appendChild(frame);
            document.body.appendChild(form);
            try { form.submit(); }
            catch (error) { finish(error); }
        });
    }

    window.BSC_PRIVATE_API_REQUEST = function (payload) {
        var request = {};
        Object.keys(payload || {}).forEach(function (key) { request[key] = payload[key]; });
        if (request.action !== 'auth' && !request.token) {
            try { request.token = sessionStorage.getItem('bsc_private_session_token') || ''; } catch (e) {}
        }
        return privateApiRequest(request);
    };

    // Retorna Promise<boolean>. A senha é validada pelo Apps Script; o hash
    // e os registros de contas nunca são baixados para o navegador.
    window.BSC_LOGIN_ERROR = '';
    window.BSC_LOGIN = function (username, password) {
        var nome = String(username || '').trim();
        window.BSC_LOGIN_ERROR = '';
        if (!nome || !password || !window.crypto || !crypto.subtle) return Promise.resolve(false);

        function concluirLogin(result, keyPackage, iterations, serverManaged) {
            return abrirChave(password, keyPackage, iterations).then(function (dk) {
                if (!dk) return false;
                try {
                    sessionStorage.setItem(DK_KEY, dk);
                    sessionStorage.setItem('bsc_private_session_token', result.token);
                } catch (e) { return false; }
                return saveSession({
                    username: nome,
                    exp: Date.now() + SESSION_HOURS * 3600000,
                    isTrial: false,
                    serverManaged: !!serverManaged,
                    // O próprio endpoint acabou de validar a conta e emitir a sessão.
                    // Evita uma segunda chamada sessionCheck imediatamente após o login.
                    serverCheckedAt: serverManaged ? Date.now() : 0
                });
            });
        }

        function loginLegado(result) {
            // Compatibilidade apenas durante a migração: versões antigas do Apps Script
            // retornam token sem o pacote privado. O novo endpoint nunca usa este ramo.
            var cfg = window.BSC_USERS_V2;
            if (!cfg || !Array.isArray(cfg.users)) return Promise.resolve(false);
            return crypto.subtle.digest('SHA-256', enc.encode('bsc|' + nome)).then(function (d) {
                var id = hex(d), conta = null;
                for (var i = 0; i < cfg.users.length; i++) {
                    if (cfg.users[i].u === id) { conta = cfg.users[i]; break; }
                }
                if (!conta) return false;
                return pbkdf2(password, ub64(conta.sa), cfg.iter).then(function (derived) {
                    if (!iguais(new Uint8Array(derived), ub64(conta.h))) return false;
                    return concluirLogin(result, conta, cfg.iter, false);
                });
            });
        }

        return privateApiRequest({ action: 'auth', account: nome, password: password }).then(function (result) {
            if (!result || !result.token) return false;
            if (result.accountKey && result.iter) {
                return concluirLogin(result, result.accountKey, Number(result.iter) || 200000, true);
            }
            return loginLegado(result);
        }).catch(function (error) {
            window.BSC_LOGIN_ERROR = String(error && error.message || 'Não foi possível autenticar no servidor.');
            if (window.console && console.warn) console.warn('[BSC AUTH] Falha no login:', window.BSC_LOGIN_ERROR);
            return false;
        });
    };

    window.BSC_DATA_KEY = function () { try { return sessionStorage.getItem(DK_KEY); } catch (e) { return null; } };

    window.BSC_TRIAL_AVAILABLE = function () {
        try { return localStorage.getItem(TRIAL_USED_KEY) !== '1'; } catch (e) { return false; }
    };

    // Retorna Promise<boolean>.
    window.BSC_START_TRIAL = function () {
        if (!window.BSC_TRIAL_AVAILABLE()) return Promise.resolve(false);
        var cfg = window.BSC_USERS_V2 || {}, now = Date.now();
        try { localStorage.setItem(TRIAL_USED_KEY, '1'); } catch (e) { return Promise.resolve(false); }
        var abrir = cfg.trial ? abrirChave(SENHA_TESTE, cfg.trial, cfg.iter) : Promise.resolve(null);
        return abrir.then(function (dk) {
            if (dk) { try { sessionStorage.setItem(DK_KEY, dk); } catch (e) {} }
            return saveSession({ username: 'Teste grátis', exp: now + TRIAL_MS, isTrial: true, startedAt: now });
        });
    };

    window.BSC_IS_TRIAL = function () {
        var s = getSessao(); return !!(s && s.isTrial);
    };

    window.BSC_TRIAL_REMAINING = function () {
        var s = getSessao();
        return s && s.isTrial ? Math.max(0, Number(s.exp) - Date.now()) : 0;
    };

    window.BSC_END_TRIAL = function () {
        var s = getSessao();
        if (s && s.isTrial) { sessionStorage.removeItem(SESSION_KEY); sessionStorage.removeItem(DK_KEY); }
    };

    window.BSC_LOGOUT = function () {
        sessionStorage.removeItem(SESSION_KEY);
        sessionStorage.removeItem(DK_KEY);
        sessionStorage.removeItem('bsc_private_session_token');
        window.location.href = 'login.html';
    };

    window.BSC_USER = function () {
        var s = getSessao(); return s ? s.username : null;
    };

    var pagina = window.location.pathname.split('/').pop().toLowerCase();
    if (pagina !== 'login.html' && pagina !== 'regioes.html' && !getSessao()) {
        try { sessionStorage.setItem('bsc_redirect', window.location.href); } catch (e) {}
        window.location.replace('login.html');
    } else if (pagina !== 'login.html' && pagina !== 'regioes.html' && getSessao() && !getSessao().isTrial && getSessao().serverManaged) {
        // Consulta o servidor ao abrir cada página e periodicamente para aplicar
        // bloqueios/exclusões também às sessões remotas já emitidas.
        var sessionCheckInFlight = false;
        var nextSessionCheckAt = 0;
        var validateRemoteSession = function () {
            if (!window.BSC_PRIVATE_API_REQUEST || sessionCheckInFlight || Date.now() < nextSessionCheckAt) return;
            var atual = getSessao();
            if (!atual || !atual.serverManaged) return;
            var verificadoEm = Number(atual.serverCheckedAt || 0);
            // O servidor já validou a sessão no login ou nos últimos 5 minutos.
            if (verificadoEm && Date.now() - verificadoEm < 5 * 60 * 1000) return;

            sessionCheckInFlight = true;
            window.BSC_PRIVATE_API_REQUEST({ action: 'sessionCheck' }).then(function () {
                var sessaoAtual = getSessao();
                if (sessaoAtual && sessaoAtual.serverManaged) {
                    sessaoAtual.serverCheckedAt = Date.now();
                    saveSession(sessaoAtual);
                }
                nextSessionCheckAt = Date.now() + 5 * 60 * 1000;
            }).catch(function (error) {
                var mensagem = String(error && error.message || '').toLowerCase();
                // Só encerra a sessão quando o Apps Script confirma que ela expirou,
                // foi revogada, a conta foi removida ou está bloqueada.
                var sessaoEncerrada = /sess[aã]o privada (ausente|expirada|revogada)|conta foi removida|temporariamente bloqueada/.test(mensagem);
                if (sessaoEncerrada) {
                    try {
                        sessionStorage.removeItem(SESSION_KEY);
                        sessionStorage.removeItem(DK_KEY);
                        sessionStorage.removeItem('bsc_private_session_token');
                    } catch (e) {}
                    if (pagina !== 'login.html') window.location.replace('login.html');
                    return;
                }
                // Falha de internet/Apps Script é temporária: mantém a sessão e
                // aguarda antes de tentar novamente, evitando logout e rajadas.
                nextSessionCheckAt = Date.now() + 5 * 60 * 1000;
                if (window.console && console.warn) console.warn('[BSC AUTH] Validação temporariamente indisponível; sessão mantida.', error);
            }).then(function () {
                sessionCheckInFlight = false;
            });
        };
        validateRemoteSession();
        window.setInterval(validateRemoteSession, 60000);
    }
})();
