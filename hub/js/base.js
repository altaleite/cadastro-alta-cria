/* Alta CRIA Hub — base: estado, ícones, utilidades, aviso de falha e login. Arquivo do hub/index.html dividido em 22/12/2026 (auditoria do bioma).
 * Os arquivos de hub/js/ carregam em ordem e dividem as mesmas variáveis (S, call, render...); o que roda ao abrir
 * fica em inicio.js, que carrega por último. */
'use strict';
var API = window.HUB_API_URL;
var SK = 'altaCriaHub.session';
var S = {session:null, data:null, prog:'cria', tab:'dia', fil:{q:'',reg:'',dist:'',tec:'',status:'ativo'}, ano:String(new Date().getFullYear()), ftab:'tl', ptab:'graf'};
var $ = function(id){return document.getElementById(id);};
/* Escala da tela (--z em layout.css): o mouse e getBoundingClientRect vêm na medida da janela; left/top, na medida da página. */
function zTela(){return parseFloat(getComputedStyle(document.documentElement).zoom)||1;}

/* ---------- ícones ---------- */
var IC={
  down:'<path d="M12 4v12M7 11l5 5 5-5"/><path d="M5 20h14"/>',
  home:'<path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V21h14V9.5"/>',
  users:'<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.8-3.5 3.4-5.5 6.5-5.5s5.7 2 6.5 5.5"/><path d="M16 4.5a3.5 3.5 0 0 1 0 7"/><path d="M18.5 14.8c1.7.8 2.8 2.6 3 5.2"/>',
  chart:'<path d="M4 20V10"/><path d="M10 20V4"/><path d="M16 20v-7"/><path d="M22 20H2"/>',
  inbox:'<path d="M3 13h5l1.5 3h5L16 13h5"/><path d="M5 5h14l2 8v6H3v-6z"/>',
  grid:'<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
  ext:'<path d="M14 4h6v6"/><path d="M20 4 11 13"/><path d="M19 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1h5"/>',
  shield:'<path d="M12 3 4 6v6c0 4.5 3.4 8 8 9 4.6-1 8-4.5 8-9V6z"/>',
  upload:'<path d="M12 16V4"/><path d="m7 9 5-5 5 5"/><path d="M4 16v4h16v-4"/>',
  out:'<path d="M15 4h4v16h-4"/><path d="M10 8 6 12l4 4"/><path d="M6 12h11"/>',
  cal:'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
  clip:'<path d="m20 11-8.5 8.5a5 5 0 0 1-7-7L13 4a3.3 3.3 0 0 1 4.7 4.7l-8.6 8.6a1.7 1.7 0 0 1-2.4-2.4L14.5 7"/>',
  lock:'<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
  search:'<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
  plus:'<path d="M12 5v14M5 12h14"/>',
  x:'<path d="M18 6 6 18M6 6l12 12"/>',
  wa:'<path d="M3.5 20.5 5 16a8.5 8.5 0 1 1 3 3z"/><path d="M9 9.5c.3 2.2 2.3 4.2 4.5 4.5l1-1.2 2 .9-.4 1.6c-3.6.4-7.7-3.6-7.3-7.3l1.6-.4.9 2z"/>',
  phone:'<path d="M5 3h4l2 5-2.5 1.5a11 11 0 0 0 6 6L16 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 5a2 2 0 0 1 2-2"/>',
  alert:'<path d="M12 3 2 20h20z"/><path d="M12 10v4M12 17.5v.5"/>',
  check:'<path d="m5 12 5 5L20 7"/>',
  doc:'<path d="M14 3H6v18h12V7z"/><path d="M14 3v4h4M9 13h6M9 17h6"/>',
  meet:'<circle cx="8" cy="8" r="3"/><circle cx="16" cy="8" r="3"/><path d="M2.5 19c.6-3 2.8-4.5 5.5-4.5s4.9 1.5 5.5 4.5M10.5 19c.6-3 2.8-4.5 5.5-4.5s4.9 1.5 5.5 4.5"/>',
  db:'<ellipse cx="12" cy="6" rx="8" ry="3"/><path d="M4 6v6c0 1.7 3.6 3 8 3s8-1.3 8-3V6M4 12v6c0 1.7 3.6 3 8 3s8-1.3 8-3v-6"/>',
  list:'<path d="M9 6h12M9 12h12M9 18h12M4 6h.01M4 12h.01M4 18h.01"/>',
  pin:'<path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/>',
  chat:'<path d="M4 5h16v11H9l-5 4z"/>',
  dots:'<circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/>',
  trend:'<path d="m3 17 6-6 4 4 8-8"/><path d="M15 7h6v6"/>',
  clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  dl:'<path d="M12 4v12"/><path d="m7 11 5 5 5-5"/><path d="M4 20h16"/>',
  trash:'<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>',
  target:'<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
  archive:'<rect x="3" y="4" width="18" height="4" rx="1"/><path d="M5 8v12h14V8M10 12h4"/>',
  copy:'<rect x="8" y="8" width="13" height="13" rx="2"/><path d="M16 8V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h3"/>',
  undo:'<path d="M9 14 4 9l5-5"/><path d="M4 9h11a5 5 0 0 1 0 10h-3"/>',
  note:'<path d="M5 3h10l4 4v14H5z"/><path d="M9 10h6M9 14h6M9 18h3"/>'
};
function ic(n,sz){return '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"'+(sz?' style="width:'+sz+'px;height:'+sz+'px"':'')+'>'+(IC[n]||'')+'</svg>';}
function hydrate(root){(root||document).querySelectorAll('[data-i]').forEach(function(e){if(!e.firstChild)e.innerHTML=ic(e.dataset.i);});}

