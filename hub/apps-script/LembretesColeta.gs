/**
 * ALTA CRIA HUB — lembretes de coleta de dados e do questionário por e-mail (Fael, 22/12/2026)
 * -------------------------------------------------------------------------------------------
 * Arquivo separado, no MESMO projeto do Apps Script do Hub (+ ao lado de "Arquivos" > Script > "LembretesColeta").
 *
 * Como funciona:
 *   1. As datas vêm da Agenda (agenda_(), aba Coletas). Nada de data escrita aqui.
 *   2. rotinaLembretes() roda de hora em hora: na data do lembrete monta a lista de quem ainda não enviou e põe na
 *      planilha "Fila de lembretes". Quem enviar depois disso tem o e-mail cancelado antes de sair.
 *   3. Quem envia é o script da conta altacriabr@gmail.com (LembretesEnvio.gs), que lê a mesma planilha.
 *   4. Nada sai para cliente sem Rafael ou Ana clicar em "Liberar" na aba Agenda. A liberação é por etapa.
 *
 * Ligar (uma vez, no editor): escolha instalarLembretes e clique em Executar.
 */
var LEMB_CONTA = 'altacriabr@gmail.com';
var LEMB_HORA_INI = 8, LEMB_HORA_FIM = 18;
var LEMB_AVISO_DIAS = 4; // avisa Ana e Rafael (APROVA_NOVOS) por e-mail quando falta isso e a etapa não foi liberada
var LEMB_ANEXO_IDEAGRI = 'Consulta SQL do Ideagri'; // nome na aba Documentos
var LEMB_CAB = {
  // status e o que vem depois são escritos só pelo script de envio; cancelado, só pelo Hub.
  Fila: ['id', 'etapa', 'lembrete', 'clienteId', 'fazenda', 'para', 'assunto', 'html', 'texto', 'anexo', 'criadoEm', 'cancelado', 'status', 'quando', 'erro'],
  Anexos: ['nome', 'mime', 'parte', 'b64'],
  Status: ['chave', 'valor']
};
// Endereço do questionário online. A propriedade QUESTIONARIO_URL vale mais que esta, se existir.
var LEMB_QUEST_URL = 'https://script.google.com/macros/s/AKfycbw1zIn_bEKJnIRQhOoAmt5iOxoDVYw4NZtxAlDxIaN8Y5yvXAH1wwC8Cq9Vwj5FCqYvtg/exec';

/* ======================= LIGAR ======================= */
function instalarLembretes() {
  var ss = lembFila_(true);
  ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === 'rotinaLembretes') ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('rotinaLembretes').timeBased().everyHours(1).create();
  Logger.log('Fila de lembretes: ' + ss.getId());
}

function lembFila_(criar) {
  var p = PropertiesService.getScriptProperties(), id = p.getProperty('LEMBRETES_FILA_ID');
  if (id) return SpreadsheetApp.openById(id);
  if (!criar) return null;
  var ss = SpreadsheetApp.create('Alta CRIA — Fila de lembretes (não editar à mão)');
  Object.keys(LEMB_CAB).forEach(function (n) {
    var sh = ss.insertSheet(n), h = LEMB_CAB[n];
    sh.getRange(1, 1, sh.getMaxRows(), h.length).setNumberFormat('@');
    sh.getRange(1, 1, 1, h.length).setValues([h]).setFontWeight('bold');
    sh.setFrozenRows(1);
  });
  ss.getSheets().forEach(function (s) { if (!LEMB_CAB[s.getName()]) ss.deleteSheet(s); });
  ss.addEditor(LEMB_CONTA);
  p.setProperty('LEMBRETES_FILA_ID', ss.getId());
  return ss;
}
function lembLer_(ss, nome) {
  var v = ss.getSheetByName(nome).getDataRange().getDisplayValues(), h = v[0];
  return v.slice(1).map(function (l, i) { var o = { _row: i + 2 }; h.forEach(function (k, j) { o[k] = l[j]; }); return o; })
    .filter(function (o) { return o[h[0]]; });
}
function lembPoe_(ss, nome, objs) {
  if (!objs.length) return;
  var sh = ss.getSheetByName(nome), h = LEMB_CAB[nome], r = sh.getLastRow() + 1;
  if (r + objs.length > sh.getMaxRows()) sh.insertRowsAfter(sh.getMaxRows(), objs.length + 50);
  sh.getRange(r, 1, objs.length, h.length).setNumberFormat('@')
    .setValues(objs.map(function (o) { return h.map(function (k) { return o[k] == null ? '' : String(o[k]); }); }));
}

