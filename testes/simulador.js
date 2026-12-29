/* Google simulado, para rodar o servidor do Hub (hub/apps-script/*.gs) sem internet e sem tocar em nada real.
 * Planilhas, Drive, propriedades, e-mail e relógio ficam na memória. E-mail nenhum sai: tudo cai em hub.emails.
 * Cada chamada roda o código do zero, como no Apps Script (variável global não sobrevive de uma chamada para outra).
 * Só dados inventados aqui: este repositório é público. */
'use strict';
const fs = require('node:fs'), vm = require('node:vm'), crypto = require('node:crypto'), path = require('node:path');

const RAIZ = path.join(__dirname, '..');
const GS = path.join(RAIZ, 'hub/apps-script');
const HUB = ['EmailCria', 'Code', 'Agenda', 'NovoCliente', 'LembretesColeta', 'Relatorios', 'Backup', 'Conferencia'].map(n => path.join(GS, n + '.gs'));
const ENVIO = ['EmailCria', 'LembretesEnvio', 'Conferencia'].map(n => path.join(GS, n + '.gs'));
const FORMULARIO = [path.join(GS, 'EmailCria.gs'), path.join(GS, 'Conferencia.gs'), path.join(RAIZ, 'formulario/apps-script/Code.gs')];

const compilados = {};
const script = f => compilados[f] || (compilados[f] = new vm.Script(fs.readFileSync(f, 'utf8'), { filename: f }));

/* Data no fuso de São Paulo (-03:00, sem horário de verão). Formato que o simulador não conhece dá erro, para ninguém
 * confiar em um resultado inventado. */
function formata(data, fuso, f) {
  if (fuso !== 'America/Sao_Paulo') throw new Error('Simulador: fuso não previsto: ' + fuso);
  const s = new Date(data.getTime() - 3 * 36e5).toISOString();
  const [a, m, d] = s.slice(0, 10).split('-');
  const r = { 'yyyy-MM-dd': s.slice(0, 10), "yyyy-MM-dd'T'HH:mm:ss": s.slice(0, 19), 'dd/MM/yyyy': `${d}/${m}/${a}`, H: String(Number(s.slice(11, 13))) }[f];
  if (r === undefined) throw new Error('Simulador: formato de data não previsto: ' + f);
  return r;
}

/* ---------- planilhas ---------- */
const texto = v => v === null || v === undefined ? '' : v instanceof Date || Object.prototype.toString.call(v) === '[object Date]' ? formata(v, 'America/Sao_Paulo', 'dd/MM/yyyy') : String(v);
class Aba {
  constructor(nome, linhas, gid) { this.nome = nome; this.linhas = linhas || []; this.gid = gid || 0; this.max = 1000; this.listas = {}; }
  getName() { return this.nome; }
  getSheetId() { return this.gid; }
  getLastRow() { for (let i = this.linhas.length; i > 0; i--) if ((this.linhas[i - 1] || []).some(x => texto(x) !== '')) return i; return 0; }
  getLastColumn() { return this.linhas.reduce((m, l) => { for (let j = l.length; j > m; j--) if (texto(l[j - 1]) !== '') return j; return m; }, 0); }
  getMaxRows() { return Math.max(this.max, this.linhas.length); }
  getMaxColumns() { return 100; }
  setFrozenRows() {}
  insertColumnAfter() {}
  insertRowsAfter(_, n) { this.max += n; }
  appendRow(l) { const r = this.getLastRow(); this.linhas.length = r; this.linhas.push(Array.from(l)); }
  getDataRange() { return this.getRange(1, 1, Math.max(1, this.getLastRow()), Math.max(1, this.getLastColumn())); }
  getRange(r, c, h = 1, w = 1) {
    if (!(r >= 1 && c >= 1 && h >= 1 && w >= 1)) throw new Error(`Intervalo inválido em ${this.nome}: ${[r, c, h, w]}`);
    const aba = this, ler = f => Array.from({ length: h }, (_, i) => Array.from({ length: w }, (_, j) => f((aba.linhas[r - 1 + i] || [])[c - 1 + j])));
    const o = {
      getDisplayValues: () => ler(texto),
      getValues: () => ler(v => v === undefined ? '' : v),
      setValues(v) {
        // O Google recusa quando o tamanho não bate; aqui também.
        if (v.length !== h || Array.from(v).some(l => l.length !== w)) throw new Error(`setValues em ${aba.nome}: o tamanho dos dados não bate com o intervalo`);
        // Coluna com lista fechada (aba.listas = { coluna: [opções] }) recusa valor de fora, como no Google.
        Array.from(v).forEach(l => Array.from(l).forEach((x, j) => { const ops = aba.listas[c + j]; if (ops && texto(x) !== '' && !ops.includes(texto(x))) throw new Error(`Valor fora da lista em ${aba.nome}: ${x}`); }));
        Array.from(v).forEach((l, i) => { while (aba.linhas.length < r + i) aba.linhas.push([]); Array.from(l).forEach((x, j) => { aba.linhas[r - 1 + i][c - 1 + j] = x; }); });
        for (const l of aba.linhas) for (let j = 0; j < l.length; j++) if (l[j] === undefined) l[j] = '';
        return o;
      },
      setValue(v) { return o.setValues(Array.from({ length: h }, () => Array(w).fill(v))); },
      clearContent() { return o.setValue(''); },
      getDataValidation: () => aba.listas[c] ? { getCriteriaValues: () => [aba.listas[c].slice(), true] } : null,
      setFontWeight: () => o, setNumberFormat: () => o
    };
    return o;
  }
  // Linhas como objetos {coluna: valor}, para os testes.
  objetos() { const h = (this.linhas[0] || []).map(texto); return this.linhas.slice(1).filter(l => l.some(x => texto(x) !== '')).map(l => Object.fromEntries(h.map((k, j) => [k, texto(l[j])]))); }
  poe(o) { const h = this.linhas[0].map(texto); for (const k in o) if (!h.includes(k)) throw new Error(`A aba ${this.nome} não tem a coluna ${k}`); this.linhas.push(h.map(k => o[k] ?? '')); }
}
class Planilha {
  constructor(id, abas) { this.id = id; this.abas = abas || []; this.editores = []; }
  getId() { return this.id; }
  getUrl() { return 'https://planilha.teste/' + this.id; }
  getSheets() { return this.abas.slice(); }
  getSheetByName(n) { return this.abas.find(a => a.nome === n) || null; }
  insertSheet(n) { if (this.getSheetByName(n)) throw new Error('Já existe a aba ' + n); const a = new Aba(n); this.abas.push(a); return a; }
  deleteSheet(a) { this.abas = this.abas.filter(x => x !== a); }
  addEditor(e) { this.editores.push(e); }
}

