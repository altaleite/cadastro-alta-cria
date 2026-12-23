/* Alta CRIA Hub — o que roda ao abrir (eventos, sessão e entrada). Arquivo do hub/index.html dividido em 22/12/2026 (auditoria do bioma).
 * Os arquivos de hub/js/ carregam em ordem e dividem as mesmas variáveis (S, call, render...); o que roda ao abrir
 * fica em inicio.js, que carrega por último. */
'use strict';

hydrate();
window.addEventListener('error',function(e){if(S&&S.data)avisoHub('js','Uma parte do Hub deu erro ao abrir: '+((e&&e.message)||'erro desconhecido')+'. Recarregue a página; se continuar, avise o Rafael Azevedo.');});
window.addEventListener('unhandledrejection',function(e){var m=e&&e.reason&&(e.reason.message||e.reason);if(S&&S.data)avisoHub('js','Uma parte do Hub não carregou: '+(m||'erro desconhecido')+'. Recarregue a página; se continuar, avise o Rafael Azevedo.');});

$('bCode').onclick=function(){
  var em=$('lEmail').value.trim().toLowerCase(); if(!em){$('lErr').textContent='Informe o e-mail.';return;}
  var b=this;b.disabled=true;b.textContent='Enviando…';$('lErr').textContent='';
  call('request_code',{email:em}).then(function(d){b.disabled=false;b.textContent='Receber código';
    if(!d.ok){$('lErr').textContent=d.error||'Erro.';return;}
    $('codeMsg').innerHTML='Se <b>'+esc(em)+'</b> tiver acesso, o código chega em instantes. Olhe também o lixo eletrônico.';
    step(2);$('lCode').focus();});
};
$('lEmail').addEventListener('keydown',function(e){if(e.key==='Enter')$('bCode').click();});
$('bBack').onclick=function(){step(1);$('lErr').textContent='';};
$('bEnter').onclick=function(){
  var b=this;b.disabled=true;$('lErr').textContent='';
  call('verify_code',{email:$('lEmail').value.trim().toLowerCase(),code:$('lCode').value.trim()}).then(function(d){b.disabled=false;
    if(!d.ok){$('lErr').textContent=d.error||'Erro.';return;}
    S.session={token:d.token,email:d.email,expires:d.expires,nome:d.nome,perfil:d.perfil};saveSession(S.session);start();});
};
$('lCode').addEventListener('input',function(){this.value=this.value.replace(/\D/g,'');if(this.value.length===6)$('bEnter').click();});
$('lCode').addEventListener('keydown',function(e){if(e.key==='Enter')$('bEnter').click();});
$('bOut').onclick=function(){logout('');};
$('home').onclick=function(e){e.preventDefault();go('dia');};
document.querySelectorAll('#prog button').forEach(function(b){b.onclick=function(){setProg(b.dataset.p);try{history.replaceState(null,'',location.pathname+location.search+'#'+S.prog);}catch(e){}};});
document.querySelectorAll('#tabs button.tab').forEach(function(b){b.onclick=function(){go(b.dataset.t);};});
// Clique fora ou Esc não fecham a ficha com campo alterado e não salvo (23/12/2026); o X fecha sempre.
['input','change'].forEach(function(ev){$('ficha').addEventListener(ev,function(){S._sujo=true;});});
function fecharLeve(){if(S._sujo)toast('Há alterações não salvas. Salve ou feche no X.','alert');else closeFicha();}
$('ficha').addEventListener('click',function(e){if(e.target.id==='ficha')fecharLeve();});
document.addEventListener('keydown',function(e){if(e.key==='Escape'&&!$('ficha').classList.contains('hidden'))fecharLeve();});

/* ---------- ponte para outras telas do Hub (ex.: convite tá-on) ---------- */
window.HubAPI={call:call,data:function(){return S.data;},clientes:function(){return S.data?S.data.clientes:[];},sessao:function(){return S.session;},
  contatosDe:contatosDe,salvarReuniao:salvarReuniao,openFicha:openFicha,toast:toast,refresh:refresh,index:index,esc:esc,ic:ic};

/* ---------- início ---------- */
setProg(progInicial(),true);
S.session=loadSession();
if(S.session)start();
else{var P=sessaoPortal();
  if(!P)telaLogin();
  else{$('lErr').textContent='Entrando com a sua sessão dos Dashs Leite…';
    call('entrar_portal',{email:String(P.email).toLowerCase(),ptoken:P.token,pexpires:P.expires}).then(function(d){
      $('lErr').textContent='';
      if(d.ok){S.session={token:d.token,email:d.email,expires:d.expires,nome:d.nome,perfil:d.perfil};saveSession(S.session);start();return;}
      if(d.error==='fora_equipe')$('lErr').textContent='Seu e-mail não está na equipe do Hub. Fale com o Rafael.';
      $('lEmail').value=String(P.email).toLowerCase();telaLogin();});}}

