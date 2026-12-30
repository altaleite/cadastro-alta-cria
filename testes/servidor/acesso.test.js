/* Quem entra no Hub e o que cada um pode fazer. */
'use strict';
const { test } = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs');
const { criarHub, b64, ANA, RAFA, PAULA, BIA, EX } = require('../hub-de-teste');
const { HUB, Aba } = require('../simulador');

const codigoDe = h => /(\d{6})/.exec(h.emails.at(-1).subject)[1];

test('login: o código do e-mail abre a sessão e só vale uma vez', () => {
  const h = criarHub();
  assert.equal(h.bruto({ action: 'request_code', email: ' BIA@exemplo.test ' }).ok, true);
  assert.equal(h.emails.length, 1); assert.equal(h.emails[0].to, BIA);
  const code = codigoDe(h), r = h.bruto({ action: 'verify_code', email: BIA, code });
  assert.equal(r.ok, true); assert.equal(r.perfil, 'equipe');
  assert.equal(h.bruto({ action: 'bootstrap', token: r.token }).ok, true);
  assert.equal(h.bruto({ action: 'verify_code', email: BIA, code }).ok, false);
});

test('login: código errado trava depois de 5 tentativas e vence em 10 minutos', () => {
  const h = criarHub();
  h.bruto({ action: 'request_code', email: BIA }); let code = codigoDe(h);
  const errado = code === '111111' ? '222222' : '111111';
  for (let i = 0; i < 5; i++) assert.equal(h.bruto({ action: 'verify_code', email: BIA, code: errado }).ok, false);
  assert.equal(h.bruto({ action: 'verify_code', email: BIA, code }).ok, false, 'depois de 5 erros nem o código certo entra');
  h.bruto({ action: 'request_code', email: BIA }); code = codigoDe(h);
  h.g.passar({ min: 11 });
  assert.match(h.bruto({ action: 'verify_code', email: BIA, code }).error, /expirado/);
});

test('login: no máximo 5 pedidos de código a cada 15 minutos', () => {
  const h = criarHub();
  for (let i = 0; i < 5; i++) assert.equal(h.bruto({ action: 'request_code', email: BIA }).ok, true);
  assert.equal(h.bruto({ action: 'request_code', email: BIA }).ok, false);
  assert.equal(h.emails.length, 5);
});

test('login: quem não é da equipe recebe a mesma resposta, sem e-mail', () => {
  const h = criarHub(), sim = h.bruto({ action: 'request_code', email: BIA });
  for (const email of ['estranho@exemplo.test', EX]) assert.deepEqual(h.bruto({ action: 'request_code', email }), sim);
  assert.equal(h.emails.length, 1);
});

test('sessão: falsificada, vencida ou de quem saiu da equipe não entra', () => {
  const h = criarHub(), t = h.token(BIA), [, assinatura] = t.split('.');
  const entra = token => h.bruto({ action: 'bootstrap', token });
  assert.equal(entra(t).ok, true);
  const comoAna = Buffer.from(ANA + '|' + (h.g.agora + 1e12)).toString('base64url') + '.' + assinatura;
  for (const x of [undefined, '', 'abc', 'a.b', comoAna, t.slice(0, -2)]) assert.equal(entra(x).error, 'sessao', String(x));
  const eq = h.aba('Equipe'); eq.linhas.find(l => l[0] === BIA)[eq.linhas[0].indexOf('ativo')] = 'NÃO';
  assert.equal(entra(t).error, 'sessao', 'quem sai da equipe perde o acesso na hora');
  const h2 = criarHub(), t2 = h2.token(BIA); h2.g.passar({ dias: 31 });
  assert.equal(h2.bruto({ action: 'bootstrap', token: t2 }).error, 'sessao');
});

test('login pelos Dashs: precisa da sessão válida de lá e de estar na equipe do Hub', () => {
  const h = criarHub(), pedir = (email, x = {}) => h.bruto({ action: 'entrar_portal', email, ptoken: 'tk', pexpires: h.g.agora + 1e6, ...x });
  let vez = 0; h.g.site = () => { vez++; return { ok: false }; };
  assert.equal(pedir('estranho@exemplo.test').error, 'fora_equipe'); assert.equal(vez, 0);
  assert.equal(pedir(BIA).ok, false);
  h.g.site = () => { throw new Error('fora do ar'); }; assert.equal(pedir(BIA).ok, false);
  h.g.site = (u, o) => { assert.ok(!/tk|token|@/.test(u), 'sessão no endereço'); const c = JSON.parse(o.payload); return { ok: o.method === 'post' && c.action === 'verify' && c.token === 'tk' && c.email === BIA }; };
  assert.equal(pedir(BIA, { pexpires: h.g.agora - 1 }).ok, false);
  const r = pedir(BIA); assert.equal(r.ok, true); assert.equal(h.bruto({ action: 'bootstrap', token: r.token }).user.email, BIA);
});

