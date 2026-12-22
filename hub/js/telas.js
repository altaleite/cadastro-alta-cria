/* Alta CRIA Hub — Clientes e Painel. Arquivo do hub/index.html dividido em 22/12/2026 (auditoria do bioma).
 * Os arquivos de hub/js/ carregam em ordem e dividem as mesmas variáveis (S, call, render...); o que roda ao abrir
 * fica em inicio.js, que carrega por último. */
'use strict';


/* ---------- Meu dia ---------- */
function ativosDe(list){return list.filter(function(c){return c.status!=='saida'&&c.status!=='excluido'&&c.status!=='prospecto'&&c.status!=='sem_interesse';});}
// Lista de técnicos que aparecem no filtro (quem tem cliente no Hub).
function tecnicosDosClientes(){var m={};S.data.clientes.forEach(function(c){if(c.tecnico)m[c.tecnico]=c.tecnicoEmail||m[c.tecnico]||'';});return Object.keys(m).sort(function(a,b){return a.localeCompare(b);});}
function filtroTecHtml(id,val,rotTodos){return '<select id="'+id+'" style="width:auto;min-width:200px">'+'<option value="">'+esc(rotTodos||'Todos os técnicos')+'</option>'+tecnicosDosClientes().map(function(t){return '<option'+(t===val?' selected':'')+'>'+esc(t)+'</option>';}).join('')+'</select>';}
function vDia(){
  var me=S.session.email, D=S.data, ano=S.ano;
  // Hub aberto (21/12/2026): todos veem o programa todo e filtram por técnico; quem não é Rafael/Ana abre na própria carteira.
  if(S.diaTec==null)S.diaTec=tecInicial();
  var ft=S.diaTec||'', eu=meuTec(), mine=!!ft&&ft===eu, todos=!mine;
  var meus=ativosDe(D.clientes).filter(function(c){return !ft||c.tecnico===ft;});
  var ids={};meus.forEach(function(c){ids[c.id]=1;});
  var semContato=meus.filter(function(c){return daysSince(ultima(c))>90;});
  var doMeus=[],vistos={};meus.forEach(function(c){(D.acoesPor[c.id]||[]).forEach(function(a){if(!vistos[a.id]){vistos[a.id]=1;doMeus.push(a);}});});
  var minhas=doMeus.filter(function(a){return String(a.data).slice(0,4)===ano;});
  var integ=S.prog==='integra';
  var reun=minhas.filter(function(a){return integ?/^Visita/.test(a.tipo):a.tipo.indexOf('Reunião')===0;}).length;
  var cob=meus.filter(function(c){return nAno(c,ano)>0;}).length;
  meus.sort(function(a,b){return daysSince(ultima(b))-daysSince(ultima(a));});
  var recentes=doMeus.slice().sort(function(a,b){return (b.criadoEm||'').localeCompare(a.criadoEm||'');}).slice(0,7);
  var dt=new Date().toLocaleDateString('pt-BR',{weekday:'long',day:'numeric',month:'long'});dt=dt.charAt(0).toUpperCase()+dt.slice(1);
  var quem=mine?'Você':(ft?'A carteira de '+esc(primeiro(ft)):'O programa');
  var resumo=meus.length?(semContato.length?quem+' tem <b>'+semContato.length+'</b> cliente'+(semContato.length>1?'s':'')+' sem contato há mais de 90 dias.'+(todos?'':' Que tal começar por eles?'):(todos?quem+' está com todos os clientes com contato nos últimos 90 dias.':'Todos os seus clientes tiveram contato nos últimos 90 dias. Bom trabalho!')):(ft||S.session.todos?'Nenhum cliente ativo nesta seleção.':'Nenhum cliente está ligado a você ainda. Escolha um técnico no filtro para ver a carteira dele.');
  $('view').innerHTML=
    '<div class="hero"><div class="dia"></div><div class="dia b"></div><small>'+esc(dt)+'</small><h1>'+saud()+', '+esc(primeiro(S.session.nome))+'</h1><p>'+resumo+'</p>'+
      '<div class="act"><button class="btn gold" id="qNova">'+ic('plus')+'Registrar ação</button><button class="btn ghost" style="background:rgba(255,255,255,.1);color:#fff;border-color:rgba(255,255,255,.25)" id="qCli">'+ic('users')+'Ver clientes</button>'+
        filtroTecHtml('dTec',ft,'Todos os técnicos')+'</div></div>'+
    '<div class="kpis">'+
      kpi('users','var(--navy)','var(--navy-50)',meus.length,todos?'Clientes':'Meus clientes','ativos no programa')+
      kpi('trend','var(--s3)','#E3F4F1',minhas.length,'Ações em '+ano,'nos clientes '+(todos&&!ft?'do programa':'da carteira'))+
      (integ?kpi('pin','var(--gold-600)','var(--gold-50)',reun,'Visitas em '+ano,'visitas presenciais'):kpi('meet','var(--gold-600)','var(--gold-50)',reun,'Reuniões em '+ano,'reuniões tá-on'))+
      kpi('alert','var(--bad)','var(--bad-50)',semContato.length,'Sem contato','há mais de 90 dias')+'</div>'+
    '<div class="grid g2">'+
      '<div class="card"><div class="ch"><h2>Prioridades</h2><span class="sub">quem está há mais tempo sem registro</span><div class="r"><span class="pill">'+cob+' de '+meus.length+' com ação em '+ano+'</span></div></div>'+
        (meus.length?'<ul class="prio">'+meus.slice(0,8).map(function(c){var d=daysSince(ultima(c));
          return '<li data-id="'+esc(c.id)+'">'+avCli(c)+'<div class="meta"><b>'+esc(c.fazenda||c.cliente)+'</b><span>'+esc(cidUf(c))+(todos&&!ft&&c.tecnico?' · '+esc(primeiro(c.tecnico)):'')+' · '+(ultima(c)?'último registro '+esc(rel(ultima(c))):'nenhum registro ainda')+'</span></div>'+
          (d>90?'<span class="pill bad">'+(d===Infinity?'nunca':d+'d')+'</span>':d>60?'<span class="pill warn">'+d+'d</span>':'<span class="pill ok">'+d+'d</span>')+btnRapida(c)+'</li>';}).join('')+'</ul>'
          :'<div class="empty"><div class="ic">'+ic('users')+'</div>Quando um cliente tiver você como técnico responsável, ele aparece aqui.</div>')+'</div>'+
      '<div class="card"><div class="ch"><h2>Últimas ações</h2></div>'+
        (recentes.length?'<ul class="feed">'+recentes.map(function(a){var c=D.byId[a.clienteId]||D.byId[(D.par||{})[a.clienteId]]||{};if(!D.byId[a.clienteId]&&c.id)a=Object.assign({},a,{clienteId:c.id});
          return '<li data-id="'+esc(a.clienteId)+'" style="cursor:pointer"><span class="dot" style="background:'+tCor(a.tipo)+'">'+ic(tIc(a.tipo),16)+'</span><div class="meta"><b>'+esc(curto(a.tipo))+'</b> · '+esc(c.fazenda||c.cliente||'')+'<span>'+esc(primeiro(a.autorNome))+' · '+fmtD(a.data)+'</span></div></li>';}).join('')+'</ul>'
          :'<div class="empty"><div class="ic">'+ic('clock')+'</div>As ações registradas aparecem aqui.</div>')+'</div>'+
    '</div>'+
    (meus.length?'<div class="card"><div class="ch"><h2>'+(todos?(ft?'Clientes de '+esc(ft):'Clientes do programa'):'Meus clientes')+'</h2><span class="sub">'+meus.length+' clientes</span></div>'+tblCli(meus)+'</div>':'');
  $('qNova').onclick=function(e){e.stopPropagation();abrirRapida('',this);};
  $('qCli').onclick=function(){go('clientes');};
  if($('dTec'))$('dTec').onchange=function(){S.diaTec=this.value;vDia();hydrate($('view'));};
  bindRows($('view'));
}