/* ---------- Drive ---------- */
const fila = l => { let i = 0; return { hasNext: () => i < l.length, next: () => l[i++] }; };
class Arquivo {
  constructor(drive, id, nome, blob, pasta) { Object.assign(this, { drive, id, nome, blob, pasta, lixo: false }); }
  getId() { return this.id; }
  getName() { return this.nome; }
  getBlob() { return this.blob; }
  setContent(s) { this.blob = blobDe(s, 'application/json', this.nome); }
  setTrashed(v) { this.lixo = v; }
  getOwner() { return { getEmail: () => 'dono@exemplo.test' }; }
  getParents() { return fila([this.pasta]); }
  makeCopy(nome, pasta) { return this.drive.novo(nome, this.blob, pasta); }
}
class Pasta {
  constructor(drive, id, nome, pai) { Object.assign(this, { drive, id, nome, pai }); }
  getId() { return this.id; }
  getName() { return this.nome; }
  getUrl() { return 'https://pasta.teste/' + this.id; }
  isTrashed() { return false; }
  getParents() { return fila(this.pai ? [this.pai] : []); }
  arquivos() { return Object.values(this.drive.arquivos).filter(a => a.pasta === this && !a.lixo); }
  getFiles() { return fila(this.arquivos()); }
  getFilesByName(n) { return fila(this.arquivos().filter(a => a.nome === n)); }
  getFolders() { return fila(Object.values(this.drive.pastas).filter(p => p.pai === this)); }
  getFoldersByName(n) { return fila(Object.values(this.drive.pastas).filter(p => p.pai === this && p.nome === n)); }
  createFolder(n) { return this.drive.novaPasta(n, this); }
  createFile(a, conteudo, mime) { return typeof a === 'string' ? this.drive.novo(a, blobDe(conteudo, mime, a), this) : this.drive.novo(a.getName(), a, this); }
}
class Drive {
  constructor() { this.arquivos = {}; this.pastas = {}; this.n = 0; }
  novo(nome, blob, pasta) { const id = 'arq' + (++this.n); return (this.arquivos[id] = new Arquivo(this, id, nome, blob, pasta)); }
  novaPasta(nome, pai, id) { id = id || 'pasta' + (++this.n); return (this.pastas[id] = new Pasta(this, id, nome, pai || null)); }
  createFolder(n) { return this.novaPasta(n); }
  getFolderById(id) { if (!this.pastas[id]) throw new Error('Pasta não encontrada: ' + id); return this.pastas[id]; }
  getFileById(id) { if (!this.arquivos[id]) throw new Error('Arquivo não encontrado: ' + id); return this.arquivos[id]; }
}
function blobDe(b, mime, nome) { b = Buffer.from(b); return { getBytes: () => b, getContentType: () => mime, getName: () => nome, getDataAsString: () => b.toString('utf8') }; }

