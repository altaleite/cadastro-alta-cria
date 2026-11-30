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
  Equipe: ['email', 'nome', 'perfil', 'ativo', 'criadoEm'],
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
  Logger.log('Pronto. Agora: Implantar > Nova implantação > App da Web.');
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
      case 'list_equipe': return json_(adminOnly_(user) || { ok: true, equipe: readRows_('Equipe') });
      case 'save_membro': return json_(adminOnly_(user) || saveMembro_(user, req.membro));
      case 'import_clientes': return json_(adminOnly_(user) || importClientes_(user, req.rows));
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
    .map(function (r) { return { email: r.email, nome: r.nome, perfil: r.perfil }; });
  return { ok: true, user: user, clientes: clientes, acoes: acoes, equipe: equipe, tipos: TIPOS_ACAO };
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

/* ======================= UTIL ======================= */

function log_(email, acao, detalhe) {
  try { sheet_('Log').appendRow([nowIso_(), email, acao, String(detalhe || '').slice(0, 1000)]); } catch (e) {}
}
function nowIso_() { return Utilities.formatDate(new Date(), 'America/Sao_Paulo', "yyyy-MM-dd'T'HH:mm:ss"); }
function esc_(s) { return String(s || '').replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
