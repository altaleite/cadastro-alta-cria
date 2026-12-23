/* Alta CRIA Hub — app: abertura, navegação e Meu dia. Arquivo do hub/index.html dividido em 22/12/2026 (auditoria do bioma).
 * Os arquivos de hub/js/ carregam em ordem e dividem as mesmas variáveis (S, call, render...); o que roda ao abrir
 * fica em inicio.js, que carrega por último. */
'use strict';


/* ---------- app ---------- */
function start(){
  $('login').classList.add('hidden');$('app').classList.remove('hidden');
  var s=S.session;$('uAv').textContent=ini(s.nome||s.email);$('uNm').textContent=s.nome||s.email;$('uPf').textContent=s.perfil==='admin'?'Administrador':'Equipe';
  $('view').innerHTML='<div class="loading"><div class="spin"></div>Carregando seus clientes…</div>';
  call('bootstrap').then(function(d){
    if(!d.ok){$('view').innerHTML='<div class="card"><div class="empty"><div class="ic">'+ic('alert')+'</div><b>Não consegui carregar o Hub</b><div>'+esc(d.message||d.error)+'</div></div></div>';return;}
    S.data=d; S.session.perfil=d.user.perfil; S.session.nome=d.user.nome;
    $('uAv').textContent=ini(d.user.nome);$('uNm').textContent=d.user.nome;$('uPf').textContent=d.user.perfil==='admin'?'Administrador':'Equipe';
    S.session.todos=!!d.user.todos;S.session.dono=!!d.user.dono;S.session.aprova=d.user.aprova!==false;
    document.querySelectorAll('.todos').forEach(function(x){x.classList.toggle('hidden',!d.user.todos);});
    document.querySelectorAll('.dono').forEach(function(x){x.classList.toggle('hidden',!d.user.dono);});
    d.clientesCria=d.clientes; d.clientesInt=(d.integra||[]).map(intParaHub);
    setProg(progInicial(),true);
    badge(); meuAv(); render(); dadosAte(); avisoConfig(d.faltaConfig);
    if(location.hash==='#novos'&&d.user.todos)go('novos');
    // Link direto vindo do "Leite no celular" (09/12/2026): #ficha=ID abre a ficha do cliente.
    var dl=/^#ficha=(.+)$/.exec(location.hash||'');
    if(dl){var fid=decodeURIComponent(dl[1]);if(S.data.byId&&S.data.byId[fid])openFicha(fid);else toast('Cliente não encontrado na sua lista do Hub.','alert');
      try{history.replaceState(null,'',location.pathname+location.search);}catch(e){}}
  });
}
// Alta Integra no Hub (17/12/2026): mesmo Hub, chave no topo. A lista do Integra vem no bootstrap (sem logo nem
// stakeholding); a ficha busca o resto com get_integra. Ações e notas usam o id INT-n do cliente.
function intParaHub(c){var o=Object.assign({},c);o.prog='integra';o.fazenda='';o.vip='';o.leiteDia='';
  if(!o.contatos){var l=[];[['contato1','tel1','cargo1'],['contato2','tel2','cargo2'],['compraContato','compraTel','']].forEach(function(k){if(o[k[0]])l.push({nome:o[k[0]],tel:o[k[1]]||'',funcao:k[2]?(o[k[2]]||''):'Compras',email:''});});o.contatos=JSON.stringify(l);}
  return o;}
