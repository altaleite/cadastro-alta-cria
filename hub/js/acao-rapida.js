/* Alta CRIA Hub — ação em 2 toques, medição de lançamentos por técnico e "Dados até" (Fael, 22/12/2026).
 * 1º toque: "+ Ação" na linha do cliente. 2º toque: o tipo. Grava com a data de hoje (dá para trocar antes) e o
 * aviso embaixo deixa desfazer. Quem quer resumo, participantes ou anexo continua usando a ficha.
 * A ação sai com detalhes.via = 'rapida', para o Painel saber quanto o atalho é usado. */
'use strict';

/* ---------- botão ---------- */
function btnRapida(c){return c.status==='ativo'||c.status==='candidato'?'<button type="button" class="btn sm gold qk" data-qk="'+esc(c.id)+'" title="Lançar ação em 2 toques">'+ic('plus',14)+'Ação</button>':'';}
// Na captura, para o clique no botão não abrir a ficha da linha.
document.addEventListener('click',function(e){var b=e.target.closest&&e.target.closest('[data-qk]');
  if(b){e.stopPropagation();e.preventDefault();if(!b.disabled)abrirRapida(b.dataset.qk,b);return;}
  var q=$('qkPop');if(q&&!q.contains(e.target)&&document.contains(e.target))fecharRapida();},true);
document.addEventListener('keydown',function(e){if(e.key==='Escape')fecharRapida();});
window.addEventListener('resize',function(){fecharRapida();});
function fecharRapida(){var q=$('qkPop');if(!q)return;var b=q._btn;q.remove();if(b&&document.contains(b))b.focus();}

