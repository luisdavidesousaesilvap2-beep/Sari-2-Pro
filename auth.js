document.addEventListener('DOMContentLoaded', () => {
  const loginForm = document.getElementById('loginForm');
  const usuarioInput = document.getElementById('usuario');
  const togglePassword = document.getElementById('togglePassword');
  const senhaInput = document.getElementById('senha');

  // Alternar visibilidade da senha
  if (togglePassword && senhaInput) {
    togglePassword.addEventListener('click', () => {
      const isPassword = senhaInput.type === 'password';
      senhaInput.type = isPassword ? 'text' : 'password';
      togglePassword.classList.toggle('fa-eye');
      togglePassword.classList.toggle('fa-eye-slash');
    });
  }

  // Status do sistema na página de login (agendamentos abrem às 15h)
  const systemStatus = document.getElementById('systemStatus');
  const systemStatusText = document.getElementById('systemStatusText');
  if (systemStatus && systemStatusText) {
    const open = new Date().getHours() >= 15;
    systemStatusText.textContent = open
      ? 'Sistema funcionando • Agendamentos abertos'
      : 'Sistema funcionando • Agendamentos abrem às 15h';
    if (!open) systemStatus.classList.add('closed');
  }

  // Submit do formulário de Login
  if (loginForm) {
    loginForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const val = usuarioInput.value.trim().toUpperCase();
      const urlParams = new URLSearchParams(window.location.search);
      const isUrlAdmin = urlParams.get('admin') === 'true';

      // Se o aluno já criou uma senha própria, ela passa a ser obrigatória
      const storedPass = localStorage.getItem('sari_senha_' + val);
      if (storedPass && senhaInput.value !== storedPass) {
        alert('Senha incorreta. Se esqueceu sua senha, use "Esqueceu ou deseja alterar sua senha?".');
        return;
      }
      // Limpa qualquer sessão antiga antes de salvar a nova
      localStorage.removeItem('sari_user');

      if (val === 'ADMIN' || isUrlAdmin) {
        localStorage.setItem('sari_user', JSON.stringify({
          nome: 'Administrador IFPI',
          matricula: 'ADMIN-001',
          isAdmin: true
        }));
      } else {
        localStorage.setItem('sari_user', JSON.stringify({
          nome: 'Aluno IFPI',
          matricula: val || '2025123ISINF0026',
          isAdmin: false
        }));
      }

      window.location.href = 'dashboard.html';
    });
  }

  // Modal de Recuperação de Senha
  const forgotPasswordLink = document.getElementById('forgotPasswordLink');
  const recoveryModal = document.getElementById('recoveryModal');
  const closeModalBtn = document.getElementById('closeModalBtn');
  const recoveryForm = document.getElementById('recoveryForm');

  if (forgotPasswordLink && recoveryModal) {
    forgotPasswordLink.addEventListener('click', (e) => {
      e.preventDefault();
      recoveryModal.classList.add('active');
    });

    if (closeModalBtn) {
      closeModalBtn.addEventListener('click', () => {
        recoveryModal.classList.remove('active');
      });
    }

    recoveryModal.addEventListener('click', (e) => {
      if (e.target === recoveryModal) {
        recoveryModal.classList.remove('active');
      }
    });

    if (recoveryForm) {
      recoveryForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const inputVal = document.getElementById('recoveryInput').value.trim();

        if (!inputVal) return;

        // Procura ou cria mensagem de sucesso interna
        let msgBox = document.getElementById('recoverySuccessMsg');
        if (!msgBox) {
          msgBox = document.createElement('div');
          msgBox.id = 'recoverySuccessMsg';
          msgBox.style.cssText = 'background:#d1fae5; color:#047857; border:1px solid #a7f3d0; padding:12px; border-radius:8px; font-size:0.85rem; font-weight:600; margin-top:15px; display:flex; align-items:center; gap:8px;';
          msgBox.innerHTML = '<i class="fa-solid fa-paper-plane" style="color:#059669;"></i><span>Instruções de redefinição enviadas com sucesso para o e-mail cadastrado!</span>';
          recoveryForm.appendChild(msgBox);
        } else {
          msgBox.style.display = 'flex';
        }

        // Limpa o campo de entrada
        document.getElementById('recoveryInput').value = '';

        // Fecha o modal após 3.5 segundos
        setTimeout(() => {
          recoveryModal.classList.remove('active');
          if (msgBox) msgBox.style.display = 'none';
        }, 3500);
      });
    }
  }
});
