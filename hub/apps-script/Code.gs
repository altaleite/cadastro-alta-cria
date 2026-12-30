/**
 * ALTA CRIA HUB — servidor (Google Apps Script)
 * ---------------------------------------------
 * Mesmo modelo da Plataforma Azul: login por código de 6 dígitos enviado ao
 * e-mail, e só entra quem está na aba "Equipe" com ativo = SIM.
 *
 * Os dados ficam numa planilha e numa pasta do Drive PRIVADAS da conta que
 * publica este script. O HTML do Hub (GitHub Pages) não carrega nenhum dado:
 * tudo passa por aqui, e toda chamada confere o token e a lista da equipe.
 *
 * Ativação (uma vez):
 *   1. Cole este arquivo num projeto novo em script.google.com
 *   2. Preencha SEED_EQUIPE (ou use a versão já preenchida enviada no projeto)
 *   3. Rode a função setup() e autorize
 *   4. Implantar > Nova implantação > App da Web
 *      Executar como: Eu  ·  Quem pode acessar: Qualquer pessoa
 *   5. Copie a URL /exec para hub/config.js
 */

// Primeiros acessos. Depois disso a lista é mantida pela tela "Equipe" do Hub.
// Formato: ['email', 'Nome', 'admin' | 'equipe']
var SEED_EQUIPE = [
  // ['fulano@altagenetics.com', 'Fulano de Tal', 'admin'],
];

var APP_NAME = 'Alta CRIA Hub';
var HUB_URL = 'https://altaleite.github.io/cadastro-alta-cria/hub/';

// Admins que NÃO recebem o aviso de cadastro novo (e-mails em minúsculas).
var AVISO_NOVOS_EXCLUIR = [
  // 'fulano@altagenetics.com',
];
var AVISO_MINUTOS = 10; // de quanto em quanto tempo o Hub confere se chegou cadastro novo

// Planilha que recebe o formulário de cadastro (lida de forma privada pelo Hub).
var CADASTROS_SHEET_ID = '1OmAP-jbZnD8_GpUUhXBOZb2T_cCzpS2JXv6BJKzNsKA';
var CADASTROS_ABA_BASE = 'Base';        // onde o formulário grava
var CADASTROS_GID_PAINEL = 1557689512;  // aba que alimenta o painel do programa
var SESSION_DAYS = 30;
// Login único (prioridade 5, Fael 17/12/2026): quem já entrou nos Dashs Leite entra no Hub sem novo código.
// O Hub pergunta ao servidor de login dos Dashs se a sessão é válida; a lista da Equipe do Hub continua valendo.
var LOGIN_DASHS_URL = 'https://script.google.com/macros/s/AKfycbz3AFkhkV-6zqH6Z9mn8LjglCoDiAxBHgOdRBYc5-hhJyJYOVJD4wC2QI8bn-JHgwgF/exec';
var CODE_MINUTES = 10;
var MAX_CODE_REQUESTS = 5;       // por e-mail, a cada 15 min
var MAX_CODE_ATTEMPTS = 5;       // tentativas de digitar o código
var MAX_FILE_MB = 10;

// Quem vê o quê (e-mails em minúsculas). No GitHub ficam vazios; a cópia com os e-mails
// fica nos arquivos do projeto. Lista vazia = vale para todos os admins (comportamento antigo).
// ACESSO_TODOS: aprovam a aba Novos, mudam técnico/situação e cuidam dos prospectos de todos.
// ACESSO_DONO: únicos que veem o Painel da equipe e a aba Equipe.
// Hub aberto (Fael, 21/12/2026): no Hub todo membro vê e registra ação em TODOS os clientes (Alta CRIA e
// Alta Integra), com filtro por técnico. Os dashs comerciais seguem cortados por carteira (regra de 02/12).
var ACESSO_TODOS = [];
var ACESSO_DONO = [];

// Planilha Cadastros, aba "Respostas_26": controle do questionário online (última resposta por código).
var QUESTIONARIO_GID = 86808134;

// Tipos de ação na ordem em que aparecem no "Registrar ação" (14/12/2026).
var TIPOS_ACAO = [
  'Visita presencial',
  'Reunião Alta CRIA tá-on',
  'Reunião de Apresentação do Programa', // 22/12/2026: todo cliente novo, feita pela Ana (NovoCliente.gs)
  'Relatório individual enviado',
  'Questionário respondido',
  'Outras ações'
];
// Nomes antigos continuam valendo: são lidos com o nome novo. Coleta e Contato saíram da lista,
// mas o que já foi lançado com eles continua na linha do tempo.
var TIPOS_LEGADO = {
  'Reunião Alta CRIA TÁ ON': 'Reunião Alta CRIA tá-on',
  'Visita': 'Visita presencial',
  'Outro': 'Outras ações'
};
var MAX_DOC_MB = 20;

var SHEETS = {
  Equipe: ['email', 'nome', 'perfil', 'ativo', 'criadoEm', 'foto'],
  Clientes: ['id', 'cliente', 'fazenda', 'municipio', 'estado', 'regional', 'tecnico', 'tecnicoEmail',
    'status', 'vip', 'altaIntegra', 'vacasLact', 'leiteDia', 'contato1', 'tel1', 'cargo1', 'contato2',
    'tel2', 'cargo2', 'email', 'cpfCnpj', 'entrada', 'saidaEm', 'motivoSaida', 'obs', 'notas', 'dados',
    'atualizadoEm', 'atualizadoPor', 'contatos'],
  Acoes: ['id', 'data', 'clienteId', 'tipo', 'ciclo', 'participantes', 'resumo', 'anexos', 'autorEmail',
    'autorNome', 'criadoEm', 'excluido', 'detalhes'],
  // Uma linha = um card de nota na ficha do cliente. origem: hub | trello | observacao | notas antigas
  Notas: ['id', 'clienteId', 'data', 'texto', 'autorEmail', 'autorNome', 'origem', 'criadoEm', 'excluido', 'anexos'],
  // status: aberto | formulario (link do formulário enviado) | sem_interesse | convertido
  Prospectos: ['id', 'nome', 'fazenda', 'telefone', 'municipio', 'estado', 'regional', 'distrital', 'cpfCnpj',
    'origem', 'tecnico', 'tecnicoEmail', 'status', 'motivo', 'obs', 'statusEm', 'criadoEm', 'criadoPor',
    'atualizadoEm', 'atualizadoPor'],
  Documentos: ['id', 'nome', 'descricao', 'fileId', 'arquivo', 'mime', 'tamanho', 'criadoEm', 'criadoPor', 'excluido'],
  Log: ['quando', 'email', 'acao', 'detalhe'],
  // Alta Integra no Hub (prioridade 4 da auditoria, Fael 17/12/2026): um cliente por linha, id INT-n.
  // stake = stakeholding (JSON, sem as fotos); fotos ficam na aba IntegraFotos (uma por célula, limite de 50 mil caracteres).
  Integra: ['id', 'cliente', 'categoria', 'municipio', 'estado', 'regional', 'distrital', 'tecnico', 'tecnicoEmail', 'status',
    'vacasLact', 'vacasProj', 'contato1', 'tel1', 'cargo1', 'contato2', 'tel2', 'cargo2', 'compraContato', 'compraTel',
    'refAlta', 'refTel', 'altaCria', 'advGenetica', 'software', 'monitoramento', 'obs', 'logo', 'stake', 'dados',
    'saidaEm', 'motivoSaida', 'atualizadoEm', 'atualizadoPor', 'criaId'],
  IntegraFotos: ['clienteId', 'pessoaId', 'foto', 'atualizadoEm'],
  // Coletas de dados do Alta CRIA (22/12/2026): criadas por ACESSO_TODOS quando a data é definida. O recebimento de cada
  // fazenda fica em Clientes.dados.coletas = { idDaColeta: { s: 'ok|na|falta', em, por } }.
  // tipo (coleta | questionario), publico (todos | vip) e agenda (JSON com as outras datas): ver Agenda.gs.
  Coletas: ['id', 'nome', 'data', 'criadoEm', 'criadoPor', 'atualizadoEm', 'atualizadoPor', 'excluido', 'tipo', 'publico', 'agenda'],
  // Ações prioritárias marcadas como feitas (Agenda.gs).
  Prioridades: ['chave', 'clienteId', 'feitoEm', 'feitoPor', 'excluido'],
  // Relatórios das fazendas (Relatorios.gs, 22/12/2026)
  Relatorios: ['id', 'etapaId', 'clienteId', 'arquivo', 'fileId', 'tamanho', 'hash', 'token', 'expiraEm', 'como', 'criadoEm', 'criadoPor',
    'trocadoEm', 'enviadoEm', 'enviadoPor', 'enviadoPara', 'acaoId', 'abertoEm', 'aberturas', 'excluido']
};
// Campos do Integra que a ficha do Hub grava. Técnico (fora de ACESSO_TODOS) não muda técnico nem situação.
// Distrital e regional: qualquer um da equipe, escolhidos na lista em cascata (Fael, 23/12/2026, igual ao CRIA).
var INTEGRA_EDITAVEIS = ['cliente', 'categoria', 'municipio', 'estado', 'regional', 'distrital', 'vacasLact', 'vacasProj', 'contato1', 'tel1', 'cargo1',
  'contato2', 'tel2', 'cargo2', 'compraContato', 'compraTel', 'refAlta', 'refTel', 'altaCria', 'advGenetica', 'software',
  'monitoramento', 'obs', 'criaId'];
var INTEGRA_GESTAO = ['tecnico', 'tecnicoEmail', 'status', 'saidaEm', 'motivoSaida'];
var INTEGRA_STATUS = ['ativo', 'saida', 'prospecto', 'sem_interesse', 'excluido'];

// Campos do cliente que a equipe pode editar pela ficha.
var CLIENTE_EDITAVEIS = ['cliente', 'fazenda', 'municipio', 'estado', 'regional', 'tecnico', 'tecnicoEmail',
  'vip', 'altaIntegra', 'vacasLact', 'leiteDia', 'contato1', 'tel1', 'cargo1', 'contato2', 'tel2', 'cargo2',
  'email', 'cpfCnpj', 'entrada', 'obs', 'notas', 'contatos'];
// Chaves de "dados" que a ficha pode gravar ao ligar o titular à base de vendas da Alta.
var DADOS_BASE = ['distrital', 'gerReg', 'vendedor', 'perfil', 'ultCompra', 'origem'];

/* ======================= SETUP ======================= */

function setup() {
  var props = PropertiesService.getScriptProperties();
  if (!props.getProperty('SECRET')) {
    props.setProperty('SECRET', Utilities.getUuid() + Utilities.getUuid());
  }
  var ssId = props.getProperty('SHEET_ID');
  var ss = ssId ? SpreadsheetApp.openById(ssId) : SpreadsheetApp.create(APP_NAME + ' — Base (não editar à mão)');
  props.setProperty('SHEET_ID', ss.getId());
  Object.keys(SHEETS).forEach(function (name) {
    var sh = ss.getSheetByName(name) || ss.insertSheet(name);
    var cols = SHEETS[name];
    sh.getRange(1, 1, 1, cols.length).setValues([cols]).setFontWeight('bold');
    sh.setFrozenRows(1);
    sh.getRange(1, 1, sh.getMaxRows(), cols.length).setNumberFormat('@'); // tudo como texto: evita o Sheets "corrigir" datas e códigos
  });
  var def = ss.getSheetByName('Sheet1') || ss.getSheetByName('Página1');
  if (def && ss.getSheets().length > 1) ss.deleteSheet(def);

  var folderId = props.getProperty('FOLDER_ID');
  if (!folderId) {
    folderId = DriveApp.createFolder(APP_NAME + ' — Anexos (privado)').getId();
    props.setProperty('FOLDER_ID', folderId);
  }

  var eq = ss.getSheetByName('Equipe');
  var existing = readRows_('Equipe').map(function (r) { return r.email; });
  SEED_EQUIPE.forEach(function (s) {
    var em = String(s[0]).trim().toLowerCase();
    if (existing.indexOf(em) < 0) eq.appendRow([em, s[1], s[2] || 'equipe', 'SIM', nowIso_()]);
  });
  Logger.log('Planilha: ' + ss.getUrl());
  Logger.log('Pasta de anexos: ' + DriveApp.getFolderById(folderId).getUrl());
  instalarAvisos();
  Logger.log('Pronto. Agora: Implantar > Nova implantação > App da Web.');
}

/* ======================= AVISO DE CADASTRO NOVO ======================= */

// Rode uma vez (ou rode o setup de novo). Cria o gatilho que confere a aba Base a cada AVISO_MINUTOS.
function instalarAvisos() {
  ScriptApp.getProjectTriggers().forEach(function (t) {
    if (t.getHandlerFunction() === 'verificarCadastros') ScriptApp.deleteTrigger(t);
  });
  ScriptApp.newTrigger('verificarCadastros').timeBased().everyMinutes(AVISO_MINUTOS).create();
  verificarCadastros(); // na primeira vez só marca o que já está pendente, sem mandar e-mail
  Logger.log('Aviso de cadastro novo ligado (a cada ' + AVISO_MINUTOS + ' min).');
}

function destinatariosAviso_() {
  var fora = AVISO_NOVOS_EXCLUIR.map(function (e) { return String(e).trim().toLowerCase(); });
  return readRows_('Equipe').filter(function (r) {
    var em = String(r.email || '').trim().toLowerCase();
    var at = String(r.ativo || '').toUpperCase();
    return em && r.perfil === 'admin' && at !== 'NAO' && at !== 'NÃO' && fora.indexOf(em) < 0;
  }).map(function (r) { return String(r.email).trim().toLowerCase(); });
}

