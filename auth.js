document.addEventListener('DOMContentLoaded', () => {
  const loginForm = document.getElementById('loginForm');
  const usuarioInput = document.getElementById('usuario');
  const nomeInput = document.getElementById('nome');
  const nomeGroup = document.getElementById('nomeGroup');
  const loginCurtoInput = document.getElementById('loginCurto');
  const loginCurtoGroup = document.getElementById('loginCurtoGroup');
  const usuarioLabel = document.getElementById('usuarioLabel');
  const senhaLabel = document.getElementById('senhaLabel');
  const togglePassword = document.getElementById('togglePassword');
  const senhaInput = document.getElementById('senha');
  const formTitle = document.getElementById('formTitle');
  const submitBtn = document.getElementById('submitBtn');
  const toggleModeLink = document.getElementById('toggleModeLink');
  const forgotPasswordLink = document.getElementById('forgotPasswordLink');
  const googleBtn = document.getElementById('googleBtn');
  const authMessage = document.getElementById('authMessage');

  let modoCadastro = false;
  // Etapa "Completar cadastro": voltou do Google, ainda não tem perfil,
  // nome/matrícula já vêm do e-mail institucional e a pessoa só cria a senha.
  let modoCompletar = false;
  let usuarioGoogle = null;

  // Mensagem na própria tela (sem alert) para os fluxos novos.
  const mostrarMensagem = (texto, tipo) => {
    if (!authMessage) { mostrarToast(texto, tipo === 'erro' ? 'erro' : (tipo === 'sucesso' ? 'sucesso' : 'aviso')); return; }
    authMessage.textContent = texto;
    authMessage.className = 'form-message ' + (tipo || 'info');
    authMessage.style.display = 'block';
  };
  const limparMensagem = () => {
    if (authMessage) authMessage.style.display = 'none';
  };

  // Matrícula curta: ano de entrada + sigla do curso + 2 últimos dígitos.
  // Ex.: matrícula de 2024 de Administração terminada em 10 -> 2024ADM10
  const gerarMatriculaCurta = (matricula) => {
    const m = matricula.trim().toUpperCase();
    const ano = m.slice(0, 4);
    const curso = (m.match(/INF|ADM|AMB/) || [])[0];
    const final = m.replace(/\D/g, '').slice(-2);
    if (!/^\d{4}$/.test(ano) || !curso || final.length < 2) return '';
    return ano + curso + final;
  };
  if (usuarioInput && loginCurtoInput) {
    usuarioInput.addEventListener('input', () => {
      if (modoCadastro || modoCompletar) {
        loginCurtoInput.value = gerarMatriculaCurta(usuarioInput.value);
      }
    });
  }

  // O login usa a matrícula; por trás, ela vira um e-mail interno do Supabase Auth.
  const emailDaMatricula = (matricula) =>
    matricula.trim().toLowerCase().replace(/[^a-z0-9]/g, '') + '@aluno.sari.app';

  // E-mail institucional do aluno: <campus>.<matrícula minúscula>@aluno.ifpi.edu.br
  // (caped = Campus Pedro II).
  const emailInstitucionalDaMatricula = (matricula) =>
    'caped.' + matricula.trim().toLowerCase().replace(/[^a-z0-9]/g, '') + '@aluno.ifpi.edu.br';

  const extrairMatriculaDoEmail = (email) => {
    const achado = (email || '').trim().toLowerCase()
      .match(/^[a-z]+\.([a-z0-9]+)@aluno\.ifpi\.edu\.br$/);
    return achado ? achado[1].toUpperCase() : '';
  };

  const ehEmailInstitucional = (email) =>
    /^[^\s@]+@(aluno\.)?ifpi\.edu\.br$/i.test((email || '').trim());

  const salvarEmailInstitucional = (email) => {
    if (email && ehEmailInstitucional(email)) {
      localStorage.setItem('sari_email_institucional', email.trim().toLowerCase());
    }
  };

  const salvarSessaoLocal = (perfil) => {
    localStorage.setItem('sari_user', JSON.stringify({
      nome: perfil.nome,
      matricula: perfil.matricula,
      isAdmin: perfil.role === 'admin'
    }));
  };

  // Alternar visibilidade da senha
  if (togglePassword && senhaInput) {
    togglePassword.addEventListener('click', () => {
      const isPassword = senhaInput.type === 'password';
      senhaInput.type = isPassword ? 'text' : 'password';
      togglePassword.classList.toggle('fa-eye');
      togglePassword.classList.toggle('fa-eye-slash');
    });
  }

  // Volta a tela para o login normal (usado ao sair da etapa Completar cadastro).
  const voltarParaLogin = () => {
    modoCompletar = false;
    modoCadastro = false;
    usuarioGoogle = null;
    if (nomeGroup) nomeGroup.style.display = 'none';
    if (loginCurtoGroup) loginCurtoGroup.style.display = 'none';
    if (usuarioLabel) usuarioLabel.textContent = 'Matrícula ou matrícula curta:';
    if (senhaLabel) senhaLabel.textContent = 'Senha:';
    if (formTitle) formTitle.textContent = 'Login';
    if (submitBtn) submitBtn.textContent = 'Acessar';
    if (toggleModeLink) toggleModeLink.textContent = 'Ainda não tem conta? Criar conta';
    if (forgotPasswordLink) forgotPasswordLink.style.display = '';
    if (googleBtn) googleBtn.style.display = '';
    if (usuarioInput) {
      usuarioInput.readOnly = false;
      usuarioInput.style.opacity = '';
      usuarioInput.style.cursor = '';
    }
    if (senhaInput) senhaInput.value = '';
  };

  // Alternar entre Login e Criar conta
  if (toggleModeLink) {
    toggleModeLink.addEventListener('click', async (e) => {
      e.preventDefault();
      if (modoCompletar) {
        // "Não é você? Voltar ao login": encerra a sessão do Google e reseta.
        if (window.sariDB) {
          try { await window.sariDB.auth.signOut(); } catch (err) { console.warn(err); }
        }
        voltarParaLogin();
        limparMensagem();
        return;
      }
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

  // Status do sistema na página de login: só se está funcionando.
  // O horário de reserva é explicado dentro, depois de logar.
  const systemStatus = document.getElementById('systemStatus');
  const systemStatusText = document.getElementById('systemStatusText');
  if (systemStatus && systemStatusText) {
    systemStatusText.textContent = 'Sistema funcionando';
  }

  // ===== ITEM 2: Entrar com o Google institucional =====
  if (googleBtn) {
    googleBtn.addEventListener('click', async () => {
      limparMensagem();
      if (!window.sariDB) {
        mostrarMensagem('Sem conexão com o banco de dados. Verifique sua internet e tente de novo.', 'erro');
        return;
      }
      const rotuloOriginal = googleBtn.innerHTML;
      googleBtn.disabled = true;
      googleBtn.textContent = 'Verificando...';
      try {
        // Antes de redirecionar, confere se o provedor Google já foi ativado
        // no Supabase; se não foi, avisa na tela em vez de mandar a pessoa
        // para uma página de erro.
        const base = (typeof SUPABASE_URL !== 'undefined')
          ? SUPABASE_URL
          : 'https://olbleaktqvkcncfjllez.supabase.co';
        const chave = (typeof SUPABASE_KEY !== 'undefined') ? SUPABASE_KEY : '';
        const resposta = await fetch(base + '/auth/v1/settings', {
          headers: { apikey: chave }
        });
        if (!resposta.ok) throw new Error('settings ' + resposta.status);
        const config = await resposta.json();
        if (!config.external || config.external.google !== true) {
          mostrarMensagem(
            'O login com Google ainda não foi ativado pela administração. ' +
            'Use sua matrícula curta e senha para entrar.', 'info');
          return;
        }
        const { error } = await window.sariDB.auth.signInWithOAuth({
          provider: 'google',
          options: {
            redirectTo: location.origin + location.pathname,
            // Sem hd de propósito: com hd, no celular o Google procura conta
            // daquele domínio no navegador e, não achando, cai na tela de
            // adicionar conta no aparelho (que trava se a conta já existe
            // no dispositivo). Sem hd ele mostra o seletor de contas normal.
            // A conferência de verdade é feita na volta, pelo e-mail:
            // extrairMatriculaDoEmail só aceita @aluno.ifpi.edu.br.
            queryParams: { prompt: 'select_account' }
          }
        });
        if (error) throw error;
        // Daqui o navegador vai para o Google e volta para esta página.
      } catch (err) {
        console.error(err);
        mostrarMensagem(
          'Não foi possível iniciar o login com Google agora. ' +
          'Use sua matrícula curta e senha para entrar.', 'erro');
      } finally {
        googleBtn.disabled = false;
        googleBtn.innerHTML = rotuloOriginal;
      }
    });
  }

  // Abre a etapa "Completar cadastro" reaproveitando o formulário de login.
  const abrirCompletarCadastro = (user, matricula) => {
    modoCompletar = true;
    modoCadastro = false;
    usuarioGoogle = user;
    salvarEmailInstitucional(user.email);
    const meta = user.user_metadata || {};
    if (nomeGroup) nomeGroup.style.display = 'block';
    if (nomeInput) nomeInput.value = meta.full_name || meta.name || '';
    if (usuarioLabel) usuarioLabel.textContent = 'Matrícula (do seu e-mail institucional):';
    if (usuarioInput) usuarioInput.value = matricula;
    if (loginCurtoGroup) loginCurtoGroup.style.display = 'block';
    const curta = gerarMatriculaCurta(matricula);
    if (loginCurtoInput) loginCurtoInput.value = curta;
    if (usuarioInput) {
      // Matrícula travada; só destrava se não deu para gerar a matrícula curta,
      // para a pessoa poder corrigir em vez de ficar presa na tela.
      usuarioInput.readOnly = !!curta;
      usuarioInput.style.opacity = curta ? '.75' : '';
      usuarioInput.style.cursor = curta ? 'not-allowed' : '';
    }
    if (senhaLabel) senhaLabel.textContent = 'Crie sua senha:';
    if (senhaInput) {
      senhaInput.value = '';
      senhaInput.placeholder = 'Mínimo 8 caracteres';
    }
    if (formTitle) formTitle.textContent = 'Completar cadastro';
    if (submitBtn) submitBtn.textContent = 'Concluir cadastro e entrar';
    if (toggleModeLink) toggleModeLink.textContent = 'Não é você? Voltar ao login';
    if (forgotPasswordLink) forgotPasswordLink.style.display = 'none';
    if (googleBtn) googleBtn.style.display = 'none';
    mostrarMensagem(
      curta
        ? 'Conta do Google reconhecida! Confira seu nome e crie uma senha ' +
          'para concluir o cadastro. Depois você também poderá entrar com ' +
          'sua matrícula curta e essa senha.'
        : 'Conta do Google reconhecida! Confira sua matrícula e crie uma ' +
          'senha para concluir o cadastro.', 'sucesso');
    if (senhaInput) senhaInput.focus();
  };

  // Ao carregar a página: se já existe sessão (voltou do Google ou do link
  // de recuperação), decide entre dashboard e Completar cadastro.
  const verificarSessaoExistente = async () => {
    if (!window.sariDB) return;
    // Erro devolvido pelo Google/Supabase na URL (ex.: cancelou no Google).
    const params = new URLSearchParams(location.search);
    const hashParams = new URLSearchParams(location.hash.replace(/^#/, ''));
    const erroOAuth = params.get('error_description') || hashParams.get('error_description')
      || params.get('error') || hashParams.get('error');
    if (erroOAuth) {
      mostrarMensagem(
        'Não foi possível entrar com o Google. Use sua conta institucional ' +
        'do IFPI ou entre com sua matrícula curta e senha.', 'erro');
      history.replaceState(null, '', location.pathname);
      return;
    }
    try {
      const { data } = await window.sariDB.auth.getSession();
      const user = data && data.session ? data.session.user : null;
      if (!user) return;

      // Voltou pelo link de recuperação de senha: marca para a troca
      // OBRIGATÓRIA de senha no dashboard (o código digitado no modal
      // marca direto). Duas detecções, sem prender login normal/Google:
      // 1) o retorno do link traz type=recovery/magiclink no hash da URL;
      // 2) a marca deixada ao enviar o e-mail, casando com o e-mail logado.
      try {
        const tipoRetorno = (hashParams.get('type') || '').toLowerCase();
        const pendente = JSON.parse(localStorage.getItem('sari_recuperacao_pendente') || 'null');
        const marcaConfere = pendente && pendente.email === (user.email || '').toLowerCase()
          && Date.now() - pendente.ts < 60 * 60 * 1000;
        if (tipoRetorno === 'recovery' || tipoRetorno === 'magiclink' || marcaConfere) {
          localStorage.setItem('sari_trocar_senha', '1');
          localStorage.removeItem('sari_recuperacao_pendente');
        }
      } catch (e) { /* marcação antiga/corrompida: ignora */ }

      const { data: perfil } = await window.sariDB.from('perfis')
        .select('*').eq('id', user.id).maybeSingle();
      if (perfil) {
        salvarEmailInstitucional(user.email);
        salvarSessaoLocal(perfil);
        window.location.href = 'dashboard.html';
        return;
      }
      const provedor = (user.app_metadata && user.app_metadata.provider) || '';
      const provedores = (user.app_metadata && user.app_metadata.providers) || [];
      const veioDoGoogle = provedor === 'google' || provedores.includes('google');
      if (!veioDoGoogle) return; // conta por matrícula sem perfil: fluxo normal cria
      const matricula = extrairMatriculaDoEmail(user.email);
      if (!matricula) {
        mostrarMensagem(
          'Essa conta do Google não é o e-mail institucional do IFPI. ' +
          'Entre com sua conta institucional (@aluno.ifpi.edu.br) ou crie ' +
          'conta com sua matrícula.', 'erro');
        try { await window.sariDB.auth.signOut(); } catch (e) { console.warn(e); }
        return;
      }
      abrirCompletarCadastro(user, matricula);
    } catch (err) {
      console.warn('Não foi possível verificar a sessão existente.', err);
    }
  };
  verificarSessaoExistente();

  // Submit do formulário (login, cadastro ou completar cadastro do Google)
  if (loginForm) {
    loginForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const matricula = usuarioInput.value.trim().toUpperCase();
      const senha = senhaInput.value;
      if (!matricula || !senha) return;

      if (!window.sariDB) {
        mostrarToast('Sem conexão com o banco de dados. Verifique sua internet e tente de novo.', 'erro');
        return;
      }

      submitBtn.disabled = true;
      submitBtn.textContent = modoCompletar
        ? 'Concluindo cadastro...'
        : (modoCadastro ? 'Criando conta...' : 'Entrando...');

      try {
        if (modoCompletar) {
          const nome = nomeInput ? nomeInput.value.trim() : '';
          if (!nome) {
            mostrarMensagem('Digite seu nome completo para concluir o cadastro.', 'erro');
            return;
          }
          const loginCurto = gerarMatriculaCurta(matricula).toLowerCase();
          if (!loginCurto) {
            mostrarMensagem(
              'Confira a matrícula: não consegui gerar a matrícula curta ' +
              '(ano + sigla do curso + 2 últimos dígitos).', 'erro');
            return;
          }
          if (senha.length < 8) {
            mostrarMensagem('A senha precisa ter pelo menos 8 caracteres.', 'erro');
            return;
          }
          if (!usuarioGoogle) {
            mostrarMensagem('Sua sessão do Google expirou. Toque em "Entrar com o Google" de novo.', 'erro');
            voltarParaLogin();
            return;
          }
          const { error: senhaError } = await window.sariDB.auth.updateUser({ password: senha });
          if (senhaError) throw senhaError;
          const { error: perfilError } = await window.sariDB.from('perfis')
            .insert({ id: usuarioGoogle.id, matricula, nome, login: loginCurto, role: 'aluno' });
          if (perfilError) {
            const duplicado = perfilError.code === '23505'
              || /duplicate|unique|perfis_login_key|perfis_matricula/i.test(perfilError.message || '');
            if (duplicado) {
              // Já existe conta criada por matrícula com essa matrícula/login.
              try { await window.sariDB.auth.signOut(); } catch (err) { console.warn(err); }
              voltarParaLogin();
              if (usuarioInput) usuarioInput.value = loginCurto.toUpperCase();
              mostrarMensagem(
                'Já existe uma conta com essa matrícula. Entre com sua ' +
                'matrícula curta e senha. (Vincular o Google a essa conta ' +
                'é um passo da administração.)', 'info');
              return;
            }
            throw perfilError;
          }
          // Cadastro concluído já criando a senha: nenhuma troca pendente.
          localStorage.removeItem('sari_recuperacao_pendente');
          localStorage.removeItem('sari_trocar_senha');
          salvarEmailInstitucional(usuarioGoogle.email);
          salvarSessaoLocal({ nome, matricula, role: 'aluno' });
        } else if (modoCadastro) {
          const nome = nomeInput ? nomeInput.value.trim() : '';
          if (!nome) {
            mostrarMensagem('Digite seu nome completo para criar a conta.', 'erro');
            return;
          }
          const loginCurto = gerarMatriculaCurta(matricula).toLowerCase();
          if (!loginCurto) {
            mostrarMensagem('Confira a matrícula: não consegui gerar a matrícula curta (ano + sigla do curso + 2 últimos dígitos).', 'erro');
            return;
          }
          if (senha.length < 8) {
            mostrarMensagem('A senha precisa ter pelo menos 8 caracteres.', 'erro');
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
              mostrarToast('Conta criada! Agora faça login com sua matrícula e senha.', 'sucesso');
              toggleModeLink.click();
              return;
            }
            userId = login.data.user.id;
          }
          const { error: perfilError } = await window.sariDB.from('perfis')
            .insert({ id: userId, matricula, nome, login: loginCurto || null, role: 'aluno' });
          if (perfilError && perfilError.message.includes('perfis_login_key')) {
            mostrarMensagem('Essa matrícula curta já está em uso. Confira se a matrícula está certa ou se você já tem conta.', 'erro');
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
          // Conta criada por matrícula entra pelo e-mail interno (1ª tentativa,
          // caminho de sempre). Conta criada pelo Google tem o e-mail
          // institucional como login, então ele é tentado em seguida.
          const emailsParaTentar = [emailDaMatricula(matriculaLogin)];
          if (matricula !== 'ADMIN') {
            const emailSalvo = (localStorage.getItem('sari_email_institucional') || '').trim().toLowerCase();
            // Só tenta o e-mail salvo se ele for da mesma matrícula digitada,
            // para não entrar na conta de outra pessoa num aparelho compartilhado.
            if (emailSalvo && extrairMatriculaDoEmail(emailSalvo) === matriculaLogin.toUpperCase()) {
              emailsParaTentar.push(emailSalvo);
            }
            const emailConstruido = emailInstitucionalDaMatricula(matriculaLogin);
            if (!emailsParaTentar.includes(emailConstruido)) {
              emailsParaTentar.push(emailConstruido);
            }
          }
          let data = null;
          let ultimoErro = null;
          for (const email of emailsParaTentar) {
            const tentativa = await window.sariDB.auth.signInWithPassword({ email, password: senha });
            if (!tentativa.error) { data = tentativa.data; ultimoErro = null; break; }
            ultimoErro = tentativa.error;
            // Só continua para o próximo e-mail se foi "credenciais inválidas";
            // limite de tentativas e outros erros param aqui.
            const credencialInvalida = /invalid login credentials/i.test(ultimoErro.message || '');
            if (!credencialInvalida) break;
          }
          if (!data) {
            if (ultimoErro && /rate limit|too many/i.test(ultimoErro.message || '')) {
              mostrarMensagem('Muitas tentativas de login. Espere um pouco e tente de novo.', 'aviso');
            } else {
              mostrarMensagem('Matrícula/login curto ou senha incorretos. Se ainda não tem conta, clique em "Criar conta".', 'erro');
            }
            return;
          }
          // Login normal feito: apaga marcas antigas de recuperação de senha.
          localStorage.removeItem('sari_recuperacao_pendente');
          localStorage.removeItem('sari_trocar_senha');
          salvarEmailInstitucional(data.user.email);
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
        if (modoCompletar) {
          mostrarMensagem('Não foi possível concluir o cadastro: ' + (err.message || 'erro desconhecido'), 'erro');
        } else {
          mostrarMensagem('Não foi possível concluir: ' + (err.message || 'erro desconhecido'), 'erro');
        }
      } finally {
        submitBtn.disabled = false;
        submitBtn.textContent = modoCompletar
          ? 'Concluir cadastro e entrar'
          : (modoCadastro ? 'Criar conta e entrar' : 'Acessar');
      }
    });
  }

  // ===== ITEM 3: Esqueceu/alterar senha só com e-mail institucional =====
  const recoveryModal = document.getElementById('recoveryModal');
  const closeModalBtn = document.getElementById('closeModalBtn');
  const recoveryForm = document.getElementById('recoveryForm');
  const recoveryEmailInput = document.getElementById('recoveryEmail');
  const recoverySendBtn = document.getElementById('recoverySendBtn');
  const recoveryCodeForm = document.getElementById('recoveryCodeForm');
  const recoveryCodeInput = document.getElementById('recoveryCode');
  const recoveryVerifyBtn = document.getElementById('recoveryVerifyBtn');
  const recoveryMessage = document.getElementById('recoveryMessage');
  const recoveryNoAccountActions = document.getElementById('recoveryNoAccountActions');
  const recoveryCreateAccountBtn = document.getElementById('recoveryCreateAccountBtn');
  const recoveryGoogleBtn = document.getElementById('recoveryGoogleBtn');
  let emailRecuperacao = '';

  const esconderAcoesSemConta = () => {
    if (recoveryNoAccountActions) recoveryNoAccountActions.style.display = 'none';
  };

  const mostrarMensagemRecuperacao = (texto, tipo) => {
    if (!recoveryMessage) return;
    recoveryMessage.textContent = texto;
    recoveryMessage.className = 'form-message ' + (tipo || 'info');
    recoveryMessage.style.display = 'block';
  };

  if (forgotPasswordLink && recoveryModal) {
    forgotPasswordLink.addEventListener('click', (e) => {
      e.preventDefault();
      // Pré-preenche com o e-mail institucional já usado neste aparelho.
      const emailSalvo = localStorage.getItem('sari_email_institucional') || '';
      if (recoveryEmailInput && emailSalvo) recoveryEmailInput.value = emailSalvo;
      if (recoveryMessage) recoveryMessage.style.display = 'none';
      esconderAcoesSemConta();
      recoveryModal.classList.add('active');
      if (recoveryEmailInput) recoveryEmailInput.focus();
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

    // Sem conta: em vez de só avisar, oferece os dois caminhos de entrada.
    if (recoveryCreateAccountBtn) {
      recoveryCreateAccountBtn.addEventListener('click', () => {
        recoveryModal.classList.remove('active');
        esconderAcoesSemConta();
        if (!modoCadastro && !modoCompletar && toggleModeLink) toggleModeLink.click();
        // A matrícula já vem do e-mail institucional digitado.
        const matricula = extrairMatriculaDoEmail(
          recoveryEmailInput ? recoveryEmailInput.value : '');
        if (matricula && usuarioInput) {
          usuarioInput.value = matricula;
          if (loginCurtoInput) loginCurtoInput.value = gerarMatriculaCurta(matricula);
        }
        if (nomeInput) nomeInput.focus();
      });
    }
    if (recoveryGoogleBtn) {
      recoveryGoogleBtn.addEventListener('click', () => {
        recoveryModal.classList.remove('active');
        esconderAcoesSemConta();
        if (googleBtn) googleBtn.click();
      });
    }

    // Etapa 1: enviar código/link para o e-mail institucional.
    if (recoveryForm) {
      recoveryForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        esconderAcoesSemConta();
        const email = recoveryEmailInput ? recoveryEmailInput.value.trim().toLowerCase() : '';
        if (!ehEmailInstitucional(email)) {
          mostrarMensagemRecuperacao(
            'Digite seu e-mail institucional do IFPI (terminado em ' +
            '@aluno.ifpi.edu.br).', 'erro');
          return;
        }
        if (!window.sariDB) {
          mostrarMensagemRecuperacao(
            'Sem conexão com o banco de dados. Verifique sua internet e tente de novo.', 'erro');
          return;
        }
        localStorage.setItem('sari_email_institucional', email);
        if (recoverySendBtn) {
          recoverySendBtn.disabled = true;
          recoverySendBtn.textContent = 'Enviando...';
        }
        try {
          const { error } = await window.sariDB.auth.signInWithOtp({
            email,
            options: { shouldCreateUser: false }
          });
          if (error) {
            const semConta = /signup|not allowed|user not found|does not exist|no user/i
              .test(error.message || '');
            mostrarMensagemRecuperacao(
              semConta
                ? 'Esse e-mail ainda não tem conta no SARI 2 PRO. Crie sua ' +
                  'conta ou entre com o Google institucional. Conta só com ' +
                  'matrícula não recebe código.'
                : 'Não foi possível enviar agora: ' + (error.message || 'erro desconhecido') +
                  '. Tente de novo em instantes.', 'erro');
            if (semConta && recoveryNoAccountActions) {
              recoveryNoAccountActions.style.display = 'block';
            }
            return;
          }
          emailRecuperacao = email;
          // Se a pessoa abrir o link do e-mail em vez de digitar o código,
          // esta marca faz a página reconhecer a volta e pedir a troca de senha.
          localStorage.setItem('sari_recuperacao_pendente',
            JSON.stringify({ email, ts: Date.now() }));
          if (recoveryCodeForm) recoveryCodeForm.style.display = 'block';
          mostrarMensagemRecuperacao(
            'Enviamos um código temporário para o seu e-mail institucional. ' +
            'Digite o código aqui (ou abra o link do e-mail): ele entra como ' +
            'senha provisória e, logo em seguida, você terá que criar uma ' +
            'senha nova para usar o site.', 'sucesso');
          if (recoverySendBtn) recoverySendBtn.textContent = 'Enviar novamente';
          if (recoveryCodeInput) recoveryCodeInput.focus();
        } catch (err) {
          console.error(err);
          mostrarMensagemRecuperacao(
            'Não foi possível enviar agora. Verifique sua internet e tente de novo.', 'erro');
        } finally {
          if (recoverySendBtn) {
            recoverySendBtn.disabled = false;
            if (recoverySendBtn.textContent === 'Enviando...') {
              recoverySendBtn.textContent = 'Enviar';
            }
          }
        }
      });
    }

    // Etapa 2: entrar com o código recebido e marcar para trocar a senha.
    if (recoveryCodeForm) {
      recoveryCodeForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const token = recoveryCodeInput ? recoveryCodeInput.value.trim() : '';
        if (!emailRecuperacao || !token) return;
        if (!window.sariDB) {
          mostrarMensagemRecuperacao(
            'Sem conexão com o banco de dados. Verifique sua internet e tente de novo.', 'erro');
          return;
        }
        if (recoveryVerifyBtn) {
          recoveryVerifyBtn.disabled = true;
          recoveryVerifyBtn.textContent = 'Verificando...';
        }
        try {
          const { error } = await window.sariDB.auth.verifyOtp({
            email: emailRecuperacao,
            token,
            type: 'email'
          });
          if (error) {
            mostrarMensagemRecuperacao(
              'Código inválido ou expirado. Confira o e-mail institucional ' +
              'e tente de novo, ou peça um novo código.', 'erro');
            return;
          }
          localStorage.setItem('sari_email_institucional', emailRecuperacao);
          localStorage.removeItem('sari_recuperacao_pendente');
          // Código temporário aceito = senha provisória. O dashboard lê
          // esta marca e BLOQUEIA o uso até a pessoa criar a senha dela;
          // a marca só sai depois que a nova senha é salva com sucesso.
          localStorage.setItem('sari_trocar_senha', '1');
          window.location.href = 'dashboard.html';
        } catch (err) {
          console.error(err);
          mostrarMensagemRecuperacao(
            'Não foi possível verificar o código agora. Tente de novo em instantes.', 'erro');
        } finally {
          if (recoveryVerifyBtn) {
            recoveryVerifyBtn.disabled = false;
            recoveryVerifyBtn.textContent = 'Entrar e criar nova senha';
          }
        }
      });
    }
  }
});
