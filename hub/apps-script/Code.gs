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
var CODE_MINUTES = 10;
var MAX_CODE_REQUESTS = 5;       // por e-mail, a cada 15 min
var MAX_CODE_ATTEMPTS = 5;       // tentativas de digitar o código
var MAX_FILE_MB = 10;

var TIPOS_ACAO = [
  'Reunião Alta CRIA TÁ ON',
  'Relatório individual enviado',
  'Coleta de dados recebida',
  'Questionário enviado',
  'Visita',
  'Contato (WhatsApp/telefone)',
  'Outro'
];

var SHEETS = {
  Equipe: ['email', 'nome', 'perfil', 'ativo', 'criadoEm', 'foto'],
  Clientes: ['id', 'cliente', 'fazenda', 'municipio', 'estado', 'regional', 'tecnico', 'tecnicoEmail',
    'status', 'vip', 'altaIntegra', 'vacasLact', 'leiteDia', 'contato1', 'tel1', 'cargo1', 'contato2',
    'tel2', 'cargo2', 'email', 'cpfCnpj', 'entrada', 'saidaEm', 'motivoSaida', 'obs', 'notas', 'dados',
    'atualizadoEm', 'atualizadoPor'],
  Acoes: ['id', 'data', 'clienteId', 'tipo', 'ciclo', 'participantes', 'resumo', 'anexos', 'autorEmail',
    'autorNome', 'criadoEm', 'excluido'],
  Log: ['quando', 'email', 'acao', 'detalhe']
};

