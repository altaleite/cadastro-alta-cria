# Alta CRIA Hub

O Hub é o lugar onde a equipe cadastra clientes, lança reuniões e envios, anexa relatórios e vê o painel por técnico.

- **Tela**: `hub/index.html`, publicada pelo GitHub Pages. Ela não carrega nenhum dado de cliente.
  Desde 22/12/2026 a tela fica em vários arquivos: `hub/index.html` (só o HTML), `hub/hub.css` (visual) e `hub/js/`
  (base, app, telas, painel-carteira, coletas, ficha, pessoas, prospectos, listas, acao-rapida e, por último, inicio). Os arquivos de `hub/js/` dividem as
  mesmas variáveis e carregam nessa ordem; o que roda ao abrir fica em `inicio.js`. Ao mudar um deles, troque o
  `?v=` das linhas `<script>`/`<link>` do `index.html` para o navegador não usar a cópia velha.
- **Servidor**: `hub/apps-script/Code.gs`, em Google Apps Script. O login segue o modelo da Plataforma Azul: um código de 6 dígitos chega no e-mail, e só entra quem está ativo na lista da equipe.
- **Dados**: ficam numa planilha e numa pasta do Drive privadas da conta que publica o script. Ninguém da equipe edita essa planilha. Tudo passa pelo Hub.

## Ativação (uma vez)

