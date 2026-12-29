/* Cadastro que chega pelo formulário: aviso, aprovação e e-mail a técnico, distrital e regional. */
'use strict';
const { test } = require('node:test'), assert = require('node:assert/strict');
const { criarHub, ANA, RAFA, PAULA, BIA } = require('../hub-de-teste');

const base = { cpfCnpj: '123.456.789-00', regional: 'MG TESTE NORTE', dados: { distrital: 'DINO DISTRITAL', gerReg: 'NOME ANTIGO' } };
const aprova = (h, f, x = {}) => h.pedir(ANA, 'aprovar_candidato', { ...f, tecnicoEmail: BIA, base, ...x });

test('aviso de cadastro novo: a primeira rodada só marca; depois avisa uma vez por cadastro', () => {
  const h = criarHub(); h.poeFormulario('Fazenda Antiga'); h.rodar('verificarCadastros'); assert.equal(h.emails.length, 0);
  h.poeFormulario('Fazenda Chegou'); h.rodar('verificarCadastros'); assert.equal(h.emails.length, 1);
  assert.match(h.emails[0].subject, /Fazenda Chegou/); assert.equal(h.emails[0].to, [ANA, RAFA, PAULA].join(','));
  h.rodar('verificarCadastros'); assert.equal(h.emails.length, 1);
});
test('aprovar em teste: cria o cliente, atualiza a planilha e o e-mail completo vai só para quem clicou', () => {
  const h = criarHub(), r = aprova(h, h.poeFormulario('Fazenda Nova')); assert.equal(r.ok, true, r.message);
  const c = h.cliente(14); assert.deepEqual([c.fazenda, c.estado, c.vacasLact, c.leiteDia, c.tecnico, c.status, c.cpfCnpj, c.contato1], ['Fazenda Nova', 'MG', '320', '9600', 'Bia Fictícia Souza', 'ativo', '123.456.789-00', 'Contato Novo']);
  const f = h.formulario()[0]; assert.deepEqual([f.Status, f.Código, f.Responsável], ['validado', '14', 'Bia Fictícia Souza']);
  assert.deepEqual(h.emails.map(m => [m.to, m.cc || '']), [[BIA, ''], [ANA, '']]);
  assert.match(h.emails[1].subject, /^\[TESTE\]/); assert.equal(h.dados(14).avisoNovo.modo, 'teste');
  assert.equal(h.pedir(ANA, 'bootstrap').candidatos.length, 0);
});
test('aprovar com o envio ligado: um e-mail só, para técnico, distrital e o regional atual', () => {
  const h = criarHub(); assert.equal(h.pedir(ANA, 'config_novos', { ligado: true }).cfg.ligado, true);
  aprova(h, h.poeFormulario('Fazenda Nova')); assert.equal(h.emails.length, 1);
  const m = h.emails[0]; assert.deepEqual([m.to, m.cc, m.replyTo], [BIA, 'dino@exemplo.test,rute@exemplo.test', ANA]); assert.doesNotMatch(m.subject, /TESTE/);
});
test('falta e-mail do distrital: avisa quem falta e, ao reenviar, ninguém recebe duas vezes', () => {
  const h = criarHub(); h.pedir(ANA, 'config_novos', { ligado: true });
  aprova(h, h.poeFormulario('Fazenda Nova'), { base: { ...base, dados: { distrital: 'DORA DISTRITAL' } } });
  assert.deepEqual(h.dados(14).avisoNovo.faltam.map(f => f.papel), ['Distrital']);
  h.pedir(ANA, 'salvar_representantes', { lista: [{ papel: 'Distrital', nome: 'DORA DISTRITAL', regional: '', email: 'dora@exemplo.test', fonte: 'manual' }] });
  const r = h.pedir(ANA, 'aviso_novo', { id: '14' }); assert.equal(r.ok, true); assert.deepEqual(h.emails.map(m => m.to), [BIA, 'dora@exemplo.test']); assert.equal(h.emails[1].cc, '');
  h.pedir(ANA, 'aviso_novo', { id: '14' }); assert.equal(h.emails.length, 2);
});
test('e-mail que falha não derruba a aprovação e o erro fica visível', () => {
  const h = criarHub(), f = h.poeFormulario('Fazenda Nova'); h.g.emailFalha = 'sem cota'; assert.equal(aprova(h, f).ok, true);
  assert.match(h.dados(14).avisoNovo.erro, /sem cota/); assert.equal(h.cliente(14).status, 'ativo');
});
test('planilha mudou enquanto a tela estava aberta: não aprova nem recusa a linha errada', () => {
  const h = criarHub(), f = h.poeFormulario('Fazenda Nova'), antes = h.linhas('Clientes').length;
  assert.equal(aprova(h, { ...f, chave: 'outra|coisa|aqui' }).ok, false); assert.equal(h.pedir(ANA, 'recusar_candidato', { ...f, chave: 'x' }).ok, false);
  assert.equal(h.linhas('Clientes').length, antes); assert.equal(h.formulario()[0].Status, 'pendente');
});
test('recusar tira da fila sem criar cliente', () => {
  const h = criarHub(), n = h.linhas('Clientes').length; assert.equal(h.pedir(ANA, 'recusar_candidato', h.poeFormulario('Fazenda Nova')).ok, true);
  assert.equal(h.formulario()[0].Status, 'recusado'); assert.equal(h.linhas('Clientes').length, n); assert.equal(h.pedir(ANA, 'bootstrap').candidatos.length, 0);
});
test('código que já existe não é reaproveitado', () => {
  const h = criarHub(); assert.equal(aprova(h, h.poeFormulario('Fazenda Nova', { Código: '10' })).cliente.id, '14'); assert.equal(h.cliente(10).fazenda, 'Fazenda Alfa');
});
test('aprovar de novo o mesmo cadastro devolve o mesmo cliente, sem duplicar nem repetir e-mail', () => {
  const h = criarHub(), f = h.poeFormulario('Fazenda Nova'); aprova(h, f); const n = h.linhas('Clientes').length, m = h.emails.length;
  const r = aprova(h, f); assert.deepEqual([r.ok, r.cliente.id, r.jaAprovado], [true, '14', true]); assert.equal(h.linhas('Clientes').length, n); assert.equal(h.emails.length, m);
  assert.equal(h.pedir(ANA, 'recusar_candidato', f).ok, false); assert.equal(h.formulario()[0].Status, 'validado');
  // A 1ª vez caiu antes de anotar a entrada: a repetição completa a ficha, também sem e-mail.
  const a = h.aba('Clientes'), j = a.linhas[0].indexOf('dados'), l = a.linhas.find(x => x[0] === '14'), d = JSON.parse(l[j]); delete d.novoCliente; delete d.avisoNovo; l[j] = JSON.stringify(d);
  aprova(h, f); assert.equal(h.dados(14).novoCliente.por, ANA); assert.equal(h.dados(14).avisoNovo.modo, 'teste'); assert.equal(h.emails.length, m);
  const g = h.poeFormulario('Fazenda Recusada'); h.pedir(ANA, 'recusar_candidato', g); assert.equal(aprova(h, g).ok, false);
});
test('Responsável com lista fechada: grava o nome curto da lista e, se não houver, aprova do mesmo jeito', () => {
  for (const [ops, fica] of [[['Ana Silva', 'Bia Souza'], 'Bia Souza'], [['Ana Silva'], '']]) {
    const h = criarHub(), b = h.cadastros.getSheetByName('Base'); b.listas[b.linhas[0].indexOf('Responsável') + 1] = ops;
    const r = aprova(h, h.poeFormulario('Fazenda Nova')); assert.equal(r.ok, true, r.message);
    assert.equal(h.formulario()[0].Responsável, fica); assert.equal(h.cliente(14).tecnico, 'Bia Fictícia Souza'); assert.ok(h.dados(14).novoCliente);
  }
});
test('regional que fechou: o cliente entra na que ficou com os clientes, com o responsável de lá', () => {
  const h = criarHub(); h.poeRep('Regional', 'ALGUÉM', 'MG TESTE FECHADA', '');
  assert.equal(h.pedir(ANA, 'salvar_representantes', { lista: [{ papel: 'Regional', nome: 'ALGUÉM', regional: 'MG TESTE FECHADA', fechou: 'MG TESTE SUL' }] }).ok, true);
  h.pedir(ANA, 'config_novos', { ligado: true }); aprova(h, h.poeFormulario('Fazenda Nova', { Regional: 'MG TESTE FECHADA' }));
  assert.equal(h.cliente(14).regional, 'MG TESTE SUL'); assert.match(h.emails[0].cc, /rui@exemplo\.test/);
  assert.equal(h.pedir(BIA, 'bootstrap').regFechadas['mg teste fechada'].para, 'MG TESTE SUL');
});
test('regional que fechou sem substituta: sai dos pendentes e o Hub não troca a regional de ninguém', () => {
  const h = criarHub(); h.poeRep('Regional', 'ALGUÉM', 'MG TESTE FECHADA', '');
  const fecha = regional => h.pedir(ANA, 'salvar_representantes', { lista: [{ papel: 'Regional', nome: 'ALGUÉM', regional, fechou: true, obs: 'Fechou' }] });
  assert.equal(fecha('MG NÃO EXISTE').ok, false); assert.equal(fecha('MG TESTE FECHADA').ok, true);
  assert.deepEqual(h.linhas('Representantes').filter(r => r.regional === 'MG TESTE FECHADA').map(r => [r.papel, r.nome, r.email, r.obs]), [['Fechada', '', '', 'Fechou']]);
  assert.equal(h.pedir(BIA, 'bootstrap').regFechadas['mg teste fechada'], undefined);
  assert.equal(aprova(h, h.poeFormulario('Fazenda Nova', { Regional: 'MG TESTE FECHADA' })).ok, true); assert.equal(h.cliente(14).regional, 'MG TESTE FECHADA');
});
test('trocar o responsável da regional não deixa dois na mesma regional', () => {
  const h = criarHub(); assert.equal(h.pedir(ANA, 'salvar_representantes', { lista: [{ papel: 'Regional', nome: 'NOVA PESSOA', antes: 'RUTE REGIONAL', regional: 'MG TESTE NORTE', email: 'nova@exemplo.test' }] }).ok, true);
  assert.deepEqual(h.aba('Representantes').objetos().filter(r => r.regional === 'MG TESTE NORTE').map(r => r.nome), ['NOVA PESSOA']);
  assert.equal(h.pedir(ANA, 'salvar_representantes', { lista: [{ papel: 'Regional', nome: 'X', regional: 'Y', email: 'errado' }] }).ok, false);
});
test('exemplo do e-mail vai só para quem clicou; link do grupo só aceita convite do WhatsApp', () => {
  const h = criarHub(); assert.equal(h.pedir(RAFA, 'aviso_novo', { exemplo: true }).para, RAFA); assert.deepEqual(h.emails.map(m => [m.to, m.cc]), [[RAFA, undefined]]);
  assert.equal(h.pedir(ANA, 'config_novos', { grupoLink: 'https://site-estranho.test/x' }).ok, false); assert.equal(h.pedir(ANA, 'config_novos', { grupoLink: 'https://chat.whatsapp.com/ABC123' }).cfg.grupoLink, 'https://chat.whatsapp.com/ABC123');
});
test('exemplo do e-mail traz o distrital de verdade da regional, sem texto genérico', () => {
  const h = criarHub(); for (const [id, d] of [[21, 'DORA DISTRITAL'], [22, 'DINO DISTRITAL'], [23, 'DINO DISTRITAL']]) h.poeCliente(id, 'Fazenda ' + id, { regional: 'MG UBERABA', dados: { distrital: d } });
  h.pedir(ANA, 'aviso_novo', { exemplo: true }); assert.match(h.emails[0].htmlBody, /Dino Distrital/); assert.doesNotMatch(h.emails[0].htmlBody, /Nome do (Distrital|Regional)|Dora/i);
});
test('cadastro que chega pelo formulário não vira cliente enquanto ninguém aprova', () => {
  const h = criarHub(), n = h.linhas('Clientes').length, f = h.poeFormulario('Fazenda Sem Aval'); h.rodar('verificarCadastros');
  for (const quem of [ANA, PAULA, BIA]) assert.doesNotMatch(JSON.stringify(h.pedir(quem, 'bootstrap').clientes), /Sem Aval/);
  for (const quem of [PAULA, BIA]) assert.equal(h.pedir(quem, 'aprovar_candidato', { ...f, tecnicoEmail: BIA, base }).ok, false);
  assert.equal(h.pedir(BIA, 'save_cliente', { cliente: { fazenda: 'Fazenda Sem Aval' } }).ok, false); assert.equal(h.linhas('Clientes').length, n);
});
test('texto digitado no formulário não vira código dentro do e-mail', () => {
  const h = criarHub(); h.poeFormulario('Primeira'); h.rodar('verificarCadastros');
  aprova(h, h.poeFormulario('<img src=x onerror=alert(1)>')); h.poeFormulario('<script>1</script>'); h.rodar('verificarCadastros');
  assert.equal(h.emails.length, 3); for (const m of h.emails) assert.doesNotMatch(m.htmlBody, /<img src=x|<script/);
});
