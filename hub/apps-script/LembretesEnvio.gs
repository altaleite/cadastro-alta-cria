/**
 * ALTA CRIA — envio dos lembretes pela conta altacriabr@gmail.com (22/12/2026)
 * ---------------------------------------------------------------------------
 * Projeto PRÓPRIO do Apps Script, criado dentro da conta altacriabr (não é o do Hub).
 * Só envia o que o Hub colocou na planilha "Fila de lembretes"; não lê a caixa de entrada.
 *
 * Ligar (uma vez): escolha a função "ligar" e clique em Executar. O Google pede a autorização.
 * Desligar: rode "desligar".
 * As logos vêm do EmailCria.gs e a conferência com o GitHub do Conferencia.gs; os dois também precisam estar neste projeto.
 * No projeto, o serviço avançado "Gmail API" precisa estar adicionado (appsscript.json em LembretesEnvio.json).
 */
var FILA_ID = ''; // id da planilha da fila; no GitHub fica vazio
var NOME = 'Alta CRIA';
var MAX_DIA = 450; // destinatários por dia (o Gmail comum aceita 500)
var LIMITE_MS = 4 * 60 * 1000;

function ligar() {
  desligar();
  ScriptApp.newTrigger('enviarFila').timeBased().everyMinutes(10).create();
  enviarFila();
  Logger.log('Pronto. Os lembretes saem sozinhos por esta conta.');
}
function desligar() {
  ScriptApp.getProjectTriggers().forEach(function (t) { ScriptApp.deleteTrigger(t); });
}

function enviarFila() {
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(5000)) return;
  var ini = Date.now(), ss = SpreadsheetApp.openById(FILA_ID), erroGeral = '';
  try {
    var sh = ss.getSheetByName('Fila'), v = sh.getDataRange().getDisplayValues(), h = v[0], ix = {};
    h.forEach(function (k, j) { ix[k] = j; });
    var hoje = agora_().slice(0, 10), usados = 0, anexo;
    v.slice(1).forEach(function (l) { if (l[ix.status] && l[ix.quando].slice(0, 10) === hoje) usados += l[ix.para].split(',').length; });
    for (var i = 1; i < v.length; i++) {
      if (Date.now() - ini > LIMITE_MS) break;
      if (!v[i][ix.id] || v[i][ix.status] || v[i][ix.cancelado]) continue;
      // relê a linha: o Hub pode ter cancelado neste meio tempo
      var l = sh.getRange(i + 1, 1, 1, h.length).getDisplayValues()[0], n = l[ix.para].split(',').length;
      if (l[ix.id] !== v[i][ix.id] || l[ix.status] || l[ix.cancelado]) continue;
      if (usados + n > MAX_DIA) { erroGeral = 'Limite do dia atingido; o resto sai amanhã.'; break; }
      var marca = function (s, e) { sh.getRange(i + 1, ix.status + 1, 1, 3).setValues([[s, s ? agora_() : '', e || '']]); SpreadsheetApp.flush(); };
      marca('enviando'); // se o script cair aqui, a linha fica "enviando" e não é repetida
      try {
        var an = null;
        if (l[ix.anexo]) an = anexo = anexo || lerAnexo_(ss);
        Gmail.Users.Messages.send({ raw: mime_(l[ix.para], l[ix.assunto], l[ix.texto], l[ix.html], an) }, 'me');
        marca('enviado'); usados += n;
      } catch (e) {
        var m = String(e && e.message || e);
        if (/limit|quota|rate|too many|429|service invoked/i.test(m)) { marca('', m); erroGeral = m; break; } // tenta de novo na próxima rodada
        marca('erro', m);
      }
    }
  } catch (e) { erroGeral = String(e && e.message || e); throw e; }
  finally {
    var st = ss.getSheetByName('Status');
    var codigo = '';
    try { codigo = JSON.stringify(conferencia_()); } catch (e) { codigo = 'erro: ' + e; } // o Hub repassa à conferência com o GitHub
    st.getRange(2, 1, 3, 2).setNumberFormat('@').setValues([['ultimaRodada', agora_()], ['erro', erroGeral], ['codigo', codigo]]);
    lock.releaseLock();
  }
}
function agora_() { return Utilities.formatDate(new Date(), 'America/Sao_Paulo', "yyyy-MM-dd'T'HH:mm:ss"); }
function lerAnexo_(ss) {
  var v = ss.getSheetByName('Anexos').getDataRange().getDisplayValues().slice(1).filter(function (l) { return l[0]; })
    .sort(function (a, b) { return a[2] - b[2]; });
  if (!v.length) throw new Error('Anexo não encontrado na fila.');
  return { nome: v[0][0], mime: v[0][1], b64: v.map(function (l) { return l[3]; }).join('') };
}
function mime_(para, assunto, texto, html, an) {
  var u8 = function (s) { return Utilities.base64Encode(s, Utilities.Charset.UTF_8); }, quebra = function (b) { return b.replace(/.{76}/g, '$&\r\n'); };
  // cabeçalho em pedaços de até 75 caracteres, sem partir letra acentuada
  var cab = function (s) { return (s.match(/[\s\S]{1,14}/g) || ['']).map(function (x) { return '=?UTF-8?B?' + u8(x) + '?='; }).join('\r\n '); };
  var alt = 'alt_' + Utilities.getUuid(), mix = 'mix_' + Utilities.getUuid();
  var parte = function (t, s) { return '--' + alt + '\r\nContent-Type: ' + t + '; charset=UTF-8\r\nContent-Transfer-Encoding: base64\r\n\r\n' + quebra(u8(s)) + '\r\n'; };
  // As logos vão no mesmo pacote do texto (multipart/related), para aparecerem sem baixar imagem.
  var corpo = 'Content-Type: multipart/alternative; boundary="' + alt + '"\r\n\r\n' + parte('text/plain', texto) + parte('text/html', html) + '--' + alt + '--\r\n';
  if (html.indexOf('cid:' + LOGOS_CID) >= 0) {
    var rel = 'rel_' + Utilities.getUuid();
    corpo = 'Content-Type: multipart/related; type="multipart/alternative"; boundary="' + rel + '"\r\n\r\n--' + rel + '\r\n' + corpo + '--' + rel +
      '\r\nContent-Type: image/png; name="logos-alta-alta-cria.png"\r\nContent-ID: <' + LOGOS_CID + '>\r\nContent-Disposition: inline; filename="logos-alta-alta-cria.png"\r\nContent-Transfer-Encoding: base64\r\n\r\n' + quebra(LOGOS_B64) + '\r\n--' + rel + '--\r\n';
  }
  if (an) corpo = 'Content-Type: multipart/mixed; boundary="' + mix + '"\r\n\r\n--' + mix + '\r\n' + corpo + '--' + mix +
    '\r\nContent-Type: ' + an.mime + '; name="' + an.nome + '"\r\nContent-Disposition: attachment; filename="' + an.nome + '"\r\nContent-Transfer-Encoding: base64\r\n\r\n' + quebra(an.b64) + '\r\n--' + mix + '--';
  return Utilities.base64EncodeWebSafe('From: ' + cab(NOME) + ' <altacriabr@gmail.com>\r\nTo: ' + para.split(',').join(', ') + '\r\nSubject: ' + cab(assunto) + '\r\nMIME-Version: 1.0\r\n' + corpo);
}
