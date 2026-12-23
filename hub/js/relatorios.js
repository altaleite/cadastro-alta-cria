/* Alta CRIA Hub — relatórios das fazendas (Fael, 22/12/2026).
 * Ana sobe todos os HTML da coleta de uma vez; o Hub acha a fazenda pelo nome do arquivo. O técnico manda pelo WhatsApp um
 * link que só abre aquele relatório e, no mesmo lugar, vai para o tá-on. Servidor: apps-script/Relatorios.gs.
 * Regra que não se mexe: relatório na fazenda errada expõe dados de outro cliente. Só casa sozinho o nome IGUAL ao de uma
 * única fazenda; parecido nunca casa, só aparece como sugestão. O relatório traz dentro o código da fazenda, o mesmo do Hub
 * (conferido em 3 relatórios reais, 23/12/2026): ele separa nomes repetidos e barra arquivo com nome trocado. */
'use strict';
var REL_URL='https://altaleite.github.io/cadastro-alta-cria/relatorio/#';
var REL_MB=20;

/* ---------- agenda (hub/js/agenda.js) ---------- */
function relEtapas(){return (S.data.agenda||[]).filter(function(e){return e.tipo==='coleta';});}
function relEtapa(id){return relEtapas().filter(function(e){return e.id===id;})[0]||null;}
var REL_MES=['janeiro','fevereiro','março','abril','maio','junho','julho','agosto','setembro','outubro','novembro','dezembro'];
function relMes(id){var m=/^col-(\d{4})-(\d{2})$/.exec(id||'');return m?REL_MES[+m[2]-1]+' de '+m[1]:'';}
function relEtapaPadrao(){
  var A=window.Agenda,e=A&&A.etapaAtual&&A.etapaAtual();if(e&&relEtapa(e.id))return e.id;
  var L=relEtapas(),h=today(),p=L.filter(function(x){return (x.ini||'')<=h;});return (p[p.length-1]||L[0]||{}).id||'';}
function relTaon(r,c){var A=window.Agenda,e=relEtapa(r.etapaId);return A&&A.taonDe&&e?(A.taonDe(e,c)||{}):{};}
function relPrazo(r,c){var A=window.Agenda,e=relEtapa(r.etapaId);return (A&&A.envioDe&&e&&A.envioDe(e,c.tecnico))||(e&&e.envio)||'';}

/* ---------- dados ---------- */
function relTodos(){return S.data.relatorios||(S.data.relatorios=[]);}
function relDoCliente(id){var cr=/^INT-/.test(id)?((S.data.par||{})[id]||''):id;return relTodos().filter(function(r){return r.clienteId===cr;}).sort(function(a,b){return b.etapaId.localeCompare(a.etapaId);});}
function relDe(id){return relTodos().filter(function(r){return r.id===id;})[0]||null;}
function relCli(id){return S.data.clientesCria.filter(function(c){return c.id===id;})[0]||null;}
function relPoe(r){S.data.relatorios=relTodos().filter(function(x){return x.id!==r.id;}).concat([r]);}
function relVencido(r){return !!r.expiraEm&&r.expiraEm<today();}
function relSit(r){
  if(!r)return '<span class="pill off">Sem relatório</span>';
  if(!r.enviadoEm)return '<span class="pill warn">A enviar</span>';
  return r.abertoEm?'<span class="pill ok">Cliente abriu em '+fmtD(r.abertoEm).slice(0,5)+'</span>':'<span class="pill">Enviado em '+fmtD(r.enviadoEm).slice(0,5)+'</span>';}
function relPendentes(L){var ids={};(L||S.data.clientesCria).forEach(function(c){ids[c.id]=c;});
  return relTodos().filter(function(r){return !r.enviadoEm&&ids[r.clienteId]&&ids[r.clienteId].status==='ativo';})
    .map(function(r){return {clienteId:r.clienteId,etapaId:r.etapaId,relatorioId:r.id,tipo:'enviar_relatorio',prazo:relPrazo(r,ids[r.clienteId])};});}

