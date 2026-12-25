/* Leitura do histórico protegido.
   O arquivo publicado é data/historico_bruto.enc (AES-256-GCM). A chave é aberta no login
   (auth.js) e guardada só na sessão do navegador; o texto CSV permanece apenas em memória. */
(function (w) {
  'use strict';
  var ARQUIVO = 'data/historico_bruto.enc';
  var ARQUIVO_PRIVADO = 'data/historico_bruto_privados.enc';
  var ARQUIVO_LEGADO = 'data/historico_bruto.csv';
  // O arquivo criptografado é versionado e imutável entre atualizações.
  // Permite cache HTTP do navegador em vez de baixar ~25 MB a cada visita.
  var VERSAO_DADOS = '20261206-region-refresh1';
  var cache = null;
  var cachePrivado = null;
  var versoesCache = null;

  function ub64(b64) {
    var bin = atob(b64), a = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) a[i] = bin.charCodeAt(i);
    return a;
  }

  function decifrar(buf) {
    var a = new Uint8Array(buf);
    var bsc1 = a.length >= 32 && a[0] === 0x42 && a[1] === 0x53 && a[2] === 0x43 && a[3] === 0x31;
    var bsc2 = a.length >= 32 && a[0] === 0x42 && a[1] === 0x53 && a[2] === 0x43 && a[3] === 0x32;
    if (!bsc1 && !bsc2) throw new Error('arquivo de dados inválido ou incompleto');
    var chave = w.BSC_DATA_KEY && w.BSC_DATA_KEY();
    if (!chave) throw new Error('sessão sem chave de dados; entre novamente');
    return crypto.subtle.importKey('raw', ub64(chave), 'AES-GCM', false, ['decrypt']).then(function (k) {
      return crypto.subtle.decrypt({ name: 'AES-GCM', iv: a.slice(4, 16) }, k, a.slice(16));
    }).then(function (txt) {
      if (!bsc2) return new TextDecoder('utf-8').decode(txt);
      if (typeof w.DecompressionStream !== 'function') {
        throw new Error('este navegador não oferece descompressão gzip nativa; atualize o navegador');
      }
      var stream = new Blob([txt]).stream().pipeThrough(new w.DecompressionStream('gzip'));
      return new Response(stream).text();
    });
  }

  var RAW_BASE = 'https://raw.githubusercontent.com/BSCinfos/Lib/main/';

  function fetchLimitado(url, options, limiteMs) {
    var controller = typeof w.AbortController === 'function' ? new w.AbortController() : null;
    var config = Object.assign({}, options || {});
    if (controller) config.signal = controller.signal;
    var timer;
    var timeout = new Promise(function (_, reject) {
      timer = w.setTimeout(function () {
        if (controller) controller.abort();
        reject(new Error('tempo limite ao buscar ' + url));
      }, limiteMs || 45000);
    });
    return Promise.race([fetch(url, config), timeout]).then(function (response) {
      w.clearTimeout(timer);
      return response;
    }).catch(function (error) {
      w.clearTimeout(timer);
      throw error;
    });
  }

  function fetchJsonWithFallback(path) {
    return fetchLimitado(path, { cache: 'no-cache' }, 12000).then(function (response) {
      if (!response.ok) throw new Error(path + ' HTTP ' + response.status);
      return response.json();
    }).catch(function (pageError) {
      return fetchLimitado(RAW_BASE + path, { cache: 'no-cache' }, 18000).then(function (response) {
        if (!response.ok) throw pageError;
        return response.json();
      });
    });
  }

  function fetchBufferWithFallback(path, version) {
    var url = path + '?v=' + version;
    return fetchLimitado(url, { cache: 'force-cache' }, 45000).then(function (response) {
      if (!response.ok) throw new Error(path + ' HTTP ' + response.status);
      return response.arrayBuffer();
    }).catch(function (pageError) {
      return fetchLimitado(RAW_BASE + url, { cache: 'force-cache' }, 45000).then(function (response) {
        if (!response.ok) throw pageError;
        return response.arrayBuffer();
      });
    });
  }

  function versoesAtuaisDados() {
    // O manifesto é pequeno e muda só quando o histórico é republicado.
    // Se o domínio GitHub Pages for limitado, busca o mesmo arquivo no RAW.
    if (versoesCache) return versoesCache;
    versoesCache = fetchJsonWithFallback('data/api/data_manifest.json')
      .then(function (manifesto) {
        var publico = String(manifesto && manifesto.publico || '').trim();
        var privado = String(manifesto && manifesto.privado || '').trim();
        if (!/^[a-f0-9]{16,64}$/i.test(publico) || !/^[a-f0-9]{16,64}$/i.test(privado)) {
          throw new Error('manifesto de dados inválido');
        }
        return { publico: publico, privado: privado };
      })
      .catch(function () {
        return fetchJsonWithFallback('data/status_bot.json').then(function (status) {
          var versao = status && (status.ultima_leitura || status.updated_at || status.proxima_leitura);
          var fallback = versao ? encodeURIComponent(String(versao)) : VERSAO_DADOS + '-fallback';
          return { publico: fallback, privado: fallback };
        }).catch(function () {
          return { publico: VERSAO_DADOS + '-fallback', privado: VERSAO_DADOS + '-fallback' };
        });
      });
    return versoesCache;
  }

  function versaoAtualDados(tipo) {
    return versoesAtuaisDados().then(function (versoes) {
      return encodeURIComponent(versoes[tipo] || VERSAO_DADOS);
    });
  }

  function csvTexto() {
    if (cache) return cache;
    cache = versaoAtualDados('publico').then(function (versao) {
      return fetchBufferWithFallback(ARQUIVO, versao).then(function (buffer) {
        return decifrar(buffer).catch(function (erroCache) {
          // Se o navegador guardou um arquivo parcial/corrompido, tenta uma cópia
          // nova no RAW antes de desistir do histórico principal.
          var urlRaw = RAW_BASE + ARQUIVO + '?v=' + versao + '&retry=1';
          return fetchLimitado(urlRaw, { cache: 'no-store' }, 45000).then(function (response) {
            if (!response.ok) throw erroCache;
            return response.arrayBuffer();
          }).then(decifrar);
        });
      });
    }).catch(function (erroCripto) {
      // Compatibilidade somente com instalações antigas que ainda publicam CSV.
      return fetchLimitado(ARQUIVO_LEGADO + '?v=' + VERSAO_DADOS, { cache: 'no-cache' }, 15000).then(function (r) {
        if (!r.ok) throw erroCripto;
        return r.text();
      }).catch(function () { throw erroCripto; });
    });
    cache.catch(function () { cache = null; });
    return cache;
  }

  // Parser de contingência: a leitura continua funcionando mesmo se o CDN
  // do PapaParse estiver indisponível. Respeita aspas, vírgulas e quebras de linha.
  function parseCSVLocal(texto) {
    var linhas = [], linha = [], campo = '', quoted = false;
    for (var i = 0; i < texto.length; i++) {
      var c = texto.charAt(i);
      if (quoted) {
        if (c === '"') {
          if (texto.charAt(i + 1) === '"') { campo += '"'; i++; }
          else quoted = false;
        } else campo += c;
      } else if (c === '"') {
        quoted = true;
      } else if (c === ',') {
        linha.push(campo); campo = '';
      } else if (c === '\n' || c === '\r') {
        if (c === '\r' && texto.charAt(i + 1) === '\n') i++;
        linha.push(campo); campo = '';
        if (linha.some(function (v) { return v !== ''; })) linhas.push(linha);
        linha = [];
      } else campo += c;
    }
    linha.push(campo);
    if (linha.some(function (v) { return v !== ''; })) linhas.push(linha);
    if (!linhas.length) return { data: [], errors: [], meta: { fields: [] } };

    var cabecalhos = linhas.shift().map(function (v, i) {
      return i === 0 ? v.replace(/^\uFEFF/, '').trim() : v.trim();
    });
    var dados = linhas.map(function (cols) {
      var obj = {};
      for (var j = 0; j < cabecalhos.length; j++) obj[cabecalhos[j]] = cols[j] === undefined ? '' : cols[j];
      return obj;
    });
    return { data: dados, errors: [], meta: { fields: cabecalhos } };
  }

  function parseHistorico(texto, opts) {
    var resultado;
    if (w.Papa && typeof w.Papa.parse === 'function') {
      try {
        resultado = w.Papa.parse(texto, {
          header: opts.header !== false,
          skipEmptyLines: opts.skipEmptyLines !== false
        });
      } catch (e) {
        if (w.console) console.warn('[BSC_DADOS] PapaParse falhou; usando parser local.', e);
        resultado = parseCSVLocal(texto);
      }
    } else {
      resultado = parseCSVLocal(texto);
    }
    return resultado;
  }

  function parseHistoricoAsync(texto, opts) {
    opts = opts || {};
    // O Worker evita travar a interface, mas agora tem limite de espera.
    // Se o navegador bloquear o Worker, o parser local assume em vez de deixar
    // a tela presa indefinidamente.
    if (w.Papa && typeof w.Papa.parse === 'function' &&
        typeof w.Worker !== 'undefined' && w.Papa.WORKERS_SUPPORTED !== false) {
      return new Promise(function (resolve) {
        var finished = false;
        var timer = w.setTimeout(function () {
          fallback(new Error('Worker PapaParse excedeu o tempo limite'));
        }, 30000);
        function finish(result) {
          if (finished) return;
          finished = true;
          w.clearTimeout(timer);
          resolve(result || { data: [], errors: [], meta: { fields: [] } });
        }
        function fallback(error) {
          if (finished) return;
          finished = true;
          w.clearTimeout(timer);
          if (error && w.console) console.warn('[BSC_DADOS] Worker indisponível; usando parser local.', error);
          w.setTimeout(function () {
            try { resolve(parseHistorico(texto, opts)); }
            catch (parseError) { resolve({ data: [], errors: [{ message: parseError.message }], meta: { fields: [] } }); }
          }, 0);
        }
        try {
          w.Papa.parse(texto, {
            header: opts.header !== false,
            skipEmptyLines: opts.skipEmptyLines !== false,
            worker: true,
            complete: finish,
            error: fallback
          });
        } catch (error) { fallback(error); }
      });
    }
    return Promise.resolve().then(function () { return parseHistorico(texto, opts); });
  }

  function finalizarLeitura(promise, opts, descricao) {
    opts = opts || {};
    promise.then(function (texto) {
      return parseHistoricoAsync(texto, opts);
    }).then(function (resultado) {
      if (typeof opts.complete === 'function') opts.complete(resultado);
    }).catch(function (e) {
      if (w.console) console.error('[BSC_DADOS] Falha ao carregar ' + descricao + ':', e && e.message);
      if (typeof opts.error === 'function') opts.error(e);
      else if (typeof opts.complete === 'function') opts.complete({ data: [], errors: [{ message: e && e.message }], meta: { fields: [] } });
    });
  }

  function papaHistorico(opts) {
    finalizarLeitura(csvTexto(), opts, 'histórico público');
  }

  function csvTextoPrivado() {
    if (cachePrivado) return cachePrivado;
    cachePrivado = versaoAtualDados('privado').then(function (versao) {
      return fetchBufferWithFallback(ARQUIVO_PRIVADO, versao).then(decifrar).catch(function (error) {
        if (error && /404/.test(String(error.message || ''))) {
          return 'id_partida,regiao,id_players,name_players,pick,win,win_rate,modo,mapa,data_adicao,player_tag,player_name,id_time,nome_time,tipo,star_player_tag,star_player_name,owner_time\n';
        }
        throw error;
      });
    });
    cachePrivado.catch(function () { cachePrivado = null; });
    return cachePrivado;
  }

  function papaHistoricoPrivado(opts) {
    finalizarLeitura(csvTextoPrivado(), opts, 'histórico privado');
  }

  w.BSC_DADOS = {
    csvTexto: csvTexto,
    papaHistorico: papaHistorico,
    csvTextoPrivado: csvTextoPrivado,
    papaHistoricoPrivado: papaHistoricoPrivado
  };
})(window);