/* ---------- janela ---------- */
function diaMenos(n){var d=new Date();d.setDate(d.getDate()-n);d.setMinutes(d.getMinutes()-d.getTimezoneOffset());return d.toISOString().slice(0,10);}
// id vazio = veio do "Registrar ação" do Meu dia: primeiro escolhe o cliente.
function abrirRapida(id,btn){
  fecharRapida();
  var q=document.createElement('div');q.id='qkPop';q.className='qkpop';q._btn=btn;q.setAttribute('role','dialog');q.setAttribute('aria-label','Lançar ação');
  document.body.appendChild(q);
  if(id)rapidaTipos(q,S.data.byId[id],today());else rapidaCliente(q);
}
function posRapida(q){
  var z=zTela(),b=q._btn.getBoundingClientRect(),r={left:b.left/z,right:b.right/z,top:b.top/z,bottom:b.bottom/z},w=q.offsetWidth,h=q.offsetHeight;
  var innerWidth=window.innerWidth/z,innerHeight=window.innerHeight/z;
  var x=Math.min(Math.max(8,r.right-w),innerWidth-w-8),y=r.bottom+6;
  if(r.left<innerWidth/3)x=Math.max(8,Math.min(r.left,innerWidth-w-8));
  if(y+h>innerHeight-8)y=r.top-h-6;
  q.style.left=x+'px';q.style.top=Math.max(8,Math.min(y,innerHeight-h-8))+'px';
}
function rapidaCliente(q){
  q.innerHTML='<div class="qh"><b>Para qual cliente?</b></div><input id="qkQ" autocomplete="off" placeholder="Fazenda, titular, cidade ou código"><div class="qkl" id="qkL"></div>';
  var eu=meuTec(),base=ativosDe(S.data.clientes).slice().sort(function(a,b){
    return (b.tecnico===eu)-(a.tecnico===eu)||String(a.fazenda||a.cliente).localeCompare(b.fazenda||b.cliente);});
  function lista(){var t=nrm($('qkQ').value).split(' ').filter(Boolean);
    var l=base.filter(function(c){var x=nrm([c.fazenda,c.cliente,c.municipio,c.id].join(' '));return t.every(function(p){return x.indexOf(p)>=0;});}).slice(0,7);
    $('qkL').innerHTML=l.length?l.map(function(c){return '<button type="button" data-qc="'+esc(c.id)+'"><b>'+esc(c.fazenda||c.cliente)+'</b><small>'+esc([subCli(c),primeiro(c.tecnico)].filter(Boolean).join(' · '))+'</small></button>';}).join(''):'<div class="muted" style="padding:8px">Nenhum cliente encontrado.</div>';
    q.querySelectorAll('[data-qc]').forEach(function(b){b.onclick=function(){rapidaTipos(q,S.data.byId[b.dataset.qc],today());};});
    posRapida(q);}
  $('qkQ').oninput=lista;
  $('qkQ').onkeydown=function(e){if(e.key==='Enter'){e.preventDefault();var b=q.querySelector('[data-qc]');if(b)b.click();}};
  lista();$('qkQ').focus();
}
function rapidaTipos(q,c,data){
  if(!c)return fecharRapida();
  // Questionário não entra: a data dele vem sozinha do formulário online.
  var tipos=S.data.tipos.filter(function(t){return t!=='Questionário respondido';}),hoje=today(),ontem=diaMenos(1),outra=data!==hoje&&data!==ontem;
  q.innerHTML='<div class="qh"><b>'+esc(c.fazenda||c.cliente)+'</b><button type="button" class="qx" aria-label="Fechar">'+ic('x',14)+'</button></div>'+
    '<div class="qd"><button type="button" data-qd="'+hoje+'" class="'+(data===hoje?'on':'')+'">Hoje</button><button type="button" data-qd="'+ontem+'" class="'+(data===ontem?'on':'')+'">Ontem</button><input type="date" id="qkD" aria-label="Outra data" max="'+hoje+'" value="'+esc(data)+'" class="'+(outra?'on':'')+'"></div>'+
    '<div class="qt">'+tipos.map(function(t){return '<button type="button" data-qt="'+esc(t)+'"><span class="dot" style="background:'+tCor(t)+'">'+ic(tIc(t),15)+'</span><span>'+esc(curto(t))+'</span></button>';}).join('')+'</div>'+
    '<div id="qkO" class="qo hidden"><input id="qkT" maxlength="200" placeholder="O que foi feito?"><button type="button" class="btn sm gold" id="qkS">Salvar</button></div>'+
    '<button type="button" class="linkbtn" id="qkF">Com resumo, participantes ou anexo</button>';
  q.querySelector('.qx').onclick=fecharRapida;
  q.querySelectorAll('[data-qd]').forEach(function(b){b.onclick=function(){rapidaTipos(q,c,b.dataset.qd);};});
  $('qkD').onchange=function(){if(this.value&&this.value<=hoje)rapidaTipos(q,c,this.value);else{this.value=data;toast('A data não pode ser depois de hoje.','alert');}};
  $('qkF').onclick=function(){q._btn=null;fecharRapida();openFicha(c.id,'nova');};
  q.querySelectorAll('[data-qt]').forEach(function(b){b.onclick=function(){
    var t=b.dataset.qt;
    if(t==='Outras ações'){$('qkO').classList.remove('hidden');posRapida(q);$('qkT').focus();return;}
    var ja=(S.data.acoesPor[c.id]||[]).some(function(a){return a.tipo===t&&a.data===data;});
    if(ja&&b.dataset.ok!=='1'){b.dataset.ok='1';b.classList.add('dup');b.lastChild.textContent='Já lançada neste dia. Lançar de novo?';return;}
    gravarRapida(c,t,data,'');};});
  var outras=function(){var t=$('qkT').value.trim();if(!t){$('qkT').focus();return;}gravarRapida(c,'Outras ações',data,t);};
  $('qkS').onclick=outras;$('qkT').onkeydown=function(e){if(e.key==='Enter')outras();};
  posRapida(q);var f=q.querySelector('[data-qt]');if(f)f.focus();
}

/* ---------- gravar e desfazer ---------- */
function redesenha(){ // mantém a rolagem da página e da tabela
  if(S.tab!=='dia'&&S.tab!=='clientes'&&S.tab!=='painel')return;
  var y=window.scrollY,t=$('view').querySelector('.tblw'),ty=t?t.scrollTop:0;render();
  t=$('view').querySelector('.tblw');if(t)t.scrollTop=ty;window.scrollTo(0,y);}
