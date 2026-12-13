document.addEventListener('DOMContentLoaded', () => {
  let user = JSON.parse(localStorage.getItem('sari_user')) || {
    nome: 'Aluno SARI',
    matricula: '2025123ISINF0026',
    isAdmin: false
  };

  const adminControlPanel = document.getElementById('adminControlPanel');
  const toggleAdminBtn = document.getElementById('toggleAdminBtn');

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
        user = { nome: perfil.nome, matricula: perfil.matricula, isAdmin: perfil.role === 'admin' };
        localStorage.setItem('sari_user', JSON.stringify(user));
        document.getElementById('userName').textContent = user.nome;
        document.getElementById('userMat').textContent = `${user.isAdmin ? 'Nutricionista / Gestão' : 'Aluno'} - Matrícula: ${user.matricula}`;
        if (adminControlPanel) adminControlPanel.style.display = user.isAdmin ? '' : 'none';
        if (toggleAdminBtn) toggleAdminBtn.style.display = user.isAdmin ? '' : 'none';
        carregarAgendamentosDoBanco();
      }
    }).catch(() => {});
  }

  document.getElementById('userName').textContent = user.nome;
  document.getElementById('userMat').textContent = `${user.isAdmin ? 'Nutricionista / Gestão' : 'Aluno'} - Matrícula: ${user.matricula}`;


  // Controle de Visualização por Perfil
  if (!user.isAdmin) {
    if (adminControlPanel) adminControlPanel.style.display = 'none';
    if (toggleAdminBtn) toggleAdminBtn.style.display = 'none';
  }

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
        toggleAdminBtn.style.backgroundColor = '#2563eb';
        toggleAdminBtn.innerHTML = '<i class="fa-solid fa-pen-to-square"></i> Modo ADM (Editar Cardápio)';
        editableFields.forEach(el => {
          el.contentEditable = "false";
          el.classList.remove('editable-active');
        });
        salvarCardapioNoBanco();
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

  // Data real de cada dia da semana atual (segunda a sexta)
  const dataDoDia = (dayKey) => {
    const ordem = ['segunda', 'terca', 'quarta', 'quinta', 'sexta'];
    const hoje = new Date();
    const segunda = new Date(hoje);
    const desloc = (hoje.getDay() + 6) % 7; // 0 = segunda
    segunda.setDate(hoje.getDate() - desloc);
    if (hoje.getDay() === 0 || hoje.getDay() === 6) segunda.setDate(segunda.getDate() + 7); // fim de semana: agenda a próxima semana
    const d = new Date(segunda);
    d.setDate(segunda.getDate() + ordem.indexOf(dayKey));
    return d.toISOString().slice(0, 10);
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
  carregarAgendamentosDoBanco();

  DAYS.forEach(d => {
    const btn = document.getElementById(d.btn);
    if (!btn) return;
    btn.addEventListener('click', async () => {
      if (editMode) return;
      const idx = bookings.indexOf(d.key);
      if (idx >= 0) {
        bookings.splice(idx, 1);
        saveBookings();
        renderBookings();
        if (window.sariDB) {
          await window.sariDB.from('agendamentos').delete()
            .eq('matricula', user.matricula).eq('data', dataDoDia(d.key));
        }
      } else {
        bookings.push(d.key);
        saveBookings();
        renderBookings();
        if (window.sariDB) {
          const { error } = await window.sariDB.from('agendamentos')
            .insert({ matricula: user.matricula, dia: d.key, data: dataDoDia(d.key) });
          if (error) console.warn('Erro ao agendar no banco:', error.message);
        }
        openReceipt([d.key]);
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
  const whatsappReceiptBtn = document.getElementById('whatsappReceiptBtn');

  function getDayMenu(dayKey) {
    const day = DAYS.find(x => x.key === dayKey);
    const btn = document.getElementById(day.btn);
    const card = btn ? btn.closest('.day-card') : null;
    const lunch = card ? card.querySelectorAll('.editable-content')[0].textContent.trim() : '';
    const snack = card ? card.querySelectorAll('.editable-content')[1].textContent.trim() : '';
    return { label: day.label, lunch, snack };
  }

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
  document.getElementById('passwordForm').addEventListener('submit', async (e) => {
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

    if (next.length < 6) {
      showMsg('A nova senha precisa ter pelo menos 6 caracteres.', false);
      return;
    }
    if (next !== confirm) {
      showMsg('A confirmação não bate com a nova senha.', false);
      return;
    }
    if (window.sariDB) {
      const { error } = await window.sariDB.auth.updateUser({ password: next });
      if (error) {
        showMsg('Erro ao trocar a senha: ' + error.message, false);
        return;
      }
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

    // Agendamentos por dia da semana (segunda a sexta)
    if (window.sariDB && user.isAdmin) {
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
    }

    // Métricas reais de hoje: total, entregues (quitado) e aguardando
    if (window.sariDB && user.isAdmin) {
      const hojeISO = new Date().toISOString().slice(0, 10);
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
    }

    checkinForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const val = checkinMatricula.value.trim().toUpperCase();

      if (!val) return;

      boxApproved.style.display = 'none';
      boxDenied.style.display = 'none';

      // Validação real: procura agendamento de hoje para esta matrícula no banco.
      // Sem banco (offline), cai na regra de teste antiga: par = aprovado, ímpar = negado.
      let aprovado = null;
      if (window.sariDB) {
        const hojeISO = new Date().toISOString().slice(0, 10);
        const { data, error } = await window.sariDB.from('agendamentos')
          .select('id').eq('matricula', val).eq('data', hojeISO).maybeSingle();
        if (!error) aprovado = !!data;
      }
      if (aprovado === null) {
        const lastDigit = parseInt(val.slice(-1));
        aprovado = !isNaN(lastDigit) && lastDigit % 2 === 0;
      }

      if (aprovado) {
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
