/**
 * ALTA CRIA — moldura dos e-mails, com as logos da Alta e do Alta CRIA (Fael, 23/12/2026)
 * ---------------------------------------------------------------------------------------
 * O MESMO arquivo vai nos três projetos do Apps Script: o do Hub, o do formulário de cadastro e o de envio dos
 * lembretes (conta altacriabr). Todo e-mail do Alta CRIA passa por aqui.
 *
 * As logos vão dentro do e-mail (cid), não como endereço da internet: assim o Outlook mostra sem pedir para
 * "baixar imagens". Imagem = hub/assets/logos-email.png (600 x 88 na tela). Trocou a logo: gere o base64 de novo.
 */
var LOGOS_CID = 'logosaltacria';
var LOGOS_B64 = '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'
  + 'igxmtCAAAAAElFTkSuQmCC';

function logosBlob_() { return Utilities.newBlob(Utilities.base64Decode(LOGOS_B64), 'image/png', 'logos-alta-alta-cria.png'); }
function escEmail_(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

// Faixa com as logos, título e conteúdo (HTML já pronto). O azul é da própria imagem: no fundo preto o Outlook
// muda as cores do HTML, mas não mexe na imagem, então a faixa fica igual nos dois modos (Fael, 23/12/2026).
function molduraEmail_(titulo, corpo) {
  // Tabela e largura no atributo: o Outlook do Windows ignora max-width e padding em div.
  return '<table role="presentation" width="600" align="center" cellpadding="0" cellspacing="0" border="0" style="max-width:100%;margin:0 auto;border-collapse:collapse;font-family:Lato,Arial,sans-serif;font-size:15px;line-height:1.5;color:#14213d">' +
    '<tr><td style="padding:0"><img src="cid:' + LOGOS_CID + '" width="600" alt="Alta | Alta CRIA" style="display:block;border:0;max-width:100%;height:auto"></td></tr>' +
    '<tr><td style="padding:20px 26px 0;font-size:20px;line-height:1.3;font-weight:bold;color:#153D88">' + escEmail_(titulo) + '</td></tr>' +
    '<tr><td style="padding:14px 26px 24px">' + corpo + '</td></tr></table>';
}
// Texto simples (quebras de linha e endereços) para HTML.
function textoEmHtml_(t) {
  return String(t || '').split(/\n{2,}/).map(function (p) {
    return '<p style="margin:0 0 14px;overflow-wrap:anywhere">' + escEmail_(p).replace(/https?:\/\/[^\s<]+/g, function (u) { return '<a href="' + u + '" style="color:#153D88;font-weight:bold">' + u + '</a>'; }).replace(/\n/g, '<br>') + '</p>';
  }).join('');
}
/* o: os campos do MailApp + titulo e corpo (HTML) ou body (texto). O texto simples continua indo junto. */
function enviarEmailCria_(o) {
  var m = { inlineImages: {} };
  Object.keys(o).forEach(function (k) { if (k !== 'titulo' && k !== 'corpo') m[k] = o[k]; });
  m.htmlBody = o.htmlBody || molduraEmail_(o.titulo || o.subject, o.corpo || textoEmHtml_(o.body));
  m.inlineImages[LOGOS_CID] = logosBlob_();
  MailApp.sendEmail(m);
}