/* tipos de ação: cor (paleta validada para daltonismo) e ícone fixos por tipo (14/12/2026) */
var TIPO_INFO={
  'Visita presencial':{cor:'var(--s3)',ic:'pin',curto:'Visita presencial'},
  'Reunião Alta CRIA tá-on':{cor:'var(--s1)',ic:'meet',curto:'Reunião tá-on'},
  'Reunião de Apresentação do Programa':{cor:'var(--s6)',ic:'users',curto:'Reunião de apresentação'},
  'Relatório individual enviado':{cor:'var(--s2)',ic:'doc',curto:'Relatório enviado'},
  'Questionário respondido':{cor:'var(--s5)',ic:'list',curto:'Questionário'},
  'Outras ações':{cor:'var(--s4)',ic:'dots',curto:'Outras ações'},
  // tipos antigos que continuam na linha do tempo
  'Coleta de dados recebida':{cor:'var(--s6)',ic:'db',curto:'Coleta recebida'},
  'Questionário enviado':{cor:'var(--s5)',ic:'list',curto:'Questionário'},
  'Contato (WhatsApp/telefone)':{cor:'var(--s7)',ic:'chat',curto:'Contato'}
};
function tInfo(t){return TIPO_INFO[t]||{cor:'var(--off)',ic:'dots',curto:t};}
function tCor(t){return tInfo(t).cor;}
function tIc(t){return tInfo(t).ic;}
function curto(t){return tInfo(t).curto;}