// Chamado pelo gatilho. Manda um e-mail aos admins com os cadastros que chegaram desde a última conferência.
function verificarCadastros() {
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(20000)) return;
  try {
    var props = PropertiesService.getScriptProperties();
    var raw = props.getProperty('AVISADOS');
    var avisados = raw ? JSON.parse(raw) : null;
    var pend = candidatos_();
    var novos = avisados ? pend.filter(function (c) { return avisados.indexOf(c.chave) < 0; }) : [];
    if (novos.length) {
      var para = destinatariosAviso_();
      if (para.length) {
        var linhas = novos.map(function (c) {
          var r = c.campos;
          var onde = [r['Cidade'], r['Estado']].filter(String).join('/');
          return '• ' + (r['Fazenda'] || '(sem nome da fazenda)') + ' — ' + (r['Nome de faturamento 1'] || '') + (onde ? ' (' + onde + ')' : '');
        });
        var assunto = APP_NAME + ': ' + (novos.length === 1 ? 'novo cadastro — ' + (novos[0].campos['Fazenda'] || novos[0].campos['Nome de faturamento 1'])
          : novos.length + ' novos cadastros');
        enviarEmailCria_({
          to: para.join(','),
          subject: assunto,
          titulo: novos.length === 1 ? 'Novo cadastro no formulário' : novos.length + ' novos cadastros no formulário',
          body: 'Chegou cadastro novo pelo formulário do Alta CRIA Leite:\n\n' + linhas.join('\n') +
            '\n\nPara aprovar e escolher o técnico, abra a aba Novos do Hub:\n' + HUB_URL + '#novos\n\n' +
            'Hoje há ' + pend.length + ' cadastro(s) esperando aprovação.',
          name: APP_NAME
        });
        log_('sistema', 'aviso_cadastro', novos.length + ' novo(s) para ' + para.join(','));
      }
    }
    // Guarda só as chaves que ainda estão pendentes: aprovados e recusados saem da lista sozinhos.
    props.setProperty('AVISADOS', JSON.stringify(pend.map(function (c) { return c.chave; })));
  } finally {
    lock.releaseLock();
  }
}

/* ======================= HTTP ======================= */

function doGet(e) {
  if (e && e.parameter && e.parameter.conferencia) return conferenciaResposta_(conferenciaHub_()); // Conferencia.gs
  // Conferência pública: só os NOMES das configurações que faltam (nunca valores). Usada pelo aviso do Hub e pela
  // conferência da atualização mensal (leite-dashs tools/conferir_servidores.py).
  var f = baseAltaFonte_();
  return json_({ ok: true, app: APP_NAME, faltaConfig: configFaltando_(),
    baseAltaArquivo: String(f.url || '').split('/').pop().replace(/\.bin.*$/, '') });
}

/* ===== Configurações do servidor (Script Properties) =====
 * 22/12/2026: a aba Novos clientes do Integra ficou fora porque faltava BASE_ALTA_FONTE, sem aviso nenhum.
 * Toda propriedade que o Hub precisa fica listada aqui e em hub/CONFIGURACOES.md. Se faltar uma obrigatória,
 * o Hub mostra uma faixa amarela dizendo o que não vai funcionar. [nome, para que serve, obrigatória] */
var CONFIG_HUB_ = [
  ['SHEET_ID', 'planilha do Hub (clientes, ações, notas)', true],
  ['FOLDER_ID', 'pasta de anexos e documentos no Drive', true],
  ['BASE_ALTA_FONTE', 'base de vendas da Alta (busca do Novo cliente e aba Novos clientes do Integra)', true],
  ['GESTAO_PLANILHA_ID', 'Equipe Leite (nomes, e-mails e fotos da equipe)', true],
  ['ACESSOS_PLANILHA_ID', 'planilha de Acessos dos Dashs (quem entra no Hub)', true],
  ['APROVA_NOVOS', 'quem aprova cliente novo e libera os e-mails: endereços da Ana e do Rafael, separados por vírgula', true],
  ['SECRET', 'assinatura das sessões (criada sozinha)', false],
  ['BACKUP_FOLDER_ID', 'pasta dos backups (criada sozinha no 1º backup)', false]
];
function configFaltando_() {
  var p = PropertiesService.getScriptProperties().getProperties();
  return CONFIG_HUB_.filter(function (c) {
    if (!c[2] || p[c[0]]) return false;
    return !(c[0] === 'BASE_ALTA_FONTE' && BASE_ALTA_FONTE.url && BASE_ALTA_FONTE.k);
  }).map(function (c) { return { nome: c[0], para: c[1] }; });
}

function doPost(e) {
  var req;
  try { req = JSON.parse(e.postData.contents); } catch (err) { return json_({ ok: false, error: 'pedido inválido' }); }
  try {
    var a = req.action;
    if (a === 'request_code') return json_(requestCode_(req.email));
    if (a === 'verify_code') return json_(verifyCode_(req.email, req.code));
    if (a === 'relatorio_abrir') return json_(abrirRelatorioPublico_(req.t)); // página do cliente, sem login
    if (a === 'entrar_portal') return json_(entrarPortal_(req.email, req.ptoken, req.pexpires));

    var user = auth_(req.token);
    if (!user) return json_({ ok: false, error: 'sessao', message: 'Sessão expirada ou acesso removido. Entre de novo.' });

    garantirEsquema_();
    switch (a) {
      case 'bootstrap': return json_(bootstrap_(user));
      case 'save_cliente': return json_(saveCliente_(user, req.cliente));
      case 'add_acao': return json_(addAcao_(user, req.acao));
      case 'delete_acao': return json_(deleteAcao_(user, req.id));
      case 'upload_anexo': return json_(uploadAnexo_(user, req));
      case 'get_anexo': return json_(getAnexo_(user, req.fileId));
      case 'add_nota': return json_(addNota_(user, req.nota));
      case 'delete_nota': return json_(deleteNota_(user, req.id));
      case 'save_prospecto': return json_(saveProspecto_(user, req.prospecto));
      case 'upload_documento': return json_(todosOnly_(user) || uploadDocumento_(user, req));
      case 'delete_documento': return json_(todosOnly_(user) || deleteDocumento_(user, req.id));
      case 'save_coleta': return json_(todosOnly_(user) || saveColeta_(user, req.coleta));
      case 'prio_feita': return json_(prioFeita_(user, req));
      case 'atualizar_acao': return json_(atualizarAcao_(user, req));
      case 'marcar_coleta': return json_(marcarColeta_(user, req));
      case 'subir_relatorio': return json_(todosOnly_(user) || subirRelatorio_(user, req));
      case 'excluir_relatorio': return json_(todosOnly_(user) || excluirRelatorio_(user, req.id));
      case 'relatorio_enviado': return json_(relatorioEnviado_(user, req));
      case 'relatorio_desfazer': return json_(relatorioDesfazer_(user, req.id));
      case 'renovar_relatorio': return json_(renovarRelatorio_(user, req.id));
      // Lembretes de coleta por e-mail: arquivo LembretesColeta.gs
      case 'lembretes_painel': return json_(todosOnly_(user) || lembretesPainel_());
      case 'lembrete_liberar': return json_(aprovaOnly_(user, 'liberam ou pausam os lembretes') || lembreteLiberar_(user, req));
      case 'lembrete_teste': return json_(todosOnly_(user) || lembreteTeste_(user, req));
      // Agenda do ano por e-mail a distritais e regionais: arquivo Agenda.gs
      case 'agenda_rep_painel': return json_(todosOnly_(user) || agendaRepPainel_(user));
      case 'agenda_rep_teste': return json_(todosOnly_(user) || agendaRepTeste_(user));
      case 'agenda_rep_enviar': return json_(aprovaOnly_(user, 'enviam a agenda aos distritais e regionais') || agendaRepEnviar_(user, req));
      case 'painel_dados': return json_(painelDados_(user));
      case 'clientes_dash': return json_(clientesDash_(user));
      // 21/12/2026: pessoas e fotos vêm da Equipe Leite; acesso ao Hub pela coluna hub da planilha de Acessos.
      case 'save_foto': return json_({ ok: false, error: 'A foto agora é trocada na Equipe Leite (Gestão do Leite).' });
      case 'aprovar_candidato': return json_(aprovaOnly_(user) || aprovarCandidato_(user, req));
      // Cliente novo (NovoCliente.gs, 22/12/2026)
      case 'novos_apoio': return json_(todosOnly_(user) || novosApoio_(user));
      case 'salvar_representantes': return json_(todosOnly_(user) || salvarRepresentantes_(user, req.lista));
      case 'config_novos': return json_(aprovaOnly_(user, 'mudam o envio e o link do grupo') || configNovos_(user, req));
      case 'aviso_novo': return json_(aprovaOnly_(user, 'mandam o e-mail de cliente novo') || avisoNovo_(user, req));
      case 'recusar_candidato': return json_(aprovaOnly_(user) || recusarCandidato_(user, req));
      case 'list_equipe': return json_(donoOnly_(user) || { ok: true, equipe: readRows_('Equipe') });
      case 'save_membro': return json_({ ok: false, error: 'O acesso ao Hub agora é pela coluna hub da planilha de Acessos dos Dashs.' });
      case 'import_clientes': return json_({ ok: false, error: 'Importação desativada: cliente novo só entra pelo formulário.' });
      case 'base_alta': return json_(baseAlta_(user));
      case 'get_integra': return json_(getIntegra_(user, req.id));
      case 'save_integra': return json_(saveIntegra_(user, req.cliente));
      case 'novo_integra': return json_(novoIntegra_(user, req.cliente));
      case 'import_integra': return json_(donoOnly_(user) || importIntegra_(user, req.clientes));
      case 'import_trello_integra': return json_(donoOnly_(user) || importTrelloIntegra_(user, req));
      default: return json_({ ok: false, error: 'ação desconhecida' });
    }
  } catch (err) {
    log_('erro', 'sistema', String(err && err.stack || err));
    return json_({ ok: false, error: 'erro no servidor', message: String(err && err.message || err) });
  }
}

function json_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}

/* ======================= LOGIN ======================= */

function membro_(email) {
  email = String(email || '').trim().toLowerCase();
  if (!email) return null;
  var rows = readRows_('Equipe');
  for (var i = 0; i < rows.length; i++) {
    if (String(rows[i].email).trim().toLowerCase() === email && String(rows[i].ativo).toUpperCase() !== 'NAO'
        && String(rows[i].ativo).toUpperCase() !== 'NÃO') {
      var perfil = rows[i].perfil === 'admin' ? 'admin' : 'equipe';
      return { email: email, nome: rows[i].nome, perfil: perfil,
        todos: naLista_(ACESSO_TODOS, email, perfil), dono: naLista_(ACESSO_DONO, email, perfil),
        aprova: naLista_(aprovadores_(), email, perfil) };
    }
  }
  return null;
}

// Lista vazia = vale para os admins (como era antes de 14/12/2026).
function naLista_(lista, email, perfil) {
  var l = (lista || []).map(function (e) { return String(e).trim().toLowerCase(); }).filter(String);
  return l.length ? l.indexOf(email) >= 0 : perfil === 'admin';
}

function requestCode_(email) {
  email = String(email || '').trim().toLowerCase();
  var generic = { ok: true, message: 'Se este e-mail tiver acesso, o código chega em instantes.' };
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return { ok: false, error: 'E-mail inválido.' };
  var cache = CacheService.getScriptCache();
  var rk = 'rq:' + email;
  var n = Number(cache.get(rk) || 0);
  if (n >= MAX_CODE_REQUESTS) return { ok: false, error: 'Muitos pedidos. Espere 15 minutos.' };
  cache.put(rk, String(n + 1), 15 * 60);

  var m = membro_(email);
  if (!m) { log_(email, 'login_negado', 'fora da lista'); return generic; }

  var code = String(Math.floor(100000 + Math.random() * 900000));
  cache.put('cd:' + email, JSON.stringify({ h: hash_(code), t: 0 }), CODE_MINUTES * 60);
  enviarEmailCria_({
    to: email,
    subject: APP_NAME + ': seu código de acesso ' + code,
    titulo: 'Seu código de acesso',
    corpo: '<p style="margin-top:0">Olá, ' + esc_(m.nome) + '.</p><p>Seu código para entrar no <b>' + APP_NAME + '</b> é:</p>' +
      '<p style="font-size:26px;font-weight:bold;letter-spacing:4px">' + code + '</p>' +
      '<p>Ele vale por ' + CODE_MINUTES + ' minutos. Se não foi você que pediu, ignore este e-mail.</p>'
  });
  log_(email, 'codigo_enviado', '');
  return generic;
}

function verifyCode_(email, code) {
  email = String(email || '').trim().toLowerCase();
  var cache = CacheService.getScriptCache();
  var raw = cache.get('cd:' + email);
  if (!raw) return { ok: false, error: 'Código expirado. Peça um novo.' };
  var st = JSON.parse(raw);
  if (st.t >= MAX_CODE_ATTEMPTS) { cache.remove('cd:' + email); return { ok: false, error: 'Muitas tentativas. Peça um novo código.' }; }
  if (st.h !== hash_(String(code || '').trim())) {
    st.t++; cache.put('cd:' + email, JSON.stringify(st), CODE_MINUTES * 60);
    return { ok: false, error: 'Código incorreto.' };
  }
  cache.remove('cd:' + email);
  var m = membro_(email);
  if (!m) return { ok: false, error: 'Acesso não autorizado.' };
  log_(email, 'login', '');
  return sessaoHub_(m);
}