/* Toda ação do servidor precisa estar em uma destas listas. Ação nova que ninguém classificou reprova o teste, para
 * a decisão de quem pode usar nunca ficar esquecida. */
const SO_TODOS = { upload_documento: { arquivo: 'a.txt', nome: 'a', base64: b64('a') }, delete_documento: { id: 'x' }, save_coleta: { coleta: { nome: 'X', data: '2027-05-01' } },
  subir_relatorio: { etapaId: 'col-2027-01', clienteId: '10', arquivo: 'a.html', base64: b64('<p>a') }, excluir_relatorio: { id: 'x' }, agenda_rep_painel: {}, agenda_rep_teste: {}, lembretes_painel: {}, lembrete_teste: { id: 'col-2027-01' },
  novos_apoio: {}, salvar_representantes: { lista: [{ papel: 'Distrital', nome: 'X', email: 'x@exemplo.test' }] } };
const SO_APROVA = { agenda_rep_enviar: { versao: 'x', n: 1 }, lembrete_liberar: { id: 'col-2027-01', liberado: true }, aprovar_candidato: {}, config_novos: { ligado: true, grupoLink: '' }, aviso_novo: { exemplo: true }, recusar_candidato: {} };
const SO_DONO = { list_equipe: {}, import_integra: { clientes: [{ cliente: 'X' }] }, import_trello_integra: { novos: [{ ref: 'r', cliente: 'X' }] } };
const DESLIGADAS = { save_foto: {}, save_membro: { membro: { email: 'x@exemplo.test', perfil: 'admin' } }, import_clientes: { clientes: [{ id: '99', cliente: 'X' }] } };
const TODA_EQUIPE = ['bootstrap', 'save_cliente', 'add_acao', 'delete_acao', 'upload_anexo', 'get_anexo', 'add_nota', 'delete_nota', 'save_prospecto', 'prio_feita', 'atualizar_acao',
  'marcar_coleta', 'relatorio_enviado', 'relatorio_desfazer', 'renovar_relatorio', 'painel_dados', 'clientes_dash', 'base_alta', 'get_integra', 'save_integra', 'novo_integra'];
const SEM_LOGIN = ['request_code', 'verify_code', 'relatorio_abrir', 'entrar_portal'];

test('permissões: toda ação do servidor está classificada', () => {
  const src = fs.readFileSync(HUB[1], 'utf8'), acoes = [...src.matchAll(/case '(\w+)': return json_/g)].map(m => m[1]);
  const publicas = [...src.matchAll(/if \(a === '(\w+)'\) return json_/g)].map(m => m[1]);
  assert.deepEqual(publicas.sort(), SEM_LOGIN.slice().sort(), 'ação que roda sem login');
  assert.deepEqual(acoes.sort(), [SO_TODOS, SO_APROVA, SO_DONO, DESLIGADAS].flatMap(Object.keys).concat(TODA_EQUIPE).sort());
});

function recusa(h, email, action, corpo) {
  h.pedir(email, 'bootstrap'); // cria as abas da agenda antes de tirar o retrato
  const antes = h.retrato(), r = h.pedir(email, action, corpo);
  assert.equal(r.ok, false, action + ' deveria ser recusada para ' + email);
  assert.notEqual(r.error, 'erro no servidor', action + ': a recusa tem que ser por permissão');
  assert.equal(h.retrato(), antes, action + ' foi recusada mas mudou alguma coisa');
}
test('permissões: sem login, nenhuma ação interna responde', () => {
  const h = criarHub();
  for (const a of [SO_TODOS, SO_APROVA, SO_DONO, DESLIGADAS].flatMap(Object.keys).concat(TODA_EQUIPE)) assert.equal(h.bruto({ action: a }).error, 'sessao', a);
});
test('permissões: técnico não usa nada do que é da gestão', () => {
  for (const lista of [SO_TODOS, SO_APROVA, SO_DONO]) for (const a in lista) {
    const h = criarHub(), f = h.poeFormulario('Fazenda Nova'); recusa(h, BIA, a, { ...f, tecnicoEmail: BIA, ...lista[a] });
  }
});
test('permissões: admin fora da lista de aprovação não aprova, não libera lembrete e não liga e-mail', () => {
  for (const a in SO_APROVA) { const h = criarHub(), f = h.poeFormulario('Fazenda Nova'); recusa(h, PAULA, a, { ...f, tecnicoEmail: BIA, ...SO_APROVA[a] }); }
});
test('permissões: listas ACESSO_TODOS e ACESSO_DONO valem mais que o perfil de admin', () => {
  for (const [lista, antes] of [[SO_TODOS, { ACESSO_TODOS: [ANA] }], [SO_DONO, { ACESSO_DONO: [RAFA] }]]) for (const a in lista) { const h = criarHub(); h.antes = antes; recusa(h, PAULA, a, lista[a]); }
});
test('permissões: portas antigas seguem fechadas até para admin', () => {
  for (const a in DESLIGADAS) recusa(criarHub(), ANA, a, DESLIGADAS[a]);
});
test('pedido quebrado ou ação que não existe não derruba o servidor', () => {
  const h = criarHub();
  assert.equal(h.bruto('isto não é json').ok, false);
  assert.equal(h.pedir(ANA, 'apagar_tudo').error, 'ação desconhecida');
});

