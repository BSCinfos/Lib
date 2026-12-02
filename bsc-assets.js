/* BSCinfos — imagens de brawlers e mapas vindas da API pública Brawlify (api.brawlapi.com),
   com moldura por raridade em volta de cada brawler.
   Ordem: catálogo local (brawlapi_brawlers.json) -> cache de 24h -> API ao vivo. Se a API falhar, as imagens
   locais continuam valendo. Não é usado no draft (a exportação da imagem precisa de arquivos locais). */
(function (w, d) {
  'use strict';
  var API = { brawlers: 'https://api.brawlapi.com/v1/brawlers', maps: 'https://api.brawlapi.com/v1/maps' };
  var LS = 'bsc_assets_v2', TTL = 24 * 3600 * 1000;
  var norm = function (s) { return String(s == null ? '' : s).toLowerCase().replace(/[^a-z0-9]/g, ''); };
  var B = {}, M = {}, ready = false, timer = null;

  function ingestBrawlers(list) {
    (list || []).forEach(function (b) {
      if (!b || !b.name) return;
      B[norm(b.name)] = {
        name: b.name,
        img: b.imageUrl2 || b.imageUrl || '',
        rarity: (b.rarity && b.rarity.name) || '',
        color: (b.rarity && b.rarity.color) || '#5b6b8f',
        cls: (b.class && b.class.name) || ''
      };
    });
  }
  function ingestMaps(list) {
    (list || []).forEach(function (m) {
      if (!m || !m.name || !m.imageUrl) return;
      M[norm(m.name)] = { name: m.name, img: m.imageUrl, mode: (m.gameMode && m.gameMode.name) || '' };
    });
  }
  function lista(j) { return Array.isArray(j) ? j : (j && j.list) || []; }

  function lerCache() {
    try { var c = JSON.parse(localStorage.getItem(LS)); if (c && Date.now() - c.t < TTL) return c; } catch (e) {}
    return null;
  }
  function salvarCache() {
    try { localStorage.setItem(LS, JSON.stringify({ t: Date.now(), b: B, m: M })); } catch (e) {}
  }

  function brawler(nome) { return B[norm(nome)] || null; }
  function mapa(nome) { return M[norm(nome)] || null; }

  /* Aplica moldura nos ícones de brawler e troca mapas pelas imagens da API */
  function decorar(root) {
    root = root || d.body;
    root.querySelectorAll('img[src*="brawlers/"]:not([data-bf])').forEach(function (img) {
      var m = (img.getAttribute('src') || '').match(/brawlers\/([^/?]+)\.png/);
      if (!m) return;
      var info = brawler(m[1]);
      img.setAttribute('data-bf', '1');
      img.classList.add('bsc-bf');
      if (info) {
        img.style.setProperty('--rar', info.color);
        img.setAttribute('data-rarity', info.rarity);
        if (!img.alt) img.alt = info.name;
        // usa a imagem da API; se falhar, volta para a imagem local
        if (info.img) { img.setAttribute('data-local', img.getAttribute('src')); img.src = info.img; }
      }
    });
    // mapas: qualquer <img> de element/maps/ (ou com data-map) passa a usar a imagem da API
    root.querySelectorAll('img[data-map]:not([data-mf]), img[src*="element/maps/"]:not([data-mf])').forEach(function (img) {
      var src = img.getAttribute('src') || '', f = src.match(/element\/maps\/([^/?]+)\.png/);
      var chave = img.getAttribute('data-map') || (f && f[1]);
      if (!chave || chave === 'default') return;
      img.setAttribute('data-mf', '1');
      var info = mapa(chave);
      if (info) { if (src) img.setAttribute('data-local', src); img.src = info.img; }
    });
  }
  function agendar() { clearTimeout(timer); timer = setTimeout(function () { decorar(d.body); }, 80); }

  // Imagem de mapa local ausente -> tenta a da API; se não houver, esconde.
  d.addEventListener('error', function (e) {
    var t = e.target;
    if (!t || t.tagName !== 'IMG') return;
    if (t.dataset.local && !t.dataset.bfFail) { t.dataset.bfFail = '1'; e.stopPropagation(); t.src = t.dataset.local; return; }
    var nome = t.getAttribute('data-map');
    if (nome && !t.dataset.mfFail) {
      t.dataset.mfFail = '1';
      var info = mapa(nome);
      if (info && t.src !== info.img) { t.src = info.img; return; }
      t.style.visibility = 'hidden';
    }
  }, true);

  function carregarAPI() {
    var pedidos = [
      fetch(API.brawlers).then(function (r) { return r.json(); }).then(function (j) { ingestBrawlers(lista(j)); }),
      fetch(API.maps).then(function (r) { return r.json(); }).then(function (j) { ingestMaps(lista(j)); })
    ];
    Promise.all(pedidos.map(function (p) { return p.catch(function () {}); })).then(function () { salvarCache(); agendar(); });
  }

  function iniciar() {
    var cache = lerCache();
    var local = fetch('brawlapi_brawlers.json').then(function (r) { return r.json(); }).then(function (j) { ingestBrawlers(lista(j)); }).catch(function () {});
    local.then(function () {
      if (cache) { Object.assign(B, cache.b || {}); Object.assign(M, cache.m || {}); }
      ready = true; agendar();
      if (!cache) carregarAPI();
    });
    new MutationObserver(agendar).observe(d.body, { childList: true, subtree: true });
  }

  w.BSC_ASSETS = { brawler: brawler, mapa: mapa, norm: norm, decorar: decorar };
  if (d.readyState === 'loading') d.addEventListener('DOMContentLoaded', iniciar); else iniciar();
})(window, document);
