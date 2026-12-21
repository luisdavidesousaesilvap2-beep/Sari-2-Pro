document.addEventListener('DOMContentLoaded', () => {
  // Sem usuário padrão embutido: sem perfil salvo, os campos ficam vazios
  // até o banco confirmar quem está logado (a guarda abaixo redireciona
  // quem não tem sessão).
  let user = JSON.parse(localStorage.getItem('sari_user')) || {
    nome: '',
    matricula: '',
    login: '',
    isAdmin: false
  };

  const adminControlPanel = document.getElementById('adminControlPanel');
  const toggleAdminBtn = document.getElementById('toggleAdminBtn');

  // Código da reserva: derivado estável do id (uuid) do agendamento
  const codigoDaReserva = (id) => {
    if (!id) return '';
    return 'SARI-' + String(id).replace(/-/g, '').slice(0, 8).toUpperCase();
  };
  // Escapa texto vindo do banco antes de jogar no HTML (nome, restrição etc.)
  const escapeHtml = (valor) => String(valor ?? '').replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[c]));
  const formatarDataISO = (iso) => {
    if (!iso) return '';
    const partes = String(iso).slice(0, 10).split('-');
    return partes.length === 3 ? `${partes[2]}/${partes[1]}/${partes[0]}` : String(iso);
  };

  // Separação de visão: admin não vê os cards de aluno (Minha Conta /
  // Restrições / Acesso Rápido). Sem nenhum card, a grade inteira some
  // para o Cardápio da Semana subir sem buraco; o Trocar Senha do admin
  // fica no header, ao lado do nome/sair.
  const aplicarVisaoPorPerfil = () => {
    if (adminControlPanel) adminControlPanel.style.display = user.isAdmin ? '' : 'none';
    if (toggleAdminBtn) toggleAdminBtn.style.display = user.isAdmin ? '' : 'none';
    const cardMinhaConta = document.getElementById('cardMinhaConta');
    const cardRestricoes = document.getElementById('cardRestricoes');
    const cardAcessoRapido = document.getElementById('cardAcessoRapido');
    const profileGrid = document.getElementById('profileGrid');
    const openPasswordBtnAdmin = document.getElementById('openPasswordBtnAdmin');
    if (cardMinhaConta) cardMinhaConta.style.display = user.isAdmin ? 'none' : '';
    if (cardRestricoes) cardRestricoes.style.display = user.isAdmin ? 'none' : '';
    if (cardAcessoRapido) cardAcessoRapido.style.display = user.isAdmin ? 'none' : '';
    if (profileGrid) profileGrid.style.display = user.isAdmin ? 'none' : '';
    if (openPasswordBtnAdmin) openPasswordBtnAdmin.style.display = user.isAdmin ? '' : 'none';
  };

  // Guarda de acesso: precisa estar logado no Supabase; perfil vem do banco.
  if (window.sariDB) {
    window.sariDB.auth.getSession().then(async ({ data }) => {
      if (!data.session) {
        window.location.href = 'index.html';
        return;
      }
      const { data: perfil } = await window.sariDB.from('perfis')
        .select('*').eq('id', data.session.user.id).maybeSingle();
      if (perfil) {
        user = { nome: perfil.nome, matricula: perfil.matricula, login: perfil.login || '', isAdmin: perfil.role === 'admin' };
        localStorage.setItem('sari_user', JSON.stringify(user));
        document.getElementById('userName').textContent = user.nome;
        document.getElementById('userMat').textContent = `${user.isAdmin ? 'Nutricionista / Gestão' : 'Aluno'} - Matrícula: ${user.matricula}`;
        aplicarVisaoPorPerfil();
        carregarAgendamentosDoBanco();
        if (user.isAdmin) carregarDadosAdmin();
      }
    }).catch(() => {});
  }

  if (user.nome) {
    document.getElementById('userName').textContent = user.nome;
    document.getElementById('userMat').textContent = `${user.isAdmin ? 'Nutricionista / Gestão' : 'Aluno'} - Matrícula: ${user.matricula}`;
  }

  // Controle de Visualização por Perfil (pelo localStorage; o banco confirma depois)
  aplicarVisaoPorPerfil();

  // Logout
  document.getElementById('logoutBtn').addEventListener('click', async () => {
    if (window.sariDB) await window.sariDB.auth.signOut();
    localStorage.removeItem('sari_user');
    window.location.href = 'index.html';
  });

  // Alternar Edição do Cardápio (Modo ADM)
  let editMode = false;
  const editableFields = document.querySelectorAll('.editable-content');

  if (toggleAdminBtn) {
    toggleAdminBtn.addEventListener('click', () => {
      editMode = !editMode;
      if (editMode) {
        toggleAdminBtn.style.backgroundColor = '#16a34a';
        toggleAdminBtn.innerHTML = '<i class="fa-solid fa-floppy-disk"></i> Salvar Alterações';
        editableFields.forEach(el => {
          el.contentEditable = "true";
          el.classList.add('editable-active');
        });
      } else {
        toggleAdminBtn.style.backgroundColor = '#0a7a44';
        toggleAdminBtn.innerHTML = '<i class="fa-solid fa-pen-to-square"></i> Modo ADM (Editar Cardápio)';
        editableFields.forEach(el => {
          el.contentEditable = "false";
          el.classList.remove('editable-active');
        });
        salvarCardapioNoBanco();
        mostrarToast('Cardápio atualizado e salvo com sucesso!', 'sucesso');
      }
    });
  }

  // ===== TEMA CLARO / ESCURO (tinta que se espalha) =====
  const themeToggle = document.getElementById('themeToggle');
  if (localStorage.getItem('sari_tema') === 'dark') {
    document.body.classList.add('dark');
  }
  const updateThemeIcon = (isDark = document.body.classList.contains('dark')) => {
    if (!themeToggle) return;
    themeToggle.innerHTML = isDark ? '<i class="fa-solid fa-sun"></i>' : '<i class="fa-solid fa-moon"></i>';
    themeToggle.setAttribute('aria-pressed', isDark ? 'true' : 'false');
  };
  updateThemeIcon();

  let temaAnimando = false;
  const trocarTemaComTinta = () => {
    if (!themeToggle || temaAnimando) return;
    temaAnimando = true;
    // Tira o foco do toque na hora: sem retângulo azul/círculo pálido
    // grudado no botão durante ou depois da tinta.
    themeToggle.blur();
    themeToggle.setAttribute('aria-disabled', 'true');

    const indoParaEscuro = !document.body.classList.contains('dark');

    // Cópia exata do botão como ele estava antes do clique, acima da
    // tinta durante toda a animação. A camada clonada nasce no botão;
    // sem esta cópia por cima, o botão do clone (já no tema novo)
    // aparece imediatamente, mesmo atrasando a troca do ícone.
    // Ela só sai no último instante, junto com a aplicação do tema.
    const rectBotaoOriginal = themeToggle.getBoundingClientRect();
    const estiloBotaoOriginal = window.getComputedStyle(themeToggle);
    const botaoOriginalOverlay = themeToggle.cloneNode(true);
    botaoOriginalOverlay.removeAttribute('id');
    botaoOriginalOverlay.removeAttribute('aria-pressed');
    botaoOriginalOverlay.classList.add('theme-ink-button-overlay');
    botaoOriginalOverlay.setAttribute('aria-hidden', 'true');
    botaoOriginalOverlay.tabIndex = -1;
    botaoOriginalOverlay.removeAttribute('aria-disabled');
    Object.assign(botaoOriginalOverlay.style, {
      left: rectBotaoOriginal.left + 'px',
      top: rectBotaoOriginal.top + 'px',
      width: rectBotaoOriginal.width + 'px',
      height: rectBotaoOriginal.height + 'px',
      margin: '0',
      padding: estiloBotaoOriginal.padding,
      color: '#b9cdc1',
      background: 'transparent',
      backgroundColor: 'transparent',
      border: estiloBotaoOriginal.border,
      borderRadius: estiloBotaoOriginal.borderRadius,
      outline: 'none',
      boxShadow: 'none',
      fontSize: estiloBotaoOriginal.fontSize,
      lineHeight: estiloBotaoOriginal.lineHeight,
      opacity: '1',
      filter: 'none',
      transition: 'none',
      WebkitTapHighlightColor: 'transparent'
    });
    const iconeOverlay = botaoOriginalOverlay.querySelector('i');
    if (iconeOverlay) {
      iconeOverlay.style.color = '#b9cdc1';
      iconeOverlay.style.opacity = '1';
      iconeOverlay.style.transition = 'none';
    }
    document.documentElement.appendChild(botaoOriginalOverlay);
    // O botão real some durante a tinta (mantendo o espaço): assim o
    // foco/hover/toque dele não vaza ao redor da cópia por cima.
    themeToggle.classList.add('theme-ink-original-hidden');

    // "Solicitar desbloqueio" e o botão debaixo dele ("Salvar", nas
    // Restrições) piscavam na outra cor: a tinta revelava os botões do
    // clone já no tema novo e, ao remover a camada, o botão real ainda
    // fazia a transição de background (0.2s) da cor antiga para a nova.
    // Cópias exatas dos botões originais ficam acima da tinta durante
    // toda a animação; elas só saem depois do tema final aplicado e
    // com as transições desligadas, sem pisca-pisca.
    document.documentElement.classList.add('theme-ink-switching');
    const botoesEstaveis = ['requestUnblockBtn', 'saveRestrictionsBtn']
      .map((id) => document.getElementById(id))
      .filter((el) => el && el.offsetParent !== null);
    const overlaysEstaveis = botoesEstaveis.map((botao) => {
      const rect = botao.getBoundingClientRect();
      const estilo = window.getComputedStyle(botao);
      const copia = botao.cloneNode(true);
      copia.removeAttribute('id');
      copia.classList.add('theme-ink-stable-overlay');
      copia.setAttribute('aria-hidden', 'true');
      copia.tabIndex = -1;
      copia.disabled = false;
      Object.assign(copia.style, {
        left: rect.left + 'px',
        top: rect.top + 'px',
        width: rect.width + 'px',
        height: rect.height + 'px',
        margin: '0',
        padding: estilo.padding,
        backgroundColor: estilo.backgroundColor,
        color: estilo.color,
        border: estilo.border,
        borderRadius: estilo.borderRadius,
        boxShadow: estilo.boxShadow,
        fontFamily: estilo.fontFamily,
        fontSize: estilo.fontSize,
        fontWeight: estilo.fontWeight,
        lineHeight: estilo.lineHeight,
        opacity: '1',
        transition: 'none',
        animation: 'none',
        WebkitTapHighlightColor: 'transparent'
      });
      document.documentElement.appendChild(copia);
      return copia;
    });
    const sincronizarOverlaysEstaveis = () => {
      botoesEstaveis.forEach((botao, i) => {
        const rect = botao.getBoundingClientRect();
        overlaysEstaveis[i].style.left = rect.left + 'px';
        overlaysEstaveis[i].style.top = rect.top + 'px';
      });
    };

    const aplicarTema = () => {
      document.body.classList.toggle('dark', indoParaEscuro);
      localStorage.setItem('sari_tema', indoParaEscuro ? 'dark' : 'light');
      updateThemeIcon(indoParaEscuro);
      temaAnimando = false;
      themeToggle.removeAttribute('aria-disabled');
      themeToggle.blur();
    };

    const largura = window.innerWidth;
    const altura = window.innerHeight;

    // Camada clonada já no tema novo, mascarada pela forma da tinta:
    // dentro da mancha aparecem as informações no tema novo e fora dela
    // continua o tema antigo, sem tela vazia no meio da troca.
    let camada = null;
    let canvas = null;
    let mascara = null;
    let mascaraCtx = null;
    let ctx = null;
    let sincronizarClone = () => {};
    const limparCamadas = () => {
      if (camada) camada.remove();
      if (canvas) canvas.remove();
      botaoOriginalOverlay.remove();
      overlaysEstaveis.forEach((copia) => copia.remove());
      themeToggle.classList.remove('theme-ink-original-hidden');
      themeToggle.blur();
      // Só religa as transições depois de dois quadros com o tema
      // final já pintado: religar no mesmo quadro faria o botão real
      // animar da cor antiga para a nova (o pisca-pisca).
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          document.documentElement.classList.remove('theme-ink-switching');
        });
      });
    };
    try {
      const clone = document.body.cloneNode(true);
      clone.classList.add('theme-ink-clone');
      clone.classList.toggle('dark', indoParaEscuro);
      clone.removeAttribute('id');
      clone.setAttribute('aria-hidden', 'true');
      clone.inert = true;

      // Copia valores/rolagens atuais e alinha elementos fixos
      // (modais/toasts) com a posição da tela.
      const originais = [document.body, ...document.body.querySelectorAll('*')];
      const clonados = [clone, ...clone.querySelectorAll('*')];
      originais.forEach((el, i) => {
        const copia = clonados[i];
        if (!copia) return;
        if (el.scrollTop) copia.scrollTop = el.scrollTop;
        if (el.scrollLeft) copia.scrollLeft = el.scrollLeft;
        if ('value' in el && 'value' in copia) copia.value = el.value;
        if ('checked' in el && 'checked' in copia) copia.checked = el.checked;
        if ('selectedIndex' in el && 'selectedIndex' in copia) copia.selectedIndex = el.selectedIndex;
        // Ordem dos cards do perfil travada no clone: no celular o
        // Acesso Rápido sobe com order:-1; sem copiar a ordem, o
        // clone (que perde os IDs) mostrava os cards em outra ordem
        // dentro da tinta e o Acesso Rápido parecia sumir e voltar.
        if (el.parentElement && el.parentElement.id === 'profileGrid') {
          copia.style.order = window.getComputedStyle(el).order;
        }
        if (el !== document.body && window.getComputedStyle(el).position === 'fixed') {
          copia.style.translate = window.scrollX + 'px ' + window.scrollY + 'px';
        }
      });
      clone.querySelectorAll('script').forEach((el) => el.remove());
      // Toasts, modais e confirmações não entram no clone: são camadas
      // interativas e duplicadas elas viram fantasma/sobreposição.
      clone.querySelectorAll(
        '.sari-toast-box, .modal-overlay, .sari-confirmar-overlay'
      ).forEach((el) => el.remove());
      clone.querySelectorAll('*').forEach((el) => {
        if (el.id) {
          el.classList.add('clone-id-' + el.id);
          el.removeAttribute('id');
        }
        el.removeAttribute('for');
        el.removeAttribute('tabindex');
        el.removeAttribute('autofocus');
        if (el.isContentEditable) el.contentEditable = 'false';
      });
      // O botão do clone fica escondido durante toda a tinta: quem
      // aparece é a cópia exata do botão original, acima das camadas.
      const cloneThemeButton = clone.querySelector('.clone-id-themeToggle');
      if (cloneThemeButton) {
        cloneThemeButton.style.visibility = 'hidden';
        cloneThemeButton.removeAttribute('aria-pressed');
      }
      // Os equivalentes de "Solicitar desbloqueio"/"Salvar" no clone
      // também somem: quem aparece durante a tinta são as cópias
      // originais acima da camada, estáveis na cor antiga.
      ['clone-id-requestUnblockBtn', 'clone-id-saveRestrictionsBtn'].forEach((cls) => {
        const el = clone.querySelector('.' + cls);
        if (el) el.style.visibility = 'hidden';
      });
      if (window.getSelection) window.getSelection().removeAllRanges();
      // Largura útil (sem a barra de rolagem): com innerWidth o clone
      // deslocava ~10px no desktop e os cards não alinhavam com o real.
      clone.style.width = document.documentElement.clientWidth + 'px';
      clone.style.minHeight = document.documentElement.scrollHeight + 'px';
      clone.style.backgroundAttachment = 'fixed';
      sincronizarClone = () => {
        clone.style.transform = 'translate(' + (-window.scrollX) + 'px, ' + (-window.scrollY) + 'px)';
      };
      sincronizarClone();

      camada = document.createElement('div');
      camada.className = 'theme-ink-layer';
      camada.setAttribute('aria-hidden', 'true');
      camada.style.visibility = 'hidden';
      camada.appendChild(clone);
      // Fora do body real: assim o clone claro não herda as regras
      // body.dark do tema antigo ao voltar para o claro.
      document.documentElement.appendChild(camada);

      mascara = document.createElement('canvas');
      mascara.width = largura;
      mascara.height = altura;
      mascaraCtx = mascara.getContext('2d');

      canvas = document.createElement('canvas');
      canvas.className = 'theme-ink-canvas';
      canvas.setAttribute('aria-hidden', 'true');
      document.documentElement.appendChild(canvas);
      ctx = canvas.getContext('2d');
      if (!mascaraCtx || !ctx) throw new Error('canvas indisponível');

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(largura * dpr);
      canvas.height = Math.round(altura * dpr);
      canvas.style.width = largura + 'px';
      canvas.style.height = altura + 'px';
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    } catch (erro) {
      limparCamadas();
      aplicarTema();
      return;
    }

    const rect = themeToggle.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const corBorda = indoParaEscuro ? 'rgba(6, 61, 40, 0.55)' : 'rgba(255, 255, 255, 0.75)';
    const corPontinhos = indoParaEscuro ? '#063d28' : '#dff3e6';
    const distanciaMaxima = Math.max(
      Math.hypot(cx, cy),
      Math.hypot(largura - cx, cy),
      Math.hypot(cx, altura - cy),
      Math.hypot(largura - cx, altura - cy)
    );

    // Pontinhos espalhados, com posições estáveis durante esta troca.
    let semente = indoParaEscuro ? 123456789 : 987654321;
    const aleatorio = () => {
      semente = (semente * 1664525 + 1013904223) >>> 0;
      return semente / 4294967296;
    };
    const pontinhos = Array.from({ length: 42 }, () => ({
      x: aleatorio() * largura,
      y: aleatorio() * altura,
      r: 1.5 + aleatorio() * 3.8,
      nasce: aleatorio() * 0.34
    }));

    const desenharTinta = (progresso) => {
      mascaraCtx.clearRect(0, 0, largura, altura);
      ctx.clearRect(0, 0, largura, altura);

      // 1) Pontinhos aparecem antes da mancha: na máscara eles já
      // revelam pedacinhos do tema novo; por cima, o pontinho da tinta.
      mascaraCtx.fillStyle = '#ffffff';
      ctx.fillStyle = corPontinhos;
      pontinhos.forEach((ponto) => {
        if (progresso < ponto.nasce) return;
        const crescimento = Math.min(1, (progresso - ponto.nasce) / 0.12);
        const r = ponto.r * crescimento;
        mascaraCtx.beginPath();
        mascaraCtx.arc(ponto.x, ponto.y, r, 0, Math.PI * 2);
        mascaraCtx.fill();
        ctx.beginPath();
        ctx.arc(ponto.x, ponto.y, r, 0, Math.PI * 2);
        ctx.fill();
      });

      // 2) A manchinha nasce no botão e derrama com borda ondulada.
      // A máscara recorta o clone no tema novo nessa forma; o canvas
      // por cima desenha só a borda, sem esconder as informações.
      if (progresso > 0.16) {
        const p = Math.min(1, (progresso - 0.16) / 0.84);
        const suave = p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
        const raio = Math.max(2, distanciaMaxima * 1.18 * suave);
        const fase = progresso * 7;
        const caminho = (contexto) => {
          contexto.beginPath();
          for (let i = 0; i <= 96; i++) {
            const angulo = (i / 96) * Math.PI * 2;
            const ondulacao = 1
              + 0.15 * Math.sin(angulo * 5 + fase)
              + 0.10 * Math.sin(angulo * 9 - fase * 1.35)
              + 0.055 * Math.sin(angulo * 14 + fase * 0.7);
            const x = cx + Math.cos(angulo) * raio * ondulacao;
            const y = cy + Math.sin(angulo) * raio * ondulacao;
            if (i === 0) contexto.moveTo(x, y);
            else contexto.lineTo(x, y);
          }
          contexto.closePath();
        };

        mascaraCtx.fillStyle = '#ffffff';
        caminho(mascaraCtx);
        mascaraCtx.fill();

        // Lóbulos na borda, para parecer tinta e não um círculo certinho.
        for (let i = 0; i < 14; i++) {
          const angulo = (i / 14) * Math.PI * 2 + Math.sin(fase + i) * 0.08;
          const distancia = raio * (0.88 + 0.08 * Math.sin(fase * 1.2 + i * 1.7));
          const raioLobulo = Math.max(3, raio * (0.13 + 0.035 * Math.sin(i * 2.3 + fase)));
          mascaraCtx.beginPath();
          mascaraCtx.arc(
            cx + Math.cos(angulo) * distancia,
            cy + Math.sin(angulo) * distancia,
            raioLobulo,
            0,
            Math.PI * 2
          );
          mascaraCtx.fill();
        }

        ctx.strokeStyle = corBorda;
        ctx.lineWidth = 2.5;
        caminho(ctx);
        ctx.stroke();
      }

      const urlMascara = 'url(' + mascara.toDataURL('image/png') + ')';
      camada.style.webkitMaskImage = urlMascara;
      camada.style.maskImage = urlMascara;
      camada.style.visibility = 'visible';
      sincronizarClone();
      sincronizarOverlaysEstaveis();
    };
    // setInterval + performance.now(): funciona mesmo com as animações
    // do celular desligadas, sem depender de transição CSS.
    const esperaInicial = 200;
    const duracaoTinta = 1100;
    const inicio = performance.now();
    const timer = setInterval(() => {
      const decorrido = performance.now() - inicio;
      if (decorrido < esperaInicial) return;
      const progresso = Math.min(1, (decorrido - esperaInicial) / duracaoTinta);
      desenharTinta(progresso);
      if (progresso >= 1) {
        clearInterval(timer);
        // Tema final com transições desligadas e pintura forçada
        // antes de tirar as cópias: o botão real já nasce na cor
        // final, sem voltar para a cor antiga nem piscar.
        aplicarTema();
        void document.body.offsetHeight;
        limparCamadas();
      }
    }, 16);
  };

  if (themeToggle) {
    // O fantasma nascia no toque, antes do click: pointerdown de
    // toque/caneta cancelado impede foco/destaque do Chrome Android
    // sem impedir o clique que troca o tema.
    themeToggle.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'touch' || e.pointerType === 'pen') {
        e.preventDefault();
        themeToggle.blur();
      }
    }, { passive: false });
    themeToggle.addEventListener('touchstart', () => {
      themeToggle.blur();
      if (window.getSelection) window.getSelection().removeAllRanges();
    }, { passive: true });
    themeToggle.addEventListener('click', trocarTemaComTinta);
    // Div com role=button: Enter/Espaço pelo teclado também trocam.
    themeToggle.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        trocarTemaComTinta();
      }
    });
  }

  // ===== STATUS DO SISTEMA (cada dia trava às 10h do próprio dia) =====
  const bookingStatusText = document.getElementById('bookingStatusText');
  const atualizarStatusAgendamento = () => {
    if (!bookingStatusText) return;
    const agora = agoraFortaleza();
    bookingStatusText.textContent = agora.hora >= 10
      ? 'Agendamento de hoje encerrado às 10h. Os próximos dias seguem abertos.'
      : 'Agendamentos abertos. Hoje trava às 10h.';
  };

  // ===== MINHA CONTA: FALTAS E DESBLOQUEIO =====
  const faltasKey = 'sari_faltas_' + user.matricula;
  let faltas = parseInt(localStorage.getItem(faltasKey) || '0', 10);
  const faltasCount = document.getElementById('faltasCount');
  if (faltasCount) faltasCount.textContent = `${faltas} de 3`;
  const accountStatusBadge = document.getElementById('accountStatusBadge');
  if (accountStatusBadge && faltas >= 3) {
    accountStatusBadge.textContent = 'Bloqueada';
    accountStatusBadge.style.backgroundColor = '#fee2e2';
    accountStatusBadge.style.color = '#b91c1c';
  }
  const aplicarFaltas = () => {
    if (faltasCount) faltasCount.textContent = `${faltas} de 3`;
    if (accountStatusBadge && faltas >= 3) {
      accountStatusBadge.textContent = 'Bloqueada';
      accountStatusBadge.style.backgroundColor = '#fee2e2';
      accountStatusBadge.style.color = '#b91c1c';
    }
  };
  if (window.sariDB) {
    window.sariDB.from('faltas').select('quantidade').eq('matricula', user.matricula).maybeSingle()
      .then(({ data }) => {
        if (data) {
          faltas = data.quantidade;
          localStorage.setItem(faltasKey, String(faltas));
          aplicarFaltas();
        }
      }).catch(() => {});
  }
  const requestUnblockBtn = document.getElementById('requestUnblockBtn');
  if (requestUnblockBtn) {
    requestUnblockBtn.addEventListener('click', async () => {
      if (faltas < 3) {
        mostrarToast('Sua conta está ativa, não é preciso pedir desbloqueio.', 'aviso');
        return;
      }
      let enviado = false;
      if (window.sariDB) {
        const { error } = await window.sariDB.from('pedidos_desbloqueio')
          .insert({ matricula: user.matricula, nome: user.nome });
        if (!error) enviado = true;
        else console.warn('Erro ao enviar pedido de desbloqueio:', error.message);
      }
      if (enviado) {
        mostrarToast('Pedido de desbloqueio enviado para a administração! Aguarde a liberação da sua conta.', 'sucesso');
      } else {
        // Tabela ainda não existe no banco (ou sem conexão): não finge que enviou.
        localStorage.setItem('sari_desbloqueio_' + user.matricula, new Date().toISOString());
        mostrarToast('O pedido ficou registrado neste aparelho, mas ainda não foi enviado para a administração. Procure a secretaria para liberar sua conta.', 'aviso');
      }
    });
  }

  // ===== RESTRIÇÕES ALIMENTARES =====
  const restrictionsKey = 'sari_restricoes_' + user.matricula;
  const restrictionsInput = document.getElementById('restrictionsInput');
  const restrictionsSaved = document.getElementById('restrictionsSaved');
  const restrictionsText = document.getElementById('restrictionsText');
  const mostrarRestricoes = (val) => {
    if (!restrictionsInput || !restrictionsSaved || !restrictionsText) return;
    if (val) {
      restrictionsInput.value = val;
      restrictionsText.textContent = val;
      restrictionsSaved.style.display = 'block';
    } else {
      restrictionsSaved.style.display = 'none';
    }
  };
  mostrarRestricoes(localStorage.getItem(restrictionsKey) || '');
  if (window.sariDB) {
    window.sariDB.from('restricoes').select('texto').eq('matricula', user.matricula).maybeSingle()
      .then(({ data }) => {
        if (data) {
          localStorage.setItem(restrictionsKey, data.texto || '');
          mostrarRestricoes(data.texto || '');
        }
      }).catch(() => {});
  }
  const saveRestrictionsBtn = document.getElementById('saveRestrictionsBtn');
  if (saveRestrictionsBtn) {
    saveRestrictionsBtn.addEventListener('click', async () => {
      const val = restrictionsInput.value.trim();
      localStorage.setItem(restrictionsKey, val);
      mostrarRestricoes(val);
      if (window.sariDB) {
        const { error } = await window.sariDB.from('restricoes')
          .upsert({ matricula: user.matricula, texto: val, updated_at: new Date().toISOString() });
        if (error) console.warn('Erro ao salvar restrições no banco:', error.message);
      }
      mostrarToast('Restrições alimentares salvas!', 'sucesso');
    });
  }

  // ===== AGENDAMENTO DA SEMANA TODA + COMPROVANTE =====
  const DAYS = [
    { key: 'segunda', label: 'Segunda-feira', btn: 'btn-segunda' },
    { key: 'terca', label: 'Terça-feira', btn: 'btn-terca' },
    { key: 'quarta', label: 'Quarta-feira', btn: 'btn-quarta' },
    { key: 'quinta', label: 'Quinta-feira', btn: 'btn-quinta' },
    { key: 'sexta', label: 'Sexta-feira', btn: 'btn-sexta' }
  ];

  // Agendamentos vêm só do banco (localStorage antigo causava clique invertido)
  let bookings = [];
  localStorage.removeItem('sari_agendamentos');
  const saveBookings = () => {};

  // ===== HORÁRIO DE PEDRO II/PI (America/Fortaleza) =====
  // Regra do Luis (2026-12-13): cada dia trava às 10h da manhã do próprio
  // dia — depois disso ninguém reserva nem cancela aquele dia; os outros
  // dias seguem normais. Dias passados também travados.
  function agoraFortaleza(agora = new Date()) {
    const partes = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'America/Fortaleza',
      year: 'numeric', month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false
    }).formatToParts(agora);
    const v = {};
    partes.forEach(x => { v[x.type] = x.value; });
    const hora = parseInt(v.hour, 10) % 24;
    return {
      dataISO: `${v.year}-${v.month}-${v.day}`,
      hora,
      minuto: parseInt(v.minute, 10),
      // dia da semana (0=domingo) da data em Fortaleza, sem depender do fuso local
      diaSemana: new Date(Date.UTC(+v.year, +v.month - 1, +v.day)).getUTCDay()
    };
  }
  const somarDiasISO = (iso, dias) => {
    const [a, m, d] = iso.split('-').map(Number);
    return new Date(Date.UTC(a, m - 1, d + dias)).toISOString().slice(0, 10);
  };

  // Data real de cada dia da semana atual (segunda a sexta), em Fortaleza.
  // Fim de semana: agenda a próxima semana.
  const dataDoDia = (dayKey, agora = agoraFortaleza()) => {
    const ordem = ['segunda', 'terca', 'quarta', 'quinta', 'sexta'];
    const desloc = (agora.diaSemana + 6) % 7; // 0 = segunda
    let segundaISO = somarDiasISO(agora.dataISO, -desloc);
    if (agora.diaSemana === 0 || agora.diaSemana === 6) segundaISO = somarDiasISO(segundaISO, 7);
    return somarDiasISO(segundaISO, ordem.indexOf(dayKey));
  };

  // O dia está travado? Passado, ou hoje a partir das 10h (Fortaleza).
  const diaTravado = (dayKey, agora = agoraFortaleza()) => {
    const data = dataDoDia(dayKey, agora);
    if (data < agora.dataISO) return true;
    return data === agora.dataISO && agora.hora >= 10;
  };

  // Carrega do banco os agendamentos desta semana
  const carregarAgendamentosDoBanco = async () => {
    if (!window.sariDB) return;
    const { data, error } = await window.sariDB.from('agendamentos')
      .select('dia')
      .eq('matricula', user.matricula)
      .gte('data', dataDoDia('segunda'))
      .lte('data', dataDoDia('sexta'));
    if (!error && data) {
      bookings = data.map(r => r.dia);
      saveBookings();
      renderBookings();
    }
  };

  const renderBookings = () => {
    const agora = agoraFortaleza();
    DAYS.forEach(d => {
      const btn = document.getElementById(d.btn);
      if (!btn) return;
      const booked = bookings.includes(d.key);
      const travado = diaTravado(d.key, agora);
      btn.disabled = travado;
      btn.className = 'btn-agendar ' + (travado ? 'disabled' : (booked ? 'agendado' : 'disponivel'));
      const rotuloData = btn.closest('.day-card')?.querySelector('.day-date');
      if (rotuloData) rotuloData.textContent = formatarDataISO(dataDoDia(d.key, agora)).slice(0, 5);
      btn.title = travado
        ? 'Agendamento encerrado às 10h deste dia.'
        : (booked ? 'Toque para cancelar este agendamento.' : '');
      btn.setAttribute('aria-disabled', travado ? 'true' : 'false');
      if (travado) {
        btn.innerHTML = booked
          ? '<i class="fa-solid fa-lock"></i> Almoço Agendado · Encerrado às 10h'
          : '<i class="fa-solid fa-lock"></i> Agendamento encerrado às 10h';
      } else {
        btn.innerHTML = booked
          ? '<i class="fa-solid fa-check"></i> Almoço Agendado · toque para cancelar'
          : '<i class="fa-solid fa-plus"></i> Agendar Almoço';
      }
    });
    atualizarStatusAgendamento();
  };
  renderBookings();
  // Trava sozinho quando bate 10h, sem precisar recarregar a página.
  setInterval(renderBookings, 30000);
  carregarAgendamentosDoBanco();

  DAYS.forEach(d => {
    const btn = document.getElementById(d.btn);
    if (!btn) return;
    btn.addEventListener('click', async () => {
      if (editMode) return;
      if (diaTravado(d.key)) {
        renderBookings();
        mostrarToast('Agendamento encerrado às 10h deste dia. Não dá mais para reservar nem cancelar; os outros dias seguem abertos.', 'aviso');
        return;
      }
      if (btn.disabled) return;
      const idx = bookings.indexOf(d.key);
      if (idx >= 0) {
        const confirmar = await confirmarAcao({
          titulo: 'Cancelar reserva',
          texto: `Cancelar o almoço de ${d.label} (${formatarDataISO(dataDoDia(d.key))})?`,
          confirmar: 'Sim, cancelar',
          voltar: 'Voltar'
        });
        if (!confirmar) return;
        // O modal é assíncrono: reconfere a trava e a reserva antes de apagar.
        if (diaTravado(d.key)) {
          renderBookings();
          mostrarToast('Agendamento encerrado às 10h deste dia. Não dá mais para reservar nem cancelar; os outros dias seguem abertos.', 'aviso');
          return;
        }
        const idxAtual = bookings.indexOf(d.key);
        if (idxAtual < 0) { renderBookings(); return; }
        bookings.splice(idxAtual, 1);
        saveBookings();
        renderBookings();
        if (window.sariDB) {
          const { error } = await window.sariDB.from('agendamentos').delete()
            .eq('matricula', user.matricula).eq('data', dataDoDia(d.key));
          if (error) {
            bookings.push(d.key);
            renderBookings();
            mostrarToast('Não foi possível cancelar o agendamento agora. Tente de novo.', 'erro');
          }
        }
      } else {
        if (!window.sariDB) {
          mostrarToast('Sem conexão com o banco de dados. O agendamento não foi feito; tente de novo.', 'erro');
          return;
        }
        btn.disabled = true;
        btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Agendando...';
        const { data: inserido, error } = await window.sariDB.from('agendamentos')
          .insert({ matricula: user.matricula, dia: d.key, data: dataDoDia(d.key) })
          .select('id, dia, data, quitado')
          .single();
        btn.disabled = false;
        if (error || !inserido) {
          renderBookings();
          mostrarToast('Não foi possível agendar agora. Nenhuma reserva foi feita; tente de novo.', 'erro');
          return;
        }
        bookings.push(d.key);
        saveBookings();
        renderBookings();
        openReceipt([inserido]);
      }
    });
  });

  // ===== CARDÁPIO VINDO DO BANCO =====
  const aplicarCardapio = (rows) => {
    rows.forEach(row => {
      const day = DAYS.find(x => x.key === row.dia);
      if (!day) return;
      const btn = document.getElementById(day.btn);
      const card = btn ? btn.closest('.day-card') : null;
      if (!card) return;
      const fields = card.querySelectorAll('.editable-content');
      if (fields[0]) fields[0].textContent = row.almoco;
      if (fields[1]) fields[1].textContent = row.lanche;
    });
  };
  if (window.sariDB) {
    window.sariDB.from('cardapio').select('*')
      .then(({ data, error }) => { if (!error && data) aplicarCardapio(data); })
      .catch(() => {});
  }
  const salvarCardapioNoBanco = async () => {
    if (!window.sariDB) return;
    const rows = DAYS.map(d => {
      const m = getDayMenu(d.key);
      return { dia: d.key, almoco: m.lunch, lanche: m.snack, updated_at: new Date().toISOString() };
    });
    const { error } = await window.sariDB.from('cardapio').upsert(rows);
    if (error) console.warn('Erro ao salvar cardápio no banco:', error.message);
  };

  // ===== MODAL DE COMPROVANTE =====
  const receiptModal = document.getElementById('receiptModal');
  const receiptContent = document.getElementById('receiptContent');

  function getDayMenu(dayKey) {
    const day = DAYS.find(x => x.key === dayKey) || { key: dayKey, label: dayKey, btn: '' };
    const btn = document.getElementById(day.btn);
    const card = btn ? btn.closest('.day-card') : null;
    const lunch = card ? card.querySelectorAll('.editable-content')[0].textContent.trim() : '';
    const snack = card ? card.querySelectorAll('.editable-content')[1].textContent.trim() : '';
    return { label: day.label, lunch, snack };
  }

  // rows: agendamentos vindos do banco ({id, dia, data, quitado})
  const renderReceipt = (rows, mensagemErro) => {
    let html = `<div class="receipt-meta">
      <strong>${escapeHtml(user.nome)}</strong><br>
      Matrícula: ${escapeHtml(user.matricula)}
    </div>`;

    if (mensagemErro) {
      html += `<p class="profile-note">${escapeHtml(mensagemErro)}</p>`;
    } else if (!rows.length) {
      html += '<p class="profile-note">Você ainda não agendou nenhum dia desta semana. Toque em "Agendar Almoço" no dia desejado.</p>';
    } else {
      html += '<p class="profile-note">Sua reserva já foi enviada para a administração. Apresente o código na portaria se pedirem.</p>';
      rows.forEach(row => {
        const m = getDayMenu(row.dia);
        const status = row.quitado ? 'Entregue' : 'Pendente';
        html += `<div class="receipt-row"><strong>${escapeHtml(m.label)}${row.data ? ' — ' + formatarDataISO(row.data) : ''} — Almoço</strong><span>${escapeHtml(m.lunch)}</span><span>Lanche: ${escapeHtml(m.snack)}</span><span>Código: <strong>${escapeHtml(codigoDaReserva(row.id))}</strong> · Status: ${status}</span></div>`;
      });
    }

    receiptContent.innerHTML = html;
    receiptModal.classList.add('active');
  };

  const openReceipt = (rows) => renderReceipt(rows || []);

  // "Meus Comprovantes": busca no banco os agendamentos desta semana
  const openMyReceipts = async () => {
    if (!window.sariDB) {
      renderReceipt([], 'Sem conexão com o banco de dados. Não foi possível carregar seus comprovantes; tente de novo.');
      return;
    }
    const { data, error } = await window.sariDB.from('agendamentos')
      .select('id, dia, data, quitado')
      .eq('matricula', user.matricula)
      .gte('data', dataDoDia('segunda'))
      .lte('data', dataDoDia('sexta'))
      .order('data', { ascending: true });
    if (error) {
      renderReceipt([], 'Não foi possível carregar seus comprovantes agora. Tente de novo em instantes.');
      return;
    }
    renderReceipt(data || []);
  };

  document.getElementById('openReceiptBtn').addEventListener('click', openMyReceipts);
  document.getElementById('closeReceiptBtn').addEventListener('click', () => {
    receiptModal.classList.remove('active');
  });

  // ===== CARTÃO SARI 2 PRO (aluno) =====
  // Pedido do professor (2026-12-18): cartão para passar mais rápido na
  // portaria. O cartão mostra a matrícula curta e o código da reserva de
  // hoje — os dois formatos que a validação no computador já aceita.
  const cardModal = document.getElementById('cardModal');
  const sariCardContent = document.getElementById('sariCardContent');

  const renderCartao = (reservaHoje, mensagemErro) => {
    const matriculaCurta = String(user.login || '').trim().toUpperCase();
    let statusHtml;
    if (mensagemErro) {
      statusHtml = `<div class="sari-card-status sari-card-status-erro">${escapeHtml(mensagemErro)}</div>`;
    } else if (reservaHoje && reservaHoje.quitado) {
      statusHtml = `<div class="sari-card-status sari-card-status-entregue">
          <span class="sari-card-status-rotulo">Almoço de hoje já validado</span>
          <strong class="sari-card-codigo">${escapeHtml(codigoDaReserva(reservaHoje.id))}</strong>
        </div>`;
    } else if (reservaHoje) {
      statusHtml = `<div class="sari-card-status sari-card-status-agendado">
          <span class="sari-card-status-rotulo">Reserva de hoje — código para a portaria</span>
          <strong class="sari-card-codigo">${escapeHtml(codigoDaReserva(reservaHoje.id))}</strong>
        </div>`;
    } else {
      statusHtml = `<div class="sari-card-status sari-card-status-sem-reserva">
          <span class="sari-card-status-rotulo">Sem reserva para hoje</span>
          <span class="sari-card-status-texto">Agende no Cardápio da Semana e o código de hoje aparece aqui.</span>
        </div>`;
    }
    sariCardContent.innerHTML = `
      <div class="sari-card">
        <div class="sari-card-topo">
          <img src="logo%20(1).png?v=logo6" alt="SARI 2 PRO" class="sari-card-logo" width="52" height="52">
          <div class="sari-card-marca">
            <strong>SARI 2 PRO</strong>
            <span>Cartão do aluno · IFPI Campus Pedro II</span>
          </div>
          <i class="fa-solid fa-wifi sari-card-aproximacao" title="Aproxime/mostre na portaria"></i>
        </div>
        <div class="sari-card-nome">${escapeHtml(user.nome || 'Aluno IFPI')}</div>
        <div class="sari-card-dados">
          <div>
            <span class="sari-card-rotulo">Matrícula curta</span>
            <strong class="sari-card-matricula">${escapeHtml(matriculaCurta || '—')}</strong>
          </div>
          <div>
            <span class="sari-card-rotulo">Matrícula</span>
            <strong>${escapeHtml(user.matricula || '—')}</strong>
          </div>
        </div>
        ${statusHtml}
      </div>`;
    cardModal.classList.add('active');
  };

  const abrirCartao = async () => {
    if (user.isAdmin) return; // cartão é do aluno; admin tem visão separada
    if (!window.sariDB) {
      renderCartao(null, 'Sem conexão com o banco de dados. Não foi possível conferir a reserva de hoje; tente de novo.');
      return;
    }
    const { data, error } = await window.sariDB.from('agendamentos')
      .select('id, dia, data, quitado')
      .eq('matricula', user.matricula)
      .eq('data', agoraFortaleza().dataISO)
      .maybeSingle();
    if (error) {
      renderCartao(null, 'Não foi possível conferir a reserva de hoje agora. Tente de novo em instantes.');
      return;
    }
    renderCartao(data || null);
  };

  const openCardBtn = document.getElementById('openCardBtn');
  if (openCardBtn) openCardBtn.addEventListener('click', abrirCartao);
  const closeCardBtn = document.getElementById('closeCardBtn');
  if (closeCardBtn) {
    closeCardBtn.addEventListener('click', () => cardModal.classList.remove('active'));
  }

  // ===== MODAL DE TROCA DE SENHA =====
  const passwordModal = document.getElementById('passwordModal');
  const passwordMsg = document.getElementById('passwordMsg');
  const currentPasswordInput = document.getElementById('currentPassword');
  // Versões antigas guardavam a senha em texto no navegador; apaga esse rastro.
  localStorage.removeItem('sari_senha_' + (user.isAdmin ? 'ADMIN' : user.matricula));
  const closePasswordBtn = document.getElementById('closePasswordBtn');
  const passwordModalTitle = document.getElementById('passwordModalTitle');
  const passwordModalDesc = document.getElementById('passwordModalDesc');
  const currentPasswordGroup = document.getElementById('currentPasswordGroup');
  const passwordSubmitBtn = document.getElementById('passwordSubmitBtn');
  const newPasswordInput = document.getElementById('newPassword');
  const confirmPasswordInput = document.getElementById('confirmPassword');
  const passwordStrength = document.querySelector('#passwordModal .password-strength');
  const passwordStrengthText = document.getElementById('passwordStrengthText');
  const passwordMatchText = document.getElementById('passwordMatchText');
  const passwordRuleLength = document.getElementById('passwordRuleLength');
  const passwordRuleDifferent = document.getElementById('passwordRuleDifferent');
  const passwordRuleMatch = document.getElementById('passwordRuleMatch');

  const definirTextoBotaoSenha = (texto) => {
    if (!passwordSubmitBtn) return;
    const rotulo = passwordSubmitBtn.querySelector('span');
    if (rotulo) rotulo.textContent = texto;
    else passwordSubmitBtn.textContent = texto;
  };

  const marcarRegraSenha = (item, estado) => {
    if (!item) return;
    item.classList.toggle('ok', estado === 'ok');
    item.classList.toggle('erro', estado === 'erro');
    const icone = item.querySelector('.password-rule-icon');
    if (icone) icone.textContent = estado === 'ok' ? '✓' : estado === 'erro' ? '×' : '•';
  };

  const atualizarVisualSenha = () => {
    const atual = currentPasswordInput ? currentPasswordInput.value : '';
    const nova = newPasswordInput ? newPasswordInput.value : '';
    const confirmacao = confirmPasswordInput ? confirmPasswordInput.value : '';
    let nivel = 0;
    if (nova.length >= 6) nivel = 1;
    if (nova.length >= 8 && /[A-Za-z]/.test(nova) && /\d/.test(nova)) nivel = 2;
    if (nova.length >= 10 && /[a-z]/.test(nova) && /[A-Z]/.test(nova) && /\d/.test(nova)) nivel = 3;
    if (nova.length >= 12 && /[a-z]/.test(nova) && /[A-Z]/.test(nova) && /\d/.test(nova) && /[^A-Za-z0-9]/.test(nova)) nivel = 4;
    if (passwordStrength) passwordStrength.dataset.level = String(nivel);
    if (passwordStrengthText) {
      passwordStrengthText.textContent = !nova
        ? 'Use pelo menos 6 caracteres.'
        : nivel === 0
          ? 'Senha curta: use pelo menos 6 caracteres.'
          : nivel === 1
            ? 'Força da senha: fraca. Misturar letras e números ajuda.'
            : nivel === 2
              ? 'Força da senha: boa.'
              : nivel === 3
                ? 'Força da senha: forte.'
                : 'Força da senha: muito forte.';
    }
    marcarRegraSenha(passwordRuleLength, !nova ? '' : nova.length >= 6 ? 'ok' : 'erro');
    if (passwordRuleDifferent) {
      passwordRuleDifferent.style.display = trocaSenhaObrigatoria ? 'none' : '';
      marcarRegraSenha(
        passwordRuleDifferent,
        trocaSenhaObrigatoria || !nova || !atual ? '' : nova !== atual ? 'ok' : 'erro'
      );
    }
    const iguais = !!nova && !!confirmacao && nova === confirmacao;
    marcarRegraSenha(passwordRuleMatch, !confirmacao ? '' : iguais ? 'ok' : 'erro');
    if (passwordMatchText) {
      passwordMatchText.className = 'password-match' + (!confirmacao ? '' : iguais ? ' ok' : ' erro');
      passwordMatchText.textContent = !confirmacao
        ? ''
        : iguais
          ? '✓ As senhas são iguais.'
          : 'As senhas ainda não são iguais.';
    }
  };

  const reiniciarVisualSenha = () => {
    document.querySelectorAll('#passwordModal [data-password-eye]').forEach((botao) => {
      const campo = document.getElementById(botao.dataset.passwordEye);
      if (campo) campo.type = 'password';
      botao.setAttribute('aria-pressed', 'false');
      const rotulo = botao.getAttribute('aria-label') || '';
      botao.setAttribute('aria-label', rotulo.replace(/^Ocultar/, 'Mostrar'));
      botao.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2.8 12S6 5.8 12 5.8 21.2 12 21.2 12 18 18.2 12 18.2 2.8 12 2.8 12Z" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="12" cy="12" r="3" fill="none" stroke="currentColor" stroke-width="2"/></svg>';
    });
    atualizarVisualSenha();
  };

  document.querySelectorAll('#passwordModal [data-password-eye]').forEach((botao) => {
    botao.addEventListener('click', () => {
      const campo = document.getElementById(botao.dataset.passwordEye);
      if (!campo) return;
      const mostrar = campo.type === 'password';
      campo.type = mostrar ? 'text' : 'password';
      botao.setAttribute('aria-pressed', mostrar ? 'true' : 'false');
      const rotulo = botao.getAttribute('aria-label') || '';
      botao.setAttribute('aria-label', mostrar
        ? rotulo.replace(/^Mostrar/, 'Ocultar')
        : rotulo.replace(/^Ocultar/, 'Mostrar'));
      botao.innerHTML = mostrar
        ? '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 3l18 18" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/><path d="M10.6 6.1A9.8 9.8 0 0 1 12 6c6 0 9.2 6 9.2 6a17.6 17.6 0 0 1-3.1 3.7M6.6 8A16.9 16.9 0 0 0 2.8 12S6 18 12 18c1.5 0 2.9-.4 4.1-1" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>'
        : '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2.8 12S6 5.8 12 5.8 21.2 12 21.2 12 18 18.2 12 18.2 2.8 12 2.8 12Z" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="12" cy="12" r="3" fill="none" stroke="currentColor" stroke-width="2"/></svg>';
      campo.focus({ preventScroll: true });
    });
  });
  [currentPasswordInput, newPasswordInput, confirmPasswordInput].forEach((campo) => {
    if (campo) campo.addEventListener('input', atualizarVisualSenha);
  });
  // Troca obrigatória: entrou com o código temporário (ou link) do e-mail.
  // A marca NÃO é apagada ao abrir: só sai quando a nova senha é salva,
  // então recarregar a página mantém o bloqueio.
  let trocaSenhaObrigatoria = localStorage.getItem('sari_trocar_senha') === '1';

  const abrirTrocaSenhaObrigatoria = () => {
    if (passwordModalTitle) {
      passwordModalTitle.textContent = 'Crie sua nova senha';
    }
    if (passwordModalDesc) {
      passwordModalDesc.textContent =
        'Você entrou com o código temporário do e-mail. Crie agora uma ' +
        'senha só sua, com pelo menos 6 caracteres, para liberar o SARI 2 PRO.';
    }
    // Quem esqueceu a senha não tem "senha atual" para informar.
    if (currentPasswordGroup) currentPasswordGroup.style.display = 'none';
    if (currentPasswordInput) currentPasswordInput.required = false;
    if (closePasswordBtn) closePasswordBtn.style.display = 'none';
    passwordModal.setAttribute('role', 'alertdialog');
    passwordModal.setAttribute('aria-modal', 'true');
    document.body.style.overflow = 'hidden';
    if (passwordMsg) passwordMsg.style.display = 'none';
    reiniciarVisualSenha();
    passwordModal.classList.add('active');
    const nova = document.getElementById('newPassword');
    if (nova) nova.focus();
  };

  const liberarTrocaSenhaObrigatoria = () => {
    trocaSenhaObrigatoria = false;
    localStorage.removeItem('sari_trocar_senha');
    if (closePasswordBtn) closePasswordBtn.style.display = '';
    if (currentPasswordGroup) currentPasswordGroup.style.display = '';
    if (currentPasswordInput) currentPasswordInput.required = true;
  };

  const abrirTrocaSenha = () => {
    if (trocaSenhaObrigatoria) { abrirTrocaSenhaObrigatoria(); return; }
    // Troca voluntária: senha atual visível e obrigatória.
    if (passwordModalTitle) {
      passwordModalTitle.textContent = 'Trocar Senha';
    }
    if (passwordModalDesc) {
      passwordModalDesc.textContent =
        'Informe a senha atual e crie uma nova com pelo menos 6 caracteres ' +
        'para o próximo login.';
    }
    if (currentPasswordGroup) currentPasswordGroup.style.display = '';
    if (currentPasswordInput) currentPasswordInput.required = true;
    if (closePasswordBtn) closePasswordBtn.style.display = '';
    passwordMsg.style.display = 'none';
    document.getElementById('passwordForm').reset();
    reiniciarVisualSenha();
    document.body.style.overflow = 'hidden';
    passwordModal.classList.add('active');
    if (currentPasswordInput) currentPasswordInput.focus();
  };
  // Aluno: botão no Acesso Rápido. Admin: botão no header. Mesmo modal.
  document.getElementById('openPasswordBtn').addEventListener('click', abrirTrocaSenha);
  const openPasswordBtnAdmin = document.getElementById('openPasswordBtnAdmin');
  if (openPasswordBtnAdmin) openPasswordBtnAdmin.addEventListener('click', abrirTrocaSenha);
  closePasswordBtn.addEventListener('click', () => {
    if (trocaSenhaObrigatoria) return; // sem X na troca obrigatória
    passwordModal.classList.remove('active');
    document.body.style.overflow = '';
  });
  document.addEventListener('keydown', (e) => {
    if (trocaSenhaObrigatoria && e.key === 'Escape') e.preventDefault();
  });
  // Veio da recuperação por e-mail institucional: bloqueia até trocar.
  if (trocaSenhaObrigatoria) {
    abrirTrocaSenhaObrigatoria();
  }
  document.getElementById('passwordForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const current = document.getElementById('currentPassword').value;
    const next = document.getElementById('newPassword').value;
    const confirm = document.getElementById('confirmPassword').value;

    const showMsg = (text, ok) => {
      passwordMsg.textContent = text;
      passwordMsg.style.display = 'block';
      passwordMsg.classList.toggle('ok', !!ok);
      passwordMsg.classList.toggle('erro', !ok);
    };

    if (!trocaSenhaObrigatoria && !current) {
      showMsg('Informe sua senha atual para trocar a senha.', false);
      if (currentPasswordInput) currentPasswordInput.focus();
      return;
    }
    if (next.length < 6) {
      showMsg('A nova senha precisa ter pelo menos 6 caracteres.', false);
      if (newPasswordInput) newPasswordInput.focus();
      return;
    }
    if (next !== confirm) {
      showMsg('A confirmação não bate com a nova senha.', false);
      if (confirmPasswordInput) confirmPasswordInput.focus();
      return;
    }
    if (!trocaSenhaObrigatoria && next === current) {
      showMsg('A nova senha precisa ser diferente da senha atual.', false);
      if (newPasswordInput) newPasswordInput.focus();
      return;
    }
    if (!window.sariDB) {
      showMsg('Sem conexão com o banco de dados. Verifique sua internet e tente de novo.', false);
      return;
    }
    if (passwordSubmitBtn) {
      passwordSubmitBtn.disabled = true;
      definirTextoBotaoSenha(trocaSenhaObrigatoria ? 'Salvando...' : 'Conferindo senha atual...');
    }
    try {
      if (!trocaSenhaObrigatoria) {
        // Troca voluntária: confere a senha atual de verdade (reautenticação
        // com o e-mail da sessão) antes de deixar trocar.
        const { data: sessao, error: sessaoError } = await window.sariDB.auth.getUser();
        const email = sessao && sessao.user ? sessao.user.email : null;
        if (sessaoError || !email) {
          showMsg('Sua sessão expirou. Saia, entre de novo e tente trocar a senha.', false);
          return;
        }
        const { error: loginError } = await window.sariDB.auth.signInWithPassword({
          email, password: current
        });
        if (loginError) {
          showMsg('Senha atual incorreta. Confira e tente de novo.', false);
          if (currentPasswordInput) {
            currentPasswordInput.select();
            currentPasswordInput.focus();
          }
          return;
        }
        definirTextoBotaoSenha('Salvando...');
      }
      const { error } = await window.sariDB.auth.updateUser({ password: next });
      if (error) {
        const detalhe = String(error.message || '').toLowerCase();
        if (detalhe.includes('same') || detalhe.includes('different')) {
          showMsg('A nova senha precisa ser diferente da senha atual.', false);
        } else if (detalhe.includes('weak') || detalhe.includes('short') || detalhe.includes('least')) {
          showMsg('A nova senha é muito fraca. Use pelo menos 6 caracteres.', false);
        } else {
          showMsg('Não foi possível trocar a senha agora. Tente de novo.', false);
        }
        return;
      }
    } catch (err) {
      console.error(err);
      showMsg('Não foi possível salvar a nova senha agora. Tente de novo.', false);
      return;
    } finally {
      if (passwordSubmitBtn) {
        passwordSubmitBtn.disabled = false;
        definirTextoBotaoSenha('Salvar nova senha');
      }
    }
    const eraObrigatoria = trocaSenhaObrigatoria;
    if (eraObrigatoria) liberarTrocaSenhaObrigatoria();
    showMsg(eraObrigatoria
      ? 'Senha criada com sucesso! Agora você já pode usar o site.'
      : 'Senha alterada com sucesso! Ela já vale no próximo login.', true);
    setTimeout(() => {
      passwordModal.classList.remove('active');
      document.body.style.overflow = '';
    }, eraObrigatoria ? 1200 : 2000);
  });

  // Fechar os novos modais clicando fora deles (menos na troca obrigatória)
  [receiptModal, passwordModal, cardModal].forEach(modal => {
    if (!modal) return;
    modal.addEventListener('click', (e) => {
      if (modal === passwordModal && trocaSenhaObrigatoria) return;
      if (e.target === modal) {
        modal.classList.remove('active');
        if (modal === passwordModal) document.body.style.overflow = '';
      }
    });
  });

  // ===== PAINEL ADM: MÉTRICAS, BUSCA E LISTAS =====
  const carregarMetricasAdmin = () => {
    if (!window.sariDB || !user.isAdmin) return;
    // Agendamentos por dia da semana (segunda a sexta)
    window.sariDB.from('agendamentos').select('dia')
      .gte('data', dataDoDia('segunda')).lte('data', dataDoDia('sexta'))
      .then(({ data, error }) => {
        if (!error && data) {
          DAYS.forEach(d => {
            const el = document.getElementById('count-' + d.key);
            if (el) el.textContent = data.filter(a => a.dia === d.key).length;
          });
        }
      }).catch(() => {});
    // Métricas reais de hoje: total, entregues (quitado) e aguardando
    const hojeISO = agoraFortaleza().dataISO;
    window.sariDB.from('agendamentos').select('quitado').eq('data', hojeISO)
      .then(({ data, error }) => {
        if (!error && data) {
          deliveredCount = data.filter(a => a.quitado).length;
          pendingCount = data.length - deliveredCount;
          document.getElementById('countTotal').textContent = data.length;
          document.getElementById('countDelivered').textContent = deliveredCount;
          document.getElementById('countPending').textContent = pendingCount;
        }
      }).catch(() => {});
  };

  const nomesPorMatricula = async (matriculas) => {
    const nomes = {};
    const unicas = [...new Set(matriculas.filter(Boolean))];
    if (!window.sariDB || !unicas.length) return nomes;
    const { data } = await window.sariDB.from('perfis')
      .select('matricula, nome').in('matricula', unicas);
    (data || []).forEach(p => { nomes[p.matricula] = p.nome; });
    return nomes;
  };

  const rotuloDia = (dia) => {
    const d = DAYS.find(x => x.key === dia);
    return d ? d.label : (dia || '');
  };

  // Busca do admin por código da reserva ou matrícula (completa ou curta)
  const buscarReservaAdmin = async () => {
    const input = document.getElementById('adminSearchInput');
    const resultado = document.getElementById('adminSearchResult');
    if (!input || !resultado || !user.isAdmin) return;
    const termo = input.value.trim().toUpperCase().replace(/\s+/g, '');
    if (!termo) {
      resultado.innerHTML = '<p class="admin-list-note">Digite o código da reserva ou a matrícula para buscar.</p>';
      return;
    }
    if (!window.sariDB) {
      resultado.innerHTML = '<p class="admin-list-note">Sem conexão com o banco de dados. Tente de novo.</p>';
      return;
    }
    resultado.innerHTML = '<p class="admin-list-note">Buscando...</p>';
    let rows = null;
    try {
      if (termo.startsWith('SARI-') || /^[0-9A-F]{8}$/.test(termo)) {
        const hex = termo.startsWith('SARI-') ? termo.slice(5) : termo;
        if (!/^[0-9A-F]{8}$/.test(hex)) {
          resultado.innerHTML = '<p class="admin-list-note">Código inválido. Use o formato SARI-XXXXXXXX (8 caracteres).</p>';
          return;
        }
        const { data, error } = await window.sariDB.from('agendamentos')
          .select('id, matricula, dia, data, quitado')
          .order('data', { ascending: false })
          .limit(500);
        if (error) throw error;
        rows = (data || []).filter(a => codigoDaReserva(a.id) === 'SARI-' + hex);
      } else {
        let matricula = termo;
        const { data: resolvida } = await window.sariDB.rpc('resolver_login', { p_login: termo.toLowerCase() });
        if (resolvida) matricula = resolvida;
        const { data, error } = await window.sariDB.from('agendamentos')
          .select('id, matricula, dia, data, quitado')
          .eq('matricula', matricula)
          .gte('data', dataDoDia('segunda'))
          .order('data', { ascending: true })
          .limit(50);
        if (error) throw error;
        rows = data || [];
      }
    } catch (e) {
      resultado.innerHTML = '<p class="admin-list-note">Não foi possível buscar agora. Tente de novo em instantes.</p>';
      return;
    }
    if (!rows.length) {
      resultado.innerHTML = '<p class="admin-list-note">Nenhuma reserva encontrada para "' + escapeHtml(termo) + '". Confira o código ou a matrícula.</p>';
      return;
    }
    const nomes = await nomesPorMatricula(rows.map(r => r.matricula));
    resultado.innerHTML = rows.map(r => `
      <div class="admin-list-item">
        <strong>${escapeHtml(nomes[r.matricula] || 'Aluno IFPI')}</strong>
        <span>Matrícula: ${escapeHtml(r.matricula)}</span>
        <span>${escapeHtml(rotuloDia(r.dia))} — ${escapeHtml(formatarDataISO(r.data))}</span>
        <span>Código: <strong>${escapeHtml(codigoDaReserva(r.id))}</strong> · Status: ${r.quitado ? 'Entregue' : 'Pendente'}</span>
      </div>`).join('');
  };

  const adminSearchBtn = document.getElementById('adminSearchBtn');
  if (adminSearchBtn) adminSearchBtn.addEventListener('click', buscarReservaAdmin);
  const adminSearchInput = document.getElementById('adminSearchInput');
  if (adminSearchInput) {
    adminSearchInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') { e.preventDefault(); buscarReservaAdmin(); }
    });
  }

  // Pedidos de desbloqueio pendentes (tabela pode ainda não existir no banco)
  const carregarPedidosDesbloqueio = async () => {
    const box = document.getElementById('listaPedidosDesbloqueio');
    if (!box || !user.isAdmin) return;
    if (!window.sariDB) {
      box.innerHTML = '<p class="admin-list-note">Sem conexão com o banco de dados.</p>';
      return;
    }
    const { data, error } = await window.sariDB.from('pedidos_desbloqueio')
      .select('id, matricula, nome, status, created_at')
      .eq('status', 'pendente')
      .order('created_at', { ascending: true });
    if (error) {
      const msg = (error.message || '') + ' ' + (error.code || '');
      box.innerHTML = /does not exist|could not find|schema cache|42P01|PGRST205/i.test(msg)
        ? '<p class="admin-list-note">Área de pedidos ainda não ativada no banco.</p>'
        : '<p class="admin-list-note">Não foi possível carregar os pedidos agora.</p>';
      return;
    }
    if (!data || !data.length) {
      box.innerHTML = '<p class="admin-list-note">Nenhum pedido de desbloqueio pendente.</p>';
      return;
    }
    box.innerHTML = data.map(pedido => `
      <div class="admin-list-item">
        <strong>${escapeHtml(pedido.nome || 'Aluno IFPI')}</strong>
        <span>Matrícula: ${escapeHtml(pedido.matricula)}</span>
        <span>Pedido em ${pedido.created_at ? escapeHtml(new Date(pedido.created_at).toLocaleString('pt-BR')) : '-'}</span>
        <button type="button" class="btn-admin-approve" data-aprovar-pedido="${escapeHtml(pedido.id)}" data-matricula="${escapeHtml(pedido.matricula)}">Aprovar e desbloquear</button>
      </div>`).join('');
  };

  const listaPedidosBox = document.getElementById('listaPedidosDesbloqueio');
  if (listaPedidosBox) {
    listaPedidosBox.addEventListener('click', async (e) => {
      const btn = e.target.closest('[data-aprovar-pedido]');
      if (!btn || !window.sariDB || btn.disabled) return;
      btn.disabled = true;
      btn.textContent = 'Desbloqueando...';
      const matricula = btn.getAttribute('data-matricula');
      const { error: erroFaltas } = await window.sariDB.from('faltas')
        .upsert({ matricula, quantidade: 0 });
      if (erroFaltas) {
        btn.disabled = false;
        btn.textContent = 'Aprovar e desbloquear';
        mostrarToast('Não foi possível zerar as faltas do aluno. O pedido continua pendente; tente de novo.', 'erro');
        return;
      }
      const { error: erroPedido } = await window.sariDB.from('pedidos_desbloqueio')
        .update({ status: 'aprovado' })
        .eq('id', btn.getAttribute('data-aprovar-pedido'));
      if (erroPedido) {
        mostrarToast('As faltas foram zeradas, mas não foi possível marcar o pedido como aprovado.', 'aviso');
      }
      carregarPedidosDesbloqueio();
    });
  }

  // Cantinho da refeição especial (pedido do professor, 2026-12-18):
  // alunos com alergia/intolerância mostrando também se agendaram, para a
  // cozinha saber quando preparar a comida especial. Quem agendou hoje vem
  // primeiro, com destaque; os dias da semana com reserva vão em selinhos.
  const carregarRestricoesAdmin = async () => {
    const box = document.getElementById('listaRestricoesAdmin');
    if (!box || !user.isAdmin) return;
    if (!window.sariDB) {
      box.innerHTML = '<p class="admin-list-note">Sem conexão com o banco de dados.</p>';
      return;
    }
    const { data, error } = await window.sariDB.from('restricoes')
      .select('matricula, texto');
    if (error) {
      box.innerHTML = '<p class="admin-list-note">Não foi possível carregar as restrições agora.</p>';
      return;
    }
    const comTexto = (data || []).filter(r => r.texto && r.texto.trim());
    if (!comTexto.length) {
      box.innerHTML = '<p class="admin-list-note">Nenhum aluno informou alergia ou intolerância.</p>';
      return;
    }
    const matriculas = comTexto.map(r => r.matricula);
    const nomes = await nomesPorMatricula(matriculas);
    // Reservas da semana desses alunos (dados reais do banco)
    const hojeISO = agoraFortaleza().dataISO;
    const reservasPorMatricula = {};
    let reservasCarregadas = false;
    const { data: reservas, error: erroReservas } = await window.sariDB.from('agendamentos')
      .select('matricula, dia, data, quitado')
      .in('matricula', matriculas)
      .gte('data', dataDoDia('segunda'))
      .lte('data', dataDoDia('sexta'))
      .order('data', { ascending: true });
    if (!erroReservas && reservas) {
      reservasCarregadas = true;
      reservas.forEach(a => {
        if (!reservasPorMatricula[a.matricula]) reservasPorMatricula[a.matricula] = [];
        reservasPorMatricula[a.matricula].push(a);
      });
    }
    const selosSemana = (lista) => {
      const dias = new Set((lista || []).map(a => a.dia));
      return DAYS.map(d =>
        `<span class="selo-dia${dias.has(d.key) ? ' selo-dia-ativo' : ''}" title="${escapeHtml(d.label)}${dias.has(d.key) ? ': agendado' : ': sem reserva'}">${escapeHtml(d.label.slice(0, 3))}</span>`
      ).join('');
    };
    const montarItem = (r) => {
      const lista = reservasPorMatricula[r.matricula] || [];
      const reservaHoje = lista.find(a => String(a.data).slice(0, 10) === hojeISO);
      let seloHoje;
      if (!reservasCarregadas) {
        seloHoje = '<span class="selo-hoje selo-hoje-sem-dado">Não foi possível conferir o agendamento de hoje</span>';
      } else if (reservaHoje && reservaHoje.quitado) {
        seloHoje = '<span class="selo-hoje selo-hoje-entregue"><i class="fa-solid fa-circle-check"></i> Agendou hoje · refeição já entregue</span>';
      } else if (reservaHoje) {
        seloHoje = '<span class="selo-hoje selo-hoje-agendou"><i class="fa-solid fa-bell"></i> Agendou hoje — preparar refeição especial</span>';
      } else {
        seloHoje = '<span class="selo-hoje selo-hoje-nao">Não agendou hoje</span>';
      }
      return `
      <div class="admin-list-item${reservaHoje && !reservaHoje.quitado ? ' item-refeicao-especial' : ''}">
        <strong>${escapeHtml(nomes[r.matricula] || 'Aluno IFPI')}</strong>
        <span>Matrícula: ${escapeHtml(r.matricula)}</span>
        <span>${escapeHtml(r.texto)}</span>
        ${seloHoje}
        <span class="selos-semana">${selosSemana(lista)}</span>
      </div>`;
    };
    // Quem agendou hoje (e ainda não almoçou) primeiro; depois quem já
    // almoçou; por último quem não agendou hoje. Dentro do grupo, por nome.
    const prioridade = (r) => {
      const lista = reservasPorMatricula[r.matricula] || [];
      const reservaHoje = lista.find(a => String(a.data).slice(0, 10) === hojeISO);
      if (reservaHoje && !reservaHoje.quitado) return 0;
      if (reservaHoje) return 1;
      return 2;
    };
    comTexto.sort((a, b) =>
      prioridade(a) - prioridade(b) ||
      String(nomes[a.matricula] || '').localeCompare(String(nomes[b.matricula] || ''), 'pt-BR'));
    const totalHoje = comTexto.filter(r => prioridade(r) === 0).length;
    const resumo = reservasCarregadas
      ? `<p class="admin-list-note"><strong>${totalHoje}</strong> refeição(ões) especial(is) para preparar hoje.</p>`
      : '';
    box.innerHTML = resumo + comTexto.map(montarItem).join('');
  };

  const carregarDadosAdmin = () => {
    if (!user.isAdmin) return;
    carregarMetricasAdmin();
    carregarPedidosDesbloqueio();
    carregarRestricoesAdmin();
  };

  // LÓGICA DO TERMINAL DA PORTARIA (CHECK-IN)
  const openCheckinBtn = document.getElementById('openCheckinBtn');
  const checkinModal = document.getElementById('checkinModal');
  const closeCheckinBtn = document.getElementById('closeCheckinBtn');
  const checkinForm = document.getElementById('checkinForm');
  const checkinMatricula = document.getElementById('checkinMatricula');
  const boxApproved = document.getElementById('boxApproved');
  const boxDenied = document.getElementById('boxDenied');

  // Variáveis das Métricas de Agendamento
  let deliveredCount = 0;
  let pendingCount = 0;

  // Converte automaticamente qualquer entrada para maiúsculas
  if (checkinMatricula) {
    checkinMatricula.addEventListener('input', () => {
      checkinMatricula.value = checkinMatricula.value.toUpperCase();
    });
  }

  if (openCheckinBtn && checkinModal) {
    openCheckinBtn.addEventListener('click', () => {
      checkinModal.classList.add('active');
      boxApproved.style.display = 'none';
      boxDenied.style.display = 'none';
      checkinMatricula.value = '';
      checkinMatricula.focus();
    });

    closeCheckinBtn.addEventListener('click', () => {
      checkinModal.classList.remove('active');
    });

    checkinForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const val = checkinMatricula.value.trim().toUpperCase().replace(/\s+/g, '');

      if (!val) return;

      boxApproved.style.display = 'none';
      boxDenied.style.display = 'none';

      const limparCampo = () => {
        checkinMatricula.value = '';
        checkinMatricula.focus();
      };
      const mostrarNegado = (titulo, texto) => {
        const tituloEl = boxDenied.querySelector('h2');
        const textoEl = boxDenied.querySelector('p');
        if (tituloEl) tituloEl.textContent = titulo;
        if (textoEl) textoEl.textContent = texto;
        boxDenied.style.display = 'block';
        limparCampo();
      };
      const mostrarNaoValidado = () => mostrarNegado(
        'NÃO VALIDADO',
        'Sem conexão, não validado. Confira a internet e tente de novo.'
      );

      // Na portaria só passa matrícula curta ou código da reserva.
      // A matrícula completa continua valendo no login, mas não valida aqui.
      const ehMatriculaCurta = /^\d{4}(INF|ADM|AMB)\d{2}$/.test(val);
      const ehCodigoReserva = /^SARI-[0-9A-F]{8}$/.test(val);
      if (!ehMatriculaCurta && !ehCodigoReserva) {
        mostrarNegado('NEGADO', 'Use a matrícula curta ou o código da reserva.');
        return;
      }

      // Validação real no banco. Sem conseguir conferir (sem conexão/erro),
      // NÃO valida ninguém: mostra "NÃO VALIDADO" e não mexe nos contadores.
      if (!window.sariDB) {
        mostrarNaoValidado();
        return;
      }

      const hojeISO = agoraFortaleza().dataISO;
      let reserva = null;
      try {
        if (ehMatriculaCurta) {
          const { data: matriculaCompleta, error: erroResolver } = await window.sariDB
            .rpc('resolver_login', { p_login: val.toLowerCase() });
          if (erroResolver) throw erroResolver;
          if (matriculaCompleta) {
            const { data, error } = await window.sariDB.from('agendamentos')
              .select('id, quitado')
              .eq('matricula', matriculaCompleta)
              .eq('data', hojeISO)
              .maybeSingle();
            if (error) throw error;
            reserva = data;
          }
        } else {
          const { data, error } = await window.sariDB.from('agendamentos')
            .select('id, quitado')
            .eq('data', hojeISO);
          if (error) throw error;
          reserva = (data || []).find(a => codigoDaReserva(a.id) === val) || null;
        }
      } catch (erro) {
        mostrarNaoValidado();
        return;
      }

      if (!reserva) {
        mostrarNegado('NEGADO', 'Sem agendamento prévio no SARI 2 PRO. Dirija-se ao final da fila.');
        return;
      }
      if (reserva.quitado) {
        mostrarNegado('JÁ VALIDADO', 'Esta reserva já foi validada. Não é possível validar de novo.');
        return;
      }

      // Baixa condicionada a ainda estar pendente: evita validar duas vezes
      // se o mesmo aluno passar de novo ou em outro terminal.
      const { data: baixada, error: erroBaixa } = await window.sariDB.from('agendamentos')
        .update({ quitado: true, hora_entrada: new Date().toISOString() })
        .eq('id', reserva.id)
        .eq('quitado', false)
        .select('id')
        .maybeSingle();
      if (erroBaixa) {
        mostrarNaoValidado();
        return;
      }
      if (!baixada) {
        mostrarNegado('JÁ VALIDADO', 'Esta reserva já foi validada. Não é possível validar de novo.');
        return;
      }

      const tituloAprovado = boxApproved.querySelector('h2');
      const textoAprovado = boxApproved.querySelector('p');
      if (tituloAprovado) tituloAprovado.textContent = 'APROVADO';
      if (textoAprovado) textoAprovado.textContent = 'Agendamento confirmado! Acesso liberado para a refeição.';
      boxApproved.style.display = 'block';

      // Atualiza as métricas da tela só depois da baixa confirmada no banco.
      deliveredCount++;
      if (pendingCount > 0) pendingCount--;
      document.getElementById('countDelivered').textContent = deliveredCount;
      document.getElementById('countPending').textContent = pendingCount;

      limparCampo();
    });
  }

  // Admin pelo localStorage: já carrega métricas e listas (o banco confirma depois)
  if (user.isAdmin) carregarDadosAdmin();
});
