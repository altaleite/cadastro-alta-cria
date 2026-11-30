# Alta CRIA Hub

O Hub é o lugar onde a equipe cadastra clientes, lança reuniões e envios, anexa relatórios e vê o painel por técnico.

- **Tela**: `hub/index.html`, publicada pelo GitHub Pages. Ela não carrega nenhum dado de cliente.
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

## Aviso de cadastro novo

A cada 10 minutos o Hub confere a aba Base. Quando chega cadastro novo, manda um e-mail aos admins ativos com o link da aba Novos. Quem não deve receber vai em `AVISO_NOVOS_EXCLUIR`, no topo do `Code.gs`.

Para ligar, rode a função `instalarAvisos` uma vez no editor do Apps Script e autorize. Na primeira vez ela só marca o que já está pendente, sem mandar e-mail.
