/* O que os servidores respondem à conferência diária com o GitHub (leite-dashs, tools/conferir_codigo.js). */
'use strict';
const { test } = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const { criarHub, ANA, RAFA } = require('../hub-de-teste');
const { HUB, ENVIO, FORMULARIO } = require('../simulador');
const pede = (h, arq = HUB) => JSON.parse(h.g.rodar(arq, 'doGet', [{ parameter: { conferencia: '1' } }], h.antes).texto);

test('conferência: só nome e hash, e nada das listas privadas', () => {
  const h = criarHub(); h.antes = { ACESSO_DONO: [RAFA], SEED_EQUIPE: [[ANA]] };
  const r = pede(h); assert.equal(r.ok, true); assert.ok(Object.keys(r.codigo).length > 200);
  for (const [k, v] of Object.entries(r.codigo)) assert.match(v, /^([0-9a-f]{10}|privada)$/, k);
  for (const k of ['ACESSO_DONO', 'SEED_EQUIPE', 'BASE_ALTA_FONTE']) assert.equal(r.codigo[k], 'privada');
  assert.deepEqual(pede(criarHub()).codigo, r.codigo, 'preencher uma lista privada não conta como diferença');
  const f = pede(h, FORMULARIO).codigo; assert.ok(f.doPost);
  const real = FORMULARIO.map(x => x), n = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'conf-')), 'Code.gs'), i = real.findIndex(x => x.includes('formulario'));
  fs.writeFileSync(n, fs.readFileSync(real[i], 'utf8').replace(/fulano@/g, 'outra.pessoa@')); real[i] = n;
  assert.deepEqual(pede(h, real).codigo, f, 'os e-mails de ALERTAS são privados');
});
test('conferência: função mudada e variável mudada aparecem', () => {
  const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'conf-')), troca = (de, para) => HUB.map(f => {
    if (!f.endsWith('Code.gs')) return f; const s = fs.readFileSync(f, 'utf8'), n = path.join(pasta, Math.random() + '.gs'); assert.ok(s.includes(de)); fs.writeFileSync(n, s.replace(de, para)); return n; });
  const certo = pede(criarHub()).codigo, muda = arq => { const c = pede(criarHub(), arq).codigo; return Object.keys(c).filter(k => c[k] !== certo[k]); };
  assert.deepEqual(muda(troca('var SESSION_DAYS = 30', 'var SESSION_DAYS = 31')), ['SESSION_DAYS']);
  assert.deepEqual(muda(troca('function nowIso_() {', 'function nowIso_() { /* x */')), ['nowIso_']);
});
test('o envio dos lembretes anota o código dele na fila e o Hub repassa', () => {
  const h = criarHub(); h.rodar('instalarLembretes'); assert.equal(pede(h).envio.codigo, null);
  h.g.rodar(ENVIO, 'enviarFila', [], { FILA_ID: h.props.LEMBRETES_FILA_ID });
  const e = pede(h).envio; assert.ok(e.quando); assert.equal(e.codigo.FILA_ID, 'privada'); assert.match(e.codigo.enviarFila, /^[0-9a-f]{10}$/);
});
test('aviso de servidor diferente: um por dia, depois das 8h, só para o dono; GitHub fora do ar não segura os lembretes', () => {
  const h = criarHub({ agora: '2027-01-11T07:10:00-03:00' }); h.antes = { ACESSO_DONO: [RAFA] }; let selo = 'passing'; h.g.site = () => selo;
  h.rodar('rotinaLembretes'); assert.equal(JSON.parse(h.props.CONFERENCIA_SALVO).resumo, pede(h).resumo); assert.equal(h.props.CONFERENCIA_AVISO, undefined);
  h.relogio('2027-01-11T08:10:00-03:00'); h.rodar('rotinaLembretes'); assert.equal(h.emails.length, 0);
  selo = 'failing'; h.relogio('2027-01-12T09:10:00-03:00'); h.rodar('rotinaLembretes'); h.rodar('rotinaLembretes');
  assert.deepEqual(h.emails.map(m => m.to), [RAFA]); assert.match(h.emails[0].htmlBody, /cid:logosaltacria/);
  h.g.site = () => { throw new Error('fora do ar'); }; h.relogio('2027-01-13T09:10:00-03:00'); h.rodar('rotinaLembretes'); assert.equal(h.emails.length, 1);
});
