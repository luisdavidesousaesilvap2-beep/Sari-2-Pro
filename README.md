# SARI 2 PRO

Redesenho do SARI, o sistema de agendamento de almoço dos alunos do IFPI, desenvolvido para a disciplina de Projeto Integrador.

## O que é

Protótipo front-end (HTML, CSS e JavaScript puro) com melhorias levantadas a partir de uma pesquisa com 19 alunos, em que 74% relataram problemas com o sistema atual. As principais dores eram instabilidade, segurança das senhas, uso no celular e bloqueio rígido por faltas.

## Funcionalidades

- Agendamento do almoço para a semana toda (segunda a sexta)
- Comprovante de agendamento com código, opção de imprimir e enviar no WhatsApp
- Troca de senha individual por aluno
- Cartão digital do aluno com código de barras
- Campo de restrições alimentares
- Contador de faltas com solicitação de desbloqueio
- Status do sistema (horário de abertura dos agendamentos)
- Tema claro e escuro
- Painel administrativo e validação na portaria

## Como rodar

Baixe todos os arquivos e abra o `index.html` no navegador. Os arquivos precisam estar todos na mesma pasta, incluindo o `logo.png`.

Para entrar como administrador, use o usuário `ADMIN` ou acesse `index.html?admin=true`.

## Arquivos

- `index.html`, `login.css`, `auth.js` — tela de login
- `dashboard.html`, `dashboard.css`, `dashboard.js` — painel do aluno e do administrador
- `admin.html` — validação de almoço na portaria
- `termos.html`, `privacidade.html` — páginas legais
- `logo.png` — logo do projeto
