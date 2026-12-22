/* ======================= RELATÓRIOS DAS FAZENDAS (Fael, 22/12/2026) =======================
 * A Ana sobe os HTML de cada coleta e o Hub põe cada um na ficha do cliente. O técnico manda pelo WhatsApp um link que
 * só abre aquele relatório (relatorio/#TOKEN), sem login. Segurança do link:
 *  - o token tem 256 bits e vai depois do "#", que o navegador não manda ao site nem ao WhatsApp;
 *  - o arquivo fica privado no Drive do Hub, nunca publicado: só sai por aqui, com o token certo;
 *  - vence em RELATORIO_DIAS e morre na hora quando o relatório é excluído;
 *  - a resposta não traz nenhum dado do cadastro, só o arquivo.
 * Uma linha por relatório na aba Relatorios. Trocar o arquivo mantém a linha e o link: quem já recebeu vê a versão nova. */
var RELATORIO_DIAS = 90;
var MAX_RELATORIO_MB = 20;

function relatorios_() {
  return readRows_('Relatorios').filter(function (r) { return r.excluido !== 'SIM'; });
}
// Vai no bootstrap.
function relatoriosHub_() {
  return relatorios_().map(function (r) { delete r._row; delete r.hash; return r; });
}
function relatorioPorId_(id) {
  return relatorios_().filter(function (r) { return r.id === String(id || ''); })[0] || null;
}
function gravarRelatorio_(r) {
  var arr = rowArray_('Relatorios', r);
  sheet_('Relatorios').getRange(r._row, 1, 1, arr.length).setNumberFormat('@').setValues([arr]);
}
function limpoRelatorio_(r) { var o = {}; Object.keys(r).forEach(function (k) { if (k !== '_row' && k !== 'hash') o[k] = r[k]; }); return o; }
function validadeRelatorio_() { return Utilities.formatDate(new Date(Date.now() + RELATORIO_DIAS * 864e5), 'America/Sao_Paulo', 'yyyy-MM-dd'); }
function hashRelatorio_(bytes) { return Utilities.base64Encode(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, bytes)); }
function tokenRelatorio_() {
  return Utilities.base64EncodeWebSafe(Utilities.computeHmacSha256Signature(
    Utilities.getUuid() + Utilities.getUuid(), PropertiesService.getScriptProperties().getProperty('SECRET') + 'relatorio')).replace(/=+$/, '');
}
function pastaRelatorios_() {
  var root = DriveApp.getFolderById(PropertiesService.getScriptProperties().getProperty('FOLDER_ID'));
  var it = root.getFoldersByName('relatorios');
  return it.hasNext() ? it.next() : root.createFolder('relatorios');
}

// Rafael e Ana. req: { etapaId, clienteId, arquivo, base64, como: 'auto' | 'manual' }
function subirRelatorio_(user, req) {
  var etapa = String(req.etapaId || ''), cid = String(req.clienteId || ''), nome = String(req.arquivo || '').trim().slice(0, 180);
  if (!/^col-20\d{2}-\d{2}$/.test(etapa)) return { ok: false, error: 'Escolha a coleta do relatório.' };
  if (!/\.html?$/i.test(nome) || !req.base64) return { ok: false, error: 'O relatório precisa ser um arquivo HTML.' };
  var cli = readRows_('Clientes').filter(function (c) { return c.id === cid; })[0];
  if (!cli || cli.status !== 'ativo') return { ok: false, error: 'Cliente ativo do Alta CRIA não encontrado.' };
  var bytes = Utilities.base64Decode(req.base64);
  if (!bytes.length) return { ok: false, error: 'Arquivo vazio.' };
  if (bytes.length > MAX_RELATORIO_MB * 1024 * 1024) return { ok: false, error: 'Arquivo acima de ' + MAX_RELATORIO_MB + ' MB.' };
  var hash = hashRelatorio_(bytes), novoArq = null, velho = '';
  var lock = LockService.getScriptLock(); lock.waitLock(30000);
  try {
    var daEtapa = relatorios_().filter(function (r) { return r.etapaId === etapa; });
    // O mesmo arquivo em duas fazendas é sempre engano.
    var outro = daEtapa.filter(function (r) { return r.hash === hash && r.clienteId !== cid; })[0];
    if (outro) return { ok: false, error: 'Este mesmo arquivo já está em outra fazenda (código ' + outro.clienteId + ').' };
    var cur = daEtapa.filter(function (r) { return r.clienteId === cid; })[0];
    if (cur && cur.hash === hash) return { ok: true, relatorio: limpoRelatorio_(cur), igual: true };
    novoArq = pastaRelatorios_().createFile(Utilities.newBlob(bytes, 'text/html', etapa + ' - ' + cid + ' - ' + nome));
    var troca = !!cur;
    if (!cur) cur = { id: 'rel-' + Utilities.getUuid(), etapaId: etapa, clienteId: cid, token: tokenRelatorio_(), criadoEm: nowIso_(),
      criadoPor: user.nome || user.email, aberturas: '0' };
    else { velho = cur.fileId; cur.trocadoEm = nowIso_(); cur.abertoEm = ''; cur.aberturas = '0'; }
    cur.arquivo = nome; cur.fileId = novoArq.getId(); cur.tamanho = String(bytes.length); cur.hash = hash;
    cur.como = req.como === 'auto' ? 'auto' : 'manual'; cur.expiraEm = validadeRelatorio_();
    if (troca) gravarRelatorio_(cur); else appendObj_('Relatorios', cur);
    log_(user.email, troca ? 'relatorio_trocado' : 'relatorio_novo', etapa + ' ' + cid + ' ' + cur.como + ' ' + nome);
    if (velho) try { DriveApp.getFileById(velho).setTrashed(true); } catch (e) {}
    return { ok: true, relatorio: limpoRelatorio_(cur), trocado: troca };
  } catch (e) {
    if (novoArq) try { novoArq.setTrashed(true); } catch (e2) {}
    throw e;
  } finally { lock.releaseLock(); }
}

