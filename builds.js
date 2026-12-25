/* Armazenamento de builds de partidas do Matcherino (torneios Ouro e Prata).
   Fonte pública: data/builds_matcherino.json (commitado no GitHub). O admin edita uma cópia de trabalho
   neste navegador e exporta o JSON para publicar. */
(function (d) {
  'use strict';
  var T = function (s) { return window.BSC_I18N ? window.BSC_I18N.t(s) : s; };
  var LS = 'bsc_builds_v1';
  var ehAdmin = !!(window.BSC_USER && window.BSC_USER() === 'admin');
  var catalogo = [], builds = [], tier = '';
  var $ = function (id) { return d.getElementById(id); };

  function lerLocal() { try { var j = JSON.parse(localStorage.getItem(LS)); return Array.isArray(j) ? j : null; } catch (e) { return null; } }
  function salvarLocal() { try { localStorage.setItem(LS, JSON.stringify(builds)); } catch (e) {} }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function brawlerInfo(nome) { return catalogo.find(function (b) { return String(b.name).toUpperCase() === String(nome).toUpperCase(); }) || null; }
  function item(lista, nome) { return (lista || []).find(function (x) { return String(x.name).toLowerCase() === String(nome).toLowerCase(); }) || null; }

  function preencherBrawlers() {
    var sel = $('bf-brawler');
    sel.innerHTML = '<option value="">—</option>' + catalogo.map(function (b) { return '<option>' + esc(b.name) + '</option>'; }).join('');
  }
  function preencherItens() {
    var b = brawlerInfo($('bf-brawler').value);
    var opt = function (l) { return '<option value="">—</option>' + (l || []).map(function (x) { return '<option>' + esc(x.name) + '</option>'; }).join(''); };
    $('bf-gadget').innerHTML = opt(b && b.gadgets);
    $('bf-star').innerHTML = opt(b && b.starPowers);
  }

  function render() {
    var box = $('builds-list');
    var lista = builds.filter(function (b) { return !tier || b.tier === tier; });
    if (!lista.length) { box.innerHTML = '<div class="builds-empty">' + esc(T('Nenhuma build registrada.')) + '</div>'; return; }
    var grupos = {};
    lista.slice().sort(function (a, b) { return (b.criado || 0) - (a.criado || 0); }).forEach(function (b) {
      var k = b.tier + '|' + b.torneio; (grupos[k] = grupos[k] || []).push(b);
    });
    box.innerHTML = Object.keys(grupos).map(function (k) {
      var g = grupos[k], t = g[0].tier;
      return '<div class="builds-group"><h2><span class="tier-pill tier-' + esc(t) + '">' + esc(T(t === 'ouro' ? 'Ouro' : 'Prata')) + '</span>' + esc(g[0].torneio) + '</h2><div class="builds-cards">' +
        g.map(function (b) {
          var info = brawlerInfo(b.brawler), gd = info && item(info.gadgets, b.gadget), sp = info && item(info.starPowers, b.star_power);
          var img = info ? info.imageUrl : 'brawlers/default.png';
          var abilityImage = function (choice, kind) {
            if (choice && (String(choice.imageUrl || '').indexOf('https://') === 0 || String(choice.imageUrl || '').indexOf('http://') === 0)) return choice.imageUrl;
            var abilityId = Number(choice && choice.id);
            if (abilityId > 0) {
              var folder = kind === 'gadget' ? 'gadgets' : 'star-powers';
              return 'https://cdn.brawlify.com/' + folder + '/borderless/' + abilityId + '.png';
            }
            try {
              var api = window.BSC_BRAWLER_CLASS;
              if (api && typeof api.abilityImage === 'function') return api.abilityImage(b.brawler, choice && choice.name, kind);
            } catch (_) {}
            return '';
          };
          var it = [];
          if (b.gadget) {
            var gadgetIcon = abilityImage(gd, 'gadget');
            it.push('<span>' + (gadgetIcon ? '<img src="' + esc(gadgetIcon) + '" alt="' + esc(b.gadget) + '" title="' + esc(b.gadget) + '" loading="lazy">' : '') + esc(b.gadget) + '</span>');
          }
          if (b.star_power) {
            var starIcon = abilityImage(sp, 'starPower');
            it.push('<span>' + (starIcon ? '<img src="' + esc(starIcon) + '" alt="' + esc(b.star_power) + '" title="' + esc(b.star_power) + '" loading="lazy">' : '') + esc(b.star_power) + '</span>');
          }
          if (b.hipercarga) it.push('<span>⚡ ' + esc(b.hipercarga) + '</span>');
          if (b.gear1) it.push('<span>⚙ ' + esc(b.gear1) + '</span>');
          if (b.gear2) it.push('<span>⚙ ' + esc(b.gear2) + '</span>');
          return '<div class="build-card"><img class="bb" src="' + esc(img) + '" alt="" onerror="this.src=\'brawlers/default.png\'">' +
            '<div><div class="bn">' + esc(b.brawler) + '</div><div class="bm">' + esc(b.jogador) + ' · ' + esc(b.time) + (b.id_partida ? ' · ' + esc(b.id_partida) : '') + '</div>' +
            '<div class="build-items">' + it.join('') + '</div></div>' +
            (ehAdmin ? '<button type="button" class="build-del" data-id="' + esc(b.id) + '" title="' + esc(T('Excluir')) + '" aria-label="' + esc(T('Excluir')) + '">×</button>' : '') + '</div>';
        }).join('') + '</div></div>';
    }).join('');
    if (window.BSC_I18N) window.BSC_I18N.apply(box);
  }

  function exportar() {
    var blob = new Blob([JSON.stringify({ versao: 1, atualizado: new Date().toISOString(), builds: builds }, null, 2)], { type: 'application/json' });
    var a = d.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'builds_matcherino.json'; a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
  }

  function iniciar() {
    d.querySelectorAll('.builds-tab').forEach(function (b) {
      b.addEventListener('click', function () {
        tier = b.dataset.tier;
        d.querySelectorAll('.builds-tab').forEach(function (x) { x.classList.toggle('is-on', x === b); x.setAttribute('aria-selected', String(x === b)); });
        render();
      });
    });
    $('builds-list').addEventListener('click', function (e) {
      var del = e.target.closest('.build-del'); if (!del || !ehAdmin) return;
      builds = builds.filter(function (b) { return b.id !== del.dataset.id; }); salvarLocal(); render();
    });
    if (ehAdmin) {
      $('builds-form').hidden = false;
      $('bf-brawler').addEventListener('change', preencherItens);
      $('builds-form').addEventListener('submit', function (e) {
        e.preventDefault();
        var v = function (id) { return $(id).value.trim(); };
        builds.push({
          id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), criado: Date.now(),
          tier: v('bf-tier'), torneio: v('bf-torneio'), id_partida: v('bf-partida'), time: v('bf-time'),
          jogador: v('bf-jogador'), brawler: v('bf-brawler'), gadget: v('bf-gadget'), star_power: v('bf-star'),
          hipercarga: v('bf-hiper'), gear1: v('bf-gear1'), gear2: v('bf-gear2')
        });
        salvarLocal(); render();
        ['bf-jogador', 'bf-hiper', 'bf-gear1', 'bf-gear2'].forEach(function (id) { $(id).value = ''; });
        $('bf-brawler').value = ''; preencherItens(); $('bf-jogador').focus();
      });
      $('bf-export').addEventListener('click', exportar);
      $('bf-import').addEventListener('change', function (e) {
        var f = e.target.files[0]; if (!f) return;
        f.text().then(function (txt) {
          var j = JSON.parse(txt), lista = Array.isArray(j) ? j : j.builds;
          if (!Array.isArray(lista)) throw new Error('formato');
          var ids = {}; builds.forEach(function (b) { ids[b.id] = 1; });
          lista.forEach(function (b) { if (b && b.id && !ids[b.id]) builds.push(b); });
          salvarLocal(); render();
        }).catch(function () { alert('JSON inválido.'); });
        e.target.value = '';
      });
    } else {
      $('builds-lock').hidden = false;
    }
    if (window.BSC_I18N) { window.BSC_I18N.apply(d.body); window.BSC_I18N.onChange(render); }
  }

  Promise.all([
    fetch('https://api.brawlapi.com/v1/brawlers', { cache: 'no-cache' }).then(function (r) {
      if (!r.ok) throw new Error('BrawlAPI HTTP ' + r.status);
      return r.json();
    }).catch(function () {
      return fetch('data/brawlapi_brawlers.json', { cache: 'no-cache' }).then(function (r) { return r.json(); }).catch(function () { return []; });
    }),
    fetch('data/builds_matcherino.json?t=' + Date.now(), { cache: 'no-store' }).then(function (r) { return r.json(); }).catch(function () { return { builds: [] }; })
  ]).then(function (res) {
    catalogo = (Array.isArray(res[0]) ? res[0] : res[0].list || []).slice().sort(function (a, b) { return a.name.localeCompare(b.name); });
    var remoto = (res[1] && res[1].builds) || [];
    builds = (ehAdmin && lerLocal()) || remoto;
    preencherBrawlers(); preencherItens(); iniciar(); render();
  });
})(document);