function sessaoHub_(m) {
  var expires = Date.now() + SESSION_DAYS * 864e5;
  var payload = m.email + '|' + expires;
  return { ok: true, token: b64_(payload) + '.' + sign_(payload), email: m.email, expires: expires, nome: m.nome, perfil: m.perfil, todos: m.todos, dono: m.dono };
}

// Sessão dos Dashs Leite -> sessão do Hub. O servidor dos Dashs confere a assinatura e se a pessoa está ativa;
// aqui só entra quem também está na Equipe do Hub (mesma regra do código por e-mail).
function entrarPortal_(email, ptoken, pexpires) {
  email = String(email || '').trim().toLowerCase();
  if (!email || !ptoken || !(Number(pexpires) > Date.now())) return { ok: false, error: 'Sem sessão dos Dashs.' };
  var m = membro_(email);
  if (!m) return { ok: false, error: 'fora_equipe' };
  var r;
  try {
    // POST: a sessão vai no corpo, nunca no endereço (23/12/2026).
    r = JSON.parse(UrlFetchApp.fetch(LOGIN_DASHS_URL, { method: 'post', contentType: 'text/plain;charset=utf-8', muteHttpExceptions: true,
      payload: JSON.stringify({ action: 'verify', email: email, token: ptoken, expires: pexpires }) }).getContentText());
  } catch (e) { return { ok: false, error: 'Login dos Dashs fora do ar.' }; }
  if (!r || !r.ok) return { ok: false, error: 'Sessão dos Dashs inválida.' };
  log_(email, 'login', 'pelos Dashs Leite');
  return sessaoHub_(m);
}

function auth_(token) {
  if (!token || String(token).indexOf('.') < 0) return null;
  var parts = String(token).split('.');
  var payload;
  try { payload = Utilities.newBlob(Utilities.base64DecodeWebSafe(parts[0])).getDataAsString(); } catch (e) { return null; }
  if (sign_(payload) !== parts[1]) return null;
  var p = payload.split('|');
  if (Number(p[1]) < Date.now()) return null;
  return membro_(p[0]); // removido da lista = perde acesso na hora
}

function adminOnly_(user) {
  return user.perfil === 'admin' ? null : { ok: false, error: 'Só administradores.' };
}
function todosOnly_(user) {
  return user.todos ? null : { ok: false, error: 'Sem permissão para esta tela.' };
}
// Só Ana e Rafael aprovam ou recusam cliente novo (Fael, 22/12/2026). E-mails na propriedade APROVA_NOVOS,
// separados por vírgula. Vazia = todos os admins, para a fila não travar (o Hub avisa que falta preencher).
// Desde 23/12/2026 a mesma lista vale para o que manda e-mail para fora: liberar lembrete e e-mail de cliente novo.
function aprovadores_() {
  return String(PropertiesService.getScriptProperties().getProperty('APROVA_NOVOS') || '').split(/[,;\s]+/).filter(String);
}
function aprovaOnly_(user, oque) {
  return user.aprova ? null : { ok: false, error: 'Só a Ana e o Rafael ' + (oque || 'aprovam ou recusam cliente novo') + '.' };
}
function donoOnly_(user) {
  return user.dono ? null : { ok: false, error: 'Sem permissão para esta tela.' };
}

/* ======================= CARTEIRA ======================= */
// Hub aberto (Fael, 21/12/2026: "um pode ver coisas do outro e até lançar alguma visita que um fez no do outro"):
// a tela do Hub recebe todos os clientes. A carteira (doTecnico_) só vale para o caminho antigo do dash comercial
// (clientesDash_), que continua entregando a própria carteira. Liga pelo e-mail e, sem e-mail, pelo nome.
function nomeChave_(s) {
  return String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
}
function doTecnico_(user, c) {
  var em = String(c.tecnicoEmail || '').trim().toLowerCase();
  if (em) return em === user.email;
  return !!c.tecnico && nomeChave_(c.tecnico) === nomeChave_(user.nome);
}
function clientesVisiveis_(user) {
  return readRows_('Clientes');
}
function carteiraCria_(user) {
  var rows = readRows_('Clientes');
  return user.todos ? rows : rows.filter(function (c) { return doTecnico_(user, c); });
}
// Qualquer membro do Hub registra ação, nota e anexo em qualquer cliente que exista (CRIA ou Integra).
function podeCliente_(user, clienteId) {
  var id = String(clienteId || '');
  if (!id) return false;
  if (id.indexOf('INT-') === 0) return podeIntegra_(user, id);
  return readRows_('Clientes').some(function (c) { return c.id === id; });
}

function sign_(s) {
  var secret = PropertiesService.getScriptProperties().getProperty('SECRET');
  return Utilities.base64EncodeWebSafe(Utilities.computeHmacSha256Signature(s, secret)).replace(/=+$/, '');
}
function hash_(s) {
  return Utilities.base64Encode(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, s + sign_('code')));
}
function b64_(s) { return Utilities.base64EncodeWebSafe(s).replace(/=+$/, ''); }

/* ======================= DADOS ======================= */

function sheet_(name) {
  return SpreadsheetApp.openById(PropertiesService.getScriptProperties().getProperty('SHEET_ID')).getSheetByName(name);
}

function readRows_(name) {
  var sh = sheet_(name);
  var v = sh.getDataRange().getDisplayValues();
  var h = v[0];
  var out = [];
  for (var i = 1; i < v.length; i++) {
    if (!v[i].join('')) continue;
    var o = {};
    for (var j = 0; j < h.length; j++) o[h[j]] = v[i][j];
    o._row = i + 1;
    out.push(o);
  }
  return out;
}

// Monta a linha na ordem real do cabeçalho da aba (não depende da ordem de SHEETS).
var HEAD_CACHE_ = {};
function cabecalho_(name) {
  if (!HEAD_CACHE_[name]) {
    var sh = sheet_(name);
    HEAD_CACHE_[name] = sh.getRange(1, 1, 1, Math.max(1, sh.getLastColumn())).getDisplayValues()[0];
  }
  return HEAD_CACHE_[name];
}
function rowArray_(name, obj) {
  return cabecalho_(name).map(function (k) { return obj[k] == null ? '' : String(obj[k]); });
}
function appendObj_(name, obj) {
  var sh = sheet_(name);
  var arr = rowArray_(name, obj);
  var r = sh.getLastRow() + 1;
  sh.getRange(r, 1, 1, arr.length).setNumberFormat('@').setValues([arr]);
  return r;
}

// Cria as abas e colunas novas na primeira chamada depois de publicar (e uma vez só).
var ESQUEMA_VERSAO = '2026-12-22v-rel'; // 22/12: agenda nas Coletas e aba Prioridades + Relatorios
function garantirEsquema_() {
  var props = PropertiesService.getScriptProperties();
  if (props.getProperty('ESQUEMA') === ESQUEMA_VERSAO) return;
  var lock = LockService.getScriptLock(); lock.waitLock(30000);
  try {
    if (props.getProperty('ESQUEMA') === ESQUEMA_VERSAO) return;
    var ss = SpreadsheetApp.openById(props.getProperty('SHEET_ID'));
    Object.keys(SHEETS).forEach(function (name) {
      var sh = ss.getSheetByName(name);
      if (!sh) {
        sh = ss.insertSheet(name);
        sh.getRange(1, 1, 1, SHEETS[name].length).setValues([SHEETS[name]]).setFontWeight('bold');
        sh.setFrozenRows(1);
        sh.getRange(1, 1, sh.getMaxRows(), SHEETS[name].length).setNumberFormat('@');
        return;
      }
      var h = sh.getRange(1, 1, 1, Math.max(1, sh.getLastColumn())).getDisplayValues()[0];
      SHEETS[name].forEach(function (k) {
        if (h.indexOf(k) < 0) {
          var col = h.filter(String).length + 1;
          if (col > sh.getMaxColumns()) sh.insertColumnAfter(sh.getMaxColumns());
          sh.getRange(1, col).setValue(k).setFontWeight('bold');
          sh.getRange(1, col, sh.getMaxRows(), 1).setNumberFormat('@');
          h[col - 1] = k;
        }
      });
    });
    HEAD_CACHE_ = {};
    migrarNotas_();
    semearAgenda_();
    props.setProperty('ESQUEMA', ESQUEMA_VERSAO);
  } finally { lock.releaseLock(); }
}

// Observações e o texto antigo da coluna "notas" viram cards na aba Notas (uma vez).
function migrarNotas_() {
  var props = PropertiesService.getScriptProperties();
  if (props.getProperty('NOTAS_MIGRADAS')) return;
  var ja = {};
  readRows_('Notas').forEach(function (n) { ja[n.id] = 1; });
  var novas = [];
  readRows_('Clientes').forEach(function (c) {
    var data = String(c.atualizadoEm || '').slice(0, 10) || nowIso_().slice(0, 10);
    [['obs', 'observacao', 'Observação do cadastro'], ['notas', 'notas antigas', 'Notas antigas']].forEach(function (m) {
      var t = String(c[m[0]] || '').trim();
      if (!t || t === '.' || t === '-') return;
      var id = 'mig-' + m[0] + '-' + c.id;
      if (ja[id]) return;
      novas.push({ id: id, clienteId: c.id, data: data, texto: t, autorEmail: '', autorNome: m[2], origem: m[1], criadoEm: nowIso_(), excluido: '' });
    });
  });
  if (novas.length) {
    var sh = sheet_('Notas');
    var arr = novas.map(function (n) { return rowArray_('Notas', n); });
    sh.getRange(sh.getLastRow() + 1, 1, arr.length, arr[0].length).setNumberFormat('@').setValues(arr);
  }
  props.setProperty('NOTAS_MIGRADAS', nowIso_() + ' (' + novas.length + ')');
  log_('sistema', 'notas_migradas', novas.length + ' notas');
}

function tipoAtual_(t) { return TIPOS_LEGADO[t] || t; }

function bootstrap_(user) {
  var clientes = clientesVisiveis_(user).map(function (c) { delete c._row; return c; });
  var ids = {};
  clientes.forEach(function (c) { ids[c.id] = 1; });
  var integra = integraVisiveis_(user).filter(function (c) { return c.status !== 'excluido'; }).map(integraLeve_);
  integra.forEach(function (c) { ids[c.id] = 1; });
  var acoes = readRows_('Acoes').filter(function (a) { return a.excluido !== 'SIM' && ids[a.clienteId]; })
    .map(function (a) { delete a._row; a.tipo = tipoAtual_(a.tipo); return a; });
  var notas = readRows_('Notas').filter(function (n) { return n.excluido !== 'SIM' && ids[n.clienteId]; })
    .map(function (n) { delete n._row; return n; });
  var prospectos = readRows_('Prospectos').filter(function (p) {
    return user.todos || String(p.tecnicoEmail).toLowerCase() === user.email || String(p.criadoPor).toLowerCase() === user.email;
  }).map(function (p) { delete p._row; return p; });
  var documentos = readRows_('Documentos').filter(function (d) { return d.excluido !== 'SIM'; })
    .map(function (d) { delete d._row; return d; });
  var equipe = readRows_('Equipe').filter(function (r) { return String(r.ativo).toUpperCase() === 'SIM'; })
    .map(function (r) { return { email: r.email, nome: r.nome, perfil: r.perfil, foto: r.foto || '' }; });
  var quest = {};
  try {
    var q = questionarios_();
    Object.keys(q).forEach(function (k) { if (ids[k]) quest[k] = q[k]; });
  } catch (e) { quest = {}; }
  var out = { ok: true, user: user, clientes: clientes, acoes: acoes, notas: notas, prospectos: prospectos,
    documentos: documentos, questionarios: quest, equipe: equipe, tipos: TIPOS_ACAO, integra: integra,
    coletas: readRows_('Coletas').filter(function (c) { return c.excluido !== 'SIM'; }).map(function (c) { delete c._row; return c; }),
    relatorios: relatoriosHub_(),
    pares: paresCriaIntegra_(clientes, integra), paresAuto: paresCriaIntegra_(clientes, integra, true),
    prioFeitas: prioFeitas_(), faltaConfig: configFaltando_() };
  try { out.regFechadas = regionaisFechadas_(); } catch (e) { out.regFechadas = {}; }
  if (user.todos) {
    try { out.candidatos = candidatos_(); } catch (e) { out.candidatosErro = String(e.message || e); }
  }
  return out;
}

// Última resposta do questionário online por código do cliente (aba Respostas_26 da planilha Cadastros).
function questionarios_() {
  var cache = CacheService.getScriptCache();
  var hit = cache.get('quest');
  if (hit) return JSON.parse(hit);
  var sh = null;
  SpreadsheetApp.openById(CADASTROS_SHEET_ID).getSheets().forEach(function (s) { if (s.getSheetId() === QUESTIONARIO_GID) sh = s; });
  var out = {};
  if (sh) {
    var v = sh.getDataRange().getDisplayValues();
    var h = v[0].map(function (x) { return String(x).trim(); });
    var cCod = h.indexOf('codigoAcesso'), cTs = h.indexOf('timestamp');
    if (cCod >= 0 && cTs >= 0) {
      for (var i = 1; i < v.length; i++) {
        var cod = String(v[i][cCod] || '').trim();
        var m = String(v[i][cTs] || '').match(/^(\d{2})\/(\d{2})\/(\d{4})/);
        if (!cod || !m) continue;
        var iso = m[3] + '-' + m[2] + '-' + m[1];
        if (!out[cod] || out[cod] < iso) out[cod] = iso;
      }
    }
  }
  cache.put('quest', JSON.stringify(out), 600);
  return out;
}