/* ---------- Clientes ---------- */
/* Filtros em cascata (Fael, 22/12/2026): Regional, Distrital e Técnico só oferecem o que existe com os outros filtros
 * já escolhidos. O valor escolhido nunca sai sozinho da lista: se a situação mudar e não sobrar ninguém, ele continua à vista. */
var SEM_CAD='-';
function chaveCad(v){return nrm(v)||SEM_CAD;}
function distritalDe(c){return String(c.distrital||dadosDe(c).distrital||'').trim();}
var FIL_CLI=[
  {k:'reg',id:'fReg',todos:'Todas as regionais',sem:'Sem regional no cadastro',val:function(c){return String(c.regional||'').trim();},rot:String},
  {k:'dist',id:'fDist',todos:'Todos os distritais',sem:'Sem distrital no cadastro',val:distritalDe,rot:function(v){return nomeProprio(v);}},
  {k:'tec',id:'fTec',todos:'Todos os técnicos',sem:'Sem técnico no cadastro',val:function(c){return String(c.tecnico||'').trim();},rot:String}];
function opcoesFiltro(L,F){var o={};L.forEach(function(c){var v=F.val(c),k=chaveCad(v);if(!o[k])o[k]=k===SEM_CAD?F.sem:F.rot(v);});return o;}
function selectCascata(F,ops,todas,atual){
  if(atual&&!ops[atual])ops[atual]=todas[atual]||atual;
  return '<option value="">'+esc(F.todos)+'</option>'+Object.keys(ops).sort(function(a,b){return (a===SEM_CAD?1:0)-(b===SEM_CAD?1:0)||ops[a].localeCompare(ops[b],'pt-BR');})
    .map(function(k){return '<option value="'+esc(k)+'"'+(k===atual?' selected':'')+'>'+esc(ops[k])+'</option>';}).join('');}
