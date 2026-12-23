/* Agenda do ano e lembretes de coleta por e-mail: quem recebe, quando, e a trava do "Liberar". */
'use strict';
const { test } = require('node:test'), assert = require('node:assert/strict');
const { criarHub, ANA, RAFA, PAULA, BIA } = require('../hub-de-teste');
const { ENVIO } = require('../simulador');

const JAN = 'col-2027-01', ABR = 'col-2027-04', JUL = 'col-2027-07';
function comFila(agora) {
  const h = criarHub({ agora }); h.pedir(ANA, 'bootstrap'); h.rodar('instalarLembretes');
  const f = h.g.drive.novo('consulta.sql', { getBytes: () => Buffer.from('select 1 -- '.repeat(5000)), getContentType: () => 'text/plain' }, h.g.drive.getFolderById('raiz'));
  h.aba('Documentos').poe({ id: 'd1', nome: 'Consulta SQL do Ideagri', fileId: f.id, arquivo: 'consulta.sql' });
  const ss = h.g.planilhas[h.props.LEMBRETES_FILA_ID];
  h.fila = () => ss.getSheetByName('Fila').objetos(); h.status = () => Object.fromEntries(ss.getSheetByName('Status').objetos().map(x => [x.chave, x.valor]));
  h.rodada = () => h.rodar('rotinaLembretes'); h.enviar = () => h.g.rodar(ENVIO, 'enviarFila', [], { FILA_ID: ss.id });
  h.libera = (id, liberado = true) => h.pedir(ANA, 'lembrete_liberar', { id, liberado });
  h.vivos = () => h.fila().filter(r => !r.cancelado).map(r => r.clienteId);
  return h;
}

test('agenda 2027: entra uma vez só e respeita o que a Ana editar', () => {
  const h = criarHub(); h.pedir(ANA, 'bootstrap'); assert.equal(h.linhas('Coletas').length, 5);
  assert.equal(h.pedir(ANA, 'save_coleta', { coleta: { id: JAN, data: '2027-01-12' } }).ok, true); delete h.props.ESQUEMA;
  const c = h.pedir(BIA, 'bootstrap').coletas; assert.equal(c.length, 5); assert.equal(c.find(x => x.id === JAN).data, '2027-01-12'); assert.ok(JSON.parse(c.find(x => x.id === JAN).agenda).taon);
});
test('agenda: data impossível é recusada', () => {
  const h = criarHub(); h.pedir(ANA, 'bootstrap'); const s = coleta => h.pedir(ANA, 'save_coleta', { coleta: { nome: 'X', data: '2027-05-10', ...coleta } }).ok;
  assert.equal(s({ data: '10/05/2027' }), false); assert.equal(s({ nome: ' ' }), false); assert.equal(s({ agenda: { fim: '2027-05-09' } }), false);
  assert.equal(s({ agenda: { lembretes: ['2027-13-01'] } }), false); assert.equal(s({ agenda: { taon: { publico: 'todos', padrao: ['2027-05-20', '2027-05-10'] } } }), false);
  assert.equal(h.linhas('Coletas').length, 5); assert.equal(s({ agenda: { fim: '2027-05-11' } }), true);
});

