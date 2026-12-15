// Confirmação SARI 2 PRO: modal dentro da tela (substitui o confirm do navegador).
// Uso: const ok = await confirmarAcao({ titulo, texto, confirmar, voltar });
// Resolve true só no botão de confirmar; Esc, clique fora e "Voltar" resolvem false.
(function () {
  var aberto = null;

  function fechar(resultado) {
    if (!aberto) return;
    var estado = aberto;
    aberto = null;
    document.removeEventListener('keydown', estado.aoTeclar, true);
    estado.overlay.classList.remove('visivel');
    document.body.style.overflow = estado.overflowAnterior;
    setTimeout(function () { estado.overlay.remove(); }, 220);
    if (estado.focoAnterior && estado.focoAnterior.focus) estado.focoAnterior.focus();
    estado.resolver(resultado);
  }

  window.confirmarAcao = function (opcoes) {
    opcoes = opcoes || {};
    // Se já houver um modal aberto, o novo pedido não empilha: devolve false.
    if (aberto) return Promise.resolve(false);

    return new Promise(function (resolver) {
      var overlay = document.createElement('div');
      overlay.className = 'sari-confirmar-overlay';

      var card = document.createElement('div');
      card.className = 'sari-confirmar-card';
      card.setAttribute('role', 'alertdialog');
      card.setAttribute('aria-modal', 'true');
      card.setAttribute('aria-labelledby', 'sari-confirmar-titulo');
      card.setAttribute('aria-describedby', 'sari-confirmar-texto');

      var icone = document.createElement('div');
      icone.className = 'sari-confirmar-icone';
      icone.setAttribute('aria-hidden', 'true');
      icone.textContent = '?';

      var titulo = document.createElement('h3');
      titulo.className = 'sari-confirmar-titulo';
      titulo.id = 'sari-confirmar-titulo';
      titulo.textContent = opcoes.titulo || 'Confirmar';

      var texto = document.createElement('p');
      texto.className = 'sari-confirmar-texto';
      texto.id = 'sari-confirmar-texto';
      texto.textContent = opcoes.texto || '';

      var botoes = document.createElement('div');
      botoes.className = 'sari-confirmar-botoes';

      var btnVoltar = document.createElement('button');
      btnVoltar.type = 'button';
      btnVoltar.className = 'sari-confirmar-voltar';
      btnVoltar.textContent = opcoes.voltar || 'Voltar';

      var btnConfirmar = document.createElement('button');
      btnConfirmar.type = 'button';
      btnConfirmar.className = 'sari-confirmar-sim';
      btnConfirmar.textContent = opcoes.confirmar || 'Confirmar';

      botoes.appendChild(btnVoltar);
      botoes.appendChild(btnConfirmar);
      card.appendChild(icone);
      card.appendChild(titulo);
      card.appendChild(texto);
      card.appendChild(botoes);
      overlay.appendChild(card);
      document.body.appendChild(overlay);

      var aoTeclar = function (evento) {
        if (evento.key === 'Escape') {
          evento.preventDefault();
          fechar(false);
        } else if (evento.key === 'Tab') {
          // Mantém o foco dentro do modal enquanto ele estiver aberto.
          var focaveis = [btnVoltar, btnConfirmar];
          var indice = focaveis.indexOf(document.activeElement);
          evento.preventDefault();
          var proximo = evento.shiftKey
            ? focaveis[(indice <= 0 ? focaveis.length : indice) - 1]
            : focaveis[(indice + 1) % focaveis.length];
          proximo.focus();
        }
      };

      aberto = {
        overlay: overlay,
        resolver: resolver,
        aoTeclar: aoTeclar,
        focoAnterior: document.activeElement,
        overflowAnterior: document.body.style.overflow
      };
      document.body.style.overflow = 'hidden';
      document.addEventListener('keydown', aoTeclar, true);

      btnVoltar.addEventListener('click', function () { fechar(false); });
      btnConfirmar.addEventListener('click', function () { fechar(true); });
      overlay.addEventListener('mousedown', function (evento) {
        if (evento.target === overlay) fechar(false);
      });

      requestAnimationFrame(function () {
        requestAnimationFrame(function () {
          overlay.classList.add('visivel');
          // Foco inicial no "Voltar": Enter sem querer não cancela nada.
          btnVoltar.focus();
        });
      });
    });
  };
})();
