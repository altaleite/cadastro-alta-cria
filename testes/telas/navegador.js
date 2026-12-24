/* Abre o Hub num navegador de verdade, ligado ao servidor simulado. Nada sai para a internet: o que não for deste
 * repositório é respondido aqui ou bloqueado (e fica anotado em tela.fora). */
'use strict';
const http = require('node:http'), fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto'), zlib = require('node:zlib');
const { chromium } = require('playwright');
const { RAIZ } = require('../simulador');
const TIPOS = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg' };

// Base de vendas de mentira, no mesmo formato da publicada: IV(12) + AES-256-GCM(gzip(csv)) + etiqueta.
const CHAVE = Buffer.alloc(32, 7), CSV = ['cliente;cpfCnpj;municipio;estado;regional;distrital;gerReg;vendedor;perfil;ult;valor',
  'TITULAR FAZENDA NOVA;12345678900;UBERABA;MG;MG TESTE NORTE;DINO DISTRITAL;RUTE REGIONAL;;;2026-12-10;5000',
  'COMPRADOR DE TESTE;98765432100;PASSOS;MG;MG TESTE SUL;DORA DISTRITAL;RUI REGIONAL;;;2026-11-10;90000'].join('\n');
// Vendas por cliente: [nome, distrital, regional, cidade, perfil (0 = corte), tipo (1 = empresa), compra sêmen de leite, {ano: [valor por produto]}].
const VENDAS = JSON.stringify({ anos: [2026], nomes: ['Leite Europeu', 'Colostro'], meses: ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'], maxM: { 2026: 11 },
  c: [['COMPRADOR DE TESTE', 'DORA DISTRITAL', 'MG TESTE SUL', 'PASSOS-MG', 1, 0, 1, { 2026: [80000, 10000] }], ['TITULAR INTEGRA UM', 'DINO DISTRITAL', 'MG TESTE NORTE', 'UBERABA-MG', 1, 0, 1, { 2026: [99000, 0] }]] });
function cifra(texto) { const iv = Buffer.alloc(12, 1), c = crypto.createCipheriv('aes-256-gcm', CHAVE, iv); c.setAAD(Buffer.from('hub')); return Buffer.concat([iv, c.update(zlib.gzipSync(texto)), c.final(), c.getAuthTag()]); }

async function ligar() {
  const srv = http.createServer((q, r) => {
    let p = decodeURIComponent(new URL(q.url, 'http://x').pathname); if (p.endsWith('/')) p += 'index.html';
    const f = path.join(RAIZ, p);
    if (!f.startsWith(RAIZ + path.sep) || !fs.existsSync(f)) { r.statusCode = 404; return r.end(); }
    r.setHeader('content-type', TIPOS[path.extname(f)] || 'application/octet-stream'); r.end(fs.readFileSync(f));
  });
  await new Promise(ok => srv.listen(0, '127.0.0.1', ok));
  const url = `http://127.0.0.1:${srv.address().port}/`, nav = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});

  // email vazio = sem sessão (tela de login ou página do cliente).
  async function abrir(h, email, { caminho = 'hub/', largura = 1280, altura = 600, esperar = true } = {}) {
    h.props.BASE_ALTA_FONTE = JSON.stringify({ url: 'https://altaleite.github.io/leite-dashs/data/hub/teste.bin', k: CHAVE.toString('base64') });
    const cx = await nav.newContext({ viewport: { width: largura, height: altura }, timezoneId: 'America/Sao_Paulo', locale: 'pt-BR' }), p = await cx.newPage();
    p.setDefaultTimeout(8000); p.erros = []; p.fora = []; p.pedidos = [];
    // O relógio de teste do Playwright tenta rodar dentro do exemplo de e-mail, que é isolado e bloqueia. O aviso é do teste, não do Hub.
    const doRelogio = /^Blocked script execution in 'about:srcdoc'/;
    p.on('pageerror', e => { if (!doRelogio.test(String(e))) p.erros.push(String(e)); }); p.on('console', m => { if (m.type() === 'error' && !/ERR_FAILED|ERR_BLOCKED/.test(m.text()) && !doRelogio.test(m.text())) p.erros.push(m.text()); });
    await p.clock.setFixedTime(new Date(h.g.agora));
    await cx.route('**/*', async rota => {
      const u = rota.request().url(), livre = { 'access-control-allow-origin': '*' };
      if (/^(blob|data):/.test(u) || u.startsWith(url)) return rota.continue();
      if (u.startsWith('https://script.google.com/')) { const c = rota.request().postData(); p.pedidos.push(JSON.parse(c).action); return rota.fulfill({ json: h.bruto(c), headers: livre }); }
      if (u.endsWith('/data/hub/teste.bin')) return rota.fulfill({ body: cifra(CSV), headers: livre });
      if (u.endsWith('/data/hub/teste-vendas.bin')) return rota.fulfill({ body: cifra(VENDAS), headers: livre });
      if (u.endsWith('/data/versao.json')) return rota.fulfill({ json: { hub: { ate: '2026-12-18' } }, headers: livre });
      if (!/^https:\/\/fonts\.(googleapis|gstatic)\.com\//.test(u)) p.fora.push(u);
      return rota.abort();
    });
    if (email) await p.addInitScript(s => { if (window === top) localStorage.setItem('altaCriaHub.session', s); }, JSON.stringify({ token: h.token(email), email, nome: email, expires: h.g.agora + 1e9 }));
    await p.goto(url + caminho);
    if (email && esperar) await p.waitForFunction(() => typeof S !== 'undefined' && S.data);
    return p;
  }
  return { abrir, desligar: async () => { await nav.close(); srv.close(); } };
}
module.exports = { ligar };
