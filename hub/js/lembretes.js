/* Alta CRIA Hub — lembretes de envio de dados e do questionário (Fael, 22/12/2026).
 * 1. WhatsApp: mensagem pronta do mês para cada contato da fazenda (quadro de prioridades, ficha > WhatsApp).
 * 2. E-mail: cartão na aba Agenda (Rafael e Ana) com texto, quantidade, teste e "Liberar". Quem envia é a conta altacriabr.
 * 3. Grupo do WhatsApp: no mesmo cartão, uma mensagem só para o grupo do Alta CRIA (Ana, 30/12/2026). Quem clica escolhe o grupo e envia.
 * Datas: S.data.agenda (Agenda.gs). Quem já enviou, ou está como "não se aplica", sai das duas cobranças. */
'use strict';
var LEMB_MES=['janeiro','fevereiro','março','abril','maio','junho','julho','agosto','setembro','outubro','novembro','dezembro'];
var LEMB_QUEST='https://script.google.com/macros/s/AKfycbw1zIn_bEKJnIRQhOoAmt5iOxoDVYw4NZtxAlDxIaN8Y5yvXAH1wwC8Cq9Vwj5FCqYvtg/exec';
function lembDia(s){var p=s.split('-');return Number(p[2])+' de '+LEMB_MES[p[1]-1];}
function lembPer(a,b){if(a===b)return lembDia(a);return a.slice(0,7)===b.slice(0,7)?Number(a.slice(8))+(Number(b.slice(8))-Number(a.slice(8))===1?' e ':' a ')+lembDia(b):lembDia(a)+' a '+lembDia(b);}
function lembMaisDias(s,n){var d=new Date(s+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10);}
function lembEtapa(id){return (S.data.agenda||[]).filter(function(e){return e.id===id;})[0]||null;}
function lembFimCobranca(e){return e.analise&&e.analise>e.fim?e.analise:lembMaisDias(e.fim,7);}
// Etapa em aberto hoje: do 1º lembrete até o dia da análise.
function lembVigente(){var h=today();return (S.data.agenda||[]).filter(function(e){return e.ini&&e.fim&&h>=((e.lembretes||[])[0]||e.ini)&&h<=lembFimCobranca(e);})[0]||null;}
function lembSist(c){var s=String(dadosDe(c).software||'').toLowerCase();return /ideagri/.test(s)?'ideagri':/dcu|mydc|dairy/.test(s)?'dairycomp':s==='excel'?'excel':'outro';}
// Mesma regra do servidor (lembAlvo_): ativo, do público da etapa, sem recebimento marcado nem questionário respondido.
function lembDeve(c,e){
  if(c.prog==='integra'||c.status!=='ativo'||(e.publico==='vip'&&String(c.vip).toUpperCase()!=='SIM'))return false;
  var m=(dadosDe(c).coletas||{})[e.coletaId||e.id]||{},ent=isoDe(c.entrada);
  if(m.s==='ok'||m.s==='na'||(ent&&ent>e.ini&&m.s!=='falta'))return false;
  var q=e.tipo==='questionario'?questDe(c):'';
  return !(q&&q>=((e.lembretes||[])[0]||e.ini));
}
function msgLembrete(c,e,ct){
  var faz=nomeFazenda(c),per=lembPer(e.ini,e.fim),passou=today()>e.fim,s=lembSist(c),q=e.tipo==='questionario';
  var t='Olá'+(ct&&ct.nome?', '+primeiro(ct.nome):'')+'! Aqui é '+nomeSobrenome(S.session.nome)+', da Alta. ';
  if(q)return t+(passou?'O prazo do questionário online do Alta CRIA terminou em '+lembDia(e.fim)+' e ainda não recebemos o da fazenda '+faz+'. Conseguem responder hoje?':'Passando para lembrar do questionário online do Alta CRIA da fazenda '+faz+', que deve ser preenchido de '+per+'. Ele é obrigatório no programa.')+
    '\n\nLink: '+LEMB_QUEST+'\nCódigo da fazenda: '+c.id+'\n\nQualquer dúvida, é só chamar!';
  if(s==='dairycomp')return t+'De '+per+' nossa equipe vai coletar os dados da fazenda '+faz+' para o relatório do Alta CRIA. Como vocês usam o DairyComp, não precisa enviar arquivo, só deixar os lançamentos em dia até '+lembDia(e.ini)+'.\n\nQualquer dúvida, é só chamar!';
  t+=passou?'O prazo de envio dos dados do Alta CRIA terminou em '+lembDia(e.fim)+' e ainda não recebemos os da fazenda '+faz+'. Conseguem enviar hoje?':'Passando para lembrar do envio dos dados da fazenda '+faz+' para o relatório do Alta CRIA, de '+per+'.';
  return t+'\n\n'+(s==='ideagri'?'É só executar no Ideagri a consulta SQL do Alta CRIA (foi em anexo no e-mail de lembrete), exportar em .CSV, colocar o nome da fazenda no arquivo':s==='excel'?'É só atualizar a planilha do Alta CRIA, colocar o nome da fazenda no arquivo':'É só colocar o nome da fazenda no arquivo')+' e enviar para altacriabr@gmail.com.\n\nQualquer dúvida, é só chamar!';
}
// Mensagem única para o grupo: serve para todos os sistemas, sem nome de fazenda.
function msgLembreteGrupo(e){
  var per='*'+lembPer(e.ini,e.fim)+'*',vip=e.publico==='vip',t='Olá, pessoal! Passando para lembrar ',fim='\n\nQuem já '+(e.tipo==='questionario'?'respondeu':'enviou')+' pode desconsiderar. Qualquer dúvida, é só chamar!';
  if(e.tipo==='questionario')return t+'do questionário online do Alta CRIA, que deve ser preenchido de '+per+'. Ele é obrigatório no programa'+(vip?' para as fazendas VIP':'')+'.\n\nLink: '+LEMB_QUEST+'\n\nPara entrar, usem o código da fazenda no programa. Quem não lembrar do código pode pedir ao técnico responsável.'+fim;
  return t+'da coleta de dados do Alta CRIA'+(vip?' das fazendas VIP':'')+', de '+per+'.\n\n*Excel:* atualizem a planilha do Alta CRIA.\n*Ideagri:* executem a consulta SQL do Alta CRIA (em anexo no e-mail de lembrete'+((e.lembretes||[])[0]>today()?', que sai em '+lembDia(e.lembretes[0]):'')+') e exportem em .CSV.\n*DairyComp:* não precisa enviar arquivo, só deixar os lançamentos em dia até '+lembDia(e.ini)+'.\n\nColoquem o nome da fazenda no arquivo e enviem para altacriabr@gmail.com.'+fim;
}
function lembGrupo(e){
  var o=overlay('<div class="hd">'+ic('wa')+'<h2>'+esc(e.nome)+' · grupo do WhatsApp</h2><button class="x" data-x aria-label="Fechar">'+ic('x')+'</button></div>'+
    '<p class="muted" style="margin:0 0 12px;font-size:13px">O WhatsApp abre com a mensagem pronta. Escolha o grupo do Alta CRIA e envie. Nada sai sozinho.</p>'+
    '<div class="field"><label for="lgTxt">Mensagem</label><textarea id="lgTxt" rows="13"></textarea></div>'+
    '<div style="display:flex;gap:8px;flex-wrap:wrap"><a class="btn gold" id="lgAbre" target="_blank" rel="noopener">'+ic('wa',15)+'Abrir no WhatsApp</a><button class="btn ghost" id="lgCopia">Copiar texto</button></div>');
  var T=o.querySelector('#lgTxt'),A=o.querySelector('#lgAbre');
  T.value=msgLembreteGrupo(e);T.oninput=function(){A.href=waLink('',T.value);};T.oninput();
  o.querySelector('#lgCopia').onclick=function(){copiar(T.value);};
}
function lembAbreWa(c,e,ct){return waLink(ct.tel,msgLembrete(c,e,ct));}
// Botão ao lado de Boas-vindas e Regras, na janela de WhatsApp da ficha.
window.btnLembrete=function(c,ct){var e=lembVigente();if(!e||!lembDeve(c,e))return '';
  return '<a class="btn sm ghost" target="_blank" rel="noopener" href="'+esc(lembAbreWa(c,e,ct))+'">'+ic(e.tipo==='questionario'?'list':'db',15)+'Lembrete de '+(e.tipo==='questionario'?'questionário':'dados')+'</a>';};
