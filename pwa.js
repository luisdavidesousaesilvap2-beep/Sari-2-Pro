/* SARI 2 PRO — aplicativo instalável (PWA)
   Registra o service worker e mostra o botão "Instalar aplicativo"
   no login quando o navegador permite instalar. */
(function () {
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' })
        .then(function (reg) { return reg.update(); })
        .catch(function () {});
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
    // Botão sempre visível no navegador: o Chrome nem sempre dispara
    // o beforeinstallprompt (ex.: app ainda instalado no aparelho).
    botao.style.display = 'flex';
    botao.addEventListener('click', function () {
      if (!promptInstalar) {
        if (window.mostrarToast) {
          window.mostrarToast('Se já tem o aplicativo instalado, desinstale ele primeiro. Depois toque nos três pontinhos do Chrome e em "Instalar aplicativo".', 'aviso');
        }
        return;
      }
      promptInstalar.prompt();
      promptInstalar.userChoice.then(function (escolha) {
        promptInstalar = null;
        // Só some se instalou de verdade; se cancelou, continua visível.
        if (escolha && escolha.outcome === 'accepted') {
          botao.style.display = 'none';
        }
      }).catch(function () {});
    });
  });
})();
