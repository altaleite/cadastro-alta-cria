/* Alta CRIA Hub — carteira no Painel: clientes por técnico, onde estão, entradas e saídas, envio de dados
 * (Fael, 22/12/2026). Tudo sai do cadastro que o Hub já tem; nada de estimativa: campo vazio fica fora da conta e é avisado. */
'use strict';

function anoDe(s){var m=String(s||'').match(/\b(20\d{2})\b/);return m?m[1]:'';}
// Mês 0–11 de dd/mm/aaaa ou aaaa-mm-dd; -1 quando o cadastro só tem o ano.
function mesDe(s){s=String(s||'');var m=s.match(/^\d{2}\/(\d{2})\/\d{4}/)||s.match(/^\d{4}-(\d{2})/);return m?Number(m[1])-1:-1;}
function numDe(v){return Number(soDig(v))||0;}
function dadosDe(c){return jsonOu(c.dados,{})||{};}
function somaDe(L,k){return L.reduce(function(t,c){return t+numDe(c[k]);},0);}
function pctTx(n,t){return t?(100*n/t).toFixed(1).replace('.',',')+'%':'—';}
// Clientes ativos nos dois programas (id do CRIA e id do Integra), pela mesma ligação usada na ficha.
function ativosNosDois(){var D=S.data,at={},o={};
  D.clientesCria.concat(D.clientesInt).forEach(function(c){if(c.status==='ativo')at[c.id]=1;});
  Object.keys(D.pares||{}).forEach(function(i){var c=D.pares[i];if(at[i]&&at[c]){o[i]=1;o[c]=1;}});return o;}

function carteira(ano,pf){
  var D=S.data,pt=nomeCasc(pf,'tec'),integ=S.prog==='integra',dois=ativosNosDois();
  // Distrital e regional valem para a página toda (inclusive totais e %); técnico escolhe a carteira dentro disso.
  var lug=function(c){return passaLugar(c,pf);},tod=D.clientes.filter(function(c){return c.status!=='excluido'&&lug(c);});
  var doPt=function(c){return passaCasc(c,pf);};
  var k={integ:integ,ano:ano,pt:pt,dois:dois,
    ativosTodos:tod.filter(function(c){return c.status==='ativo';}),
    saidasTodos:tod.filter(function(c){return c.status==='saida'&&anoDe(c.saidaEm)===ano;}),
    // O cadastro do Integra não guarda a data de entrada: lá só dá para mostrar as saídas.
    entradasTodos:integ?[]:tod.filter(function(c){return (c.status==='ativo'||c.status==='saida')&&anoDe(c.entrada)===ano;}),
    prospTodos:integ?tod.filter(function(c){return c.status==='prospecto';}):D.prospectos.filter(function(p){return (p.status==='aberto'||p.status==='formulario')&&lug(p);})};
  k.ativos=k.ativosTodos.filter(doPt);k.saidas=k.saidasTodos.filter(doPt);k.entradas=k.entradasTodos.filter(doPt);k.prosp=k.prospTodos.filter(doPt);
  return k;
}
// Quem aparece no Painel do ano, sem filtro: é daí que saem as opções dos filtros.
function universoPainel(ano){var k=carteira(ano,novoCasc());return k.ativosTodos.concat(k.saidasTodos,k.entradasTodos,k.prospTodos);}
// Anos com entrada ou saída, para o seletor de ano (as saídas começam em 2024).
function anosCarteira(){var o={};S.data.clientes.forEach(function(c){if(c.status==='excluido')return;[c.saidaEm,S.prog==='integra'?'':c.entrada].forEach(function(d){var a=anoDe(d);if(a>='2024')o[a]=1;});});if(S.prog!=='integra')coletasNovas().forEach(function(k){o[anoColeta(k)]=1;});return o;}

