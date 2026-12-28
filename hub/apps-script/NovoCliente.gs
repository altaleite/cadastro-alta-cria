/**
 * ALTA CRIA HUB — cliente novo (Fael, 22/12/2026)
 * -----------------------------------------------
 * Arquivo a mais no projeto do Apps Script do Hub (como o Backup.gs). O Code.gs chama:
 *   avisarNovoCliente_  depois de aprovar um cadastro da aba Novos
 *   novosApoio_, salvarRepresentantes_, configNovos_, avisoNovo_  pelas ações do doPost
 *
 * E-mail de cliente novo: técnico, distrital e regional. Sai em MODO TESTE até a Ana ou o Rafael (APROVA_NOVOS) ligarem
 * na aba Novos do Hub (Fael, 23/12/2026: a Ana testa e aprova tudo). No teste, o e-mail completo vai só para quem clicou,
 * e o técnico continua recebendo o aviso curto que já existia.
 *
 * Propriedades do script (gravadas pela aba Novos, menos NOVO_TESTE_PARA):
 *   NOVO_EMAIL_LIGADO  'SIM' = envio de verdade
 *   NOVO_TESTE_PARA    reserva: recebe o teste se quem clicou não estiver em APROVA_NOVOS
 *   GRUPO_CRIA_LINK    link de convite do grupo do WhatsApp
 */
var GUIA_CRIA_URL = 'https://altaleite.github.io/leite-dashs/guia-alta-cria/';
// Contatos de distritais e regionais (site da Alta + o que for preenchido à mão). regional só vale para papel Regional.
// papel Fechada = regional que fechou: regional é a antiga e nome é a regional que ficou com os clientes. A base de vendas
// continua trazendo a antiga, então o Hub troca ao ler a base e ao aprovar o cadastro (Fael, 23/12/2026: Cajuri → Rio Casca).
var REP_COLS_ = ['papel', 'nome', 'regional', 'email', 'tel', 'fonte', 'obs', 'atualizadoEm', 'atualizadoPor'];

function repAba_() {
  var ss = SpreadsheetApp.openById(PropertiesService.getScriptProperties().getProperty('SHEET_ID'));
  var sh = ss.getSheetByName('Representantes');
  if (!sh) {
    sh = ss.insertSheet('Representantes');
    sh.getRange(1, 1, sh.getMaxRows(), REP_COLS_.length).setNumberFormat('@');
    sh.getRange(1, 1, 1, REP_COLS_.length).setValues([REP_COLS_]).setFontWeight('bold');
    sh.setFrozenRows(1);
  }
  return sh;
}
function representantes_() { repAba_(); return readRows_('Representantes'); }
// { 'mg cajuri': { de, para, gerReg } }
function regionaisFechadas_() {
  var o = {}, reps = representantes_();
  reps.forEach(function (r) {
    if (r.papel !== 'Fechada' || !r.nome) return;
    var resp = reps.filter(function (x) { return x.papel === 'Regional' && nomeChave_(x.regional) === nomeChave_(r.nome); })[0];
    o[nomeChave_(r.regional)] = { de: r.regional, para: r.nome, gerReg: resp ? String(resp.nome).toUpperCase() : '' };
  });
  return o;
}
// Cliente novo que chega com regional fechada entra na que ficou com os clientes dela.
function trocaRegionalFechada_(cli) {
  var f = regionaisFechadas_()[nomeChave_(cli.regional)];
  if (!f) return;
  cli.regional = f.para;
  var d = jsonObj_(cli.dados); d.gerReg = f.gerReg; cli.dados = JSON.stringify(d);
}
function emailOk_(e) { return /^[^@\s,;<>]+@[^@\s,;<>]+\.[^@\s,;<>]+$/.test(String(e || '')); }

function cfgNovos_(user) {
  var p = PropertiesService.getScriptProperties();
  // Lista vazia não libera ninguém: aí só NOVO_TESTE_PARA recebe os testes.
  var pode = !!user && !!user.aprova && aprovadores_().length > 0;
  var para = pode ? user.email : String(p.getProperty('NOVO_TESTE_PARA') || '').trim().toLowerCase();
  return { ligado: p.getProperty('NOVO_EMAIL_LIGADO') === 'SIM', testePara: para,
    podeLigar: pode, grupoLink: p.getProperty('GRUPO_CRIA_LINK') || '' };
}

