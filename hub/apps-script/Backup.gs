/**
 * ALTA CRIA HUB — backup automático (auditoria do bioma, 21/12/2026)
 * -----------------------------------------------------------------
 * Arquivo separado do Code.gs, no MESMO projeto do Apps Script do Hub
 * (no editor: + ao lado de "Arquivos" > Script > nome "Backup").
 *
 * Todo dia, de madrugada:
 *   1. copia a planilha do Hub (clientes, ações, notas, Integra...) e a planilha
 *      Cadastros (formulário) para a pasta "Alta CRIA Hub — Backups (privado)";
 *   2. copia para lá os anexos e documentos novos do Hub (só os que ainda não têm cópia),
 *      então um anexo apagado no Hub continua guardado no backup;
 *   3. apaga cópias de planilha velhas: fica 1 por dia nos últimos 30 dias e
 *      a do dia 1 de cada mês por 12 meses;
 *   4. se der erro, manda e-mail para quem está em ACESSO_DONO (Code.gs).
 *
 * Ligar (uma vez): escolha a função instalarBackup e clique em Executar.
 * Ela cria o gatilho diário e já roda o primeiro backup.
 * Restaurar: abra a pasta de backups, escolha a cópia do dia e use
 * Arquivo > Fazer uma cópia, ou copie a aba de volta para a planilha do Hub.
 */

var BACKUP_PASTA_NOME = 'Alta CRIA Hub — Backups (privado)';
var BACKUP_HORA = 3;              // hora do dia (fuso do projeto) em que o backup roda
var BACKUP_DIAS = 30;             // cópias diárias guardadas
var BACKUP_MESES = 12;            // cópias do dia 1 guardadas
var BACKUP_LIMITE_MS = 4.5 * 60 * 1000; // para antes do limite de 6 min do Apps Script; o resto vai no dia seguinte

function instalarBackup() {
  ScriptApp.getProjectTriggers().forEach(function (t) {
    if (t.getHandlerFunction() === 'backupHub') ScriptApp.deleteTrigger(t);
  });
  ScriptApp.newTrigger('backupHub').timeBased().everyDays(1).atHour(BACKUP_HORA).create();
  Logger.log('Gatilho diário criado (por volta de ' + BACKUP_HORA + 'h). Rodando o primeiro backup agora...');
  backupHub();
}

function backupHub() {
  var inicio = Date.now();
  var props = PropertiesService.getScriptProperties();
  var res = { quando: nowIso_(), planilhas: [], anexosNovos: 0, anexosPendentes: false, apagadas: 0 };
  try {
    var pasta = backupPasta_();
    var dia = Utilities.formatDate(new Date(), 'America/Sao_Paulo', 'yyyy-MM-dd');

    // 1. planilhas
    [[props.getProperty('SHEET_ID'), 'Hub'], [CADASTROS_SHEET_ID, 'Cadastros']].forEach(function (p) {
      if (!p[0]) return;
      var nome = 'Backup ' + p[1] + ' ' + dia;
      var ja = pasta.getFilesByName(nome);
      if (ja.hasNext()) { res.planilhas.push(nome + ' (já existia)'); return; }
      DriveApp.getFileById(p[0]).makeCopy(nome, pasta);
      res.planilhas.push(nome);
    });

    // 2. anexos e documentos novos
    var r = backupAnexos_(pasta, inicio);
    res.anexosNovos = r.novos;
    res.anexosPendentes = r.pendentes;

    // 3. limpeza das cópias velhas
    res.apagadas = backupLimpar_(pasta);

    res.ok = true;
    props.setProperty('BACKUP_ULTIMO', JSON.stringify(res));
    Logger.log(JSON.stringify(res));
    return res;
  } catch (err) {
    res.ok = false;
    res.erro = String(err && err.message || err);
    props.setProperty('BACKUP_ULTIMO', JSON.stringify(res));
    try {
      // ACESSO_DONO fica no Code.gs (preenchido só na cópia publicada). Sem pedir permissão nova ao Google.
      var para = (typeof ACESSO_DONO !== 'undefined' && ACESSO_DONO.length) ? ACESSO_DONO : destinatariosAviso_();
      if (para.length) enviarEmailCria_({ to: para.join(','), subject: 'Alta CRIA Hub: o backup de hoje falhou', titulo: 'O backup de hoje falhou', body:
        'O backup automático do Hub falhou em ' + res.quando + '.\n\nErro: ' + res.erro +
        '\n\nOs dados do Hub não foram afetados. Se repetir amanhã, peça ao Claude para olhar.' });
    } catch (e) {}
    throw err;
  }
}