/* ======================= FORMULÁRIO (planilha Cadastros) ======================= */

function baseSheet_() {
  var sh = SpreadsheetApp.openById(CADASTROS_SHEET_ID).getSheetByName(CADASTROS_ABA_BASE);
  if (!sh) throw new Error('Aba "' + CADASTROS_ABA_BASE + '" não encontrada na planilha de cadastros.');
  return sh;
}

function chave_(r) { return [r['Recebido em'], r['Fazenda'], r['Nome de faturamento 1']].join('|'); }

// Linhas do formulário que ainda não foram validadas nem recusadas.
function candidatos_() {
  var v = baseSheet_().getDataRange().getDisplayValues();
  var h = v[0], out = [];
  for (var i = 1; i < v.length; i++) {
    var r = {};
    h.forEach(function (k, j) { r[k] = v[i][j]; });
    var st = String(r['Status'] || '').trim().toLowerCase();
    if (!r['Fazenda'] && !r['Nome de faturamento 1']) continue;
    if (st === 'validado' || st === 'recusado') continue;
    out.push({ linha: i + 1, chave: chave_(r), campos: r });
  }
  return out;
}

var UF_ = { 'acre': 'AC', 'alagoas': 'AL', 'amapá': 'AP', 'amazonas': 'AM', 'bahia': 'BA', 'ceará': 'CE', 'distrito federal': 'DF',
  'espírito santo': 'ES', 'goiás': 'GO', 'maranhão': 'MA', 'mato grosso': 'MT', 'mato grosso do sul': 'MS', 'minas gerais': 'MG',
  'pará': 'PA', 'paraíba': 'PB', 'paraná': 'PR', 'pernambuco': 'PE', 'piauí': 'PI', 'rio de janeiro': 'RJ', 'rio grande do norte': 'RN',
  'rio grande do sul': 'RS', 'rondônia': 'RO', 'roraima': 'RR', 'santa catarina': 'SC', 'são paulo': 'SP', 'sergipe': 'SE', 'tocantins': 'TO' };

function linhaCandidato_(linha, chave) {
  var sh = baseSheet_();
  var h = sh.getRange(1, 1, 1, sh.getLastColumn()).getDisplayValues()[0];
  var vals = sh.getRange(linha, 1, 1, h.length).getDisplayValues()[0];
  var r = {};
  h.forEach(function (k, j) { r[k] = vals[j]; });
  if (chave_(r) !== chave) throw new Error('A planilha mudou. Recarregue o Hub e tente de novo.');
  return { sh: sh, h: h, r: r };
}

// Aprovado antes: acha o cliente que saiu desta linha e completa o que a 1ª vez não conseguiu gravar.
function jaAprovado_(c, linha) {
  var cli = readRows_('Clientes').filter(function (x) {
    return x.status !== 'excluido' && Number(jsonObj_(x.dados).linhaFormulario) === Number(linha) && x.fazenda === c.r['Fazenda'] && x.cliente === c.r['Nome de faturamento 1'];
  })[0];
  if (!cli) return { ok: false, error: 'Este cadastro já foi aprovado. Recarregue o Hub.' };
  var d = jsonObj_(cli.dados);
  if (!d.novoCliente) {
    d.novoCliente = { em: String(cli.atualizadoEm).slice(0, 10), por: String(cli.atualizadoPor).split(' ')[0] };
    if (!d.avisoNovo) d.avisoNovo = { em: cli.atualizadoEm, modo: 'teste', enviados: [], faltam: [] };
    cli.dados = JSON.stringify(d);
    sheet_('Clientes').getRange(cli._row, cabecalho_('Clientes').indexOf('dados') + 1).setNumberFormat('@').setValue(cli.dados);
  }
  if (!c.r['Responsável'] && cli.tecnico) gravaResponsavel_(c, cli.tecnico);
  delete cli._row;
  return { ok: true, cliente: cli, jaAprovado: true };
}
// A coluna Responsável tem lista fechada com nomes curtos ("Bianca Souza"). Nome fora da lista derruba a execução
// inteira no fim, sem erro no Log: grava a opção que combina com o nome da pessoa ou deixa em branco.
function gravaResponsavel_(c, nome) {
  var j = c.h.indexOf('Responsável');
  if (j < 0) return;
  try {
    var cel = c.sh.getRange(c.linhaN, j + 1), regra = cel.getDataValidation(), valor = nome;
    if (regra) {
      var v = regra.getCriteriaValues()[0], partes = nomeChave_(nome).split(' ');
      var ops = Array.isArray(v) ? v : v && v.getDisplayValues ? [].concat.apply([], v.getDisplayValues()) : [];
      valor = ops.filter(function (o) { return nomeChave_(o) === nomeChave_(nome); })[0] ||
        ops.filter(function (o) { return nomeChave_(o) && nomeChave_(o).split(' ').every(function (p) { return partes.indexOf(p) >= 0; }); })[0] || '';
    }
    if (!valor) { log_('sistema', 'responsavel_fora_da_lista', c.linhaN + ' ' + nome); return; }
    cel.setValue(valor);
    SpreadsheetApp.flush();
  } catch (e) { log_('erro', 'responsavel', c.linhaN + ' ' + e); }
}
function setCelula_(c, nome, valor) {
  var j = c.h.indexOf(nome);
  if (j >= 0) c.sh.getRange(c.linhaN, j + 1).setValue(valor);
}

function aprovarCandidato_(user, req) {
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    var c = linhaCandidato_(req.linha, req.chave); c.linhaN = req.linha;
    var r = c.r;
    // Se a resposta da 1ª aprovação se perde, a tela continua com o cadastro e a pessoa clica de novo: devolve o
    // cliente que já existe, sem criar outro e sem repetir e-mail (29/12/2026, fazenda aprovada três vezes).
    var st = String(r['Status'] || '').trim().toLowerCase();
    if (st === 'validado') return jaAprovado_(c, req.linha);
    if (st === 'recusado') return { ok: false, error: 'Este cadastro já foi recusado. Recarregue o Hub.' };
    var ids = readRows_('Clientes').map(function (x) { return x.id; });
    var id = String(r['Código'] || '').trim();
    if (!id || ids.indexOf(id) >= 0) {
      var max = 0; ids.forEach(function (x) { var n = Number(x); if (n > max) max = n; });
      id = String(max + 1);
    }
    var tec = membro_(req.tecnicoEmail);
    var known = ['Nome de faturamento 1', 'Fazenda', 'Código', 'Responsável', 'Cidade', 'Estado', 'E-mail proprietário', 'Leite/Dia',
      'N Vacas', 'Whats 1', 'Cargo Whats 1', 'Número Whats 1', 'Whats 2', 'Cargo Whats 2', 'Número Whats 2', 'Regional', 'Entrada',
      'Alta Integra', 'Observação', 'Status', 'Situação no Programa', 'CPF/CNPJ'];
    var extra = {};
    Object.keys(r).forEach(function (k) { if (known.indexOf(k) < 0 && r[k]) extra[k] = r[k]; });
    var est = String(r['Estado'] || '').trim();
    var cli = {
      id: id, cliente: r['Nome de faturamento 1'], fazenda: r['Fazenda'], municipio: r['Cidade'],
      estado: UF_[est.toLowerCase()] || est, regional: r['Regional'],
      tecnico: tec ? tec.nome : (r['Responsável'] || ''), tecnicoEmail: tec ? tec.email : '',
      status: 'ativo', altaIntegra: r['Alta Integra'], vacasLact: String(r['N Vacas'] || '').replace(/\D/g, ''),
      leiteDia: String(r['Leite/Dia'] || '').replace(/\D/g, ''), contato1: r['Whats 1'], cargo1: r['Cargo Whats 1'],
      tel1: r['Número Whats 1'], contato2: r['Whats 2'], cargo2: r['Cargo Whats 2'], tel2: r['Número Whats 2'],
      email: r['E-mail proprietário'], entrada: r['Entrada'] || Utilities.formatDate(new Date(), 'America/Sao_Paulo', 'dd/MM/yyyy'),
      cpfCnpj: String(r['CPF/CNPJ'] || '').trim(),
      obs: r['Observação'], dados: JSON.stringify({ formulario: extra, linhaFormulario: req.linha }),
      atualizadoEm: nowIso_(), atualizadoPor: user.email + ' (aprovação)'
    };
    // Ligação com a base de vendas da Alta, escolhida na tela Novos: traz CPF/CNPJ, distrital,
    // vendedor etc. É isso que faz o dash CRIA achar as vendas e a carteira do cliente.
    if (req.base && typeof req.base === 'object') {
      var b = req.base, dd = JSON.parse(cli.dados);
      if (b.cpfCnpj) cli.cpfCnpj = String(b.cpfCnpj);
      if (!cli.regional && b.regional) cli.regional = String(b.regional);
      if (!cli.municipio && b.municipio) cli.municipio = String(b.municipio);
      if (!cli.estado && b.estado) cli.estado = String(b.estado);
      Object.keys(b.dados || {}).forEach(function (k) { if (b.dados[k] !== '' && b.dados[k] != null) dd[k] = String(b.dados[k]); });
      cli.dados = JSON.stringify(dd);
    }
    try { trocaRegionalFechada_(cli); } catch (e) { log_('erro', 'regional_fechada', String(e)); }
    var cts = [[r['Whats 1'], r['Cargo Whats 1'], r['Número Whats 1']], [r['Whats 2'], r['Cargo Whats 2'], r['Número Whats 2']]]
      .filter(function (x) { return (x[0] && x[0] !== '.') || (x[2] && x[2] !== '.'); })
      .map(function (x) { return { nome: x[0] || '', funcao: x[1] || '', tel: x[2] || '', email: '' }; });
    if (r['E-mail proprietário']) cts.push({ nome: r['Proprietário'] || 'Proprietário', funcao: 'Proprietário', tel: '', email: r['E-mail proprietário'] });
    cli.contatos = JSON.stringify(cts);
    var linhaCli = appendObj_('Clientes', cli);
    // mantém a planilha de cadastros coerente com o fluxo antigo
    if (!String(r['Código'] || '').trim()) setCelula_(c, 'Código', id);
    setCelula_(c, 'Status', 'validado');
    if (!r['Situação no Programa']) setCelula_(c, 'Situação no Programa', 'Ativo');
    SpreadsheetApp.flush(); // a partir daqui o cadastro está aprovado, aconteça o que acontecer com o resto
    if (tec) gravaResponsavel_(c, tec.nome);
    log_(user.email, 'candidato_aprovado', id + ' ' + cli.fazenda);
    avisarNovoCliente_(cli, tec, user, linhaCli, req.sugerido); // técnico, distrital e regional (NovoCliente.gs)
    return { ok: true, cliente: cli };
  } finally { lock.releaseLock(); }
}

function recusarCandidato_(user, req) {
  var c = linhaCandidato_(req.linha, req.chave); c.linhaN = req.linha;
  if (String(c.r['Status'] || '').trim().toLowerCase() === 'validado') return { ok: false, error: 'Este cadastro já foi aprovado. Recarregue o Hub.' };
  setCelula_(c, 'Status', 'recusado');
  log_(user.email, 'candidato_recusado', req.linha + ' ' + c.r['Fazenda']);
  return { ok: true };
}

// Dados do painel do programa, lidos da aba do painel sem publicar a planilha na web.
function painelDados_(user) {
  var ss = SpreadsheetApp.openById(CADASTROS_SHEET_ID);
  var sh = null;
  ss.getSheets().forEach(function (s) { if (s.getSheetId() === CADASTROS_GID_PAINEL) sh = s; });
  if (!sh) return { ok: false, error: 'Aba do painel não encontrada na planilha de cadastros.' };
  var v = sh.getDataRange().getDisplayValues();
  // Cliente excluído no Hub (cadastro errado/teste) some também do Programa, mesmo que a linha continue na planilha Cadastros.
  var fora = {};
  readRows_('Clientes').forEach(function (c) { if (c.status === 'excluido') fora[String(c.id).trim()] = 1; });
  var col = v.length ? v[0].indexOf('Código') : -1;
  if (col >= 0) v = v.filter(function (r, i) { return i === 0 || !fora[String(r[col]).trim()]; });
  return { ok: true, valores: v };
}