/* ---------- casar arquivo com fazenda ---------- */
var REL_TIPO=/^(FAZENDAS?|FAZ|SITIO|GRANJA|ESTANCIA|CHACARA|HARAS|AGROPECUARIA)\s+/;
// Palavras que a Ana põe em volta do nome. Saem só das pontas, uma a uma, e só se o nome inteiro não casar antes.
var REL_RUIDO='RELATORIO|RELATORIOS|ANALISE|ANALISES|INDIVIDUAL|ALTA CRIA|COLETA|DADOS|DCU|IDEAGRI|VIP|FINAL|JAN|JANEIRO|ABR|ABRIL|AGO|AGOSTO|OUT|OUTUBRO|20\\d\\d';
var REL_INI=new RegExp('^(?:'+REL_RUIDO+'|DA|DE|DO)\\s+'),REL_FIM=new RegExp('\\s+(?:'+REL_RUIDO+'|DE)$');
function relNomeArq(n){return nrm(String(n).replace(/\.html?$/i,'').replace(/\s*\(\d+\)\s*$/,'').replace(/\b\d{1,2}[-._]\d{1,2}[-._](20)?\d\d\b/g,' '));}
function relEnxuto(s){var a;do{a=s;s=s.replace(REL_INI,'').replace(REL_FIM,'');}while(s!==a);return s;}
function relPartes(s){var m=REL_TIPO.exec(s);return {tipo:m?m[1].replace(/^FAZENDAS$|^FAZ$/,'FAZENDA'):'',nome:m?s.slice(m[0].length):s};}
function relChaves(c){
  var f=nrm(c.fazenda),t=nrm(c.cliente),m=nrm(c.municipio),id=nrm(c.id),o=[];
  if(f){o.push(f,id+' '+f,f+' '+id);if(m)o.push(f+' '+m);if(t)o.push(f+' '+t,t+' '+f);}
  if(t)o.push(t);return o;}
/* Devolve os clientes cujo nome é IGUAL ao do arquivo. Olha todos os cadastros, não só os ativos: se o nome também é de quem
 * saiu, não dá para saber de quem é. "Sítio X" não casa com "Fazenda X". */
function relIguais(arquivo){
  var cheio=relNomeArq(arquivo),tent=[cheio],enx=relEnxuto(cheio);if(enx!==cheio)tent.push(enx);
  var base=S.data.clientesCria.filter(function(c){return c.status!=='excluido';});
  for(var i=0;i<tent.length;i++){
    var a=relPartes(tent[i]);if(a.nome.length<3)continue;
    var L=base.filter(function(c){return relChaves(c).some(function(k){return relPartes(k).nome===a.nome;});});
    if(L.length){L.tipoDif=L.length===1&&!relChaves(L[0]).some(function(k){var b=relPartes(k);return b.nome===a.nome&&(!a.tipo||!b.tipo||a.tipo===b.tipo);});return L;}
  }
  return [];}
function relParecidos(arquivo){
  var w=relPartes(relEnxuto(relNomeArq(arquivo))).nome.split(' ').filter(function(x){return x.length>2;});if(!w.length)return [];
  return relAtivos().map(function(c){var t=nrm([c.fazenda,c.cliente,c.municipio].join(' ')).split(' ');return {c:c,n:w.filter(function(x){return t.indexOf(x)>=0;}).length};})
    .filter(function(x){return x.n;}).sort(function(a,b){return b.n-a.n||relNome(a.c).localeCompare(relNome(b.c));}).slice(0,6).map(function(x){return x.c;});}
function relAtivos(){return S.data.clientesCria.filter(function(c){return c.status==='ativo';});}
function relNome(c){return c.fazenda||c.cliente||'';}
// O nome da fazenda (ou do titular) aparece dentro do relatório? Segunda conferência, além do nome do arquivo.
function relDentro(html,c){
  var d=new DOMParser().parseFromString(html,'text/html'),cru=html.replace(/\\u([0-9a-f]{4})/gi,function(_,h){return String.fromCharCode(parseInt(h,16));});
  var t=' '+nrm((d.title||'')+' '+(d.documentElement?d.documentElement.textContent:'')+' '+cru)+' ';
  return [relPartes(nrm(c.fazenda)).nome,nrm(c.cliente)].some(function(k){return k&&k.length>2&&t.indexOf(' '+k+' ')>=0;});}

// Código e nome da fazenda gravados dentro do relatório. Mais de uma fazenda no mesmo arquivo: varios.
function relFicha(html){
  var re=/"fazenda":\{"codigo":"?([^",}]*)"?,"fazenda":("(?:[^"\\]|\\.)*")/g,m,o=null;
  while((m=re.exec(html))){var x={codigo:m[1].trim(),nome:JSON.parse(m[2])};if(!x.codigo)continue;if(o&&o.codigo!==x.codigo)return {codigo:'',nome:'',varios:true};o=x;}
  return o;}
function relFichaTxt(k){return k.nome+' (código '+k.codigo+')';}