window.abrirLembrete=function(c,id){
  var e=lembEtapa(id)||lembVigente();if(!c||!e){toast('Nenhuma coleta aberta agora.','alert');return;}
  var L=contatosDe(c).filter(function(x){return x.nome||x.tel;});
  var o=overlay('<div class="hd">'+ic('wa')+'<h2>'+esc(e.nome)+' · '+esc(c.fazenda||c.cliente)+'</h2><button class="x" data-x aria-label="Fechar">'+ic('x')+'</button></div>'+
    '<p class="muted" style="margin:0 0 12px;font-size:13px">O WhatsApp abre com a mensagem pronta. Dá para mudar o texto lá antes de enviar.</p>'+
    (L.length?L.map(function(x){return '<div class="ctt"><div class="who"><b>'+esc(x.nome||'(sem nome)')+'</b><span>'+esc([x.funcao,fmtTel(x.tel)].filter(Boolean).join(' · '))+'</span></div><div class="bts">'+
      (telWa(x.tel)?'<a class="btn sm gold" target="_blank" rel="noopener" href="'+esc(lembAbreWa(c,e,x))+'">'+ic('wa',15)+'Enviar lembrete</a>':'<span class="muted" style="font-size:12.5px">sem telefone</span>')+'</div></div>';}).join('')
      :'<div class="empty">Nenhum contato cadastrado. Inclua na aba Pessoas da ficha.</div>')+
    '<div class="card" style="margin:14px 0 0;background:#FAFBFE"><h2 style="margin-bottom:8px">Mensagem</h2><div style="white-space:pre-wrap;font-size:13px;color:var(--ink-2);overflow-wrap:anywhere">'+esc(msgLembrete(c,e,L[0]))+'</div></div>');
  return o;
};
/* ---------- quadro de prioridades ---------- */
// Só durante a coleta e só quem ainda deve. DairyComp fica fora: a equipe coleta direto, não há o que cobrar da fazenda.
function lembItens(){
  var h=today(),out=[];
  (S.data.agenda||[]).forEach(function(e){
    if(!e.ini||!e.fim||h<e.ini||h>lembFimCobranca(e))return;
    var q=e.tipo==='questionario';
    (S.data.clientesCria||S.data.clientes).forEach(function(c){
      if(!lembDeve(c,e)||(!q&&lembSist(c)==='dairycomp'))return;
      out.push({chave:'cobrar:'+e.id+':'+c.id,clienteId:c.id,titulo:q?'Lembrar do questionário online':'Cobrar envio dos dados',
        detalhe:e.nome,prazo:e.fim,
        botoes:[{rot:'Lembrar no WhatsApp',ic:'wa',fn:function(it,cli){abrirLembrete(cli||c,e.id);}}],feito:true});});});
  return out;
}
if(window.Prio)Prio.fonte({id:'lembretes',nome:'Cobrar envio dos dados',ordem:30,cor:'var(--s6)',ic:'db',itens:lembItens});

