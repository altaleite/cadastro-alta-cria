/* Alta CRIA Hub — Pessoas / Stakeholders. Arquivo do hub/index.html dividido em 22/12/2026 (auditoria do bioma).
 * Os arquivos de hub/js/ carregam em ordem e dividem as mesmas variáveis (S, call, render...); o que roda ao abrir
 * fica em inicio.js, que carrega por último. */
'use strict';


/* ---------- Pessoas / Stakeholders (21/12/2026) ----------
   Fael: "não consigo mexer nos stakeholders, ver o papel deles, editar". Mesma ideia do stakeholding que estava no
   dash Integra: papéis (vários por pessoa), relação com a Alta (cor do anel da foto), cobertura dos papéis,
   visão por papel e organograma (reporta a), adicionar, editar e remover.
   Integra: lista = stake da aba Integra (+ fotos na IntegraFotos), grava com save_integra.
   CRIA: lista = contatos da fazenda (mesmo campo usado pelo WhatsApp e pelo tá-on), grava com save_cliente; sem foto. */
var PAPEIS=[['Decisor','#10305f','Decide a compra e o investimento'],['Influenciador','#7b3fb0','Opina e pesa na decisão'],['Técnico','#1d8a4e','Valida a parte técnica (manejo, nutrição, reprodução)'],['Comprador','#d9730d','Faz o pedido e negocia preço'],['Usuário','#5b6b7c','Usa o produto no dia a dia'],['Outro','#8a94a0','Outros papéis']];
var RELS=[['Forte','#16a34a'],['Neutro','#f59e0b'],['Fraco','#dc2626'],['Sem contato','#94a3b8']];
function papCor(n){var p=PAPEIS.filter(function(x){return x[0]===n;})[0];return p?p[1]:'#8a94a0';}
function relCor(n){var r=RELS.filter(function(x){return x[0]===n;})[0];return r?r[1]:'#94a3b8';}
function papeisDe(p){var l=Array.isArray(p.papeis)&&p.papeis.length?p.papeis:(p.papel?[p.papel]:[]);return l.filter(Boolean);}
function novoIdP(){return 'sk'+Date.now().toString(36)+Math.random().toString(36).slice(2,5);}
function linkLi(u){u=String(u||'').trim();if(!u)return '';return /^https?:\/\//i.test(u)?u:'https://'+u.replace(/^\/+/,'');}
function vPessoas(c){
  var integ=c.prog==='integra',st=S.pp&&S.pp.id===c.id?S.pp:(S.pp={id:c.id,view:'papel',edit:null});
  var carregar=integ?intCarregar(c.id).then(function(k){return {lista:jsonOu(k.x.stake,[])||[],fotos:k.fotos||{},x:k.x};})
    :Promise.resolve({lista:contatosDe(c).filter(function(p){return p.nome||p.tel||p.email;}).map(function(p,i){return Object.assign({},p,{id:p.id||('ct'+i),cargo:p.cargo||p.funcao||''});}),fotos:{},x:c});
  carregar.then(function(k){
    var box=$('ppBox');if(!box)return;
    var L=k.lista,fotos=k.fotos;
    if(integ)c.nStake=L.length;var tb=document.querySelector('.ftabs button[data-ft="pessoas"] span');if(tb)tb.textContent=(integ?'Stakeholders (':'Pessoas (')+L.length+')';
    function porId(id){return L.filter(function(p){return p.id===id;})[0];}
    function desc(id){var out={},fila=[id];while(fila.length){var a=fila.shift();L.forEach(function(p){if(p.pai===a&&!out[p.id]){out[p.id]=1;fila.push(p.id);}});}return out;}
    function salvar(lista,fotosNovas,msg){
      var pr=integ?call('save_integra',{cliente:{id:c.id,stake:lista.map(function(p){var o=Object.assign({},p);delete o.foto;o.papel=papeisDe(p)[0]||'';return o;}),fotos:fotosNovas||{}}})
        :call('save_cliente',{cliente:{id:c.id,contatos:lista.map(function(p){return {id:p.id,nome:p.nome,funcao:p.cargo||'',tel:p.tel||'',email:p.email||'',papeis:papeisDe(p),rel:p.rel||'',li:p.li||'',pai:p.pai||''};})}});
      return pr.then(function(r){if(!r.ok){toast(r.message||r.error,'alert');return r;}
        if(integ){var f=Object.assign({},fotos);Object.keys(fotosNovas||{}).forEach(function(q){if(fotosNovas[q])f[q]=fotosNovas[q];else delete f[q];});S._ic[c.id]={x:r.cliente,fotos:f};intAtualiza(c,r);}
        else{Object.assign(S.data.byId[c.id],r.cliente);index();}
        toast(msg||'Salvo.');st.edit=null;openFicha(c.id);render();return r;});
    }
    function avatar(p,tam){var f=fotos[p.id]||p.foto,cor=relCor(p.rel);
      return '<span class="pp-av" style="width:'+tam+'px;height:'+tam+'px;box-shadow:0 0 0 3px '+cor+'" title="Relação: '+esc(p.rel||'—')+'">'+(f?'<img src="'+esc(f)+'" alt="">':esc(ini(p.nome)))+'</span>';}
    function cartao(p){var pa=papeisDe(p),chefe=p.pai&&porId(p.pai),t=telWa(p.tel);
      return '<div class="pp-card" data-pe="'+esc(p.id)+'" tabindex="0" title="Clique para editar">'+avatar(p,52)+'<div class="pp-info"><b>'+esc(p.nome)+'</b>'+(p.cargo?'<span class="muted">'+esc(p.cargo)+'</span>':'')+
        '<div class="pp-chips">'+(pa.length?pa.map(function(n){return '<span style="background:'+papCor(n)+'">'+esc(n)+'</span>';}).join(''):'<span class="sem">sem papel</span>')+'<span class="rel" style="color:'+relCor(p.rel)+';border-color:'+relCor(p.rel)+'">'+esc(p.rel||'Sem contato')+'</span></div>'+
        '<div class="pp-lks">'+(p.tel?(t?'<a href="'+esc(waLink(p.tel))+'" target="_blank" rel="noopener" data-stop>'+ic('wa',14)+esc(fmtTel(p.tel))+'</a>':'<span>'+ic('phone',14)+esc(p.tel)+'</span>'):'')+
          (p.email?'<a href="mailto:'+esc(p.email)+'" data-stop>'+ic('doc',14)+esc(p.email)+'</a>':'')+(p.li?'<a href="'+esc(linkLi(p.li))+'" target="_blank" rel="noopener" data-stop>'+ic('ext',14)+'LinkedIn</a>':'')+'</div>'+
        (chefe?'<div class="muted" style="font-size:12px">Reporta a <b>'+esc(chefe.nome)+'</b></div>':'')+'</div><span class="pp-ed">'+ic('note',15)+'</span></div>';}
    function arvore(pai,vis){var f=L.filter(function(p){return (p.pai||'')===pai||(pai===''&&p.pai&&!porId(p.pai));}).filter(function(p){return !vis[p.id];});
      if(!f.length)return '';f.forEach(function(p){vis[p.id]=1;});
      return '<ul>'+f.map(function(p){var pa=papeisDe(p);return '<li><div class="pp-node" data-pe="'+esc(p.id)+'">'+avatar(p,38)+'<div><b>'+esc(p.nome)+'</b><span>'+esc(p.cargo||pa.join(', ')||'')+'</span></div></div>'+arvore(p.id,vis)+'</li>';}).join('')+'</ul>';}
    if(st.edit){formulario();return;}
    var cob=PAPEIS.slice(0,5).map(function(x){var n=L.filter(function(p){return papeisDe(p).indexOf(x[0])>=0;}).length;
      return '<span class="'+(n?'ok':'no')+'" title="'+esc(x[2])+(n?'':' · ninguém mapeado')+'">'+(n?ic('check',13):'')+x[0]+(n?' ('+n+')':'')+'</span>';}).join('');
    var imp=[];if(integ){[['contato1','cargo1','tel1','Influenciador'],['contato2','cargo2','tel2','Influenciador'],['compraContato','','compraTel','Comprador']].forEach(function(z){var nm=String(k.x[z[0]]||'').trim();
      if(nm&&!L.some(function(p){return nrm(p.nome)===nrm(nm);}))imp.push({id:novoIdP(),nome:nm,cargo:z[1]?(k.x[z[1]]||''):'Responsável pela compra',tel:k.x[z[2]]||'',papeis:[z[3]],papel:z[3],rel:'Neutro',email:'',li:'',pai:''});});}
    var corpo='';
    if(!L.length)corpo='<div class="empty"><div class="ic">'+ic('users')+'</div><b>Ninguém mapeado ainda</b><div style="margin:4px 0 12px">Cadastre quem decide, influencia, valida a parte técnica, compra e usa os produtos na fazenda.</div></div>';
    else if(st.view==='org')corpo='<div class="pp-org">'+arvore('',{})+'</div><p class="muted" style="font-size:12px;margin:8px 0 0">Para montar o organograma, edite a pessoa e escolha a quem ela <b>reporta</b>.</p>';
    else{var ord=PAPEIS.map(function(x){return x[0];}).concat(['']),rk={Forte:0,Neutro:1,Fraco:2,'Sem contato':3};
      corpo='<div class="pp-grps">'+ord.map(function(n){var g=L.filter(function(p){return (papeisDe(p)[0]||'')===n;}).sort(function(a,b){return (rk[a.rel]==null?3:rk[a.rel])-(rk[b.rel]==null?3:rk[b.rel])||String(a.nome).localeCompare(b.nome);});
        if(!g.length)return '';return '<div class="pp-grp"><h3><i style="background:'+(n?papCor(n):'#cbd5e1')+'"></i>'+(n||'Sem papel definido')+' <span class="muted">'+g.length+'</span></h3><div class="pp-cards">'+g.map(cartao).join('')+'</div></div>';}).join('')+'</div>';}
    box.innerHTML='<div class="card"><div class="ch"><h2>'+(integ?'Stakeholders':'Pessoas da fazenda')+'</h2><span class="sub">'+L.length+' pessoa'+(L.length===1?'':'s')+'</span><div class="r">'+
        (L.length?'<span class="seg"><button data-v="papel" class="'+(st.view!=='org'?'on':'')+'">Por papel</button><button data-v="org" class="'+(st.view==='org'?'on':'')+'">Organograma</button></span>':'')+
        (imp.length?'<button class="btn sm ghost" id="ppImp" title="Cria cartões a partir dos contatos 1, 2 e de compras da aba Dados">'+ic('users',15)+'Importar '+imp.length+' do cadastro</button>':'')+
        '<button class="btn sm gold" id="ppAdd">'+ic('plus',15)+'Adicionar pessoa</button></div></div>'+
      '<div class="pp-cov"><b>Papéis mapeados:</b>'+cob+'</div>'+
      '<div class="pp-leg"><b>Relação com a Alta (anel da foto):</b>'+RELS.map(function(r){return '<span><i style="background:'+r[1]+'"></i>'+r[0]+'</span>';}).join('')+'</div>'+corpo+
      (integ?'':'<p class="muted" style="font-size:12px;margin:12px 0 0">Os dois primeiros da lista são os contatos principais do cadastro (o dash CRIA lê de lá). Telefones daqui aparecem no botão WhatsApp e no convite tá-on.</p>')+'</div>';
    hydrate(box);
    box.querySelectorAll('[data-stop]').forEach(function(a){a.onclick=function(e){e.stopPropagation();};});
    box.querySelectorAll('[data-pe]').forEach(function(el){el.onclick=function(){st.edit=Object.assign({},porId(el.dataset.pe));vPessoas(c);};el.onkeydown=function(e){if(e.key==='Enter')el.onclick();};});
    box.querySelectorAll('.seg [data-v]').forEach(function(b){b.onclick=function(){st.view=b.dataset.v;vPessoas(c);};});
    $('ppAdd').onclick=function(){st.edit={id:novoIdP(),nome:'',cargo:'',papeis:[],rel:'Sem contato',tel:'',email:'',li:'',pai:'',novo:true};vPessoas(c);};
    if($('ppImp'))$('ppImp').onclick=function(){this.disabled=true;salvar(L.concat(imp),{},imp.length+' pessoa'+(imp.length>1?'s':'')+' importada'+(imp.length>1?'s':'')+' do cadastro.');};
    function formulario(){
      var e=st.edit,ruim=desc(e.id),pa=papeisDe(e),fotoNova;
      var outros=L.filter(function(p){return p.id!==e.id&&!ruim[p.id];});
      box.innerHTML='<div class="card pp-form"><div class="ch"><h2>'+(e.novo?'Nova pessoa':'Editar '+esc(e.nome))+'</h2></div>'+
        '<div class="pp-ftop">'+(integ?'<label class="pp-foto" title="Trocar foto">'+avatar(e,84)+'<input type="file" accept="image/*" hidden id="ppF"><span>trocar foto</span></label>':'')+
        '<div class="kv" style="flex:1"><div class="field"><label>Nome</label><input id="ppNome" value="'+esc(e.nome)+'"></div><div class="field"><label>Cargo / função</label><input id="ppCargo" value="'+esc(e.cargo)+'" placeholder="Ex.: Proprietário, Gerente, Veterinário"></div>'+
        '<div class="field"><label>Telefone / WhatsApp</label><input id="ppTel" inputmode="tel" value="'+esc(e.tel)+'"></div><div class="field"><label>E-mail</label><input id="ppEmail" type="email" value="'+esc(e.email)+'"></div>'+
        '<div class="field"><label>LinkedIn</label><input id="ppLi" value="'+esc(e.li)+'" placeholder="linkedin.com/in/…"></div>'+
        '<div class="field"><label>Reporta a</label><select id="ppPai"><option value="">— ninguém (topo do organograma)</option>'+outros.map(function(p){return '<option value="'+esc(p.id)+'"'+(p.id===e.pai?' selected':'')+'>'+esc(p.nome)+'</option>';}).join('')+'</select></div></div></div>'+
        '<div class="field"><label>Papel na decisão <span class="muted" style="font-weight:400">(pode marcar mais de um; o primeiro é o principal)</span></label><div class="pp-pap">'+PAPEIS.map(function(x){var i=pa.indexOf(x[0]);
          return '<button type="button" data-pp="'+x[0]+'" class="'+(i>=0?'on':'')+'" style="--c:'+x[1]+'" title="'+esc(x[2])+'"><span class="pn">'+(i===0?'★ ':'')+x[0]+'</span><small>'+esc(x[2])+'</small></button>';}).join('')+'</div></div>'+
        '<div class="field"><label>Relação com a Alta</label><div class="pp-rel">'+RELS.map(function(r){return '<button type="button" data-pr="'+r[0]+'" class="'+((e.rel||'Sem contato')===r[0]?'on':'')+'" style="--c:'+r[1]+'"><i></i>'+r[0]+'</button>';}).join('')+'</div></div>'+
        '<div class="savebar"><button class="btn" id="ppSave">'+ic('check')+'Salvar pessoa</button><button class="btn ghost" id="ppCancel">Cancelar</button>'+(e.novo?'':'<button class="btn danger" id="ppDel" style="margin-left:auto">'+ic('trash',15)+'Remover pessoa</button>')+'<span class="err" id="ppErr" style="margin:0"></span></div></div>';
      hydrate(box);
      box.querySelectorAll('[data-pp]').forEach(function(b){b.onclick=function(){var n=b.dataset.pp,i=pa.indexOf(n);if(i>=0)pa.splice(i,1);else pa.push(n);
        box.querySelectorAll('[data-pp]').forEach(function(x){var j=pa.indexOf(x.dataset.pp);x.classList.toggle('on',j>=0);x.querySelector('.pn').textContent=(j===0?'★ ':'')+x.dataset.pp;});};});
      box.querySelectorAll('[data-pr]').forEach(function(b){b.onclick=function(){e.rel=b.dataset.pr;box.querySelectorAll('[data-pr]').forEach(function(x){x.classList.toggle('on',x===b);});};});
      if($('ppF'))$('ppF').onchange=function(){reduzImagem(this.files[0],160,function(u){fotoNova=u;var a=box.querySelector('.pp-foto .pp-av');a.innerHTML='<img src="'+u+'" alt="">';});};
      $('ppCancel').onclick=function(){st.edit=null;vPessoas(c);};
      if($('ppDel'))$('ppDel').onclick=function(){var b=this;if(b.dataset.ok!=='1'){b.dataset.ok='1';b.innerHTML=ic('trash',15)+'Confirmar: remover '+esc(primeiro(e.nome));return;}
        b.disabled=true;var lst=L.filter(function(p){return p.id!==e.id;}).map(function(p){return p.pai===e.id?Object.assign({},p,{pai:e.pai||''}):p;});var fz={};if(integ&&fotos[e.id])fz[e.id]='';
        salvar(lst,fz,e.nome+' removido(a).').then(function(r){if(!r.ok)b.disabled=false;});};
      $('ppSave').onclick=function(){var b=this,nome=$('ppNome').value.trim();if(!nome){$('ppErr').textContent='Informe o nome.';return;}
        var p={id:e.id,nome:nome,cargo:$('ppCargo').value.trim(),tel:$('ppTel').value.trim(),email:$('ppEmail').value.trim(),li:$('ppLi').value.trim(),pai:$('ppPai').value,papeis:pa.slice(),papel:pa[0]||'',rel:e.rel||'Sem contato'};
        var lst=e.novo?L.concat([p]):L.map(function(q){return q.id===e.id?p:q;});var fz={};if(fotoNova)fz[e.id]=fotoNova;
        b.disabled=true;$('ppErr').textContent='';salvar(lst,fz,e.novo?nome+' incluído(a).':'Pessoa salva.').then(function(r){if(!r.ok)b.disabled=false;});};
      $('ppNome').focus();
    }
  }).catch(function(e){var box=$('ppBox');if(box)box.innerHTML='<div class="card"><div class="err">'+esc(e.message)+'</div></div>';});
}
/* Registrar ação: cada tipo abre os próprios campos (14/12/2026). */
function lerNova(){
  if($('aData'))nova.data=$('aData').value;
  if($('aRes'))nova.resumo=$('aRes').value;
  if($('aPts'))nova.pontos=$('aPts').value;
  var ps=document.querySelectorAll('#novaBox .prow');if(ps.length||$('aNP'))nova.part=Array.prototype.map.call(ps,function(r){return {nome:r.querySelector('[data-pn]').value,funcao:r.querySelector('[data-pf]').value};});
  var os=document.querySelectorAll('#novaBox .orow');if(os.length)nova.outras=Array.prototype.map.call(os,function(r){return {data:r.querySelector('[data-od]').value,txt:r.querySelector('[data-ot]').value};});
}
// Número de participantes e uma linha (nome e função) para cada um. Usado na ficha e na janela da reunião agendada.
function partHtml(){return partCampos(nova.part,'aNP');}
function partLimpa(l){return l.map(function(p){return {nome:p.nome.trim(),funcao:p.funcao.trim()};}).filter(function(p){return p.nome||p.funcao;});}
function partCampos(part,id){var n=part.length;
  return '<div class="field" style="max-width:240px"><label for="'+id+'">Número de participantes</label><select id="'+id+'"><option value="0">—</option>'+Array.from({length:30},function(_,i){return '<option'+(i+1===n?' selected':'')+'>'+(i+1)+'</option>';}).join('')+'</select></div>'+
    '<div>'+part.map(function(p,i){return '<div class="prow"><span class="n">'+(i+1)+'</span><input data-pn placeholder="Nome" value="'+esc(p.nome)+'"><input data-pf placeholder="Função (ex.: Proprietário, Bezerreiro)" value="'+esc(p.funcao)+'"></div>';}).join('')+'</div>';}
function anexoHtml(rot){return '<label class="drop">'+ic('upload')+'<div><b>'+rot+'</b></div><div style="font-size:12.5px">clique para escolher · até 10 MB cada</div><input type="file" id="aFiles" multiple></label><div class="files" id="aList">'+nova.files.map(function(f){return '<span class="att">'+ic('clip',14)+esc(f.name)+'</span>';}).join('')+'</div>';}
function ligarNova(c){
  var D=S.data;
  document.querySelectorAll('#fichaBody [data-tp]').forEach(function(b){b.onclick=function(){lerNova();nova.tipo=b.dataset.tp;
    document.querySelectorAll('#fichaBody [data-tp]').forEach(function(x){x.classList.toggle('on',x===b);});desenha();};});
  function desenha(){
    var t=nova.tipo,h='',data='<div class="field" style="max-width:240px"><label for="aData">Data</label><input type="date" id="aData" value="'+esc(nova.data||today())+'"></div>';
    var salvar='<div class="savebar"><button class="btn gold" id="aSave">'+ic('check')+'Salvar</button><span class="err" id="aErr" style="margin:0"></span></div>';
    if(t==='Visita presencial')h=data+partHtml()+'<div class="field"><label for="aRes">Resumo da visita</label><textarea id="aRes" placeholder="O que foi visto e conversado">'+esc(nova.resumo)+'</textarea></div><div class="field"><label for="aPts">Principais pontos de atenção</label><textarea id="aPts" placeholder="O que precisa de acompanhamento">'+esc(nova.pontos)+'</textarea></div>'+anexoHtml('Anexar fotos ou relatório')+salvar;
    else if(t==='Reunião Alta CRIA tá-on'||t==='Reunião de Apresentação do Programa')h=data+partHtml()+'<div class="field"><label for="aRes">Principais pontos discutidos</label><textarea id="aRes" placeholder="O que foi apresentado e conversado na reunião">'+esc(nova.resumo)+'</textarea></div>'+anexoHtml('Anexar apresentação ou lista de presença')+salvar;
    else if(t==='Relatório individual enviado')h=data+anexoHtml('Anexar o relatório enviado')+salvar;
    else if(t==='Questionário respondido'){var q=(D.questionarios||{})[c.id];
      h='<div class="qinfo">'+(q?'Último questionário respondido em <b>'+fmtD(q)+'</b>.':'Ainda não há resposta deste cliente no controle do questionário online.')+'<div class="muted" style="font-size:12.5px;margin-top:6px">A data vem sozinha do controle de preenchimento do formulário online (planilha Cadastros, aba Respostas_26), pelo código '+esc(c.id)+'. Não precisa registrar.</div></div>';}
    else if(t==='Outras ações'){if(!nova.outras.length)nova.outras=[{data:today(),txt:''}];
      h='<p class="muted" style="margin:0 0 10px;font-size:12.5px">Data e a ação de forma resumida. Pode lançar mais de uma.</p><div id="aOL">'+nova.outras.map(function(o){return '<div class="orow"><input type="date" data-od value="'+esc(o.data||today())+'"><input data-ot placeholder="Ex.: Envio de material sobre colostro" value="'+esc(o.txt)+'"><button class="xbtn" type="button" data-orm title="Remover" aria-label="Remover">'+ic('x',15)+'</button></div>';}).join('')+'</div>'+
        '<button class="btn sm ghost" type="button" id="aOAdd">'+ic('plus',15)+'Adicionar outra ação</button>'+salvar;}
    $('novaBox').innerHTML=h;hydrate($('novaBox'));
    if($('aNP'))$('aNP').onchange=function(){lerNova();var n=+this.value;while(nova.part.length<n)nova.part.push({nome:'',funcao:''});nova.part=nova.part.slice(0,n);desenha();var f=document.querySelectorAll('#novaBox [data-pn]')[nova.part.length-1];if(f&&!f.value)f.focus();};
    if($('aOAdd'))$('aOAdd').onclick=function(){lerNova();nova.outras.push({data:today(),txt:''});desenha();var l=document.querySelectorAll('#novaBox [data-ot]');l[l.length-1].focus();};
    document.querySelectorAll('#novaBox [data-orm]').forEach(function(b,i){b.onclick=function(){lerNova();nova.outras.splice(i,1);desenha();};});
    if($('aFiles'))$('aFiles').onchange=function(){nova.files=Array.prototype.slice.call(this.files);$('aList').innerHTML=nova.files.map(function(f){return '<span class="att">'+ic('clip',14)+esc(f.name)+' · '+(f.size/1048576).toFixed(1).replace('.',',')+' MB</span>';}).join('');};
    if($('aSave'))$('aSave').onclick=salvar_;
  }
  function salvar_(){
    var b=this;lerNova();$('aErr').textContent='';
    var t=nova.tipo,pedidos=[];
    if(t==='Outras ações'){
      var ok=nova.outras.filter(function(o){return o.txt.trim();});
      if(!ok.length){$('aErr').textContent='Escreva ao menos uma ação.';return;}
      if(ok.some(function(o){return !o.data;})){$('aErr').textContent='Informe a data de cada ação.';return;}
      pedidos=ok.map(function(o){return {clienteId:c.id,tipo:t,data:o.data,resumo:o.txt.trim()};});
    } else {
      if(!nova.data){$('aErr').textContent='Informe a data.';return;}
      var big=nova.files.filter(function(f){return f.size>10*1024*1024;});
      if(big.length){$('aErr').textContent='Arquivo acima de 10 MB: '+big[0].name;return;}
      var part=partLimpa(nova.part);
      var a={clienteId:c.id,tipo:t,data:nova.data,participantes:part,resumo:(nova.resumo||'').trim()};
      if(t==='Visita presencial'&&nova.pontos.trim())a.detalhes={pontos:nova.pontos.trim()};
      if(nova.part.length)a.detalhes=Object.assign(a.detalhes||{},{nPart:nova.part.length});
      if(t!=='Visita presencial'&&!/^Reunião/.test(t))a.resumo='';
      pedidos=[a];
    }
    b.disabled=true;b.innerHTML=nova.files.length?'Enviando anexos…':'Salvando…';
    var anexos=[],salvas=[];
    nova.files.reduce(function(p,f){return p.then(function(){return readB64(f).then(function(b64){
      return call('upload_anexo',{clienteId:c.id,nome:f.name,mime:f.type,base64:b64}).then(function(d){if(!d.ok)throw new Error(d.error);anexos.push(d.anexo);});});});},Promise.resolve())
    .then(function(){if(pedidos.length===1)pedidos[0].anexos=anexos;
      return pedidos.reduce(function(p,a){return p.then(function(){return call('add_acao',{acao:a}).then(function(d){if(!d.ok)throw new Error(d.error);salvas.push(d.acao);});});},Promise.resolve());})
    .then(function(){salvas.forEach(function(a){D.acoes.push(a);});index();toast(salvas.length>1?salvas.length+' ações registradas.':'Ação registrada.');S.ftab='tl';nova={tipo:null,files:[],part:[],outras:[],data:'',resumo:'',pontos:''};openFicha(c.id);render();})
    .catch(function(e){if(salvas.length){salvas.forEach(function(a){D.acoes.push(a);});index();}b.disabled=false;b.innerHTML=ic('check')+'Salvar';$('aErr').textContent=(e.message||'Erro ao salvar.')+(salvas.length?' ('+salvas.length+' já salva'+(salvas.length>1?'s':'')+')':'');});
  }
  desenha();
}
function closeFicha(){$('ficha').classList.add('hidden');document.body.style.overflow='';S._fid=null;document.querySelectorAll('.ovl').forEach(function(o){o.remove();});}
function readB64(f){return new Promise(function(res,rej){var r=new FileReader();r.onload=function(){res(String(r.result).split(',')[1]);};r.onerror=rej;r.readAsDataURL(f);});}