/* ======================= QUEM RECEBE ======================= */
function lembHoje_() { return Utilities.formatDate(new Date(), 'America/Sao_Paulo', 'yyyy-MM-dd'); }
function lembIso_(s) { // "31/08/2026" ou "2026-08-31..." -> "2026-08-31"
  var m = String(s || '').match(/^(\d{2})\/(\d{2})\/(\d{4})/);
  return m ? m[3] + '-' + m[2] + '-' + m[1] : String(s || '').slice(0, 10);
}
function lembEmails_(c) {
  var t = [c.email], vistos = {};
  try { (JSON.parse(c.contatos || '[]') || []).forEach(function (x) { t.push(x.email); }); } catch (e) {}
  return (t.join(' ').match(/[^\s;,<>()"]+@[^\s;,<>()"]+\.[A-Za-z]{2,}/g) || [])
    .map(function (e) { return e.toLowerCase(); }).filter(function (e) { return vistos[e] ? false : (vistos[e] = true); });
}
// DairyComp (DCU e MyDC): a equipe coleta direto, a fazenda não envia arquivo.
function lembSistema_(c) {
  var s = String(jsonObj_(c.dados).software || '').trim().toLowerCase();
  if (/ideagri/.test(s)) return 'ideagri';
  if (/dcu|mydc|dairy/.test(s)) return 'dairycomp';
  return s === 'excel' ? 'excel' : 'outro';
}
/* Clientes ativos da etapa, separados em quem ainda deve e quem já resolveu. A mesma regra vale na tela (lembretes.js). */
function lembAlvo_(et, clientes, quest) {
  var out = { falta: [], ok: 0, semEmail: [] };
  clientes.forEach(function (c) {
    if (c.status !== 'ativo' || (et.publico === 'vip' && String(c.vip).toUpperCase() !== 'SIM')) return;
    var m = (jsonObj_(c.dados).coletas || {})[et.coletaId || et.id] || {}, ent = lembIso_(c.entrada);
    if (m.s === 'na' || (ent && ent > et.ini && m.s !== 'falta')) return;
    if (m.s === 'ok' || (et.tipo === 'questionario' && quest[c.id] && quest[c.id] >= lembPrimeiro_(et))) { out.ok++; return; }
    c._para = lembEmails_(c);
    if (c._para.length) out.falta.push(c); else out.semEmail.push(c);
  });
  return out;
}
function lembDatas_(et) { return (et.lembretes || []).filter(function (d) { return /^\d{4}-\d{2}-\d{2}$/.test(d); }).sort(); }
function lembPrimeiro_(et) { return lembDatas_(et)[0] || et.ini; }
function lembEtapas_() { return agenda_().filter(function (e) { return e.ini && e.fim && lembDatas_(e).length; }); }
function lembOk_() { return jsonObj_(PropertiesService.getScriptProperties().getProperty('LEMBRETES_OK')); }
function lembQuestUrl_() { return PropertiesService.getScriptProperties().getProperty('QUESTIONARIO_URL') || LEMB_QUEST_URL; }