// Campos do cliente que a equipe pode editar pela ficha.
var CLIENTE_EDITAVEIS = ['cliente', 'fazenda', 'municipio', 'estado', 'regional', 'tecnico', 'tecnicoEmail',
  'vip', 'altaIntegra', 'vacasLact', 'leiteDia', 'contato1', 'tel1', 'cargo1', 'contato2', 'tel2', 'cargo2',
  'email', 'cpfCnpj', 'entrada', 'obs', 'notas'];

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
        MailApp.sendEmail({
          to: para.join(','),
          subject: assunto,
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

function doGet() {
  return json_({ ok: true, app: APP_NAME });
}

function doPost(e) {
  var req;
  try { req = JSON.parse(e.postData.contents); } catch (err) { return json_({ ok: false, error: 'pedido inválido' }); }
  try {
    var a = req.action;
    if (a === 'request_code') return json_(requestCode_(req.email));
    if (a === 'verify_code') return json_(verifyCode_(req.email, req.code));

    var user = auth_(req.token);
    if (!user) return json_({ ok: false, error: 'sessao', message: 'Sessão expirada ou acesso removido. Entre de novo.' });

    switch (a) {
      case 'bootstrap': return json_(bootstrap_(user));
      case 'save_cliente': return json_(saveCliente_(user, req.cliente));
      case 'add_acao': return json_(addAcao_(user, req.acao));
      case 'delete_acao': return json_(deleteAcao_(user, req.id));
      case 'upload_anexo': return json_(uploadAnexo_(user, req));
      case 'get_anexo': return json_(getAnexo_(user, req.fileId));
      case 'painel_dados': return json_(painelDados_(user));
      case 'clientes_dash': return json_(clientesDash_(user));
      case 'save_foto': return json_(saveFoto_(user, req.email, req.foto));
      case 'aprovar_candidato': return json_(adminOnly_(user) || aprovarCandidato_(user, req));
      case 'recusar_candidato': return json_(adminOnly_(user) || recusarCandidato_(user, req));
      case 'list_equipe': return json_(adminOnly_(user) || { ok: true, equipe: readRows_('Equipe') });
      case 'save_membro': return json_(adminOnly_(user) || saveMembro_(user, req.membro));
      case 'import_clientes': return json_(adminOnly_(user) || importClientes_(user, req.rows));
      case 'base_alta': return json_(baseAlta_(user, req.raw));
      case 'import_base_alta': return json_(adminOnly_(user) || importBaseAlta_(user, req.csv, req.nome));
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
      return { email: email, nome: rows[i].nome, perfil: rows[i].perfil === 'admin' ? 'admin' : 'equipe' };
    }
  }
  return null;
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
  MailApp.sendEmail({
    to: email,
    subject: APP_NAME + ': seu código de acesso ' + code,
    htmlBody: '<p>Olá, ' + esc_(m.nome) + '.</p><p>Seu código para entrar no <b>' + APP_NAME + '</b> é:</p>' +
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
  var expires = Date.now() + SESSION_DAYS * 864e5;
  var payload = email + '|' + expires;
  log_(email, 'login', '');
  return { ok: true, token: b64_(payload) + '.' + sign_(payload), email: email, expires: expires, nome: m.nome, perfil: m.perfil };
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

function rowArray_(name, obj) {
  return SHEETS[name].map(function (k) { return obj[k] == null ? '' : String(obj[k]); });
}

function bootstrap_(user) {
  var clientes = readRows_('Clientes').map(function (c) { delete c._row; return c; });
  var acoes = readRows_('Acoes').filter(function (a) { return a.excluido !== 'SIM'; })
    .map(function (a) { delete a._row; return a; });
  var equipe = readRows_('Equipe').filter(function (r) { return String(r.ativo).toUpperCase() === 'SIM'; })
    .map(function (r) { return { email: r.email, nome: r.nome, perfil: r.perfil, foto: r.foto || '' }; });
  var out = { ok: true, user: user, clientes: clientes, acoes: acoes, equipe: equipe, tipos: TIPOS_ACAO };
  if (user.perfil === 'admin') {
    try { out.candidatos = candidatos_(); } catch (e) { out.candidatosErro = String(e.message || e); }
  }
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

function setCelula_(c, nome, valor) {
  var j = c.h.indexOf(nome);
  if (j >= 0) c.sh.getRange(c.linhaN, j + 1).setValue(valor);
}

function aprovarCandidato_(user, req) {
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    var c = linhaCandidato_(req.linha, req.chave); c.linhaN = req.linha;
    var r = c.r;
    var ids = readRows_('Clientes').map(function (x) { return x.id; });
    var id = String(r['Código'] || '').trim();
    if (!id || ids.indexOf(id) >= 0) {
      var max = 0; ids.forEach(function (x) { var n = Number(x); if (n > max) max = n; });
      id = String(max + 1);
    }
    var tec = membro_(req.tecnicoEmail);
    var known = ['Nome de faturamento 1', 'Fazenda', 'Código', 'Responsável', 'Cidade', 'Estado', 'E-mail proprietário', 'Leite/Dia',
      'N Vacas', 'Whats 1', 'Cargo Whats 1', 'Número Whats 1', 'Whats 2', 'Cargo Whats 2', 'Número Whats 2', 'Regional', 'Entrada',
      'Alta Integra', 'Observação', 'Status', 'Situação no Programa'];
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
      obs: r['Observação'], dados: JSON.stringify({ formulario: extra, linhaFormulario: req.linha }),
      atualizadoEm: nowIso_(), atualizadoPor: user.email + ' (aprovação)'
    };
    sheet_('Clientes').appendRow(rowArray_('Clientes', cli));
    // mantém a planilha de cadastros coerente com o fluxo antigo
    if (!String(r['Código'] || '').trim()) setCelula_(c, 'Código', id);
    setCelula_(c, 'Status', 'validado');
    if (!r['Situação no Programa']) setCelula_(c, 'Situação no Programa', 'Ativo');
    if (tec) setCelula_(c, 'Responsável', tec.nome);
    log_(user.email, 'candidato_aprovado', id + ' ' + cli.fazenda);
    if (tec) {
      try {
        MailApp.sendEmail({ to: tec.email, subject: APP_NAME + ': novo cliente para você — ' + (cli.fazenda || cli.cliente),
          htmlBody: '<p>Olá, ' + esc_(tec.nome) + '.</p><p>O cliente <b>' + esc_(cli.fazenda || cli.cliente) + '</b> (' + esc_(cli.municipio) + ') entrou no Alta CRIA e você é o técnico responsável.</p><p>Abra o Hub para ver a ficha e lançar o primeiro contato.</p>' });
      } catch (e) {}
    }
    return { ok: true, cliente: cli };
  } finally { lock.releaseLock(); }
}

function recusarCandidato_(user, req) {
  var c = linhaCandidato_(req.linha, req.chave); c.linhaN = req.linha;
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
  return { ok: true, valores: sh.getDataRange().getDisplayValues() };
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
    if (isNew) {
      if (!c.cliente) return { ok: false, error: 'Informe o nome do cliente.' };
      var maxId = 0;
      rows.forEach(function (r) { var n = Number(r.id); if (n > maxId) maxId = n; });
      cur = { id: c.id ? String(c.id) : String(maxId + 1), status: 'ativo', dados: '{}' };
    }
    var before = JSON.stringify(cur);
    CLIENTE_EDITAVEIS.forEach(function (k) { if (c[k] !== undefined) cur[k] = c[k]; });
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
    log_(user.email, isNew ? 'cliente_novo' : 'cliente_editado', cur.id + ' ' + (isNew ? '' : before.slice(0, 400)));
    delete cur._row;
    return { ok: true, cliente: cur };
  } finally { lock.releaseLock(); }
}

function addAcao_(user, a) {
  if (!a || !a.clienteId || !a.tipo || !a.data) return { ok: false, error: 'Informe cliente, tipo e data.' };
  var obj = {
    id: Utilities.getUuid(), data: a.data, clienteId: a.clienteId, tipo: a.tipo, ciclo: a.ciclo || '',
    participantes: a.participantes || '', resumo: a.resumo || '', anexos: JSON.stringify(a.anexos || []),
    autorEmail: user.email, autorNome: user.nome, criadoEm: nowIso_(), excluido: ''
  };
  sheet_('Acoes').appendRow(rowArray_('Acoes', obj));
  log_(user.email, 'acao_nova', a.clienteId + ' ' + a.tipo);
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
// O dash chama isto ao abrir, com a sessão do Hub de quem está logado.
function clientesDash_(user) {
  var clientes = readRows_('Clientes').map(function (c) { delete c._row; delete c.notas; return c; });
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
    if (novos.length) sh.getRange(sh.getLastRow() + 1, 1, novos.length, SHEETS.Clientes.length).setValues(novos);
    log_(user.email, 'import_clientes', novos.length + ' novos, ' + atual + ' atualizados');
    return { ok: true, novos: novos.length, atualizados: atual };
  } finally { lock.releaseLock(); }
}

/* ======================= BASE DE CLIENTES DA ALTA ======================= */
// Lista de todos os clientes da Alta (vendas de 2025 em diante, Power BI + zip distrital),
// usada na busca do "Novo cliente". Fica num arquivo .csv.gz na pasta privada do Hub.
// O admin atualiza pela tela Importar com o base_clientes_alta.csv.
var BASE_ALTA_ARQ = 'base_clientes_alta.csv.gz';
var BASE_ALTA_COLS = ['cliente', 'cpfCnpj', 'municipio', 'estado', 'regional', 'distrital', 'gerReg', 'vendedor', 'perfil', 'ult', 'valor'];

function baseAlta_(user, raw) {
  var props = PropertiesService.getScriptProperties();
  var id = props.getProperty('BASE_ALTA_ID');
  if (!id) return { ok: true, vazia: true };
  var info = {};
  try { info = JSON.parse(props.getProperty('BASE_ALTA_INFO') || '{}'); } catch (e) {}
  var blob = DriveApp.getFileById(id).getBlob();
  if (raw) return { ok: true, info: info, csv: Utilities.ungzip(blob.setContentType('application/x-gzip')).getDataAsString('UTF-8') };
  return { ok: true, info: info, gz: Utilities.base64Encode(blob.getBytes()) };
}

function importBaseAlta_(user, csv, nome) {
  if (!csv) return { ok: false, error: 'arquivo vazio' };
  var head = String(csv).split(/\r?\n/, 1)[0].replace(/^\uFEFF/, '').split(',').map(function (h) { return h.trim(); });
  var falta = BASE_ALTA_COLS.filter(function (k) { return head.indexOf(k) < 0; });
  if (falta.length) return { ok: false, error: 'Este não é o base_clientes_alta.csv: faltam as colunas ' + falta.join(', ') + '.' };
  var n = String(csv).split(/\n/).filter(function (l) { return l.trim(); }).length - 1;
  var lock = LockService.getScriptLock(); lock.waitLock(30000);
  try {
    var props = PropertiesService.getScriptProperties();
    var root = DriveApp.getFolderById(props.getProperty('FOLDER_ID'));
    var gz = Utilities.gzip(Utilities.newBlob(csv, 'text/csv', 'base.csv'), BASE_ALTA_ARQ);
    var f = root.createFile(gz);
    var old = props.getProperty('BASE_ALTA_ID');
    if (old) { try { DriveApp.getFileById(old).setTrashed(true); } catch (e) {} }
    var info = { n: n, em: nowIso_(), por: user.email, arquivo: String(nome || '') };
    props.setProperty('BASE_ALTA_ID', f.getId());
    props.setProperty('BASE_ALTA_INFO', JSON.stringify(info));
    log_(user.email, 'import_base_alta', n + ' clientes ' + info.arquivo);
    return { ok: true, n: n, info: info };
  } finally { lock.releaseLock(); }
}

/* ======================= UTIL ======================= */

function log_(email, acao, detalhe) {
  try { sheet_('Log').appendRow([nowIso_(), email, acao, String(detalhe || '').slice(0, 1000)]); } catch (e) {}
}
function nowIso_() { return Utilities.formatDate(new Date(), 'America/Sao_Paulo', "yyyy-MM-dd'T'HH:mm:ss"); }
function esc_(s) { return String(s || '').replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