function carteiraKpis(k){
  var A=k.ativos,nd=A.filter(function(c){return k.dois[c.id];}).length,vac=somaDe(A,'vacasLact'),semV=A.filter(function(c){return !numDe(c.vacasLact);}).length;
  var form=k.integ?0:k.prosp.filter(function(p){return p.status==='formulario';}).length;
  return '<div class="kpis">'+
    kpi('users','var(--navy)','var(--navy-50)',A.length,'Clientes ativos',nd+' também no '+(k.integ?'Alta CRIA':'Alta Integra'))+
    kpi('db','var(--s3)','#E3F4F1',vac.toLocaleString('pt-BR'),'Vacas em lactação',k.integ?(semV?semV+' cliente'+(semV===1?'':'s')+' sem esse número':'todos com o número'):somaDe(A,'leiteDia').toLocaleString('pt-BR')+' kg de leite/dia')+
    (k.integ?kpi('archive','var(--bad)','var(--bad-50)',k.saidas.length,'Saíram em '+k.ano,'do Alta Integra')
      :kpi('trend','var(--ok)','var(--ok-50)',k.entradas.length,'Entraram em '+k.ano,k.saidas.length+(k.saidas.length===1?' saiu':' saíram')+' no mesmo ano'))+
    kpi('target','var(--gold-600)','var(--gold-50)',k.prosp.length,'Prospectos',k.integ?'em conversa':(form?form+' com formulário enviado':'em conversa'))+'</div>';
}

/* ---------- clientes por técnico ---------- */
function porTecnicoHtml(k){
  if(k.pt)return '<div class="card"><div class="ch"><h2>Clientes de '+esc(k.pt)+'</h2><span class="sub">'+k.ativos.length+' ativos</span></div>'+
    tblCli(k.ativos.slice().sort(function(a,b){return String(a.fazenda||a.cliente).localeCompare(b.fazenda||b.cliente);}))+'</div>';
  var T={},linha=function(n){n=n||'';return T[n]=T[n]||{nome:n,email:'',cli:[],ent:0,sai:0,pro:0};};
  k.ativosTodos.forEach(function(c){var t=linha(c.tecnico);t.cli.push(c);t.email=t.email||c.tecnicoEmail||'';});
  k.entradasTodos.forEach(function(c){linha(c.tecnico).ent++;});
  k.saidasTodos.forEach(function(c){linha(c.tecnico).sai++;});
  if(k.integ)k.prospTodos.forEach(function(c){linha(c.tecnico).pro++;});
  var L=Object.keys(T).map(function(n){return T[n];}).sort(function(a,b){return (a.nome?0:1)-(b.nome?0:1)||b.cli.length-a.cli.length||a.nome.localeCompare(b.nome);});
  var tot=k.ativosTodos.length,max=L.reduce(function(m,t){return Math.max(m,t.cli.length);},1);
  var cols=[['% do total',function(l){return pctTx(l.cli.length,tot);}],
    [k.integ?'Também no CRIA':'Também no Integra',function(l){return l.cli.filter(function(c){return k.dois[c.id];}).length;}]];
  if(!k.integ)cols.push(['VIP',function(l){return l.cli.filter(function(c){return c.vip==='SIM';}).length;}]);
  cols.push(['Vacas em lactação',function(l){return somaDe(l.cli,'vacasLact').toLocaleString('pt-BR');}]);
  if(!k.integ)cols.push(['Leite/dia (kg)',function(l){return somaDe(l.cli,'leiteDia').toLocaleString('pt-BR');}],['Entraram em '+k.ano,function(l){return l.ent;}]);
  cols.push(['Saíram em '+k.ano,function(l){return l.sai;}]);
  if(k.integ)cols.push(['Prospectos',function(l){return l.pro;}]);
  cols.push(['Com ação em '+k.ano,function(l){return l.cli.filter(function(c){return nAno(c,k.ano)>0;}).length;}]);
  var cel=function(v){return '<td class="n">'+(v===0?'<span class="muted">0</span>':v)+'</td>';};
  var geral={cli:k.ativosTodos,ent:k.entradasTodos.length,sai:k.saidasTodos.length,pro:k.prospTodos.length};
  var nt=L.filter(function(l){return l.nome&&l.cli.length;}).length;
  return '<div class="card"><div class="ch"><h2>Clientes por técnico</h2><span class="sub">'+tot+' ativos com '+nt+' técnicos · clique no técnico para ver os clientes dele</span></div>'+
    '<div class="tblw"><table class="t pcart"><thead><tr><th>Técnico</th><th>Clientes ativos</th>'+cols.map(function(c){return '<th class="n">'+esc(c[0])+'</th>';}).join('')+'</tr></thead><tbody>'+
    L.map(function(l){return '<tr'+(l.nome?' class="click" tabindex="0" data-ptec="'+esc(l.nome)+'"':'')+'><td>'+(l.nome?'<span class="tec"><i>'+avPessoa(l.nome,l.email)+'</i>'+esc(l.nome)+'</span>':'<span class="muted">Sem técnico no cadastro</span>')+'</td>'+
      '<td><div class="pbar"><b>'+l.cli.length+'</b><span><i style="width:'+(100*l.cli.length/max)+'%"></i></span></div></td>'+cols.map(function(c){return cel(c[1](l));}).join('')+'</tr>';}).join('')+
    '</tbody><tfoot><tr><td>Total</td><td><b>'+tot+'</b></td>'+cols.map(function(c){return '<td class="n">'+c[1](geral)+'</td>';}).join('')+'</tr></tfoot></table></div></div>';
}

