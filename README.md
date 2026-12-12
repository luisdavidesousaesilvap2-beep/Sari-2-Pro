# SARI 2 PRO

Redesenho do SARI, o sistema de agendamento de almoço dos alunos do IFPI, desenvolvido para a disciplina de Projeto Integrador.

## O que é

Sistema web (HTML, CSS e JavaScript puro) com banco de dados real no Supabase, com melhorias levantadas a partir de uma pesquisa com 19 alunos, em que 74% relataram problemas com o sistema atual. As principais dores eram instabilidade, segurança das senhas, uso no celular e bloqueio rígido por faltas.

## Funcionalidades

- Conta individual por aluno: cadastro com nome, matrícula e senha própria (Supabase Auth)
- Agendamento do almoço para a semana toda (segunda a sexta), salvo no banco de dados
- Comprovante de agendamento com código, opção de imprimir e enviar no WhatsApp
- Troca de senha individual por aluno
- Cartão digital do aluno com código de barras
- Campo de restrições alimentares salvo no banco
- Contador de faltas com solicitação de desbloqueio
- Status do sistema (horário de abertura dos agendamentos)
- Tema claro e escuro
- Painel administrativo com agendamentos reais do dia e validação na portaria com hora de entrada

## Segurança

- Cada aluno só acessa os próprios agendamentos, restrições e faltas (Row Level Security no Supabase).
- O cardápio só pode ser editado por quem tem papel de administrador.
- A chave usada no site é a chave pública (publishable) do Supabase, feita para ficar no front-end. A chave secreta nunca vai para o código.

## Como usar

Abra o site publicado ou baixe todos os arquivos e abra o `index.html` no navegador. Os arquivos precisam estar todos na mesma pasta, incluindo o `logo.png` e o `supabase.js`.

- **Aluno:** clique em "Ainda não tem conta? Criar conta", cadastre nome, matrícula e senha (mínimo 6 caracteres). Depois é só entrar com matrícula e senha.
- **Administrador:** conta com matrícula `ADMIN`, promovida a administradora no banco de dados.

## Arquivos

- `index.html`, `login.css`, `auth.js` — tela de login e cadastro
- `dashboard.html`, `dashboard.css`, `dashboard.js` — painel do aluno e do administrador
- `admin.html` — validação de almoço na portaria
- `supabase.js` — conexão com o banco de dados
- `termos.html`, `privacidade.html` — páginas legais
- `logo.png` — logo do projeto
