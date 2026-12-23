/* Fichas do CRIA e do Integra, ações, notas, anexos, prospectos e coletas. */
'use strict';
const { test } = require('node:test'), assert = require('node:assert/strict');
const { criarHub, b64, ANA, PAULA, BIA, CAIO } = require('../hub-de-teste');

test('ficha do CRIA: técnico corrige os dados, mas não troca técnico nem situação', () => {
  const h = criarHub(), r = h.pedir(BIA, 'save_cliente', { cliente: { id: '12', municipio: 'Araxá', vacasLact: '1.250', regional: 'MG TESTE NORTE', tecnico: 'Bia Fictícia Souza', tecnicoEmail: BIA, status: 'excluido', dados: { distrital: 'DINO DISTRITAL', intruso: 'x' } } });
  assert.equal(r.ok, true);
  const c = h.cliente(12);
  assert.deepEqual([c.municipio, c.vacasLact, c.regional, c.tecnicoEmail, c.status, c.atualizadoPor], ['Araxá', '1250', 'MG TESTE NORTE', CAIO, 'ativo', BIA]);
  assert.deepEqual(h.dados(12), { distrital: 'DINO DISTRITAL', software: 'MyDC' }, 'guarda o que já havia em dados e ignora chave que não é da base');
  assert.equal(h.cliente(11).municipio, 'Uberaba', 'só a linha certa muda');
});
test('ficha do CRIA: admin troca técnico e situação', () => {
  const h = criarHub(); h.pedir(ANA, 'save_cliente', { cliente: { id: '12', tecnico: 'Bia Fictícia Souza', tecnicoEmail: BIA, status: 'saida', saidaEm: '11/01/2027', motivoSaida: 'teste' } });
  const c = h.cliente(12); assert.deepEqual([c.tecnicoEmail, c.status, c.saidaEm, c.motivoSaida], [BIA, 'saida', '11/01/2027', 'teste']);
});
test('cliente novo não entra pela ficha, só pelo formulário', () => {
  const h = criarHub(), n = h.linhas('Clientes').length;
  for (const cliente of [{ cliente: 'Novo' }, { id: '999', cliente: 'Novo' }]) assert.match(h.pedir(ANA, 'save_cliente', { cliente }).error, /formulário/);
  assert.equal(h.linhas('Clientes').length, n);
});
test('contatos: os dois primeiros continuam espelhados onde o dash lê', () => {
  const h = criarHub(); h.pedir(BIA, 'save_cliente', { cliente: { id: '10', contatos: [{ nome: ' Um ', funcao: 'Dono', tel: '1' }, { nome: '', tel: '', email: '' }, { nome: 'Dois', tel: '2', email: 'dois@exemplo.test' }, { nome: 'Três', papeis: ['Decisor'] }] } });
  const c = h.cliente(10); assert.deepEqual([c.contato1, c.tel1, c.cargo1, c.contato2, c.tel2, c.email], ['Um', '1', 'Dono', 'Dois', '2', 'dois@exemplo.test']);
  assert.deepEqual(JSON.parse(c.contatos).map(x => x.nome), ['Um', 'Dois', 'Três']);
});

test('ficha do Integra: técnico muda distrital e regional; técnico e situação só a gestão', () => {
  const h = criarHub(), x = { id: 'INT-1', distrital: 'DORA DISTRITAL', regional: 'MG TESTE SUL', tecnicoEmail: CAIO, tecnico: 'Caio Inventado Melo', status: 'saida' };
  assert.equal(h.pedir(BIA, 'save_integra', { cliente: x }).ok, true);
  let c = h.cliente('INT-1'); assert.deepEqual([c.distrital, c.regional, c.tecnicoEmail, c.status], ['DORA DISTRITAL', 'MG TESTE SUL', BIA, 'ativo']);
  h.pedir(ANA, 'save_integra', { cliente: x }); c = h.cliente('INT-1'); assert.deepEqual([c.tecnicoEmail, c.status], [CAIO, 'saida']);
  assert.equal(h.pedir(ANA, 'save_integra', { cliente: { id: 'INT-99', cliente: 'X' } }).ok, false);
  assert.equal(h.pedir(ANA, 'save_integra', { cliente: { id: 'INT-1', logo: 'https://exemplo.test/x.png' } }).ok, false);
});
test('prospecto do Integra: sem técnico escolhido pela gestão, fica sem técnico; repetido é barrado', () => {
  const h = criarHub(), a = h.pedir(ANA, 'novo_integra', { cliente: { cliente: 'Prospecto A' } }).cliente;
  assert.deepEqual([a.id, a.status, a.tecnico, a.tecnicoEmail], ['INT-3', 'prospecto', '', '']);
  const b = h.pedir(BIA, 'novo_integra', { cliente: { cliente: 'Prospecto B', tecnicoEmail: CAIO, status: 'ativo' } }).cliente;
  assert.deepEqual([b.id, b.status, b.tecnicoEmail], ['INT-4', 'prospecto', BIA]);
  assert.match(h.pedir(BIA, 'novo_integra', { cliente: { cliente: ' TITULAR integra um ' } }).error, /já está/);
  assert.equal(h.pedir(ANA, 'novo_integra', { cliente: { cliente: 'Prospecto C', tecnicoEmail: CAIO } }).cliente.tecnico, 'Caio Inventado Melo');
});

