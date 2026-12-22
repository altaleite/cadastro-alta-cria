/**
 * ALTA CRIA HUB — agenda do ano, ações prioritárias e reuniões agendadas (Fael, 22/12/2026)
 * -----------------------------------------------------------------------------------------
 * Arquivo separado do Code.gs, no MESMO projeto do Apps Script do Hub
 * (no editor: + ao lado de "Arquivos" > Script > nome "Agenda").
 *
 * A agenda mora na aba Coletas da planilha: cada linha é uma etapa do ano (coleta de dados ou questionário), com as
 * datas na coluna "agenda" (JSON). Rafael e Ana editam as datas pela aba Agenda do Hub. As datas abaixo só entram uma
 * vez, na primeira chamada depois de publicar; depois disso o que vale é a planilha.
 * A leitura pela tela é a mesma, em hub/js/agenda.js (lerEtapa): mexeu em uma, mexa na outra.
 */

// Datas passadas pelo Fael em 22/12/2026. Técnico fora da lista usa a janela "padrao" até ele definir outra.
var AGENDA_2027 = [
  { id: 'col-2027-01', nome: 'Coleta jan/27', tipo: 'coleta', publico: 'todos', data: '2027-01-11', agenda: {
    fim: '2027-01-13', lembretes: ['2027-01-04'], analise: '2027-01-14', envio: '2027-01-15',
    taon: { publico: 'todos', padrao: ['2027-01-25', '2027-01-29'], tec: {
      'Ana Luiza Resende': ['2027-01-25', '2027-01-29'], 'Bianca Ribeiro de Souza': ['2027-01-25', '2027-01-29'],
      'Itamar Aguiar': ['2027-01-25', '2027-01-29'], 'Paula Marques Tiveron': ['2027-01-18', '2027-01-22'],
      'Rafael Alves de Azevedo': ['2027-02-01', '2027-02-05'], 'Rayce Aparecida Ferreira': ['2027-01-25', '2027-01-29'] } } } },
  { id: 'col-2027-04', nome: 'Coleta abr/27', tipo: 'coleta', publico: 'todos', data: '2027-04-05', agenda: {
    fim: '2027-04-06', lembretes: ['2027-04-01'], analise: '2027-04-09', envio: '2027-04-09',
    envioTec: { 'Bianca Ribeiro de Souza': '2027-04-12', 'Itamar Aguiar': '2027-04-12' },
    taon: { publico: 'vip', padrao: ['2027-04-12', '2027-04-14'], tec: {
      'Ana Luiza Resende': ['2027-04-12', '2027-04-14'], 'Bianca Ribeiro de Souza': ['2027-04-14', '2027-04-16'],
      'Itamar Aguiar': ['2027-04-14', '2027-04-16'], 'Paula Marques Tiveron': ['2027-04-12', '2027-04-14'],
      'Rafael Alves de Azevedo': ['2027-04-12', '2027-04-14'], 'Rayce Aparecida Ferreira': ['2027-04-12', '2027-04-14'] } } } },
  { id: 'col-2027-07', nome: 'Questionário jul/27', tipo: 'questionario', publico: 'todos', data: '2027-07-05', agenda: {
    fim: '2027-07-09', lembretes: ['2027-07-01', '2027-07-02'] } },
  { id: 'col-2027-08', nome: 'Coleta ago/27', tipo: 'coleta', publico: 'todos', data: '2027-08-04', agenda: {
    fim: '2027-08-09', lembretes: ['2027-08-02'], analise: '2027-08-16', envio: '2027-08-17',
    taon: { publico: 'todos', padrao: ['2027-08-23', '2027-08-27'], tec: {
      'Ana Luiza Resende': ['2027-08-23', '2027-08-27'], 'Bianca Ribeiro de Souza': ['2027-08-23', '2027-08-27'],
      'Itamar Aguiar': ['2027-08-23', '2027-08-27'], 'Paula Marques Tiveron': ['2027-08-23', '2027-08-27'],
      'Rafael Alves de Azevedo': ['2027-08-23', '2027-08-27'], 'Rayce Aparecida Ferreira': ['2027-08-23', '2027-08-27'] } } } },
  { id: 'col-2027-10', nome: 'Coleta out/27', tipo: 'coleta', publico: 'vip', data: '2027-10-04', agenda: {
    fim: '2027-10-05', lembretes: ['2027-10-01'], analise: '2027-10-07', envio: '2027-10-08',
    taon: { publico: 'vip', padrao: ['2027-10-13', '2027-10-15'], tec: {
      'Ana Luiza Resende': ['2027-10-13', '2027-10-15'], 'Bianca Ribeiro de Souza': ['2027-10-13', '2027-10-15'],
      'Itamar Aguiar': ['2027-10-13', '2027-10-15'], 'Paula Marques Tiveron': ['2027-10-13', '2027-10-15'],
      'Rafael Alves de Azevedo': ['2027-10-13', '2027-10-15'], 'Rayce Aparecida Ferreira': ['2027-10-13', '2027-10-15'] } } } }
];