/* Cada arquivo vira {file, cid, como, ok, motivo, sug}. ok = pode subir. */
function relAnalisa(file){
  var it={file:file,nome:file.name,cid:'',como:'manual',ok:false,motivo:'',sug:[],k:'r'+Math.random().toString(36).slice(2)};
  if(!/\.html?$/i.test(file.name)){it.motivo='Não é um arquivo HTML.';it.ruim=true;return Promise.resolve(it);}
  if(file.size>REL_MB*1048576){it.motivo='Passa de '+REL_MB+' MB.';it.ruim=true;return Promise.resolve(it);}
  if(!file.size){it.motivo='Arquivo vazio.';it.ruim=true;return Promise.resolve(it);}
  return file.arrayBuffer().then(function(b){
    var html=VerRelatorio.texto(new Uint8Array(b)),L=relIguais(file.name),k=relFicha(html);it.html=html;it.ficha=k;
    if(k&&k.varios){it.sug=L.filter(function(c){return c.status==='ativo';});it.motivo='O arquivo traz dados de mais de uma fazenda. Confira.';return it;}
    if(k){
      var d=S.data.clientesCria.filter(function(c){return String(c.id)===k.codigo&&c.status!=='excluido';})[0];
      if(L.length&&L.indexOf(d)<0){it.sug=(d&&d.status==='ativo'?[d]:[]).concat(L.filter(function(c){return c.status==='ativo';}));it.motivo='O nome do arquivo não bate com o relatório, que é de '+relFichaTxt(k)+'. Confira.';return it;}
      if(!L.length&&d&&d.status==='ativo'){it.sug=[d];it.motivo='O relatório é de '+relFichaTxt(k)+', mas o nome do arquivo não é o dessa fazenda. Confira.';return it;}
      if(d&&L.length&&relPartes(nrm(k.nome)).nome===relPartes(nrm(d.fazenda)).nome)L=[d];
    }
    if(L.length>1){it.sug=L.filter(function(c){return c.status==='ativo';});it.motivo='Há '+L.length+' cadastros com esse nome. Escolha o certo.';return it;}
    if(!L.length){it.sug=relParecidos(file.name);it.motivo=it.sug.length?'Nenhuma fazenda com esse nome exato.':'Não achei fazenda com esse nome.';return it;}
    var c=L[0];it.sug=[c];
    if(c.status!=='ativo'){it.sug=relParecidos(file.name);it.motivo=relNome(c)+' não está ativa no programa.';return it;}
    if(L.tipoDif){it.motivo='O cadastro é "'+relNome(c)+'". Confira se é a mesma.';return it;}
    if(!relDentro(html,c)){it.motivo='O arquivo tem o nome de '+relNome(c)+', mas esse nome não aparece dentro do relatório. Confira.';return it;}
    it.cid=c.id;it.como='auto';it.ok=true;return it;
  }).catch(function(){it.motivo='Não consegui ler este arquivo.';it.ruim=true;return it;});}
// Dois arquivos para a mesma fazenda: nenhum dos dois sobe sem a Ana decidir.
function relRepetidos(L){var n={};L.forEach(function(i){if(i.cid)n[i.cid]=(n[i.cid]||0)+1;});
  L.forEach(function(i){if(i.cid&&n[i.cid]>1){var c=relCli(i.cid);i.cid='';i.ok=false;i.como='manual';i.sug=[c];i.motivo='Mais de um arquivo para '+relNome(c)+'. Escolha qual vale e tire o outro.';}});}