test('cliente nos dois programas: liga por documento ou titular, nunca por palpite', () => {
  const h = criarHub({ vazio: true }), pares = () => h.pedir(ANA, 'bootstrap').pares;
  h.poeCliente(1, 'F1', { cliente: 'Agro Um LTDA', cpfCnpj: '12.345.678/0001-90' }); h.poeCliente(2, 'F2', { cliente: 'José Fictício' });
  h.poeCliente(3, 'F3', { cliente: 'Cooperativa Teste' }); h.poeCliente(4, 'F4', { cliente: 'Cooperativa Teste' }); h.poeCliente(5, 'Mesma Fazenda', { cliente: 'Outro Titular' });
  h.poeIntegra(1, 'Nome Diferente', { dados: { cpfCnpj: '12345678000190' } }); h.poeIntegra(2, 'JOSE FICTICIO E OUTROS'); h.poeIntegra(3, 'Cooperativa Teste'); h.poeIntegra(4, 'Mesma Fazenda');
  h.poeIntegra(5, 'Escolhido à Mão', { criaId: '5' }); h.poeIntegra(6, 'Jose Ficticio', { criaId: 'NAO' });
  assert.deepEqual(pares(), { 'INT-1': '1', 'INT-2': '2', 'INT-5': '5' });
});