function saveCliente_(user, c) {
  if (!c) return { ok: false, error: 'sem dados' };
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    var sh = sheet_('Clientes');
    var rows = readRows_('Clientes');
    var cur = null;
    if (c.id) rows.forEach(function (r) { if (r.id === String(c.id)) cur = r; });
    var isNew = !cur;
    // Cliente novo só entra pelo formulário, aprovado na tela Novos (aprovarCandidato_).
    if (isNew) return { ok: false, error: 'Cliente novo só entra pelo formulário (aprovação na aba Novos).' };
    if (isNew) {
      if (!c.cliente) return { ok: false, error: 'Informe o nome do cliente.' };
      var maxId = 0;
      rows.forEach(function (r) { var n = Number(r.id); if (n > maxId) maxId = n; });
      cur = { id: c.id ? String(c.id) : String(maxId + 1), status: 'ativo', dados: '{}' };
    }
    if (!podeCliente_(user, cur.id)) return { ok: false, error: 'Este cliente não está na sua carteira.' };
    var before = JSON.stringify(cur);
    if (Array.isArray(c.contatos)) {
      // Lista de contatos da fazenda; os dois primeiros continuam espelhados em contato1/2 (o dash lê de lá).
      var lst = c.contatos.map(function (x) {
        // 21/12/2026: aba Pessoas da ficha guarda também papel(is), relação com a Alta, LinkedIn e a quem reporta.
        var o = { nome: String(x.nome || '').trim(), funcao: String(x.funcao || '').trim(), tel: String(x.tel || '').trim(), email: String(x.email || '').trim() };
        ['id', 'rel', 'li', 'pai'].forEach(function (k) { if (x[k]) o[k] = String(x[k]).trim(); });
        if (Array.isArray(x.papeis) && x.papeis.length) o.papeis = x.papeis.map(String).slice(0, 6);
        return o;
      }).filter(function (x) { return x.nome || x.tel || x.email; });
      c.contatos = JSON.stringify(lst);
      var a1 = lst[0] || {}, a2 = lst[1] || {};
      c.contato1 = a1.nome || ''; c.tel1 = a1.tel || ''; c.cargo1 = a1.funcao || '';
      c.contato2 = a2.nome || ''; c.tel2 = a2.tel || ''; c.cargo2 = a2.funcao || '';
      if (c.email === undefined) c.email = lst.map(function (x) { return x.email; }).filter(String).join('; ');
    }
    ['vacasLact', 'leiteDia'].forEach(function (k) { if (c[k] !== undefined) c[k] = String(c[k]).replace(/\D/g, ''); });
    if (c.tecnicoEmail !== undefined && !user.todos && user.perfil !== 'admin') { delete c.tecnicoEmail; delete c.tecnico; }
    CLIENTE_EDITAVEIS.forEach(function (k) { if (c[k] !== undefined) cur[k] = c[k]; });
    // Titular escolhido na base de vendas da Alta: guarda distrital, vendedor etc. em "dados" (o dash lê daqui).
    if (!isNew && c.dados && typeof c.dados === 'object') {
      var d0 = {};
      try { d0 = JSON.parse(cur.dados || '{}'); } catch (e) {}
      DADOS_BASE.forEach(function (k) { if (c.dados[k] !== '' && c.dados[k] != null) d0[k] = String(c.dados[k]); });
      cur.dados = JSON.stringify(d0);
    }
    // Cliente novo escolhido na base da Alta: guarda distrital, vendedor etc. em "dados" (o dash lê daqui).
    if (isNew && c.dados && typeof c.dados === 'object') {
      var dd = {};
      try { dd = JSON.parse(cur.dados || '{}'); } catch (e) {}
      Object.keys(c.dados).forEach(function (k) { if (c.dados[k] !== '' && c.dados[k] != null) dd[k] = String(c.dados[k]); });
      cur.dados = JSON.stringify(dd);
    }
    if (user.perfil === 'admin' && c.status !== undefined) cur.status = c.status;
    if (user.perfil === 'admin' && c.saidaEm !== undefined) cur.saidaEm = c.saidaEm;
    if (user.perfil === 'admin' && c.motivoSaida !== undefined) cur.motivoSaida = c.motivoSaida;
    cur.atualizadoEm = nowIso_();
    cur.atualizadoPor = user.email;
    var arr = rowArray_('Clientes', cur);
    if (isNew) sh.appendRow(arr);
    else sh.getRange(cur._row, 1, 1, arr.length).setValues([arr]);
    log_(user.email, isNew ? 'cliente_novo' : (cur.status === 'excluido' ? 'cliente_excluido' : 'cliente_editado'), cur.id + ' ' + (isNew ? '' : before.slice(0, 400)));
    delete cur._row;
    return { ok: true, cliente: cur };
  } finally { lock.releaseLock(); }
}

/* ===== Coletas de dados do Alta CRIA (22/12/2026) =====
 * As de 2026 vieram do cadastro antigo em campos próprios de "dados"; ao marcar, o campo antigo é atualizado junto,
 * porque o dash CRIA ainda lê dele. As novas (2027 em diante) são linhas da aba Coletas. */
var COLETAS_2026 = {
  coletaJan: { ok: 'OK', na: 'NÃO SE APLICA', falta: 'NÃO ENVIADO' },
  coletaAbr: { ok: 'SIM', na: 'NÃO SE APLICA', falta: 'NÃO' },
  coletaSet: { ok: 'Enviado', na: 'NÃO SE APLICA', falta: 'Não enviado' }
};
function saveColeta_(user, c) {
  if (!c) return { ok: false, error: 'sem dados' };
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    var cur = null;
    if (c.id) {
      readRows_('Coletas').forEach(function (r) { if (r.id === String(c.id)) cur = r; });
      if (!cur) return { ok: false, error: 'Coleta não encontrada.' };
    }
    var novo = !cur;
    if (novo) cur = { id: 'col-' + Utilities.getUuid().slice(0, 8), criadoEm: nowIso_(), criadoPor: user.email, excluido: '' };
    if (c.nome !== undefined) cur.nome = String(c.nome).trim().slice(0, 60);
    if (c.data !== undefined) cur.data = String(c.data).trim();
    if (c.excluido !== undefined) cur.excluido = c.excluido === 'SIM' ? 'SIM' : '';
    if (!cur.nome) return { ok: false, error: 'Informe o nome da coleta.' };
    if (!/^20\d{2}-\d{2}-\d{2}$/.test(cur.data || '')) return { ok: false, error: 'Informe a data da coleta.' };
    var erroAgenda = agendaCampos_(cur, c);
    if (erroAgenda) return { ok: false, error: erroAgenda };
    cur.atualizadoEm = nowIso_(); cur.atualizadoPor = user.email;
    if (novo) appendObj_('Coletas', cur);
    else { var arr = rowArray_('Coletas', cur); sheet_('Coletas').getRange(cur._row, 1, 1, arr.length).setValues([arr]); }
    log_(user.email, novo ? 'coleta_nova' : (cur.excluido === 'SIM' ? 'coleta_excluida' : 'coleta_editada'), cur.id + ' ' + cur.nome + ' ' + cur.data);
    delete cur._row;
    return { ok: true, coleta: cur };
  } finally { lock.releaseLock(); }
}
// Qualquer membro do Hub marca, como nas ações (Hub aberto, 21/12/2026).
function marcarColeta_(user, req) {
  var id = String(req.coletaId || ''), s = String(req.situacao || '');
  if (['ok', 'na', 'falta'].indexOf(s) < 0) return { ok: false, error: 'Situação inválida.' };
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    if (!COLETAS_2026.hasOwnProperty(id) && !readRows_('Coletas').some(function (r) { return r.id === id && r.excluido !== 'SIM'; }))
      return { ok: false, error: 'Coleta não encontrada.' };
    var cur = null;
    readRows_('Clientes').forEach(function (r) { if (r.id === String(req.clienteId)) cur = r; });
    if (!cur) return { ok: false, error: 'Cliente do Alta CRIA não encontrado.' };
    var d;
    // Não usar jsonObj_ aqui: se o texto estivesse quebrado, gravaríamos por cima e perderíamos o resto.
    try { d = JSON.parse(cur.dados || '{}') || {}; } catch (e) { return { ok: false, error: 'O cadastro deste cliente está com erro. Avise o Rafael Azevedo.' }; }
    d.coletas = d.coletas || {};
    d.coletas[id] = { s: s, em: nowIso_(), por: user.nome || user.email };
    if (COLETAS_2026.hasOwnProperty(id)) d[id] = COLETAS_2026[id][s];
    var col = cabecalho_('Clientes').indexOf('dados') + 1;
    if (!col) return { ok: false, error: 'Coluna dados não encontrada.' };
    sheet_('Clientes').getRange(cur._row, col).setValue(JSON.stringify(d));
    log_(user.email, 'coleta_marcada', cur.id + ' ' + id + ' ' + s);
    return { ok: true, clienteId: cur.id, dados: JSON.stringify(d) };
  } finally { lock.releaseLock(); }
}

function addAcao_(user, a) {
  if (!a || !a.clienteId || !a.tipo || !a.data) return { ok: false, error: 'Informe cliente, tipo e data.' };
  if (!podeCliente_(user, a.clienteId)) return { ok: false, error: 'Este cliente não está na sua carteira.' };
  var part = a.participantes;
  if (Array.isArray(part)) {
    part = part.map(function (p) { return { nome: String(p.nome || '').trim(), funcao: String(p.funcao || '').trim() }; })
      .filter(function (p) { return p.nome || p.funcao; });
    part = part.length ? JSON.stringify(part) : '';
  }
  var det = a.detalhes && typeof a.detalhes === 'object' ? JSON.stringify(a.detalhes) : String(a.detalhes || '');
  var obj = {
    id: Utilities.getUuid(), data: a.data, clienteId: a.clienteId, tipo: tipoAtual_(a.tipo), ciclo: a.ciclo || '',
    participantes: part || '', resumo: a.resumo || '', anexos: JSON.stringify(a.anexos || []),
    autorEmail: user.email, autorNome: user.nome, criadoEm: nowIso_(), excluido: '', detalhes: det
  };
  appendObj_('Acoes', obj);
  log_(user.email, 'acao_nova', a.clienteId + ' ' + obj.tipo);
  return { ok: true, acao: obj };
}

function deleteAcao_(user, id) {
  var rows = readRows_('Acoes');
  for (var i = 0; i < rows.length; i++) {
    if (rows[i].id === id) {
      if (rows[i].autorEmail !== user.email && user.perfil !== 'admin') return { ok: false, error: 'Só quem lançou ou um admin pode excluir.' };
      var col = SHEETS.Acoes.indexOf('excluido') + 1;
      sheet_('Acoes').getRange(rows[i]._row, col).setValue('SIM');
      log_(user.email, 'acao_excluida', id);
      return { ok: true };
    }
  }
  return { ok: false, error: 'Ação não encontrada.' };
}

function clienteFolder_(clienteId) {
  var root = DriveApp.getFolderById(PropertiesService.getScriptProperties().getProperty('FOLDER_ID'));
  var name = 'cliente-' + clienteId;
  var it = root.getFoldersByName(name);
  return it.hasNext() ? it.next() : root.createFolder(name);
}

function uploadAnexo_(user, req) {
  if (!req.clienteId || !req.nome || !req.base64) return { ok: false, error: 'arquivo inválido' };
  if (!podeCliente_(user, req.clienteId)) return { ok: false, error: 'Este cliente não está na sua carteira.' };
  var bytes = Utilities.base64Decode(req.base64);
  if (bytes.length > MAX_FILE_MB * 1024 * 1024) return { ok: false, error: 'Arquivo acima de ' + MAX_FILE_MB + ' MB.' };
  var blob = Utilities.newBlob(bytes, req.mime || 'application/octet-stream', req.nome);
  var f = clienteFolder_(req.clienteId).createFile(blob);
  log_(user.email, 'anexo', req.clienteId + ' ' + req.nome);
  return { ok: true, anexo: { nome: req.nome, fileId: f.getId(), mime: blob.getContentType(), tamanho: bytes.length } };
}

function getAnexo_(user, fileId) {
  var f = DriveApp.getFileById(fileId);
  // só arquivos dentro da pasta do Hub
  var rootId = PropertiesService.getScriptProperties().getProperty('FOLDER_ID');
  var parents = f.getParents(), ok = false;
  while (parents.hasNext()) {
    var p = parents.next();
    var gp = p.getParents();
    if (p.getId() === rootId || (gp.hasNext() && gp.next().getId() === rootId)) ok = true;
  }
  if (!ok) return { ok: false, error: 'arquivo fora do Hub' };
  var b = f.getBlob();
  return { ok: true, nome: f.getName(), mime: b.getContentType(), base64: Utilities.base64Encode(b.getBytes()) };
}

function saveMembro_(user, m) {
  if (!m || !m.email) return { ok: false, error: 'Informe o e-mail.' };
  var email = String(m.email).trim().toLowerCase();
  var rows = readRows_('Equipe');
  var sh = sheet_('Equipe');
  for (var i = 0; i < rows.length; i++) {
    if (String(rows[i].email).toLowerCase() === email) {
      if (email === user.email && m.ativo === 'NAO') return { ok: false, error: 'Você não pode remover o próprio acesso.' };
      sh.getRange(rows[i]._row, 1, 1, 4).setValues([[email, m.nome || rows[i].nome, m.perfil || rows[i].perfil, m.ativo || rows[i].ativo]]);
      log_(user.email, 'equipe_editada', email + ' ' + (m.ativo || '') + ' ' + (m.perfil || ''));
      return { ok: true };
    }
  }
  sh.appendRow([email, m.nome || '', m.perfil === 'admin' ? 'admin' : 'equipe', 'SIM', nowIso_()]);
  log_(user.email, 'equipe_nova', email);
  return { ok: true };
}

// Cadastro para o dash comercial do Alta CRIA: só os clientes, sem notas nem ações.
// Caminho antigo (sessão do Hub no navegador). O caminho principal agora é o servidor de
// login dos dashs, que lê a aba Clientes desta planilha e entrega já cortado por carteira.
function clientesDash_(user) {
  var clientes = carteiraCria_(user).map(function (c) { delete c._row; delete c.notas; return c; });
  return { ok: true, clientes: clientes, em: nowIso_() };
}

