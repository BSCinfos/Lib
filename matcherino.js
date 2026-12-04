(function () {
  'use strict';
  const REGION = String(window.REGIAO_ATUAL || 'ALL').toUpperCase();
  const $ = id => document.getElementById(id);
  const esc = value => String(value == null ? '' : value).replace(/[&<>"']/g, c => ({
    '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'
  })[c]);
  const clean = value => Array.isArray(value) ? value.filter(Boolean).join(' · ') : String(value == null ? '' : value);
  const hasValue = value => Array.isArray(value) ? value.length > 0 : !!String(value == null ? '' : value).trim();
  const shortValue = (value, fallback = '') => {
    const text = clean(value).trim();
    return text && text.length <= 110 && text.split(/\s+/).length <= 14 ? text : fallback;
  };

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
      .matcherino-public-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,280px),1fr));gap:12px}
      .matcherino-public-card{display:flex;flex-direction:column;gap:9px;padding:16px;text-align:left;border:1px solid var(--borda-destaque,#343541);border-radius:12px;background:var(--bg-cards,#171820);color:var(--texto,#fff);min-width:0;cursor:pointer}
      .matcherino-public-card:hover,.matcherino-public-card.active{border-color:#9a55ff;background:rgba(154,85,255,.08)}
      .matcherino-public-card h3{font-size:14px;line-height:1.35;margin:0;font-weight:900}
      .matcherino-public-meta{display:flex;gap:7px;flex-wrap:wrap;color:var(--texto-secundario,#aaa);font-size:11px}
      .matcherino-public-pill{font-size:9px;font-weight:900;letter-spacing:.5px;padding:4px 7px;border-radius:5px;background:rgba(160,90,255,.16);color:#c99bff;align-self:flex-start}
      .matcherino-public-empty{padding:20px;text-align:center;color:var(--texto-secundario,#aaa);border:1px dashed var(--borda-destaque,#393945);border-radius:10px}
      .matcherino-detail{margin-top:14px;padding:18px;border:1px solid var(--borda-destaque,#393945);border-radius:12px;background:var(--bg-cards,#171820)}
      .matcherino-detail-top{display:flex;justify-content:space-between;align-items:flex-start;gap:12px;flex-wrap:wrap}
      .matcherino-detail h3{margin:0 0 8px;font-size:18px}
      .matcherino-detail-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,220px),1fr));gap:10px;margin-top:14px}
      .matcherino-detail-section{padding:13px;border:1px solid rgba(255,255,255,.08);border-radius:9px;background:rgba(255,255,255,.025);min-width:0}
      .matcherino-detail-section h4{font-size:11px;color:#c99bff;text-transform:uppercase;margin:0 0 9px}
      .matcherino-detail-section p,.matcherino-detail-section li{font-size:11px;line-height:1.55;color:var(--texto,#ddd);white-space:normal;overflow-wrap:anywhere;max-height:260px;overflow:auto}
      .matcherino-detail-section ul{padding-left:17px;margin:0}
      .matcherino-detail-back{border:1px solid var(--borda-destaque,#555);border-radius:7px;padding:8px 11px;background:transparent;color:inherit;font-weight:800;cursor:pointer}
    `;
    document.head.appendChild(style);
  }

  async function loadEvents() {
    const response = await fetch('api/matcherino_public.json?v=' + Date.now(), { cache: 'no-store' });
    if (!response.ok) throw new Error('HTTP ' + response.status);
    return response.json();
  }

  function regionMatches(event) {
    if (REGION === 'ALL') return true;
    return String(event.region_code || '').toUpperCase() === REGION;
  }

  function renderDetail(event) {
    const detail = $('matcherino-public-detail');
    if (!detail) return;
    const fields = [
      ['Resumo', event.description],
      ['Formato e informações', [shortValue(event.format), shortValue(event.date), shortValue(event.region)].filter(Boolean).join('\n')],
      ['Times', event.teams],
      ['Jogadores / participantes', event.participants || event.players],
      ['Partidas e resultados', event.matches],
      ['Chaveamento', event.bracket],
      ['Picks e bans', event.picks_bans],
      ['Premiação', event.prize_pool],
      ['Equipe organizadora', event.staff],
      ['Regras', event.rules],
      ['Inscrições', event.registration],
      ['Check-in', event.check_in]
    ];
    const sections = fields.filter(([, value]) => hasValue(value));
    detail.innerHTML = `
      <div class="matcherino-detail">
        <div class="matcherino-detail-top">
          <div><span class="matcherino-public-pill">DADOS ARMAZENADOS NO BSCINFOS</span><h3>${esc(event.title || 'Torneio')}</h3>
          <div class="matcherino-public-meta"><span>${esc(event.status || 'Status indisponível')}</span><span>·</span><span>${esc(event.region || 'Região não identificada')}</span></div></div>
          <button type="button" class="matcherino-detail-back" id="matcherino-detail-back">VOLTAR À LISTA</button>
        </div>
        <div class="matcherino-detail-grid">
          ${sections.map(([label, value]) => `
            <section class="matcherino-detail-section"><h4>${esc(label)}</h4>
              ${Array.isArray(value) ? '<ul>' + value.map(item => '<li>' + esc(typeof item === 'string' ? item : JSON.stringify(item)) + '</li>').join('') + '</ul>' : '<p>' + esc(clean(value)) + '</p>'}
            </section>`).join('')}
          ${sections.length ? '' : '<div class="matcherino-public-empty">Ainda não há detalhes públicos armazenados para este torneio.</div>'}
        </div>
      </div>`;
    $('matcherino-detail-back').addEventListener('click', () => {
      detail.innerHTML = '';
      document.querySelectorAll('.matcherino-public-card').forEach(card => card.classList.remove('active'));
    });
  }

  function renderEvents(events) {
    const panel = $('matcherino-public-panel');
    if (!panel) return;
    const visible = events.filter(event => ["gold", "silver"].includes(String(event.tier || "").trim().toLowerCase())).filter(regionMatches);
    const updated = window.__BSC_MATCHERINO_UPDATED || '';
    panel.innerHTML = `
      <div class="matcherino-public-head">
        <div><h2>MATCHERINO · GOLD + SILVER EVENTS</h2><small>Consulta interna do catálogo · ${esc(REGION)}</small></div>
        <small>${updated ? 'Dados atualizados: ' + esc(new Date(updated).toLocaleString('pt-BR')) : 'Catálogo armazenado'}</small>
      </div>
      <div class="matcherino-public-grid">
        ${visible.length ? visible.map(event => `
          <button type="button" class="matcherino-public-card" data-event-id="${esc(event.id)}">
            <span class="matcherino-public-pill">MATCHERINO ${esc(String(event.tier).toUpperCase())}</span>
            <h3>${esc(event.title || 'Torneio Matcherino')}</h3>
            <div class="matcherino-public-meta"><span>${esc(shortValue(event.status, 'Status indisponível'))}</span><span>·</span><span>${esc(shortValue(event.region, 'Região não identificada'))}</span></div>
            <div class="matcherino-public-meta"><span>${esc(shortValue(event.date, 'Data não identificada'))}</span>${shortValue(event.format) ? '<span>·</span><span>' + esc(shortValue(event.format)) + '</span>' : ''}</div>
            <span class="matcherino-public-meta">VER DETALHES NO BSCINFOS →</span>
          </button>`).join('') : '<div class="matcherino-public-empty">Nenhum torneio Gold ou Silver identificado nesta região.</div>'}
      </div>
      <div id="matcherino-public-detail"></div>
    `;
    panel.querySelectorAll('[data-event-id]').forEach(card => {
      card.addEventListener('click', () => {
        const event = visible.find(item => String(item.id) === card.dataset.eventId);
        if (!event) return;
        panel.querySelectorAll('.matcherino-public-card').forEach(item => item.classList.toggle('active', item === card));
        renderDetail(event);
      });
    });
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
      if (typeSelect && kind !== 'matcherino') {
        typeSelect.value = kind;
        typeSelect.dispatchEvent(new Event('change', { bubbles: true }));
      }
      panel.style.display = kind === 'matcherino' ? 'block' : 'none';
      list.style.display = kind === 'matcherino' ? 'none' : 'grid';
      detail.style.display = kind === 'matcherino' ? 'none' : '';
    }
    tabs.addEventListener('click', event => {
      const button = event.target.closest('button[data-kind]');
      if (button) selectKind(button.dataset.kind);
    });

    loadEvents().then(data => {
      window.__BSC_MATCHERINO_UPDATED = data.updated_at || '';
      renderEvents(Array.isArray(data.events) ? data.events : []);
    }).catch(error => {
      panel.innerHTML = '<div class="matcherino-public-empty">Não foi possível carregar o catálogo armazenado. ' + esc(error.message) + '</div>';
    });
    selectKind('scrim');
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', install);
  else install();
})();