function gravarRapida(c,tipo,data,resumo){
  var D=S.data,q=$('qkPop');if(q)q._btn=null;fecharRapida();
  var travar=function(v){document.querySelectorAll('[data-qk]').forEach(function(b){if(b.dataset.qk===c.id)b.disabled=v;});};
  var av=avisoAcao('Salvando…');travar(true);
  call('add_acao',{acao:{clienteId:c.id,tipo:tipo,data:data,participantes:[],resumo:resumo,anexos:[],detalhes:{via:'rapida'}}}).then(function(d){
    if(S.data!==D){av.remove();return;}
    if(!d.ok){travar(false);av.remove();toast('Não salvou: '+(d.message||d.error),'alert');return;}
    D.acoes.push(d.acao);index();redesenha();
    avisoAcao(curto(tipo)+' · '+(c.fazenda||c.cliente)+' · '+fmtD(data),function(btn,fecha){
      btn.disabled=true;btn.textContent='Desfazendo…';
      call('delete_acao',{id:d.acao.id}).then(function(r){fecha();if(!r.ok){toast('Não desfez: '+(r.message||r.error),'alert');return;}
        D.acoes=D.acoes.filter(function(a){return a.id!==d.acao.id;});if(S.data===D){index();redesenha();}toast('Ação desfeita.');});});
  });
}
function avisoAcao(msg,desfazer){
  document.querySelectorAll('.toast.qka').forEach(function(x){x.remove();});
  var t=document.createElement('div');t.className='toast qka';t.setAttribute('role','status');t.innerHTML=ic(desfazer?'check':'clock')+'<span>'+esc(msg)+'</span>'+(desfazer?'<button type="button">Desfazer</button>':'');
  document.body.appendChild(t);
  if(desfazer){var fim=setTimeout(function(){t.remove();},8000);t.querySelector('button').onclick=function(){clearTimeout(fim);desfazer(this,function(){t.remove();});};}
  return t;
}

/* ---------- quem está lançando (Painel) ----------
 * Conta pela data em que a pessoa LANÇOU (criadoEm), somando Alta CRIA e Alta Integra. Entra quem tem cliente
 * na carteira ou já lançou alguma ação; cliente que está nos dois programas conta uma vez. */
