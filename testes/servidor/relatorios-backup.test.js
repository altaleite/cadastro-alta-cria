/* Relatórios das fazendas (link do cliente), backup e o servidor do formulário. */
'use strict';
const { test } = require('node:test'), assert = require('node:assert/strict');
const { criarHub, b64, ANA, BIA, CAIO } = require('../hub-de-teste');
const { FORMULARIO } = require('../simulador');

const JAN = 'col-2027-01', pag = n => `<!doctype html><title>${n}</title><h1>${n}</h1>`;
const sobe = (h, clienteId, conteudo, x = {}) => h.pedir(ANA, 'subir_relatorio', { etapaId: JAN, clienteId, arquivo: 'relatorio.html', base64: b64(conteudo), ...x });
const abre = (h, t) => h.bruto({ action: 'relatorio_abrir', t });

test('relatório: o link abre sem login, só o arquivo daquela fazenda, e conta a abertura', () => {
  const h = criarHub(), a = sobe(h, '10', pag('Alfa')).relatorio, b = sobe(h, '11', pag('Beta')).relatorio; assert.notEqual(a.token, b.token); assert.match(a.token, /^[\w-]{43}$/);
  assert.deepEqual(abre(h, a.token), { ok: true, base64: b64(pag('Alfa')) }); assert.equal(h.linhas('Relatorios')[0].aberturas, '1'); assert.equal(h.linhas('Relatorios')[1].aberturas, '0');
  for (const t of ['', null, {}, 'A'.repeat(43), a.id]) assert.deepEqual(abre(h, t), { ok: false, error: 'link' });
});
test('relatório: mesmo arquivo em duas fazendas, cliente inativo e arquivo que não é HTML são barrados', () => {
  const h = criarHub(); sobe(h, '10', pag('Alfa')); assert.match(sobe(h, '11', pag('Alfa')).error, /já está em outra fazenda/); assert.equal(sobe(h, '13', pag('x')).ok, false); assert.equal(sobe(h, 'INT-1', pag('x')).ok, false);
  assert.equal(sobe(h, '11', pag('x'), { arquivo: 'a.pdf' }).ok, false); assert.equal(sobe(h, '11', pag('x'), { etapaId: 'qualquer' }).ok, false); assert.equal(h.linhas('Relatorios').length, 1);
});
test('relatório: trocar mantém o link; vence em 90 dias e renova; excluir mata o link na hora', () => {
  const h = criarHub(), a = sobe(h, '10', pag('v1')).relatorio, r = sobe(h, '10', pag('v2')); assert.equal(r.trocado, true); assert.equal(r.relatorio.token, a.token); assert.equal(abre(h, a.token).base64, b64(pag('v2'))); assert.equal(h.g.drive.getFileById(a.fileId).lixo, true);
  h.g.passar({ dias: 90 }); assert.equal(abre(h, a.token).ok, true); h.g.passar({ dias: 1 }); assert.equal(abre(h, a.token).error, 'vencido');
  assert.equal(h.pedir(BIA, 'renovar_relatorio', { id: a.id }).ok, true); assert.equal(abre(h, a.token).ok, true);
  h.pedir(ANA, 'excluir_relatorio', { id: a.id }); assert.equal(abre(h, a.token).error, 'link'); assert.equal(h.g.drive.getFileById(r.relatorio.fileId).lixo, true);
});
test('relatório enviado: lança a ação uma vez; desfazer só por quem marcou ou pela gestão', () => {
  const h = criarHub(), { id } = sobe(h, '10', pag('Alfa')).relatorio, marca = () => h.pedir(BIA, 'relatorio_enviado', { id, para: ['Contato 10'], etapaNome: 'janeiro' }), acoes = () => h.pedir(BIA, 'bootstrap').acoes;
  marca(); assert.equal(marca().ja, true); assert.equal(acoes().length, 1); assert.match(acoes()[0].resumo, /Contato 10/);
  assert.equal(h.pedir(CAIO, 'relatorio_desfazer', { id }).ok, false); assert.equal(h.pedir(BIA, 'relatorio_desfazer', { id }).ok, true); assert.equal(acoes().length, 0);
});