/* ======================= TEXTO ======================= */
var LEMB_MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
function lembPeriodo_(a, b) { // "11 a 13 de janeiro de 2027"
  var x = a.split('-'), y = b.split('-'), f = function (p, ano) { return Number(p[2]) + ' de ' + LEMB_MESES[p[1] - 1] + (ano ? ' de ' + p[0] : ''); };
  if (a === b) return f(x, true);
  return x[0] + x[1] === y[0] + y[1] ? Number(x[2]) + (Number(y[2]) - Number(x[2]) === 1 ? ' e ' : ' a ') + f(y, true) : f(x) + ' a ' + f(y, true);
}
function lembMotivo_(et) {
  var ano = Number(et.ini.slice(0, 4)), m = Number(et.ini.slice(5, 7));
  if (et.tipo === 'questionario') return 'O questionário é obrigatório no programa e faz parte da análise geral do Alta CRIA.';
  if (m === 1) return 'Esta é a coleta que fecha a análise do ano de ' + (ano - 1) + ', por isso é fundamental que todas as informações estejam atualizadas.';
  if (m === 4) return 'Com estes dados fechamos a análise do primeiro trimestre de ' + ano + '.';
  if (m === 8) return 'Esta é a coleta mais importante do ano e a única obrigatória do ciclo. Com ela fechamos a análise do primeiro semestre e a análise geral do programa.';
  if (m === 10) return 'Com estes dados fechamos a análise até o terceiro trimestre de ' + ano + '.';
  return 'Estes dados são a base do relatório técnico da sua fazenda.';
}
/* Monta o e-mail de uma fazenda. Blocos: [tipo, conteúdo]; o texto sem formatação e o HTML saem dos mesmos blocos. */
function lembMensagem_(et, c, slot) {
  var faz = String(c.fazenda || c.cliente || '').trim(), per = lembPeriodo_(et.ini, et.fim), sis = lembSistema_(c), B = [], q = et.tipo === 'questionario';
  var repete = lembDatas_(et).indexOf(slot) > 0;
  B.push(['p', 'Olá! Tudo bem?']);
  if (q) {
    B.push(['p', (repete ? 'Reforçando o lembrete: o' : 'O') + ' questionário online do Programa Alta CRIA da fazenda **' + faz + '** deve ser preenchido de **' + per + '**.']);
    B.push(['p', lembMotivo_(et)]);
    B.push(['link', 'Abrir o questionário', lembQuestUrl_()]);
    B.push(['p', 'Para entrar, use o código da fazenda no programa: **' + c.id + '**.']);
  } else {
    if (sis === 'dairycomp') {
      B.push(['p', 'De **' + per + '** vamos coletar os dados da fazenda **' + faz + '** para o relatório técnico do Programa Alta CRIA.']);
      B.push(['p', lembMotivo_(et)]);
      B.push(['h', 'O que a fazenda precisa fazer']);
      B.push(['p', 'Como vocês usam o DairyComp, **não é necessário enviar arquivo**: nossa equipe faz a coleta diretamente. Pedimos só que os lançamentos estejam em dia até ' + lembPeriodo_(et.ini, et.ini) + '.']);
    } else {
      B.push(['p', 'De **' + per + '** estaremos recebendo os dados da fazenda **' + faz + '** para a análise e o relatório técnico do Programa Alta CRIA.']);
      B.push(['p', lembMotivo_(et)]);
      if (sis !== 'ideagri') {
        B.push(['h', sis === 'excel' ? 'Como enviar os dados (Excel)' : 'Se a fazenda usa Excel']);
        B.push(['ol', ['Atualize a planilha do Alta CRIA, no mesmo modelo que vocês já usam, com todos os lançamentos', 'Coloque o **nome da fazenda** no nome do arquivo', 'Envie respondendo a este e-mail']]);
      }
      if (sis !== 'excel') {
        B.push(['h', sis === 'ideagri' ? 'Como enviar os dados (Ideagri)' : 'Se a fazenda usa Ideagri']);
        B.push(['p', 'A consulta SQL feita pelo Ideagri para o Alta CRIA está em anexo.']);
        B.push(['ol', ['Execute a consulta SQL em anexo no Ideagri', 'Exporte o resultado no formato **.CSV**', 'Coloque o **nome da fazenda** no nome do arquivo', 'Envie respondendo a este e-mail']]);
        B.push(['link', 'Tutorial do Ideagri', 'https://ideagri.com.br/posts/consulta-sql-funcionalidade-amplia-opcoes-de-acesso-aos-dados']);
        B.push(['link', 'Vídeo com o passo a passo', 'https://www.youtube.com/watch?v=bDfQSTd82HI']);
      }
      if (sis === 'outro') { B.push(['h', 'Se a fazenda usa DairyComp']); B.push(['p', 'Não é necessário enviar arquivo: nossa equipe faz a coleta diretamente.']); }
    }
  }
  B.push(['p', (!q && sis === 'dairycomp' ? '' : 'Se já ' + (q ? 'respondeu' : 'enviou') + ', desconsidere este lembrete. ') + 'Qualquer dúvida, é só responder a este e-mail' + (c.tecnico ? ' ou falar com ' + c.tecnico + ', responsável técnico da fazenda no programa' : '') + '.']);
  B.push(['p', 'Muito obrigado pela parceria!']);
  B.push(['p', '**Rafael Azevedo**\nCoordenador e Conselheiro do Programa Alta CRIA']);
  var mais = !q && (sis === 'ideagri' || sis === 'outro');
  return { assunto: q ? 'Alta CRIA | Questionário online – ' + per + ' – ' + faz : 'Alta CRIA | Coleta de dados – ' + per + ' – ' + faz,
    html: lembHtml_(B), texto: lembTexto_(B), anexo: mais ? 'ideagri' : '', sistema: sis };
}
function lembTexto_(B) {
  return B.map(function (b) {
    if (b[0] === 'ol') return b[1].map(function (x, i) { return (i + 1) + '. ' + x; }).join('\n');
    if (b[0] === 'link') return b[1] + ': ' + b[2];
    return b[1];
  }).join('\n\n').replace(/\*\*/g, '');
}
function lembHtml_(B) {
  var f = function (s) { return esc_(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/\n/g, '<br>'); };
  return molduraEmail_('Programa Alta CRIA',
    B.map(function (b) {
      if (b[0] === 'h') return '<p style="margin:18px 0 6px;font-size:16px;font-weight:bold;color:#0F2C66">' + f(b[1]) + '</p>';
      if (b[0] === 'ol') return '<ol style="margin:0 0 14px;padding-left:22px">' + b[1].map(function (x) { return '<li style="margin:4px 0">' + f(x) + '</li>'; }).join('') + '</ol>';
      if (b[0] === 'link') return '<p style="margin:0 0 10px"><a href="' + esc_(b[2]) + '" style="color:#153D88;font-weight:bold">' + f(b[1]) + '</a></p>';
      return '<p style="margin:0 0 14px">' + f(b[1]) + '</p>';
    }).join(''));
}

