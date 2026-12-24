/* Conferências do próprio repositório, que é público: nada de segredo ou contato, e arquivos da tela no lugar. */
'use strict';
const { test } = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), vm = require('node:vm'), { execFileSync } = require('node:child_process');
const { criarHub } = require('../hub-de-teste');
const { RAIZ, HUB, ENVIO, Google } = require('../simulador');

const git = (...a) => execFileSync('git', a, { cwd: RAIZ, encoding: 'utf8', maxBuffer: 1e9, stdio: ['ignore', 'pipe', 'ignore'] });
const TEXTO = /\.(js|gs|html|css|json|md|yml|csv|txt)$/, arquivos = git('ls-files', '-co', '--exclude-standard').split('\n').filter(f => TEXTO.test(f) && fs.existsSync(path.join(RAIZ, f)));
const ler = f => fs.readFileSync(path.join(RAIZ, f), 'utf8');

test('nenhum e-mail de pessoa no GitHub', () => {
  // Liberados: endereços de exemplo, a conta do programa e o domínio reservado para testes.
  const ok = /^(fulano|nome|distrital|regional)@altagenetics\.com$|^contato@fazenda\.com\.br$|^tecnico@email\.com\.br$|^altacriabr@gmail\.com$|@exemplo\.test$/i, achei = [];
  // Encarregado pelos dados (LGPD): o Fael indicou este contato para o aviso público do formulário (23/12/2026). Vale só no index.html.
  const doAviso = (f, m) => f === 'index.html' && m === 'rafael.azevedo' + '@altagenetics.com';
  for (const f of arquivos) { if (f.endsWith('package-lock.json')) continue; for (const m of ler(f).match(/[\w.+-]+@[\w-]+(\.[\w-]+)*\.[a-z]{2,}/gi) || []) if (!ok.test(m) && !doAviso(f, m)) achei.push(f + ': ' + m); }
  assert.deepEqual(achei, []);
});
test('listas e chaves privadas seguem vazias no GitHub', () => {
  const g = new Google(); assert.deepEqual(g.valor(HUB, '[SEED_EQUIPE, ACESSO_TODOS, ACESSO_DONO, AVISO_NOVOS_EXCLUIR, BASE_ALTA_FONTE]'), [[], [], [], [], { url: '', k: '' }]); assert.equal(g.valor(ENVIO, 'FILA_ID'), '');
});
test('toda propriedade que o servidor usa está no CONFIGURACOES.md', () => {
  const doc = ler('hub/CONFIGURACOES.md'), usa = new Set(), internas = ['LEMBRETES_OK', 'LEMBRETES_AVISO', 'AGENDA_2027'];
  for (const f of HUB) for (const m of fs.readFileSync(f, 'utf8').matchAll(/[gs]etProperty\('(\w+)'/g)) usa.add(m[1]);
  assert.deepEqual([...usa].filter(k => !doc.includes('`' + k + '`') && !internas.includes(k)), []);
});
test('as planilhas simuladas têm todas as abas do servidor', () => { const h = criarHub(); assert.ok(h.aba('Relatorios') && h.aba('Prioridades')); });

const PAGINAS = ['hub/index.html', 'relatorio/index.html', 'hub/integra/index.html', 'index.html', 'painel-alta-cria.html'].filter(f => fs.existsSync(path.join(RAIZ, f)));
const locais = html => [...html.matchAll(/<(?:script|link|img)\b[^>]*?\b(?:src|href)="([^"]+)"/g)].map(m => m[1]).filter(u => !/^(https?:|data:|#|\/\/)/.test(u));
test('todo arquivo que as páginas chamam existe', () => {
  for (const p of PAGINAS) for (const u of locais(ler(p))) assert.ok(fs.existsSync(path.join(RAIZ, path.dirname(p), u.split('?')[0])), p + ' chama ' + u);
});
test('todo arquivo de hub/js está ligado no index.html e sem erro de escrita', () => {
  const idx = ler('hub/index.html'), js = fs.readdirSync(path.join(RAIZ, 'hub/js')).filter(f => f.endsWith('.js'));
  for (const f of js) { assert.ok(idx.includes('src="js/' + f + '?v='), f + ' não está no hub/index.html'); new vm.Script(ler('hub/js/' + f), { filename: f }); }
  assert.equal(idx.lastIndexOf('<script src='), idx.indexOf('<script src="js/inicio.js'), 'inicio.js precisa ser o último');
});
/* Mudou um .js ou .css e não trocou o ?v= : quem já abriu o Hub continua com a versão velha guardada no navegador.
 * Compara com BASE_TESTE (no GitHub, a versão que está no ar). Sem essa variável, não roda. */
test('arquivo de tela que mudou tem ?v= novo', { skip: !process.env.BASE_TESTE && 'sem BASE_TESTE' }, () => {
  const base = process.env.BASE_TESTE, antes = f => { try { return git('show', base + ':' + f); } catch { return null; } }; git('rev-parse', '--verify', base + '^{commit}');
  for (const p of ['hub/index.html', 'relatorio/index.html']) {
    const velho = antes(p); if (velho === null) continue; const vUrls = locais(velho);
    for (const u of locais(ler(p)).filter(x => x.includes('?v='))) { const f = path.join(path.dirname(p), u.split('?')[0]), a = antes(f); if (a !== null && a !== ler(f)) assert.ok(!vUrls.includes(u), `${f} mudou: troque o ?v= em ${p}`); }
  }
});