/* ---------- aba Relatórios ---------- */
function vRelatorios(){
  var D=S.data,todos=!!S.session.todos,E=relEtapas(),f=S.rfil;
  if(!E.length){$('view').innerHTML='<div class="ph"><div><h1>Relatórios das fazendas</h1></div></div><div class="card"><div class="empty"><div class="ic">'+ic('cal')+'</div>A agenda de coletas ainda não carregou. Recarregue a página.</div></div>';return;}
  if(!f)f=S.rfil=novoCasc({tec:tecInicial(),q:'',sit:'',et:relEtapaPadrao()});
  soltaCasc(f);if(!relEtapa(f.et))f.et=relEtapaPadrao();
  var por={};relTodos().forEach(function(r){if(r.etapaId===f.et)por[r.clienteId]=r;});
  var k=coletasTodas().filter(function(x){return x.id===f.et;})[0];
  var recebeu=function(c){return !!k&&sitColeta(c,k)==='ok';};
  // Quem conta nesta coleta: tem relatório ou já mandou os dados.
  var univ=function(){return relAtivos().filter(function(c){return por[c.id]||recebeu(c);});};
  $('view').innerHTML='<div class="ph"><div><h1>Relatórios das fazendas</h1><p>'+(todos?'Suba os HTML de uma vez. Cada um vai para a ficha da fazenda e aparece para o técnico enviar.':'Envie pelo WhatsApp o relatório de cada fazenda.')+'</p></div>'+
      '<div class="act"><select id="rEt" aria-label="Coleta" style="width:auto">'+E.map(function(e){return '<option value="'+esc(e.id)+'"'+(e.id===f.et?' selected':'')+'>'+esc(relMes(e.id)||e.nome)+'</option>';}).join('')+'</select></div></div>'+
    (todos?'<div class="card" id="rSobe"></div>':'')+'<div class="kpis" id="rK"></div>'+
    '<div class="card"><div class="ch"><h2>Fazendas</h2><span class="sub" id="rN"></span></div><div class="toolbar"><div class="search">'+ic('search')+'<input id="rQ" placeholder="Buscar fazenda, titular, cidade ou código" value="'+esc(f.q)+'"></div>'+
      '<select id="rS" aria-label="Situação">'+[['','Todas as situações'],['enviar','A enviar'],['enviado','Enviados, cliente não abriu'],['aberto','Cliente abriu'],['falta','Dados recebidos, sem relatório']].map(function(o){return '<option value="'+o[0]+'"'+(o[0]===f.sit?' selected':'')+'>'+o[1]+'</option>';}).join('')+'</select>'+cascataHtml('r')+'</div><div id="rL"></div></div>';
  var sit=function(c){var r=por[c.id];return !r?'falta':!r.enviadoEm?'enviar':r.abertoEm?'aberto':'enviado';};
  function lista(){
    var q=nrm(f.q),B=univ().filter(function(c){return passaCasc(c,f);}),n={falta:0,enviar:0,enviado:0,aberto:0};B.forEach(function(c){n[sit(c)]++;});
    $('rK').innerHTML=kpi('doc','var(--navy)','var(--navy-50)',B.length-n.falta,'Relatórios','de '+relMes(f.et))+kpi('wa','var(--gold-600)','var(--gold-50)',n.enviar,'A enviar','esperando o técnico')+
      kpi('check','var(--ok)','var(--ok-50)',n.enviado+n.aberto,'Enviados',n.aberto+' já '+(n.aberto===1?'aberto':'abertos')+' pelo cliente')+kpi('alert','var(--bad)','var(--bad-50)',n.falta,'Sem relatório','dados já recebidos');
    var L=B.filter(function(c){return (!f.sit||sit(c)===f.sit)&&(!q||nrm([c.fazenda,c.cliente,c.municipio,c.id].join(' ')).indexOf(q)>=0);})
      .sort(function(a,b){var o={enviar:0,falta:1,enviado:2,aberto:3};return o[sit(a)]-o[sit(b)]||relNome(a).localeCompare(relNome(b));});
    $('rN').textContent=L.length+' fazenda'+(L.length===1?'':'s');
    $('rL').innerHTML=L.length?'<div class="tblw"><table class="t"><thead><tr><th>Cliente</th><th>Técnico</th><th>Relatório</th><th>Situação</th><th></th></tr></thead><tbody>'+L.map(function(c){var r=por[c.id];
      return '<tr class="click" data-id="'+esc(c.id)+'"><td><div class="cell">'+avCli(c)+'<div><b>'+esc(relNome(c))+'</b><span>'+esc(subCli(c))+'</span></div></div></td><td>'+tecChip(c.tecnico,c.tecnicoEmail)+'</td>'+
        '<td>'+(r?esc(r.arquivo)+'<div class="muted" style="font-size:12px">subiu em '+fmtD(r.trocadoEm||r.criadoEm)+(r.enviadoEm&&r.trocadoEm>r.enviadoEm?' · arquivo trocado depois do envio, o link mostra o novo':'')+'</div>':'<span class="muted">ainda não subiu</span>')+'</td><td>'+relSit(r)+'</td><td class="n">'+(r?relBotoes(r):'')+'</td></tr>';}).join('')+'</tbody></table></div>'
      :'<div class="empty"><div class="ic">'+ic('doc')+'</div>'+(univ().length?'Nenhuma fazenda com esse filtro.':'Nenhum relatório de '+esc(relMes(f.et))+' ainda.')+'</div>';
    bindRows($('rL'));ligarRel($('rL'));}
  $('rEt').onchange=function(){f.et=this.value;S.relUp=null;vRelatorios();hydrate($('view'));};
  var pinta=cascata('r',f,univ,lista,buscaCasc(f,'rQ'));
  $('rQ').oninput=function(){f.q=this.value;pinta.botao();lista();};
  $('rS').onchange=function(){f.sit=this.value;lista();};
  if(todos)relSobeTela();
  lista();
}
function relBotoes(r){
  return '<div class="relb"><button type="button" class="btn sm ghost" data-rv="'+esc(r.id)+'">Ver</button><button type="button" class="btn sm '+(r.enviadoEm?'ghost':'gold')+'" data-re="'+esc(r.id)+'">'+ic('wa',14)+(r.enviadoEm?'Reenviar':'Enviar')+'</button>'+
    (S.session.todos?'<button type="button" class="btn sm ghost" data-rx="'+esc(r.id)+'" title="Excluir relatório" aria-label="Excluir relatório">'+ic('trash',14)+'</button>':'')+'</div>';}