/* ======================= ROTINA DE HORA EM HORA ======================= */
function rotinaLembretes() {
  try { conferenciaRotina_(); } catch (e) { Logger.log('conferência: ' + e); } // nunca segura os lembretes
  var h = Number(Utilities.formatDate(new Date(), 'America/Sao_Paulo', 'H'));
  if (h < LEMB_HORA_INI || h >= LEMB_HORA_FIM) return;
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(20000)) return;
  try {
    var ss = lembFila_(false); if (!ss) return;
    var hoje = lembHoje_(), ok = lembOk_(), clientes = null, quest = {}, fila = null;
    lembEtapas_().forEach(function (et) {
      var ds = lembDatas_(et);
      if (hoje > et.fim) return;
      if (!ok[et.id]) { lembAvisa_(et, ds[0], hoje); return; }
      if (hoje < ds[0]) return;
      if (!clientes) { clientes = readRows_('Clientes'); quest = questionarios_(); fila = lembLer_(ss, 'Fila'); }
      var slot = ds.filter(function (d) { return d <= hoje; }).pop();
      var alvo = lembAlvo_(et, clientes, quest), deve = {}, ja = {}, novos = [];
      alvo.falta.forEach(function (c) { deve[c.id] = 1; });
      var sh = ss.getSheetByName('Fila'), col = LEMB_CAB.Fila.indexOf('cancelado') + 1;
      fila.forEach(function (r) {
        if (r.etapa !== et.id) return;
        ja[r.id] = 1;
        // Enviou, saiu do programa ou já chegou a data do lembrete seguinte: o que ainda não saiu é cancelado.
        if (!r.status && !r.cancelado && (!deve[r.clienteId] || r.lembrete < slot)) sh.getRange(r._row, col).setValue(nowIso_());
      });
      alvo.falta.forEach(function (c) {
        var id = [et.id, slot, c.id].join('|'); if (ja[id]) return;
        novos.push(lembLinha_(id, et, slot, c, c._para));
      });
      if (novos.length) {
        if (novos.some(function (n) { return n.anexo; })) lembAnexo_(ss);
        lembPoe_(ss, 'Fila', novos);
        log_('sistema', 'lembretes_fila', et.id + ' ' + slot + ': ' + novos.length + ' fazendas');
      }
    });
  } finally { lock.releaseLock(); }
}
function lembLinha_(id, et, slot, c, para) {
  var m = lembMensagem_(et, c, slot);
  return { id: id, etapa: et.id, lembrete: slot, clienteId: c.id, fazenda: c.fazenda || c.cliente, para: para.join(','),
    assunto: m.assunto, html: m.html, texto: m.texto, anexo: m.anexo, criadoEm: nowIso_() };
}
// Consulta SQL do Ideagri (aba Documentos) em pedaços, porque uma célula guarda até 50 mil caracteres.
function lembAnexo_(ss) {
  var d = readRows_('Documentos').filter(function (x) { return x.excluido !== 'SIM' && x.nome === LEMB_ANEXO_IDEAGRI; }).pop();
  if (!d) throw new Error('Não achei "' + LEMB_ANEXO_IDEAGRI + '" na aba Documentos do Hub.');
  var b = Utilities.base64Encode(DriveApp.getFileById(d.fileId).getBlob().getBytes()), sh = ss.getSheetByName('Anexos'), L = [];
  for (var i = 0; i < b.length; i += 40000) L.push({ nome: d.arquivo, mime: 'application/octet-stream', parte: L.length + 1, b64: b.slice(i, i + 40000) });
  if (sh.getLastRow() > 1) sh.getRange(2, 1, sh.getLastRow() - 1, LEMB_CAB.Anexos.length).clearContent();
  lembPoe_(ss, 'Anexos', L);
}
function lembAvisa_(et, d0, hoje) {
  var falta = Math.round((new Date(d0 + 'T12:00:00Z') - new Date(hoje + 'T12:00:00Z')) / 864e5);
  if (falta > LEMB_AVISO_DIAS) return;
  var p = PropertiesService.getScriptProperties(), k = et.id + '|' + hoje;
  if (p.getProperty('LEMBRETES_AVISO') === k) return;
  p.setProperty('LEMBRETES_AVISO', k);
  var para = readRows_('Equipe').filter(function (r) { var m = membro_(r.email); return m && m.aprova; }).map(function (r) { return r.email; });
  if (para.length) enviarEmailCria_({ to: para.join(','), name: APP_NAME, subject: 'Falta liberar o lembrete: ' + et.nome, titulo: 'Falta liberar um lembrete',
    body: 'O lembrete por e-mail "' + et.nome + '" está marcado para ' + lembPeriodo_(d0, d0) + ' e ainda não foi liberado. Sem isso, nada é enviado aos clientes.\n\nConfira o texto e a lista e clique em Liberar, na aba Agenda:\n' + HUB_URL + '#coletas' });
}