// Foto da pessoa: cada um troca a própria; admin troca a de qualquer um.
// Chega já reduzida pela tela (JPEG pequeno em base64). Vazio remove a foto.
function saveFoto_(user, email, foto) {
  email = String(email || user.email).trim().toLowerCase();
  if (email !== user.email && user.perfil !== 'admin') return { ok: false, error: 'Só admins trocam a foto de outra pessoa.' };
  foto = String(foto || '');
  if (foto && (!/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+\/=]+$/.test(foto) || foto.length > 45000))
    return { ok: false, error: 'Foto inválida ou grande demais.' };
  var sh = sheet_('Equipe');
  var h = sh.getRange(1, 1, 1, sh.getLastColumn()).getDisplayValues()[0];
  var col = h.indexOf('foto') + 1;
  if (!col) { col = h.length + 1; sh.getRange(1, col).setValue('foto').setFontWeight('bold'); }
  var rows = readRows_('Equipe');
  for (var i = 0; i < rows.length; i++) {
    if (String(rows[i].email).trim().toLowerCase() === email) {
      sh.getRange(rows[i]._row, col).setNumberFormat('@').setValue(foto);
      log_(user.email, 'foto', email + (foto ? '' : ' (removida)'));
      return { ok: true, foto: foto };
    }
  }
  return { ok: false, error: 'Pessoa não encontrada na equipe.' };
}

// Importação inicial: recebe linhas {coluna: valor}. Atualiza por id, inclui as novas.
function importClientes_(user, rows) {
  if (!rows || !rows.length) return { ok: false, error: 'arquivo vazio' };
  var lock = LockService.getScriptLock(); lock.waitLock(30000);
  try {
    var sh = sheet_('Clientes');
    var cur = readRows_('Clientes');
    var byId = {};
    cur.forEach(function (r) { byId[r.id] = r; });
    var novos = [], atual = 0;
    rows.forEach(function (r) {
      if (!r.id) return;
      r.id = String(r.id).trim();
      r.atualizadoEm = nowIso_(); r.atualizadoPor = user.email + ' (importação)';
      if (byId[r.id]) {
        var merged = byId[r.id];
        Object.keys(r).forEach(function (k) { if (SHEETS.Clientes.indexOf(k) >= 0 && k !== 'notas') merged[k] = r[k]; });
        var arr = rowArray_('Clientes', merged);
        sh.getRange(merged._row, 1, 1, arr.length).setValues([arr]);
        atual++;
      } else {
        novos.push(rowArray_('Clientes', r));
      }
    });
    if (novos.length) sh.getRange(sh.getLastRow() + 1, 1, novos.length, novos[0].length).setValues(novos);
    log_(user.email, 'import_clientes', novos.length + ' novos, ' + atual + ' atualizados');
    return { ok: true, novos: novos.length, atualizados: atual };
  } finally { lock.releaseLock(); }
}

/* ======================= NOTAS ======================= */
// Cada nota é um card na ficha do cliente (aba Notas). Quem escreveu ou um admin pode apagar.
function addNota_(user, n) {
  if (!n || !n.clienteId || !String(n.texto || '').trim()) return { ok: false, error: 'Escreva a nota.' };
  if (!podeCliente_(user, n.clienteId)) return { ok: false, error: 'Este cliente não está na sua carteira.' };
  var obj = { id: Utilities.getUuid(), clienteId: String(n.clienteId), data: n.data || nowIso_().slice(0, 10),
    texto: String(n.texto).trim(), autorEmail: user.email, autorNome: user.nome, origem: 'hub', criadoEm: nowIso_(), excluido: '' };
  appendObj_('Notas', obj);
  log_(user.email, 'nota_nova', obj.clienteId);
  return { ok: true, nota: obj };
}
function deleteNota_(user, id) {
  var rows = readRows_('Notas');
  for (var i = 0; i < rows.length; i++) {
    if (rows[i].id !== id) continue;
    if (rows[i].autorEmail !== user.email && user.perfil !== 'admin' && !user.todos) return { ok: false, error: 'Só quem escreveu ou um admin pode apagar.' };
    sheet_('Notas').getRange(rows[i]._row, cabecalho_('Notas').indexOf('excluido') + 1).setValue('SIM');
    log_(user.email, 'nota_excluida', id);
    return { ok: true };
  }
  return { ok: false, error: 'Nota não encontrada.' };
}

/* ======================= PROSPECTOS ======================= */
// Fazendas em conversa para entrar no Alta CRIA. Quem topar segue o formulário normal (aba Novos).
var PROSP_CAMPOS = ['nome', 'fazenda', 'telefone', 'municipio', 'estado', 'regional', 'distrital', 'cpfCnpj', 'origem', 'obs'];
var PROSP_STATUS = ['aberto', 'formulario', 'sem_interesse', 'convertido'];
function saveProspecto_(user, p) {
  if (!p) return { ok: false, error: 'sem dados' };
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    var rows = readRows_('Prospectos'), cur = null;
    if (p.id) rows.forEach(function (r) { if (r.id === String(p.id)) cur = r; });
    if (p.id && !cur) return { ok: false, error: 'Prospecto não encontrado.' };
    if (cur && !user.todos && String(cur.tecnicoEmail).toLowerCase() !== user.email && String(cur.criadoPor).toLowerCase() !== user.email)
      return { ok: false, error: 'Este prospecto é de outro técnico.' };
    var isNew = !cur;
    if (isNew) {
      if (!String(p.nome || '').trim() && !String(p.fazenda || '').trim()) return { ok: false, error: 'Informe o nome do contato ou da fazenda.' };
      cur = { id: Utilities.getUuid(), status: 'aberto', criadoEm: nowIso_(), criadoPor: user.email, tecnico: user.nome, tecnicoEmail: user.email, statusEm: nowIso_() };
    }
    PROSP_CAMPOS.forEach(function (k) { if (p[k] !== undefined) cur[k] = String(p[k] == null ? '' : p[k]).trim(); });
    if (p.tecnicoEmail !== undefined && user.todos) {
      var t = membro_(p.tecnicoEmail);
      cur.tecnicoEmail = t ? t.email : ''; cur.tecnico = t ? t.nome : '';
    }
    if (p.status !== undefined && PROSP_STATUS.indexOf(p.status) >= 0 && p.status !== cur.status) {
      cur.status = p.status; cur.statusEm = nowIso_();
      if (p.motivo !== undefined) cur.motivo = String(p.motivo || '').trim();
    }
    cur.atualizadoEm = nowIso_(); cur.atualizadoPor = user.email;
    if (isNew) appendObj_('Prospectos', cur);
    else { var arr = rowArray_('Prospectos', cur); sheet_('Prospectos').getRange(cur._row, 1, 1, arr.length).setNumberFormat('@').setValues([arr]); }
    log_(user.email, isNew ? 'prospecto_novo' : 'prospecto_editado', cur.id + ' ' + cur.status + ' ' + (cur.fazenda || cur.nome));
    delete cur._row;
    return { ok: true, prospecto: cur };
  } finally { lock.releaseLock(); }
}

/* ======================= DOCUMENTOS ======================= */
// Arquivos do programa para a equipe baixar (planilha de coleta, consulta SQL do Ideagri, apresentação...).
function documentosFolder_() {
  var root = DriveApp.getFolderById(PropertiesService.getScriptProperties().getProperty('FOLDER_ID'));
  var it = root.getFoldersByName('documentos');
  return it.hasNext() ? it.next() : root.createFolder('documentos');
}
function uploadDocumento_(user, req) {
  if (!req.arquivo || !req.base64) return { ok: false, error: 'Escolha o arquivo.' };
  var bytes = Utilities.base64Decode(req.base64);
  if (bytes.length > MAX_DOC_MB * 1024 * 1024) return { ok: false, error: 'Arquivo acima de ' + MAX_DOC_MB + ' MB.' };
  var blob = Utilities.newBlob(bytes, req.mime || 'application/octet-stream', req.arquivo);
  var f = documentosFolder_().createFile(blob);
  var obj = { id: Utilities.getUuid(), nome: String(req.nome || req.arquivo).trim(), descricao: String(req.descricao || '').trim(),
    fileId: f.getId(), arquivo: req.arquivo, mime: blob.getContentType(), tamanho: bytes.length, criadoEm: nowIso_(), criadoPor: user.nome || user.email, excluido: '' };
  appendObj_('Documentos', obj);
  log_(user.email, 'documento_novo', obj.nome);
  return { ok: true, documento: obj };
}
function deleteDocumento_(user, id) {
  var rows = readRows_('Documentos');
  for (var i = 0; i < rows.length; i++) {
    if (rows[i].id !== id) continue;
    sheet_('Documentos').getRange(rows[i]._row, cabecalho_('Documentos').indexOf('excluido') + 1).setValue('SIM');
    try { DriveApp.getFileById(rows[i].fileId).setTrashed(true); } catch (e) {}
    log_(user.email, 'documento_excluido', rows[i].nome);
    return { ok: true };
  }
  return { ok: false, error: 'Documento não encontrado.' };
}

/* ======================= BASE DE CLIENTES DA ALTA ======================= */
// Lista de todos os clientes da Alta (vendas de 2025 em diante), usada na busca do
// "Novo cliente". Sai sozinha na atualização mensal dos dashs (repo leite-dashs,
// tools/base_clientes_hub.py + gerar.py) como arquivo criptografado em
// https://altaleite.github.io/leite-dashs/data/hub/<id>.bin. Endereço e chave são entregues
// apenas a quem fez login. Desde 23/12/2026 eles mudam a cada troca de chaves (sempre que alguém
// sai da equipe): o login dos Dashs grava os de agora na planilha privada da Gestão, aba
// "servidor", linha "base_alta" (leite-dashs, tools/TrocaChaves.gs). Sem essa linha, vale a
// propriedade BASE_ALTA_FONTE. No GitHub nunca vai chave.
var BASE_ALTA_FONTE = { url: '', k: '' };

function baseAltaFonte_() {
  var f = baseAltaTrocada_() || BASE_ALTA_FONTE;
  if (!f.url || !f.k) {
    try { f = JSON.parse(PropertiesService.getScriptProperties().getProperty('BASE_ALTA_FONTE') || '{}'); } catch (e) { f = {}; }
  }
  return f || {};
}
function baseAltaTrocada_() {
  try {
    var id = PropertiesService.getScriptProperties().getProperty('GESTAO_PLANILHA_ID');
    var sh = id && SpreadsheetApp.openById(id).getSheetByName('servidor');
    if (!sh) return null;
    var l = sh.getDataRange().getValues().filter(function (r) { return r[0] === 'base_alta'; })[0];
    var f = l ? JSON.parse(l[1]) : null;
    return f && f.url && f.k ? f : null;
  } catch (e) { return null; }
}
function baseAlta_(user) {
  var f = baseAltaFonte_();
  if (!f.url || !f.k) return { ok: true, vazia: true };
  return { ok: true, fonte: { url: f.url, k: f.k, aad: 'hub' } };
}

/* ======================= UTIL ======================= */