function relAtualiza(cid){
  if($('fichaBody')&&S._fid&&!$('ficha').classList.contains('hidden')&&(S._fid===cid||(S.data.par||{})[S._fid]===cid))openFicha(S._fid);
  if(S.tab==='relatorios'||S.tab==='dia'){var y=window.scrollY;render();window.scrollTo(0,y);}}
function ligarRel(root){
  root.querySelectorAll('[data-rv]').forEach(function(b){b.onclick=function(e){e.stopPropagation();relVer(relDe(b.dataset.rv),b);};});
  root.querySelectorAll('[data-re]').forEach(function(b){b.onclick=function(e){e.stopPropagation();var r=relDe(b.dataset.re);if(r)relAbrir(r.clienteId,r.id);};});
  root.querySelectorAll('[data-rx]').forEach(function(b){b.onclick=function(e){e.stopPropagation();
    if(b.dataset.ok!=='1'){b.dataset.ok='1';b.classList.add('danger');b.innerHTML='Excluir e cancelar o link';return;}
    var r=relDe(b.dataset.rx);b.disabled=true;call('excluir_relatorio',{id:r.id}).then(function(d){b.disabled=false;if(!d.ok){toast(d.message||d.error,'alert');return;}
      S.data.relatorios=relTodos().filter(function(x){return x.id!==r.id;});toast('Relatório excluído. O link parou de funcionar.');relAtualiza(r.clienteId);});};});}