// Rafael e Ana. O link para de abrir na hora e o arquivo vai para a lixeira do Drive.
function excluirRelatorio_(user, id) {
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    var r = relatorioPorId_(id);
    if (!r) return { ok: false, error: 'Relatório não encontrado.' };
    r.excluido = 'SIM'; r.token = '';
    gravarRelatorio_(r);
    try { DriveApp.getFileById(r.fileId).setTrashed(true); } catch (e) {}
    log_(user.email, 'relatorio_excluido', r.etapaId + ' ' + r.clienteId + ' ' + r.arquivo);
    return { ok: true };
  } finally { lock.releaseLock(); }
}

// Qualquer membro (Hub aberto). Marca como enviado e lança a ação na ficha, uma vez só. req: { id, para: ['nome'], etapaNome }
function relatorioEnviado_(user, req) {
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    var r = relatorioPorId_(req.id);
    if (!r) return { ok: false, error: 'Relatório não encontrado. Recarregue o Hub.' };
    if (r.enviadoEm) return { ok: true, relatorio: limpoRelatorio_(r), ja: true };
    var para = (Array.isArray(req.para) ? req.para : []).map(function (x) { return String(x).trim().slice(0, 80); }).filter(String).slice(0, 10);
    var a = addAcao_(user, { clienteId: r.clienteId, tipo: 'Relatório individual enviado', data: nowIso_().slice(0, 10), participantes: [],
      resumo: 'Relatório' + (req.etapaNome ? ' de ' + String(req.etapaNome).slice(0, 60) : '') + ' enviado pelo WhatsApp' + (para.length ? ' para ' + para.join(', ') : '') + '.',
      detalhes: { origem: 'relatorio', etapaId: r.etapaId, relatorioId: r.id } });
    if (!a.ok) return a;
    r.enviadoEm = nowIso_(); r.enviadoPor = user.nome || user.email; r.enviadoPara = para.join(', '); r.acaoId = a.acao.id;
    gravarRelatorio_(r);
    return { ok: true, relatorio: limpoRelatorio_(r), acao: a.acao };
  } finally { lock.releaseLock(); }
}

// Marcou sem querer: volta para "a enviar" e tira a ação. Quem marcou, admin ou Rafael/Ana.
function relatorioDesfazer_(user, id) {
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    var r = relatorioPorId_(id);
    if (!r || !r.enviadoEm) return { ok: false, error: 'Este relatório não está marcado como enviado.' };
    if (r.enviadoPor !== (user.nome || user.email) && user.perfil !== 'admin' && !user.todos) return { ok: false, error: 'Só quem marcou ou um admin pode desfazer.' };
    var acaoId = r.acaoId;
    if (acaoId) {
      var a = readRows_('Acoes').filter(function (x) { return x.id === acaoId; })[0];
      if (a) sheet_('Acoes').getRange(a._row, cabecalho_('Acoes').indexOf('excluido') + 1).setValue('SIM');
    }
    r.enviadoEm = ''; r.enviadoPor = ''; r.enviadoPara = ''; r.acaoId = '';
    gravarRelatorio_(r);
    log_(user.email, 'relatorio_desfeito', r.etapaId + ' ' + r.clienteId);
    return { ok: true, relatorio: limpoRelatorio_(r), acaoId: acaoId };
  } finally { lock.releaseLock(); }
}

function renovarRelatorio_(user, id) {
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    var r = relatorioPorId_(id);
    if (!r) return { ok: false, error: 'Relatório não encontrado.' };
    r.expiraEm = validadeRelatorio_();
    gravarRelatorio_(r);
    log_(user.email, 'relatorio_renovado', r.etapaId + ' ' + r.clienteId);
    return { ok: true, relatorio: limpoRelatorio_(r) };
  } finally { lock.releaseLock(); }
}

// PÚBLICO, sem login: chamado pela página do cliente. Só devolve o arquivo do token.
function abrirRelatorioPublico_(token) {
  token = String(token || '');
  var nao = { ok: false, error: 'link' };
  if (!/^[A-Za-z0-9_-]{43}$/.test(token)) return nao;
  var r = relatorios_().filter(function (x) { return x.token === token; })[0];
  if (!r) return nao;
  if (!r.expiraEm || r.expiraEm < nowIso_().slice(0, 10)) return { ok: false, error: 'vencido' };
  var b64 = Utilities.base64Encode(DriveApp.getFileById(r.fileId).getBlob().getBytes());
  // Contar a abertura não pode atrapalhar quem está abrindo.
  var lock = LockService.getScriptLock();
  if (lock.tryLock(4000)) {
    try {
      var x = relatorioPorId_(r.id);
      if (x && x.token === token) {
        x.aberturas = String((Number(x.aberturas) || 0) + 1);
        if (!x.abertoEm) x.abertoEm = nowIso_();
        gravarRelatorio_(x);
      }
    } catch (e) {} finally { lock.releaseLock(); }
  }
  return { ok: true, base64: b64 };
}
