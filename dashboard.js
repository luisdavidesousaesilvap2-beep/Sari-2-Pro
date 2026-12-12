document.addEventListener('DOMContentLoaded', () => {
  const user = JSON.parse(localStorage.getItem('sari_user')) || {
    nome: 'Aluno SARI',
    matricula: '2025123ISINF0026',
    isAdmin: false
  };

  document.getElementById('userName').textContent = user.nome;
  document.getElementById('userMat').textContent = `${user.isAdmin ? 'Nutricionista / Gestão' : 'Aluno'} - Matrícula: ${user.matricula}`;

  const adminControlPanel = document.getElementById('adminControlPanel');
  const toggleAdminBtn = document.getElementById('toggleAdminBtn');

  // Controle de Visualização por Perfil
  if (!user.isAdmin) {
    if (adminControlPanel) adminControlPanel.style.display = 'none';
    if (toggleAdminBtn) toggleAdminBtn.style.display = 'none';
  }

  // Logout
  document.getElementById('logoutBtn').addEventListener('click', () => {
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
        toggleAdminBtn.style.backgroundColor = '#2563eb';
        toggleAdminBtn.innerHTML = '<i class="fa-solid fa-pen-to-square"></i> Modo ADM (Editar Cardápio)';
        editableFields.forEach(el => {
          el.contentEditable = "false";
          el.classList.remove('editable-active');
        });
        alert('Cardápio atualizado e salvo com sucesso!');
      }
    });
  }

  // ===== TEMA CLARO / ESCURO =====
  const themeToggle = document.getElementById('themeToggle');
  if (localStorage.getItem('sari_tema') === 'dark') {
    document.body.classList.add('dark');
  }
  const updateThemeIcon = () => {
    if (!themeToggle) return;
    const isDark = document.body.classList.contains('dark');
    themeToggle.innerHTML = isDark ? '<i class="fa-solid fa-sun"></i>' : '<i class="fa-solid fa-moon"></i>';
  };
  updateThemeIcon();
  if (themeToggle) {
    themeToggle.addEventListener('click', () => {
      document.body.classList.toggle('dark');
      localStorage.setItem('sari_tema', document.body.classList.contains('dark') ? 'dark' : 'light');
      updateThemeIcon();
    });
  }

  // ===== STATUS DO SISTEMA (agendamentos abrem às 15h) =====
  const bookingStatusText = document.getElementById('bookingStatusText');
  if (bookingStatusText) {
    const hour = new Date().getHours();
    bookingStatusText.textContent = hour >= 15
      ? 'Agendamentos abertos agora.'
      : 'Agendamentos abrem às 15h do dia anterior.';
  }

  // ===== MINHA CONTA: FALTAS E DESBLOQUEIO =====
  const faltasKey = 'sari_faltas_' + user.matricula;
  const faltas = parseInt(localStorage.getItem(faltasKey) || '0', 10);
  const faltasCount = document.getElementById('faltasCount');
  if (faltasCount) faltasCount.textContent = `${faltas} de 3`;
  const accountStatusBadge = document.getElementById('accountStatusBadge');
  if (accountStatusBadge && faltas >= 3) {
    accountStatusBadge.textContent = 'Bloqueada';
    accountStatusBadge.style.backgroundColor = '#fee2e2';
    accountStatusBadge.style.color = '#b91c1c';
  }
  const requestUnblockBtn = document.getElementById('requestUnblockBtn');
  if (requestUnblockBtn) {
    requestUnblockBtn.addEventListener('click', () => {
      if (faltas >= 3) {
        localStorage.setItem('sari_desbloqueio_' + user.matricula, new Date().toISOString());
        alert('Pedido de desbloqueio enviado! A secretaria vai liberar sua conta.');
      } else {
        alert('Sua conta está ativa, não é preciso pedir desbloqueio.');
      }
    });
  }

  // ===== RESTRIÇÕES ALIMENTARES =====
  const restrictionsKey = 'sari_restricoes_' + user.matricula;
  const restrictionsInput = document.getElementById('restrictionsInput');
  const restrictionsSaved = document.getElementById('restrictionsSaved');
  const restrictionsText = document.getElementById('restrictionsText');
  const savedRestrictions = localStorage.getItem(restrictionsKey) || '';
  if (savedRestrictions && restrictionsInput && restrictionsSaved && restrictionsText) {
    restrictionsInput.value = savedRestrictions;
    restrictionsText.textContent = savedRestrictions;
    restrictionsSaved.style.display = 'block';
  }
  const saveRestrictionsBtn = document.getElementById('saveRestrictionsBtn');
  if (saveRestrictionsBtn) {
    saveRestrictionsBtn.addEventListener('click', () => {
      const val = restrictionsInput.value.trim();
      localStorage.setItem(restrictionsKey, val);
      if (val) {
        restrictionsText.textContent = val;
        restrictionsSaved.style.display = 'block';
      } else {
        restrictionsSaved.style.display = 'none';
      }
      alert('Restrições alimentares salvas!');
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

  let bookings = [];
  try {
    bookings = JSON.parse(localStorage.getItem('sari_agendamentos')) || [];
  } catch (e) {
    bookings = [];
  }
  const saveBookings = () => {
    localStorage.setItem('sari_agendamentos', JSON.stringify(bookings));
  };

  const renderBookings = () => {
    DAYS.forEach(d => {
      const btn = document.getElementById(d.btn);
      if (!btn) return;
      const booked = bookings.includes(d.key);
      btn.className = 'btn-agendar ' + (booked ? 'agendado' : 'disponivel');
      btn.innerHTML = booked
        ? '<i class="fa-solid fa-check"></i> Almoço Agendado'
        : '<i class="fa-solid fa-plus"></i> Agendar Almoço';
    });
  };
  renderBookings();

  DAYS.forEach(d => {
    const btn = document.getElementById(d.btn);
    if (!btn) return;
    btn.addEventListener('click', () => {
      if (editMode) return;
      const idx = bookings.indexOf(d.key);
      if (idx >= 0) {
        bookings.splice(idx, 1);
        saveBookings();
        renderBookings();
      } else {
        bookings.push(d.key);
        saveBookings();
        renderBookings();
        openReceipt([d.key]);
      }
    });
  });

  // ===== MODAL DE COMPROVANTE =====
  const receiptModal = document.getElementById('receiptModal');
  const receiptContent = document.getElementById('receiptContent');
  const whatsappReceiptBtn = document.getElementById('whatsappReceiptBtn');

  const getDayMenu = (dayKey) => {
    const day = DAYS.find(x => x.key === dayKey);
    const btn = document.getElementById(day.btn);
    const card = btn ? btn.closest('.day-card') : null;
    const lunch = card ? card.querySelectorAll('.editable-content')[0].textContent.trim() : '';
    const snack = card ? card.querySelectorAll('.editable-content')[1].textContent.trim() : '';
    return { label: day.label, lunch, snack };
  };

  const openReceipt = (dayKeys) => {
    const days = dayKeys.length ? dayKeys : bookings;
    const now = new Date();
    const dateStr = now.toLocaleDateString('pt-BR');
    const timeStr = now.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
    const code = 'SARI-' + user.matricula.slice(-4) + '-' + Date.now().toString(36).toUpperCase();

    let html = `<div class="receipt-meta">
      <strong>${user.nome}</strong><br>
      Matrícula: ${user.matricula}<br>
      Emitido em ${dateStr} às ${timeStr}<br>
      Código: ${code}
    </div>`;

    if (!days.length) {
      html += '<p class="profile-note">Você ainda não agendou nenhum dia desta semana. Toque em "Agendar Almoço" no dia desejado.</p>';
    } else {
      days.forEach(key => {
        const m = getDayMenu(key);
        html += `<div class="receipt-row"><strong>${m.label} — Almoço</strong><span>${m.lunch}</span><span>Lanche: ${m.snack}</span></div>`;
      });
    }

    receiptContent.innerHTML = html;

    const labels = days.map(k => getDayMenu(k).label).join(', ');
    const msg = days.length
      ? `Olá! Meu agendamento no SARI 2 PRO está confirmado: ${labels}. Nome: ${user.nome} - Matrícula: ${user.matricula}. Código: ${code}.`
      : `Olá! Estou usando o SARI 2 PRO.`;
    whatsappReceiptBtn.href = 'https://wa.me/?text=' + encodeURIComponent(msg);

    receiptModal.classList.add('active');
  };

  document.getElementById('openReceiptBtn').addEventListener('click', () => openReceipt([]));
  document.getElementById('closeReceiptBtn').addEventListener('click', () => {
    receiptModal.classList.remove('active');
  });
  document.getElementById('printReceiptBtn').addEventListener('click', () => {
    window.print();
  });

  // ===== MODAL DO CARTÃO SARI =====
  const cardModal = document.getElementById('cardModal');
  document.getElementById('openCardBtn').addEventListener('click', () => {
    document.getElementById('cardUserName').textContent = user.nome;
    document.getElementById('cardUserMat').textContent = 'Matrícula: ' + user.matricula;
    document.getElementById('cardUserCode').textContent = user.matricula;
    const barcode = document.getElementById('cardBarcode');
    barcode.innerHTML = user.matricula.split('').map(ch => {
      const w = 1 + (ch.charCodeAt(0) % 4);
      return `<span style="width: ${w}px;"></span>`;
    }).join('');
    cardModal.classList.add('active');
  });
  document.getElementById('closeCardBtn').addEventListener('click', () => {
    cardModal.classList.remove('active');
  });

  // ===== MODAL DE TROCA DE SENHA =====
  const passwordModal = document.getElementById('passwordModal');
  const passwordMsg = document.getElementById('passwordMsg');
  const passwordKey = 'sari_senha_' + (user.isAdmin ? 'ADMIN' : user.matricula);

  document.getElementById('openPasswordBtn').addEventListener('click', () => {
    passwordMsg.style.display = 'none';
    document.getElementById('passwordForm').reset();
    passwordModal.classList.add('active');
  });
  document.getElementById('closePasswordBtn').addEventListener('click', () => {
    passwordModal.classList.remove('active');
  });
  document.getElementById('passwordForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const current = document.getElementById('currentPassword').value;
    const next = document.getElementById('newPassword').value;
    const confirm = document.getElementById('confirmPassword').value;
    const stored = localStorage.getItem(passwordKey);

    const showMsg = (text, ok) => {
      passwordMsg.textContent = text;
      passwordMsg.style.display = 'block';
      passwordMsg.style.color = ok ? '#047857' : '#b91c1c';
      passwordMsg.style.fontWeight = '700';
    };

    if (stored && current !== stored) {
      showMsg('Senha atual incorreta.', false);
      return;
    }
    if (next.length < 4) {
      showMsg('A nova senha precisa ter de 4 a 8 caracteres.', false);
      return;
    }
    if (next !== confirm) {
      showMsg('A confirmação não bate com a nova senha.', false);
      return;
    }
    localStorage.setItem(passwordKey, next);
    showMsg('Senha alterada com sucesso! Ela já vale no próximo login.', true);
    setTimeout(() => passwordModal.classList.remove('active'), 2000);
  });

  // Fechar os novos modais clicando fora deles
  [receiptModal, cardModal, passwordModal].forEach(modal => {
    if (!modal) return;
    modal.addEventListener('click', (e) => {
      if (e.target === modal) modal.classList.remove('active');
    });
  });

  // LÓGICA DO TERMINAL DA PORTARIA (CHECK-IN)
  const openCheckinBtn = document.getElementById('openCheckinBtn');
  const checkinModal = document.getElementById('checkinModal');
  const closeCheckinBtn = document.getElementById('closeCheckinBtn');
  const checkinForm = document.getElementById('checkinForm');
  const checkinMatricula = document.getElementById('checkinMatricula');
  const boxApproved = document.getElementById('boxApproved');
  const boxDenied = document.getElementById('boxDenied');

  // Variáveis das Métricas de Agendamento
  let deliveredCount = 89;
  let pendingCount = 53;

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

    checkinForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const val = checkinMatricula.value.trim().toUpperCase();

      if (!val) return;

      boxApproved.style.display = 'none';
      boxDenied.style.display = 'none';

      // Regra de teste: Digite uma matrícula terminando em número PAR para APROVADO, ou ÍMPAR para NEGADO
      const lastDigit = parseInt(val.slice(-1));
      
      if (!isNaN(lastDigit) && lastDigit % 2 === 0) {
        boxApproved.style.display = 'block';
        
        // Atualiza as métricas da tela
        deliveredCount++;
        if (pendingCount > 0) pendingCount--;
        document.getElementById('countDelivered').textContent = deliveredCount;
        document.getElementById('countPending').textContent = pendingCount;
      } else {
        boxDenied.style.display = 'block';
      }

      checkinMatricula.value = '';
      checkinMatricula.focus();
    });
  }
});