test('Hub aberto: técnico vê todos os clientes, mas não vê a fila de Novos', () => {
  const h = criarHub(); h.poeFormulario('Fazenda Nova');
  const b = h.pedir(BIA, 'bootstrap'), a = h.pedir(ANA, 'bootstrap');
  assert.deepEqual(b.clientes.map(c => c.id), a.clientes.map(c => c.id)); assert.ok(b.clientes.some(c => c.tecnico !== b.user.nome));
  assert.equal(b.candidatos, undefined); assert.equal(a.candidatos.length, 1);
  assert.deepEqual([b.user.todos, b.user.dono, b.user.aprova], [false, false, false]);
});
test('dash comercial antigo segue entregando só a carteira do técnico', () => {
  const h = criarHub(), ids = e => h.pedir(e, 'clientes_dash').clientes.map(c => c.id);
  assert.deepEqual(ids(BIA), ['10', '11', '13']); assert.deepEqual(ids(ANA), ['10', '11', '12', '13']);
});

test('conferência pública do servidor não mostra valor nenhum', () => {
  const h = criarHub(), ver = () => h.rodar('doGet').texto;
  assert.deepEqual(JSON.parse(ver()).faltaConfig, []);
  for (const v of ['CHAVE-DE-TESTE', 'segredo-de-teste', ANA, 'gestao']) assert.ok(!ver().includes(v), 'vazou: ' + v);
  delete h.props.BASE_ALTA_FONTE;
  assert.deepEqual(JSON.parse(ver()).faltaConfig.map(c => c.nome), ['BASE_ALTA_FONTE']);
});

test('base de vendas: depois de uma troca de chaves vale a que o login gravou na planilha da Gestão', () => {
  const h = criarHub(), fonte = () => h.pedir(BIA, 'base_alta').fonte, nova = { url: 'https://altaleite.github.io/leite-dashs/data/hub/nova.bin', k: 'CHAVE-NOVA' };
  assert.equal(fonte().k, 'CHAVE-DE-TESTE');
  const aba = new Aba('servidor', [['chave', 'valor', 'atualizado'], ['base_alta', JSON.stringify(nova), '']]); h.g.planilhas.gestao.abas.push(aba);
  assert.deepEqual([fonte().url, fonte().k], [nova.url, nova.k]);
  assert.equal(JSON.parse(h.rodar('doGet').texto).baseAltaArquivo, 'nova'); assert.ok(!h.rodar('doGet').texto.includes('CHAVE-NOVA'));
  aba.linhas[1][1] = '{}'; assert.equal(fonte().k, 'CHAVE-DE-TESTE', 'troca desfeita volta para a propriedade');
});

test('sincronização da equipe: a coluna hub decide quem entra; nome completo vem da Equipe Leite', () => {
  const h = criarHub(), ac = h.g.planilhas.acessos.getSheetByName('Acessos');
  ac.poe({ email: ANA, nome: 'Ana', ativo: 'SIM', hub: 'Admin' }); ac.poe({ email: BIA, nome: 'Bia', ativo: 'NÃO', hub: 'Usuário' });
  ac.poe({ email: 'nova@exemplo.test', nome: 'Nova', ativo: 'SIM', hub: 'Usuário' }); ac.poe({ email: PAULA, nome: 'Paula', ativo: 'SIM', hub: '' });
  h.g.planilhas.gestao.getSheetByName('central').linhas = [['team/1', JSON.stringify({ email: 'nova@exemplo.test', name: 'Nova Pessoa Completa' })], ['team/2', JSON.stringify({ email: BIA, name: 'Bia Fictícia Souza Prado' })]];
  h.rodar('sincronizarEquipeLeite');
  const e = Object.fromEntries(h.linhas('Equipe').map(m => [m.email, m]));
  assert.equal(e[BIA].ativo, 'SIM', 'o "ativo" dos Acessos vale só para os dashs'); assert.equal(e[PAULA].ativo, 'NÃO'); assert.equal(h.token(PAULA), '');
  assert.equal(e['nova@exemplo.test'].nome, 'Nova Pessoa Completa'); assert.equal(e['nova@exemplo.test'].perfil, 'equipe');
  assert.equal(h.cliente(10).tecnico, 'Bia Fictícia Souza Prado', 'o nome novo chega aos clientes');
  assert.equal(h.linhas('Equipe').length, 7, 'ninguém é apagado');
});
