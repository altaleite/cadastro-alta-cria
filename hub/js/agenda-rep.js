/* Alta CRIA Hub — agenda do ano por e-mail a distritais e regionais, com as datas VIP (Fael, 30/12/2026).
 * Cartão na aba Agenda (Rafael e Ana). O texto, a lista e o envio são do servidor (Agenda.gs, agendaRep…); quem envia é a
 * conta altacriabr, um e-mail por pessoa. Nada sai sem conferir e confirmar. */
'use strict';
function agrepCartao(){
  var P=S.agrep,h='<div class="ch"><h2>Agenda para distritais e regionais</h2><span class="sub">por e-mail, com as datas VIP</span>';
  if(!P||!P.ok)return h+'</div><p class="muted" style="margin:0">'+(P?'Não consegui carregar: '+esc(P.message||P.error):'Carregando…')+'</p>';
  var falta=P.faltam.length,ja=P.enviados+P.espera,u=P.ultimo||{};
  var sit=ja?(P.espera?P.enviados+' enviados, '+P.espera+' na fila':P.enviados+' enviados')+(falta?', '+falta+' ainda sem receber':''):P.antes?'As datas mudaram desde o último envio':'Ainda não enviada';
  return h+'<div class="r"><button class="btn sm '+(falta&&S.session.aprova?'gold':'ghost')+'" id="arAbre">'+(falta&&S.session.aprova?'Conferir e enviar':'Ver')+'</button></div></div>'+
    '<p style="margin:0"><span class="pill '+(falta?'warn':'ok')+'">'+esc(sit)+'</span> <span class="muted" style="font-size:13px">'+P.pessoas.length+' pessoas com e-mail'+(u.em?' · último envio por '+esc(primeiro(u.por))+' em '+fmtD(u.em):'')+'</span>'+
    (P.erros.length?' <span class="pill bad">'+P.erros.length+' com erro</span>':'')+'</p>';
}
function agrepPinta(){var el=$('agrepCard');if(!el)return;el.innerHTML=agrepCartao();if($('arAbre'))$('arAbre').onclick=function(){agrepAbre(S.agrep);};}
function agrepCarrega(){return call('agenda_rep_painel').then(function(d){S.agrep=d;agrepPinta();return d;});}
function agrepAbre(P){
  var n=P.faltam.length,envia=S.session.aprova&&n,quem=n?P.faltam:P.pessoas,lembHoje=(S.data.agenda||[]).some(function(e){return (e.lembretes||[]).indexOf(today())>=0;});
  var cx=function(t,b){return '<div class="card" style="margin:0 0 12px"><b>'+t+'</b><p class="muted" style="margin:4px 0 0;font-size:13px;overflow-wrap:anywhere">'+b+'</p></div>';};
  var o=overlay('<div class="hd">'+ic('cal')+'<h2>Agenda '+esc(P.ano)+' para distritais e regionais</h2><button class="x" data-x aria-label="Fechar">'+ic('x')+'</button></div>'+
    '<p style="margin:0 0 12px">'+(n?'Vai para <b>'+n+' pessoa'+(n>1?'s':'')+'</b>, um e-mail para cada, da conta altacriabr@gmail.com. As datas são as que estão agora na aba Agenda'+(P.antes?', e o assunto avisa que é a versão atualizada':'')+'.':'Todos com e-mail já receberam esta agenda ou estão na fila. Se as datas mudarem, o envio abre de novo.')+'</p>'+
    (envia&&lembHoje?'<div class="bnote warn" style="margin:0 0 12px">Hoje também saem lembretes de coleta. A conta envia até 450 e-mails por dia; o que passar disso sai amanhã.</div>':'')+
    (P.erros.length?cx('Com erro',P.erros.map(function(x){return esc(x.para+': '+x.erro);}).join('<br>')):'')+
    (P.semEmail.length?cx('Sem e-mail no cadastro, não recebem',esc(P.semEmail.join(', '))+'. Dá para preencher na aba Novos.'):'')+
    '<details style="margin:0 0 10px"><summary style="cursor:pointer;font-weight:700">'+(n?'Quem vai receber':'Quem recebe')+' ('+quem.length+')</summary><div style="max-height:220px;overflow:auto;margin-top:8px;font-size:13px">'+quem.map(function(x){return '<div style="padding:3px 0"><b>'+esc(x.nome||x.regional)+'</b> <span class="muted">'+esc([x.papel,x.regional,x.email].filter(Boolean).join(' · '))+'</span></div>';}).join('')+'</div></details>'+
    '<details open style="margin:0 0 10px"><summary style="cursor:pointer;font-weight:700">Como fica o e-mail</summary><p class="muted" style="margin:8px 0;font-size:13px">Assunto: '+esc((P.antes&&n?'Atualizada: ':'')+P.assunto)+'</p><iframe sandbox title="Exemplo do e-mail" style="width:100%;height:340px;border:1px solid var(--line);border-radius:10px" srcdoc="'+esc(P.html.replace('cid:logosaltacria',new URL('assets/logos-email.png',location.href).href))+'"></iframe></details>'+
    '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:12px">'+(envia?'<button class="btn gold" data-ok>Enviar para '+n+' pessoa'+(n>1?'s':'')+'</button>':'')+'<button class="btn ghost" data-tst>Enviar teste para mim</button></div>');
  var B=o.querySelector('[data-ok]'),T=o.querySelector('[data-tst]');
  if(B)B.onclick=function(){
    if(B.dataset.ok!=='1'){B.dataset.ok='1';B.textContent='Confirmar: enviar agora para '+n+' pessoa'+(n>1?'s':'');return;}
    B.disabled=true;call('agenda_rep_enviar',{versao:P.versao,n:n}).then(function(d){
      if(!d.ok){B.disabled=false;toast(d.message||d.error,'alert');if(d.mudou){o.remove();agrepCarrega();}return;}
      toast('Agenda na fila: '+d.n+' e-mail'+(d.n>1?'s':'')+' começam a sair em até 10 minutos.');o.remove();agrepCarrega();});};
  T.onclick=function(){T.disabled=true;call('agenda_rep_teste').then(function(d){T.disabled=false;
    toast(d.ok?'Teste na fila para '+d.para+' em até 10 minutos.':(d.message||d.error),d.ok?'check':'alert');});};
}
// Logo abaixo do quadro da agenda, antes dos lembretes de coleta. Relê do servidor quando uma etapa muda.
var vColetasSemRep=vColetas;
vColetas=function(){
  vColetasSemRep();
  var a=$('lembCard');if(!S.session.todos||!a)return;
  var el=document.createElement('div');el.className='card';el.id='agrepCard';a.parentNode.insertBefore(el,a);
  var k=JSON.stringify(coletasNovas());if(S.agrepK!==k){S.agrepK=k;S.agrep=null;agrepCarrega();}
  agrepPinta();
};
