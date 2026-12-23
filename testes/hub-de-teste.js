/* Um Hub inteiro de mentira, pronto para os testes: equipe, clientes, planilha do formulário e pastas.
 * Pessoas, fazendas, telefones e e-mails são inventados (e-mails sempre em @exemplo.test, que não existe). */
'use strict';
const { Google, Aba, Planilha, HUB, blobDe } = require('./simulador');

const ANA = 'ana@exemplo.test', RAFA = 'rafa@exemplo.test', PAULA = 'paula@exemplo.test', BIA = 'bia@exemplo.test', CAIO = 'caio@exemplo.test', EX = 'saiu@exemplo.test';
const CAB_FORM = ['Nome de faturamento 1', 'Fazenda', 'Código', 'Responsável', 'Cidade', 'Estado', 'E-mail proprietário', 'Proprietário', 'Leite/Dia', 'N Vacas',
  'Envio de dados', 'Whats 1', 'Cargo Whats 1', 'Número Whats 1', 'Whats 2', 'Cargo Whats 2', 'Número Whats 2', 'Regional', 'Entrada', 'Alta Integra', 'Observação',
  'Situação no Programa', 'Status', 'Recebido em', 'CPF/CNPJ'];

function criarHub(opc = {}) {
  const g = new Google(opc.agora), h = { g, emails: g.emails, props: g.props, antes: {} };
  const SHEETS = g.valor(HUB, 'SHEETS'), REP = g.valor(HUB, 'REP_COLS_'), CADASTROS = g.valor(HUB, 'CADASTROS_SHEET_ID');
  const gid = { painel: g.valor(HUB, 'CADASTROS_GID_PAINEL'), quest: g.valor(HUB, 'QUESTIONARIO_GID') };

  g.planilhas.hub = new Planilha('hub', Object.keys(SHEETS).map(n => new Aba(n, [SHEETS[n].slice()])).concat(new Aba('Representantes', [REP.slice()])));
  g.planilhas[CADASTROS] = new Planilha(CADASTROS, [new Aba('Base', [CAB_FORM.slice()]), new Aba('Painel', [['Código', 'Fazenda']], gid.painel), new Aba('Respostas_26', [['timestamp', 'codigoAcesso']], gid.quest)]);
  g.planilhas.gestao = new Planilha('gestao', [new Aba('central', [])]);
  g.planilhas.acessos = new Planilha('acessos', [new Aba('Acessos', [['email', 'nome', 'perfil', 'ativo', 'hub']])]);
  g.drive.novaPasta('Anexos', null, 'raiz');
  // As planilhas também são arquivos no Drive (o backup copia por lá).
  for (const id of ['hub', CADASTROS]) { const a = g.drive.novo(id, blobDe('planilha', 'x', id), null); delete g.drive.arquivos[a.id]; a.id = id; g.drive.arquivos[id] = a; }
  Object.assign(g.props, { SHEET_ID: 'hub', FOLDER_ID: 'raiz', SECRET: 'segredo-de-teste', NOTAS_MIGRADAS: 'sim', APROVA_NOVOS: ANA + ', ' + RAFA,
    GESTAO_PLANILHA_ID: 'gestao', ACESSOS_PLANILHA_ID: 'acessos', BASE_ALTA_FONTE: JSON.stringify({ url: 'https://altaleite.github.io/leite-dashs/data/hub/teste.bin', k: 'CHAVE-DE-TESTE' }) });

  h.cadastros = g.planilhas[CADASTROS];
  h.aba = n => g.planilhas.hub.getSheetByName(n);
  h.linhas = n => h.aba(n).objetos();
  h.cliente = id => h.linhas(String(id).startsWith('INT-') ? 'Integra' : 'Clientes').find(c => c.id === String(id));
  h.dados = id => JSON.parse(h.cliente(id).dados || '{}');
  h.rodar = (nome, ...args) => g.rodar(HUB, nome, args, h.antes);
  h.relogio = iso => g.relogio(iso);
  // Sessão de verdade, feita pelo próprio servidor (mesma assinatura do login).
  h.token = email => { const m = h.rodar('membro_', email); return m ? h.rodar('sessaoHub_', m).token : ''; };
  h.bruto = corpo => JSON.parse(h.rodar('doPost', { postData: { contents: typeof corpo === 'string' ? corpo : JSON.stringify(corpo) } }).texto);
  h.pedir = (email, action, corpo = {}) => h.bruto({ ...corpo, action, token: h.token(email) });
  // Retrato dos dados (menos o registro de uso), para conferir que uma recusa não mudou nada.
  h.retrato = () => JSON.stringify([Object.keys(SHEETS).filter(n => n !== 'Log').map(n => h.aba(n).linhas), h.aba('Representantes').linhas, h.cadastros.abas.map(a => a.linhas),
    Object.fromEntries(Object.entries(g.props).filter(([k]) => k !== 'ESQUEMA' && k !== 'AGENDA_2027')), Object.values(g.drive.arquivos).map(a => [a.id, a.lixo]), g.emails.length]);

  const pessoa = (email, nome, perfil, ativo = 'SIM') => h.aba('Equipe').poe({ email, nome, perfil, ativo });
  pessoa(ANA, 'Ana Teste Silva', 'admin'); pessoa(RAFA, 'Rafa Exemplo Lima', 'admin'); pessoa(PAULA, 'Paula Modelo Reis', 'admin');
  pessoa(BIA, 'Bia Fictícia Souza', 'equipe'); pessoa(CAIO, 'Caio Inventado Melo', 'equipe'); pessoa(EX, 'Saiu Da Equipe', 'admin', 'NÃO');

  h.poeCliente = (id, fazenda, x = {}) => h.aba('Clientes').poe({ id: String(id), fazenda, cliente: 'Titular ' + fazenda, municipio: 'Uberaba', estado: 'MG', regional: 'MG TESTE NORTE',
    tecnico: 'Bia Fictícia Souza', tecnicoEmail: BIA, status: 'ativo', entrada: '10/02/2026', email: `faz${id}@exemplo.test`,
    contatos: JSON.stringify([{ nome: 'Contato ' + id, funcao: 'Gerente', tel: '34 99999-00' + String(id).padStart(2, '0').slice(-2), email: '' }]),
    ...x, dados: JSON.stringify(x.dados || {}) });
  h.poeIntegra = (n, cliente, x = {}) => h.aba('Integra').poe({ id: 'INT-' + n, cliente, municipio: 'Uberaba', estado: 'MG', regional: 'MG TESTE NORTE', distrital: 'DINO DISTRITAL',
    tecnico: 'Bia Fictícia Souza', tecnicoEmail: BIA, status: 'ativo', stake: '[]', ...x, dados: JSON.stringify(x.dados || {}) });
  h.poeFormulario = (fazenda, x = {}) => { const b = h.cadastros.getSheetByName('Base'); b.poe({ 'Nome de faturamento 1': 'Titular ' + fazenda, Fazenda: fazenda, Cidade: 'Uberaba', Estado: 'Minas Gerais', 'N Vacas': '320',
    'Leite/Dia': '9.600', 'Whats 1': 'Contato Novo', 'Cargo Whats 1': 'Gerente', 'Número Whats 1': '(34) 99999-1234', Status: 'pendente', 'Recebido em': '08/01/2027', Regional: 'MG TESTE NORTE', ...x });
    return { linha: b.getLastRow(), chave: [x['Recebido em'] || '08/01/2027', fazenda, x['Nome de faturamento 1'] || 'Titular ' + fazenda].join('|') }; };
  h.formulario = () => h.cadastros.getSheetByName('Base').objetos();
  h.poeRep = (papel, nome, regional, email) => h.aba('Representantes').poe({ papel, nome, regional, email });

  if (!opc.vazio) {
    h.poeCliente(10, 'Fazenda Alfa', { vip: 'SIM', dados: { distrital: 'DINO DISTRITAL', software: 'Ideagri' } });
    h.poeCliente(11, 'Fazenda Beta', { dados: { distrital: 'DINO DISTRITAL', software: 'Excel' } });
    h.poeCliente(12, 'Fazenda Gama', { municipio: 'Passos', regional: 'MG TESTE SUL', tecnico: 'Caio Inventado Melo', tecnicoEmail: CAIO, dados: { distrital: 'DORA DISTRITAL', software: 'MyDC' } });
    h.poeCliente(13, 'Fazenda Delta', { regional: 'MG TESTE SUL', status: 'saida', saidaEm: '01/10/2026', dados: { distrital: 'DORA DISTRITAL' } });
    h.poeIntegra(1, 'Titular Integra Um', { software: 'Ideagri' });
    h.poeIntegra(2, 'Titular Integra Dois', { status: 'prospecto', tecnico: 'Caio Inventado Melo', tecnicoEmail: CAIO, distrital: 'DORA DISTRITAL', regional: 'MG TESTE SUL' });
    h.poeRep('Distrital', 'DINO DISTRITAL', '', 'dino@exemplo.test'); h.poeRep('Distrital', 'DORA DISTRITAL', '', '');
    h.poeRep('Regional', 'RUTE REGIONAL', 'MG TESTE NORTE', 'rute@exemplo.test'); h.poeRep('Regional', 'RUI REGIONAL', 'MG TESTE SUL', 'rui@exemplo.test');
  }
  return h;
}
const b64 = s => Buffer.from(s).toString('base64');
module.exports = { criarHub, b64, ANA, RAFA, PAULA, BIA, CAIO, EX };
