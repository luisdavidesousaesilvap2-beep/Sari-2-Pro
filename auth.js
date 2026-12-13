document.addEventListener('DOMContentLoaded', () => {
  const loginForm = document.getElementById('loginForm');
  const usuarioInput = document.getElementById('usuario');
  const nomeInput = document.getElementById('nome');
  const nomeGroup = document.getElementById('nomeGroup');
  const loginCurtoInput = document.getElementById('loginCurto');
  const loginCurtoGroup = document.getElementById('loginCurtoGroup');
  const usuarioLabel = document.getElementById('usuarioLabel');

  // Matrícula curta: ano de entrada + sigla do curso + 2 últimos dígitos.
  // Ex.: 2025123ISINF0026 -> 2025INF26
  const gerarMatriculaCurta = (matricula) => {
    const m = matricula.trim().toUpperCase();
    const ano = m.slice(0, 4);
    const curso = (m.match(/INF|ADM|AMB|MA/) || [])[0];
    const final = m.replace(/\D/g, '').slice(-2);
    if (!/^\d{4}$/.test(ano) || !curso || final.length < 2) return '';
    return ano + curso + final;
  };
  if (usuarioInput && loginCurtoInput) {
    usuarioInput.addEventListener('input', () => {
      if (modoCadastro) loginCurtoInput.value = gerarMatriculaCurta(usuarioInput.value);
    });
  }
  const togglePassword = document.getElementById('togglePassword');
  const senhaInput = document.getElementById('senha');
  const formTitle = document.getElementById('formTitle');
  const submitBtn = document.getElementById('submitBtn');
  const toggleModeLink = document.getElementById('toggleModeLink');
  let modoCadastro = false;

  // O login usa a matrícula; por trás, ela vira um e-mail interno do Supabase Auth.
  const emailDaMatricula = (matricula) =>
    matricula.trim().toLowerCase().replace(/[^a-z0-9]/g, '') + '@aluno.sari.app';

  // Alternar visibilidade da senha
  if (togglePassword && senhaInput) {
    togglePassword.addEventListener('click', () => {
      const isPassword = senhaInput.type === 'password';
      senhaInput.type = isPassword ? 'text' : 'password';
      togglePassword.classList.toggle('fa-eye');
      togglePassword.classList.toggle('fa-eye-slash');
    });
  }

  // Alternar entre Login e Criar conta
  if (toggleModeLink) {
    toggleModeLink.addEventListener('click', (e) => {
      e.preventDefault();
      modoCadastro = !modoCadastro;
      if (nomeGroup) nomeGroup.style.display = modoCadastro ? 'block' : 'none';
      if (loginCurtoGroup) loginCurtoGroup.style.display = modoCadastro ? 'block' : 'none';
      if (usuarioLabel) usuarioLabel.textContent = modoCadastro ? 'Matrícula (obrigatória):' : 'Matrícula ou matrícula curta:';
      if (modoCadastro && loginCurtoInput) loginCurtoInput.value = gerarMatriculaCurta(usuarioInput.value);
      if (formTitle) formTitle.textContent = modoCadastro ? 'Criar conta' : 'Login';
      if (submitBtn) submitBtn.textContent = modoCadastro ? 'Criar conta e entrar' : 'Acessar';
      toggleModeLink.textContent = modoCadastro
        ? 'Já tem conta? Fazer login'
        : 'Ainda não tem conta? Criar conta';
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

  const salvarSessaoLocal = (perfil) => {
    localStorage.setItem('sari_user', JSON.stringify({
      nome: perfil.nome,
      matricula: perfil.matricula,
      isAdmin: perfil.role === 'admin'
    }));
  };

  // Submit do formulário (login ou cadastro, com Supabase Auth)
  if (loginForm) {
    loginForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const matricula = usuarioInput.value.trim().toUpperCase();
      const senha = senhaInput.value;
      if (!matricula || !senha) return;

      if (!window.sariDB) {
        alert('Sem conexão com o banco de dados. Verifique sua internet e tente de novo.');
        return;
      }

      submitBtn.disabled = true;
      submitBtn.textContent = modoCadastro ? 'Criando conta...' : 'Entrando...';

      try {
        if (modoCadastro) {
          const nome = nomeInput ? nomeInput.value.trim() : '';
          if (!nome) {
            alert('Digite seu nome completo para criar a conta.');
            return;
          }
          const loginCurto = gerarMatriculaCurta(matricula).toLowerCase();
          if (!loginCurto) {
            alert('Confira a matrícula: não consegui gerar a matrícula curta (ano + sigla do curso + 2 últimos dígitos).');
            return;
          }
          if (senha.length < 6) {
            alert('A senha precisa ter pelo menos 6 caracteres.');
            return;
          }
          const { data, error } = await window.sariDB.auth.signUp({
            email: emailDaMatricula(matricula),
            password: senha
          });
          if (error) throw error;
          let userId = data.user ? data.user.id : null;
          if (!data.session) {
            // Caso a confirmação de e-mail esteja ativa, tenta entrar direto.
            const login = await window.sariDB.auth.signInWithPassword({
              email: emailDaMatricula(matricula),
              password: senha
            });
            if (login.error) {
              alert('Conta criada! Agora faça login com sua matrícula e senha.');
              toggleModeLink.click();
              return;
            }
            userId = login.data.user.id;
          }
          const { error: perfilError } = await window.sariDB.from('perfis')
            .insert({ id: userId, matricula, nome, login: loginCurto || null, role: 'aluno' });
          if (perfilError && perfilError.message.includes('perfis_login_key')) {
            alert('Essa matrícula curta já está em uso. Confira se a matrícula está certa ou se você já tem conta.');
            return;
          }
          if (perfilError && !perfilError.message.includes('duplicate')) throw perfilError;
          salvarSessaoLocal({ nome, matricula, role: 'aluno' });
        } else {
          let matriculaLogin = matricula;
          if (matricula !== 'ADMIN') {
            const { data: resolvida } = await window.sariDB.rpc('resolver_login', { p_login: matricula.toLowerCase() });
            if (resolvida) matriculaLogin = resolvida;
          }
          const { data, error } = await window.sariDB.auth.signInWithPassword({
            email: emailDaMatricula(matriculaLogin),
            password: senha
          });
          if (error) {
            alert('Matrícula/login curto ou senha incorretos. Se ainda não tem conta, clique em "Criar conta".');
            return;
          }
          const { data: perfil } = await window.sariDB.from('perfis')
            .select('*').eq('id', data.user.id).maybeSingle();
          if (perfil) {
            salvarSessaoLocal(perfil);
          } else {
            // Conta antiga sem perfil: cria o perfil agora.
            const nome = matricula === 'ADMIN' ? 'Administrador IFPI' : 'Aluno IFPI';
            await window.sariDB.from('perfis')
              .insert({ id: data.user.id, matricula, nome, role: 'aluno' });
            salvarSessaoLocal({ nome, matricula, role: 'aluno' });
          }
        }
        window.location.href = 'dashboard.html';
      } catch (err) {
        console.error(err);
        alert('Não foi possível concluir: ' + (err.message || 'erro desconhecido'));
      } finally {
        submitBtn.disabled = false;
        submitBtn.textContent = modoCadastro ? 'Criar conta e entrar' : 'Acessar';
      }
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

        let msgBox = document.getElementById('recoverySuccessMsg');
        if (!msgBox) {
          msgBox = document.createElement('div');
          msgBox.id = 'recoverySuccessMsg';
          msgBox.style.cssText = 'background:#d1fae5; color:#047857; border:1px solid #a7f3d0; padding:12px; border-radius:8px; font-size:0.85rem; font-weight:600; margin-top:15px; display:flex; align-items:center; gap:8px;';
          msgBox.innerHTML = '<i class="fa-solid fa-paper-plane" style="color:#059669;"></i><span>Procure a secretaria/nutrição para redefinir sua senha.</span>';
          recoveryForm.appendChild(msgBox);
        } else {
          msgBox.style.display = 'flex';
        }

        document.getElementById('recoveryInput').value = '';
        setTimeout(() => {
          recoveryModal.classList.remove('active');
          if (msgBox) msgBox.style.display = 'none';
        }, 3500);
      });
    }
  }
});