/* ---------- cartão dos e-mails, na aba Agenda (Rafael e Ana) ---------- */
var LEMB_SIS={excel:'Excel',ideagri:'Ideagri',dairycomp:'DairyComp (DCU e MyDC)',outro:'sem sistema informado'};
function lembCartao(){
  var P=S.lemb,h='<div class="ch"><h2>Lembretes de coleta</h2><span class="sub">o e-mail sai sozinho de altacriabr@gmail.com; no grupo do WhatsApp, você envia pelo botão</span></div>';
  if(!P)return h+'<p class="muted" style="margin:0">Carregando…</p>';
  if(!P.ok)return h+'<p class="muted" style="margin:0">Não consegui carregar: '+esc(P.message||P.error)+'</p>';
  var conta=!P.instalado?'O envio ainda não foi ligado no servidor.':!P.ultimaRodada?'Falta autorizar a conta altacriabr para os e-mails saírem.':
    daysSince(P.ultimaRodada)>1?'A conta altacriabr não confere a fila desde '+fmtD(P.ultimaRodada)+'. Avise o Rafael Azevedo.':P.erroConta?'Último aviso da conta: '+P.erroConta:'';
  return h+(conta?'<p class="pill warn" style="margin:0 0 12px;white-space:normal">'+esc(conta)+'</p>':'')+
    (P.etapas.length?'<div class="tblw"><table class="t"><thead><tr><th>Etapa</th><th>E-mail sai em</th><th>Para quem ainda não enviou</th><th>Situação</th><th></th></tr></thead><tbody>'+P.etapas.map(function(e,i){
      var f=e.fila,sit=e.liberado?(f.enviados?f.enviados+' enviados'+(f.espera?', '+f.espera+' na fila':''):'Liberado por '+primeiro(e.liberado.por)):'Aguardando liberar';
      return '<tr><td><b>'+esc(e.nome)+'</b><br><span class="muted" style="font-size:12.5px">'+fmtD(e.ini)+' a '+fmtD(e.fim)+' · '+(e.publico==='vip'?'só VIP':'todos')+'</span></td><td>'+e.lembretes.map(fmtD).join('<br>')+'</td>'+
        '<td><b>'+e.fazendas+'</b> fazendas, '+e.emails+' e-mails'+(e.jaEnviaram?'<br><span class="muted" style="font-size:12.5px">'+e.jaEnviaram+' já enviaram</span>':'')+(e.semEmail.length?'<br><span class="pill bad">'+e.semEmail.length+' sem e-mail</span>':'')+'</td>'+
        '<td><span class="pill '+(e.liberado?'ok':'warn')+'">'+esc(sit)+'</span>'+(f.erros.length?'<br><span class="pill bad">'+f.erros.length+' com erro</span>':'')+'</td>'+
        '<td class="n"><div style="display:flex;flex-wrap:wrap;gap:6px;justify-content:flex-end"><button class="btn sm ghost" data-lg="'+i+'">'+ic('wa',15)+'Grupo do WhatsApp</button> <button class="btn sm '+(e.liberado?'ghost':'gold')+'" data-lb="'+i+'">'+(e.liberado||!S.session.aprova?'Ver':'Conferir e liberar')+'</button></div></td></tr>';}).join('')+'</tbody></table></div>'
      :'<p class="muted" style="margin:0">Nenhum lembrete futuro na agenda.</p>');
}
function lembPinta(){var el=$('lembCard');if(!el)return;el.innerHTML=lembCartao();
  el.querySelectorAll('[data-lb]').forEach(function(b){b.onclick=function(){lembAbre(S.lemb.etapas[b.dataset.lb]);};});
  el.querySelectorAll('[data-lg]').forEach(function(b){b.onclick=function(){lembGrupo(S.lemb.etapas[b.dataset.lg]);};});}