/* ---------- subir (Rafael e Ana) ---------- */
function relSobeTela(){
  var box=$('rSobe'),U=S.relUp;if(!box)return;
  if(!U||!U.itens.length){
    box.innerHTML='<label class="reldrop" id="rDrop">'+ic('upload',26)+'<b>'+(U&&U.lendo?'Lendo os arquivos…':'Arraste aqui todos os relatórios HTML')+'</b><span>ou clique para escolher. O nome do arquivo tem que ter o nome da fazenda.</span><input type="file" id="rArq" multiple accept=".html,.htm,text/html" class="sr"></label>'+
      (U&&U.fim?'<p class="bnote" style="margin:12px 0 0">'+ic('check',14)+' '+esc(U.fim)+'</p>':'');
  }else{
    var pr=U.itens.filter(function(i){return i.ok;}),re=U.itens.filter(function(i){return !i.ok;}),A=relAtivos().slice().sort(function(a,b){return relNome(a).localeCompare(relNome(b));});
    var rot=function(c){return esc(relNome(c)+' · '+[c.cliente&&nrm(c.cliente)!==nrm(c.fazenda)?c.cliente:'',cidUf(c),'cód. '+c.id].filter(Boolean).join(' · '));};
    var tem={};relTodos().forEach(function(r){if(r.etapaId===S.rfil.et)tem[r.clienteId]=1;});
    var linha=function(i){var c=i.cid&&relCli(i.cid);
      return '<div class="relit"><div class="who"><b>'+esc(i.nome)+'</b><span'+(i.erro?' class="ruim"':'')+'>'+(i.erro?esc(i.erro):i.ok?(i.ficha&&i.ficha.codigo&&i.ficha.codigo!==String(c.id)?'<b class="ruim">Atenção: o relatório é de '+esc(relFichaTxt(i.ficha))+'.</b> ':'')+'vai para '+rot(c)+(c.tecnico?' · '+esc(primeiro(c.tecnico)):'')+(tem[c.id]?' · <b class="troca">substitui o que já estava</b>':''):esc(i.motivo))+'</span></div>'+
        (i.ruim||i.ok?'':'<select data-rc="'+i.k+'" aria-label="Fazenda de '+esc(i.nome)+'"><option value="">Escolha a fazenda</option>'+(i.sug.length?'<optgroup label="Parecidas">'+i.sug.map(function(c){return '<option value="'+esc(c.id)+'">'+rot(c)+'</option>';}).join('')+'</optgroup>':'')+'<optgroup label="Todas as ativas">'+A.map(function(c){return '<option value="'+esc(c.id)+'">'+rot(c)+'</option>';}).join('')+'</optgroup></select>')+
        '<div class="relb">'+(i.html?'<button type="button" class="btn sm ghost" data-rp="'+i.k+'">Ver</button>':'')+(i.ok&&i.como==='manual'?'<button type="button" class="btn sm ghost" data-rt="'+i.k+'">Trocar</button>':'')+'<button type="button" class="btn sm ghost" data-rr="'+i.k+'">Tirar</button></div></div>';};
    box.innerHTML='<div class="ch"><h2>Relatórios de '+esc(relMes(S.rfil.et))+'</h2><span class="sub">confira antes de subir</span></div>'+
      (re.length?'<h3 class="relh warn">'+re.length+' para você resolver</h3>'+re.map(linha).join(''):'')+
      (pr.length?'<h3 class="relh">'+pr.length+(pr.length===1?' pronto':' prontos')+'</h3>'+pr.map(linha).join(''):'')+
      '<div class="relf"><button class="btn gold" id="rGo"'+(pr.length&&!U.indo?'':' disabled')+'>'+ic('upload')+(U.indo?'Subindo '+U.n+' de '+U.tot+'…':!pr.length?'Nenhum pronto para subir':pr.length===1?'Subir 1 relatório':'Subir '+pr.length+' relatórios')+'</button><button class="btn ghost" id="rNo"'+(U.indo?' disabled':'')+'>Cancelar</button>'+(re.length?'<span class="muted">Os que faltam resolver não sobem.</span>':'')+'</div>';
    var de=function(k){return U.itens.filter(function(i){return i.k===k;})[0];};
    if(U.indo)box.querySelectorAll('.relit button,.relit select').forEach(function(b){b.disabled=true;});
    box.querySelectorAll('[data-rc]').forEach(function(s){s.onchange=function(){var i=de(s.dataset.rc);if(!s.value)return;
      if(U.itens.some(function(x){return x!==i&&x.cid===s.value;})){toast('Já há outro arquivo para essa fazenda nesta lista.','alert');s.value='';return;}
      i.cid=s.value;i.ok=true;i.como='manual';i.erro='';relSobeTela();};});
    box.querySelectorAll('[data-rt]').forEach(function(b){b.onclick=function(){var i=de(b.dataset.rt);i.ok=false;i.cid='';relSobeTela();};});
    box.querySelectorAll('[data-rr]').forEach(function(b){b.onclick=function(){U.itens=U.itens.filter(function(i){return i.k!==b.dataset.rr;});relSobeTela();};});
    box.querySelectorAll('[data-rp]').forEach(function(b){b.onclick=function(){var i=de(b.dataset.rp);relQuadro(i.nome,i.html);};});
    $('rNo').onclick=function(){S.relUp=null;relSobeTela();};
    $('rGo').onclick=relSubir;return;
  }
  var ler=function(fl){fl=[].slice.call(fl||[]);if(!fl.length)return;var u=S.relUp={itens:[],lendo:true};relSobeTela();
    Promise.all(fl.map(relAnalisa)).then(function(L){if(S.relUp!==u)return;relRepetidos(L);u.itens=L.sort(function(a,b){return a.nome.localeCompare(b.nome);});u.lendo=false;relSobeTela();});};
  $('rArq').onchange=function(){ler(this.files);};
  var d=$('rDrop');d.ondragover=function(e){e.preventDefault();d.classList.add('on');};d.ondragleave=function(){d.classList.remove('on');};
  d.ondrop=function(e){e.preventDefault();ler(e.dataTransfer.files);};
}
// Arquivo solto fora da área abriria no lugar do Hub.
['dragover','drop'].forEach(function(n){window.addEventListener(n,function(e){if(S.tab==='relatorios')e.preventDefault();});});
function relSubir(){
  var U=S.relUp,D=S.data,et=S.rfil.et,F=U.itens.filter(function(i){return i.ok;}),foi=0;U.indo=true;U.tot=F.length;U.n=0;
  F.reduce(function(p,i){return p.then(function(){U.n++;relSobeTela();
    return readB64(i.file).then(function(b){return call('subir_relatorio',{etapaId:et,clienteId:i.cid,arquivo:i.nome,como:i.como,base64:b});}).catch(function(){return {ok:false,error:'Não consegui ler o arquivo.'};}).then(function(d){
      if(d.ok){foi++;if(S.data===D)relPoe(d.relatorio);U.itens=U.itens.filter(function(x){return x!==i;});}
      else i.erro='Não subiu: '+(d.message||d.error);});});},Promise.resolve()).then(function(){
    U.indo=false;U.fim=foi+(foi===1?' relatório subiu':' relatórios subiram')+' e já '+(foi===1?'aparece':'aparecem')+' para os técnicos.';
    toast(foi+' de '+F.length+' subiram.',foi===F.length?'check':'alert');if(S.tab==='relatorios'&&S.relUp===U){vRelatorios();hydrate($('view'));}});
}