/* ---------- onde estão os clientes ---------- */
var ONDE=[['distrital','Distrital'],['regional','Regional'],['estado','UF']];
function nomeProprio(s){return String(s).toLowerCase().replace(/(^|\s)(\S)/g,function(m,a,b){return a+b.toUpperCase();}).replace(/ (De|Da|Do|Dos|Das|E)(?= )/g,function(m){return m.toLowerCase();});}
function ondeHtml(k){
  var g=S.pOnde||'distrital',m={};
  k.ativos.forEach(function(c){var v=String((g==='distrital'?(c.distrital||dadosDe(c).distrital):c[g])||'').trim();m[v]=(m[v]||0)+1;});
  var L=Object.keys(m).sort(function(a,b){return (a?0:1)-(b?0:1)||m[b]-m[a]||a.localeCompare(b);}),max=L.reduce(function(x,v){return Math.max(x,m[v]);},1),N=10,ver=S.pOndeTudo?L:L.slice(0,N);
  return '<div class="card"><div class="ch"><h2>Onde estão os clientes</h2><span class="sub">'+k.ativos.length+' ativos</span><div class="r"><div class="seg-toggle">'+ONDE.map(function(o){return '<button data-po="'+o[0]+'" class="'+(g===o[0]?'on':'')+'">'+o[1]+'</button>';}).join('')+'</div></div></div>'+
    (L.length?'<div class="bars onde">'+ver.map(function(v){var n=v?(g==='distrital'?nomeProprio(v):v):'Sem '+ONDE.filter(function(o){return o[0]===g;})[0][1].toLowerCase()+' no cadastro';
      return '<div class="brow"><div class="lb" title="'+esc(n)+'">'+esc(n)+'</div><div class="track"><div class="pb1" style="width:'+(100*m[v]/max)+'%" data-tip="<b>'+esc(esc(n))+'</b>'+m[v]+' cliente'+(m[v]===1?'':'s')+' ('+pctTx(m[v],k.ativos.length)+')"></div></div><div class="tot">'+m[v]+'</div></div>';}).join('')+'</div>'+
      (L.length>N?'<button class="linkbtn" id="pOndeMais">'+(S.pOndeTudo?'Mostrar só as '+N+' maiores':'Mostrar todas ('+L.length+')')+'</button>':'')
      :'<div class="empty">Nenhum cliente ativo nesta seleção.</div>')+'</div>';
}