test('sem liberar, nada entra na fila: só um aviso por dia para Ana e Rafael', () => {
  const h = comFila('2027-01-04T09:00:00-03:00'); h.rodada(); h.g.passar({ min: 60 }); h.rodada();
  assert.equal(h.fila().length, 0); assert.deepEqual(h.emails.map(m => m.to), [[ANA, RAFA].join(',')]);
  h.g.passar({ dias: 1 }); h.rodada(); assert.equal(h.emails.length, 2);
});
test('aviso de "falta liberar" só começa 4 dias antes', () => {
  const h = comFila('2026-12-30T09:00:00-03:00'); h.rodada(); assert.equal(h.emails.length, 0); h.g.passar({ dias: 1 }); h.rodada(); assert.equal(h.emails.length, 1);
});
test('liberado: na data, cada fazenda ativa entra uma vez; antes da data, ninguém', () => {
  const h = comFila('2027-01-03T10:00:00-03:00'); h.libera(JAN); h.rodada(); assert.equal(h.fila().length, 0);
  h.relogio('2027-01-04T07:00:00-03:00'); h.rodada(); assert.equal(h.fila().length, 0, 'antes das 8h não');
  h.relogio('2027-01-04T08:00:00-03:00'); h.rodada(); h.rodada(); assert.deepEqual(h.vivos(), ['10', '11', '12']);
  assert.equal(h.emails.length, 0, 'o Hub não manda: só põe na fila'); assert.equal(h.fila()[0].para, 'faz10@exemplo.test');
});
test('texto muda conforme o sistema da fazenda; DairyComp não precisa enviar arquivo', () => {
  const h = comFila('2027-01-04T10:00:00-03:00'); h.libera(JAN); h.rodada(); const [ide, exc, dairy] = h.fila();
  assert.match(ide.texto, /consulta SQL/); assert.equal(ide.anexo, 'ideagri'); assert.match(exc.texto, /planilha do Alta CRIA/); assert.equal(exc.anexo, '');
  assert.match(dairy.texto, /não é necessário enviar arquivo/); assert.equal(dairy.anexo, ''); assert.match(ide.assunto, /11 a 13 de janeiro de 2027 – Fazenda Alfa/);
});
test('quem já enviou, não se aplica ou entrou depois não é cobrado; enviou depois, sai da fila', () => {
  const h = comFila('2027-01-04T10:00:00-03:00'); h.pedir(BIA, 'marcar_coleta', { clienteId: '10', coletaId: JAN, situacao: 'ok' });
  h.poeCliente(20, 'Entrou Depois', { entrada: '20/01/2027' }); h.libera(JAN); h.rodada(); assert.deepEqual(h.vivos(), ['11', '12']);
  h.pedir(BIA, 'marcar_coleta', { clienteId: '11', coletaId: JAN, situacao: 'na' }); h.rodada(); assert.deepEqual(h.vivos(), ['12']);
  h.enviar(); assert.equal(h.g.gmail.length, 1); assert.match(h.g.gmail[0].raw, /To: faz12@exemplo\.test/);
});
test('etapa só VIP não chega a quem não é VIP', () => {
  const h = comFila('2027-10-01T10:00:00-03:00'); h.libera('col-2027-10'); h.rodada(); assert.deepEqual(h.vivos(), ['10']);
  const a = comFila('2027-04-01T10:00:00-03:00'); a.libera(ABR); a.rodada(); assert.deepEqual(a.vivos(), ['10', '11', '12']);
});
test('questionário: quem respondeu a partir do 1º lembrete sai da cobrança; o 2º lembrete reforça', () => {
  const h = comFila('2027-07-01T10:00:00-03:00'), q = h.cadastros.getSheetByName('Respostas_26'); q.poe({ timestamp: '01/06/2027 10:00', codigoAcesso: '10' }); q.poe({ timestamp: '01/07/2027 08:00', codigoAcesso: '11' });
  h.g.passar({ min: 11 }); // o servidor guarda as respostas por 10 minutos
  h.libera(JUL); h.rodada(); assert.deepEqual(h.vivos(), ['10', '12']); assert.match(h.fila()[0].texto, /código da fazenda no programa: 10/); h.enviar();
  h.g.passar({ dias: 1 }); h.rodada(); assert.equal(h.fila().length, 4); assert.match(h.fila()[2].texto, /Reforçando/);
});
test('pausar segura o que está na fila; liberar de novo devolve', () => {
  const h = comFila('2027-01-04T10:00:00-03:00'); h.libera(JAN); h.rodada(); h.libera(JAN, false); assert.deepEqual(h.vivos(), []); h.enviar(); assert.equal(h.g.gmail.length, 0);
  h.libera(JAN); h.rodada(); assert.deepEqual(h.vivos(), ['10', '11', '12']);
});
test('depois do fim da coleta, nada mais entra na fila', () => { const h = comFila('2027-01-14T10:00:00-03:00'); h.libera(JAN); h.rodada(); assert.equal(h.fila().length, 0); });
test('teste do lembrete vai só para quem clicou', () => {
  const h = comFila('2027-01-02T10:00:00-03:00'); assert.equal(h.pedir(PAULA, 'lembrete_teste', { id: JAN }).para, PAULA);
  assert.ok(h.fila().length && h.fila().every(r => r.para === PAULA && r.assunto.startsWith('[TESTE]')));
});
test('painel dos lembretes conta fazendas, sem e-mail e já enviados', () => {
  const h = comFila('2027-01-04T10:00:00-03:00'); h.poeCliente(21, 'Sem E-mail', { email: '' }); h.pedir(BIA, 'marcar_coleta', { clienteId: '10', coletaId: JAN, situacao: 'ok' });
  const e = h.pedir(PAULA, 'lembretes_painel').etapas.find(x => x.id === JAN); assert.deepEqual([e.fazendas, e.jaEnviaram, e.semEmail.map(x => x.id), e.liberado], [2, 1, ['21'], null]);
});

