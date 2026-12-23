/**
 * ALTA CRIA — moldura dos e-mails, com as logos da Alta e do Alta CRIA (Fael, 23/12/2026)
 * ---------------------------------------------------------------------------------------
 * O MESMO arquivo vai nos três projetos do Apps Script: o do Hub, o do formulário de cadastro e o de envio dos
 * lembretes (conta altacriabr). Todo e-mail do Alta CRIA passa por aqui.
 *
 * As logos vão dentro do e-mail (cid), não como endereço da internet: assim o Outlook mostra sem pedir para
 * "baixar imagens". Imagem = hub/assets/logos-email.png (258 x 56 na tela). Trocou a logo: gere o base64 de novo.
 */
var LOGOS_CID = 'logosaltacria';
var LOGOS_B64 = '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'
  + 'AABJRU5ErkJggg==';

function logosBlob_() { return Utilities.newBlob(Utilities.base64Decode(LOGOS_B64), 'image/png', 'logos-alta-alta-cria.png'); }
function escEmail_(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

// Faixa branca com as logos, faixa azul com o título e o conteúdo (HTML já pronto) embaixo.
function molduraEmail_(titulo, corpo) {
  return '<div style="background:#F2F5FA;padding:20px 0"><div style="max-width:600px;margin:0 auto;background:#ffffff;border:1px solid #dfe5f0;border-radius:12px;overflow:hidden;font-family:Lato,Arial,sans-serif;font-size:15px;line-height:1.5;color:#24324D">' +
    '<div style="background:#ffffff;padding:16px 26px"><img src="cid:' + LOGOS_CID + '" width="258" height="56" alt="Alta | Alta CRIA" style="display:block;border:0;width:258px;height:56px"></div>' +
    '<div style="background:#0F2C66;color:#ffffff;padding:15px 26px;font-size:19px;font-weight:bold">' + escEmail_(titulo) + '</div>' +
    '<div style="padding:20px 26px">' + corpo + '</div></div></div>';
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
