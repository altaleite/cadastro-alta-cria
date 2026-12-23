// Cópia do script do formulário de cadastro (projeto Apps Script "Cadastro Alta CRIA",
// implantação AKfycbyxo…, a mesma URL do ENDPOINT em index.html). Guardado aqui na faxina da
// auditoria do bioma (21/12/2026): antes só existia no Apps Script e numa cópia nos arquivos do projeto.
// No GitHub os e-mails de ALERTAS ficam de exemplo; a versão publicada tem os e-mails reais.
// Os e-mails usam a moldura com as logos: copie também hub/apps-script/EmailCria.gs para este projeto.
// Para atualizar: cole no Apps Script e edite a implantação existente (Nova versão), nunca crie outra.
/**
 * Base Alta CRIA — recebe os cadastros do formulário, grava na planilha
 * com status "pendente" e dispara o alerta por e-mail.
 *
 * Como ligar (passo a passo no chat). Resumo:
 *  1. Crie uma planilha nova no Google Sheets (a "Base Alta CRIA").
 *  2. Cole o ID dela em SHEET_ID abaixo (o trecho entre /d/ e /edit da URL).
 *  3. Em ALERTAS, coloque quem deve receber o aviso de novo cadastro.
 *  4. Publique como app da web (Implantar > Nova implantação > App da Web,
 *     executar como "você", acesso "qualquer pessoa") e copie a URL /exec.
 *  5. Cole essa URL na constante ENDPOINT do formulário.
 *
 *  IMPORTANTE: depois de qualquer edição neste arquivo, é preciso
 *  ir em Implantar > Gerenciar implantações > editar > Versão: "Nova versão"
 *  > Implantar. Salvar aqui no editor NÃO atualiza sozinho a URL /exec.
 */

var CONFIG = {
  SHEET_ID: '1OmAP-jbZnD8_GpUUhXBOZb2T_cCzpS2JXv6BJKzNsKA',
  ABA: 'Base',
  ALERTAS: [
    'fulano@altagenetics.com',
    'fulano@altagenetics.com'
  ],
  ALERTAS_ERRO: [
    'fulano@altagenetics.com',
    'fulano@altagenetics.com'
  ]
};

var CABECALHO = [
  'Nome de faturamento 1','Nome de faturamento 2','Observação','Fazenda','Código',
  'Responsável','Cidade','Estado','E-mail proprietário','Proprietário','Técnico','Leite/Dia',
  'N Vacas','Média/Vaca','Envio de dados','Whats 1','Cargo Whats 1','Número Whats 1',
  'Whats 2','Cargo Whats 2','Número Whats 2','Whats extra','Contato Alta','Distrital',
  'Regional','Entrada','Alta Integra','E-mail Técnico','Divulgação imagem','Ciente das regras',
  'Status','Recebido em','CPF/CNPJ','Aceite privacidade','Versão termos'
];