/* ---------- ver ---------- */
function relQuadro(nome,html){
  var o=overlay('<div class="hd">'+ic('doc')+'<h2>'+esc(nome)+'</h2><button class="x" data-x aria-label="Fechar">'+ic('x')+'</button></div><div class="relver"></div>');
  o.querySelector('.box2').classList.add('relbox');o.querySelector('.relver').appendChild(VerRelatorio.quadro(html));}
function relVer(r,b){if(!r)return;b.disabled=true;call('get_anexo',{fileId:r.fileId}).then(function(d){b.disabled=false;
  if(!d.ok){toast(d.message||d.error,'alert');return;}var c=relCli(r.clienteId);relQuadro((c?relNome(c)+' · ':'')+relMes(r.etapaId),VerRelatorio.texto(VerRelatorio.bytes(d.base64)));});}

/* ---------- enviar pelo WhatsApp ---------- */
// Texto do POP do tá-on. O convite só entra para quem tem tá-on nesta coleta (geral ou VIP, pela agenda).
function relMsg(r,c){
  return 'Olá, equipe da fazenda '+nomeFazenda(c)+'! Tudo bem? O seu Relatório Alta CRIA de '+relMes(r.etapaId)+' chegou. É só tocar no link para abrir:\n\n'+REL_URL+r.token+
    '\n\nEste link é só da sua fazenda e vale até '+fmtD(r.expiraEm)+'. Fico à disposição para esclarecer qualquer dúvida.'+
    (relTaon(r,c).vale?'\n\nAproveito para informar que tenho disponibilidade para realizarmos o Alta CRIA tá-on, uma reunião on-line de até 50 minutos, pela plataforma Microsoft Teams, para analisarmos juntos os dados do relatório. Caso tenham interesse, por gentileza, respondam a esta mensagem com SIM, para que possamos dar andamento ao agendamento.':'')+
    '\n\nUm abraço!\n'+nomeSobrenome(S.session.nome);}
