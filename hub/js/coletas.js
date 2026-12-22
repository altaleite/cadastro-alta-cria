/* Alta CRIA Hub — coletas de dados do Alta CRIA (Fael, 22/12/2026).
 * Rafael e Ana criam a coleta (nome e data) quando ela for definida; os técnicos marcam quem enviou, aqui ou na ficha.
 * As três de 2026 vieram do cadastro antigo e ficam como histórico. Nada aparece como pendente antes da data da coleta. */
'use strict';
var COLETAS_26=[{id:'coletaJan',nome:'Coleta jan/26',antiga:1},{id:'coletaAbr',nome:'Coleta abr/26',antiga:1},{id:'coletaSet',nome:'Coleta set/26',antiga:1}];
var CSIT={ok:['Recebida','ok'],falta:['Pendente','warn'],na:['Não se aplica','off'],aguarda:['Ainda não começou','off'],'':['Sem informação','off']};
function coletasNovas(){return (S.data.coletas||[]).slice().sort(function(a,b){return a.data.localeCompare(b.data)||a.nome.localeCompare(b.nome);});}
function coletasTodas(){return COLETAS_26.concat(coletasNovas());}
function anoColeta(k){return k.antiga?'2026':String(k.data).slice(0,4);}
function comecou(k){return k.antiga||k.data<=today();}
function isoDe(s){var m=String(s||'').match(/^(\d{2})\/(\d{2})\/(\d{4})/);return m?m[3]+'-'+m[2]+'-'+m[1]:String(s||'').slice(0,10);}
function marcaDe(c,k){return (dadosDe(c).coletas||{})[k.id]||null;}
function sitColeta(c,k){
  var m=marcaDe(c,k);if(m&&CSIT[m.s])return m.s;
  if(k.antiga){var v=nrm(dadosDe(c)[k.id]);if(!v)return '';if(v==='NAO SE APLICA')return 'na';return v==='OK'||v==='SIM'||v==='ENVIADO'?'ok':'falta';}
  if(!comecou(k))return 'aguarda';
  var e=isoDe(c.entrada);return e&&e>k.data?'na':'falta'; // entrou no programa depois da coleta
}
function marcarColeta(c,k,s,depois){
  return call('marcar_coleta',{clienteId:c.id,coletaId:k.id,situacao:s}).then(function(d){
    if(!d.ok){toast('Não salvou: '+(d.message||d.error),'alert');if(depois)depois(false);return;}
    c.dados=d.dados;if(depois)depois(true);});}
function botoesSit(c,k){var s=sitColeta(c,k);
  return '<div class="seg-toggle" role="group" aria-label="'+esc(k.nome)+'">'+[['ok','Recebida'],['falta','Pendente'],['na','Não se aplica']].map(function(o){
    return '<button type="button" data-cm="'+o[0]+'" data-cc="'+esc(c.id)+'" data-ck="'+esc(k.id)+'" aria-pressed="'+(s===o[0])+'" class="'+(s===o[0]?'on '+o[0]:'')+'">'+o[1]+'</button>';}).join('')+'</div>';}
function quemMarcou(c,k){var m=marcaDe(c,k);if(m)return 'marcado por '+esc(primeiro(m.por))+' em '+fmtD(m.em);
  if(k.antiga)return sitColeta(c,k)?'do cadastro de 30/11/2026':'';
  return sitColeta(c,k)==='na'?'entrou depois da coleta':'';}
function bindMarcas(root,depois){root.querySelectorAll('[data-cm]').forEach(function(b){b.onclick=function(e){e.stopPropagation();
  var c=S.data.byId[b.dataset.cc],k=coletasTodas().filter(function(x){return x.id===b.dataset.ck;})[0];if(!c||!k||b.classList.contains('on'))return;
  var g=b.parentNode.querySelectorAll('button');g.forEach(function(x){x.disabled=true;});
  marcarColeta(c,k,b.dataset.cm,function(ok){g.forEach(function(x){x.disabled=false;});if(ok)depois(c,k);});};});}

