// Toast SARI 2 PRO: mensagem dentro da tela (substitui o alert do navegador).
// Uso: mostrarToast('texto', 'sucesso' | 'erro' | 'aviso').
// Aparece, some sozinho em poucos segundos e não trava a tela.
(function () {
  // Símbolos próprios: não dependem do Font Awesome carregar.
  var ICONES = { sucesso: '✓', erro: '✕', aviso: '!' };

  function caixa() {
    var box = document.querySelector('.sari-toast-box');
    if (!box) {
      box = document.createElement('div');
      box.className = 'sari-toast-box';
      box.setAttribute('aria-live', 'polite');
      document.body.appendChild(box);
    }
    return box;
  }

  window.mostrarToast = function (texto, tipo) {
    var classe = ICONES[tipo] ? tipo : 'aviso';
    var toast = document.createElement('div');
    toast.className = 'sari-toast ' + classe;
    toast.setAttribute('role', classe === 'erro' ? 'alert' : 'status');

    var icone = document.createElement('span');
    icone.className = 'sari-toast-icone';
    icone.setAttribute('aria-hidden', 'true');
    icone.textContent = ICONES[classe];

    var span = document.createElement('span');
    span.className = 'sari-toast-texto';
    span.textContent = texto;

    var fechar = document.createElement('button');
    fechar.type = 'button';
    fechar.className = 'sari-toast-fechar';
    fechar.setAttribute('aria-label', 'Fechar aviso');
    fechar.textContent = '×';

    toast.appendChild(icone);
    toast.appendChild(span);
    toast.appendChild(fechar);
    caixa().appendChild(toast);

    // Erro fica um pouco mais tempo: a pessoa precisa ler o que fazer.
    var duracao = classe === 'erro' ? 6000 : 4200;
    var timer = null;
    var sair = function () {
      if (timer) clearTimeout(timer);
      toast.classList.remove('visivel');
      toast.classList.add('saindo');
      setTimeout(function () { toast.remove(); }, 280);
    };
    fechar.addEventListener('click', sair);
    requestAnimationFrame(function () {
      requestAnimationFrame(function () { toast.classList.add('visivel'); });
    });
    timer = setTimeout(sair, duracao);
  };

  // Mensagem deixada pela página anterior (ex.: acesso negado no admin,
  // que redireciona na hora): mostra aqui, já na tela de destino.
  document.addEventListener('DOMContentLoaded', function () {
    try {
      var pendente = sessionStorage.getItem('sari_toast_pendente');
      if (pendente) {
        sessionStorage.removeItem('sari_toast_pendente');
        var dados = JSON.parse(pendente);
        if (dados && dados.texto) window.mostrarToast(dados.texto, dados.tipo);
      }
    } catch (e) { /* sem sessionStorage, segue sem toast */ }
  });
})();