/* ======================= TELA (aba Agenda, só Rafael e Ana) ======================= */
function lembretesPainel_() {
  var ss = lembFila_(false), fila = ss ? lembLer_(ss, 'Fila') : [], st = {}, ok = lembOk_(), clientes = readRows_('Clientes'), quest = questionarios_(), hoje = lembHoje_();
  if (ss) lembLer_(ss, 'Status').forEach(function (r) { st[r.chave] = r.valor; });
  return { ok: true, conta: LEMB_CONTA, instalado: !!ss, ultimaRodada: st.ultimaRodada || '', erroConta: st.erro || '',
    etapas: lembEtapas_().filter(function (e) { return e.fim >= hoje; }).map(function (et) {
      var a = lembAlvo_(et, clientes, quest), un = {}, ex = {}, slot = lembDatas_(et)[0];
      a.falta.forEach(function (c) { c._para.forEach(function (e) { un[e] = 1; }); var s = et.tipo === 'questionario' ? 'todos' : lembSistema_(c); (ex[s] = ex[s] || { n: 0, c: c }).n++; });
      var f = fila.filter(function (r) { return r.etapa === et.id; });
      return { id: et.id, nome: et.nome, tipo: et.tipo, publico: et.publico, lembretes: lembDatas_(et), ini: et.ini, fim: et.fim, liberado: ok[et.id] || null,
        fazendas: a.falta.length, emails: Object.keys(un).length, jaEnviaram: a.ok, semEmail: a.semEmail.map(function (c) { return { id: c.id, nome: c.fazenda || c.cliente }; }),
        fila: { enviados: f.filter(function (r) { return r.status === 'enviado'; }).length,
          espera: f.filter(function (r) { return !r.status && !r.cancelado; }).length,
          erros: f.filter(function (r) { return r.status === 'erro' || r.status === 'enviando'; }).map(function (r) { return { fazenda: r.fazenda, para: r.para, erro: r.erro || 'envio interrompido: confira na caixa de enviados' }; }) },
        exemplos: Object.keys(ex).map(function (s) { var m = lembMensagem_(et, ex[s].c, slot); return { sistema: s, n: ex[s].n, assunto: m.assunto, html: m.html, anexo: m.anexo ? LEMB_ANEXO_IDEAGRI : '' }; }) };
    }) };
}
function lembreteLiberar_(user, req) {
  var et = lembEtapas_().filter(function (e) { return e.id === req.id; })[0];
  if (!et) return { ok: false, error: 'Etapa não encontrada na agenda.' };
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    var o = lembOk_();
    if (req.liberado) o[et.id] = { por: user.nome || user.email, em: nowIso_() }; else delete o[et.id];
    PropertiesService.getScriptProperties().setProperty('LEMBRETES_OK', JSON.stringify(o));
    if (!req.liberado) { // pausar também segura o que ainda está na fila
      var ss = lembFila_(false), col = LEMB_CAB.Fila.indexOf('id') + 1;
      if (ss) {
        var sh = ss.getSheetByName('Fila');
        lembLer_(ss, 'Fila').filter(function (r) { return r.etapa === et.id && !r.status && !r.cancelado; }).forEach(function (r) {
          // troca o id para a fazenda voltar à fila se a etapa for liberada de novo
          sh.getRange(r._row, LEMB_CAB.Fila.indexOf('cancelado') + 1).setValue(nowIso_());
          sh.getRange(r._row, col).setValue(r.id + '|pausado');
        });
      }
    }
    log_(user.email, req.liberado ? 'lembrete_liberado' : 'lembrete_pausado', et.id);
    return { ok: true };
  } finally { lock.releaseLock(); }
}
// Teste: vai só para o e-mail de quem clicou, com o exemplo de uma fazenda de cada sistema.
function lembreteTeste_(user, req) {
  var ss = lembFila_(false), et = lembEtapas_().filter(function (e) { return e.id === req.id; })[0];
  if (!ss) return { ok: false, error: 'A fila de lembretes ainda não foi ligada no servidor.' };
  if (!et) return { ok: false, error: 'Etapa não encontrada na agenda.' };
  var a = lembAlvo_(et, readRows_('Clientes'), questionarios_()), vistos = {}, L = [];
  a.falta.forEach(function (c) {
    var s = et.tipo === 'questionario' ? 'q' : lembSistema_(c); if (vistos[s]) return; vistos[s] = 1;
    var r = lembLinha_(['teste', et.id, Utilities.getUuid().slice(0, 8)].join('|'), et, lembDatas_(et)[0], c, [user.email]);
    r.etapa = 'teste'; r.assunto = '[TESTE] ' + r.assunto; L.push(r);
  });
  if (!L.length) return { ok: false, error: 'Ninguém pendente nesta etapa para servir de exemplo.' };
  if (L.some(function (r) { return r.anexo; })) lembAnexo_(ss);
  lembPoe_(ss, 'Fila', L);
  log_(user.email, 'lembrete_teste', et.id + ' ' + L.length);
  return { ok: true, n: L.length, para: user.email };
}

