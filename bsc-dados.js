/* Leitura do histórico protegido.
   O arquivo publicado é historico_bruto.enc (AES-256-GCM). A chave é aberta no login
   (auth.js) e guardada só na sessão do navegador; o texto do CSV existe apenas na memória. */
(function (w) {
  'use strict';
  var ARQUIVO = 'historico_bruto.enc';
  var ARQUIVO_LEGADO = 'historico_bruto.csv'; // só usado em desenvolvimento local, se o .enc não existir
  var cache = null;

  function ub64(b64) { var bin = atob(b64), a = new Uint8Array(bin.length); for (var i = 0; i < bin.length; i++) a[i] = bin.charCodeAt(i); return a; }

  function decifrar(buf) {
    var a = new Uint8Array(buf);
    if (!(a[0] === 0x42 && a[1] === 0x53 && a[2] === 0x43 && a[3] === 0x31)) throw new Error('arquivo de dados inválido');
    var chave = w.BSC_DATA_KEY && w.BSC_DATA_KEY();
    if (!chave) throw new Error('sem chave de dados (faça login novamente)');
    return crypto.subtle.importKey('raw', ub64(chave), 'AES-GCM', false, ['decrypt']).then(function (k) {
      return crypto.subtle.decrypt({ name: 'AES-GCM', iv: a.slice(4, 16) }, k, a.slice(16));
    }).then(function (txt) { return new TextDecoder('utf-8').decode(txt); });
  }

  function csvTexto() {
    if (cache) return cache;
    var v = Math.floor(Date.now() / 60000);
    cache = fetch(ARQUIVO + '?v=' + v, { cache: 'no-store' }).then(function (r) {
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.arrayBuffer();
    }).then(decifrar).catch(function (e) {
      return fetch(ARQUIVO_LEGADO + '?v=' + v).then(function (r) {
        if (!r.ok) throw e;
        return r.text();
      });
    });
    cache.catch(function () { cache = null; });
    return cache;
  }

  // Equivalente ao Papa.parse(url, {download:true,...}), mas lendo o arquivo protegido.
  function papaHistorico(opts) {
    csvTexto().then(function (texto) {
      var o = {}; for (var k in opts) o[k] = opts[k];
      o.download = false;
      w.Papa.parse(texto, o);
    }).catch(function (e) {
      if (w.console) console.warn('[BSC_DADOS]', e && e.message);
      if (opts.error) opts.error(e); else if (opts.complete) opts.complete({ data: [] });
    });
  }

  w.BSC_DADOS = { csvTexto: csvTexto, papaHistorico: papaHistorico };
})(window);
