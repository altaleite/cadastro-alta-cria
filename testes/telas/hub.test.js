/* O Hub aberto num navegador, no tamanho de tela do computador (1280 x 600), com o servidor simulado. */
'use strict';
const { test, before, after } = require('node:test'), assert = require('node:assert/strict');
const { criarHub, ANA, PAULA, BIA } = require('../hub-de-teste');
const { ligar } = require('./navegador');
let N; before(async () => { N = await ligar(); }); after(() => N.desligar());

const limpo = p => { assert.deepEqual(p.erros, [], 'erro na página'); assert.deepEqual(p.fora, [], 'chamou endereço de fora'); };
const espera = async (f, oque) => { for (let i = 0; i < 80; i++) { if (await f()) return; await new Promise(r => setTimeout(r, 50)); } assert.fail('não aconteceu: ' + oque); };
const visiveis = p => p.$$eval('#tabs button.tab', L => L.filter(x => x.offsetParent).map(x => x.dataset.t));
const opcoes = (p, sel) => p.$$eval(sel + ' option', L => L.map(o => o.textContent));
const aba = (p, t) => p.click(`#tabs [data-t=${t}]`);

test('login pela tela: e-mail, código e Hub aberto', async () => {
  const h = criarHub(), p = await N.abrir(h, '');
  await p.fill('#lEmail', BIA); await p.click('#bCode'); await p.waitForSelector('#stepCode:not(.hidden)');
  await p.fill('#lCode', /(\d{6})/.exec(h.emails[0].subject)[1]); await p.waitForFunction(() => S.data); assert.match(await p.innerText('#view h1'), /Bia/);
  await p.click('#bOut'); assert.ok(await p.isVisible('#lEmail')); assert.equal(await p.evaluate(() => localStorage.getItem('altaCriaHub.session')), null); limpo(p);
});
test('sessão vencida volta para o login', async () => {
  const h = criarHub(), t = h.token; h.token = () => 'vencida.x'; const p = await N.abrir(h, BIA, { esperar: false }); h.token = t; await p.waitForSelector('#lEmail', { state: 'visible' }); assert.match(await p.innerText('#lErr'), /expirada/);
});

const TODAS = { cria: ['dia', 'clientes', 'prospectos', 'inativos', 'taon', 'coletas', 'relatorios', 'documentos'], integra: ['dia', 'clientes', 'prospectos', 'inativos', 'documentos'] };
const GESTAO = { cria: ['painel', 'novos'], integra: ['sugestoes', 'painel'] };
for (const [quem, email, gestao] of [['gestão', ANA, true], ['técnico', BIA, false]]) for (const prog of ['cria', 'integra'])
  test(`todas as abas abrem sem erro e cabem na tela: ${quem}, ${prog === 'cria' ? 'Alta CRIA' : 'Alta Integra'}`, async () => {
    const h = criarHub(); h.poeFormulario('Fazenda Nova'); h.pedir(ANA, 'bootstrap'); h.rodar('instalarLembretes'); const p = await N.abrir(h, email); if (prog === 'integra') await p.click('#prog [data-p=integra]');
    const abas = await visiveis(p); assert.deepEqual(abas.slice().sort(), TODAS[prog].concat(gestao ? GESTAO[prog] : []).sort());
    for (const t of abas) {
      await aba(p, t); await p.waitForFunction(() => { const v = document.querySelector('#view'); return v.innerText.trim().length > 20 && !v.querySelector('.loading'); }); await p.waitForLoadState('networkidle');
      const m = await p.evaluate(() => ({ s: document.documentElement.scrollWidth, c: document.documentElement.clientWidth, a: !!document.querySelector('#hubAviso') }));
      assert.ok(m.s <= m.c + 1, `aba ${t} passa da largura da tela (${m.s} de ${m.c})`); assert.equal(m.a, false, `aba ${t} mostrou a faixa de falha`);
    }
    limpo(p);
  });
test('ficha: todas as partes abrem sem erro, nos dois programas', async () => {
  const h = criarHub(), p = await N.abrir(h, ANA);
  for (const id of ['10', 'INT-1']) {
    if (id !== '10') { await p.click('#fClose'); await p.click('#prog [data-p=integra]'); } await p.evaluate(x => openFicha(x), id);
    for (const f of await p.$$eval('.ftrilho [data-ft]', L => L.map(b => b.dataset.ft))) { await p.click(`.ftrilho [data-ft=${f}]`); await p.waitForFunction(() => !document.querySelector('#fichaBody .loading')); assert.ok((await p.innerText('.fbody')).trim().length > 10, id + ' ' + f); }
  }
  limpo(p);
});

