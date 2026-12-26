// =====================================================================
// Política global de imagens: no máximo 4 tentativas por URL (carga inicial + 3 retries).
// Instalada antes da criação das imagens no DOM e delegada para cobrir imagens dinâmicas.
(function (w, d) {
    'use strict';
    if (w.__BSC_IMAGE_RETRY_POLICY__) return;

    var MAX_ATTEMPTS = 4;
    var states = new WeakMap();
    var timers = new WeakMap();

    // A logo da barra de navegação era um background-image em CSS, fora dos
    // eventos de <img>. Converte-o em <img> para receber o mesmo limite de 4.
    var brandImageStyle = d.createElement('style');
    brandImageStyle.textContent =
        '.navbar:before{content:none!important;display:none!important;background-image:none!important}' +
        '.bsc-navbar-retry-logo{display:block!important;flex:0 0 38px!important;width:38px!important;height:38px!important;min-width:38px!important;min-height:38px!important;margin:0 10px 0 0!important;object-fit:contain!important}';
    (d.head || d.documentElement).appendChild(brandImageStyle);

    function installNavbarLogos() {
        d.querySelectorAll('.navbar').forEach(function (nav) {
            if (nav.querySelector('.bsc-navbar-retry-logo')) return;
            var logo = d.createElement('img');
            logo.className = 'bsc-navbar-retry-logo';
            logo.src = 'bscinfos-holiday-logo.webp?v=20261220-logo3';
            logo.alt = 'BSCinfos';
            logo.width = 38;
            logo.height = 38;
            logo.loading = 'eager';
            logo.decoding = 'async';
            nav.insertBefore(logo, nav.firstChild);
        });
    }

    if (d.readyState === 'loading') {
        d.addEventListener('DOMContentLoaded', installNavbarLogos, { once: true });
    } else {
        installNavbarLogos();
    }

    function retryUrl(source, attempt) {
        try {
            var url = new URL(source, d.baseURI);
            if (url.protocol === 'data:' || url.protocol === 'blob:') return url.href;
            url.searchParams.set('_bsc_image_retry', String(attempt));
            return url.href;
        } catch (e) {
            return source + (source.indexOf('?') >= 0 ? '&' : '?') + '_bsc_image_retry=' + attempt;
        }
    }

    function cancelTimer(img) {
        var timer = timers.get(img);
        if (timer) w.clearTimeout(timer);
        timers.delete(img);
    }

    function markExhausted(img, state) {
        state.failed = true;
        cancelTimer(img);
        img.dataset.bscImageAttempts = String(MAX_ATTEMPTS);
        img.dataset.bscImageRetryExhausted = '1';
        img.classList.add('bsc-image-retry-exhausted');
        img.style.visibility = 'hidden';
        img.setAttribute('aria-hidden', 'true');
    }

    function stateFor(img) {
        var state = states.get(img);
        if (state) return state;

        var source = img.currentSrc || img.src || img.getAttribute('src') || '';
        if (!source) return null;

        state = {
            source: source,
            sourceAttr: img.getAttribute('src') || '',
            sourceSetAttr: img.getAttribute('srcset') || '',
            appliedSrcAttr: '',
            attempts: 1,
            failed: false
        };
        states.set(img, state);
        img.dataset.bscImageAttempts = '1';
        return state;
    }

    function retry(img) {
        if (!img || img.tagName !== 'IMG') return;
        var state = stateFor(img);
        if (!state || state.failed) return;

        if (state.attempts >= MAX_ATTEMPTS) {
            markExhausted(img, state);
            return;
        }

        var nextAttempt = state.attempts + 1;
        var delay = nextAttempt === 2 ? 400 : (nextAttempt === 3 ? 1100 : 2400);
        var nextSource = retryUrl(state.source, nextAttempt);
        state.attempts = nextAttempt;
        state.appliedSrcAttr = nextSource;
        img.dataset.bscImageAttempts = String(nextAttempt);
        cancelTimer(img);

        var timer = w.setTimeout(function () {
            timers.delete(img);
            if (states.get(img) !== state || state.failed || !img.isConnected) return;

            // Desativa srcset para repetir exatamente a variante que falhou.
            // O MutationObserver reconhece esta alteração como retry, não como nova imagem.
            img.removeAttribute('srcset');
            img.src = nextSource;
        }, delay);
        timers.set(img, timer);
    }

    d.addEventListener('error', function (event) {
        var img = event.target;
        if (!img || img.tagName !== 'IMG') return;

        // Bloqueia onerror antigos que trocavam a URL e iniciavam tentativas ilimitadas.
        event.stopImmediatePropagation();
        retry(img);
    }, true);

    // Se um componente reutilizar o mesmo <img> com outra URL, começa uma nova
    // contagem para essa nova imagem. As alterações feitas pelo próprio retry são ignoradas.
    var observer = new MutationObserver(function (mutations) {
        mutations.forEach(function (mutation) {
            var img = mutation.target;
            if (!img || img.tagName !== 'IMG') return;
            var state = states.get(img);
            if (!state) return;

            var currentSrc = img.getAttribute('src') || '';
            var currentSrcset = img.getAttribute('srcset') || '';
            if (currentSrc === state.appliedSrcAttr && currentSrcset === '') return;

            if (currentSrc !== state.sourceAttr || currentSrcset !== state.sourceSetAttr) {
                cancelTimer(img);
                states.delete(img);
                delete img.dataset.bscImageAttempts;
                delete img.dataset.bscImageRetryExhausted;
                img.classList.remove('bsc-image-retry-exhausted');
                img.style.visibility = '';
                img.removeAttribute('aria-hidden');
            }
        });
    });

    if (d.documentElement) {
        observer.observe(d.documentElement, {
            subtree: true,
            attributes: true,
            attributeFilter: ['src', 'srcset']
        });
    }

    w.__BSC_IMAGE_RETRY_POLICY__ = {
        maxAttempts: MAX_ATTEMPTS,
        attemptsFor: function (img) {
            var state = img && states.get(img);
            return state ? state.attempts : 0;
        }
    };
})(window, document);

