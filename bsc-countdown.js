/* Contagem regressiva da próxima leitura do bot (index.html).
   Lê data/status_bot.json, gravado pelo gerador.py a cada execução:
   { "ultima_leitura": ISO-UTC, "proxima_leitura": ISO-UTC, "intervalo_minutos": 20, "chave": 1 }
   Sem o arquivo, estima pelo agendamento do workflow (execuções alinhadas ao relógio). */
(function (w, d) {
  'use strict';
  var T = function (s) { return w.BSC_I18N ? w.BSC_I18N.t(s) : s; };
  var INTERVALO_PADRAO = 20; // minutos — mantenha igual ao cron do .github/workflows/bot.yml
  var box = d.getElementById('bscCountdown');
  if (!box) return;
  var elTempo = box.querySelector('.bsc-cd-time');
  var elSub = box.querySelector('.bsc-cd-sub');
  var status = null, alvo = 0, ultima = 0, estimado = false;

  function pad(n) { return String(n).padStart(2, '0'); }
  function fmt(ms) {
    var s = Math.max(0, Math.floor(ms / 1000)), h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = s % 60;
    return (h ? h + ':' + pad(m) : pad(m)) + ':' + pad(x);
  }
  function fmtData(ms) {
    return new Date(ms).toLocaleString(w.BSC_I18N ? w.BSC_I18N.locale() : 'pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
  }
  function estimar(intervalo) {
    var passo = (intervalo || INTERVALO_PADRAO) * 60000, agora = Date.now();
    return Math.ceil(agora / passo) * passo;
  }
  function definirAlvo() {
    var intervalo = status && status.intervalo_minutos ? +status.intervalo_minutos : INTERVALO_PADRAO;
    var prox = status && status.proxima_leitura ? Date.parse(status.proxima_leitura) : NaN;
    ultima = status && status.ultima_leitura ? Date.parse(status.ultima_leitura) : 0;
    if (isFinite(prox)) { alvo = prox; estimado = false; }
    else { alvo = estimar(intervalo); estimado = true; }
  }
  function pintar() {
    var resta = alvo - Date.now();
    box.classList.toggle('is-late', resta <= 0);
    elTempo.textContent = resta > 0 ? fmt(resta) : T('aguardando a execução do bot') + ' (+' + fmt(-resta) + ')';
    var partes = [];
    if (ultima) partes.push(T('Última leitura') + ': ' + fmtData(ultima));
    elSub.textContent = partes.join(' · ');
    elSub.hidden = partes.length === 0;
  }
  // owner/repo vêm do endereço (usuario.github.io/Repo/). O raw do GitHub reflete o commit do bot sem esperar o Pages.
  var dono = (location.hostname || '').split('.')[0], repo = (location.pathname.split('/')[1] || '');
  var RAW = (dono && repo && /github\.io$/.test(location.hostname)) ? 'https://raw.githubusercontent.com/' + dono + '/' + repo + '/main/data/status_bot.json' : null;
  function buscar(url) {
    return fetch(url + (url.indexOf('?') < 0 ? '?' : '&') + 't=' + Date.now(), { cache: 'no-store' })
      .then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; });
  }
  function carregar() {
    var p = RAW ? buscar(RAW).then(function (j) { return j || buscar('data/status_bot.json'); }) : buscar('data/status_bot.json');
    p.then(function (j) { if (j) { status = j; definirAlvo(); } pintar(); });
  }

  carregar();
  setInterval(pintar, 1000);
  // Depois do horário previsto, procura o status novo a cada minuto.
  setInterval(function () { if (Date.now() > alvo) carregar(); }, 20000);
  if (w.BSC_I18N) w.BSC_I18N.onChange(pintar);
})(window, document);