/* ---------- entradas e saídas ---------- */
function movimentoHtml(k){
  var meses=['Jan','Fev','Mar','Abr','Mai','Jun','Jul','Ago','Set','Out','Nov','Dez'],e=new Array(12).fill(0),s=new Array(12).fill(0),semE=0,semS=0;
  k.entradas.forEach(function(c){var i=mesDe(c.entrada);if(i>=0&&i<12)e[i]++;else semE++;});
  k.saidas.forEach(function(c){var i=mesDe(c.saidaEm);if(i>=0&&i<12)s[i]++;else semS++;});
  var max=Math.max.apply(null,e.concat(s,[1])),col=function(n,cor,rot,i){return '<div class="mc" data-tip="<b>'+meses[i]+'/'+k.ano+'</b>'+n+' '+rot+'"><b>'+(n||'')+'</b><i style="height:'+(n?Math.max(3,110*n/max):0)+'px;background:'+cor+'"></i></div>';};
  var CE='var(--s3)',CS='var(--s4)';
  return '<div class="card"><div class="ch"><h2>'+(k.integ?'Saídas':'Entradas e saídas')+' por mês</h2><span class="sub">'+k.ano+'</span></div>'+
    (k.entradas.length||k.saidas.length?
      '<div class="legend">'+(k.integ?'':'<span><i style="background:'+CE+'"></i>Entraram: '+k.entradas.length+'</span>')+'<span><i style="background:'+CS+'"></i>Saíram: '+k.saidas.length+'</span></div>'+
      '<div class="mbars">'+meses.map(function(m,i){return '<div class="mm"><div class="mp">'+(k.integ?'':col(e[i],CE,e[i]===1?'entrou':'entraram',i))+col(s[i],CS,s[i]===1?'saiu':'saíram',i)+'</div><small>'+m+'</small></div>';}).join('')+'</div>'+
      '<p class="muted pnota">'+[k.integ?'O cadastro do Integra não guarda a data de entrada, por isso só aparecem as saídas.':'Entrada conta também quem entrou no ano e já saiu.',
        semE+semS?(semE+semS)+' sem o mês no cadastro (só o ano): conta'+(semE+semS===1?'':'m')+' no total, não no gráfico.':''].filter(Boolean).join(' ')+'</p>'
      :'<div class="empty"><div class="ic">'+ic('chart')+'</div>Nenhuma '+(k.integ?'saída':'entrada ou saída')+' com data em '+k.ano+'.</div>')+'</div>';
}
function saidasHtml(k){
  if(!k.saidas.length)return '';
  var ord=function(c){var m=String(c.saidaEm).match(/^(\d{2})\/(\d{2})\/(\d{4})/);return m?m[3]+m[2]+m[1]:soDig(c.saidaEm);};
  var L=k.saidas.slice().sort(function(a,b){return ord(b).localeCompare(ord(a));});
  return '<div class="card"><div class="ch"><h2>Quem saiu em '+k.ano+'</h2><span class="sub">'+L.length+' cliente'+(L.length===1?'':'s')+'</span></div><div class="tblw" style="max-height:380px"><table class="t"><thead><tr><th>Cliente</th><th>Técnico</th><th>Saída</th><th>Motivo</th></tr></thead><tbody>'+
    L.map(function(c){return '<tr class="click" data-id="'+esc(c.id)+'"><td><div class="cell">'+avCli(c)+'<div><b>'+esc(c.fazenda||c.cliente)+'</b><span>'+esc(subCli(c))+'</span></div></div></td><td>'+tecChip(c.tecnico,c.tecnicoEmail)+'</td><td>'+esc(fmtD(c.saidaEm))+'</td><td style="white-space:normal">'+(c.motivoSaida?esc(c.motivoSaida):'<span class="muted">sem motivo no cadastro</span>')+'</td></tr>';}).join('')+'</tbody></table></div></div>';
}

/* ---------- envio de dados (só Alta CRIA) ----------
 * Coletas do ano escolhido (coletas.js) e, se houver resposta no ano, o questionário online. */
