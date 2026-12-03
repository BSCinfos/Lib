(function () {
  'use strict';
  const REGION = String(window.REGIAO_ATUAL || 'ALL').toUpperCase();
  const $ = id => document.getElementById(id);
  const esc = value => String(value == null ? '' : value).replace(/[&<>"']/g, c => ({
    '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'
  })[c]);

  function installStyles() {
    if ($('matcherino-public-styles')) return;
    const style = document.createElement('style');
    style.id = 'matcherino-public-styles';
    style.textContent = `
      #battlelog-source-tabs{display:flex;gap:8px;flex-wrap:wrap;margin:0 0 16px}
      #battlelog-source-tabs button{border:1px solid var(--borda-destaque,#393945);background:var(--bg-cards,#171820);color:var(--texto,#fff);padding:10px 16px;border-radius:9px;font-weight:900;cursor:pointer}
      #battlelog-source-tabs button.active{background:#7527d7;border-color:#9c55ff;color:#fff}
      #matcherino-public-panel{display:none;margin:8px 0 24px}
      .matcherino-public-head{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;margin:8px 0 14px}
      .matcherino-public-head h2{font-size:16px;margin:0;font-weight:900}
      .matcherino-public-head small{color:var(--texto-secundario,#aaa)}
      .matcherino-public-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,300px),1fr));gap:12px}
      .matcherino-public-card{display:flex;flex-direction:column;gap:9px;padding:16px;border:1px solid var(--borda-destaque,#343541);border-radius:12px;background:var(--bg-cards,#171820);color:var(--texto,#fff);text-decoration:none;min-width:0;transition:transform .15s,border-color .15s}
      .matcherino-public-card:hover{transform:translateY(-2px);border-color:#9a55ff}
      .matcherino-public-card h3{font-size:14px;line-height:1.35;margin:0;font-weight:900}
      .matcherino-public-meta{display:flex;gap:7px;flex-wrap:wrap;color:var(--texto-secundario,#aaa);font-size:11px}
      .matcherino-public-pill{font-size:9px;font-weight:900;letter-spacing:.5px;padding:4px 7px;border-radius:5px;background:rgba(160,90,255,.16);color:#c99bff;align-self:flex-start}
      .matcherino-public-open{font-size:10px;font-weight:900;color:#c99bff;margin-top:auto}
      .matcherino-public-empty{padding:20px;text-align:center;color:var(--texto-secundario,#aaa);border:1px dashed var(--borda-destaque,#393945);border-radius:10px}
    `;
    document.head.appendChild(style);
  }

  async function loadEvents() {
    const response = await fetch('api/matcherino_public.json?v=' + Date.now(), { cache: 'no-store' });
    if (!response.ok) throw new Error('HTTP ' + response.status);
    const json = await response.json();
    return Array.isArray(json.events) ? json.events : [];
  }

  function regionMatches(event) {
    if (REGION === 'ALL') return true;
    return String(event.region_code || '').toUpperCase() === REGION;
  }

  function renderEvents(events) {
    const panel = $('matcherino-public-panel');
    if (!panel) return;
    const visible = events.filter(regionMatches);
    const updated = window.__BSC_MATCHERINO_UPDATED || '';
    panel.innerHTML = `
      <div class="matcherino-public-head">
        <div><h2>MATCHERINO · GOLD EVENTS</h2><small>Eventos encontrados em páginas públicas · ${esc(REGION)}</small></div>
        <small>${updated ? 'Atualizado: ' + esc(new Date(updated).toLocaleString('pt-BR')) : 'Catálogo público'}</small>
      </div>
      <div class="matcherino-public-grid">
        ${visible.length ? visible.map(event => `
          <a class="matcherino-public-card" href="${esc(event.url)}" target="_blank" rel="noopener noreferrer">
            <span class="matcherino-public-pill">MATCHERINO GOLD</span>
            <h3>${esc(event.title || 'Torneio Matcherino')}</h3>
            <div class="matcherino-public-meta"><span>${esc(event.status || 'Status indisponível')}</span><span>·</span><span>${esc(event.region || 'Região indisponível')}</span></div>
            <div class="matcherino-public-meta"><span>${esc(event.date || 'Data indisponível')}</span>${event.format ? '<span>·</span><span>' + esc(event.format) + '</span>' : ''}</div>
            <span class="matcherino-public-open">ABRIR TORNEIO ↗</span>
          </a>`).join('') : '<div class="matcherino-public-empty">Nenhum torneio Gold público encontrado para esta região no catálogo atual.</div>'}
      </div>
      <p class="matcherino-public-empty" style="margin-top:12px;font-size:10px">O catálogo acumula eventos vistos pelo diretório público. Chaveamento, escalações, picks e bans só serão exibidos quando estiverem presentes nas páginas públicas; esta integração não acessa áreas privadas nem endpoints internos.</p>
    `;
  }

  function install() {
    const screen = $('tela-scrims');
    const list = $('scrims-lista');
    const detail = $('scrims-detalhe');
    const typeSelect = $('select-tipo');
    if (!screen || !list || !detail || screen.dataset.matcherinoInstalled === '1') return;
    screen.dataset.matcherinoInstalled = '1';
    installStyles();

    const tabs = document.createElement('div');
    tabs.id = 'battlelog-source-tabs';
    tabs.innerHTML = '<button type="button" data-kind="scrim" class="active">SCRIMS</button><button type="button" data-kind="tournament">TORNEIOS</button><button type="button" data-kind="matcherino">MATCHERINOS</button>';
    screen.insertBefore(tabs, list);

    const panel = document.createElement('section');
    panel.id = 'matcherino-public-panel';
    detail.insertAdjacentElement('afterend', panel);

    function selectKind(kind) {
      tabs.querySelectorAll('button').forEach(button => button.classList.toggle('active', button.dataset.kind === kind));
      if (typeSelect) {
        typeSelect.value = kind;
        typeSelect.dispatchEvent(new Event('change', { bubbles: true }));
      }
      const showPublic = kind === 'matcherino';
      list.style.display = 'grid';
      detail.style.display = 'none';
      panel.style.display = showPublic ? 'block' : 'none';
      if (showPublic) {
        list.style.display = 'none';
        if (typeSelect) typeSelect.value = 'matcherino';
      }
    }
    tabs.addEventListener('click', event => {
      const button = event.target.closest('button[data-kind]');
      if (button) selectKind(button.dataset.kind);
    });

    loadEvents().then(events => {
      const dataResponse = window.__BSC_MATCHERINO_DATA || {};
      window.__BSC_MATCHERINO_UPDATED = dataResponse.updated_at || '';
      renderEvents(events);
    }).catch(error => {
      panel.innerHTML = '<div class="matcherino-public-empty">Não foi possível carregar o catálogo Matcherino. O Battlelog original continua disponível. ' + esc(error.message) + '</div>';
    });
    selectKind('scrim');
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', install);
  else install();
})();