/* ---------- conta que envia (LembretesEnvio.gs) ---------- */
test('envio: cada e-mail sai uma vez, com logos e anexo', () => {
  const h = comFila('2027-01-04T10:00:00-03:00'); h.libera(JAN); h.rodada(); h.enviar(); h.enviar(); assert.equal(h.g.gmail.length, 3);
  assert.deepEqual(h.fila().map(r => r.status), ['enviado', 'enviado', 'enviado']); const m = h.g.gmail.map(x => x.raw);
  assert.ok(m.every(x => /Content-ID: <logosaltacria>/.test(x))); assert.deepEqual(m.map(x => /consulta\.sql/.test(x)), [true, false, false]);
  const anexo = /filename="consulta\.sql"[\s\S]*?\r\n\r\n([\s\S]*?)\r\n--mix/.exec(m[0])[1].replace(/\s/g, ''); assert.equal(Buffer.from(anexo, 'base64').toString(), 'select 1 -- '.repeat(5000), 'o anexo chega inteiro');
});
test('envio: limite do Google para e tenta depois; endereço ruim não segura os outros', () => {
  const h = comFila('2027-01-04T10:00:00-03:00'); h.libera(JAN); h.rodada(); h.g.gmailFalha = n => n === 1 && 'Service invoked too many times'; h.enviar();
  assert.deepEqual(h.fila().map(r => r.status), ['enviado', '', '']); assert.match(h.status().erro, /too many/); h.g.gmailFalha = null; h.enviar(); assert.equal(h.g.gmail.length, 3); assert.equal(h.status().erro, '');
  const k = comFila('2027-01-04T10:00:00-03:00'); k.libera(JAN); k.rodada(); let v = 0; k.g.gmailFalha = () => v++ === 0 && 'Invalid To header'; k.enviar(); assert.deepEqual(k.fila().map(r => r.status), ['erro', 'enviado', 'enviado']);
});
test('envio: para no limite de 450 destinatários por dia e continua no dia seguinte', () => {
  const h = comFila('2027-01-04T10:00:00-03:00'); for (let i = 100; i < 600; i++) h.poeCliente(i, 'Fazenda ' + i, { dados: { software: 'Excel' } });
  h.libera(JAN); h.rodada(); h.enviar(); assert.equal(h.g.gmail.length, 450); assert.match(h.status().erro, /Limite do dia/); h.enviar(); assert.equal(h.g.gmail.length, 450);
  h.g.passar({ dias: 1 }); h.enviar(); assert.equal(h.g.gmail.length, 503);
});
test('envio: linha interrompida no meio não é mandada de novo', () => {
  const h = comFila('2027-01-04T10:00:00-03:00'); h.libera(JAN); h.rodada(); const f = h.g.planilhas[h.props.LEMBRETES_FILA_ID].getSheetByName('Fila'); f.linhas[1][f.linhas[0].indexOf('status')] = 'enviando';
  h.enviar(); assert.equal(h.g.gmail.length, 2); assert.equal(h.pedir(ANA, 'lembretes_painel').etapas[0].fila.erros.length, 1, 'aparece na tela para conferir');
});