1. Abra [script.google.com](https://script.google.com) com a conta Google da Alta CRIA (a mesma da Plataforma Azul) e clique em **Novo projeto**. Dê o nome `Alta CRIA Hub`.
2. Apague o conteúdo do `Código.gs` e cole o `Code.gs`. Use a versão com a lista da equipe já preenchida, enviada nos arquivos do projeto.
3. No menu de funções, escolha `setup` e clique em **Executar**. Autorize o acesso. A planilha "Alta CRIA Hub — Base" e a pasta "Alta CRIA Hub — Anexos" serão criadas no seu Drive.
4. Clique em **Implantar > Nova implantação**. No tipo, escolha **App da Web**. Em "Executar como", escolha **Eu**. Em "Quem pode acessar", escolha **Qualquer pessoa**. Depois clique em **Implantar**.
5. Copie a URL que termina em `/exec` e coloque em `hub/config.js`.
6. Entre no Hub como admin, vá em **Importar** e envie o `clientes_import.csv`.

"Qualquer pessoa" só quer dizer que a URL responde. Toda chamada, menos o pedido de código, exige um token assinado e um e-mail ativo na lista.

## Atualizar o servidor

Para atualizar, cole o novo `Code.gs` e vá em **Implantar > Gerenciar implantações**. Edite a implantação, escolha **Nova versão** e clique em **Implantar**. A URL continua a mesma.

## Testes automáticos

Cada PR roda sozinho os testes de `testes/`, com Google simulado e dados inventados. Antes de publicar, confira se passaram. Como rodar e o que mudar junto: `testes/README.md`.

## Aviso de cadastro novo

A cada 10 minutos o Hub confere a aba Base. Quando chega cadastro novo, manda um e-mail aos admins ativos com o link da aba Novos. Quem não deve receber vai em `AVISO_NOVOS_EXCLUIR`, no topo do `Code.gs`.

Para ligar, rode a função `instalarAvisos` uma vez no editor do Apps Script e autorize. Na primeira vez ela só marca o que já está pendente, sem mandar e-mail.

## Cliente novo (22/12/2026)

`hub/js/novo-cliente.js` e `hub/apps-script/NovoCliente.gs` (arquivo a mais no projeto do Apps Script, como o `Backup`).

- **Técnico sugerido** (aba Novos): média da distância às 3 fazendas mais próximas da carteira (70%, com 30% da cidade da pessoa na Equipe Leite, quando preenchida) + 1 km por cliente. Só entra quem tem 3 ou mais clientes ativos no CRIA. Vale o técnico escolhido na aprovação. Coordenadas em `municipios-geo.json` (centro de cada município, malha do IBGE).
- **E-mail** a técnico, distrital e regional ao aprovar. Fica em teste (só para `NOVO_TESTE_PARA`) até essa pessoa ligar na aba Novos. O resultado fica em `dados.avisoNovo` do cliente; contatos na aba `Representantes` da planilha do Hub. Regional que fechou fica nessa aba com papel `Fechada`, e o Hub usa a regional que ficou com os clientes.
- **Ações prioritárias** do cliente novo valem para quem tem `dados.novoCliente` (aprovado a partir desta versão).

## Busca de clientes no Novo cliente

Ao clicar em **Novo cliente**, a ficha abre com a caixa **Buscar cliente**. Enquanto a pessoa digita, aparecem os clientes do Hub (marcados "já no Hub") e todos os clientes da Alta com venda de 2025 em diante. Ao escolher um nome da Alta, a ficha já vem com titular, CPF/CNPJ, município, UF e regional, e o distrital, gerente regional, vendedor, perfil e última compra ficam guardados em `dados`. Se o nome já está no Hub, o botão **Abrir ficha** leva à ficha existente.

A busca da aba **Clientes** também mostra, embaixo da lista, os clientes da Alta que ainda não estão no Hub, com o botão **+ Cadastrar**.

A lista sai sozinha na atualização mensal dos dashs (repo `leite-dashs`: `tools/base_clientes_hub.py` gera o CSV e o `gerar.py` publica em `data/hub/<id>.bin`, criptografado). O Hub baixa esse arquivo e pede a chave ao servidor, que só a entrega a quem fez login. O endereço e a chave ficam em `BASE_ALTA_FONTE`, no `Code.gs` (a cópia preenchida está nos arquivos do projeto; no GitHub vai vazia). Ninguém precisa importar nada.

## Backup automático

O `hub/apps-script/Backup.gs` fica no mesmo projeto do Apps Script do Hub, como um arquivo a mais (no editor: **+** ao lado de "Arquivos" > **Script** > `Backup`). Todo dia, por volta das 3h, ele:

- copia a planilha do Hub e a planilha Cadastros (formulário) para a pasta **Alta CRIA Hub — Backups (privado)** no Drive da conta dona do script;
- copia para `anexos/` os anexos e documentos novos do Hub, então um arquivo apagado no Hub continua guardado;
- guarda uma cópia por dia dos últimos 30 dias e a do dia 1 de cada mês por 12 meses;
- manda e-mail para quem está em `ACESSO_DONO` (no `Code.gs`) se der erro.

Para ligar, rode `instalarBackup` uma vez no editor (cria o gatilho e já faz o primeiro backup). `statusBackup` mostra o último backup e o link da pasta. Não precisa de nova implantação, porque o gatilho roda direto no projeto.

## Agenda e ações prioritárias (22/12/2026)

- **Agenda** (`js/agenda.js`, servidor `apps-script/Agenda.gs`): as etapas do ano (coletas, questionário, tá-on geral e VIP, datas por técnico) ficam na aba Coletas da planilha, coluna `agenda`. Rafael e Ana editam pela aba Agenda. As datas de 2027 entram sozinhas na primeira chamada depois de publicar.
- **Ações prioritárias** (`js/prioridades.js`): quadro único no Meu dia e na ficha. Cada assunto registra a sua fonte com `Prio.fonte(...)`; o formato está no topo do arquivo. O "Feito" fica na aba Prioridades.
- **Reunião agendada**: ação com `detalhes.situacao = 'agendada'`; não conta como contato até virar `realizada` (ação `atualizar_acao`).
- `Agenda.gs` é um arquivo separado no mesmo projeto do Apps Script, como o `Backup.gs`.

## Agenda para distritais e regionais (30/12/2026)

- Cartão na aba Agenda (`js/agenda-rep.js`, servidor `apps-script/Agenda.gs`, funções `agendaRep…`). O e-mail é montado com as datas da aba Agenda, inclusive as de VIP: uso interno, nunca para clientes.
- Vai para quem está como Distrital ou Regional na aba `Representantes`, um e-mail por pessoa, pela mesma fila dos lembretes (conta altacriabr, etapa `agenda-rep`).
- Só Ana e Rafael enviam. Quem já recebeu a mesma agenda não recebe de novo; se as datas mudarem, dá para enviar a atualizada a todos.

## Lembretes de coleta e do questionário (e-mail e WhatsApp)

- Datas: aba **Agenda** (`Agenda.gs`). Nada de data fica no código dos lembretes.
- `hub/apps-script/LembretesColeta.gs` (projeto do Hub): de hora em hora (8h às 18h) monta a lista de quem ainda não enviou e põe na planilha "Alta CRIA — Fila de lembretes". Quem envia os dados sai da lista. Para ligar, rode `instalarLembretes` uma vez.
- `hub/apps-script/LembretesEnvio.gs` + `LembretesEnvio.json` (projeto **próprio, dentro da conta altacriabr@gmail.com**): a cada 10 minutos envia o que está na fila. Preencha `FILA_ID`, cole o `.json` no `appsscript.json` e rode `ligar`. Se o Google barrar por limite diário, o resto sai sozinho na rodada seguinte.
- Nada sai para cliente sem Rafael ou Ana clicar em **Liberar** no cartão "Lembretes de coleta" da aba Agenda (por etapa). O teste vai só para quem clicou.
- `hub/js/lembretes.js`: mensagem pronta do WhatsApp (ficha e quadro de prioridades) e o cartão acima, com o botão "Grupo do WhatsApp" (uma mensagem para o grupo do Alta CRIA; quem clica escolhe o grupo e envia). DairyComp não entra na cobrança: a equipe coleta direto.