// Chamada por garantirEsquema_ (já com a trava e com as colunas novas criadas). Só cria o que não existe, uma vez.
function semearAgenda_() {
  var props = PropertiesService.getScriptProperties();
  if (props.getProperty('AGENDA_2027')) return;
  var ja = {};
  readRows_('Coletas').forEach(function (r) { ja[r.id] = 1; });
  AGENDA_2027.forEach(function (e) {
    if (ja[e.id]) return;
    appendObj_('Coletas', { id: e.id, nome: e.nome, data: e.data, tipo: e.tipo, publico: e.publico,
      agenda: JSON.stringify(e.agenda), criadoEm: nowIso_(), criadoPor: 'agenda 2027', excluido: '' });
  });
  props.setProperty('AGENDA_2027', nowIso_());
  log_('sistema', 'agenda_2027', AGENDA_2027.length + ' etapas');
}

// Etapas do ano em ordem de data, prontas para usar no servidor (lembretes por e-mail, relatórios).
function agenda_() {
  return readRows_('Coletas').filter(function (r) { return r.excluido !== 'SIM'; }).map(function (r) {
    var a = jsonObj_(r.agenda), t = a.taon || {};
    return { id: r.id, coletaId: r.id, tipo: r.tipo || 'coleta', nome: r.nome, publico: r.publico || 'todos',
      lembretes: a.lembretes || [], ini: r.data, fim: a.fim || r.data, analise: a.analise || '', envio: a.envio || '',
      envioTec: a.envioTec || {}, taon: t.publico ? { publico: t.publico, padrao: t.padrao || null, tec: t.tec || {} } : null };
  }).sort(function (x, y) { return x.ini < y.ini ? -1 : x.ini > y.ini ? 1 : 0; });
}

/* ---------- edição da etapa (chamada por saveColeta_) ---------- */
function ehData_(s) { return /^20\d{2}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(String(s || '')); }
function faixaOk_(f) { return Array.isArray(f) && f.length === 2 && ehData_(f[0]) && ehData_(f[1]) && f[0] <= f[1]; }
// Devolve o texto do erro, ou '' se gravou os campos em cur.
function agendaCampos_(cur, c) {
  if (c.tipo !== undefined) cur.tipo = c.tipo === 'questionario' ? 'questionario' : 'coleta';
  if (c.publico !== undefined) cur.publico = c.publico === 'vip' ? 'vip' : 'todos';
  if (c.agenda === undefined) return '';
  var a = c.agenda || {}, o = {}, erro = '';
  if (a.fim) { if (!ehData_(a.fim) || a.fim < cur.data) return 'O fim não pode ser antes do início.'; o.fim = a.fim; }
  o.lembretes = (a.lembretes || []).filter(Boolean);
  if (!o.lembretes.every(ehData_)) return 'Confira as datas de lembrete.';
  ['analise', 'envio'].forEach(function (k) { if (a[k]) { if (!ehData_(a[k])) erro = 'Confira as datas de análise e envio.'; o[k] = a[k]; } });
  if (a.envioTec) {
    o.envioTec = {};
    Object.keys(a.envioTec).forEach(function (n) { if (!ehData_(a.envioTec[n])) erro = 'Confira a data de envio de ' + n + '.'; o.envioTec[n] = a.envioTec[n]; });
  }
  if (a.taon && a.taon.publico) {
    if (!faixaOk_(a.taon.padrao)) return 'Informe o início e o fim do tá-on (o fim não pode ser antes do início).';
    o.taon = { publico: a.taon.publico === 'vip' ? 'vip' : 'todos', padrao: a.taon.padrao, tec: {} };
    Object.keys(a.taon.tec || {}).forEach(function (n) { if (!faixaOk_(a.taon.tec[n])) erro = 'Confira as datas de tá-on de ' + n + '.'; o.taon.tec[n] = a.taon.tec[n]; });
  }
  if (erro) return erro;
  cur.agenda = JSON.stringify(o);
  return '';
}