function log_(email, acao, detalhe) {
  try { sheet_('Log').appendRow([nowIso_(), email, acao, String(detalhe || '').slice(0, 1000)]); } catch (e) {}
}
function nowIso_() { return Utilities.formatDate(new Date(), 'America/Sao_Paulo', "yyyy-MM-dd'T'HH:mm:ss"); }
function esc_(s) { return String(s || '').replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

/* ======================= ALTA INTEGRA ======================= */
/* ===== Cliente nos dois programas (Fael, 21/12/2026) =====
 * "Tudo que fizer em um, se ele for do outro, vai automaticamente": a ficha do CRIA mostra as ações e notas
 * lançadas no Integra e vice-versa, e as duas contam para o "sem contato há X dias". Nada é copiado: o Hub
 * só liga o cliente INT-n ao código do CRIA. Ordem: (1) coluna criaId do Integra, escolhida na ficha
 * ("NAO" = não ligar); (2) mesmo CPF/CNPJ; (3) mesmo titular (nome de faturamento 1, 2 ou 3, ou proprietário),
 * sem LTDA/S.A./EPP/E OUTROS. O nome da fazenda não conta (repete muito: "Santa Rita", "Boa Vista").
 * Só liga quando aponta para um cliente só (cooperativa com várias fazendas no CRIA fica sem ligação).
 * Devolve { 'INT-n': '123' }. */
var SUFIXOS_NOME_ = /\b(ltda|s a|sa|me|epp|eireli|e outros?|e outras?|espolio)\b/g;
function chaveNomeLiga_(s) {
  var k = nomeChave_(s).replace(/[.,\-()\/]/g, ' ').replace(SUFIXOS_NOME_, ' ').replace(/\s+/g, ' ').trim();
  return k.length >= 5 ? k : '';
}
function jsonObj_(s) { try { return JSON.parse(s || '{}') || {}; } catch (e) { return {}; } }
function paresCriaIntegra_(clientes, integra, semManual) {
  var porDoc = {}, porNome = {}, criaOk = {}, out = {};
  var dig = function (x) { return String(x || '').replace(/\D/g, ''); };
  var marca = function (m, k, id) { if (k) m[k] = m[k] && m[k] !== id ? '*' : id; };
  clientes.forEach(function (c) {
    if (c.status === 'excluido') return;
    criaOk[c.id] = 1;
    var d = dig(c.cpfCnpj), dd = jsonObj_(c.dados);
    if (d.length >= 11) marca(porDoc, d, c.id);
    [c.cliente, dd.nome2, dd.nome3, dd.proprietario].forEach(function (n) { marca(porNome, chaveNomeLiga_(n), c.id); });
  });
  integra.forEach(function (x) {
    if (x.status === 'excluido') return;
    var man = String(x.criaId || '').trim();
    if (man && !semManual) { if (man.toUpperCase() !== 'NAO' && criaOk[man]) out[x.id] = man; return; }
    var dd = jsonObj_(x.dados), d = dig(dd.cpfCnpj), achou = d.length >= 11 ? porDoc[d] : '';
    [x.cliente, dd.nome2, dd.nome3].forEach(function (n) {
      if (achou && achou !== '*') return;
      var k = chaveNomeLiga_(n); if (k && porNome[k]) achou = porNome[k];
    });
    if (achou && achou !== '*') out[x.id] = achou;
  });
  return out;
}

// Prioridade 4 da auditoria (Fael, 17/12/2026): tudo de cliente no Hub. O mesmo Hub tem a chave
// Alta CRIA | Alta Integra no topo. A ficha do Integra (dados, logo, stakeholding) é editada só aqui;
// o dash Alta Integra lê esta aba pelo servidor de login dos dashs (ação hub_integra) e fica só leitura.
// Carteira: técnico vê os clientes em que é o técnico (e-mail ou nome, com as grafias do nome);
// ACESSO_TODOS vê todos.
function nomeBate_(a, b) {
  var fora = { de: 1, da: 1, do: 1, dos: 1, das: 1, e: 1 };
  var ta = nomeChave_(a).split(' ').filter(function (x) { return x && !fora[x]; });
  var tb = nomeChave_(b).split(' ').filter(function (x) { return x && !fora[x]; });
  if (!ta.length || !tb.length || ta[0] !== tb[0]) return false;
  var curto = ta.length <= tb.length ? ta : tb, longo = curto === ta ? tb : ta;
  return curto.every(function (x) { return longo.indexOf(x) >= 0; });
}
/* ===== Pessoas e acesso ao Hub (Fael, 21/12/2026) =====
 * Nome completo, e-mail e foto vêm do cadastro da Equipe Leite (Gestão do Leite: planilha de dados da Gestão,
 * aba "central", chaves team/<id>). Quem entra no Hub vem da coluna "hub" (Admin / Usuário) da planilha de
 * Acessos dos Dashs. Só ela decide o Hub: o "ativo" dessa planilha vale só para os dashs (Fael 21/12: Reginaldo segue
 * no Hub com ativo NÃO nos dashs). A aba Equipe do Hub vira só um espelho, refeito a cada 15 min.
 * Uma vez no editor: pôr as propriedades GESTAO_PLANILHA_ID e ACESSOS_PLANILHA_ID, rodar criarColunaHubNosAcessos()
 * (cria a coluna hub com quem já tinha acesso) e depois configurarEquipeLeite() (liga a sincronização). */
function equipeLeite_() {
  var id = PropertiesService.getScriptProperties().getProperty('GESTAO_PLANILHA_ID');
  if (!id) throw new Error('Falta a propriedade GESTAO_PLANILHA_ID (planilha de dados da Gestão do Leite).');
  var v = SpreadsheetApp.openById(id).getSheetByName('central').getDataRange().getValues(), out = [];
  v.forEach(function (r) {
    if (String(r[0]).indexOf('team/') !== 0) return;
    try {
      var p = JSON.parse(r[1]);
      if (p && !p.deletedAt && p.email) out.push({ email: String(p.email).trim().toLowerCase(), nome: String(p.name || '').trim(),
        cargo: String(p.role || ''), ativo: p.status !== 'Inativo', foto: String(p.foto || '') });
    } catch (e) {}
  });
  return out;
}
function abaAcessos_() {
  var id = PropertiesService.getScriptProperties().getProperty('ACESSOS_PLANILHA_ID');
  if (!id) throw new Error('Falta a propriedade ACESSOS_PLANILHA_ID (planilha de Acessos dos Dashs).');
  return SpreadsheetApp.openById(id).getSheetByName('Acessos');
}
// email -> { perfil: 'admin' | 'equipe', nome }. null se a coluna hub ainda não existe (aí ninguém perde acesso).
function acessosHub_() {
  var v = abaAcessos_().getDataRange().getDisplayValues(), h = v[0].map(function (x) { return String(x).trim().toLowerCase(); });
  var cE = h.indexOf('email'), cN = h.indexOf('nome'), cH = h.indexOf('hub');
  if (cE < 0 || cH < 0) return null;
  var out = {};
  for (var i = 1; i < v.length; i++) {
    var em = String(v[i][cE] || '').trim().toLowerCase(), hub = String(v[i][cH] || '').trim().toLowerCase();
    if (!em || !hub) continue;
    out[em] = { perfil: hub === 'admin' ? 'admin' : 'equipe', nome: cN < 0 ? '' : String(v[i][cN] || '').trim() };
  }
  return out;
}
// Refaz o espelho (aba Equipe do Hub): acesso pela planilha de Acessos; nome e foto pela Equipe Leite.
// Ninguém é apagado: quem sai da coluna hub fica com ativo NÃO. Depois padroniza os técnicos dos clientes.
function sincronizarEquipeLeite() {
  var leite = {}, n = 0, acc = acessosHub_();
  equipeLeite_().forEach(function (p) { leite[p.email] = p; });
  var lock = LockService.getScriptLock(); lock.waitLock(30000);
  try {
    var sh = sheet_('Equipe'), cab = cabecalho_('Equipe'), rows = readRows_('Equipe'), vistos = {};
    var col = function (k) { return cab.indexOf(k) + 1; };
    var poe = function (r, k, val) { if (col(k) && String(r[k] || '') !== String(val)) { var c = sh.getRange(r._row, col(k)); if (k === 'foto') c.setNumberFormat('@'); c.setValue(val); n++; } };
    rows.forEach(function (m) {
      var em = String(m.email).trim().toLowerCase(), p = leite[em];
      vistos[em] = 1;
      if (p && p.nome) poe(m, 'nome', p.nome);
      if (p && p.foto) poe(m, 'foto', p.foto);
      if (acc) {
        var a = acc[em];
        poe(m, 'ativo', a ? 'SIM' : 'NÃO');
        if (a) poe(m, 'perfil', a.perfil);
      }
    });
    if (acc) Object.keys(acc).forEach(function (em) {
      if (vistos[em]) return;
      var p = leite[em] || {};
      appendObj_('Equipe', { email: em, nome: p.nome || acc[em].nome || em, perfil: acc[em].perfil, ativo: 'SIM', criadoEm: nowIso_(), foto: p.foto || '' });
      n++;
    });
  } finally { lock.releaseLock(); }
  EQUIPE_CACHE_ = null;
  var tec = padronizarNomesTecnicos();
  log_('sistema', 'sync_equipe', n + ' campos; ' + JSON.stringify(tec));
  return { campos: n, acessoPelaPlanilha: !!acc, tecnicos: tec };
}
// Uma vez: cria a coluna hub na planilha de Acessos com quem hoje está ativo na aba Equipe do Hub.
function criarColunaHubNosAcessos() {
  var sh = abaAcessos_(), v = sh.getDataRange().getDisplayValues(), h = v[0].map(function (x) { return String(x).trim().toLowerCase(); });
  if (h.indexOf('hub') >= 0) { Logger.log('A coluna hub já existe.'); return; }
  var cE = h.indexOf('email'), col = h.length + 1, hub = {}, falta = [];
  readRows_('Equipe').forEach(function (m) {
    if (String(m.ativo).toUpperCase() === 'SIM') hub[String(m.email).trim().toLowerCase()] = m.perfil === 'admin' ? 'Admin' : 'Usuário';
  });
  sh.getRange(1, col).setValue('hub').setFontWeight('bold');
  var vals = [];
  for (var i = 1; i < v.length; i++) { var em = String(v[i][cE] || '').trim().toLowerCase(); vals.push([hub[em] || '']); if (hub[em]) delete hub[em]; }
  if (vals.length) sh.getRange(2, col, vals.length, 1).setValues(vals);
  sh.getRange(2, col, Math.max(1, sh.getMaxRows() - 1), 1).setDataValidation(
    SpreadsheetApp.newDataValidation().requireValueInList(['Admin', 'Usuário'], true).setAllowInvalid(false).build());
  falta = Object.keys(hub);
  Logger.log('Coluna hub criada. Sem linha na planilha de Acessos (ficam sem acesso ao Hub): ' + (falta.join(', ') || 'ninguém'));
}
function configurarEquipeLeite() {
  ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === 'sincronizarEquipeLeite') ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('sincronizarEquipeLeite').timeBased().everyMinutes(15).create();
  Logger.log(JSON.stringify(sincronizarEquipeLeite()));
}