// Para conferir no editor: mostra quando foi o último backup e o que ele fez.
function statusBackup() {
  var s = PropertiesService.getScriptProperties().getProperty('BACKUP_ULTIMO');
  Logger.log(s || 'Ainda não rodou nenhum backup.');
  Logger.log('Pasta: ' + backupPasta_().getUrl());
  return s ? JSON.parse(s) : null;
}

function backupPasta_() {
  var props = PropertiesService.getScriptProperties();
  var id = props.getProperty('BACKUP_FOLDER_ID');
  if (id) { try { var f = DriveApp.getFolderById(id); if (!f.isTrashed()) return f; } catch (e) {} }
  var pasta = DriveApp.createFolder(BACKUP_PASTA_NOME);
  props.setProperty('BACKUP_FOLDER_ID', pasta.getId());
  return pasta;
}

function subpasta_(pai, nome) {
  var it = pai.getFoldersByName(nome);
  return it.hasNext() ? it.next() : pai.createFolder(nome);
}

// Índice {id do arquivo no Hub: id da cópia} num arquivo da própria pasta de backup.
function backupAnexos_(pasta, inicio) {
  var rootId = PropertiesService.getScriptProperties().getProperty('FOLDER_ID');
  if (!rootId) return { novos: 0, pendentes: false };
  var destino = subpasta_(pasta, 'anexos');
  var idxIt = destino.getFilesByName('indice.json');
  var idxFile = idxIt.hasNext() ? idxIt.next() : null;
  var idx = {};
  if (idxFile) { try { idx = JSON.parse(idxFile.getBlob().getDataAsString()) || {}; } catch (e) { idx = {}; } }
  var novos = 0, pendentes = false;

  function copiar(origem, dest) {
    var fs = origem.getFiles();
    while (fs.hasNext()) {
      if (Date.now() - inicio > BACKUP_LIMITE_MS) { pendentes = true; return; }
      var f = fs.next();
      if (idx[f.getId()]) continue;
      idx[f.getId()] = f.makeCopy(f.getName(), dest).getId();
      novos++;
    }
    var subs = origem.getFolders();
    while (subs.hasNext()) {
      if (pendentes) return;
      var s = subs.next();
      copiar(s, subpasta_(dest, s.getName()));
    }
  }
  copiar(DriveApp.getFolderById(rootId), destino);

  var json = JSON.stringify(idx);
  if (idxFile) idxFile.setContent(json); else destino.createFile('indice.json', json, 'application/json');
  return { novos: novos, pendentes: pendentes };
}

// Mantém 1 cópia por dia nos últimos BACKUP_DIAS dias e a do dia 1 de cada mês por BACKUP_MESES meses.
function backupLimpar_(pasta) {
  var hoje = new Date();
  var limiteDia = new Date(hoje.getTime() - BACKUP_DIAS * 864e5);
  var limiteMes = new Date(hoje.getFullYear(), hoje.getMonth() - BACKUP_MESES, 1);
  var apagadas = 0;
  var fs = pasta.getFiles();
  while (fs.hasNext()) {
    var f = fs.next();
    var m = /^Backup (Hub|Cadastros) (\d{4})-(\d{2})-(\d{2})$/.exec(f.getName());
    if (!m) continue;
    var d = new Date(Number(m[2]), Number(m[3]) - 1, Number(m[4]));
    var guardar = d >= limiteDia || (m[4] === '01' && d >= limiteMes);
    if (!guardar) { f.setTrashed(true); apagadas++; }
  }
  return apagadas;
}
