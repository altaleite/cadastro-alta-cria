/* Agenda do ano por e-mail a distritais e regionais: conteúdo, quem recebe e a trava para ninguém receber duas vezes. */
'use strict';
const { test } = require('node:test'), assert = require('node:assert/strict');
const { criarHub, ANA, RAFA, PAULA } = require('../hub-de-teste');
const { ENVIO } = require('../simulador');

function hub(agora) {
  const h = criarHub({ agora: agora || '2026-12-30T17:00:00-03:00' }); h.pedir(ANA, 'bootstrap'); h.rodar('instalarLembretes');
  const ss = h.g.planilhas[h.props.LEMBRETES_FILA_ID];
  h.fila = () => ss.getSheetByName('Fila').objetos(); h.sai = () => h.g.rodar(ENVIO, 'enviarFila', [], { FILA_ID: ss.id });
  h.ver = () => h.pedir(ANA, 'agenda_rep_painel'); h.envia = (x = {}) => { const p = h.ver(); return h.pedir(ANA, 'agenda_rep_enviar', { versao: p.versao, n: p.faltam.length, ...x }); };
  h.para = () => h.fila().filter(r => !r.cancelado).map(r => r.para).sort();
  return h;
}
const TRES = ['dino@exemplo.test', 'rui@exemplo.test', 'rute@exemplo.test'];

test('o e-mail traz as datas que estão na aba Agenda, com VIP e por técnico', () => {
  const h = hub(), p = h.ver(), t = p.html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' '); assert.equal(p.ok, true, p.message); assert.equal(p.ano, '2027');
  for (const x of ['11 a 13 de janeiro', '18 de janeiro a 5 de fevereiro', 'Só VIP 12 a 16 de abril', 'Questionário on-line obrigatório , de 5 a 9 de julho', 'Envio obrigatório , de 4 a 9 de agosto', 'Só VIP 4 e 5 de outubro', 'Uso interno', 'todos os técnicos de 23 a 27 de agosto']) assert.ok(t.includes(x), x + ' não está em: ' + t);
  assert.match(t, /Paula Marques Tiveron, de 18 a 22 de janeiro/); assert.match(p.html, /cid:logosaltacria/);
  h.pedir(ANA, 'save_coleta', { coleta: { id: 'col-2027-01', data: '2027-01-12' } }); const q = h.ver(); assert.match(q.html, /12 e 13 de janeiro/); assert.notEqual(q.versao, p.versao);
});
test('um e-mail por pessoa, sem repetir endereço, sem regional fechada e mostrando quem não tem e-mail', () => {
  const h = hub(); h.poeRep('Regional', 'RUI REGIONAL', 'MG TESTE LESTE', 'RUI@exemplo.test'); h.poeRep('Fechada', 'MG TESTE SUL', 'MG TESTE OESTE', 'fechada@exemplo.test');
  const p = h.ver(); assert.deepEqual(p.faltam.map(x => x.email).sort(), TRES); assert.deepEqual(p.semEmail, ['Dora Distrital']);
  assert.equal(h.envia().n, 3); assert.deepEqual(h.para(), TRES); assert.match(h.fila()[0].texto, /^Olá, Dino!/); assert.doesNotMatch(h.fila()[0].texto, /<|&/);
  h.sai(); assert.equal(h.g.gmail.length, 3); assert.equal(h.emails.length, 0, 'não usa a cota do Hub'); assert.equal(h.ver().enviados, 3);
});
test('repetir o clique não manda duas vezes; quem ganhou e-mail depois recebe sozinho', () => {
  const h = hub(), p = h.ver(), corpo = { versao: p.versao, n: 3 }; assert.equal(h.pedir(ANA, 'agenda_rep_enviar', corpo).ok, true); assert.equal(h.pedir(ANA, 'agenda_rep_enviar', corpo).mudou, true); assert.equal(h.envia().ok, false); assert.equal(h.fila().length, 3);
  h.pedir(ANA, 'salvar_representantes', { lista: [{ papel: 'Distrital', nome: 'DORA DISTRITAL', regional: '', email: 'dora@exemplo.test', fonte: 'manual' }] });
  assert.equal(h.envia().n, 1); assert.equal(h.fila().at(-1).para, 'dora@exemplo.test');
});
test('data mudou com a tela aberta: nada sai. Agenda nova cancela a que não saiu e avisa que é atualizada', () => {
  const h = hub(), p = h.ver(), muda = d => h.pedir(ANA, 'save_coleta', { coleta: { id: 'col-2027-01', data: d } }); muda('2027-01-12');
  assert.equal(h.pedir(ANA, 'agenda_rep_enviar', { versao: p.versao, n: 3 }).mudou, true); assert.equal(h.fila().length, 0);
  h.envia(); muda('2027-01-11'); assert.equal(h.ver().antes, true); assert.equal(h.envia().n, 3); assert.equal(h.fila().length, 6); assert.deepEqual(h.para(), TRES);
  assert.ok(h.fila().filter(r => !r.cancelado).every(r => r.assunto.startsWith('Atualizada: ')));
});
test('teste vai só para quem clicou; a rotina dos lembretes não mexe na agenda; envio que falhou pode ser repetido', () => {
  const h = hub('2027-01-04T10:00:00-03:00'); assert.equal(h.pedir(PAULA, 'agenda_rep_teste').para, PAULA); assert.deepEqual(h.para(), [PAULA]); assert.equal(h.ver().faltam.length, 3);
  h.g.gmailFalha = i => i === 1 ? 'endereço recusado' : ''; h.envia(); h.rodar('rotinaLembretes'); assert.equal(h.fila().filter(r => r.cancelado).length, 0);
  h.g.gmailFalha = () => 'endereço recusado'; h.sai(); const p = h.ver(); assert.equal(p.erros.length, 3); assert.equal(p.faltam.length, 3); h.g.gmailFalha = null; assert.equal(h.envia().n, 3); assert.equal(h.ver().erros.length, 0);
  assert.equal(h.pedir(RAFA, 'agenda_rep_painel').ok, true);
});