function envioHtml(k){
  if(k.integ)return '';
  var Q=S.data.questionarios||{},doAno=coletasTodas().filter(function(x){return anoColeta(x)===k.ano&&x.tipo!=='questionario';}),C=doAno.filter(comecou),prox=doAno.filter(function(x){return !comecou(x);});
  var quest=function(c){return anoDe(Q[c.id])===k.ano;},temQ=Object.keys(Q).some(function(i){return anoDe(Q[i])===k.ano;});
  var aviso=prox.length?'Próximas: '+prox.map(function(x){return x.nome+' ('+fmtD(x.data)+')';}).join(', ')+'.':'';
  var topo='<div class="card"><div class="ch"><h2>Envio de dados por técnico</h2><span class="sub">'+k.ano+'</span><div class="r"><button class="btn sm ghost" id="pColetas">Abrir coletas</button></div></div>';
  var cols=C.map(function(x){return [x.nome,function(c){return sitColeta(c,x);}];});
  if(temQ)cols.push(['Questionário',function(c){return quest(c)?'ok':'falta';}]);
  if(!cols.length)return k.ano>=String(new Date().getFullYear())||prox.length?topo+'<div class="empty">'+(aviso?esc(aviso):'Nenhuma coleta de '+k.ano+' criada ainda.')+'</div></div>':'';
  var T={};k.ativos.forEach(function(c){var n=c.tecnico||'';(T[n]=T[n]||[]).push(c);});
  var cel=function(L,f){var ok=0,t=0;L.forEach(function(c){var s=f(c);if(s==='ok'){ok++;t++;}else if(s==='falta')t++;});var p=t?ok/t:0;
    return '<td>'+(t?'<div class="pbar env"><b>'+ok+' de '+t+'</b><span><i class="'+(p>=.9?'ok':p>=.7?'':'lo')+'" style="width:'+(100*p)+'%"></i></span></div>':'<span class="muted">—</span>')+'</td>';};
  var nomes=Object.keys(T).sort(function(a,b){return (a?0:1)-(b?0:1)||T[b].length-T[a].length;});
  var ult=C[C.length-1],alvo=(ult?[[ult.nome,function(c){return sitColeta(c,ult)==='falta';}]]:[]).concat(temQ?[['Questionário',function(c){return !quest(c);}]]:[]);
  var falta=k.ativos.filter(function(c){return alvo.some(function(a){return a[1](c);});}).sort(function(a,b){return String(a.tecnico).localeCompare(b.tecnico)||String(a.fazenda||a.cliente).localeCompare(b.fazenda||b.cliente);});
  return topo+'<div class="tblw"><table class="t pcart"><thead><tr><th>Técnico</th>'+cols.map(function(x){return '<th>'+esc(x[0])+'</th>';}).join('')+'</tr></thead><tbody>'+
    nomes.map(function(n){return '<tr><td>'+(n?'<span class="tec"><i>'+avPessoa(n,T[n][0].tecnicoEmail)+'</i>'+esc(n)+'</span>':'<span class="muted">Sem técnico no cadastro</span>')+'</td>'+cols.map(function(x){return cel(T[n],x[1]);}).join('')+'</tr>';}).join('')+
    '</tbody>'+(nomes.length>1?'<tfoot><tr><td>Total</td>'+cols.map(function(x){return cel(k.ativos,x[1]);}).join('')+'</tr></tfoot>':'')+'</table></div>'+
    (falta.length?'<details class="pfalta"><summary>Falta '+esc(alvo.map(function(a){return a[0].charAt(0).toLowerCase()+a[0].slice(1);}).join(' ou '))+': '+falta.length+' cliente'+(falta.length===1?'':'s')+'</summary><div class="tblw"><table class="t"><tbody>'+falta.map(function(c){
      return '<tr class="click" data-id="'+esc(c.id)+'"><td><div class="cell">'+avCli(c)+'<div><b>'+esc(c.fazenda||c.cliente)+'</b><span>'+esc(subCli(c))+'</span></div></div></td><td>'+tecChip(c.tecnico,c.tecnicoEmail)+'</td><td>'+alvo.filter(function(a){return a[1](c);}).map(function(a){return '<span class="pill warn">'+esc(a[0])+'</span>';}).join(' ')+'</td></tr>';}).join('')+'</tbody></table></div></details>':'')+
    '<p class="muted pnota">Verde: 90% ou mais. Azul: de 70% a 90%. Laranja: menos de 70%. Quem está como "não se aplica" ou sem a informação fica fora da conta. '+(k.ano==='2026'?'As coletas de 2026 vieram do cadastro de 30/11/2026 e mudam quando alguém marca na aba Coletas ou na ficha. ':'')+(temQ?'Questionário: respostas do formulário online. ':'')+esc(aviso)+'</p></div>';
}

function carteiraHtml(ano,pf){var k=carteira(ano,pf);
  return carteiraKpis(k)+porTecnicoHtml(k)+'<div class="grid gp">'+ondeHtml(k)+movimentoHtml(k)+'</div>'+envioHtml(k)+saidasHtml(k);}
function bindCarteira(root){
  bindRows(root);
  root.querySelectorAll('[data-ptec]').forEach(function(r){var abre=function(){S.fil.q='';S.fil.dist=S.pnfil.dist;S.fil.reg=S.pnfil.reg;S.fil.status='ativo';S.fil.tec=r.dataset.ptec;S.fil.tecIni=1;go('clientes');};
    r.onclick=abre;r.onkeydown=function(e){if(e.key==='Enter')abre();};});
  var de=function(){var y=window.scrollY;vPainel();hydrate($('view'));window.scrollTo(0,y);};
  root.querySelectorAll('[data-po]').forEach(function(b){b.onclick=function(){S.pOnde=b.dataset.po;S.pOndeTudo=false;de();};});
  if($('pColetas'))$('pColetas').onclick=function(){go('coletas');};
  if($('pOndeMais'))$('pOndeMais').onclick=function(){S.pOndeTudo=!S.pOndeTudo;de();};
}