/* ---------- utilidades ---------- */
function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});}
function toast(m,icn){var t=document.createElement('div');t.className='toast';t.innerHTML=ic(icn||'check')+esc(m);document.body.appendChild(t);setTimeout(function(){t.remove();},3200);}
function today(){var d=new Date();d.setMinutes(d.getMinutes()-d.getTimezoneOffset());return d.toISOString().slice(0,10);}
function fmtD(s){if(!s)return '';var m=String(s).match(/^(\d{4})-(\d{2})-(\d{2})/);return m?m[3]+'/'+m[2]+'/'+m[1]:s;}
function daysSince(s){if(!s)return Infinity;return Math.floor((Date.now()-new Date(String(s).slice(0,10)+'T12:00:00').getTime())/864e5);}
function rel(s){var d=daysSince(s);if(d===Infinity)return 'sem registro';if(d<=0)return 'hoje';if(d===1)return 'ontem';if(d<31)return 'há '+d+' dias';if(d<365)return 'há '+Math.round(d/30)+' meses';return 'há '+(d/365).toFixed(1).replace('.',',')+' anos';}
function ini(s){s=String(s||'').replace(/^(fazenda|faz\.?|sítio|sitio|granja|estância|estancia)\s+/i,'').trim();var p=s.split(/[\s\-]+/).filter(function(x){return x&&x.length>1;});return ((p[0]||'?')[0]+((p[1]||'')[0]||'')).toUpperCase();}
function nfmt(v){var n=Number(String(v||'').replace(/\./g,'').replace(',','.'));return isFinite(n)&&n?n.toLocaleString('pt-BR',{maximumFractionDigits:0}):'—';}
// Fotos da equipe: por e-mail e por nome (as ações guardam o nome de quem lançou).
/* Foto por e-mail, nome completo ou primeiro+último nome sem acento (21/12/2026: no Integra o técnico vem só como "Paula Tiveron", sem e-mail; na Equipe é "Paula Marques Tiveron"). */
function chavePessoa(n){var p=String(n||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().split(/[\s.]+/).filter(function(x){return x.length>2||(x.length>1&&!/^(de|da|do|di|du|e)$/.test(x));});return p.length?'~'+p[0]+(p.length>1?' '+p[p.length-1]:''):'';}
function fotoDe(k){var F=S.fotos||{};if(!k)return '';k=String(k).trim();return F[k.toLowerCase()]||(k.indexOf('@')<0&&F[chavePessoa(k)])||'';}
function avPessoa(nome,email){var f=fotoDe(email)||fotoDe(nome);return f?'<img src="'+esc(f)+'" alt="">':esc(ini(nome||email));}
function reduzFoto(file){return new Promise(function(ok,no){var img=new Image(),u=URL.createObjectURL(file);
  img.onload=function(){var n=128,c=document.createElement('canvas');c.width=c.height=n;var m=Math.min(img.width,img.height);
    c.getContext('2d').drawImage(img,(img.width-m)/2,(img.height-m)/2,m,m,0,0,n,n);URL.revokeObjectURL(u);ok(c.toDataURL('image/jpeg',.8));};
  img.onerror=function(){no(new Error('Não consegui ler esta imagem.'));};img.src=u;});}
function trocarFoto(email,depois){var inp=document.createElement('input');inp.type='file';inp.accept='image/*';
  inp.onchange=function(){var f=inp.files[0];if(!f)return;reduzFoto(f).then(function(d){return call('save_foto',{email:email,foto:d});})
    .then(function(r){if(!r.ok){toast(r.error,'alert');return;}toast('Foto atualizada.','check');refresh(depois||render);})
    .catch(function(e){toast(e.message,'alert');});};inp.click();}
function primeiro(n){return String(n||'').split(' ')[0];}
function saud(){var h=new Date().getHours();return h<12?'Bom dia':h<18?'Boa tarde':'Boa noite';}

function call(action, body){
  if(!API) return Promise.resolve({ok:false,error:'O Hub ainda não foi ligado ao servidor (config.js).'});
  body = body||{}; body.action = action;
  if(S.session) body.token = S.session.token;
  return fetch(API,{method:'POST',headers:{'Content-Type':'text/plain;charset=utf-8'},body:JSON.stringify(body)})
    .then(function(r){return r.json();})
    .then(function(d){ if(!d.ok && d.error==='sessao'){ logout(d.message); } return d; })
    .catch(function(){return {ok:false,error:'Sem conexão com o servidor. Tente de novo.'};});
}

/* ---------- aviso de falha (22/12/2026) ----------
 * Faixa amarela embaixo do topo, igual à dos dashs, quando falta uma configuração no servidor ou uma parte do Hub
 * não carrega. Antes, a aba Novos clientes do Integra só dizia "base não publicada" e ninguém sabia o motivo. */
var AVISOS={};
function avisoHub(chave,msg){
  if(msg)AVISOS[chave]=msg;else delete AVISOS[chave];
  var ks=Object.keys(AVISOS),f=document.getElementById('hubAviso');
  if(!ks.length){if(f)f.remove();return;}
  if(!f){f=document.createElement('div');f.id='hubAviso';f.setAttribute('role','status');
    f.style.cssText='display:flex;gap:10px;align-items:flex-start;padding:8px 16px;background:#fff6db;border-bottom:1px solid #f0d58a;color:#5c4400;font:500 13px/1.4 Lato,system-ui,sans-serif';
    var app=document.getElementById('app');(app||document.body).insertBefore(f,(app||document.body).firstChild);}
  f.innerHTML='<div style="flex:1">'+ks.map(function(k){return '<div>⚠ '+esc(AVISOS[k])+'</div>';}).join('')+'</div>'+
    '<button type="button" title="Fechar aviso" style="border:0;background:none;color:#5c4400;font-size:16px;cursor:pointer;padding:0 4px">✕</button>';
  f.querySelector('button').onclick=function(){f.remove();};
}
function avisoConfig(falta){
  (falta||[]).forEach(function(c){avisoHub('cfg:'+c.nome,'Falta configurar no servidor do Hub: '+c.para+' ('+c.nome+'). Essa parte não funciona até alguém pôr a propriedade no Apps Script do Hub.');});
}

/* ---------- login ---------- */
function loadSession(){try{var s=JSON.parse(localStorage.getItem(SK)||'null');if(s&&s.expires>Date.now())return s;}catch(e){}return null;}
function saveSession(s){try{localStorage.setItem(SK,JSON.stringify(s));}catch(e){}}
function step(n){$('stepEmail').classList.toggle('hidden',n!==1);$('stepCode').classList.toggle('hidden',n!==2);$('st2').classList.toggle('on',n===2);}
function logout(msg){try{localStorage.removeItem(SK);}catch(e){} S.session=null;S.data=null;closeFicha();$('app').classList.add('hidden');$('login').classList.remove('hidden');step(1);$('lErr').textContent=msg||'';}