const pastaBackup = h => h.g.drive.getFolderById(h.props.BACKUP_FOLDER_ID), nomes = h => pastaBackup(h).arquivos().map(a => a.nome).sort();
test('backup: copia as duas planilhas uma vez por dia e guarda anexo mesmo depois de apagado', () => {
  const h = criarHub(), a = h.pedir(BIA, 'upload_anexo', { clienteId: '10', nome: 'laudo.txt', base64: b64('x') }).anexo; h.rodar('backupHub'); h.rodar('backupHub');
  assert.deepEqual(nomes(h), ['Backup Cadastros 2027-01-11', 'Backup Hub 2027-01-11']); const copias = () => Object.values(h.g.drive.arquivos).filter(f => f.nome === 'laudo.txt' && !f.lixo).length; assert.equal(copias(), 2);
  h.g.drive.getFileById(a.fileId).setTrashed(true); h.g.passar({ dias: 1 }); h.rodar('backupHub'); assert.equal(copias(), 1); assert.equal(nomes(h).length, 4);
});
test('backup: guarda 30 dias e o dia 1 de cada mês por 12 meses', () => {
  const h = criarHub(); h.rodar('backupHub'); const p = pastaBackup(h), b = { getBytes: () => Buffer.from('') };
  for (const d of ['2026-12-20', '2026-12-05', '2026-12-01', '2026-02-01', '2025-12-01']) h.g.drive.novo('Backup Hub ' + d, b, p); h.g.drive.novo('Não mexer', b, p); h.rodar('backupHub');
  assert.deepEqual(nomes(h), ['Backup Cadastros 2027-01-11', 'Backup Hub 2026-02-01', 'Backup Hub 2026-12-01', 'Backup Hub 2026-12-20', 'Backup Hub 2027-01-11', 'Não mexer']);
});
test('backup: se falhar, avisa por e-mail', () => {
  const h = criarHub(); h.antes = { ACESSO_DONO: [ANA] }; delete h.g.drive.arquivos.hub; assert.throws(() => h.rodar('backupHub')); assert.deepEqual(h.emails.map(m => m.to), [ANA]); assert.equal(JSON.parse(h.props.BACKUP_ULTIMO).ok, false);
});

test('formulário: grava pelo nome da coluna, avisa e o cadastro aparece em Novos', () => {
  const h = criarHub(), envia = d => JSON.parse(h.g.rodar(FORMULARIO, 'doPost', [{ postData: { contents: JSON.stringify(d) } }]).texto);
  assert.deepEqual(envia({ faturamento1: 'Titular X', fazenda: 'Fazenda X', cidade: 'Uberaba', estado: 'Minas Gerais', leite: '9.600', vacas: '320', cpfCnpj: '123', regras: 'on', w1nome: 'Zé' }), { ok: true });
  const l = h.formulario()[0]; assert.deepEqual([l.Fazenda, l['Leite/Dia'], l['N Vacas'], l['Média/Vaca'], l.Status, l['Ciente das regras'], l['Aceite privacidade'], l['Situação no Programa'], l['Whats 1']], ['Fazenda X', '9600', '320', '30', 'pendente', 'Sim', 'Não', '', 'Zé']);
  assert.equal(h.emails.length, 1); assert.match(h.emails[0].subject, /Fazenda X/); assert.equal(h.pedir(ANA, 'bootstrap').candidatos[0].campos.Fazenda, 'Fazenda X');
});
test('formulário: se não gravar, responde erro e manda os dados por e-mail', () => {
  const h = criarHub(); h.g.planilhas = {}; const r = JSON.parse(h.g.rodar(FORMULARIO, 'doPost', [{ postData: { contents: '{"fazenda":"Fazenda Perdida"}' } }]).texto);
  assert.equal(r.ok, false); assert.equal(h.emails.length, 1); assert.match(h.emails[0].subject, /FALHA/); assert.match(h.emails[0].htmlBody, /Fazenda Perdida/);
});
test('todo e-mail do servidor leva as logos', () => {
  const h = criarHub(); h.bruto({ action: 'request_code', email: BIA }); h.pedir(ANA, 'aviso_novo', { exemplo: true }); h.pedir(ANA, 'aprovar_candidato', { ...h.poeFormulario('Nova'), tecnicoEmail: BIA });
  assert.equal(h.emails.length, 4); for (const m of h.emails) { assert.match(m.htmlBody, /cid:logosaltacria/); assert.ok(m.inlineImages.logosaltacria.getBytes().length > 1000, m.subject); }
});
