/* BSCinfos · carregamento inicial por dados e imagens visíveis.
   O overlay só some depois do histórico, do índice de fotos e das imagens
   efetivamente visíveis na tela inicial terminarem de carregar. */
(function (w, d) {
  'use strict';
  if (w.__BSC_PAGE_LOADER_INSTALLED) return;
  w.__BSC_PAGE_LOADER_INSTALLED = true;

  var dataReady = false;
  var photoIndexReady = false;
  var running = false;
  var finished = false;
  var overlay = d.createElement('div');
  overlay.id = 'bsc-page-loader';
  overlay.setAttribute('role', 'status');
  overlay.setAttribute('aria-live', 'polite');
  overlay.innerHTML =
    '<div class="bsc-page-loader-card">' +
      '<span class="bsc-page-loader-spinner" aria-hidden="true"></span>' +
      '<strong>BSCINFOS</strong>' +
      '<span class="bsc-page-loader-message">Preparando dados e imagens…</span>' +
    '</div>';
  if (d.body) d.body.appendChild(overlay);
  else d.addEventListener('DOMContentLoaded', function () { d.body.appendChild(overlay); }, { once: true });

  function status(message) {
    var text = overlay.querySelector('.bsc-page-loader-message');
    if (text) text.textContent = message;
  }
  function nextFrame() {
    return new Promise(function (resolve) {
      (w.requestAnimationFrame || function (fn) { return w.setTimeout(fn, 30); })(resolve);
    });
  }
  function isVisible(element) {
    if (!element || !element.isConnected) return false;
    if (element.closest && element.closest('.tela-oculta,[hidden]')) return false;
    var style = w.getComputedStyle ? w.getComputedStyle(element) : null;
    if (style && (style.display === 'none' || style.visibility === 'hidden')) return false;
    var rect = element.getBoundingClientRect();
    return rect.width > 0 && rect.height > 0 &&
      rect.bottom > 0 && rect.right > 0 &&
      rect.top < (w.innerHeight || d.documentElement.clientHeight) &&
      rect.left < (w.innerWidth || d.documentElement.clientWidth);
  }
  function visiblePlayerPlaceholders() {
    return Array.prototype.slice.call(d.querySelectorAll('.bsc-player-avatar-pending[data-bsc-remote-photo-tag]'))
      .filter(isVisible);
  }
  function loadVisiblePlayers() {
    if (typeof w.BSC_HYDRATE_PLAYER_PHOTOS !== 'function') return Promise.resolve();
    var nodes = visiblePlayerPlaceholders();
    if (!nodes.length) return Promise.resolve();
    status('Carregando fotos dos jogadores…');
    return Promise.all(nodes.map(function (node) {
      return Promise.resolve(w.BSC_HYDRATE_PLAYER_PHOTOS(node, true)).catch(function () {});
    }));
  }
  function waitForImage(image) {
    if (!image || image.complete) return Promise.resolve();
    image.loading = 'eager';
    try { image.fetchPriority = 'high'; } catch (e) {}
    return new Promise(function (resolve) {
      var done = false;
      var timer = w.setTimeout(function () {
        if (done) return;
        done = true;
        image.dataset.bscLoaderTimedOut = '1';
        resolve();
      }, 20000);
      function finish() {
        if (done) return;
        done = true;
        w.clearTimeout(timer);
        resolve();
      }
      image.addEventListener('load', finish, { once: true });
      image.addEventListener('error', finish, { once: true });
      if (image.complete) finish();
    });
  }
  function visibleImages() {
    return Array.prototype.slice.call(d.images).filter(function(image){
      return isVisible(image) && image.dataset.bscLoaderTimedOut !== '1';
    });
  }
  async function waitForVisibleImages() {
    for (var pass = 0; pass < 8; pass++) {
      await loadVisiblePlayers();
      var images = visibleImages();
      images.forEach(function (image) {
        image.loading = 'eager';
        try { image.fetchPriority = 'high'; } catch (e) {}
      });
      var pending = images.filter(function (image) { return !image.complete; });
      status(pending.length
        ? 'Carregando ' + pending.length + ' imagem(ns) visível(is)…'
        : 'Conferindo fotos dos jogadores e imagens…');
      await Promise.all(pending.map(waitForImage));
      await nextFrame();
      await nextFrame();
      var stillPendingPlayers = visiblePlayerPlaceholders().filter(function (node) {
        return node.dataset.bscPhotoFinished !== '1';
      });
      var stillPendingImages = visibleImages().filter(function (image) { return !image.complete; });
      if (!stillPendingPlayers.length && !stillPendingImages.length) return;
    }
  }
  function hide() {
    if (finished) return;
    finished = true;
    overlay.classList.add('is-hidden');
    w.setTimeout(function () {
      if (overlay && overlay.parentNode) overlay.parentNode.removeChild(overlay);
    }, 500);
  }
  function finishWhenReady() {
    if (running || finished || !dataReady || !photoIndexReady) return;
    running = true;
    status('Finalizando o carregamento das imagens…');
    waitForVisibleImages().then(hide).catch(function (error) {
      console.warn('[BSC LOADER] Falha ao aguardar imagens visíveis:', error);
      hide();
    });
  }

  w.addEventListener('bscinfos:data-ready', function () {
    dataReady = true;
    finishWhenReady();
  });
  w.addEventListener('bscinfos:player-photos-ready', function () {
    photoIndexReady = true;
    finishWhenReady();
  });
})(window, document);
