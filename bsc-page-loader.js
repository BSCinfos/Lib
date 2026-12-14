/* BSCinfos · carregamento progressivo.
   A tela só espera os dados essenciais e, no máximo, um curto período pelas
   imagens que já estão visíveis. Fotos remotas e imagens abaixo da dobra são
   carregadas em segundo plano conforme necessário. */
(function (w, d) {
  'use strict';
  if (w.__BSC_PAGE_LOADER_INSTALLED) return;
  w.__BSC_PAGE_LOADER_INSTALLED = true;

  var dataReady = !!w.__BSC_DATA_READY;
  var running = false;
  var finished = false;
  var overlay = d.createElement('div');
  overlay.id = 'bsc-page-loader';
  overlay.setAttribute('role', 'status');
  overlay.setAttribute('aria-live', 'polite');
  overlay.innerHTML = '<div class="bsc-page-loader-card">' +
    '<span class="bsc-page-loader-spinner" aria-hidden="true"></span>' +
    '<strong>BSCINFOS</strong>' +
    '<span class="bsc-page-loader-message">Preparando dados essenciais…</span></div>';

  function attachOverlay() {
    if (d.body && !overlay.isConnected) d.body.appendChild(overlay);
  }
  attachOverlay();
  if (!overlay.isConnected) d.addEventListener('DOMContentLoaded', attachOverlay, { once: true });

  function status(message) {
    var node = overlay.querySelector('.bsc-page-loader-message');
    if (node) node.textContent = message;
  }
  function isVisibleInViewport(image) {
    if (!image || !image.isConnected || (image.closest && image.closest('.tela-oculta,[hidden]'))) return false;
    var style = w.getComputedStyle ? w.getComputedStyle(image) : null;
    if (style && (style.display === 'none' || style.visibility === 'hidden')) return false;
    var rect = image.getBoundingClientRect();
    var width = w.innerWidth || d.documentElement.clientWidth || 0;
    var height = w.innerHeight || d.documentElement.clientHeight || 0;
    return rect.width > 0 && rect.height > 0 &&
      rect.bottom >= 0 && rect.top <= height &&
      rect.right >= 0 && rect.left <= width;
  }
  function waitForVisibleImage(image) {
    if (!image || image.complete) return Promise.resolve();
    image.loading = 'eager';
    image.decoding = 'async';
    try { image.fetchPriority = 'high'; } catch (e) {}
    return new Promise(function (resolve) {
      var done = false;
      var timer = w.setTimeout(finish, 850);
      function finish() {
        if (done) return;
        done = true;
        w.clearTimeout(timer);
        image.removeEventListener('load', finish);
        image.removeEventListener('error', finish);
        resolve();
      }
      image.addEventListener('load', finish, { once: true });
      image.addEventListener('error', finish, { once: true });
      if (image.complete) finish();
    });
  }
  function hide() {
    if (finished) return;
    finished = true;
    overlay.classList.add('is-hidden');
    w.setTimeout(function () {
      if (overlay.parentNode) overlay.parentNode.removeChild(overlay);
    }, 300);
  }
  function finishWhenReady() {
    if (running || finished || !dataReady) return;
    running = true;
    status('Finalizando a tela…');
    var visibleImages = Array.prototype.slice.call(d.images).filter(isVisibleInViewport);
    Promise.all(visibleImages.map(waitForVisibleImage)).then(hide).catch(function () { hide(); });
  }

  w.addEventListener('bscinfos:data-ready', function () {
    dataReady = true;
    finishWhenReady();
  });

  // Se o histórico falhar, informa o usuário mesmo que o limite do overlay
  // já tenha sido atingido. A navegação continua acessível.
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
  });
  if (dataReady) finishWhenReady();

  // Não deixa um recurso remoto lento manter a página inteira bloqueada.
  // Se o histórico falhar, o restante da interface continua acessível.
  w.setTimeout(function () {
    if (!finished) {
      console.warn('[BSC LOADER] Liberando a interface após o limite de espera dos dados.');
      hide();
    }
  }, 12000);
})(window, document);
