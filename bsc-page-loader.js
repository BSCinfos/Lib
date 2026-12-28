/* BSCinfos · carregamento de dados e imagens essenciais.
   A interface só é liberada depois que os retratos de jogadores e os ícones
   dos Brawlers visíveis carregam, ou esgotam as três tentativas disponíveis. */
(function (w, d) {
  'use strict';
  if (w.__BSC_PAGE_LOADER_INSTALLED) return;
  w.__BSC_PAGE_LOADER_INSTALLED = true;

  var dataReady = !!w.__BSC_DATA_READY;
  var running = false;
  var finished = false;
  var imageStates = new WeakMap();
  var playerTasks = new WeakMap();
  var assetObserver = null;
  var quietTimer = null;
  var scanQueued = false;
  var resolveAssetWait = null;
  var overlay = d.createElement('div');
  overlay.id = 'bsc-page-loader';
  overlay.setAttribute('role', 'status');
  overlay.setAttribute('aria-live', 'polite');
  overlay.innerHTML =
    '<div class="bsc-page-loader-card">' +
      '<span class="bsc-page-loader-mark">' +
        '<span class="bsc-page-loader-spinner" aria-hidden="true"></span>' +
        '<img class="bsc-page-loader-logo" src="bscinfos-holiday-logo.webp?v=20261227-loader-logo1" alt="BSCinfos">' +
      '</span>' +
      '<strong>BSCINFOS</strong>' +
      '<span class="bsc-page-loader-message">Carregando tabelas</span>' +
    '</div>';

  function attachOverlay() {
    if (d.body && !overlay.isConnected) d.body.appendChild(overlay);
  }
  attachOverlay();
  if (!overlay.isConnected) d.addEventListener('DOMContentLoaded', attachOverlay, { once: true });

  function status(message) {
    var node = overlay.querySelector('.bsc-page-loader-message');
    if (node) node.textContent = message;
  }

  function isVisibleOnPage(node) {
    if (!node || !node.isConnected || (node.closest && node.closest('.tela-oculta,[hidden]'))) return false;
    var style = w.getComputedStyle ? w.getComputedStyle(node) : null;
    if (style && (style.display === 'none' || style.visibility === 'hidden')) return false;
    var rect = node.getBoundingClientRect();
    // Inclui imagens abaixo da dobra, desde que façam parte da tela ativa.
    // Telas e painéis ocultos continuam fora da fila de carregamento.
    return rect.width > 0 && rect.height > 0;
  }

  function isPlayerImage(image) {
    if (!image || !image.tagName || image.tagName !== 'IMG') return false;
    if (image.classList && image.classList.contains('bsc-player-default-icon')) return false;
    if (image.closest && image.closest('.bsc-player-photo-wrap,.scrim-player-photo-wrap,.bsc-player-avatar-remote,.team-battle-star-player')) return true;
    var src = String(image.getAttribute('src') || '').toLowerCase();
    return /corestats\.pro|brawltools\.net|cdn\.brawlify\.com\/profile\//i.test(src);
  }

  function isBrawlerImage(image) {
    if (!image || !image.tagName || image.tagName !== 'IMG') return false;
    if (image.classList && (
      image.classList.contains('bsc-player-default-icon') ||
      image.classList.contains('bsc-page-loader-logo')
    )) return false;
    if (image.hasAttribute('data-brawler')) return true;
    if (image.classList && (
      image.classList.contains('bsc-pin-image') ||
      image.classList.contains('bsc-bf') ||
      image.classList.contains('bsc-example-brawler-pin') ||
      image.classList.contains('bscbc-brawler-logo') ||
      image.classList.contains('bscbc-pin-small') ||
      image.classList.contains('bscbc-profile-pin')
    )) return true;
    var src = String(image.getAttribute('src') || '').toLowerCase();
    return /(^|\/)brawlers\//.test(src) || /cdn\.brawlify\.com\/brawlers\//.test(src);
  }

  function isLogoImage(image) {
    if (!image || !image.tagName || image.tagName !== 'IMG') return false;
    if (image.classList && (
      image.classList.contains('bsc-player-default-icon') ||
      image.classList.contains('bsc-page-loader-logo')
    )) return false;
    if (image.classList && (
      image.classList.contains('bsc-player-team-logo') ||
      image.classList.contains('bsc-brawler-example-team-logo') ||
      image.classList.contains('bsc-team-logo') ||
      image.classList.contains('team-logo') ||
      image.classList.contains('team-logo-img') ||
      image.classList.contains('bsc-meta-icon') ||
      image.classList.contains('bsc-mode-icon')
    )) return true;
    var src = String(image.getAttribute('src') || '').toLowerCase();
    return src.indexOf('element/teams/') >= 0 ||
      src.indexOf('element/modes/') >= 0 ||
      src.indexOf('/teams/') >= 0 ||
      src.indexOf('/logos/') >= 0 ||
      src.indexOf('/gamemodes/') >= 0;
  }

  function isTrackedImage(image) {
    return isPlayerImage(image) || isBrawlerImage(image) || isLogoImage(image);
  }

  function markPlayerImageLoaded(image) {
    if (!isPlayerImage(image) || !image.closest) return;
    var wrapper = image.closest('.bsc-player-photo-wrap,.scrim-player-photo-wrap');
    if (!wrapper) return;
    wrapper.classList.remove('photo-failed');
    wrapper.classList.add('photo-loaded');
    var fallback = wrapper.querySelector('.bsc-player-avatar-fallback,.scrim-player-initial,.bsc-player-initial');
    if (fallback) fallback.remove();
  }

  function completeState(state) {
    if (!state || state.done) return;
    state.done = true;
    if (state.resolve) state.resolve();
    scheduleScan();
  }

  function retryUrl(source, attempt) {
    var value = String(source || '');
    var hashIndex = value.indexOf('#');
    var hash = hashIndex >= 0 ? value.slice(hashIndex) : '';
    var clean = hashIndex >= 0 ? value.slice(0, hashIndex) : value;
    return clean + (clean.indexOf('?') >= 0 ? '&' : '?') +
      'bsc_loader_retry=' + attempt + '-' + Date.now() + hash;
  }

  function handleImageFailure(image, state, event) {
    if (!state || state.done) return;
    if (state.attempts < 3) {
      if (event && typeof event.stopImmediatePropagation === 'function') event.stopImmediatePropagation();
      state.attempts++;
      state.src = retryUrl(state.original, state.attempts);
      image.dataset.bscLoaderAttempts = String(state.attempts);
      image.dataset.bscLoaderRetrying = '1';
      image.loading = 'eager';
      try { image.fetchPriority = 'high'; } catch (e) {}
      image.setAttribute('src', state.src);
      return;
    }

    image.dataset.bscLoaderAttempts = '3';
    image.dataset.bscLoaderExhausted = '1';
    completeState(state);
    // Na terceira falha, os fallbacks já existentes no sistema podem executar.
  }

  function ensureImage(image) {
    if (!isTrackedImage(image) || !isVisibleOnPage(image)) return null;
    var source = String(image.getAttribute('src') || '').trim();
    if (!source || /^data:/i.test(source) || source === '#') return null;
    var old = imageStates.get(image);
    if (old && old.src === source) {
      if (!old.done && image.complete) {
        if (image.naturalWidth > 0) { markPlayerImageLoaded(image); completeState(old); }
        else w.setTimeout(function () {
          if (!old.done && image.isConnected) handleImageFailure(image, old, null);
        }, 0);
      }
      return old;
    }
    if (old && !old.done) completeState(old);

    var resolve;
    var state = {
      original: source,
      src: source,
      attempts: 1,
      done: false,
      resolve: null,
      promise: new Promise(function (done) { resolve = done; })
    };
    state.resolve = resolve;
    imageStates.set(image, state);
    image.dataset.bscLoaderAttempts = '1';
    delete image.dataset.bscLoaderExhausted;
    image.loading = 'eager';
    image.decoding = 'async';
    try { image.fetchPriority = 'high'; } catch (e) {}

    if (image.complete) {
      if (image.naturalWidth > 0) { markPlayerImageLoaded(image); completeState(state); }
      else w.setTimeout(function () {
        if (!state.done && image.isConnected) handleImageFailure(image, state, null);
      }, 0);
    }
    return state;
  }

  function onImageLoad(event) {
    var image = event && event.target;
    if (!isTrackedImage(image) || !isVisibleOnPage(image)) return;
    var state = imageStates.get(image) || ensureImage(image);
    if (state && image.naturalWidth > 0) completeState(state);
  }

  function onImageError(event) {
    var image = event && event.target;
    if (!isTrackedImage(image)) return;
    var state = imageStates.get(image);
    if (!state) {
      // O erro pode acontecer antes da primeira varredura do MutationObserver.
      var source = String(image.getAttribute('src') || '').trim();
      if (!source) return;
      var resolve;
      state = {
        original: source, src: source, attempts: 1, done: false, resolve: null,
        promise: new Promise(function (done) { resolve = done; })
      };
      state.resolve = resolve;
      imageStates.set(image, state);
    }
    handleImageFailure(image, state, event);
  }

  // Começa a observar antes do CSV terminar para não perder erros de imagens
  // que sejam disparados enquanto os dados e os catálogos estão carregando.
  w.addEventListener('load', onImageLoad, true);
  w.addEventListener('error', onImageError, true);

  function hydratePendingPlayer(node) {
    if (!node || !node.isConnected || node.dataset.bscPhotoFinished === '1') return Promise.resolve();
    var existing = playerTasks.get(node);
    if (existing) return existing;
    if (typeof w.BSC_HYDRATE_PLAYER_PHOTOS !== 'function') {
      node.classList.remove('bsc-player-avatar-pending');
      node.dataset.bscPhotoFinished = '1';
      return Promise.resolve();
    }
    var task = Promise.resolve(w.BSC_HYDRATE_PLAYER_PHOTOS(node, true)).catch(function (error) {
      console.warn('[BSC LOADER] Falha ao resolver a foto do jogador:', error);
    }).then(function () {
      playerTasks.delete(node);
      scheduleScan();
    });
    playerTasks.set(node, task);
    return task;
  }

  function waitForReadySignal(flag, eventName, shouldWait) {
    if (!shouldWait || w[flag]) return Promise.resolve();
    return new Promise(function (resolve) {
      var done = false;
      function finish() {
        if (done) return;
        done = true;
        w.removeEventListener(eventName, finish);
        resolve();
      }
      w.addEventListener(eventName, finish);
      if (w[flag]) finish();
    });
  }

  function scanAssets() {
    var images = Array.prototype.slice.call(d.images).filter(function (image) {
      return isTrackedImage(image) && isVisibleOnPage(image);
    });
    var pendingPhotoImages = [];
    var pendingLogoImages = [];
    images.forEach(function (image) {
      var state = ensureImage(image);
      if (!state || state.done) return;
      if (isPlayerImage(image)) pendingPhotoImages.push(state.promise);
      else pendingLogoImages.push(state.promise);
    });

    var playerNodes = Array.prototype.slice.call(
      d.querySelectorAll('.bsc-player-avatar-pending[data-bsc-remote-photo-tag]')
    ).filter(isVisibleOnPage);
    var playerPending = playerNodes.map(hydratePendingPlayer);

    return {
      imageCount: images.length,
      pendingPhotoImages: pendingPhotoImages,
      pendingLogoImages: pendingLogoImages,
      pendingPlayers: playerPending,
      pending: pendingPhotoImages.concat(pendingLogoImages, playerPending)
    };
  }

  function scheduleScan() {
    if (scanQueued || finished || !running) return;
    scanQueued = true;
    w.setTimeout(function () {
      scanQueued = false;
      if (resolveAssetWait) resolveAssetWait();
    }, 0);
  }

  function waitForTrackedAssets() {
    return new Promise(function (resolve) {
      var settled = false;
      var checkQueued = false;

      function finish() {
        if (settled) return;
        settled = true;
        if (quietTimer) w.clearTimeout(quietTimer);
        if (assetObserver) assetObserver.disconnect();
        w.removeEventListener('load', onImageLoad, true);
        w.removeEventListener('error', onImageError, true);
        w.removeEventListener('scroll', scheduleScan, true);
        w.removeEventListener('resize', scheduleScan);
        resolve();
      }

      function check() {
        if (settled || checkQueued) return;
        checkQueued = true;
        w.setTimeout(function () {
          checkQueued = false;
          var result = scanAssets();
          var pending = result.pending.length;
          var playersReady = !w.BSC_ANALYSIS_PANELS || !!w.BSC_PLAYER_PHOTOS_READY;

          if (!playersReady) {
            status('Carregando players');
          } else if (result.pendingPlayers.length || result.pendingPhotoImages.length) {
            status('Carregando fotos');
          } else if (!w.BSC_ASSETS || !w.BSC_ASSETS_READY || result.pendingLogoImages.length) {
            status('Carregando logos');
          } else if (pending) {
            status('Carregando dados');
          } else {
            status('Aguarde...');
          }

          if (pending) {
            if (quietTimer) { w.clearTimeout(quietTimer); quietTimer = null; }
            Promise.all(result.pending).then(check);
          } else {
            if (quietTimer) w.clearTimeout(quietTimer);
            quietTimer = w.setTimeout(function () {
              quietTimer = null;
              var latest = scanAssets();
              if (latest.pending.length) check();
              else {
                status('Aguarde...');
                finish();
              }
            }, 650);
          }
        }, 0);
      }

      resolveAssetWait = check;
      w.addEventListener('scroll', scheduleScan, true);
      w.addEventListener('resize', scheduleScan);
      if (typeof MutationObserver === 'function') {
        assetObserver = new MutationObserver(function (records) {
          var relevant = false;
          records.forEach(function (record) {
            if (record.type === 'attributes') {
              if (record.target && record.target.tagName === 'IMG' &&
                  isTrackedImage(record.target)) {
                ensureImage(record.target);
                relevant = true;
              } else if (record.attributeName === 'class' &&
                  record.target && record.target.classList &&
                  record.target.classList.contains('bsc-player-avatar-pending')) {
                relevant = true;
              }
              return;
            }
            Array.prototype.forEach.call(record.addedNodes || [], function (node) {
              if (!node || node.nodeType !== 1) return;
              if (node.tagName === 'IMG' && isTrackedImage(node)) {
                ensureImage(node);
                relevant = true;
              }
              if (node.matches && node.matches('.bsc-player-avatar-pending[data-bsc-remote-photo-tag]')) relevant = true;
              if (node.querySelectorAll) {
                if (node.querySelector('img.bsc-pin-image,img.bsc-bf,img[data-brawler],img.team-logo,img.team-logo-img,img.bsc-player-team-logo,.bsc-player-photo-wrap img,.scrim-player-photo-wrap img,.bsc-player-avatar-pending[data-bsc-remote-photo-tag]')) relevant = true;
                Array.prototype.forEach.call(node.querySelectorAll('img'), function (image) {
                  if (isTrackedImage(image)) ensureImage(image);
                });
              }
            });
          });
          if (relevant) scheduleScan();
        });
        assetObserver.observe(d.body || d.documentElement, {
          childList: true, subtree: true, attributes: true,
          attributeFilter: ['src', 'class', 'data-bsc-photo-finished']
        });
      }
      check();
    });
  }

  function hide() {
    if (finished) return;
    finished = true;
    w.clearTimeout(maxWaitTimer);
    overlay.classList.add('is-hidden');
    w.setTimeout(function () {
      if (overlay.parentNode) overlay.parentNode.removeChild(overlay);
    }, 320);
  }

  var maxWaitTimer = w.setTimeout(function () {
    if (!finished) {
      status('Continuando em segundo plano');
      hide();
    }
  }, 15000);

  var dataStageTimer = w.setTimeout(function () {
    if (!dataReady && !finished) status('Carregando dados');
  }, 550);

  function finishWhenReady() {
    if (running || finished || !dataReady) return;
    running = true;
    w.clearTimeout(dataStageTimer);
    status('Carregando players');

    Promise.all([
      waitForReadySignal('BSC_PLAYER_PHOTOS_READY', 'bscinfos:player-photos-ready', !!w.BSC_ANALYSIS_PANELS)
        .then(function () { status('Carregando fotos'); }),
      waitForReadySignal('BSC_ASSETS_READY', 'bsc-assets-ready', !!w.BSC_ASSETS)
    ]).then(function () {
      status('Carregando logos');
      return waitForTrackedAssets();
    }).then(function () {
      status('Aguarde...');
      w.setTimeout(hide, 550);
    }).catch(function (error) {
      console.error('[BSC LOADER] Não foi possível concluir a verificação de imagens:', error);
      status('Aguarde...');
      waitForTrackedAssets().then(function () {
        status('Aguarde...');
        w.setTimeout(hide, 550);
      });
    });
  }

  w.addEventListener('bscinfos:data-ready', function () {
    dataReady = true;
    w.clearTimeout(dataStageTimer);
    status('Carregando players');
    finishWhenReady();
  });

  w.addEventListener('bscinfos:data-error', function (event) {
    var message = event && event.detail && event.detail.message
      ? event.detail.message
      : 'Não foi possível carregar os dados. Verifique sua conexão e atualize a página.';
    var notice = d.getElementById('bsc-data-load-error');
    if (!notice) {
      notice = d.createElement('div');
      notice.id = 'bsc-data-load-error';
      notice.setAttribute('role', 'alert');
      notice.style.cssText = 'position:fixed;left:16px;right:16px;bottom:16px;z-index:99999;max-width:680px;margin:auto;padding:14px 16px;border:1px solid #a66b32;border-radius:10px;background:#21190f;color:#ffe2bd;font:13px/1.5 system-ui,sans-serif;box-shadow:0 8px 30px #0008';
      var textNode = d.createElement('span');
      textNode.className = 'bsc-data-load-error-message';
      notice.appendChild(textNode);
      var retry = d.createElement('button');
      retry.type = 'button';
      retry.textContent = 'Tentar novamente';
      retry.style.cssText = 'margin-left:12px;padding:7px 10px;border:1px solid #a66b32;border-radius:7px;background:#392719;color:#fff;cursor:pointer';
      retry.addEventListener('click', function () { w.location.reload(); });
      notice.appendChild(retry);
      (d.body || d.documentElement).appendChild(notice);
    }
    var target = notice.querySelector('.bsc-data-load-error-message');
    if (target) target.textContent = message;
    dataReady = true;
    finishWhenReady();
  });

  if (dataReady) finishWhenReady();
})(window, document);