/* ---------- ações prioritárias marcadas como feitas ----------
 * Uma linha por pendência (chave montada pela tela, ex.: "taon-conf:<id da ação>"). Desfazer grava excluido = SIM. */
function prioFeitas_() {
  var o = {};
  readRows_('Prioridades').forEach(function (r) { if (r.excluido !== 'SIM') o[r.chave] = { em: r.feitoEm, por: r.feitoPor }; });
  return o;
}
function prioFeita_(user, req) {
  var chave = String(req.chave || '').trim();
  if (!chave || chave.length > 160) return { ok: false, error: 'Pendência inválida.' };
  if (!podeCliente_(user, req.clienteId)) return { ok: false, error: 'Cliente não encontrado.' };
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    var cur = null;
    readRows_('Prioridades').forEach(function (r) { if (r.chave === chave) cur = r; });
    var novo = !cur;
    if (novo) cur = { chave: chave };
    cur.clienteId = String(req.clienteId);
    cur.feitoEm = nowIso_(); cur.feitoPor = user.nome || user.email; cur.excluido = req.desfazer ? 'SIM' : '';
    if (novo) appendObj_('Prioridades', cur);
    else { var arr = rowArray_('Prioridades', cur); sheet_('Prioridades').getRange(cur._row, 1, 1, arr.length).setValues([arr]); }
    log_(user.email, req.desfazer ? 'prioridade_desfeita' : 'prioridade_feita', cur.clienteId + ' ' + chave);
    return { ok: true, chave: chave, feita: req.desfazer ? null : { em: cur.feitoEm, por: cur.feitoPor } };
  } finally { lock.releaseLock(); }
}

/* ---------- completar uma ação que já existe ----------
 * Reunião agendada (detalhes.situacao = 'agendada') pode ser completada por qualquer membro, como no resto do Hub aberto.
 * As outras, só por quem lançou, Rafael, Ana ou um admin. "detalhes" é somado ao que já existe. */
function atualizarAcao_(user, req) {
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    var cur = null;
    readRows_('Acoes').forEach(function (r) { if (r.id === String(req.id || '') && r.excluido !== 'SIM') cur = r; });
    if (!cur) return { ok: false, error: 'Ação não encontrada.' };
    var det;
    try { det = JSON.parse(cur.detalhes || '{}') || {}; } catch (e) { return { ok: false, error: 'Esta ação está com erro no cadastro. Avise o Rafael Azevedo.' }; }
    if (det.situacao !== 'agendada' && cur.autorEmail !== user.email && user.perfil !== 'admin' && !user.todos)
      return { ok: false, error: 'Só quem lançou, o Rafael ou a Ana podem alterar esta ação.' };
    if (req.data !== undefined) {
      if (!ehData_(req.data)) return { ok: false, error: 'Data inválida.' };
      cur.data = req.data;
    }
    if (req.resumo !== undefined) cur.resumo = String(req.resumo);
    if (Array.isArray(req.participantes)) {
      var part = req.participantes.map(function (p) { return { nome: String(p.nome || '').trim(), funcao: String(p.funcao || '').trim() }; })
        .filter(function (p) { return p.nome || p.funcao; });
      cur.participantes = part.length ? JSON.stringify(part) : '';
    }
    if (req.detalhes && typeof req.detalhes === 'object') Object.keys(req.detalhes).forEach(function (k) { det[k] = req.detalhes[k]; });
    det.alteradoEm = nowIso_(); det.alteradoPor = user.nome || user.email;
    cur.detalhes = JSON.stringify(det);
    var arr = rowArray_('Acoes', cur);
    sheet_('Acoes').getRange(cur._row, 1, 1, arr.length).setValues([arr]);
    log_(user.email, 'acao_alterada', cur.clienteId + ' ' + cur.tipo + ' ' + (det.situacao || ''));
    delete cur._row; cur.tipo = tipoAtual_(cur.tipo);
    return { ok: true, acao: cur };
  } finally { lock.releaseLock(); }
}