/* ======================= CONFERÊNCIA COM O GITHUB (Conferencia.gs, 23/12/2026) =======================
 * O envio (conta altacriabr) não tem endereço próprio: ele anota o código dele na aba Status da fila e o Hub repassa.
 * Os gatilhos do Hub (lembretes, backup, equipe) rodam o código SALVO no editor, e as telas o PUBLICADO: a rotina de
 * hora em hora anota o resumo do salvo, para acusar quando alguém salvou e esqueceu de publicar. */
function conferenciaHub_() {
  var p = PropertiesService.getScriptProperties(), st = {}, erro = '';
  try { var ss = lembFila_(false); if (ss) lembLer_(ss, 'Status').forEach(function (r) { st[r.chave] = r.valor; }); }
  catch (e) { erro = 'não consegui ler a fila de lembretes'; }
  var envio = { quando: st.ultimaRodada || '', erro: erro };
  try { envio.codigo = JSON.parse(st.codigo || 'null'); } catch (e) { envio.codigo = null; }
  return { resumo: conferenciaResumo_(), salvo: JSON.parse(p.getProperty('CONFERENCIA_SALVO') || 'null'), envio: envio };
}
/* Uma vez por dia, depois das 8h: se a última conferência do GitHub achou diferença, avisa o Rafael. */
var CONFERENCIA_PAGINA = 'https://github.com/altaleite/leite-dashs/actions/workflows/conferir-servidores.yml';
function conferenciaRotina_() {
  var p = PropertiesService.getScriptProperties(), hoje = lembHoje_();
  p.setProperty('CONFERENCIA_SALVO', JSON.stringify({ quando: nowIso_(), resumo: conferenciaResumo_() }));
  if (Number(Utilities.formatDate(new Date(), 'America/Sao_Paulo', 'H')) < 8 || p.getProperty('CONFERENCIA_AVISO') === hoje) return;
  var selo = UrlFetchApp.fetch(CONFERENCIA_PAGINA + '/badge.svg?branch=main&d=' + hoje, { muteHttpExceptions: true }).getContentText();
  p.setProperty('CONFERENCIA_AVISO', hoje);
  if (!/failing/.test(selo)) return;
  // Sem ACESSO_DONO preenchido, vai para o dono da planilha do Hub, e não para todos os admins.
  var para = ACESSO_DONO.length ? ACESSO_DONO.join(',') : DriveApp.getFileById(p.getProperty('SHEET_ID')).getOwner().getEmail();
  enviarEmailCria_({ to: para, name: APP_NAME, subject: 'Um servidor está diferente do GitHub', titulo: 'Um servidor está diferente do GitHub',
    body: 'A conferência de hoje achou um servidor que não respondeu ou com código diferente do guardado no GitHub.\n\nA lista está no resumo da última rodada:\n' + CONFERENCIA_PAGINA + '\n\nPeça ao Claude para olhar.' });
}