test('técnico abre na própria carteira; a gestão vê o programa todo', async () => {
  const h = criarHub(), b = await N.abrir(h, BIA), a = await N.abrir(h, ANA), nomes = async p => { await aba(p, 'clientes'); return p.$$eval('#cList tr[data-id]', L => L.map(x => x.dataset.id)); };
  assert.deepEqual(await nomes(b), ['10', '11']); await b.selectOption('#fTec', ''); assert.equal(await b.locator('#cList tr[data-id]').count(), 3); assert.deepEqual(await nomes(a), ['10', '11', '12']);
});
test('filtros em cascata: escolheu o distrital, só sobram as regionais e os técnicos dele', async () => {
  const p = await N.abrir(criarHub(), ANA); await aba(p, 'clientes'); assert.deepEqual(await opcoes(p, '#fReg'), ['Todas as regionais', 'MG TESTE NORTE', 'MG TESTE SUL']);
  await p.selectOption('#fDist', { label: 'Dora Distrital' }); assert.deepEqual(await opcoes(p, '#fReg'), ['Todas as regionais', 'MG TESTE SUL']); assert.deepEqual(await opcoes(p, '#fTec'), ['Todos os técnicos', 'Caio Inventado Melo']);
  assert.deepEqual(await p.$$eval('#cList tr[data-id]', L => L.map(x => x.dataset.id)), ['12']); await p.click('#fLimpa'); assert.equal(await p.locator('#cList tr[data-id]').count(), 3); limpo(p);
});
test('ação em 2 toques: grava com a data de hoje e o Desfazer apaga', async () => {
  const h = criarHub(), p = await N.abrir(h, BIA); await aba(p, 'clientes'); await p.click('[data-qk="10"]'); await p.click('[data-qt="Visita presencial"]'); await espera(() => h.linhas('Acoes').length === 1, 'gravar a ação');
  const a = h.linhas('Acoes')[0]; assert.deepEqual([a.clienteId, a.data, a.autorEmail], ['10', '2027-01-11', BIA]); await p.click('.qka button'); await espera(() => h.linhas('Acoes')[0].excluido === 'SIM', 'desfazer'); limpo(p);
});
test('tá-on agendado: registra pelas ações prioritárias com contatos, gente de fora do cadastro e o número de participantes', async () => {
  const h = criarHub(); h.pedir(BIA, 'save_cliente', { cliente: { id: '10', contatos: JSON.stringify([{ nome: 'Gil', funcao: 'Gerente', tel: '', email: '' }, { nome: 'Gil', funcao: 'Proprietário', tel: '', email: '' }]) } });
  h.pedir(BIA, 'add_acao', { acao: { clienteId: '10', tipo: 'Reunião Alta CRIA tá-on', data: '2027-01-11', detalhes: { hora: '09:00', horaFim: '09:50', situacao: 'agendada' } } });
  const p = await N.abrir(h, BIA); await p.click('.prq [data-pb]:has-text("Registrar")'); await p.check('[data-ap="0"]');
  assert.equal(await p.isChecked('[data-ap="1"]'), false, 'contato com o mesmo nome não marca junto'); assert.equal(await p.inputValue('#arNP'), '1');
  await p.selectOption('#arNP', '4'); await p.fill('#arPart .prow:nth-child(2) [data-pn]', 'Tina'); await p.fill('#arPart .prow:nth-child(2) [data-pf]', 'Bezerreiro'); await p.fill('#arPart .prow:nth-child(3) [data-pf]', 'Equipe do bezerreiro');
  await p.check('[data-ap="1"]'); assert.equal(await p.inputValue('#arNP'), '4', 'contato entra na linha vazia'); await p.uncheck('[data-ap="1"]'); assert.equal(await p.inputValue('#arNP'), '3'); await p.selectOption('#arNP', '5');
  await p.fill('#arRes', 'Falamos de colostro'); await p.click('#arOk'); await espera(() => JSON.parse(h.linhas('Acoes')[0].detalhes).situacao === 'realizada', 'registrar');
  const a = h.linhas('Acoes')[0]; assert.deepEqual(JSON.parse(a.participantes), [{ nome: 'Gil', funcao: 'Gerente' }, { nome: 'Tina', funcao: 'Bezerreiro' }, { nome: '', funcao: 'Equipe do bezerreiro' }]); assert.equal(JSON.parse(a.detalhes).nPart, 5);
  await p.waitForSelector('.ovl', { state: 'detached' }); await p.evaluate(() => { openFicha('10'); S.ftab = 'tl'; openFicha('10'); }); assert.match(await p.innerText('#fichaBody'), /Participantes \(5\): Gil \(Gerente\), Tina \(Bezerreiro\), Equipe do bezerreiro/); limpo(p);
});
test('cliente novo: a primeira visita não é cobrada, mas continua disponível para registrar', async () => {
  const h = criarHub(); h.poeFormulario('Fazenda Nova'); const p = await N.abrir(h, ANA);
  const r = await p.evaluate(() => { const c = S.data.clientesCria.find(x => x.id === '10'); c.dados = JSON.stringify(Object.assign(dadosDe(c), { novoCliente: { em: today() } })); return { chaves: NovoCli.itens().map(i => i.chave.split(':')[0]), tipos: S.data.tipos }; });
  assert.ok(r.chaves.includes('novo-boasvindas') && r.chaves.includes('novo-apresentacao')); assert.ok(!r.chaves.includes('novo-visita')); assert.ok(r.tipos.includes('Visita presencial'));
});
test('ficha do CRIA: técnico troca distrital e regional pela lista; escolher um limita o outro', async () => {
  const h = criarHub(), p = await N.abrir(h, BIA); await p.evaluate(() => openFicha('10')); assert.equal(await p.isDisabled('#cTec'), true); assert.equal(await p.locator('#cStatus').count(), 0);
  await p.waitForSelector('[data-lugar=d]:not([disabled])'); await p.selectOption('[data-lugar=d]', { label: 'Dora Distrital' }); assert.equal(await p.inputValue('[data-lugar=r]'), ''); assert.equal(await p.getAttribute('[data-lugar=r] optgroup', 'label'), 'Do distrital Dora Distrital');
  await p.selectOption('[data-lugar=r]', 'MG TESTE SUL'); await p.click('#cSave'); await espera(() => h.cliente(10).regional === 'MG TESTE SUL', 'salvar'); assert.equal(h.dados(10).distrital, 'DORA DISTRITAL'); assert.equal(h.cliente(10).tecnicoEmail, BIA); limpo(p);
});
test('ficha com alteração não salva não fecha no Esc', async () => {
  const p = await N.abrir(criarHub(), BIA); await p.evaluate(() => openFicha('10')); await p.fill('#fichaBody [data-k=municipio]', 'Outra'); await p.keyboard.press('Escape'); assert.ok(await p.isVisible('#ficha')); await p.click('#fClose'); assert.ok(!(await p.isVisible('#ficha')));
});
test('Novos: sugere, aprova e o cliente entra; quem não aprova só consulta', async () => {
  const h = criarHub(); h.poeCliente(16, 'Fazenda Épsilon'); h.poeFormulario('Fazenda Nova');
  const x = await N.abrir(h, PAULA); await aba(x, 'novos'); await x.waitForFunction(() => /ligam o envio/.test(document.querySelector('#view').innerText)); assert.equal(await x.locator('[data-ap],[data-rc],#ncLiga').count(), 0);
  const p = await N.abrir(h, ANA); assert.equal(await p.innerText('#nNovos'), '1'); await aba(p, 'novos'); await p.waitForSelector('#nT0 [data-ust]'); assert.match(await p.innerText('#nT0'), /Bia Fictícia Souza sugerido/); assert.equal(await p.inputValue('#cT0'), BIA);
  await p.waitForSelector('#nDi0'); assert.equal(await p.inputValue('#nDi0'), 'DINO DISTRITAL'); await p.click('[data-ap="0"]'); await espera(() => h.formulario()[0].Status === 'validado', 'aprovar');
  const c = h.linhas('Clientes').at(-1); assert.deepEqual([c.fazenda, c.tecnicoEmail, c.regional], ['Fazenda Nova', BIA, 'MG TESTE NORTE']); assert.deepEqual(h.emails.map(m => m.to), [BIA, ANA], 'em teste, distrital e regional não recebem'); limpo(p);
});
test('ligar o e-mail de verdade pede confirmação', async () => {
  const h = criarHub(), p = await N.abrir(h, ANA); await aba(p, 'novos'); await p.click('#ncLiga'); assert.equal(h.props.NOVO_EMAIL_LIGADO, undefined); await p.click('#ncLiga'); await espera(() => h.props.NOVO_EMAIL_LIGADO === 'SIM', 'ligar'); limpo(p);
});
test('lembrete para o grupo do WhatsApp: texto de cada etapa, com o link acompanhando a edição', async () => {
  const h = criarHub({ agora: '2027-01-02T10:00:00-03:00' }); h.pedir(ANA, 'bootstrap'); h.rodar('instalarLembretes'); const p = await N.abrir(h, ANA); await aba(p, 'coletas'); await p.waitForSelector('[data-lg]');
  const textos = await p.evaluate(() => Object.fromEntries(S.lemb.etapas.map(e => [e.id, msgLembreteGrupo(e)]))); assert.equal(Object.keys(textos).length, 5);
  assert.match(textos['col-2027-01'], /coleta de dados do Alta CRIA, de \*11 a 13 de janeiro\*[^]*que sai em 4 de janeiro[^]*DairyComp[^]*até 11 de janeiro[^]*altacriabr@gmail\.com/);
  assert.match(textos['col-2027-07'], /questionário online[^]*\*5 a 9 de julho\*[^]*Link: https:/); assert.match(textos['col-2027-10'], /das fazendas VIP, de \*4 e 5 de outubro\*/);
  await p.locator('[data-lg]').first().click(); await p.fill('#lgTxt', 'Olá, grupo & todos'); assert.equal(await p.getAttribute('#lgAbre', 'href'), 'https://wa.me/?text=' + encodeURIComponent('Olá, grupo & todos')); limpo(p);
});
test('lembretes: Ana libera pela Agenda; outro admin só confere', async () => {
  const h = criarHub({ agora: '2027-01-02T10:00:00-03:00' }); h.pedir(ANA, 'bootstrap'); h.rodar('instalarLembretes'); const abre = async e => { const p = await N.abrir(h, e); await aba(p, 'coletas'); await p.locator('[data-lb]').first().click(); await p.waitForSelector('[data-tst]'); return p; };
  assert.equal(await (await abre(PAULA)).locator('[data-ok]').count(), 0); const p = await abre(ANA), mails = await p.locator('iframe[sandbox]').evaluateAll(L => L.map(i => i.srcdoc)); assert.ok(mails.length && mails.every(x => !/<script/i.test(x)), 'exemplo de e-mail sem script'); await p.click('[data-ok]'); await espera(() => JSON.parse(h.props.LEMBRETES_OK || '{}')['col-2027-01'], 'liberar'); limpo(p);
});
test('agenda para distritais e regionais: Ana confere, confirma e envia; outro admin só vê', async () => {
  const h = criarHub({ agora: '2027-01-02T10:00:00-03:00' }); h.pedir(ANA, 'bootstrap'); h.rodar('instalarLembretes'); const abre = async e => { const p = await N.abrir(h, e); await aba(p, 'coletas'); await p.click('#arAbre'); await p.waitForSelector('[data-tst]'); return p; };
  const fila = () => h.g.planilhas[h.props.LEMBRETES_FILA_ID].getSheetByName('Fila').objetos().length;
  assert.equal(await (await abre(PAULA)).locator('[data-ok]').count(), 0); const p = await abre(ANA); assert.match(await p.innerText('[data-ok]'), /3 pessoas/);
  await p.click('[data-ok]'); assert.equal(fila(), 0, 'o primeiro clique só pede confirmação'); await p.click('[data-ok]'); await espera(() => fila() === 3, 'enviar'); await p.waitForFunction(() => /3 na fila/.test(document.querySelector('#agrepCard').innerText)); limpo(p);
});
test('cliente nos dois programas: a ação lançada em um aparece no outro', async () => {
  const h = criarHub(); h.poeCliente(30, 'Fazenda Dupla', { cliente: 'Titular Integra Um' }); h.pedir(BIA, 'add_acao', { acao: { clienteId: '30', tipo: 'Visita presencial', data: '2027-01-10' } });
  const p = await N.abrir(h, BIA); await p.click('#prog [data-p=integra]'); await p.evaluate(() => openFicha('INT-1')); await p.click('.ftrilho [data-ft=tl]'); assert.match(await p.innerText('.tl'), /lançada no Alta CRIA/); limpo(p);
});
test('Novos clientes do Integra: mostra quem ainda não está no projeto e leva para Prospectos sem técnico', async () => {
  const h = criarHub(), p = await N.abrir(h, ANA); await p.click('#prog [data-p=integra]'); await aba(p, 'sugestoes'); await p.waitForSelector('[data-sg]'); assert.equal(await p.locator('[data-sg]').count(), 1); assert.match(await p.innerText('#sgList'), /COMPRADOR DE TESTE[\s\S]*R\$ 90\.000/);
  await p.click('[data-sg]'); await espera(() => h.cliente('INT-3'), 'criar o prospecto'); const c = h.cliente('INT-3'); assert.deepEqual([c.status, c.tecnico, c.distrital, c.municipio], ['prospecto', '', 'DORA DISTRITAL', 'PASSOS']); limpo(p);
});
test('falta configuração no servidor: aparece a faixa amarela', async () => {
  const h = criarHub(); delete h.props.APROVA_NOVOS; const p = await N.abrir(h, ANA); await p.waitForSelector('#hubAviso'); assert.match(await p.innerText('#hubAviso'), /APROVA_NOVOS/);
});
test('nome com sinais de código aparece como texto, sem rodar nada', async () => {
  const h = criarHub(), mau = '<img src=x onerror="window.furou=1">'; h.poeCliente(31, mau, { cliente: mau, municipio: mau }); h.pedir(BIA, 'add_nota', { nota: { clienteId: '31', texto: mau } }); h.poeFormulario(mau);
  const p = await N.abrir(h, ANA); for (const t of ['dia', 'clientes', 'coletas', 'painel', 'novos']) { await aba(p, t); await p.waitForLoadState('networkidle'); } await p.evaluate(() => openFicha('31')); for (const f of ['dados', 'pessoas', 'tl', 'notas']) await p.click(`.ftrilho [data-ft=${f}]`);
  assert.equal(await p.evaluate(() => window.furou), undefined);
});