function vClientes(){
  var D=S.data,f=S.fil;if(!f.tecIni){f.tecIni=1;f.tec=tecInicial();}
  if(f.tec)f.tec=chaveCad(f.tec);
  // Filtro que não existe no programa aberto (ao trocar CRIA/Integra) é solto, para não esconder clientes sem aviso.
  var base=D.clientes.filter(function(c){return c.status!=='excluido';}),todas={};
  FIL_CLI.forEach(function(F){todas[F.k]=opcoesFiltro(base,F);if(f[F.k]&&!todas[F.k][f[F.k]])f[F.k]='';});
  $('view').innerHTML='<div class="ph"><div><h1>Clientes'+(S.prog==='integra'?' Alta Integra':'')+'</h1><p id="cCount"></p></div><div class="act"><span class="muted" style="font-size:12.5px">'+(S.prog==='integra'?'Ficha, logo e stakeholding do Integra são editados só aqui (o dash Alta Integra mostra o que está no Hub).':'Cliente novo entra só pelo formulário (aba Novos).')+'</span></div></div>'+
    '<div class="card"><div class="toolbar"><div class="search">'+ic('search')+'<input id="fQ" placeholder="Buscar fazenda, titular, cidade ou código" value="'+esc(f.q)+'"></div>'+
    FIL_CLI.map(function(F){return '<select id="'+F.id+'" aria-label="'+esc(F.todos)+'"></select>';}).join('')+
    '<select id="fSt" aria-label="Situação">'+(S.prog==='integra'?[['ativo','Ativos'],['saida','Saídas'],['','Todos']]:[['ativo','Ativos'],['candidato','Candidatos'],['saida','Saídas'],['','Todos']]).map(function(o){return '<option value="'+o[0]+'"'+(o[0]===f.status?' selected':'')+'>'+o[1]+'</option>';}).join('')+'</select>'+
    '<button class="btn ghost sm" id="fLimpa">Limpar filtros</button></div><div id="cList"></div></div>';
  // Clientes que passam na situação e nos filtros, menos o filtro "fora" (para montar as opções dele).
  function passam(fora){return base.filter(function(c){return (!f.status||c.status===f.status)&&
    FIL_CLI.every(function(F){return F.k===fora||!f[F.k]||chaveCad(F.val(c))===f[F.k];});});}
  function lista(){
    var q=f.q.toLowerCase();
    var list=passam('').filter(function(c){return !q||[c.cliente,c.fazenda,c.municipio,c.id,c.contato1].join(' ').toLowerCase().indexOf(q)>=0;})
      .sort(function(a,b){return (a.fazenda||a.cliente).localeCompare(b.fazenda||b.cliente);});
    $('cCount').textContent=list.length+' cliente'+(list.length===1?'':'s')+(f.status==='ativo'?(list.length===1?' ativo':' ativos'):'');
    $('cList').innerHTML=tblCli(list);bindRows($('cList'));
    $('fLimpa').classList.toggle('hidden',!(f.q||f.reg||f.dist||f.tec));
  }
  function filtros(){FIL_CLI.forEach(function(F){$(F.id).innerHTML=selectCascata(F,opcoesFiltro(passam(F.k),F),todas[F.k],f[F.k]);});lista();}
  $('fQ').oninput=function(){f.q=this.value;lista();};
  FIL_CLI.forEach(function(F){$(F.id).onchange=function(){f[F.k]=this.value;filtros();};});
  $('fSt').onchange=function(){f.status=this.value;filtros();};
  $('fLimpa').onclick=function(){f.q=f.reg=f.dist=f.tec='';$('fQ').value='';filtros();};
  filtros();
}