// O que a aba Novos precisa além do bootstrap: cidade de cada pessoa (Equipe Leite), contatos e configuração.
function novosApoio_(user) {
  var cidades = {};
  try {
    var id = PropertiesService.getScriptProperties().getProperty('GESTAO_PLANILHA_ID');
    SpreadsheetApp.openById(id).getSheetByName('central').getDataRange().getValues().forEach(function (r) {
      if (String(r[0]).indexOf('team/') !== 0) return;
      try { var p = JSON.parse(r[1]); if (p && !p.deletedAt && p.email && p.city) cidades[String(p.email).trim().toLowerCase()] = String(p.city); } catch (e) {}
    });
  } catch (e) { log_('erro', 'novos_apoio', String(e)); }
  return { ok: true, cidades: cidades, cfg: cfgNovos_(user),
    representantes: representantes_().map(function (r) { delete r._row; return r; }) };
}

// lista: [{papel, nome, regional, email, tel, fonte, obs}]. Mesma pessoa e regional = atualiza; campo ausente fica como está.
// antes = nome de quem respondia: troca a pessoa na mesma linha (a regional não fica com dois responsáveis).
// fechou = regional que ficou com os clientes: a linha deixa de ter responsável e vira papel Fechada.
// fechou: true = fechou sem uma substituta única: nome fica vazio e o Hub não troca a regional de ninguém.
function salvarRepresentantes_(user, lista) {
  if (!Array.isArray(lista) || !lista.length) return { ok: false, error: 'Lista vazia.' };
  var ch = function (r) { return [r.papel, nomeChave_(r.nome), nomeChave_(r.regional)].join('|'); };
  for (var i = 0; i < lista.length; i++) {
    var x = lista[i];
    if (['Distrital', 'Regional'].indexOf(x.papel) < 0 || !(x.nome || x.regional)) return { ok: false, error: 'Linha ' + (i + 1) + ': informe papel e nome.' };
    if (x.email && !emailOk_(String(x.email).trim())) return { ok: false, error: 'E-mail inválido: ' + x.email };
  }
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    var por = {}, novos = 0, mudou = 0;
    representantes_().forEach(function (r) { por[ch(r)] = r; });
    lista.forEach(function (x) {
      if (x.fechou) {
        var semSub = x.fechou === true, fim = por[ch(x)], vai = !semSub && Object.keys(por).filter(function (k) { return por[k].papel === 'Regional' && nomeChave_(por[k].regional) === nomeChave_(x.fechou); })[0];
        if (!fim || (!semSub && (!vai || fim === por[vai]))) throw new Error('Não achei a regional que fechou ou a que ficou com os clientes: ' + x.regional + (semSub ? '' : ' / ' + x.fechou));
        delete por[ch(x)];
        x = { papel: 'Fechada', nome: semSub ? '' : por[vai].regional, regional: fim.regional, email: '', tel: '', fonte: 'manual', obs: x.obs || '' };
        por[ch(x)] = fim;
      }
      var velha = x.antes === undefined ? null : por[ch({ papel: x.papel, nome: x.antes, regional: x.regional })];
      if (x.antes !== undefined && (!velha || (por[ch(x)] && por[ch(x)] !== velha))) throw new Error('Não achei uma linha só para trocar: ' + x.antes + ' ' + (x.regional || ''));
      if (velha) { delete por[ch(velha)]; por[ch(x)] = velha; }
      var cur = por[ch(x)], novo = !cur;
      if (novo) cur = {};
      REP_COLS_.forEach(function (k) { if (x[k] !== undefined) cur[k] = String(x[k] == null ? '' : x[k]).trim(); });
      cur.email = String(cur.email || '').toLowerCase();
      if (x.fonte === 'manual' && cur.email && x.obs === undefined) cur.obs = ''; // preenchido à mão: a dúvida acabou
      cur.atualizadoEm = nowIso_(); cur.atualizadoPor = user.email;
      if (novo) { cur._row = appendObj_('Representantes', cur); por[ch(x)] = cur; novos++; }
      else { var arr = rowArray_('Representantes', cur); sheet_('Representantes').getRange(cur._row, 1, 1, arr.length).setNumberFormat('@').setValues([arr]); mudou++; }
    });
    log_(user.email, 'representantes', novos + ' novos, ' + mudou + ' atualizados');
    return { ok: true, novos: novos, atualizados: mudou, representantes: representantes_().map(function (r) { delete r._row; return r; }) };
  } finally { lock.releaseLock(); }
}

