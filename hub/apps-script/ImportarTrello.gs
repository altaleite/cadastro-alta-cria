/**
 * IMPORTAÇÃO ÚNICA DO TRELLO "Alta CRIA Leite - Clientes" → Hub
 * --------------------------------------------------------------
 * Chamada só por admin, uma vez, a partir do navegador (ação import_trello),
 * com os dados que o navegador leu do Trello e já casou com os clientes do Hub.
 *
 * - Notas: uma linha por comentário/descrição na aba "Notas"
 *   (id fixo "trello-..."; rodar de novo não duplica).
 * - Saídas que não existem no Hub: viram cliente com status "saida".
 * - Etiquetas/link do card: guardados em dados.trello de cada cliente.
 *
 * req.dryRun = true só conta o que seria gravado, sem gravar nada.
 */

var NOTAS_COLS_ = ['id', 'clienteId', 'data', 'texto', 'autorEmail', 'autorNome', 'origem', 'criadoEm', 'excluido'];

function notasSheet_() {
  var ss = SpreadsheetApp.openById(PropertiesService.getScriptProperties().getProperty('SHEET_ID'));
  var sh = ss.getSheetByName('Notas');
  if (!sh) {
    sh = ss.insertSheet('Notas');
    sh.getRange(1, 1, 1, NOTAS_COLS_.length).setValues([NOTAS_COLS_]).setFontWeight('bold');
    sh.setFrozenRows(1);
    sh.getRange(1, 1, sh.getMaxRows(), NOTAS_COLS_.length).setNumberFormat('@');
  }
  return sh;
}

// Monta a linha pela ordem real do cabeçalho da aba (não pela ordem do código).
function linhaPorCabecalho_(sh, obj) {
  var h = sh.getRange(1, 1, 1, sh.getLastColumn()).getDisplayValues()[0];
  return h.map(function (k) { return obj[k] == null ? '' : String(obj[k]); });
}

function appendRows_(sh, rows) {
  if (!rows.length) return;
  var start = sh.getLastRow() + 1;
  var rng = sh.getRange(start, 1, rows.length, rows[0].length);
  rng.setNumberFormat('@');
  rng.setValues(rows);
}

function importTrello_(user, req) {
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(30000)) return { ok: false, error: 'Servidor ocupado, tente de novo.' };
  try {
    var notas = req.notas || [], saidas = req.saidas || [], extra = req.dadosTrello || {};
    var agora = nowIso_();

    // ---- clientes existentes
    var cliSh = sheet_('Clientes');
    var clientes = readRows_('Clientes');
    var porId = {};
    clientes.forEach(function (c) { porId[String(c.id)] = c; });

    // ---- saídas novas (só as que ainda não existem)
    var novasSaidas = saidas.filter(function (s) { return s.id && !porId[String(s.id)]; });

    // ---- notas novas (ids ainda não gravados; cliente tem de existir)
    var nSh = notasSheet_();
    var existentes = {};
    readRows_('Notas').forEach(function (n) { existentes[n.id] = 1; });
    var idsValidos = {};
    Object.keys(porId).forEach(function (k) { idsValidos[k] = 1; });
    novasSaidas.forEach(function (s) { idsValidos[String(s.id)] = 1; });
    var semCliente = 0;
    var novasNotas = notas.filter(function (n) {
      if (!n.id || existentes[n.id]) return false;
      if (!idsValidos[String(n.clienteId)]) { semCliente++; return false; }
      return true;
    });

    // ---- dados.trello dos clientes existentes
    var dadosAtualizar = Object.keys(extra).filter(function (id) { return porId[id]; });

    var resumo = {
      ok: true, dryRun: !!req.dryRun,
      notasRecebidas: notas.length, notasNovas: novasNotas.length, notasJaGravadas: notas.length - novasNotas.length - semCliente,
      notasSemCliente: semCliente, saidasNovas: novasSaidas.length, clientesComDadosTrello: dadosAtualizar.length
    };
    if (req.dryRun) return resumo;

    // grava saídas novas
    appendRows_(cliSh, novasSaidas.map(function (s) {
      return linhaPorCabecalho_(cliSh, {
        id: s.id, cliente: s.cliente || '', fazenda: s.fazenda || '', municipio: s.municipio || '', estado: s.estado || '',
        regional: s.regional || '', tecnico: s.tecnico || '', tecnicoEmail: s.tecnicoEmail || '', status: 'saida',
        saidaEm: s.saidaEm || '', motivoSaida: s.motivoSaida || '', dados: JSON.stringify({ trello: s.trello || {} }),
        atualizadoEm: agora, atualizadoPor: user.email
      });
    }));

    // grava notas
    appendRows_(nSh, novasNotas.map(function (n) {
      return linhaPorCabecalho_(nSh, {
        id: n.id, clienteId: n.clienteId, data: n.data || '', texto: n.texto || '', autorEmail: n.autorEmail || '',
        autorNome: n.autorNome || '', origem: 'trello', criadoEm: agora, excluido: ''
      });
    }));

    // dados.trello nos clientes existentes (mantém o resto do JSON)
    var h = cliSh.getRange(1, 1, 1, cliSh.getLastColumn()).getDisplayValues()[0];
    var colDados = h.indexOf('dados') + 1;
    if (colDados > 0 && dadosAtualizar.length) {
      var last = cliSh.getLastRow();
      var col = cliSh.getRange(2, colDados, last - 1, 1);
      var vals = col.getDisplayValues();
      dadosAtualizar.forEach(function (id) {
        var c = porId[id], d = {};
        try { d = c.dados ? JSON.parse(c.dados) : {}; } catch (e) { d = { anterior: c.dados }; }
        if (typeof d !== 'object' || d === null || Array.isArray(d)) d = { anterior: d };
        d.trello = extra[id];
        vals[c._row - 2][0] = JSON.stringify(d);
      });
      col.setNumberFormat('@');
      col.setValues(vals);
    }

    log_(user.email, 'import_trello', JSON.stringify(resumo));
    return resumo;
  } finally {
    lock.releaseLock();
  }
}