// AUTH BSCinfos — contas normais e teste temporário de 30 minutos.
// O bloqueio do teste é local ao navegador (localStorage), não é antifraude.
// =====================================================================
(function () {
    'use strict';
    var SESSION_KEY = 'bsc_auth_user_v3';
    var PRIVATE_TOKEN_KEY = 'bsc_private_session_token';
    var RECOVERY_KEY = 'bsc_auth_user_recovery_v1';
    var ACCESS_LOG_LAST_KEY = 'bsc_access_last_logged_at';
    var TRIAL_USED_KEY = 'bsc_trial_device_used';
    var TRIAL_MS = 30 * 60 * 1000;
    var SESSION_HOURS = 6;

    // sessionStorage é isolado por aba e pode desaparecer quando o navegador
    // restaura/abre uma página em outro contexto. localStorage mantém a sessão
    // entre páginas e abas do mesmo site; sessionStorage continua como cópia rápida.
    function readStored(key) {
        if (key === SESSION_KEY) {
            var candidates = [];
            function add(store, storageKey, source) {
                try {
                    var raw = store.getItem(storageKey);
                    if (raw && !candidates.some(function (item) { return item.raw === raw; })) {
                        candidates.push({ raw: raw, source: source });
                    }
                } catch (e) {}
            }
            add(localStorage, SESSION_KEY, 'local');
            add(sessionStorage, SESSION_KEY, 'tab');
            add(localStorage, RECOVERY_KEY, 'backup-local');
            add(sessionStorage, RECOVERY_KEY, 'backup-tab');
            var now = Date.now();
            var valid = candidates.map(function (candidate) {
                try {
                    var value = JSON.parse(candidate.raw);
                    if (!value || !value.username || !Number(value.exp)) return null;
                    var activity = Number(value.lastActivityAt || 0);
                    if (!activity && !value.isTrial) activity = Math.max(0, Number(value.exp) - SESSION_HOURS * 3600000);
                    var expiry = value.isTrial ? Number(value.exp) : activity + SESSION_HOURS * 3600000;
                    return { raw: candidate.raw, source: candidate.source, activity: activity, active: expiry > now };
                } catch (e) { return null; }
            }).filter(Boolean);
            if (!valid.length) return null;
            valid.sort(function (a, b) {
                if (a.active !== b.active) return a.active ? -1 : 1;
                if (a.activity !== b.activity) return b.activity - a.activity;
                return a.source === 'local' ? -1 : 1;
            });
            var freshest = valid[0].raw;
            try { localStorage.setItem(SESSION_KEY, freshest); localStorage.setItem(RECOVERY_KEY, freshest); } catch (e) {}
            try { sessionStorage.setItem(SESSION_KEY, freshest); sessionStorage.setItem(RECOVERY_KEY, freshest); } catch (e) {}
            return freshest;
        }
        if (key === PRIVATE_TOKEN_KEY || key === 'bsc_dk') {
            try { var persistent = localStorage.getItem(key); if (persistent !== null && persistent !== '') return persistent; } catch (e) {}
        }
        try { var value = sessionStorage.getItem(key); if (value !== null && value !== '') return value; } catch (e) {}
        try { return localStorage.getItem(key); } catch (e) { return null; }
    }
    function writeStored(key, value) {
        var saved = false;
        // Primeiro grava a fonte compartilhada; outra aba não deve manter um token antigo.
        try { localStorage.setItem(key, value); saved = true; } catch (e) {}
        try { sessionStorage.setItem(key, value); saved = true; } catch (e) {}
        return saved;
    }
    function removeStored(key) {
        try { sessionStorage.removeItem(key); } catch (e) {}
        try { localStorage.removeItem(key); } catch (e) {}
        if (key === SESSION_KEY) {
            try { sessionStorage.removeItem(RECOVERY_KEY); } catch (e) {}
            try { localStorage.removeItem(RECOVERY_KEY); } catch (e) {}
        }
    }
    function getSessao() {
        try {
            var raw = readStored(SESSION_KEY);
            if (!raw) return null;
            var obj = JSON.parse(raw);
            if (!obj || !obj.username || !obj.exp) return null;
            if (!obj.isTrial && !obj.lastActivityAt) {
                // Migração segura: a expiração antiga já representava login + 6h.
                obj.lastActivityAt = Math.max(0, Number(obj.exp) - SESSION_HOURS * 3600000);
                saveSession(obj);
            }
            // Para contas normais, a fonte de verdade é a última atividade.
            // O campo exp pode ficar desatualizado quando duas abas gravam a sessão
            // quase ao mesmo tempo; não encerre uma sessão que ainda está ativa.
            var effectiveExpiry = obj.isTrial
                ? Number(obj.exp)
                : Number(obj.lastActivityAt || 0) + SESSION_HOURS * 3600000;
            if (!Number.isFinite(effectiveExpiry) || effectiveExpiry <= 0) effectiveExpiry = Number(obj.exp);
            if (!obj.isTrial && effectiveExpiry !== Number(obj.exp)) {
                obj.exp = effectiveExpiry;
                saveSession(obj);
            }
            if (Date.now() >= effectiveExpiry) {
                removeStored(SESSION_KEY);
                removeStored('bsc_dk');
                removeStored(PRIVATE_TOKEN_KEY);
                return null;
            }
            // Restaura a cópia da aba caso a sessão tenha vindo do armazenamento persistente.
            try { sessionStorage.setItem(SESSION_KEY, raw); } catch (e) {}
            return obj;
        } catch (e) { return null; }
    }

    function saveSession(obj) {
        var raw = JSON.stringify(obj);
        var saved = writeStored(SESSION_KEY, raw);
        writeStored(RECOVERY_KEY, raw);
        return saved;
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
    function privateApiRequest(payload, timeoutMs) {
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
            var requestTimeout = Number(timeoutMs);
            if (!Number.isFinite(requestTimeout) || requestTimeout < 5000) requestTimeout = 60000;
            requestTimeout = Math.min(60000, requestTimeout);
            var timeoutId = window.setTimeout(function () {
                finish(new Error('O servidor de times privados não respondeu em ' + Math.round(requestTimeout / 1000) + ' segundos. Verifique a implantação do Apps Script.'));
            }, requestTimeout);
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

    window.BSC_PRIVATE_API_REQUEST = function (payload, timeoutMs) {
        var request = {};
        Object.keys(payload || {}).forEach(function (key) { request[key] = payload[key]; });
        if (request.action !== 'auth' && !request.token) {
            request.token = readStored(PRIVATE_TOKEN_KEY) || '';
        }
        return privateApiRequest(request, timeoutMs);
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
                    if (!writeStored(DK_KEY, dk) || !writeStored('bsc_private_session_token', result.token)) return false;
                } catch (e) { return false; }
                return saveSession({
                    username: nome,
                    lastActivityAt: Date.now(),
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

    // Registro de navegação: inclui contas normais, ADMIN e sessão de convidado.
    var ACCESS_SESSION_KEY = 'bsc_access_session_id';
    function accessSessionId() {
        try {
            var id = localStorage.getItem(ACCESS_SESSION_KEY);
            if (!id) {
                id = 's_' + Array.prototype.map.call(crypto.getRandomValues(new Uint8Array(16)), function(v){return ('0'+v.toString(16)).slice(-2);}).join('');
                localStorage.setItem(ACCESS_SESSION_KEY, id);
            }
            return id;
        } catch (e) { return 's_' + Date.now().toString(36); }
    }
    function logAccess(kind) {
        if (kind === 'page-exit' || typeof window.BSC_PRIVATE_API_REQUEST !== 'function') return;
        var session = null;
        try { session = JSON.parse(readStored(SESSION_KEY) || 'null'); } catch (e) {}
        if (!session) return;
        var now = Date.now(), last = 0;
        try { last = Number(localStorage.getItem(ACCESS_LOG_LAST_KEY) || 0); } catch (e) {}
        if (last && now - last < 10 * 60 * 1000) return;
        try { localStorage.setItem(ACCESS_LOG_LAST_KEY, String(now)); } catch (e) {}
        var page = (window.location.pathname.split('/').pop() || 'index.html') + window.location.search;
        window.BSC_PRIVATE_API_REQUEST({
            action: 'accessEvent',
            user: session.username || 'Convidado',
            page: page,
            kind: 'pageview',
            sessionId: accessSessionId()
        }, 12000).catch(function(){});
    }
    window.addEventListener('pageshow', function(){ logAccess('pageview'); });

    window.BSC_DATA_KEY = function () { return readStored(DK_KEY); };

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
            if (dk) writeStored(DK_KEY, dk);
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
        if (s && s.isTrial) { removeStored(SESSION_KEY); removeStored(DK_KEY); }
    };

    window.BSC_LOGOUT = function () {
        removeStored(SESSION_KEY);
        removeStored(DK_KEY);
        removeStored(PRIVATE_TOKEN_KEY);
        window.location.href = 'login.html';
    };

    window.BSC_USER = function () {
        var s = getSessao(); return s ? s.username : null;
    };

    // Sessão persistente de 6 horas desde a última atividade real.
    // Fechar o navegador não apaga a sessão; ao reabrir, ela só expira se
    // já tiverem passado 6 horas sem interação.
    var lastActivityWriteAt = 0;
    function refreshSessionActivity() {
        var session = getSessao();
        if (!session || session.isTrial) return;
        var now = Date.now();
        if (now - lastActivityWriteAt < 15000) return;
        lastActivityWriteAt = now;
        session.lastActivityAt = now;
        session.exp = now + SESSION_HOURS * 3600000;
        saveSession(session);
    }
    ['pointerdown', 'pointermove', 'mousemove', 'keydown', 'touchstart', 'wheel', 'scroll', 'click', 'focus'].forEach(function (eventName) {
        window.addEventListener(eventName, refreshSessionActivity, { passive: true });
    });
    // Navegação entre páginas e restauração pelo navegador também contam como
    // continuidade da sessão. Atualiza antes de qualquer validação de página.
    window.addEventListener('pageshow', refreshSessionActivity);
    document.addEventListener('visibilitychange', function () {
        if (document.visibilityState === 'visible') refreshSessionActivity();
    });
    window.addEventListener('storage', function (event) {
        if ([SESSION_KEY, RECOVERY_KEY, PRIVATE_TOKEN_KEY, 'bsc_dk'].indexOf(event.key) < 0) return;
        try {
            if (event.newValue) sessionStorage.setItem(event.key, event.newValue);
            else sessionStorage.removeItem(event.key);
        } catch (e) {}
    });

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
            var lastActivity = Number(atual.lastActivityAt || 0);
            if (!lastActivity || Date.now() - lastActivity >= SESSION_HOURS * 3600000) {
                removeStored(SESSION_KEY);
                removeStored(DK_KEY);
                removeStored(PRIVATE_TOKEN_KEY);
                if (pagina !== 'login.html') window.location.replace('login.html');
                return;
            }
            var verificadoEm = Number(atual.serverCheckedAt || 0);
            // O servidor já validou a sessão no login ou nos últimos 5 minutos.
            if (verificadoEm && Date.now() - verificadoEm < 5 * 60 * 1000) return;

            sessionCheckInFlight = true;
            window.BSC_PRIVATE_API_REQUEST({ action: 'sessionCheck' }).then(function () {
                var sessaoAtual = getSessao();
                if (sessaoAtual && sessaoAtual.serverManaged) {
                    // Sessão deslizante: enquanto a conta estiver ativa e o servidor
                    // confirmar o token, renova o prazo local por mais 6 horas.
                    sessaoAtual.serverCheckedAt = Date.now();
                    // A validação remota não renova a sessão por si só:
                    // somente atividade real do usuário estende as 6 horas.
                    sessaoAtual.exp = Number(sessaoAtual.lastActivityAt || 0) + SESSION_HOURS * 3600000;
                    saveSession(sessaoAtual);
                }
                nextSessionCheckAt = Date.now() + 5 * 60 * 1000;
            }).catch(function (error) {
                var mensagem = String(error && error.message || '').toLowerCase();
                var contaBloqueadaOuRemovida = /conta foi removida|temporariamente bloqueada/.test(mensagem);
                var tokenPrivadoExpirado = /sess[aã]o privada (ausente|expirada|revogada)/.test(mensagem);

                if (contaBloqueadaOuRemovida) {
                    removeStored(SESSION_KEY);
                    removeStored(DK_KEY);
                    removeStored(PRIVATE_TOKEN_KEY);
                    if (pagina !== 'login.html') window.location.replace('login.html');
                    return;
                }

                if (tokenPrivadoExpirado) {
                    // O token remoto pode expirar/revogar independentemente da sessão
                    // local. Preserve a navegação enquanto a atividade local estiver
                    // dentro das 6h; somente recursos privados precisam reautenticar.
                    var sessaoLocal = getSessao();
                    if (sessaoLocal && Date.now() - Number(sessaoLocal.lastActivityAt || 0) < SESSION_HOURS * 3600000) {
                        sessaoLocal.serverManaged = false;
                        sessaoLocal.serverSessionUnavailable = true;
                        saveSession(sessaoLocal);
                        nextSessionCheckAt = Date.now() + 15 * 60 * 1000;
                        if (window.console && console.warn) console.warn('[BSC AUTH] Token remoto indisponível; sessão local preservada.', error);
                        return;
                    }
                    removeStored(SESSION_KEY);
                    removeStored(DK_KEY);
                    removeStored(PRIVATE_TOKEN_KEY);
                    if (pagina !== 'login.html') window.location.replace('login.html');
                    return;
                }

                nextSessionCheckAt = Date.now() + 30 * 60 * 1000;
                if (window.console && console.warn) console.warn('[BSC AUTH] Validação temporariamente indisponível; sessão mantida.', error);
            }).then(function () {
                sessionCheckInFlight = false;
            });
        };
        // A conta já foi validada no login e os endpoints privados validam cada ação.
        // Evita um POST/iframe em toda abertura de página; revalida no máximo a cada 30 min.
        nextSessionCheckAt = Date.now() + 30 * 60 * 1000;
        window.setInterval(validateRemoteSession, 30 * 60 * 1000);
    }
})();