// Programa decidido logo ao abrir (21/12/2026): quem entra pelo Integra já vê a cara do Integra no login e no
// "Carregando…", sem passar pela tela do CRIA.
function progInicial(){var pg='cria';try{pg=localStorage.getItem('altaCriaHub.prog')||'cria';}catch(e){}
  if(/^#integra/.test(location.hash||''))pg='integra';else if(/^#(cria|novos|ficha=(?!INT-))/.test(location.hash||''))pg='cria';return pg;}
function setProg(p,quieto){
  if(p!=='integra')p='cria';S.prog=p;try{localStorage.setItem('altaCriaHub.prog',p);}catch(e){}
  document.body.classList.toggle('int',p==='integra');
  // Cada programa com a sua cara (Fael, 17/12/2026): logo e título do programa aberto.
  var nm=p==='integra'?'Alta Integra':'Alta CRIA';
  ['#home img','#lgLogin'].forEach(function(q){var lg=document.querySelector(q);if(lg){lg.src='assets/'+(p==='integra'?'alta-integra.png':'alta-cria.png');lg.alt=nm;}});
  document.title=nm+' Hub';
  document.querySelectorAll('.mHub').forEach(function(x){x.textContent=nm+' Hub';});
  document.querySelectorAll('.mProg').forEach(function(x){x.textContent='Programa '+nm+' Leite';});
  document.querySelectorAll('.mEquipe').forEach(function(x){x.textContent='Acesso restrito à equipe do '+nm+'.';});
  document.querySelectorAll('link[rel="icon"],link[rel="apple-touch-icon"]').forEach(function(l){l.href='assets/'+(p==='integra'?'icone-integra.png':'icone.png');});
  var tc=document.querySelector('meta[name="theme-color"]');if(tc)tc.content=p==='integra'?'#041A3A':'#0F2C66';
  document.querySelectorAll('#prog button').forEach(function(b){b.classList.toggle('on',b.dataset.p===p);});
  var D=S.data;if(!D)return;D.clientes=p==='integra'?D.clientesInt:D.clientesCria;index();
  var vale={dia:1,clientes:1,prospectos:1,sugestoes:1,inativos:1,documentos:1,painel:1};
  if(p!=='integra'&&S.tab==='sugestoes')S.tab='dia';
  if(p==='integra'&&!vale[S.tab])S.tab='clientes';
  document.querySelectorAll('#tabs button.tab').forEach(function(x){x.classList.toggle('on',x.dataset.t===S.tab);});
  if(!quieto){closeFicha&&$('ficha')&&!$('ficha').classList.contains('hidden')&&closeFicha();render();window.scrollTo(0,0);}
}
function meuAv(){var me=S.session.email;try{var mf=S.fotos[String(me).toLowerCase()];if(mf)localStorage.setItem('altaLeite.minhaFoto',JSON.stringify({email:String(me).toLowerCase(),foto:mf,em:0}));}catch(e){}/* foto também no canto do portal Dashs Leite (21/12/2026) */$('uAv').innerHTML=avPessoa(S.session.nome,me);$('uAv').title='A foto vem da Equipe Leite (Gestão do Leite)';$('uAv').onclick=null;}
function badge(){var nc=(S.data.candidatos||[]).length;$('nNovos').textContent=nc;$('nNovos').classList.toggle('hidden',!nc);}
function index(){
  var D=S.data; D.byId={}; D.acoesPor={}; S.fotos={};
  (D.equipe||[]).forEach(function(m){if(m.foto){S.fotos[String(m.email).toLowerCase()]=m.foto;S.fotos[String(m.nome).trim().toLowerCase()]=m.foto;[chavePessoa(m.nome),chavePessoa(String(m.email).split('@')[0])].forEach(function(ck){if(ck&&!S.fotos[ck])S.fotos[ck]=m.foto;});}});
  D.notas=D.notas||[];D.prospectos=D.prospectos||[];D.documentos=D.documentos||[];D.questionarios=D.questionarios||{};D.notasPor={};D.agenda=Agenda.ler(D.coletas);
  D.clientes.forEach(function(c){D.byId[c.id]=c;D.acoesPor[c.id]=[];D.notasPor[c.id]=[];});
  D.notas.forEach(function(n){(D.notasPor[n.clienteId]=D.notasPor[n.clienteId]||[]).push(n);});
  Object.keys(D.notasPor).forEach(function(k){D.notasPor[k].sort(function(a,b){var ta=/^trello-desc-/.test(a.id||'')?1:0,tb=/^trello-desc-/.test(b.id||'')?1:0;return (tb-ta)||(b.data||'').localeCompare(a.data||'')||(b.criadoEm||'').localeCompare(a.criadoEm||'');});});
  D.acoes.forEach(function(a){(D.acoesPor[a.clienteId]=D.acoesPor[a.clienteId]||[]).push(a);});
  // Cliente nos dois programas (Fael, 21/12/2026): ações e notas do CRIA e do Integra aparecem nas duas fichas
  // e contam para o "sem contato". O servidor manda os pares (INT-n -> código do CRIA); nada é copiado.
  D.par={};Object.keys(D.pares||{}).forEach(function(i){var c=D.pares[i];if(!c)return;D.par[i]=c;D.par[c]=i;
    var ja={},aa=(D.acoesPor[i]||[]).concat(D.acoesPor[c]||[]).filter(function(a){if(ja[a.id])return false;ja[a.id]=1;return true;});D.acoesPor[i]=aa;D.acoesPor[c]=aa.slice();
    var nn=(D.notasPor[i]||[]).concat(D.notasPor[c]||[]);D.notasPor[i]=nn;D.notasPor[c]=nn.slice();});
  Object.keys(D.notasPor).forEach(function(k){D.notasPor[k].sort(function(a,b){var ta=/^trello-desc-/.test(a.id||'')?1:0,tb=/^trello-desc-/.test(b.id||'')?1:0;return (tb-ta)||(b.data||'').localeCompare(a.data||'')||(b.criadoEm||'').localeCompare(a.criadoEm||'');});});
  Object.keys(D.acoesPor).forEach(function(k){D.acoesPor[k].sort(function(a,b){return a.data<b.data?1:a.data>b.data?-1:(a.criadoEm<b.criadoEm?1:-1);});});
}
// Nome do programa de onde veio uma ação/nota lançada no par (para a etiqueta "lançada no Alta Integra").
function outroProg(c,clienteId){if(!clienteId||clienteId===c.id)return '';return /^INT-/.test(clienteId)?'Alta Integra':'Alta CRIA';}
function questDe(c){var Q=S.data.questionarios||{};return Q[c.id]||Q[(S.data.par||{})[c.id]]||'';}
// Hub aberto (Fael, 21/12/2026): todos veem todos os clientes. Quem não é Rafael/Ana abre já filtrado na própria carteira.
function meuTec(){var em=String(S.session.email||'').toLowerCase(),nm='';S.data.clientes.forEach(function(c){if(!nm&&c.tecnico&&String(c.tecnicoEmail||'').toLowerCase()===em)nm=c.tecnico;});
  if(!nm){var eu=(S.data.equipe||[]).filter(function(m){return String(m.email).toLowerCase()===em;})[0];if(eu&&tecnicosDosClientes().indexOf(eu.nome)>=0)nm=eu.nome;}return nm;}
function tecInicial(){return S.session.todos?'':meuTec();}
function go(t){S.tab=t;document.querySelectorAll('#tabs button.tab').forEach(function(x){x.classList.toggle('on',x.dataset.t===t);});render();window.scrollTo(0,0);}
function render(){var V={dia:vDia,clientes:vClientes,prospectos:function(){(S.prog==='integra'?vProspInt:vProspectos)();},sugestoes:vSugInt,inativos:vInativos,documentos:vDocumentos,coletas:vColetas,relatorios:vRelatorios,taon:function(){if(window.TaOn)window.TaOn.render($('view'));else $('view').innerHTML='<div class="card">Não consegui carregar a tela do tá-on. Recarregue a página.</div>';},painel:vPainel,novos:vNovos,equipe:vEquipe};(V[S.tab]||vDia)();hydrate($('view'));}

function ultima(c){var l=(S.data.acoesPor[c.id]||[]).filter(acaoFeita);var a=l[0]?l[0].data:'',q=questDe(c);return q>a?q:a;}
function nAno(c,ano){return (S.data.acoesPor[c.id]||[]).filter(function(a){return String(a.data).slice(0,4)===ano&&acaoFeita(a);}).length;}
function statusPill(c){
  if(c.status==='excluido')return '<span class="pill off">Excluído</span>';
  if(c.status==='saida')return '<span class="pill off">Saída</span>';
  if(c.status==='candidato')return '<span class="pill warn">Candidato</span>';
  if(c.status==='prospecto')return '<span class="pill warn">Prospecto</span>';
  if(c.status==='sem_interesse')return '<span class="pill off">Sem interesse</span>';
  var d=daysSince(ultima(c));
  if(d===Infinity)return '<span class="pill warn">Sem registro</span>';
  if(d>90)return '<span class="pill bad">'+d+' dias sem contato</span>';
  if(d>60)return '<span class="pill warn">'+d+' dias</span>';
  return '<span class="pill ok">Em dia</span>';
}
// Cidade/UF para mostrar: o cadastro do Integra às vezes já traz a UF na cidade ("UBERABA-MG"), e saía "UBERABA-MG/MG".
function cidUf(c){var m=String(c.municipio||'').trim(),u=String(c.estado||'').trim();
  if(u)m=m.replace(new RegExp('\\s*[-/]\\s*'+u.replace(/[^A-Za-z]/g,'')+'$','i'),'');
  return [m,u].filter(Boolean).join('/');}
// Linha de baixo do nome: titular (só quando é diferente do nome de cima) e cidade.
function subCli(c){return [c.fazenda&&nrm(c.fazenda)!==nrm(c.cliente)?c.cliente:'',cidUf(c)].filter(Boolean).join(' · ');}
function avCli(c){return '<div class="av2'+(c.vip==='SIM'?' g':'')+'">'+esc(ini(c.fazenda||c.cliente))+'</div>';}
function tecChip(n,em){return n?'<span class="tec"><i>'+avPessoa(n,em)+'</i>'+esc(primeiro(n))+'</span>':'<span class="muted">—</span>';}
function rowCli(c){
  return '<tr class="click" data-id="'+esc(c.id)+'"><td><div class="cell">'+avCli(c)+'<div><b>'+esc(c.fazenda||c.cliente)+'</b><span>'+esc(subCli(c))+'</span></div></div></td>'+
    '<td>'+tecChip(c.tecnico,c.tecnicoEmail)+'</td><td class="n">'+nfmt(c.vacasLact)+'</td><td class="n"><b>'+nAno(c,S.ano)+'</b></td><td>'+esc(rel(ultima(c)))+'</td><td>'+statusPill(c)+(c.vip==='SIM'?' <span class="pill vip">VIP</span>':'')+'</td><td class="n">'+btnRapida(c)+'</td></tr>';
}
function tblCli(list){
  if(!list.length)return '<div class="empty"><div class="ic">'+ic('search')+'</div>Nenhum cliente encontrado.</div>';
  return '<div class="tblw"><table class="t"><thead><tr><th>Cliente</th><th>Técnico</th><th class="n">Vacas</th><th class="n">Ações '+S.ano+'</th><th>Último registro</th><th>Situação</th><th></th></tr></thead><tbody>'+list.map(rowCli).join('')+'</tbody></table></div>';
}
function bindRows(root){(root||document).querySelectorAll('[data-id]').forEach(function(tr){tr.onclick=function(){openFicha(tr.dataset.id);};});}
function kpi(icn,c,cb,v,l,s){return '<div class="kpi" style="--c:'+c+';--cb:'+cb+'"><div class="h"><span class="ic">'+ic(icn,16)+'</span>'+l+'</div><div class="v">'+v+'</div>'+(s?'<div class="s">'+s+'</div>':'')+'</div>';}
