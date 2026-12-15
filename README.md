# SARI 2 PRO

Redesenho do SARI, o sistema de agendamento de almoço dos alunos do IFPI Campus Pedro II, desenvolvido para a disciplina de Projeto Integrador.

## O que é

Sistema web (HTML, CSS e JavaScript puro) com banco de dados real no Supabase, com melhorias levantadas a partir de uma pesquisa com 19 alunos, em que 74% relataram problemas com o sistema atual. As principais dores eram instabilidade, segurança das senhas, uso no celular e bloqueio rígido por faltas.

## Funcionalidades

- Conta individual por aluno: cadastro com nome e matrícula original obrigatória; a matrícula curta é gerada automaticamente (ano de entrada + sigla do curso + dois últimos dígitos) e nunca é digitada nem editada pela pessoa, que só cria a própria senha (Supabase Auth)
- Entrar com o Google institucional (`<campus>.<matrícula>@aluno.ifpi.edu.br`): o cadastro é completado com nome, matrícula e matrícula curta preenchidos a partir do e-mail
- Recuperação de senha com código digitável enviado ao e-mail institucional: o código funciona como senha temporária e a troca por uma senha nova é obrigatória ao entrar. Conta criada só com matrícula não recebe código
- Troca de senha individual, com a senha atual verificada de verdade na troca voluntária
- Agendamento do almoço para a semana toda (segunda a sexta), salvo no banco de dados, com confirmação antes de cancelar
- Horário de reserva: das 15h da véspera (quando o cardápio do dia seguinte é publicado) até as 10h do próprio dia; cada dia trava às 10h (horário de Pedro II/PI), na tela e no banco, sem travar os outros dias
- Comprovante de agendamento com código da reserva (`SARI-XXXXXXXX`), pesquisável pela administração por código ou matrícula; a validação é feita no computador da portaria
- Cardápio da semana (almoço e lanche da manhã) vindo do banco, editável pela administração
- Campo de restrições alimentares salvo no banco, visível para a administração
- Contador de faltas com solicitação de desbloqueio registrada no banco
- Visão do administrador separada da do aluno: métricas reais do dia e da semana, pedidos de desbloqueio, alunos com alergia/intolerância e validação na portaria por matrícula curta ou código da reserva, com hora de entrada e sem baixa dupla
- Tema claro e escuro, layout responsivo para celular

## Segurança

- Cada aluno só acessa os próprios agendamentos, restrições e faltas (Row Level Security no Supabase).
- O cardápio só pode ser editado por quem tem papel de administrador.
- Sem conseguir conferir a reserva no banco, a portaria não valida ninguém.
- A chave usada no site é a chave pública (publishable) do Supabase, feita para ficar no front-end. A chave secreta nunca vai para o código.

## Como usar

Abra o site publicado ou baixe todos os arquivos e abra o `index.html` no navegador. Os arquivos precisam estar todos na mesma pasta, incluindo o `logo.png` e o `supabase.js`.

- **Aluno:** clique em "Ainda não tem conta? Criar conta", cadastre nome, matrícula e senha (mínimo 6 caracteres) — ou entre com o Google institucional. Depois é só entrar com a matrícula (original ou curta) e a senha.
- **Administrador:** conta com matrícula `ADMIN`, promovida a administradora no banco de dados.

## Arquivos

- `index.html`, `login.css`, `auth.js` — tela de login e cadastro
- `dashboard.html`, `dashboard.css`, `dashboard.js` — painel do aluno e do administrador
- `admin.html` — validação de almoço na portaria
- `supabase.js` — conexão com o banco de dados
- `termos.html`, `privacidade.html` — páginas legais
- `logo.png` — logo do projeto
