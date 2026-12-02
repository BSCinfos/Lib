/* Listas suspensas com logo para o painel de filtros: Modo, Mapa e Time (logo do time ao lado do nome).
   Troca o visual dos <select> mantendo o select original (o app.js continua lendo e gravando nele). */
(function (w, d) {
  'use strict';
  var norm = function (s) { return String(s == null ? '' : s).toLowerCase().replace(/[^a-z0-9]/g, ''); };
  var logoPorNome = null;

  function mapaDeLogos() {
    if (logoPorNome) return logoPorNome;
    logoPorNome = {};
    try { (dadosBrutos || []).forEach(function (r) { if (r.nome_time && r.id_time && !logoPorNome[r.nome_time]) logoPorNome[r.nome_time] = r.id_time; }); } catch (e) {}
    return logoPorNome;
  }
  var NOME_MODO = { bounty: 'Bounty', brawlball: 'Brawl Ball', gemgrab: 'Gem Grab', hotzone: 'Hot Zone', heist: 'Heist', knockout: 'Knockout', deathmatch: 'Showdown' };
  function rotulo(sel, o) { return (sel.id === 'bsc-f-mode' && o.value && NOME_MODO[norm(o.value)]) || o.textContent; }
  var ICONES = {
    'bsc-f-region': function (v) { return v ? 'element/' + String(v).toLowerCase() + '.png' : ''; },
    'bsc-f-type': null,
    'bsc-f-player': null,
    'bsc-f-mode': function (v) { return v ? 'element/modes/' + norm(v) + '.png' : ''; },
    'bsc-f-map': function (v) { return v ? 'element/maps/' + norm(v) + '.png' : ''; },
    'bsc-f-team': function (v) { var id = mapaDeLogos()[v]; return id ? 'element/teams/' + String(id).toLowerCase() + '.png' : ''; }
  };

  function img(src, v, id) {
    if (!src) { var s = d.createElement('span'); s.className = 'bsc-dd-noimg'; return s; }
    var i = d.createElement('img');
    i.src = src; i.alt = ''; i.loading = 'lazy';
    if (id === 'bsc-f-map') i.setAttribute('data-map', v);
    i.onerror = function () { i.onerror = null; i.style.visibility = 'hidden'; };
    return i;
  }

  function melhorar(sel) {
    if (!sel || sel.dataset.dd) return;
    sel.dataset.dd = '1';
    var icone = ICONES[sel.id];
    var wrap = d.createElement('div'); wrap.className = 'bsc-dd';
    var btn = d.createElement('button'); btn.type = 'button'; btn.className = 'bsc-dd-btn'; btn.setAttribute('aria-haspopup', 'listbox'); btn.setAttribute('aria-expanded', 'false');
    var abriuEm = 0;
    var lista = d.createElement('ul'); lista.className = 'bsc-dd-list'; lista.setAttribute('role', 'listbox'); lista.hidden = true;
    sel.parentNode.insertBefore(wrap, sel); wrap.appendChild(btn); wrap.appendChild(lista); wrap.appendChild(sel);
    sel.classList.add('bsc-dd-native');

    function pintarBotao() {
      var o = sel.options[sel.selectedIndex];
      btn.innerHTML = '';
      if (icone) btn.appendChild(img(o && icone(o.value), o && o.value, sel.id));
      var t = d.createElement('span'); t.className = 'bsc-dd-txt'; t.textContent = o ? rotulo(sel, o) : ''; btn.appendChild(t);
      var c = d.createElement('span'); c.className = 'bsc-dd-chev'; c.textContent = '▾'; btn.appendChild(c);
    }
    function montar() {
      lista.innerHTML = '';
      Array.prototype.forEach.call(sel.options, function (o) {
        var li = d.createElement('li'); li.setAttribute('role', 'option'); li.dataset.v = o.value;
        if (o.value === sel.value) li.setAttribute('aria-selected', 'true');
        if (icone) li.appendChild(img(icone(o.value), o.value, sel.id));
        var t = d.createElement('span'); t.textContent = rotulo(sel, o); li.appendChild(t);
        li.addEventListener('click', function () {
          sel.value = o.value; sel.dispatchEvent(new Event('change', { bubbles: true }));
          fechar(); pintarBotao();
        });
        lista.appendChild(li);
      });
      pintarBotao();
    }
    function abrir() {
      montar(); lista.hidden = false; btn.setAttribute('aria-expanded', 'true');
      d.body.appendChild(lista); // fora do painel (que tem transform) para o position:fixed usar a janela
      var r = btn.getBoundingClientRect(), abaixo = w.innerHeight - r.bottom - 14, acima = r.top - 14;
      var sobe = abaixo < 200 && acima > abaixo, alt = Math.max(120, Math.min(300, sobe ? acima : abaixo));
      lista.style.position = 'fixed'; lista.style.left = r.left + 'px'; lista.style.width = r.width + 'px'; lista.style.right = 'auto';
      lista.style.maxHeight = alt + 'px';
      if (sobe) { lista.style.top = 'auto'; lista.style.bottom = (w.innerHeight - r.top + 6) + 'px'; }
      else { lista.style.bottom = 'auto'; lista.style.top = (r.bottom + 6) + 'px'; }
      var sel0 = lista.querySelector('[aria-selected="true"]'); if (sel0) lista.scrollTop = Math.max(0, sel0.offsetTop - 60);
      abriuEm = Date.now();
    }
    function fechar() { lista.hidden = true; btn.setAttribute('aria-expanded', 'false'); if (lista.parentNode !== wrap) wrap.insertBefore(lista, sel); }
    btn.addEventListener('click', function () { lista.hidden ? abrir() : fechar(); });
    d.addEventListener('click', function (e) { var dentro = e.composedPath ? e.composedPath().indexOf(wrap) >= 0 : wrap.contains(e.target); if (!dentro) fechar(); });
    d.addEventListener('keydown', function (e) { if (e.key === 'Escape') fechar(); });
    d.addEventListener('scroll', function (e) { if (Date.now() - abriuEm > 300 && !lista.contains(e.target)) fechar(); }, true);
    new MutationObserver(function () { logoPorNome = null; if (!lista.hidden) montar(); else pintarBotao(); }).observe(sel, { childList: true });
    sel.addEventListener('change', pintarBotao);
    montar(); fechar();
    if (w.BSC_ASSETS) w.BSC_ASSETS.decorar(wrap);
  }

  function procurar() {
    var achou = false;
    Object.keys(ICONES).forEach(function (id) { var s = d.getElementById(id); if (s) { melhorar(s); achou = true; } });
    return achou;
  }
  function iniciar() {
    if (procurar()) return;
    new MutationObserver(function (_, ob) { if (procurar()) ob.disconnect(); }).observe(d.body, { childList: true, subtree: true });
  }
  w.BSC_SELECT = { atualizar: function () { logoPorNome = null; procurar(); } };
  if (d.readyState === 'loading') d.addEventListener('DOMContentLoaded', iniciar); else iniciar();
})(window, document);