function doPost(e) {
  var lock = LockService.getScriptLock();
  var conseguiuTrava = lock.tryLock(30000); // espera até 30s pela trava

  if (!conseguiuTrava) {
    var erroTrava = 'Não foi possível obter a trava da planilha em 30s (provavelmente outra edição em andamento).';
    notificarErro(e, erroTrava);
    return resposta({ ok: false, erro: erroTrava });
  }

  try {
    var d = JSON.parse(e.postData.contents);
    var ss = SpreadsheetApp.openById(CONFIG.SHEET_ID);
    var sh = ss.getSheetByName(CONFIG.ABA) || ss.insertSheet(CONFIG.ABA);

    if (sh.getLastRow() === 0) {
      sh.appendRow(CABECALHO);
      sh.getRange(1, 1, 1, CABECALHO.length).setFontWeight('bold');
      sh.setFrozenRows(1);
    }

    // Grava pelo NOME da coluna (cabeçalho da linha 1), não pela posição:
    // assim colunas extras na planilha (ex.: Situação no Programa) nunca são sobrescritas.
    // Coluna que faltar no cabeçalho é criada no fim.
    var cab = sh.getRange(1, 1, 1, sh.getLastColumn()).getDisplayValues()[0];
    CABECALHO.forEach(function (nome) {
      if (cab.indexOf(nome) < 0) {
        sh.getRange(1, cab.length + 1).setValue(nome).setFontWeight('bold');
        cab.push(nome);
      }
    });

    var leite = Number(String(d.leite || '').replace(/\D/g, '')) || '';
    var vacas = Number(String(d.vacas || '').replace(/\D/g, '')) || '';
    var media = (leite && vacas) ? Math.round((leite / vacas) * 10) / 10 : '';

    var carimbo = new Date();
    var valores = {
      'Nome de faturamento 1': d.faturamento1 || '', 'Nome de faturamento 2': d.faturamento2 || '',
      'Fazenda': d.fazenda || '', 'Cidade': d.cidade || '', 'Estado': d.estado || '',
      'E-mail proprietário': d.emailFazenda || '', 'Proprietário': d.proprietario || '',
      'Técnico': d.tecnico || '', 'Leite/Dia': leite, 'N Vacas': vacas, 'Média/Vaca': media,
      'Envio de dados': d.envio || '',
      'Whats 1': d.w1nome || '', 'Cargo Whats 1': d.w1cargo || '', 'Número Whats 1': d.w1tel || '',
      'Whats 2': d.w2nome || '', 'Cargo Whats 2': d.w2cargo || '', 'Número Whats 2': d.w2tel || '',
      'Contato Alta': d.contatoAlta || '', 'E-mail Técnico': d.emailTecnico || '',
      'Divulgação imagem': d.imagem || '', 'Ciente das regras': (d.regras ? 'Sim' : 'Não'),
      'Status': 'pendente', 'Recebido em': carimbo,
      'CPF/CNPJ': d.cpfCnpj || '', 'Aceite privacidade': (d.privacidade ? 'Sim' : 'Não'),
      'Versão termos': d.termosVersao || ''
    };
    var linha = cab.map(function (nome) { return valores.hasOwnProperty(nome) ? valores[nome] : ''; });

    var linhaAntes = sh.getLastRow();
    sh.appendRow(linha);
    SpreadsheetApp.flush(); // força a gravação a se consolidar antes de seguir

    // Verificação pós-escrita: relê a linha que deveria ter sido criada
    var linhaEsperada = linhaAntes + 1;
    var linhaGravada = sh.getRange(linhaEsperada, 1, 1, cab.length).getValues()[0];
    var fazendaGravada = linhaGravada[cab.indexOf('Fazenda')];

    if (sh.getLastRow() !== linhaEsperada || fazendaGravada !== (d.fazenda || '')) {
      var erroGravacao = 'appendRow retornou sem erro, mas a verificação pós-escrita não bateu. ' +
        'Linha esperada: ' + linhaEsperada + '. Última linha real: ' + sh.getLastRow() +
        '. Fazenda esperada: "' + (d.fazenda || '') + '", encontrada: "' + fazendaGravada + '".';
      notificarErro(e, erroGravacao);
      return resposta({ ok: false, erro: erroGravacao });
    }

    enviarAlerta(d);
    return resposta({ ok: true });

  } catch (err) {
    notificarErro(e, String(err));
    return resposta({ ok: false, erro: String(err) });
  } finally {
    lock.releaseLock();
  }
}

function enviarAlerta(d) {
  if (!CONFIG.ALERTAS || !CONFIG.ALERTAS.length) return;
  var assunto = 'Novo cadastro Alta CRIA — ' + (d.fazenda || 'sem nome');
  var corpo =
    'Um novo cadastro entrou como PENDENTE de validação.\n\n' +
    'Fazenda: ' + (d.fazenda || '') + '\n' +
    'CPF/CNPJ: ' + (d.cpfCnpj || '') + '\n' +
    'Cidade/UF: ' + (d.cidade || '') + ' / ' + (d.estado || '') + '\n' +
    'Proprietário: ' + (d.proprietario || '') + '\n' +
    'Responsável técnico: ' + (d.tecnico || '') + '\n' +
    'Envio de dados: ' + (d.envio || '') + '\n\n' +
    'Para aprovar e escolher o técnico, abra a aba Novos do Hub:\n' +
    'https://altaleite.github.io/cadastro-alta-cria/hub/#novos';
  enviarEmailCria_({ to: CONFIG.ALERTAS.join(','), subject: assunto, titulo: 'Novo cadastro esperando aprovação', body: corpo });
}

function notificarErro(e, mensagemErro) {
  try {
    var dadosBrutos = e && e.postData ? e.postData.contents : '(sem postData)';
    enviarEmailCria_({
      to: CONFIG.ALERTAS_ERRO.join(','),
      subject: 'FALHA no cadastro Alta CRIA — dados NÃO foram gravados',
      titulo: 'Falha no cadastro: dados não gravados',
      body:
      'O formulário de cadastro recebeu uma submissão, mas ela NÃO foi gravada na Base.\n\n' +
      'Erro: ' + mensagemErro + '\n\n' +
      'Dados brutos recebidos (guarde isso para lançar manualmente):\n' + dadosBrutos
    });
  } catch (erroNotificacao) {
    // se nem o e-mail de erro sair, não há mais nada a fazer aqui
  }
}

function resposta(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

function doGet(e) {
  if (e && e.parameter && e.parameter.conferencia) return conferenciaResposta_(); // Conferencia.gs
  return ContentService.createTextOutput(
    'Base Alta CRIA — endpoint ativo.\n' +
    'Gravando na planilha: ' + CONFIG.SHEET_ID + '\n' +
    'Versao do codigo: v6 (logos nos e-mails)'
  );
}