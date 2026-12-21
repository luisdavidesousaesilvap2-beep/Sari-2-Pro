/* SARI 2 PRO — vidro estilo Apple aprovado pelo Davi em 2026-12-21.
   Só adiciona refração nas bordas de avisos, janelinhas e da pílula
   “Sistema funcionando” do login. Sem suporte, não faz nada e o
   vidro.css mantém o blur bonito. Reversível removendo vidro.css/js. */
(function () {
  'use strict';

  var SELETOR = '.sari-toast, .modal-overlay > .checkin-card, ' +
    '.modal-overlay > .modal-card, .sari-confirmar-card, ' +
    'body.login-body .system-status';
  var filtros = {};
  var svg = null;
  var contador = 0;

  function suportaRefracao() {
    try {
      return !!(window.CSS && CSS.supports &&
        (CSS.supports('backdrop-filter', 'url("#sari-vidro-teste") blur(2px)') ||
         CSS.supports('-webkit-backdrop-filter', 'url("#sari-vidro-teste") blur(2px)')));
    } catch (e) {
      return false;
    }
  }
  if (!suportaRefracao()) return;

  function garantirSvg() {
    if (svg && document.body.contains(svg)) return svg;
    svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('focusable', 'false');
    svg.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden;pointer-events:none';
    svg.innerHTML = '<defs></defs>';
    document.body.appendChild(svg);
    return svg;
  }

  function suavizar(t) {
    t = Math.max(0, Math.min(1, t));
    return t * t * (3 - 2 * t);
  }

  /* Mapa de deslocamento: centro neutro (sem distorcer texto/fundo no
     meio) e vetor crescente perto das bordas, como a lente do vidro. */
  function mapaRefracao(largura, altura) {
    var escala = Math.min(1, 360 / Math.max(largura, altura));
    var w = Math.max(24, Math.round(largura * escala));
    var h = Math.max(24, Math.round(altura * escala));
    var canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    var ctx = canvas.getContext('2d');
    if (!ctx) return null;
    var imagem = ctx.createImageData(w, h);
    var dados = imagem.data;
    for (var y = 0; y < h; y++) {
      var ny = (y / Math.max(1, h - 1)) * 2 - 1;
      for (var x = 0; x < w; x++) {
        var nx = (x / Math.max(1, w - 1)) * 2 - 1;
        var borda = Math.max(Math.abs(nx), Math.abs(ny));
        var forca = suavizar((borda - 0.68) / 0.32);
        var i = (y * w + x) * 4;
        dados[i] = Math.max(0, Math.min(255, 128 + nx * 105 * forca));
        dados[i + 1] = Math.max(0, Math.min(255, 128 + ny * 105 * forca));
        dados[i + 2] = 128;
        dados[i + 3] = 255;
      }
    }
    ctx.putImageData(imagem, 0, 0);
    return canvas.toDataURL('image/png');
  }

  function filtroPara(largura, altura, escala) {
    var chave = Math.round(largura / 16) * 16 + 'x' + Math.round(altura / 16) * 16 + '-' + escala;
    if (filtros[chave]) return filtros[chave];
    var mapa = mapaRefracao(largura, altura);
    if (!mapa) return null;
    var id = 'sari-vidro-' + (++contador) + '-' + chave;
    var defs = garantirSvg().querySelector('defs');
    var filtro = document.createElementNS('http://www.w3.org/2000/svg', 'filter');
    filtro.setAttribute('id', id);
    filtro.setAttribute('x', '0%');
    filtro.setAttribute('y', '0%');
    filtro.setAttribute('width', '100%');
    filtro.setAttribute('height', '100%');
    filtro.setAttribute('color-interpolation-filters', 'sRGB');
    filtro.innerHTML =
      '<feImage href="' + mapa + '" x="0" y="0" width="100%" height="100%" ' +
      'preserveAspectRatio="none" result="mapa"/>' +
      '<feDisplacementMap in="SourceGraphic" in2="mapa" scale="' + escala + '" ' +
      'xChannelSelector="R" yChannelSelector="G"/>';
    defs.appendChild(filtro);
    filtros[chave] = id;
    return id;
  }

  function aplicar(el) {
    if (!el || el.closest('.theme-ink-clone')) return;
    var rect = el.getBoundingClientRect();
    if (rect.width < 24 || rect.height < 24) return;
    var ehPilula = el.classList.contains('system-status');
    var id = filtroPara(rect.width, rect.height, ehPilula ? 10 : 24);
    if (!id) return;
    var valor = 'url("#' + id + '") blur(' + (ehPilula ? 5 : 7) +
      'px) saturate(165%) brightness(1.05)';
    if (el.dataset.sariVidro === valor) return;
    el.dataset.sariVidro = valor;
    el.style.webkitBackdropFilter = valor;
    el.style.backdropFilter = valor;
  }

  function varrer() {
    document.querySelectorAll(SELETOR).forEach(aplicar);
  }

  var agendado = false;
  function agendar() {
    if (agendado) return;
    agendado = true;
    requestAnimationFrame(function () {
      agendado = false;
      varrer();
    });
  }

  function iniciar() {
    varrer();
    if (window.ResizeObserver) {
      var observadorTamanho = new ResizeObserver(agendar);
      document.querySelectorAll(SELETOR).forEach(function (el) {
        observadorTamanho.observe(el);
      });
      window.__sariVidroResizeObserver = observadorTamanho;
    }
    if (window.MutationObserver) {
      new MutationObserver(function (mutacoes) {
        var precisa = mutacoes.some(function (m) {
          return m.type === 'childList' ||
            (m.target && m.target.classList &&
             (m.target.classList.contains('modal-overlay') ||
              m.target.classList.contains('sari-confirmar-overlay') ||
              m.target.classList.contains('sari-toast') ||
              m.target.classList.contains('system-status')));
        });
        if (precisa) {
          agendar();
          /* Toast/modal pode abrir com transição; reaplica no tamanho final. */
          setTimeout(agendar, 260);
        }
      }).observe(document.body, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: ['class', 'style']
      });
    }
    window.addEventListener('resize', agendar, { passive: true });
    window.addEventListener('orientationchange', agendar, { passive: true });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', iniciar);
  } else {
    iniciar();
  }
})();