function relAbrir(cid,rid){
  var r=rid?relDe(rid):relDoCliente(cid).filter(function(x){return !x.enviadoEm;})[0]||relDoCliente(cid)[0],c=r&&relCli(r.clienteId);
  if(!r||!c){toast('Este cliente ainda não tem relatório.','alert');return;}
  var L=contatosDe(c),tem=L.some(function(x){return telWa(x.tel);}),para=[],txt=relMsg(r,c);
  var o=overlay('');o.addEventListener('click',function(e){if(e.target.closest('[data-x]'))o.remove();});
  function pinta(){
    var t=relTaon(r,c),venc=relVencido(r);
    o.querySelector('.box2').innerHTML='<div class="hd">'+ic('wa')+'<h2>Enviar relatório · '+esc(relNome(c))+'</h2><button class="x" data-x aria-label="Fechar">'+ic('x')+'</button></div>'+
      '<p class="muted" style="margin:0 0 12px;font-size:13px">'+esc(relMes(r.etapaId))+' · arquivo <b>'+esc(r.arquivo)+'</b> · '+esc(cidUf(c))+' · cód. '+esc(c.id)+' <button type="button" class="linkbtn" data-rv="'+esc(r.id)+'" style="padding:0;margin:0 0 0 6px">Ver relatório</button></p>'+
      (venc?'<div class="bnote">O link venceu em '+fmtD(r.expiraEm)+'. <button type="button" class="btn sm" id="reRen">Renovar link</button></div>':
      '<div class="field"><label for="reTxt">Mensagem</label><textarea id="reTxt" rows="9" style="width:100%">'+esc(txt)+'</textarea></div>'+
      (tem?L.map(function(x,i){return telWa(x.tel)?'<div class="ctt"><div class="who"><b>'+esc(x.nome||'(sem nome)')+'</b><span>'+esc([x.funcao,fmtTel(x.tel)].filter(Boolean).join(' · '))+'</span></div><div class="bts"><a class="btn sm gold" target="_blank" rel="noopener" data-rw="'+i+'">'+ic('wa',15)+(para.indexOf(i)>=0?'Abrir de novo':'WhatsApp')+'</a></div></div>':'';}).join('')
        :'<div class="empty">Nenhum telefone na ficha. <button type="button" class="linkbtn" id="rePes">Incluir contato</button></div>')+
      '<div class="relf">'+(r.enviadoEm?'<span class="pill ok">Enviado em '+fmtD(r.enviadoEm)+' por '+esc(primeiro(r.enviadoPor))+'</span><button type="button" class="linkbtn" id="reDes" style="margin:0">Não enviei, desfazer</button>'
        :'<button type="button" class="btn'+(para.length?' gold':' ghost')+'" id="reOk">'+ic('check')+'Já enviei, marcar</button><span class="muted">'+(para.length?'Mandou no WhatsApp? Marque aqui para sair das suas pendências.':'Marque depois de mandar no WhatsApp.')+'</span>')+'</div>')+
      (t.vale?'<div class="relta"><div><b>Tá-on de '+esc(relMes(r.etapaId))+'</b><span>'+(t.ini?'sua janela é de '+fmtD(t.ini).slice(0,5)+' a '+fmtD(t.fim).slice(0,5):'')+'</span></div><button type="button" class="btn" id="reTa">'+ic('meet')+'Marcar o tá-on</button></div>'
        :'<p class="muted pnota">Nesta coleta o tá-on é só para clientes VIP.</p>');
    ligarRel(o);
    var ta=$('reTxt'),links=function(){o.querySelectorAll('[data-rw]').forEach(function(a){a.href=waLink(L[a.dataset.rw].tel,txt);});};links();
    if(ta)ta.oninput=function(){txt=ta.value;links();};
    o.querySelectorAll('[data-rw]').forEach(function(a){a.onclick=function(e){if(txt.indexOf(REL_URL+r.token)<0){e.preventDefault();toast('A mensagem ficou sem o link do relatório.','alert');return;}
      var i=+a.dataset.rw;if(para.indexOf(i)<0)para.push(i);setTimeout(pinta,300);};});
    if($('rePes'))$('rePes').onclick=function(){o.remove();if(S.prog==='integra')setProg('cria');S._fid=c.id;S.ftab='pessoas';openFicha(c.id);};
    if($('reTa'))$('reTa').onclick=function(){o.remove();closeFicha();if(S.prog==='integra')setProg('cria');if(window.TaOn)window.TaOn.abrir(c.id);go('taon');};
    var chama=function(b,acao,corpo,cb){b.disabled=true;var D=S.data;call(acao,corpo).then(function(d){b.disabled=false;if(!d.ok){toast(d.message||d.error,'alert');return;}
      if(S.data!==D)return;r=d.relatorio;relPoe(r);cb(d,D);index();if(document.contains(o))pinta();relAtualiza(c.id);});};
    if($('reRen'))$('reRen').onclick=function(){chama(this,'renovar_relatorio',{id:r.id},function(){txt=relMsg(r,c);toast('Link renovado.');});};
    if($('reOk'))$('reOk').onclick=function(){chama(this,'relatorio_enviado',{id:r.id,etapaNome:relMes(r.etapaId),para:para.map(function(i){return L[i].nome||fmtTel(L[i].tel);})},function(d,D){if(d.acao)D.acoes.push(d.acao);toast('Marcado como enviado e lançado na ficha.');});};
    if($('reDes'))$('reDes').onclick=function(){chama(this,'relatorio_desfazer',{id:r.id},function(d,D){D.acoes=D.acoes.filter(function(a){return a.id!==d.acaoId;});toast('Voltou para a enviar.');});};
  }
  pinta();
}

/* ---------- ficha ---------- */
function fichaRelatoriosHtml(c){var L=relDoCliente(c.id);
  return '<div class="card"><h2 style="margin-bottom:4px">Relatórios</h2><p class="muted" style="margin:0 0 12px">Os relatórios de cada coleta do Alta CRIA.</p>'+
    (L.length?L.map(function(r){return '<div class="colin"><div><b>'+esc(relMes(r.etapaId))+'</b><span>'+esc(r.arquivo)+(r.enviadoEm?' · enviado por '+esc(primeiro(r.enviadoPor))+(r.enviadoPara?' para '+esc(r.enviadoPara):''):'')+'</span></div><div>'+relSit(r)+'</div>'+relBotoes(r)+'</div>';}).join('')
      :'<div class="empty"><div class="ic">'+ic('doc')+'</div>Nenhum relatório ainda.</div>')+'</div>';}

/* ---------- ações prioritárias (hub/js/prioridades.js) ---------- */
window.Relatorios={pendentes:relPendentes,abrir:relAbrir};
if(window.Prio&&window.Prio.fonte)window.Prio.fonte({id:'relatorios',nome:'Enviar relatório',ordem:20,cor:'var(--s2)',ic:'doc',itens:function(){
  return relPendentes().map(function(p){var c=relCli(p.clienteId);
    return {chave:'relatorio:'+p.relatorioId,clienteId:p.clienteId,titulo:'Enviar o relatório de '+relMes(p.etapaId),
      detalhe:contatosDe(c).some(function(x){return telWa(x.tel);})?'':'Sem telefone na ficha',prazo:p.prazo,
      botoes:[{rot:'Enviar',ic:'wa',fn:function(){relAbrir(p.clienteId,p.relatorioId);}}]};});}});