function configNovos_(user, req) {
  var p = PropertiesService.getScriptProperties();
  if (req.grupoLink !== undefined) {
    var l = String(req.grupoLink || '').trim();
    if (l && !/^https:\/\/chat\.whatsapp\.com\/[A-Za-z0-9_\-?=&]+$/.test(l)) return { ok: false, error: 'Cole o link de convite do grupo (começa com https://chat.whatsapp.com/).' };
    p.setProperty('GRUPO_CRIA_LINK', l);
    log_(user.email, 'config_novos', l ? 'link do grupo gravado' : 'link do grupo apagado');
  }
  if (req.ligado !== undefined) {
    if (!cfgNovos_(user).podeLigar) return { ok: false, error: 'Só a Ana e o Rafael ligam ou desligam o envio.' };
    p.setProperty('NOVO_EMAIL_LIGADO', req.ligado ? 'SIM' : 'NAO');
    log_(user.email, 'config_novos', req.ligado ? 'envio ligado' : 'envio em teste');
  }
  return { ok: true, cfg: cfgNovos_(user) };
}

/* ===== e-mail ===== */
// Quem recebe: técnico (Equipe), distrital e regional do cadastro. Sem e-mail = email vazio, e a tela pede para preencher.
function destinatariosNovo_(cli) {
  var d = jsonObj_(cli.dados), reps = representantes_();
  var com = function (l) { return l.filter(function (r) { return r.email; })[0] || l[0] || null; };
  var porNome = function (papel, nome) {
    var k = nomeChave_(nome); if (!k) return null;
    var um = com(reps.filter(function (r) { return r.papel === papel && nomeChave_(r.nome) === k; }));
    if (!um) { var t = tecnicoDaEquipe_(nome, ''); if (t) um = { nome: t.nome, email: t.email }; }
    return um;
  };
  // Regional: vale o responsável atual da regional do cliente. O nome no cadastro (gerReg) pode estar antigo, então
  // só decide quando a regional não está na lista. Linha sem e-mail fica como falta, sem trocar por outra pessoa.
  var kr = nomeChave_(cli.regional);
  var daReg = kr ? com(reps.filter(function (r) { return r.papel === 'Regional' && nomeChave_(r.regional) === kr; })) : null;
  var out = [{ papel: 'Técnico', nome: cli.tecnico || '', email: String(cli.tecnicoEmail || '').toLowerCase() }];
  var di = porNome('Distrital', d.distrital), re = daReg || porNome('Regional', d.gerReg);
  out.push({ papel: 'Distrital', nome: d.distrital || '', email: di ? di.email : '' });
  out.push({ papel: 'Regional', nome: daReg ? daReg.nome : d.gerReg || '', regional: cli.regional || '', email: re ? re.email : '' });
  return out;
}