function lancamentos(ano,pf){
  // Com distrital ou regional escolhidos, só contam os clientes de lá (nos dois programas).
  var todosCli={},lugar=!!(pf&&(pf.dist||pf.reg));if(lugar)S.data.clientesCria.concat(S.data.clientesInt).forEach(function(c){todosCli[c.id]=c;});
  var parInv={};if(lugar)Object.keys(S.data.pares||{}).forEach(function(i){parInv[S.data.pares[i]]=i;});
  var ehDeLa=function(id){return !lugar||[id,(S.data.pares||{})[id],parInv[id]].some(function(i){return i&&todosCli[i]&&passaLugar(todosCli[i],pf);});};
  var D=S.data,d7=diaMenos(6),d30=diaMenos(29),pares=D.pares||{},P={},comAcao={};
  (D.equipe||[]).forEach(function(m){var k=String(m.email).toLowerCase();P[k]={nome:m.nome,email:k,s7:0,s30:0,ano:0,rap:0,ult:'',cart:{}};});
  var porNome={};Object.keys(P).forEach(function(k){porNome[P[k].nome]=k;});
  var un=function(id){return pares[id]||id;};
  D.acoes.forEach(function(a){if(!ehDeLa(a.clienteId))return;var k=String(a.autorEmail||'').toLowerCase(),q=String(a.criadoEm||a.data).slice(0,10);
    if(String(a.data).slice(0,4)===ano)comAcao[un(a.clienteId)]=1;
    var p=P[k]=P[k]||{nome:a.autorNome||k,email:k,s7:0,s30:0,ano:0,rap:0,ult:'',cart:{}};
    if(q>=d7)p.s7++;if(q>=d30)p.s30++;if(q>p.ult)p.ult=q;
    if(q.slice(0,4)===ano){p.ano++;if(detalhes(a).via==='rapida')p.rap++;}});
  ativosDe(D.clientesCria).concat(ativosDe(D.clientesInt)).forEach(function(c){if(!ehDeLa(c.id))return;
    var k=String(c.tecnicoEmail||'').toLowerCase();if(!P[k])k=porNome[c.tecnico];if(k&&P[k])P[k].cart[un(c.id)]=1;});
  return Object.keys(P).map(function(k){var p=P[k],ids=Object.keys(p.cart);p.nCart=ids.length;p.cob=ids.filter(function(i){return comAcao[i];}).length;return p;})
    .filter(function(p){return p.nCart||p.ult;})
    .sort(function(a,b){return b.s30-a.s30||b.ano-a.ano||a.nome.localeCompare(b.nome);});
}
function lancamentosHtml(ano,pf){
  var L=lancamentos(ano,pf).filter(function(p){return !pf.tec||chaveCad(p.nome)===pf.tec;}),sem=L.filter(function(p){return !p.s30;}).length;
  if(!L.length)return '';
  return '<div class="card"><div class="ch"><h2>Quem está lançando</h2><span class="sub">Alta CRIA e Alta Integra juntos</span><div class="r"><span class="pill'+(sem?' warn':' ok')+'">'+(sem?sem+' de '+L.length+' sem lançar há 30 dias':'todos lançaram nos últimos 30 dias')+'</span></div></div>'+
    '<div class="tblw"><table class="t"><thead><tr><th>Pessoa</th><th class="n">7 dias</th><th class="n">30 dias</th><th class="n">Em '+ano+'</th><th class="n">Em 2 toques</th><th class="n">Carteira com ação</th><th>Último lançamento</th></tr></thead><tbody>'+
    L.map(function(p){return '<tr><td><span class="tec"><i>'+avPessoa(p.nome,p.email)+'</i>'+esc(p.nome)+'</span></td><td class="n">'+p.s7+'</td><td class="n"><b>'+p.s30+'</b></td><td class="n">'+p.ano+'</td><td class="n">'+(p.ano?p.rap:'—')+'</td><td class="n">'+(p.nCart?p.cob+' de '+p.nCart:'—')+'</td><td>'+(p.ult?esc(rel(p.ult)):'<span class="pill warn">ainda não lançou</span>')+'</td></tr>';}).join('')+
    '</tbody></table></div><p class="muted" style="font-size:12px;margin:10px 0 0">Conta pelo dia em que a ação foi lançada no Hub e por quem lançou. Ação apagada não conta. "Carteira com ação" são os clientes ativos da pessoa com alguma ação de '+ano+', lançada por qualquer um; cliente dos dois programas conta uma vez.'+(pf.dist||pf.reg?' Com distrital ou regional escolhidos, conta só o que é dos clientes de lá.':'')+'</p></div>';
}

/* ---------- "Dados até dd/mm/aaaa" ----------
 * Data da última venda da base dos dashs, publicada junto com ela (leite-dashs tools/entradas_hub.py → data/versao.json).
 * Se não vier, a linha não aparece: melhor sem data do que com data errada. */
function dadosAte(){
  fetch('https://altaleite.github.io/leite-dashs/data/versao.json',{cache:'no-cache'}).then(function(r){return r.ok?r.json():null;}).then(function(v){
    var d=v&&v.hub&&v.hub.ate;if(!/^\d{4}-\d{2}-\d{2}$/.test(d||'')){console.warn('Dados até: versao.json sem hub.ate');return;}
    $('topoDados').textContent='Dados até '+fmtD(d);$('topoDados').title='Última venda da base dos dashs. Ações, notas e cadastro do Hub aparecem na hora.';
    $('rodDados').textContent=' · Vendas até '+fmtD(d)+'; ações, notas e cadastro na hora';
  }).catch(function(){console.warn('Dados até: não consegui ler o versao.json');});
}