/* ---------- o "Google" de um teste ---------- */
class Google {
  constructor(agora) {
    this.agora = 0; this.relogio(agora || '2027-01-11T10:00:00-03:00');
    this.props = {}; this.planilhas = {}; this.drive = new Drive(); this.emails = []; this.gmail = []; this.gatilhos = []; this.cacheDados = {}; this.logs = [];
    this.emailFalha = null; this.gmailFalha = null;
    this.site = () => { throw new Error('Simulador: o servidor tentou abrir um endereço da internet'); };
  }
  relogio(iso) { const t = new Date(iso).getTime(); if (!t) throw new Error('Data inválida: ' + iso); this.agora = t; }
  passar({ min = 0, dias = 0 }) { this.agora += min * 6e4 + dias * 864e5; }

  ambiente() {
    const G = this;
    const DataSim = class extends Date { constructor(...a) { if (a.length) super(...a); else super(G.agora); } static now() { return G.agora; } };
    return {
      console, Date: DataSim,
      Logger: { log: m => { G.logs.push(String(m)); } },
      PropertiesService: { getScriptProperties: () => ({ getProperty: k => G.props[k] ?? null, setProperty: (k, v) => { G.props[k] = String(v); }, deleteProperty: k => { delete G.props[k]; }, getProperties: () => ({ ...G.props }) }) },
      CacheService: { getScriptCache: () => ({
        get: k => { const c = G.cacheDados[k]; return c && c.ate > G.agora ? c.v : null; },
        put: (k, v, seg) => { G.cacheDados[k] = { v: String(v), ate: G.agora + (seg || 600) * 1000 }; },
        remove: k => { delete G.cacheDados[k]; } }) },
      LockService: { getScriptLock: () => ({ waitLock() {}, tryLock: () => true, releaseLock() {} }) },
      SpreadsheetApp: { flush() {}, openById: id => { if (!G.planilhas[id]) throw new Error('Planilha não encontrada: ' + id); return G.planilhas[id]; },
        create: () => { const id = 'plan' + (Object.keys(G.planilhas).length + 1); return (G.planilhas[id] = new Planilha(id, [new Aba('Página1')])); } },
      DriveApp: G.drive,
      MailApp: { sendEmail: m => { if (G.emailFalha) throw new Error(G.emailFalha); G.emails.push({ ...m }); } },
      Gmail: { Users: { Messages: { send: (m, quem) => { const e = G.gmailFalha && G.gmailFalha(G.gmail.length); if (e) throw new Error(e); G.gmail.push({ raw: Buffer.from(m.raw, 'base64url').toString('utf8'), quem }); } } } },
      UrlFetchApp: { fetch: (u, o) => { const r = G.site(u, o); return { getContentText: () => typeof r === 'string' ? r : JSON.stringify(r), getResponseCode: () => 200 }; } },
      ScriptApp: {
        getProjectTriggers: () => G.gatilhos.map(f => ({ getHandlerFunction: () => f })),
        deleteTrigger: t => { G.gatilhos.splice(G.gatilhos.indexOf(t.getHandlerFunction()), 1); },
        newTrigger: f => { const t = { timeBased: () => t, everyMinutes: () => t, everyHours: () => t, everyDays: () => t, atHour: () => t, create: () => { G.gatilhos.push(f); } }; return t; } },
      ContentService: { MimeType: { JSON: 'json' }, createTextOutput: s => ({ texto: s, setMimeType() { return this; } }) },
      Utilities: {
        Charset: { UTF_8: 'utf8' }, DigestAlgorithm: { SHA_256: 'sha256' },
        getUuid: () => crypto.randomUUID(), formatDate: formata, newBlob: blobDe,
        base64Encode: s => Buffer.from(s).toString('base64'), base64Decode: s => Buffer.from(s, 'base64'),
        base64EncodeWebSafe: s => Buffer.from(s).toString('base64url'), base64DecodeWebSafe: s => Buffer.from(s, 'base64url'),
        computeHmacSha256Signature: (s, k) => crypto.createHmac('sha256', k).update(s).digest(),
        computeDigest: (alg, s) => crypto.createHash(alg).update(s).digest() }
    };
  }
  // Roda uma função do Apps Script numa execução nova. antes = ajustes nas variáveis do arquivo (ex.: listas vazias no GitHub).
  rodar(arquivos, nome, args = [], antes = {}) {
    const c = vm.createContext(this.ambiente());
    for (const f of arquivos) script(f).runInContext(c);
    Object.assign(c, antes);
    if (typeof c[nome] !== 'function') throw new Error('Função não encontrada no servidor: ' + nome);
    return c[nome](...args);
  }
  valor(arquivos, expr) { const c = vm.createContext(this.ambiente()); for (const f of arquivos) script(f).runInContext(c); return JSON.parse(vm.runInContext(`JSON.stringify(${expr})`, c)); }
}

module.exports = { Google, Aba, Planilha, blobDe, formata, HUB, ENVIO, FORMULARIO, RAIZ };