function nomeBonito_(s) {
  s = String(s || '');
  if (s !== s.toUpperCase()) return s;
  return s.toLowerCase().replace(/(^|\s)(\S)/g, function (m, a, b) { return a + b.toUpperCase(); }).replace(/ (De|Da|Do|Dos|Das|E)(?= )/g, function (m) { return m.toLowerCase(); });
}
function emailNovoCliente_(cli, dest) {
  var faz = cli.fazenda || cli.cliente, d = jsonObj_(cli.dados), f = d.formulario || {};
  var num = function (v) { var n = Number(String(v || '').replace(/\D/g, '')); return n ? String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '.') : ''; };
  var quem = function (p) { var x = dest.filter(function (y) { return y.papel === p; })[0]; return x ? nomeBonito_(x.nome) : ''; };
  var linhas = [['Fazenda', faz], ['Titular', cli.cliente], ['Cidade', [cli.municipio, cli.estado].filter(String).join('/')], ['Código no programa', cli.id],
    ['Vacas em lactação', num(cli.vacasLact)], ['Leite por dia', num(cli.leiteDia) ? num(cli.leiteDia) + ' litros' : ''], ['Envio de dados por', f['Envio de dados']],
    ['Técnico responsável', cli.tecnico], ['Distrital', quem('Distrital')], ['Regional', [cli.regional, quem('Regional')].filter(String).join(' · ')]]
    .filter(function (l) { return l[1]; });
  var html = molduraEmail_('Cliente novo no programa',
    '<p style="margin:0 0 14px">Olá! A fazenda <b>' + esc_(faz) + '</b> acaba de entrar no Alta CRIA. ' + esc_(cli.tecnico) + ' será o(a) técnico(a) responsável.</p>' +
    '<table style="border-collapse:collapse;width:100%;font-size:14px">' + linhas.map(function (l) {
      return '<tr><td style="padding:6px 12px 6px 0;color:#5b6884;border-bottom:1px solid #eef1f7;white-space:nowrap">' + esc_(l[0]) + '</td><td style="padding:6px 0;border-bottom:1px solid #eef1f7"><b>' + esc_(l[1]) + '</b></td></tr>'; }).join('') + '</table>' +
    '<p style="margin:16px 0 6px"><b>Próximos passos</b></p><ul style="margin:0;padding-left:18px">' +
    '<li>O técnico manda as boas-vindas pelo WhatsApp (texto pronto na ficha do Hub).</li>' +
    '<li>Ana Luiza Resende convida a fazenda para o grupo e faz a Reunião de Apresentação do Programa.</li>' +
    '<li>Distrital e regional: contem com a gente para qualquer apoio nesse começo.</li></ul>' +
    '<p style="margin:16px 0 0"><a href="' + HUB_URL + '#ficha=' + encodeURIComponent(cli.id) + '" style="color:#143C89">Abrir a ficha no Hub (equipe do Alta CRIA)</a> · <a href="' + GUIA_CRIA_URL + '" style="color:#143C89">Regras e agenda do programa</a></p>');
  return { assunto: 'Cliente novo no Alta CRIA: ' + faz + (cli.municipio ? ' (' + [cli.municipio, cli.estado].filter(String).join('/') + ')' : ''), html: html };
}

// Manda o aviso e devolve o registro que fica em dados.avisoNovo: {em, modo, enviados, faltam, erro}.
// No envio de verdade, quem já recebeu (antes.enviados) não recebe de novo.
function enviarAvisoNovo_(cli, user, antes) {
  var cfg = cfgNovos_(user), dest = destinatariosNovo_(cli), m = emailNovoCliente_(cli, dest);
  var ja = {}, enviados = [];
  if (antes && antes.modo === 'real') (antes.enviados || []).forEach(function (x) { ja[x.email] = 1; enviados.push(x); });
  var vistos = {}, para = dest.filter(function (x) { if (!emailOk_(x.email) || ja[x.email] || vistos[x.email]) return false; vistos[x.email] = 1; return true; });
  var faltam = dest.filter(function (x) { return !emailOk_(x.email); }).map(function (x) { return { papel: x.papel, nome: x.nome, regional: x.regional || '' }; });
  var reg = { em: nowIso_(), modo: cfg.ligado ? 'real' : 'teste', enviados: enviados, faltam: faltam };
  try {
    if (cfg.ligado) {
      if (para.length) enviarEmailCria_({ to: para[0].email, cc: para.slice(1).map(function (x) { return x.email; }).join(','), replyTo: user.email, subject: m.assunto, htmlBody: m.html, name: 'Alta CRIA Leite' });
    } else {
      if (!cfg.testePara) throw new Error('Falta a propriedade NOVO_TESTE_PARA no servidor do Hub.');
      var nota = '<div style="font-family:Arial,sans-serif;font-size:13px;background:#fff6db;border:1px solid #f0d58a;border-radius:10px;padding:10px 14px;margin:0 0 14px;max-width:570px"><b>TESTE: só você recebeu.</b> Com o envio ligado, este e-mail iria para:<br>' +
        dest.map(function (x) { return esc_(x.papel) + ': ' + esc_(nomeBonito_(x.nome) || '(sem nome no cadastro)') + ' · ' + (emailOk_(x.email) ? esc_(x.email) : '<b>sem e-mail, preencher na aba Novos</b>'); }).join('<br>') + '</div>';
      enviarEmailCria_({ to: cfg.testePara, subject: '[TESTE] ' + m.assunto, htmlBody: nota + m.html, name: 'Alta CRIA Leite' });
    }
    reg.enviados = enviados.concat(para);
  } catch (e) { reg.erro = String(e && e.message || e); }
  log_(user.email, 'aviso_novo_cliente', cli.id + ' ' + reg.modo + ' ' + para.length + ' destinatário(s), faltam ' + faltam.length + (reg.erro ? ' ERRO ' + reg.erro : ''));
  return reg;
}

