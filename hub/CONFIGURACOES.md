# Configurações do servidor do Hub (Apps Script)

Ficam em **Apps Script do Hub → Configurações do projeto (engrenagem) → Propriedades do script**.
Aqui vão só os nomes e para que servem. Os valores (ids de planilha, chaves) nunca vão ao GitHub:
a cópia fica nos arquivos privados do projeto.

Desde 22/12/2026 o servidor confere essa lista sozinho: se faltar uma obrigatória, o Hub mostra uma faixa
amarela no topo dizendo o que não vai funcionar, e a atualização mensal dos dashs
(leite-dashs `tools/conferir_servidores.py`) não publica. A lista que vale é `CONFIG_HUB_` no `Code.gs`;
mexeu em uma, mexa na outra.

| Propriedade | Obrigatória | Para que serve | Se faltar |
|---|---|---|---|
| `SHEET_ID` | sim | Planilha do Hub (clientes, Integra, ações, notas, prospectos) | O Hub não abre |
| `FOLDER_ID` | sim | Pasta do Drive com anexos, fotos e documentos | Anexos e documentos falham |
| `BASE_ALTA_FONTE` | sim | Endereço e chave da base de vendas da Alta, em JSON `{"url": ".../data/hub/<id>.bin", "k": "..."}`. A chave é a de `hub.clientes` no chaves.json. Depois da primeira troca de chaves (23/12/2026) vale antes a linha `base_alta` da aba `servidor` na planilha da Gestão, que o login dos Dashs grava sozinho; esta propriedade fica de reserva | Busca do Novo cliente e aba Novos clientes do Integra ficam sem lista (foi o que aconteceu em 22/12/2026) |
| `GESTAO_PLANILHA_ID` | sim | Planilha de dados da Gestão do Leite: nomes, e-mails e fotos da Equipe Leite | Pessoas e fotos da equipe não atualizam |
| `ACESSOS_PLANILHA_ID` | sim | Planilha de Acessos dos Dashs: a coluna `hub` decide quem entra | Ninguém novo entra no Hub |
| `SECRET` | não (criada sozinha) | Assinatura das sessões | Criada no primeiro uso; trocar derruba todas as sessões |
| `BACKUP_FOLDER_ID` | não (criada sozinha) | Pasta dos backups diários | Criada no primeiro backup |
| `APROVA_NOVOS` | sim | E-mails de quem aprova cliente novo, liga o e-mail de cliente novo e libera os lembretes (Ana e Rafael), separados por vírgula | Todos os admins conseguem aprovar e liberar lembrete; ninguém liga o e-mail de cliente novo |
| `LEMBRETES_FILA_ID` | não | Planilha da fila de lembretes (criada por `instalarLembretes`) | Os lembretes por e-mail não saem |
| `QUESTIONARIO_URL` | não | Link do questionário online usado no e-mail de julho (só se mudar o endereço) | Vale o endereço do código |
| `NOVO_TESTE_PARA` | não | Reserva: recebe o teste do e-mail de cliente novo quando quem clicou não está em `APROVA_NOVOS` | Sem efeito para Ana e Rafael, que recebem o próprio teste |
| `NOVO_EMAIL_LIGADO`, `GRUPO_CRIA_LINK` | não (gravadas pela aba Novos) | Envio de verdade ligado; link do grupo do WhatsApp | Envio em teste; convite sem link |
| `AGENDA_REP_ENVIO` | não (gravada pela aba Agenda) | Quem mandou por último a agenda aos distritais e regionais, quando e para quantos | O cartão não mostra o último envio |
| `CONFERENCIA_SALVO`, `CONFERENCIA_AVISO` | não (controle interno) | Conferência diária com o GitHub: resumo do código salvo no editor e dia do último aviso | Refeitas sozinhas |
| `BACKUP_ULTIMO`, `AVISADOS`, `ESQUEMA`, `NOTAS_MIGRADAS` | não (controle interno) | Último backup, avisos já mandados, versão das colunas, migração de notas | Refeitas sozinhas |

## Formulário de cadastro (script separado, implantação AKfycbyxo…)

Não usa propriedades: a planilha Cadastros está em `CONFIG.SHEET_ID` dentro de `formulario/apps-script/Code.gs`.

## Como conferir na hora

Abra o endereço do servidor (o de `hub/config.js`) no navegador. A resposta mostra `faltaConfig` (o que falta)
e `baseAltaArquivo` (o arquivo da base de vendas que o servidor usa). Nenhum valor secreto aparece.