test('ações: qualquer um lança em qualquer cliente; só quem lançou ou admin apaga', () => {
  const h = criarHub(), r = h.pedir(BIA, 'add_acao', { acao: { clienteId: '12', tipo: 'Visita', data: '2027-01-11', participantes: [{ nome: 'Fulano' }, { nome: '' }] } });
  assert.equal(r.acao.tipo, 'Visita presencial', 'nome antigo do tipo vira o novo'); assert.deepEqual([r.acao.autorEmail, JSON.parse(r.acao.participantes).length], [BIA, 1]);
  assert.equal(h.pedir(BIA, 'add_acao', { acao: { clienteId: 'INT-1', tipo: 'Visita presencial', data: '2027-01-11' } }).ok, true);
  for (const acao of [{ clienteId: '999', tipo: 'X', data: '2027-01-11' }, { clienteId: 'INT-99', tipo: 'X', data: '2027-01-11' }, { clienteId: '10' }]) assert.equal(h.pedir(BIA, 'add_acao', { acao }).ok, false);
  assert.equal(h.pedir(CAIO, 'delete_acao', { id: r.acao.id }).ok, false); assert.equal(h.pedir(BIA, 'bootstrap').acoes.length, 2);
  assert.equal(h.pedir(BIA, 'delete_acao', { id: r.acao.id }).ok, true); assert.equal(h.pedir(BIA, 'bootstrap').acoes.length, 1);
  assert.equal(h.linhas('Acoes').length, 2, 'apagada continua guardada na planilha');
});
test('reunião agendada: qualquer um completa; ação comum só quem lançou ou a gestão', () => {
  const h = criarHub(), cria = detalhes => h.pedir(BIA, 'add_acao', { acao: { clienteId: '10', tipo: 'Reunião Alta CRIA tá-on', data: '2027-01-25', detalhes } }).acao.id;
  const ag = cria({ situacao: 'agendada', hora: '10:00' }), comum = cria({});
  assert.equal(h.pedir(CAIO, 'atualizar_acao', { id: comum, resumo: 'x' }).ok, false);
  assert.equal(h.pedir(CAIO, 'atualizar_acao', { id: ag, data: '25/01/2027' }).ok, false);
  const r = h.pedir(CAIO, 'atualizar_acao', { id: ag, data: '2027-01-26', resumo: 'feita', detalhes: { situacao: 'realizada' } });
  const d = JSON.parse(r.acao.detalhes); assert.deepEqual([r.acao.data, d.situacao, d.hora, d.alteradoPor], ['2027-01-26', 'realizada', '10:00', 'Caio Inventado Melo']);
  assert.equal(h.pedir(CAIO, 'atualizar_acao', { id: ag, resumo: 'de novo' }).ok, false, 'depois de realizada, volta a valer a regra comum');
});
test('notas: vazia não grava; outro técnico não apaga', () => {
  const h = criarHub(); assert.equal(h.pedir(BIA, 'add_nota', { nota: { clienteId: '10', texto: '  ' } }).ok, false);
  const id = h.pedir(BIA, 'add_nota', { nota: { clienteId: '10', texto: 'nota' } }).nota.id;
  assert.equal(h.pedir(CAIO, 'delete_nota', { id }).ok, false); assert.equal(h.pedir(PAULA, 'delete_nota', { id }).ok, true); assert.equal(h.pedir(BIA, 'bootstrap').notas.length, 0);
});
test('anexos: vão e voltam iguais; arquivo de fora da pasta do Hub não abre', () => {
  const h = criarHub(), a = h.pedir(BIA, 'upload_anexo', { clienteId: '10', nome: 'laudo.txt', mime: 'text/plain', base64: b64('conteúdo') }).anexo;
  const r = h.pedir(CAIO, 'get_anexo', { fileId: a.fileId }); assert.deepEqual([r.nome, r.base64], ['laudo.txt', b64('conteúdo')]);
  const fora = h.g.drive.novo('particular.txt', { getBytes: () => Buffer.from('x') }, h.g.drive.novaPasta('Outra pasta'));
  assert.match(h.pedir(ANA, 'get_anexo', { fileId: fora.id }).error, /fora do Hub/);
  assert.match(h.pedir(BIA, 'upload_anexo', { clienteId: '10', nome: 'g', base64: Buffer.alloc(10 * 1024 * 1024 + 1).toString('base64') }).error, /10 MB/);
});
test('prospectos do CRIA: cada técnico cuida dos seus; a gestão vê todos', () => {
  const h = criarHub(), id = h.pedir(BIA, 'save_prospecto', { prospecto: { nome: 'Interessado', tecnicoEmail: CAIO } }).prospecto.id;
  assert.equal(h.linhas('Prospectos')[0].tecnicoEmail, BIA);
  assert.equal(h.pedir(CAIO, 'save_prospecto', { prospecto: { id, nome: 'Trocado' } }).ok, false); assert.equal(h.pedir(CAIO, 'bootstrap').prospectos.length, 0);
  h.pedir(ANA, 'save_prospecto', { prospecto: { id, tecnicoEmail: CAIO, status: 'formulario' } });
  assert.equal(h.pedir(CAIO, 'bootstrap').prospectos[0].status, 'formulario');
  assert.equal(h.pedir(BIA, 'save_prospecto', { prospecto: {} }).ok, false);
});
test('coleta recebida: grava quem marcou, sem perder o resto, e atualiza o campo antigo que o dash lê', () => {
  const h = criarHub(); h.pedir(BIA, 'bootstrap');
  assert.equal(h.pedir(CAIO, 'marcar_coleta', { clienteId: '10', coletaId: 'col-2027-01', situacao: 'ok' }).ok, true); h.pedir(CAIO, 'marcar_coleta', { clienteId: '10', coletaId: 'coletaAbr', situacao: 'falta' });
  const d = h.dados(10); assert.deepEqual([d.coletas['col-2027-01'].s, d.coletas['col-2027-01'].por, d.coletaAbr, d.software], ['ok', 'Caio Inventado Melo', 'NÃO', 'Ideagri']);
  for (const x of [{ situacao: 'talvez' }, { coletaId: 'nada' }, { clienteId: '999' }]) assert.equal(h.pedir(BIA, 'marcar_coleta', { clienteId: '10', coletaId: 'col-2027-01', situacao: 'ok', ...x }).ok, false);
});
test('coleta: cadastro com erro não é gravado por cima', () => {
  const h = criarHub(); h.pedir(BIA, 'bootstrap'); const a = h.aba('Clientes'); a.linhas[1][a.linhas[0].indexOf('dados')] = '{quebrado';
  assert.equal(h.pedir(BIA, 'marcar_coleta', { clienteId: '10', coletaId: 'col-2027-01', situacao: 'ok' }).ok, false); assert.equal(h.cliente(10).dados, '{quebrado');
});
test('painel do programa: cliente excluído no Hub some também de lá', () => {
  const h = criarHub(), p = h.cadastros.getSheetByName('Painel'); p.poe({ Código: '10', Fazenda: 'A' }); p.poe({ Código: '11', Fazenda: 'B' });
  h.pedir(ANA, 'save_cliente', { cliente: { id: '11', status: 'excluido' } });
  assert.deepEqual(h.pedir(BIA, 'painel_dados').valores.map(l => l[0]), ['Código', '10']);
});
