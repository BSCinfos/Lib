/* Rodapé social: Instagram à esquerda, X no centro, Discord à direita (usado em todas as páginas, inclusive o login). */
(function () {

  // Rodapé: Instagram na esquerda, X no centro e Discord na direita.
  window.BSC_FOOTER_HTML = function () {
      const ig = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4.2"/><circle cx="17.4" cy="6.6" r="1.1" fill="currentColor" stroke="none"/></svg>';
      const x = '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" fill="currentColor"><path d="M17.8 3h3.1l-6.8 7.7L22 21h-6.2l-4.9-6.4L5.3 21H2.2l7.3-8.3L2 3h6.3l4.4 5.9L17.8 3zm-1.1 16.2h1.7L7.4 4.7H5.6l11.1 14.5z"/></svg>';
      const dc = '<svg viewBox="0 0 24 24" width="19" height="19" aria-hidden="true" fill="currentColor"><path fill-rule="evenodd" d="M19.6 5.3A17 17 0 0 0 15.4 4l-.5 1a15.7 15.7 0 0 0-4.7 0l-.5-1a17 17 0 0 0-4.2 1.3C2.8 9.3 2.1 13.2 2.4 17a17 17 0 0 0 5.2 2.6l1.1-1.8a11 11 0 0 1-1.7-.8l.4-.3a12.2 12.2 0 0 0 10.4 0l.4.3c-.5.3-1.1.6-1.7.8l1.1 1.8a17 17 0 0 0 5.2-2.6c.4-4.4-.7-8.3-2.2-11.7zM9.4 14.7c-1 0-1.8-.9-1.8-2s.8-2 1.8-2 1.8.9 1.8 2-.8 2-1.8 2zm5.2 0c-1 0-1.8-.9-1.8-2s.8-2 1.8-2 1.8.9 1.8 2-.8 2-1.8 2z"/></svg>';
      return '<a class="ft-ig" href="https://instagram.com/bs_libb" target="_blank" rel="noopener" aria-label="Instagram">' + ig + '<span>@bs_libb</span></a>' +
             '<a class="ft-x" href="https://x.com/bs_lib" target="_blank" rel="noopener" aria-label="X">' + x + '<span>@bs_lib</span></a>' +
             '<a class="ft-dc" href="https://discord.com/" target="_blank" rel="noopener" aria-label="Discord">' + dc + '<span>@bs_lib</span></a>';
  };
})();