// Nome do técnico sempre completo, igual à aba Equipe, e com o e-mail (Fael, 21/12/2026).
// Acha a pessoa pelo e-mail ou pelo nome (grafias curtas, ex. "Paula Tiveron" = "Paula Marques Tiveron").
var EQUIPE_CACHE_ = null; // lida uma vez por execução (a correção em lote chamava a cada linha)
function tecnicoDaEquipe_(nome, email) {
  var eq = EQUIPE_CACHE_ || (EQUIPE_CACHE_ = readRows_('Equipe')), em = String(email || '').trim().toLowerCase(), achou = null;
  if (em) eq.forEach(function (m) { if (!achou && String(m.email).trim().toLowerCase() === em) achou = m; });
  if (!achou && nome) {
    var bate = eq.filter(function (m) { return nomeBate_(nome, m.nome); });
    if (bate.length === 1) achou = bate[0];
  }
  return achou ? { nome: String(achou.nome).trim(), email: String(achou.email).trim().toLowerCase() } : null;
}
function padronizaTecnico_(c) {
  if (!c || !(c.tecnico || c.tecnicoEmail)) return false;
  var t = tecnicoDaEquipe_(c.tecnico, c.tecnicoEmail);
  if (!t || (c.tecnico === t.nome && String(c.tecnicoEmail || '').toLowerCase() === t.email)) return false;
  c.tecnico = t.nome; c.tecnicoEmail = t.email;
  return true;
}
// Rodar no editor (uma vez): troca o técnico pelo nome completo da Equipe e grava o e-mail
// nas abas Integra, Clientes e Prospectos. Só mexe nas colunas tecnico/tecnicoEmail.
function padronizarNomesTecnicos() {
  var lock = LockService.getScriptLock(); lock.waitLock(30000);
  try {
    var res = {};
    ['Integra', 'Clientes', 'Prospectos'].forEach(function (aba) {
      var sh = sheet_(aba), cab = cabecalho_(aba), cT = cab.indexOf('tecnico') + 1, cE = cab.indexOf('tecnicoEmail') + 1, n = 0, sem = {};
      if (!cT || !cE) return;
      readRows_(aba).forEach(function (r) {
        if (padronizaTecnico_(r)) { sh.getRange(r._row, cT).setValue(r.tecnico); sh.getRange(r._row, cE).setValue(r.tecnicoEmail); n++; }
        else if (r.tecnico && !r.tecnicoEmail) sem[r.tecnico] = 1;
      });
      res[aba] = n + ' corrigidos' + (Object.keys(sem).length ? '; sem par na Equipe: ' + Object.keys(sem).join(', ') : '');
    });
    log_('editor', 'padronizar_tecnicos', JSON.stringify(res));
    Logger.log(JSON.stringify(res, null, 1));
    return res;
  } finally { lock.releaseLock(); }
}
function doTecnicoIntegra_(user, c) {
  var em = String(c.tecnicoEmail || '').trim().toLowerCase();
  if (em) return em === user.email;
  return !!c.tecnico && nomeBate_(c.tecnico, user.nome);
}
function integraVisiveis_(user) {
  return readRows_('Integra'); // Hub aberto (21/12/2026): todos veem todos
}
function podeIntegra_(user, id) {
  return readRows_('Integra').some(function (c) { return c.id === String(id); });
}
// Lista sem logo nem stakeholding (a ficha busca com get_integra), para o bootstrap continuar leve.
function integraLeve_(c) {
  var o = {};
  Object.keys(c).forEach(function (k) { if (k !== '_row' && k !== 'logo' && k !== 'stake') o[k] = c[k]; });
  o.temLogo = c.logo ? 'SIM' : '';
  try { o.nStake = (JSON.parse(c.stake || '[]') || []).length; } catch (e) { o.nStake = 0; }
  return o;
}
function integraFotos_(id) {
  var out = {};
  readRows_('IntegraFotos').forEach(function (f) { if (f.clienteId === String(id) && f.foto) out[f.pessoaId] = f.foto; });
  return out;
}
function getIntegra_(user, id) {
  var c = null;
  readRows_('Integra').forEach(function (r) { if (r.id === String(id)) c = r; });
  if (!c) return { ok: false, error: 'Cliente do Integra não encontrado.' };
  delete c._row;
  return { ok: true, cliente: c, fotos: integraFotos_(id) };
}
function limpaStake_(lst) {
  if (!Array.isArray(lst)) return [];
  return lst.map(function (p) {
    var o = {};
    ['id', 'nome', 'cargo', 'papel', 'rel', 'tel', 'email', 'li', 'pai'].forEach(function (k) { o[k] = String(p[k] == null ? '' : p[k]).trim(); });
    if (Array.isArray(p.papeis)) o.papeis = p.papeis.map(String);
    if (!o.id) o.id = 'sk' + Date.now().toString(36) + Math.floor(Math.random() * 1e4);
    return o;
  }).filter(function (p) { return p.nome; });
}
function gravaFotos_(id, fotos) {
  if (!fotos || typeof fotos !== 'object') return;
  var sh = sheet_('IntegraFotos'), rows = readRows_('IntegraFotos'), quando = nowIso_();
  Object.keys(fotos).forEach(function (pid) {
    var f = String(fotos[pid] || '');
    if (f && (f.indexOf('data:image/') !== 0 || f.length > 48000)) throw new Error('Foto grande demais ou inválida (' + pid + ').');
    var cur = null;
    rows.forEach(function (r) { if (r.clienteId === String(id) && r.pessoaId === pid) cur = r; });
    var o = { clienteId: String(id), pessoaId: pid, foto: f, atualizadoEm: quando };
    if (cur) sh.getRange(cur._row, 1, 1, cabecalho_('IntegraFotos').length).setValues([rowArray_('IntegraFotos', o)]);
    else if (f) appendObj_('IntegraFotos', o);
  });
}
function saveIntegra_(user, c) {
  if (!c || !c.id) return { ok: false, error: 'sem dados' };
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    var cur = null;
    readRows_('Integra').forEach(function (r) { if (r.id === String(c.id)) cur = r; });
    if (!cur) return { ok: false, error: 'Cliente do Integra não encontrado.' };
    var before = JSON.stringify(cur).slice(0, 400);
    INTEGRA_EDITAVEIS.forEach(function (k) { if (c[k] !== undefined) cur[k] = String(c[k]); });
    if (user.todos) INTEGRA_GESTAO.forEach(function (k) { if (c[k] !== undefined) cur[k] = String(c[k]); });
    if (INTEGRA_STATUS.indexOf(cur.status) < 0) cur.status = 'ativo';
    padronizaTecnico_(cur);
    if (c.logo !== undefined) {
      var lg = String(c.logo || '');
      if (lg && (lg.indexOf('data:image/') !== 0 || lg.length > 48000)) return { ok: false, error: 'Logo grande demais ou inválida.' };
      cur.logo = lg;
    }
    if (c.stake !== undefined) cur.stake = JSON.stringify(limpaStake_(c.stake));
    if (cur.stake.length > 48000) return { ok: false, error: 'Stakeholding grande demais.' };
    gravaFotos_(cur.id, c.fotos);
    cur.atualizadoEm = nowIso_(); cur.atualizadoPor = user.email;
    var arr = rowArray_('Integra', cur);
    sheet_('Integra').getRange(cur._row, 1, 1, arr.length).setValues([arr]);
    log_(user.email, 'integra_editado', cur.id + ' ' + before);
    delete cur._row;
    return { ok: true, cliente: cur, leve: integraLeve_(cur) };
  } finally { lock.releaseLock(); }
}
// Prospecto novo do Alta Integra (21/12/2026, Fael: o Hub centraliza prospectos e novos clientes do Integra).
// Qualquer um da equipe inclui; fica na carteira de quem incluiu. Rafael/Ana escolhem o
// técnico na lista; sem escolha o prospecto fica sem técnico, nunca no nome de quem clicou (22/12/2026).
// Passar para cliente ativo ou marcar sem interesse segue com ACESSO_TODOS (save_integra, campo status).
function novoIntegra_(user, c) {
  if (!c || !String(c.cliente || '').trim()) return { ok: false, error: 'Informe o nome do cliente.' };
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    var rows = readRows_('Integra'), maxId = 0, k = nomeChave_(c.cliente), dup = null;
    rows.forEach(function (r) {
      var n = Number(String(r.id).replace('INT-', '')); if (n > maxId) maxId = n;
      if (r.status !== 'excluido' && nomeChave_(r.cliente) === k) dup = r;
    });
    if (dup) return { ok: false, error: String(dup.cliente) + ' já está no Alta Integra (' + (dup.status === 'ativo' ? 'cliente ativo' : dup.status === 'prospecto' ? 'prospecto' : dup.status) + ').' };
    var o = { id: 'INT-' + (maxId + 1), status: 'prospecto' };
    INTEGRA_EDITAVEIS.forEach(function (kk) { if (c[kk] != null) o[kk] = String(c[kk]).trim(); });
    ['regional', 'distrital'].forEach(function (kk) { if (c[kk] != null) o[kk] = String(c[kk]).trim(); });
    if (user.todos) { o.tecnicoEmail = String(c.tecnicoEmail || '').trim().toLowerCase(); o.tecnico = String(c.tecnico || '').trim(); padronizaTecnico_(o); }
    else { o.tecnicoEmail = user.email; o.tecnico = user.nome || ''; }
    var d = {};
    ['cpfCnpj', 'origem', 'gerReg', 'vendedor', 'perfil', 'ultCompra'].forEach(function (kk) { if (c[kk]) d[kk] = String(c[kk]); });
    d.prospectoEm = nowIso_().slice(0, 10); d.incluidoPor = user.email;
    o.dados = JSON.stringify(d); o.stake = '[]'; o.logo = '';
    o.atualizadoEm = nowIso_(); o.atualizadoPor = user.email;
    appendObj_('Integra', o);
    log_(user.email, 'integra_prospecto', o.id + ' ' + o.cliente);
    return { ok: true, cliente: o, leve: integraLeve_(o) };
  } finally { lock.releaseLock(); }
}
// Carga (e recarga) do cadastro que estava no dash Alta Integra. Só o dono do Hub. Junta pelo nome do cliente:
// quem já está no Hub é atualizado, quem não está entra com id novo. Nada é apagado.
function importIntegra_(user, lista) {
  if (!Array.isArray(lista) || !lista.length) return { ok: false, error: 'lista vazia' };
  var lock = LockService.getScriptLock(); lock.waitLock(30000);
  try {
    var sh = sheet_('Integra'), rows = readRows_('Integra'), porNome = {}, maxId = 0, quando = nowIso_();
    rows.forEach(function (r) { porNome[nomeChave_(r.cliente)] = r; var n = Number(String(r.id).replace('INT-', '')); if (n > maxId) maxId = n; });
    var novos = 0, atualizados = 0, fotos = 0;
    lista.forEach(function (x) {
      if (!x || !x.cliente) return;
      var cur = porNome[nomeChave_(x.cliente)], novo = !cur;
      if (novo) { cur = { id: 'INT-' + (++maxId) }; porNome[nomeChave_(x.cliente)] = cur; }
      INTEGRA_EDITAVEIS.concat(INTEGRA_GESTAO).forEach(function (k) { if (x[k] != null) cur[k] = String(x[k]); });
      if (INTEGRA_STATUS.indexOf(cur.status) < 0) cur.status = 'ativo';
      padronizaTecnico_(cur);
      cur.logo = String(x.logo || cur.logo || '');
      if (cur.logo.length > 48000) cur.logo = '';
      var st = Array.isArray(x.stake) ? x.stake : [], fs = {};
      st.forEach(function (p) { if (p && p.id && p.foto) fs[p.id] = p.foto; });
      cur.stake = JSON.stringify(limpaStake_(st));
      cur.dados = JSON.stringify(x.dados || {});
      cur.atualizadoEm = quando; cur.atualizadoPor = user.email + ' (carga do dash)';
      var arr = rowArray_('Integra', cur);
      if (novo) { cur._row = appendObj_('Integra', cur); novos++; } else { sh.getRange(cur._row, 1, 1, arr.length).setValues([arr]); atualizados++; }
      Object.keys(fs).forEach(function (k) { if (fs[k].length > 48000) delete fs[k]; });
      gravaFotos_(cur.id, fs); fotos += Object.keys(fs).length;
    });
    log_(user.email, 'integra_importado', novos + ' novos, ' + atualizados + ' atualizados, ' + fotos + ' fotos');
    return { ok: true, novos: novos, atualizados: atualizados, fotos: fotos };
  } finally { lock.releaseLock(); }
}

/* ======================= TRELLO DO ALTA INTEGRA (21/12/2026) ======================= */
// Importação única do Trello "AltaIntegra" (pedido do Fael 21/12/2026, igual à do Alta CRIA em 14/12).
// O navegador do dono lê o Trello, casa cada card com o cliente INT-n e manda:
//  - notas: comentários de 2026 e a descrição do card (id "trello-desc-<card>", que a ficha põe no topo),
//    origem "trello"; id fixo, então rodar de novo não duplica;
//  - novos: cards sem cliente no Hub viram cliente do Integra (prospecto do piloto Rio Verde ou saída antiga);
//    a chave "ref" liga as notas ao id INT-n criado aqui;
//  - dadosTrello: { 'INT-n': {cards:[{url,lista,etiquetas}]} } guardado em dados.trello.
// req.dryRun = true só conta.
function importTrelloIntegra_(user, req) {
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(30000)) return { ok: false, error: 'Servidor ocupado, tente de novo.' };
  try {
    var notas = req.notas || [], novos = req.novos || [], extra = req.dadosTrello || {}, agora = nowIso_();
    var sh = sheet_('Integra'), rows = readRows_('Integra'), porId = {}, porRef = {}, maxId = 0;
    rows.forEach(function (r) {
      porId[String(r.id)] = r;
      var n = Number(String(r.id).replace('INT-', '')); if (n > maxId) maxId = n;
      var d = {}; try { d = JSON.parse(r.dados || '{}') || {}; } catch (e) {}
      if (d.trelloRef) porRef[d.trelloRef] = r.id;
    });
    var cria = {}; readRows_('Clientes').forEach(function (c) { cria[String(c.id)] = 1; });
    // clientes novos (só os que ainda não foram criados por esta importação)
    var criar = novos.filter(function (x) { return x && x.ref && x.cliente && !porRef[x.ref]; });
    var linhas = criar.map(function (x) {
      var id = 'INT-' + (++maxId); porRef[x.ref] = id;
      var st = INTEGRA_STATUS.indexOf(x.status) >= 0 ? x.status : 'prospecto';
      var d = { trelloRef: x.ref, trello: x.trello || {}, origem: 'trello' };
      if (st === 'prospecto') d.prospectoEm = String(x.desde || agora).slice(0, 10);
      return { id: id, cliente: String(x.cliente), municipio: x.municipio || '', estado: x.estado || '', regional: x.regional || '',
        tecnico: x.tecnico || '', tecnicoEmail: String(x.tecnicoEmail || '').toLowerCase(), status: st, obs: x.obs || '',
        dados: JSON.stringify(d), stake: '[]', logo: '', saidaEm: x.saidaEm || '', motivoSaida: x.motivoSaida || '',
        atualizadoEm: agora, atualizadoPor: user.email + ' (Trello)' };
    });
    // notas
    var existentes = {}; readRows_('Notas').forEach(function (n) { existentes[n.id] = 1; });
    var semCliente = 0, jaGravadas = 0;
    var novasNotas = notas.map(function (n) {
      if (!n || !n.id) return null;
      if (existentes[n.id]) { jaGravadas++; return null; }
      var cid = n.ref ? porRef[n.ref] : String(n.clienteId || '');
      if (!cid || !(porId[cid] || cria[cid] || linhas.some(function (l) { return l.id === cid; }))) { semCliente++; return null; }
      existentes[n.id] = 1;
      return { id: n.id, clienteId: cid, data: n.data || '', texto: n.texto || '', autorEmail: n.autorEmail || '',
        autorNome: n.autorNome || '', origem: 'trello', criadoEm: agora, excluido: '',
        anexos: Array.isArray(n.anexos) && n.anexos.length ? JSON.stringify(n.anexos) : '' };
    }).filter(Boolean);
    var atualizar = Object.keys(extra).filter(function (id) { return porId[id]; });
    var resumo = { ok: true, dryRun: !!req.dryRun, clientesNovos: linhas.length, notasRecebidas: notas.length,
      notasNovas: novasNotas.length, notasJaGravadas: jaGravadas, notasSemCliente: semCliente, clientesComDadosTrello: atualizar.length,
      novos: linhas.map(function (l) { return l.id + ' ' + l.cliente + ' (' + l.status + ')'; }) };
    if (req.dryRun) return resumo;

    if (linhas.length) {
      var arrs = linhas.map(function (l) { return rowArray_('Integra', l); });
      sh.getRange(sh.getLastRow() + 1, 1, arrs.length, arrs[0].length).setNumberFormat('@').setValues(arrs);
    }
    if (novasNotas.length) {
      var nSh = sheet_('Notas'), nArr = novasNotas.map(function (n) { return rowArray_('Notas', n); });
      nSh.getRange(nSh.getLastRow() + 1, 1, nArr.length, nArr[0].length).setNumberFormat('@').setValues(nArr);
    }
    var col = cabecalho_('Integra').indexOf('dados') + 1;
    if (col > 0 && atualizar.length) {
      atualizar.forEach(function (id) {
        var c = porId[id], d = {};
        try { d = c.dados ? JSON.parse(c.dados) : {}; } catch (e) { d = { anterior: c.dados }; }
        if (typeof d !== 'object' || d === null || Array.isArray(d)) d = { anterior: d };
        d.trello = extra[id];
        sh.getRange(c._row, col).setNumberFormat('@').setValue(JSON.stringify(d));
      });
    }
    log_(user.email, 'import_trello_integra', JSON.stringify({ novos: linhas.length, notas: novasNotas.length, dados: atualizar.length }));
    return resumo;
  } finally { lock.releaseLock(); }
}

// Rodar UMA vez no editor (17/12/2026): o Google pede a permissão de "conectar a serviço externo",
// que o login único (entrar_portal) usa para conferir a sessão dos Dashs Leite.
function autorizarLoginDashs() {
  var r = UrlFetchApp.fetch(LOGIN_DASHS_URL, { muteHttpExceptions: true });
  Logger.log('Login dos Dashs respondeu: ' + r.getResponseCode());
}