function lembCarrega(){return call('lembretes_painel').then(function(d){S.lemb=d;lembPinta();return d;});}
function lembAbre(e){
  var o=overlay('<div class="hd">'+ic('chat')+'<h2>'+esc(e.nome)+'</h2><button class="x" data-x aria-label="Fechar">'+ic('x')+'</button></div>'+
    '<p style="margin:0 0 12px">'+(e.liberado?'Liberado por <b>'+esc(e.liberado.por)+'</b> em '+fmtD(e.liberado.em)+'. ':'')+'Vai em <b>'+e.lembretes.map(fmtD).join(' e ')+'</b> para <b>'+e.fazendas+' fazendas</b> ('+e.emails+' e-mails). Cada fazenda recebe o seu, com o nome dela e o passo do sistema que usa. Quem enviar os dados antes sai da lista.</p>'+
    (e.semEmail.length?'<div class="card" style="margin:0 0 12px"><b>Sem e-mail no cadastro</b><p class="muted" style="margin:4px 0 0;font-size:13px">Estas só recebem pelo WhatsApp do técnico: '+esc(e.semEmail.map(function(x){return x.nome;}).join(', '))+'</p></div>':'')+
    (e.fila.erros.length?'<div class="card" style="margin:0 0 12px"><b>Não saíram</b>'+e.fila.erros.map(function(x){return '<p class="muted" style="margin:4px 0 0;font-size:13px">'+esc(x.fazenda+' ('+x.para+'): '+x.erro)+'</p>';}).join('')+'</div>':'')+
    e.exemplos.map(function(x,i){return '<details'+(i?'':' open')+' style="margin:0 0 10px"><summary style="cursor:pointer;font-weight:700">'+(x.sistema==='todos'?'Todas as fazendas':'Fazendas com '+esc(LEMB_SIS[x.sistema]))+' ('+x.n+')</summary><p class="muted" style="margin:8px 0;font-size:13px">Assunto: '+esc(x.assunto)+(x.anexo?'<br>Anexo: '+esc(x.anexo):'')+'</p><iframe sandbox title="Exemplo do e-mail" style="width:100%;height:340px;border:1px solid var(--line);border-radius:10px" srcdoc="'+esc(x.html.replace('cid:logosaltacria',new URL('assets/logos-email.png',location.href).href))+'"></iframe></details>';}).join('')+
    '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:12px">'+(S.session.aprova?'<button class="btn gold" data-ok>'+(e.liberado?'Pausar envio':'Liberar envio para '+e.fazendas+' fazendas')+'</button>':'')+'<button class="btn ghost" data-tst>Enviar teste para mim</button></div>');
  var B=o.querySelector('[data-ok]'),T=o.querySelector('[data-tst]');
  if(B)B.onclick=function(){B.disabled=true;call('lembrete_liberar',{id:e.id,liberado:!e.liberado}).then(function(d){B.disabled=false;
    if(!d.ok){toast('Não salvou: '+(d.message||d.error),'alert');return;}toast(e.liberado?'Envio pausado.':'Envio liberado.');o.remove();lembCarrega();});};
  T.onclick=function(){T.disabled=true;call('lembrete_teste',{id:e.id}).then(function(d){T.disabled=false;
    toast(d.ok?'Teste na fila: '+d.n+' e-mail'+(d.n>1?'s':'')+' para '+d.para+' em até 10 minutos.':(d.message||d.error),d.ok?'check':'alert');});};
}
// Entra logo abaixo do quadro da agenda, sem mexer em coletas.js.
var vColetasBase=vColetas;
vColetas=function(){
  vColetasBase();
  var a=document.querySelector('#view .cocards');if(!S.session.todos||!a)return;
  var el=document.createElement('div');el.className='card';el.id='lembCard';a.parentNode.insertBefore(el,a);
  lembPinta();if(!S.lemb)lembCarrega();
};