const REL = '<!doctype html><meta charset="utf-8"><title>R</title><p id="o"></p><script>var x;try{x=parent.document.title}catch(e){x="isolado"}document.getElementById("o").textContent=x</script>';
const sobeRel = h => h.pedir(ANA, 'subir_relatorio', { etapaId: 'col-2027-01', clienteId: '10', arquivo: 'a.html', base64: Buffer.from(REL).toString('base64') }).relatorio;
test('página do cliente: abre o relatório isolado do site; link vencido ou errado explica o que fazer', async () => {
  const h = criarHub(), t = sobeRel(h).token, ver = c => N.abrir(h, '', { caminho: 'relatorio/#' + c, largura: 390, altura: 800 });
  const p = await ver(t); assert.equal(await p.frameLocator('iframe').locator('#o').innerText(), 'isolado'); assert.deepEqual(p.pedidos, ['relatorio_abrir']); limpo(p);
  for (const [c, m] of [['A'.repeat(43), /não vale mais/], ['curto', /incompleto/]]) { const q = await ver(c); await q.waitForSelector('[role=alert]'); assert.match(await q.innerText('h1'), m); }
  h.g.passar({ dias: 91 }); const v = await ver(t); await v.waitForSelector('[role=alert]'); assert.match(await v.innerText('h1'), /venceu/);
});
test('relatórios: subir em lote só casa sozinho com nome igual', async () => {
  const h = criarHub(), p = await N.abrir(h, ANA); await aba(p, 'relatorios'); const arq = (name, t) => ({ name, mimeType: 'text/html', buffer: Buffer.from(`<!doctype html><title>${t}</title><h1>${t}</h1>`) });
  await p.setInputFiles('#rArq', [arq('Fazenda Alfa.html', 'Fazenda Alfa'), arq('Fazenda Alf.html', 'Fazenda Alf'), arq('Fazenda Beta.html', 'Fazenda Gama')]); await p.waitForSelector('#rGo');
  assert.deepEqual(await p.evaluate(() => S.relUp.itens.filter(i => i.ok).map(i => i.cid)), ['10']); await p.click('#rGo'); await espera(() => h.linhas('Relatorios').length === 1, 'subir'); assert.equal(h.linhas('Relatorios')[0].clienteId, '10'); limpo(p);
});