/* ---------- aba Coletas ---------- */
function vColetas(){
  var D=S.data,todos=!!S.session.todos,T=coletasTodas(),f=S.cfil;
  if(!f){f=S.cfil=novoCasc({tec:tecInicial(),q:'',sit:'falta',id:''});}
  soltaCasc(f);var ativos=function(){return D.clientes.filter(function(c){return c.status==='ativo';});};
  if(!T.some(function(k){return k.id===f.id;})){var ab=T.filter(comecou);f.id=ab[ab.length-1].id;}
  var k=T.filter(function(x){return x.id===f.id;})[0];
  $('view').innerHTML='<div class="ph"><div><h1>Coletas de dados</h1><p>Quem já enviou os dados em cada coleta do Alta CRIA. Marque quando receber; o Painel acompanha sozinho.</p></div>'+
      (todos?'<div class="act"><button class="btn gold" id="coNova">'+ic('plus')+'Nova coleta</button></div>':'')+'</div><div id="coForm"></div>'+
    '<div class="cocards">'+T.slice().reverse().map(function(x){var A=D.clientes.filter(function(c){return c.status==='ativo';}),ok=0,t=0;A.forEach(function(c){var s=sitColeta(c,x);if(s==='ok'){ok++;t++;}else if(s==='falta')t++;});
      return '<button type="button" class="cocard'+(x.id===k.id?' on':'')+'" data-co="'+esc(x.id)+'"><b>'+esc(x.nome)+'</b><span>'+(x.antiga?'histórico de 2026':fmtD(x.data))+'</span><em>'+(comecou(x)?ok+' de '+t+' recebidas':'ainda não começou')+'</em></button>';}).join('')+'</div>'+
    (coletasNovas().length?'':'<p class="muted pnota" style="margin:0 0 14px">Nenhuma coleta de 2027 criada ainda. '+(todos?'Quando a data for definida, clique em <b>Nova coleta</b>.':'Ela aparece aqui quando a data for definida.')+'</p>')+
    '<div class="card"><div class="ch"><h2>'+esc(k.nome)+'</h2><span class="sub" id="coN"></span>'+(todos&&!k.antiga?'<div class="r"><button class="btn sm ghost" id="coEd">Editar coleta</button></div>':'')+'</div>'+
      '<div class="toolbar"><div class="search">'+ic('search')+'<input id="coQ" placeholder="Buscar fazenda, titular, cidade ou código" value="'+esc(f.q)+'"></div>'+
      '<select id="coS">'+[['falta','Pendentes'],['ok','Recebidas'],['na','Não se aplica'],['','Todas as situações']].map(function(o){return '<option value="'+o[0]+'"'+(o[0]===f.sit?' selected':'')+'>'+o[1]+'</option>';}).join('')+'</select>'+cascataHtml('co')+'</div><div id="coL"></div></div>';
  function lista(){
    var q=nrm(f.q),base=ativos().filter(function(c){return passaCasc(c,f);}),n={ok:0,falta:0};
    base.forEach(function(c){var s=sitColeta(c,k);if(n[s]!=null)n[s]++;});
    $('coN').textContent=comecou(k)?n.ok+' de '+(n.ok+n.falta)+' recebidas'+(temCasc(f)?' · '+textoCasc(f):''):'começa em '+fmtD(k.data);
    var L=base.filter(function(c){var s=sitColeta(c,k);return (!f.sit||s===f.sit||(f.sit==='falta'&&s==='aguarda'))&&(!q||nrm([c.fazenda,c.cliente,c.municipio,c.id].join(' ')).indexOf(q)>=0);})
      .sort(function(a,b){return String(a.fazenda||a.cliente).localeCompare(b.fazenda||b.cliente);});
    $('coL').innerHTML=L.length?'<div class="tblw"><table class="t"><thead><tr><th>Cliente</th><th>Técnico</th><th>Situação</th><th></th></tr></thead><tbody>'+L.map(function(c){
      return '<tr class="click" data-id="'+esc(c.id)+'"><td><div class="cell">'+avCli(c)+'<div><b>'+esc(c.fazenda||c.cliente)+'</b><span>'+esc(subCli(c))+'</span></div></div></td><td>'+tecChip(c.tecnico,c.tecnicoEmail)+'</td><td>'+botoesSit(c,k)+'</td><td class="muted" style="font-size:12px">'+quemMarcou(c,k)+'</td></tr>';}).join('')+'</tbody></table></div>'
      :'<div class="empty"><div class="ic">'+ic('check')+'</div>'+(f.sit==='falta'&&!q?'Nenhuma pendente nesta coleta.':'Nenhum cliente com esse filtro.')+'</div>';
    bindRows($('coL'));bindMarcas($('coL'),function(c){toast((c.fazenda||c.cliente)+': '+CSIT[sitColeta(c,k)][0].toLowerCase()+'.');var y=window.scrollY;vColetas();hydrate($('view'));window.scrollTo(0,y);});
  }
  function form(x){
    x=x||{};
    $('coForm').innerHTML='<div class="card"><div class="ch"><h2>'+(x.id?'Editar coleta':'Nova coleta')+'</h2></div><div class="f2"><div class="field"><label for="coNome">Nome</label><input id="coNome" maxlength="60" placeholder="Ex.: 1ª coleta de 2027" value="'+esc(x.nome)+'"></div><div class="field"><label for="coData">Data da coleta</label><input id="coData" type="date" value="'+esc(x.data)+'"></div></div>'+
      '<p class="muted pnota" style="margin:0 0 12px">Os clientes só aparecem como pendentes a partir dessa data. Quem entrar no programa depois dela fica como "não se aplica".</p>'+
      '<div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap"><button class="btn gold" id="coOk">'+ic('check')+'Salvar coleta</button><button class="btn ghost" id="coNo">Cancelar</button>'+(x.id?'<button class="btn danger" id="coX">Excluir coleta</button>':'')+'<span class="err" id="coErr" style="margin:0"></span></div></div>';
    var grava=function(b,o,msg){b.disabled=true;call('save_coleta',{coleta:o}).then(function(d){b.disabled=false;if(!d.ok){$('coErr').textContent=d.message||d.error;return;}
      D.coletas=(D.coletas||[]).filter(function(z){return z.id!==d.coleta.id;});if(d.coleta.excluido!=='SIM'){D.coletas.push(d.coleta);f.id=d.coleta.id;}
      toast(msg);vColetas();hydrate($('view'));});};
    $('coNo').onclick=function(){$('coForm').innerHTML='';};
    $('coOk').onclick=function(){var o={id:x.id||undefined,nome:$('coNome').value.trim(),data:$('coData').value};
      if(!o.nome||!o.data){$('coErr').textContent='Informe o nome e a data.';return;}grava(this,o,'Coleta salva.');};
    if($('coX'))$('coX').onclick=function(){if(this.dataset.ok!=='1'){this.dataset.ok='1';this.textContent='Confirmar exclusão';return;}grava(this,{id:x.id,excluido:'SIM'},'Coleta excluída.');};
    $('coNome').focus();window.scrollTo(0,0);
  }
  if($('coNova'))$('coNova').onclick=function(){form();};
  if($('coEd'))$('coEd').onclick=function(){form(k);};
  document.querySelectorAll('[data-co]').forEach(function(b){b.onclick=function(){f.id=b.dataset.co;vColetas();hydrate($('view'));};});
  var pinta=cascata('co',f,ativos,lista,buscaCasc(f,'coQ'));
  $('coQ').oninput=function(){f.q=this.value;pinta.botao();lista();};
  $('coS').onchange=function(){f.sit=this.value;lista();};
  lista();
}

/* ---------- aba Coletas da ficha ---------- */
function fichaColetasHtml(c){
  return '<div class="card"><h2 style="margin-bottom:4px">Coletas de dados</h2><p class="muted" style="margin:0 0 12px">Marque quando a fazenda enviar os dados.</p>'+
    coletasTodas().reverse().map(function(k){return '<div class="colin"><div><b>'+esc(k.nome)+'</b><span>'+[k.antiga?'':(comecou(k)?fmtD(k.data):'começa em '+fmtD(k.data)),quemMarcou(c,k)].filter(Boolean).join(' · ')+'</span></div>'+botoesSit(c,k)+'</div>';}).join('')+'</div>';}
function ligarFichaColetas(c){bindMarcas($('fichaBody'),function(){toast('Salvo.');openFicha(c.id);if(S.tab==='coletas'||S.tab==='painel')render();});}
