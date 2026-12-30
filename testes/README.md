# Testes automáticos do Hub

Conferem o servidor (`hub/apps-script/`) e as telas (`hub/`) com um Google simulado e gente, fazenda e e-mail inventados.
Nada aqui acessa a planilha, o Drive ou o Gmail de verdade, e nenhum e-mail sai.

Rodam sozinhos no GitHub a cada PR e a cada mudança no `main` (`.github/workflows/testes.yml`).

## Rodar no computador

Precisa do Node 22 ou mais novo.

    cd testes
    npm ci
    npx playwright install chromium
    npm test

- `npm run servidor`: só o servidor, em poucos segundos.
- `npm run telas`: só as telas, num navegador de verdade em 1280x600.
- `BASE_TESTE=origin/main npm run servidor`: confere também se cada `.js` ou `.css` que mudou ganhou `?v=` novo.
- `CHROME=/caminho/do/chrome npm run telas`: usa um navegador já instalado.

## O que cada arquivo confere

| Arquivo | Confere |
| --- | --- |
| `servidor/acesso.test.js` | login, sessão e quem pode fazer cada ação |
| `servidor/clientes.test.js` | fichas do CRIA e do Integra, ações, notas |
| `servidor/novo-cliente.test.js` | aprovação em Novos, técnico sugerido, e-mails |
| `servidor/lembretes.test.js` | agenda, liberação e envio dos lembretes |
| `servidor/agenda-rep.test.js` | agenda por e-mail a distritais e regionais |
| `servidor/relatorios-backup.test.js` | relatórios das fazendas, backup, formulário, logos nos e-mails |
| `servidor/conferencia.test.js` | o que o servidor responde à conferência diária com o GitHub |
| `servidor/repositorio.test.js` | nenhum contato pessoal ou segredo no repositório, configurações anotadas, `?v=` |
| `telas/hub.test.js` | cada aba abre sem erro, filtros, fichas, página do relatório |

## Ao mudar o Hub

- **Ação nova no servidor**: diga na tabela de permissões de `servidor/acesso.test.js` quem pode usar. Sem isso o teste falha.
- **Regra que mudou de propósito**: mude o teste no mesmo PR.
- **Dados de teste**: só inventados, com e-mail `@exemplo.test`. Este repositório é público.
- `simulador.js` imita o Google, `hub-de-teste.js` monta a equipe e as fazendas inventadas e `telas/navegador.js` abre a tela sem internet.

## O que não conferem

Se o código colado no Apps Script é igual ao do repositório (isso é conferido todo dia pelo leite-dashs, `tools/conferir_codigo.js`), as permissões da conta Google, os limites de envio do Gmail e os números de venda reais.
