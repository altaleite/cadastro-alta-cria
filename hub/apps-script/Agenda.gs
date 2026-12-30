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

/* ---------- agenda do ano por e-mail a distritais e regionais (Fael, 30/12/2026) ----------
 * Botão na aba Agenda (hub/js/agenda-rep.js). O e-mail é montado na hora com as datas da aba Agenda, inclusive as de VIP,
 * e entra na fila dos lembretes: quem envia é a conta altacriabr, um e-mail por pessoa. Só Ana e Rafael enviam.
 * Quem já recebeu a mesma agenda não recebe de novo; se as datas mudarem, dá para enviar a atualizada a todos. */
var AGREP_ETAPA = 'agenda-rep'; // coluna etapa da fila

function agendaRepMsg_() {
  var hoje = lembHoje_(), todas = agenda_(); if (!todas.length) return null;
  var ano = ((todas.filter(function (e) { return e.fim >= hoje; })[0] || todas[todas.length - 1]).ini).slice(0, 4);
  var L = todas.filter(function (e) { return e.ini.slice(0, 4) === ano; });
  var per = function (a, b) { return lembPeriodo_(a, b).replace(/ de \d{4}$/, ''); };
  var de = function (a, b) { var t = per(a, b); return a === b || / e /.test(t) ? 'em ' + t : 'de ' + t; };
  var lista = function (l) { return l.length > 1 ? l.slice(0, -1).join(', ') + ' e ' + l[l.length - 1] : l[0]; };
  var vip = '<span style="background:#ffbf1f;color:#14213d;font-weight:bold;font-size:12px;padding:1px 6px">Só VIP</span> ';
  var porTec = [], linhas = L.map(function (e) {
    var mes = LEMB_MESES[Number(e.ini.slice(5, 7)) - 1], q = e.tipo === 'questionario', obrig = !q && e.ini.slice(5, 7) === '08', on = 'Não há';
    mes = mes.charAt(0).toUpperCase() + mes.slice(1);
    if (e.taon) {
      var g = {}, nomes = Object.keys(e.taon.tec).sort();
      nomes.forEach(function (n) { var f = e.taon.tec[n], k = f.join(); (g[k] = g[k] || { f: f, quem: [] }).quem.push(n); });
      var ks = Object.keys(g).sort(), js = ks.map(function (k) { return g[k].f; });
      if (!js.length && e.taon.padrao) js = [e.taon.padrao];
      if (js.length) {
        on = (e.taon.publico === 'vip' ? vip : '') + per(js.map(function (f) { return f[0]; }).sort()[0], js.map(function (f) { return f[1]; }).sort().pop());
        porTec.push('<b>' + mes + (e.taon.publico === 'vip' ? ' (VIP)' : '') + ':</b> ' + (ks.length > 1 ? ks.map(function (k) { return esc_(lista(g[k].quem)) + ', ' + de(g[k].f[0], g[k].f[1]); }).join('; ') : 'todos os técnicos ' + de(js[0][0], js[0][1])) + '.');
      }
    }
    return [mes, e.publico === 'vip' ? vip : 'Todas as fazendas', (q ? '<b>Questionário on-line obrigatório</b>, ' : obrig ? '<b>Envio obrigatório</b>, ' : '') + (q || obrig ? de(e.ini, e.fim) : per(e.ini, e.fim)), on];
  });
  var td = 'padding:8px 10px 8px 0;border-bottom:1px solid #dfe5f0;vertical-align:top;text-align:left;', h = function (t) { return '<p style="margin:18px 0 6px;font-size:16px;font-weight:bold;color:#0F2C66">' + t + '</p>'; };
  var quest = L.filter(function (e) { return e.tipo === 'questionario'; })[0], ago = L.some(function (e) { return e.tipo === 'coleta' && e.ini.slice(5, 7) === '08'; });
  var corpo = '<p style="margin:0 0 14px">Segue a agenda do Alta CRIA em ' + ano + ', com as datas gerais e as exclusivas das fazendas VIP.</p>' +
    '<p style="margin:0 0 14px"><b>Uso interno da Alta: não encaminhe a clientes.</b> Para eles, use o <a href="' + GUIA_CRIA_URL + '" style="color:#153D88;font-weight:bold">guia do programa</a>, que tem só as datas gerais.</p>' +
    '<table width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;font-size:14px"><tr>' +
    ['Mês', 'Quem participa', 'Envio de dados', 'Alta CRIA Tá On'].map(function (t) { return '<th style="' + td + 'color:#153D88">' + t + '</th>'; }).join('') + '</tr>' +
    linhas.map(function (l) { return '<tr>' + l.map(function (c, i) { return '<td style="' + td + '">' + (i ? c : '<b>' + c + '</b>') + '</td>'; }).join('') + '</tr>'; }).join('') + '</table>' +
    (porTec.length ? h('Datas do Tá On por técnico') + porTec.map(function (t) { return '<p style="margin:0 0 8px">' + t + '</p>'; }).join('') : '') +
    (quest && ago ? h('Regra que vale para todas') + '<p style="margin:0 0 14px">A fazenda sai do programa se não preencher o questionário de ' + LEMB_MESES[Number(quest.ini.slice(5, 7)) - 1] + ' ou não enviar os dados de agosto.</p>' : '') +
    '<p style="margin:18px 0 0">Qualquer dúvida, é só responder a este e-mail.</p><p style="margin:14px 0 0"><b>Equipe Alta CRIA</b></p>';
  return { ano: ano, corpo: corpo, versao: conferenciaHash_(JSON.stringify([ano, linhas, porTec])) };
}
function agendaRepLinha_(id, etapa, m, nome, email, extra) {
  var p = nomeBonito_(String(nome || '').trim().split(/\s+/)[0]), ola = 'Olá' + (p ? ', ' + p : '') + '!';
  var corpo = '<p style="margin:0 0 14px">' + esc_(ola) + '</p>' + m.corpo;
  var texto = corpo.replace(/<a href="([^"]+)"[^>]*>(.*?)<\/a>/g, '$2 ($1)').replace(/<\/t[dh]>(?=<t)/g, ' | ').replace(/<\/tr>/g, '\n').replace(/<\/(p|table)>/g, '\n\n').replace(/<[^>]+>/g, '')
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&').trim();
  return { id: id, etapa: etapa, para: email, assunto: (extra || '') + 'Agenda do Alta CRIA em ' + m.ano + ' (uso interno)', html: molduraEmail_('Agenda do Alta CRIA em ' + m.ano, corpo), texto: texto, criadoEm: nowIso_() };
}
// Uma vez por e-mail, mesmo de quem responde por mais de uma regional. Já tem = na fila ou enviado com esta mesma agenda.
function agendaRepSituacao_(m, fila) {
  var ja = {}, vistos = {}, o = { pessoas: [], faltam: [], semEmail: [], enviados: 0, espera: 0, erros: [], antes: false };
  fila.forEach(function (r) {
    if (r.etapa !== AGREP_ETAPA || r.cancelado) return;
    if (r.id.split('|')[1] !== m.versao) { if (r.status !== 'erro') o.antes = true; return; }
    if (r.status === 'erro') { o.erros.push({ para: r.para, erro: r.erro }); return; }
    ja[r.para] = 1;
    if (r.status === 'enviado') o.enviados++; else if (r.status) o.erros.push({ para: r.para, erro: 'envio interrompido: confira na caixa de enviados' }); else o.espera++;
  });
  representantes_().forEach(function (r) {
    if (r.papel !== 'Distrital' && r.papel !== 'Regional') return;
    var e = String(r.email || '').trim().toLowerCase();
    if (!emailOk_(e)) { o.semEmail.push(nomeBonito_(r.nome) || r.regional); return; }
    if (vistos[e]) return; vistos[e] = 1;
    var x = { papel: r.papel, nome: nomeBonito_(r.nome), regional: r.regional, email: e };
    o.pessoas.push(x); if (!ja[e]) o.faltam.push(x);
  });
  o.erros = o.erros.filter(function (x) { return !ja[x.para] || /interrompido/.test(x.erro); });
  return o;
}
function agendaRepPainel_(user) {
  var m = agendaRepMsg_(), ss = lembFila_(false);
  if (!m) return { ok: false, error: 'A agenda está vazia.' };
  if (!ss) return { ok: false, error: 'A fila de e-mails ainda não foi ligada no servidor.' };
  var o = agendaRepSituacao_(m, lembLer_(ss, 'Fila')), ex = agendaRepLinha_('', '', m, user.nome, user.email);
  o.ok = true; o.ano = m.ano; o.versao = m.versao; o.assunto = ex.assunto; o.html = ex.html;
  o.ultimo = jsonObj_(PropertiesService.getScriptProperties().getProperty('AGENDA_REP_ENVIO'));
  return o;
}
function agendaRepTeste_(user) {
  var m = agendaRepMsg_(), ss = lembFila_(false);
  if (!m || !ss) return { ok: false, error: m ? 'A fila de e-mails ainda não foi ligada no servidor.' : 'A agenda está vazia.' };
  lembPoe_(ss, 'Fila', [agendaRepLinha_(['teste', AGREP_ETAPA, Utilities.getUuid().slice(0, 8)].join('|'), 'teste', m, user.nome, user.email, '[TESTE] ')]);
  log_(user.email, 'agenda_rep_teste', m.versao);
  return { ok: true, para: user.email };
}
// versao e n = o que a pessoa viu na tela. Se a agenda ou a lista mudou depois, nada sai e ela confere de novo.
function agendaRepEnviar_(user, req) {
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    var m = agendaRepMsg_(), ss = lembFila_(false);
    if (!m || !ss) return { ok: false, error: m ? 'A fila de e-mails ainda não foi ligada no servidor.' : 'A agenda está vazia.' };
    var o = agendaRepSituacao_(m, lembLer_(ss, 'Fila'));
    if (req.versao !== m.versao || req.n !== o.faltam.length) return { ok: false, mudou: true, error: 'A agenda ou a lista mudou depois que você abriu. Confira de novo e envie.' };
    if (!o.faltam.length) return { ok: false, error: 'Todos já receberam esta agenda.' };
    // Agenda nova: a versão antiga que ainda não saiu é cancelada, para ninguém receber duas.
    var sh = ss.getSheetByName('Fila'), col = LEMB_CAB.Fila.indexOf('cancelado') + 1;
    lembLer_(ss, 'Fila').forEach(function (r) { if (r.etapa === AGREP_ETAPA && r.id.split('|')[1] !== m.versao && !r.status && !r.cancelado) sh.getRange(r._row, col).setValue(nowIso_()); });
    lembPoe_(ss, 'Fila', o.faltam.map(function (x) { return agendaRepLinha_([AGREP_ETAPA, m.versao, Utilities.getUuid().slice(0, 8)].join('|'), AGREP_ETAPA, m, x.nome, x.email, o.antes ? 'Atualizada: ' : ''); }));
    PropertiesService.getScriptProperties().setProperty('AGENDA_REP_ENVIO', JSON.stringify({ por: user.nome || user.email, em: nowIso_(), n: o.faltam.length }));
    log_(user.email, 'agenda_rep_enviada', m.versao + ' ' + o.faltam.length + ' pessoas');
    return { ok: true, n: o.faltam.length };
  } finally { lock.releaseLock(); }
}
