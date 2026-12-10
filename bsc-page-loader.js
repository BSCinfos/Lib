/* BSCinfos · carregamento da tela ativa.
   Aguarda os dados, o índice de fotos e todas as imagens da tela inicial,
   incluindo imagens abaixo da dobra e retratos de jogadores. */
(function (w, d) {
  'use strict';
  if (w.__BSC_PAGE_LOADER_INSTALLED) return;
  w.__BSC_PAGE_LOADER_INSTALLED = true;

  var dataReady = false, photoIndexReady = false, running = false, finished = false;
  var mutationVersion = 0;
  var overlay = d.createElement('div');
  overlay.id = 'bsc-page-loader';
  overlay.setAttribute('role', 'status');
  overlay.setAttribute('aria-live', 'polite');
  overlay.innerHTML = '<div class="bsc-page-loader-card">' +
    '<span class="bsc-page-loader-spinner" aria-hidden="true"></span>' +
    '<strong>BSCINFOS</strong>' +
    '<span class="bsc-page-loader-message">Preparando dados e imagens…</span></div>';
  if (d.body) d.body.appendChild(overlay);
  else d.addEventListener('DOMContentLoaded', function () { d.body.appendChild(overlay); }, { once: true });

  var observer = new MutationObserver(function () { mutationVersion++; });
  function observe() {
    if (!d.body) return;
    observer.observe(d.body, {
      childList: true, subtree: true, attributes: true,
      attributeFilter: ['src', 'srcset', 'class', 'style', 'hidden']
    });
  }
  if (d.body) observe();
  else d.addEventListener('DOMContentLoaded', observe, { once: true });

  function status(message) {
    var node = overlay.querySelector('.bsc-page-loader-message');
    if (node) node.textContent = message;
  }
  function nextFrame() {
    return new Promise(function (resolve) {
      (w.requestAnimationFrame || function (fn) { return w.setTimeout(fn, 30); })(resolve);
    });
  }
  function isInActiveScreen(element) {
    if (!element || !element.isConnected) return false;
    if (element.closest && element.closest('.tela-oculta,[hidden]')) return false;
    var style = w.getComputedStyle ? w.getComputedStyle(element) : null;
    if (style && (style.display === 'none' || style.visibility === 'hidden')) return false;
    var rect = element.getBoundingClientRect();
    // Inclui imagens fora da dobra, desde que pertençam à tela ativa.
    return rect.width > 0 && rect.height > 0;
  }
  function activePlayerPlaceholders() {
    return Array.prototype.slice.call(d.querySelectorAll('.bsc-player-avatar-pending[data-bsc-remote-photo-tag]'))
      .filter(isInActiveScreen);
  }
  function activeImages() {
    return Array.prototype.slice.call(d.images).filter(isInActiveScreen);
  }
  function isPlayerImage(image) {
    return !!(image && image.closest && image.closest(
      '.bsc-player-photo-wrap,.scrim-player-photo-wrap,.bsc-brawler-example-player'
    ));
  }
  function waitForImage(image) {
    if (!image) return Promise.resolve();
    image.loading = 'eager';
    image.decoding = 'async';
    if (isPlayerImage(image)) {
      try { image.fetchPriority = 'high'; } catch (e) {}
    }
    if (image.complete || image.dataset.bscLoaderTimedOut === '1') return Promise.resolve();
    return new Promise(function (resolve) {
      var done = false;
      var timer = w.setTimeout(function () {
        if (done) return;
        done = true;
        image.dataset.bscLoaderTimedOut = '1';
        resolve();
      }, 30000);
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
  function decodeImage(image) {
    if (!image || !image.complete || !image.naturalWidth || typeof image.decode !== 'function') return Promise.resolve();
    return image.decode().catch(function () {});
  }
  async function hydrateActivePlayers() {
    var nodes = activePlayerPlaceholders();
    if (!nodes.length || typeof w.BSC_HYDRATE_PLAYER_PHOTOS !== 'function') return;
    status('Carregando fotos de ' + nodes.length + ' jogador(es)…');
    await Promise.all(nodes.map(function (node) {
      return Promise.resolve(w.BSC_HYDRATE_PLAYER_PHOTOS(node, true)).catch(function () {});
    }));
  }
  async function waitForActiveImages() {
    var stablePasses = 0, previousSignature = '';
    for (var pass = 0; pass < 18 && stablePasses < 2; pass++) {
      var before = mutationVersion;
      await hydrateActivePlayers();
      var images = activeImages();
      images.forEach(function (image) {
        image.loading = 'eager';
        image.decoding = 'async';
        if (isPlayerImage(image)) {
          try { image.fetchPriority = 'high'; } catch (e) {}
        }
      });
      var pending = images.filter(function (image) {
        return !image.complete && image.dataset.bscLoaderTimedOut !== '1';
      });
      status(pending.length
        ? 'Carregando ' + pending.length + ' imagem(ns) restantes…'
        : 'Confirmando fotos dos jogadores e imagens…');
      await Promise.all(images.map(waitForImage));
      await Promise.all(images.map(decodeImage));
      await nextFrame();
      await nextFrame();

      var playersLeft = activePlayerPlaceholders().filter(function (node) {
        return node.dataset.bscPhotoFinished !== '1';
      });
      var remaining = activeImages().filter(function (image) {
        return !image.complete && image.dataset.bscLoaderTimedOut !== '1';
      });
      var signature = activeImages().length + '|' + playersLeft.length + '|' + mutationVersion;
      if (!playersLeft.length && !remaining.length && before === mutationVersion && signature === previousSignature) {
        stablePasses++;
      } else {
        stablePasses = 0;
      }
      previousSignature = signature;
    }
  }
  function hide() {
    if (finished) return;
    finished = true;
    observer.disconnect();
    overlay.classList.add('is-hidden');
    w.setTimeout(function () {
      if (overlay && overlay.parentNode) overlay.parentNode.removeChild(overlay);
    }, 500);
  }
  function finishWhenReady() {
    if (running || finished || !dataReady || !photoIndexReady) return;
    running = true;
    status('Finalizando o carregamento das imagens…');
    waitForActiveImages().then(hide).catch(function (error) {
      console.warn('[BSC LOADER] Falha ao aguardar imagens da tela ativa:', error);
      hide();
    });
  }
  w.addEventListener('bscinfos:data-ready', function () {
    dataReady = true; finishWhenReady();
  });
  w.addEventListener('bscinfos:player-photos-ready', function () {
    photoIndexReady = true; finishWhenReady();
  });
  // Trata o caso em que o índice terminou de carregar antes deste script executar.
  if (w.BSC_PLAYER_PHOTOS_READY) photoIndexReady = true;
  finishWhenReady();
})(window, document);