// Depois de aprovar (aprovarCandidato_, já dentro da trava). Nunca derruba a aprovação: o erro fica no registro e na tela.
function avisarNovoCliente_(cli, tec, user, linha, sugerido) {
  var d = jsonObj_(cli.dados);
  d.novoCliente = { em: nowIso_().slice(0, 10), por: user.email };
  if (sugerido) d.novoCliente.sugerido = String(sugerido).slice(0, 120);
  if (tec && !cfgNovos_(user).ligado) {
    try {
      enviarEmailCria_({ to: tec.email, subject: APP_NAME + ': novo cliente para você — ' + (cli.fazenda || cli.cliente),
        titulo: 'Novo cliente para você', corpo: '<p style="margin-top:0">Olá, ' + esc_(tec.nome) + '.</p><p>O cliente <b>' + esc_(cli.fazenda || cli.cliente) + '</b> (' + esc_(cli.municipio) + ') entrou no Alta CRIA e você é o técnico responsável.</p><p><a href="' + HUB_URL + '#ficha=' + encodeURIComponent(cli.id) + '">Abra a ficha no Hub</a> para mandar as boas-vindas.</p>' });
    } catch (e) { log_('erro', 'aviso_tecnico', cli.id + ' ' + e); }
  }
  try { d.avisoNovo = enviarAvisoNovo_(cli, user, null); }
  catch (e) { d.avisoNovo = { em: nowIso_(), modo: 'teste', enviados: [], faltam: [], erro: String(e && e.message || e) }; }
  cli.dados = JSON.stringify(d);
  sheet_('Clientes').getRange(linha, cabecalho_('Clientes').indexOf('dados') + 1).setNumberFormat('@').setValue(cli.dados);
}

// Distrital mais comum entre os clientes ativos da regional. Só para o exemplo: no cadastro de verdade, vale o escolhido em Novos.
function distritalDaRegional_(regional) {
  var k = nomeChave_(regional), n = {};
  readRows_('Clientes').forEach(function (c) {
    if (c.status !== 'ativo' || nomeChave_(c.regional) !== k) return;
    var d = String(jsonObj_(c.dados).distrital || '').trim();
    if (d) n[d] = (n[d] || 0) + 1;
  });
  return Object.keys(n).sort(function (x, y) { return n[y] - n[x]; })[0] || '';
}

// Aba Novos: manda de novo (faltava e-mail, ou foi aprovado durante o teste). exemplo = cliente inventado, só para quem clicou.
function avisoNovo_(user, req) {
  if (req.exemplo) {
    var cfg = cfgNovos_(user);
    if (!cfg.podeLigar) return { ok: false, error: 'Só a Ana e o Rafael mandam o exemplo.' };
    var ex = { id: '000', cliente: 'Titular de Exemplo', fazenda: 'Fazenda Exemplo', municipio: 'Uberaba', estado: 'MG', regional: 'MG UBERABA',
      tecnico: user.nome, tecnicoEmail: user.email, vacasLact: '320', leiteDia: '9600', dados: JSON.stringify({ distrital: distritalDaRegional_('MG UBERABA'), formulario: { 'Envio de dados': 'App Alta CRIA Campo' } }) };
    var mm = emailNovoCliente_(ex, destinatariosNovo_(ex));
    enviarEmailCria_({ to: cfg.testePara, subject: '[EXEMPLO] ' + mm.assunto, htmlBody: mm.html, name: 'Alta CRIA Leite' });
    return { ok: true, para: cfg.testePara };
  }
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    var c = null;
    readRows_('Clientes').forEach(function (r) { if (r.id === String(req.id)) c = r; });
    if (!c) return { ok: false, error: 'Cliente não encontrado.' };
    var d = jsonObj_(c.dados);
    if (!d.novoCliente) return { ok: false, error: 'Este cliente não entrou pela aba Novos.' };
    d.avisoNovo = enviarAvisoNovo_(c, user, d.avisoNovo);
    var txt = JSON.stringify(d);
    sheet_('Clientes').getRange(c._row, cabecalho_('Clientes').indexOf('dados') + 1).setNumberFormat('@').setValue(txt);
    return { ok: !d.avisoNovo.erro, error: d.avisoNovo.erro, dados: txt, aviso: d.avisoNovo };
  } finally { lock.releaseLock(); }
}