/* ---------- Painel ---------- */
var tipEl=$('tip');
function tipOn(e,h){tipEl.innerHTML=h;tipEl.classList.remove('hidden');var x=e.clientX+14,y=e.clientY+14;var w=tipEl.offsetWidth,hh=tipEl.offsetHeight;if(x+w>innerWidth-8)x=e.clientX-w-14;if(y+hh>innerHeight-8)y=e.clientY-hh-14;tipEl.style.left=x+'px';tipEl.style.top=y+'px';}
function tipOff(){tipEl.classList.add('hidden');}
function bindTips(root){root.querySelectorAll('[data-tip]').forEach(function(el){el.onmousemove=function(e){tipOn(e,el.dataset.tip);};el.onmouseleave=tipOff;});}
function vPainel(){
  var D=S.data, ano=S.ano, tipos=D.tipos, integ=S.prog==='integra';
  // Só as ações do programa aberto (cliente que está nos dois vale nos dois), igual ao Meu dia.
  var cliDe=function(a){return D.byId[a.clienteId]||D.byId[(D.par||{})[a.clienteId]]||{};};
  // Encontro principal de cada programa: reunião tá-on no CRIA, visita no Integra.
  var ehEnc=function(a){return integ?/^Visita/.test(a.tipo):a.tipo.indexOf('Reunião')===0;},enc=integ?['visita','visitas']:['reunião','reuniões'],Enc=integ?'Visitas':'Reuniões';
  var anos={};D.acoes.forEach(function(a){anos[String(a.data).slice(0,4)]=1;});Object.assign(anos,anosCarteira());anos[ano]=1;
  var pt=S.painelTec||'',ptEmail='';
  if(pt){D.equipe.forEach(function(e){if(e.nome===pt)ptEmail=String(e.email).toLowerCase();});}
  var doTec=function(a){if(!pt)return true;var c=cliDe(a);return (ptEmail&&String(a.autorEmail).toLowerCase()===ptEmail)||c.tecnico===pt;};
  var acoes=D.acoes.filter(function(a){return String(a.data).slice(0,4)===ano&&cliDe(a).id&&doTec(a);});
  var porTec={};
  acoes.forEach(function(a){var t=a.autorNome||a.autorEmail;porTec[t]=porTec[t]||{tot:0};porTec[t][a.tipo]=(porTec[t][a.tipo]||0)+1;porTec[t].tot++;});
  var meses=['Jan','Fev','Mar','Abr','Mai','Jun','Jul','Ago','Set','Out','Nov','Dez'];
  var reunMes={},maxM=0;acoes.filter(ehEnc).forEach(function(a){var t=a.autorNome||a.autorEmail;reunMes[t]=reunMes[t]||new Array(12).fill(0);var m=Number(String(a.data).slice(5,7))-1;reunMes[t][m]++;if(reunMes[t][m]>maxM)maxM=reunMes[t][m];});
  var ativos=D.clientes.filter(function(c){return c.status==='ativo'&&(!pt||c.tecnico===pt);});
  var cobertos=ativos.filter(function(c){return nAno(c,ano)>0;}).length;
  var pc=ativos.length?cobertos/ativos.length:0;
  var nReun=acoes.filter(ehEnc).length;
  var tecs=Object.keys(porTec).sort(function(a,b){return porTec[b].tot-porTec[a].tot;});
  var max=tecs.length?porTec[tecs[0]].tot:1;
  var legend='<div class="legend">'+tipos.map(function(t,i){return '<span><i style="background:'+tCor(t)+'"></i>'+esc(curto(t))+'</span>';}).join('')+'</div>';
  var bars=tecs.length?'<div class="bars">'+tecs.map(function(t){return '<div class="brow"><div class="lb" title="'+esc(t)+'"><span class="lbf">'+avPessoa(t)+'</span>'+esc(t)+'</div><div class="track" style="width:'+Math.max(4,100*porTec[t].tot/max)+'%">'+
      tipos.filter(function(x){return porTec[t][x];}).map(function(x){var n=porTec[t][x];return '<div class="seg" style="flex:'+n+';background:'+tCor(x)+'" data-tip="<b>'+esc(t)+'</b>'+esc(curto(x))+': '+n+'"></div>';}).join('')+
      '</div><div class="tot">'+porTec[t].tot+'</div></div>';}).join('')+'</div>':'';
  var tabela=tecs.length?'<div class="tblw"><table class="t"><thead><tr><th>Técnico</th>'+tipos.map(function(t){return '<th class="n">'+esc(curto(t))+'</th>';}).join('')+'<th class="n">Total</th></tr></thead><tbody>'+
      tecs.map(function(t){return '<tr><td>'+esc(t)+'</td>'+tipos.map(function(x){return '<td class="n">'+(porTec[t][x]||'')+'</td>';}).join('')+'<td class="n"><b>'+porTec[t].tot+'</b></td></tr>';}).join('')+'</tbody></table></div>':'';
  function heatC(n){if(!n)return 'background:#F3F5F9;color:transparent';var k=n/maxM;var l=[ '#DCE4F4','#AFC2E6','#6F90CF','#2E5EAA','#143C89'][Math.min(4,Math.floor(k*4.999))];return 'background:'+l+';color:'+(k>.45?'#fff':'#0A1E47');}
  var heat=Object.keys(reunMes).length?'<div style="overflow-x:auto"><table class="heat"><thead><tr><th></th>'+meses.map(function(m){return '<th>'+m+'</th>';}).join('')+'<th>Total</th></tr></thead><tbody>'+
      Object.keys(reunMes).sort().map(function(t){var tot=reunMes[t].reduce(function(a,b){return a+b;},0);return '<tr><th class="l"><span class="lbf">'+avPessoa(t)+'</span>'+esc(t)+'</th>'+reunMes[t].map(function(n,i){return '<td style="'+heatC(n)+'" data-tip="<b>'+esc(t)+'</b>'+meses[i]+'/'+ano+': '+n+' '+enc[n===1?0:1]+'">'+(n||'')+'</td>';}).join('')+'<td style="background:#fff;color:var(--ink)">'+tot+'</td></tr>';}).join('')+'</tbody></table></div>':'';
  var none=function(msg){return '<div class="empty"><div class="ic">'+ic('chart')+'</div>'+msg+'</div>';};
  $('view').innerHTML='<div class="ph"><div><h1>Painel '+(integ?'Alta Integra':'Alta CRIA')+'</h1><p>Clientes ativos hoje, movimento e ações de '+ano+(pt?' · '+esc(pt):' · todos os técnicos')+'</p></div><div class="act">'+filtroTecHtml('pTec',pt,'Geral (todos os técnicos)')+'<select id="pAno" style="width:auto">'+Object.keys(anos).sort().reverse().map(function(y){return '<option'+(y===ano?' selected':'')+'>'+y+'</option>';}).join('')+'</select><button class="btn ghost" id="bCsv">'+ic('dl')+'Exportar CSV</button></div></div>'+
    carteiraHtml(ano,pt)+
    '<h2 class="psec">Ações lançadas em '+ano+'</h2>'+
    '<div class="kpis">'+kpi('trend','var(--navy)','var(--navy-50)',acoes.length,'Ações no ano','todos os tipos')+kpi(integ?'pin':'meet','var(--gold-600)','var(--gold-50)',nReun,Enc,integ?'presenciais':'tá-on')+
      kpi('users','var(--s3)','#E3F4F1',tecs.length,'Pessoas lançando','com ao menos uma ação')+
      '<div class="kpi" style="--c:var(--ok);--cb:var(--ok-50)"><div class="h"><span class="ic">'+ic('check',16)+'</span>Cobertura</div><div class="v">'+(cobertos&&pc<.01?'&lt;1':Math.round(pc*100))+'%</div><div class="s">'+cobertos+' de '+ativos.length+' clientes ativos com ação</div><div class="prog"><span style="width:'+Math.round(pc*100)+'%"></span></div></div></div>'+
    lancamentosHtml(ano,pt)+
    '<div class="card"><div class="ch"><h2>Ações por técnico</h2><span class="sub">por tipo de ação</span><div class="r"><div class="seg-toggle"><button data-pv="graf" class="'+(S.ptab==='graf'?'on':'')+'">Gráfico</button><button data-pv="tab" class="'+(S.ptab==='tab'?'on':'')+'">Tabela</button></div></div></div>'+
      (tecs.length?(S.ptab==='graf'?legend+bars:tabela):none('Nenhuma ação lançada em '+ano+'.'))+'</div>'+
    '<div class="card"><div class="ch"><h2>'+Enc+' por técnico e mês</h2><span class="sub">quanto mais escuro, mais '+enc[1]+'</span></div>'+(heat||none('Nenhuma '+enc[0]+' lançada em '+ano+'.'))+'</div>';
  $('pAno').onchange=function(){S.ano=this.value;vPainel();hydrate($('view'));};
  $('pTec').onchange=function(){S.painelTec=this.value;vPainel();hydrate($('view'));};
  document.querySelectorAll('[data-pv]').forEach(function(b){b.onclick=function(){S.ptab=b.dataset.pv;vPainel();hydrate($('view'));};});
  bindTips($('view'));bindCarteira($('view'));
  $('bCsv').onclick=function(){
    var cols=['data','tipo','clienteId','cliente','fazenda','tecnicoResponsavel','autorNome','participantes','resumo','pontosDeAtencao','lancadoEm','em2Toques'];
    var rows=acoes.map(function(a){var c=cliDe(a);return [a.data,a.tipo,a.clienteId,c.cliente,c.fazenda,c.tecnico,a.autorNome,partTexto(a.participantes),a.resumo,detalhes(a).pontos||'',a.criadoEm,detalhes(a).via==='rapida'?'SIM':''];});
    var csv=[cols].concat(rows).map(function(r){return r.map(function(v){v=String(v==null?'':v);return /[";\n]/.test(v)?'"'+v.replace(/"/g,'""')+'"':v;}).join(';');}).join('\n');
    var a=document.createElement('a');a.href=URL.createObjectURL(new Blob(['﻿'+csv],{type:'text/csv'}));a.download='acoes_alta_'+(integ?'integra_':'cria_')+ano+'.csv';a.click();
  };
}
