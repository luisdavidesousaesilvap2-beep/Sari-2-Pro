/* SARI 2 PRO — aplicativo instalável (PWA)
   Registra o service worker e mostra o botão "Instalar aplicativo"
   no login quando o navegador permite instalar. */
(function () {
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('sw.js').catch(function () {});
    });
  }

  var promptInstalar = null;

  window.addEventListener('beforeinstallprompt', function (event) {
    event.preventDefault();
    promptInstalar = event;
    var botao = document.getElementById('btnInstalarApp');
    if (botao) botao.style.display = 'flex';
  });

  window.addEventListener('appinstalled', function () {
    promptInstalar = null;
    var botao = document.getElementById('btnInstalarApp');
    if (botao) botao.style.display = 'none';
  });

  document.addEventListener('DOMContentLoaded', function () {
    var botao = document.getElementById('btnInstalarApp');
    if (!botao) return;
    // Já aberto como aplicativo instalado: não mostra o botão.
    if (window.matchMedia('(display-mode: standalone)').matches) {
      botao.style.display = 'none';
      return;
    }
    botao.addEventListener('click', function () {
      if (!promptInstalar) return;
      promptInstalar.prompt();
      promptInstalar.userChoice.then(function () {
        promptInstalar = null;
        botao.style.display = 'none';
      }).catch(function () {});
    });
  });
})();
