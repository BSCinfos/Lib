/* BSCinfos — imagens de brawlers e mapas vindas da API pública Brawlify (api.brawlapi.com),
   com moldura por raridade em volta de cada brawler.
   Ordem: catálogo local (data/brawlapi_brawlers.json) -> cache de 24h -> API ao vivo. Se a API falhar, as imagens
   locais continuam valendo. Não é usado no draft (a exportação da imagem precisa de arquivos locais). */
(function (w, d) {
  'use strict';
  var API = { brawlers: 'https://api.brawlapi.com/v1/brawlers', maps: 'https://api.brawlapi.com/v1/maps', modes: 'https://api.brawlapi.com/v1/gamemodes' };
  var LS = 'bsc_assets_v4', TTL = 24 * 3600 * 1000;
  var norm = function (s) { return String(s == null ? '' : s).toLowerCase().replace(/[^a-z0-9]/g, ''); };
  var B = {}, M = {}, G = {}, ready = false;
  var pendingRoots = new Set(), scanScheduled = false;

  function ingestBrawlers(list) {
    (list || []).forEach(function (b) {
      if (!b || !b.name || norm(b.name) === 'buzzlightyear') return;
      B[norm(b.name)] = {
        name: b.name,
        id: b.id || null,
        img: assetUrl(b.imageUrl || b.imageUrl2 || ''),
        pin: assetUrl(b.imageUrl3 || (b.id ? 'https://cdn.brawlify.com/brawlers/emoji/' + b.id + '.png' : '')),
        rarity: (b.rarity && b.rarity.name) || '',
        color: (b.rarity && b.rarity.color) || '#5b6b8f',
        cls: (b.class && b.class.name) || ''
      };
    });
  }
  function ingestMaps(list) {
    (list || []).forEach(function (m) {
      if (!m || !m.name || !m.imageUrl) return;
      M[norm(m.name)] = { name: m.name, img: assetUrl(m.imageUrl), mode: (m.gameMode && m.gameMode.name) || '' };
      if (m.gameMode && m.gameMode.name && m.gameMode.imageUrl) {
        G[norm(m.gameMode.name)] = {name:m.gameMode.name,img:assetUrl(m.gameMode.imageUrl),id:m.gameMode.id};
      }
    });
  }
  function lista(j) { return Array.isArray(j) ? j : (j && j.list) || []; }
  function assetUrl(url) {
    var value=String(url||'').trim();
    if(!value)return '';
    if(value.indexOf('//')===0)return 'https:'+value;
    if(value.charAt(0)==='/')return 'https://cdn.brawlify.com'+value;
    return value;
  }
  function ingestModes(list) {
    (list || []).forEach(function (m) {
      if (!m || !m.name) return;
      G[norm(m.name)] = {name:m.name,img:assetUrl(m.imageUrl || ''),id:m.id || m.scId || m.scid || null};
    });
  }

  function lerCache() {
    try { var c = JSON.parse(localStorage.getItem(LS)); if (c && Date.now() - c.t < TTL) return c; } catch (e) {}
    return null;
  }
  function salvarCache() {
    try { localStorage.setItem(LS, JSON.stringify({ t: Date.now(), b: B, m: M, g: G })); } catch (e) {}
  }

  function brawler(nome) { return B[norm(nome)] || null; }
  function mapa(nome) { return M[norm(nome)] || null; }
  function pin(nome) {
    var x=B[norm(nome)];
    if(!x)return '';
    return x.pin || (x.id ? 'https://cdn.brawlify.com/brawlers/emoji/' + x.id + '.png' : '');
  }
  function modo(nome) { return G[norm(nome)] || null; }
  function modoUrl(nome) { var x=modo(nome); return x && x.img ? x.img : 'element/modes/' + norm(nome) + '.png'; }

  function selecionarImagens(root, selector) {
    var list = [];
    if (!root) return list;
    if (root.nodeType === 1 && root.matches && root.matches(selector)) list.push(root);
    if (root.querySelectorAll) Array.prototype.push.apply(list, root.querySelectorAll(selector));
    return list;
  }

  /* Decora apenas o nó adicionado e seus descendentes, não o documento todo. */
  function decorar(root) {
    root = root || d.body;
    selecionarImagens(root, 'img[src*="brawlers/"]:not(.bsc-pin-image):not([data-bf])').forEach(function (img) {
      var m = (img.getAttribute('src') || '').match(/brawlers\/([^/?]+)\.png/);
      if (!m) return;
      var info = brawler(m[1]);
      // Só marca como processada quando o catálogo já conhece o Brawler.
      // Antes disso, a imagem pode ser decorada novamente quando a API terminar.
      if (!info) return;
      img.setAttribute('data-bf', '1');
      img.classList.add('bsc-bf');
      img.style.setProperty('--rar', info.color);
      img.setAttribute('data-rarity', info.rarity);
      if (!img.alt) img.alt = info.name;
      // Usa a imagem de retrato com moldura da API; o PIN continua imageUrl3.
      if (info.img && img.src !== info.img) {
        img.setAttribute('data-local', img.getAttribute('src'));
        img.src = info.img;
      }
    });
    // PINs usam imageUrl3 (emoji-style) e nunca devem receber o retrato com moldura.
    selecionarImagens(root, 'img.bsc-pin-image:not([data-pin-ready])').forEach(function(img){
      var name=img.getAttribute('data-brawler') || img.alt.replace(/^PIN\s+/i,'');
      var info=brawler(name);
      if(!info || !info.pin)return;
      img.setAttribute('data-pin-ready','1');
      if(img.src!==info.pin)img.src=info.pin;
    });
    // modos: troca o ícone local pelo ícone da API.
    selecionarImagens(root, 'img[data-mode]:not([data-mog]), img[src*="element/modes/"]:not([data-mog])').forEach(function (img) {
      var src=img.getAttribute('src')||'', f=src.match(/element\/modes\/([^/?]+)\.png/);
      var name=img.getAttribute('data-mode') || (f && f[1]);
      if(!name || norm(name)==='default')return;
      var info=modo(name);
      // Não marque como pronto enquanto o catálogo de modos ainda está vazio.
      if(!info||!info.img)return;
      img.setAttribute('data-mog','1');
      if(src && img.src!==info.img){img.setAttribute('data-local',src);img.src=info.img;}
    });
    // mapas: qualquer <img> de element/maps/ (ou com data-map) passa a usar a imagem da API
    selecionarImagens(root, 'img[data-map]:not([data-mf]), img[src*="element/maps/"]:not([data-mf])').forEach(function (img) {
      var src = img.getAttribute('src') || '', f = src.match(/element\/maps\/([^/?]+)\.png/);
      var chave = img.getAttribute('data-map') || (f && f[1]);
      if (!chave || chave === 'default') return;
      var info = mapa(chave);
      // Também aguarda a API antes de marcar o mapa como processado.
      if(!info||!info.img)return;
      img.setAttribute('data-mf', '1');
      if (src && img.src!==info.img) { img.setAttribute('data-local', src); img.src = info.img; }
    });
  }
  function agendar(root) {
    pendingRoots.add(root || d.body);
    if (scanScheduled) return;
    scanScheduled = true;
    var schedule = typeof w.requestAnimationFrame === 'function'
      ? w.requestAnimationFrame.bind(w)
      : function (callback) { return w.setTimeout(callback, 50); };
    schedule(function () {
      scanScheduled = false;
      var roots = Array.from(pendingRoots);
      pendingRoots.clear();
      if (roots.length > 30 || roots.indexOf(d.body) >= 0) {
        decorar(d.body);
        return;
      }
      roots.forEach(function (node) { if (node && node.isConnected) decorar(node); });
    });
  }

  // Imagem de mapa local ausente -> tenta a da API; se não houver, esconde.
  d.addEventListener('error', function (e) {
    var t = e.target;
    if (!t || t.tagName !== 'IMG') return;
    if (t.classList && t.classList.contains('bsc-pin-image')) {
      // PIN é sempre o ícone emoji-style. Nunca fazer fallback para o retrato do Brawler.
      if(!t.dataset.pinDefault){
        t.dataset.pinDefault='1';e.stopPropagation();
        t.src='brawlers/default.png';
        return;
      }
      t.style.visibility='hidden';return;
    }
    if (t.dataset.local && !t.dataset.bfFail) { t.dataset.bfFail = '1'; e.stopPropagation(); t.src = t.dataset.local; return; }
    var nome = t.getAttribute('data-map');
    if (nome && !t.dataset.mfFail) {
      t.dataset.mfFail = '1';
      var info = mapa(nome);
      if (info && t.src !== info.img) { t.src = info.img; return; }
      t.style.visibility = 'hidden';
    }
  }, true);

  function notificarAssetsReady() {
    w.BSC_ASSETS_READY = true;
    try { w.dispatchEvent(new CustomEvent('bsc-assets-ready')); } catch (e) {}
  }

  function carregarAPI() {
    var pedidos = [
      fetch(API.brawlers).then(function (r) { if(!r.ok)throw new Error('brawlers HTTP '+r.status);return r.json(); }).then(function (j) { ingestBrawlers(lista(j)); }),
      fetch(API.maps).then(function (r) { if(!r.ok)throw new Error('maps HTTP '+r.status);return r.json(); }).then(function (j) { ingestMaps(lista(j)); }),
      fetch(API.modes).then(function (r) { if(!r.ok)throw new Error('gamemodes HTTP '+r.status);return r.json(); }).then(function (j) { ingestModes(lista(j)); })
    ];
    Promise.all(pedidos.map(function (p) { return p.catch(function () {}); })).then(function () {
      salvarCache();
      agendar(d.body);
      notificarAssetsReady();
    });
  }

  function iniciar() {
    var cache = lerCache();
    var local = fetch('data/brawlapi_brawlers.json').then(function (r) { return r.json(); }).then(function (j) { ingestBrawlers(lista(j)); }).catch(function () {});
    local.then(function () {
      if (cache) { Object.assign(B, cache.b || {}); Object.assign(M, cache.m || {}); Object.assign(G, cache.g || {}); }
      // Remove Buzz Lightyear even when an old localStorage cache still contains it.
      delete B[norm('Buzz Lightyear')];
      ready = true; agendar(d.body);
      notificarAssetsReady();
      // O catálogo válido de 24h evita repetir as três leituras externas
      // (Brawlers, mapas e modos) em cada abertura de página/região.
      var cacheCompleto = cache && Object.keys(B).length && Object.keys(M).length && Object.keys(G).length;
      if (!cacheCompleto) carregarAPI();
    });
    new MutationObserver(function (records) {
      records.forEach(function (record) {
        Array.prototype.forEach.call(record.addedNodes || [], function (node) {
          if (node && node.nodeType === 1) agendar(node);
        });
      });
    }).observe(d.body, { childList: true, subtree: true });
  }

  w.BSC_ASSETS = { brawler: brawler, mapa: mapa, modo: modo, modoUrl: modoUrl, pin: pin, norm: norm, decorar: decorar };
  if (d.readyState === 'loading') d.addEventListener('DOMContentLoaded', iniciar); else iniciar();
})(window, document);
