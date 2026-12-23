/* Alta CRIA Hub — Prospectos e Alta Integra (Prospectos e Novos clientes). Arquivo do hub/index.html dividido em 22/12/2026 (auditoria do bioma).
 * Os arquivos de hub/js/ carregam em ordem e dividem as mesmas variáveis (S, call, render...); o que roda ao abrir
 * fica em inicio.js, que carrega por último. */
'use strict';


/* ---------- Prospectos (14/12/2026) ----------
   Fazendas em conversa para entrar no Alta CRIA. Quem topar segue o formulário normal
   (link pelo WhatsApp e aprovação em Novos). "Não tem interesse" manda para a aba Inativos. */
var FORM_URL='https://altaleite.github.io/cadastro-alta-cria/';
var PST={aberto:['Em conversa',''],formulario:['Formulário enviado','warn'],sem_interesse:['Sem interesse','off'],convertido:['Entrou no programa','ok']};
function msgFormulario(p){return 'Olá'+(p.nome?', '+primeiro(p.nome):'')+'! Aqui é '+nomeSobrenome(S.session.nome)+', da Alta. Para '+(p.fazenda?'a fazenda '+String(p.fazenda).replace(/^fazenda\s+/i,'')+' ':'')+'entrar no Alta CRIA, é só preencher o cadastro neste link: '+FORM_URL;}
function salvarProsp(o,cb){return call('save_prospecto',{prospecto:o}).then(function(d){if(!d.ok){toast(d.message||d.error,'alert');return d;}
  var L=S.data.prospectos,i=L.findIndex(function(x){return x.id===d.prospecto.id;});if(i>=0)L[i]=d.prospecto;else L.push(d.prospecto);if(cb)cb(d.prospecto);return d;});}
function vProspectos(){
  var D=S.data,todos=!!S.session.todos,f=soltaCasc(S.pfil=S.pfil||novoCasc({q:''}),cadastroProg());
  var abertos=function(){return D.prospectos.filter(function(p){return p.status!=='sem_interesse'&&p.status!=='convertido';});};
  $('view').innerHTML='<div class="ph"><div><h1>Prospectos</h1><p>Fazendas em conversa para entrar no Alta CRIA. Quem topar segue o formulário normal.</p></div><div class="act"><button class="btn gold" id="pNovo">'+ic('plus')+'Novo prospecto</button></div></div>'+
    '<div id="pForm"></div><div class="card"><div class="toolbar"><div class="search">'+ic('search')+'<input id="pQ" placeholder="Buscar nome, fazenda, cidade ou telefone" value="'+esc(f.q)+'"></div>'+cascataHtml('pr','Incluído por: todos')+
    '</div><div id="pList"></div></div>';
  function lista(){
    var q=nrm(f.q);
    pinta();
    var L=abertos().filter(function(p){return passaCasc(p,f);})
      .filter(function(p){return !q||nrm([p.nome,p.fazenda,p.municipio,p.regional,p.distrital,p.telefone].join(' ')).indexOf(q)>=0;})
      .sort(function(a,b){return (b.criadoEm||'').localeCompare(a.criadoEm||'');});
    $('pList').innerHTML=L.length?'<div class="cards">'+L.map(function(p){var st=PST[p.status]||PST.aberto,t=telWa(p.telefone);
      return '<div class="pcard"><div class="t"><div class="av2 g">'+esc(ini(p.fazenda||p.nome))+'</div><div style="min-width:0"><b>'+esc(p.nome||p.fazenda)+'</b><span>'+esc(p.fazenda&&p.nome?p.fazenda:'')+'</span></div></div>'+
        '<div><span class="pill '+st[1]+'">'+st[0]+(p.status==='formulario'&&p.statusEm?' em '+fmtD(p.statusEm):'')+'</span></div>'+
        '<div class="kv3">'+[['Cidade',[p.municipio,p.estado].filter(Boolean).join('/')],['Regional',p.regional],['Distrital',p.distrital],['Telefone',fmtTel(p.telefone)],['Incluído por',p.tecnico]].filter(function(x){return x[1];}).map(function(x){return '<div><span>'+x[0]+':</span> '+esc(x[1])+'</div>';}).join('')+
        (p.obs?'<div style="white-space:pre-wrap"><span>Obs.:</span> '+esc(p.obs)+'</div>':'')+'</div>'+
        '<div class="bts">'+(t?'<a class="btn sm ghost" target="_blank" rel="noopener" href="'+esc(waLink(p.telefone))+'">'+ic('wa',15)+'WhatsApp</a><button class="btn sm" data-pf="'+esc(p.id)+'">'+ic('doc',15)+'Enviar formulário</button>':'')+
        '<button class="btn sm ghost" data-pe="'+esc(p.id)+'">Editar</button><button class="btn sm danger" data-pn="'+esc(p.id)+'">Não tem interesse</button></div>'+
        '<div data-pnb="'+esc(p.id)+'" class="hidden"><div class="field" style="margin:4px 0 8px"><label>Motivo (opcional)</label><input data-pm placeholder="Ex.: já usa outro programa"></div><button class="btn sm danger" data-pok="'+esc(p.id)+'">Confirmar: sem interesse</button></div></div>';}).join('')+'</div>'
      :'<div class="empty"><div class="ic">'+ic('target')+'</div>'+(D.prospectos.length?'Nenhum prospecto em aberto com esse filtro.':'Nenhum prospecto ainda. Clique em <b>Novo prospecto</b>.')+'</div>';
    hydrate($('pList'));
    document.querySelectorAll('[data-pf]').forEach(function(b){b.onclick=function(){var p=D.prospectos.filter(function(x){return x.id===b.dataset.pf;})[0];
      window.open(waLink(p.telefone,msgFormulario(p)),'_blank','noopener');salvarProsp({id:p.id,status:'formulario'},function(){toast('Marcado como formulário enviado.');lista();});};});
    document.querySelectorAll('[data-pe]').forEach(function(b){b.onclick=function(){formProsp(D.prospectos.filter(function(x){return x.id===b.dataset.pe;})[0]);};});
    document.querySelectorAll('[data-pn]').forEach(function(b){b.onclick=function(){document.querySelector('[data-pnb="'+b.dataset.pn+'"]').classList.toggle('hidden');};});
    document.querySelectorAll('[data-pok]').forEach(function(b){b.onclick=function(){var box=b.parentNode;b.disabled=true;
      salvarProsp({id:b.dataset.pok,status:'sem_interesse',motivo:box.querySelector('[data-pm]').value.trim()},function(){toast('Movido para Inativos (sem interesse).');lista();}).then(function(){b.disabled=false;});};});
  }
  function formProsp(p){
    var ed=!!p;p=p||{};S._pBase=null;
    $('pForm').innerHTML='<div class="card"><div class="ch"><h2>'+(ed?'Editar prospecto':'Novo prospecto')+'</h2></div>'+
      '<div class="field bsrch"><label for="fpNome">Nome do contato</label><div style="position:relative"><div class="search">'+ic('search')+'<input id="fpNome" autocomplete="off" value="'+esc(p.nome)+'" placeholder="Digite para buscar na lista de clientes da Alta, ou escreva o nome"></div><div class="bsug hidden" id="fpSug"></div></div><div class="muted" id="fpInfo" style="font-size:12px;margin-top:6px"></div><div id="fpNote"></div></div>'+
      '<div class="f3">'+[['fazenda','Fazenda'],['telefone','Telefone (WhatsApp)'],['municipio','Cidade'],['estado','UF'],['regional','Regional'],['distrital','Distrital']].map(function(x){return '<div class="field"><label>'+x[1]+'</label><input data-pk="'+x[0]+'" value="'+esc(p[x[0]])+'"'+(x[0]==='telefone'?' inputmode="tel"':'')+'></div>';}).join('')+'</div>'+
      '<div class="field"><label>Observação</label><textarea data-pk="obs" style="min-height:70px">'+esc(p.obs)+'</textarea></div>'+
      '<div style="display:flex;gap:10px;align-items:center"><button class="btn gold" id="fpSave">'+ic('check')+'Salvar prospecto</button><button class="btn ghost" id="fpCancel">Cancelar</button><span class="err" id="fpErr" style="margin:0"></span></div></div>';
    hydrate($('pForm'));
    ligarBusca($('fpNome'),$('fpSug'),$('fpInfo'),function(it){
      var r=it.base;if(!r){$('fpNome').value=it.hub.cliente;$('fpNote').innerHTML='<div class="bnote warn">'+ic('alert',14)+' <b>'+esc(it.hub.fazenda||it.hub.cliente)+'</b> já está no Alta CRIA.</div>';return;}
      $('fpNome').value=r.cliente;
      var set=function(k,v){var el=document.querySelector('[data-pk="'+k+'"]');if(el&&v)el.value=v;};
      set('municipio',r.municipio);set('estado',r.estado);set('regional',r.regional);set('distrital',r.distrital);
      S._pBase={cpfCnpj:fmtDoc(r.cpfCnpj),origem:'base de vendas da Alta'};
      $('fpNote').innerHTML='<div class="bnote">'+ic('check',14)+' Cliente da Alta: cidade, UF, regional e distrital preenchidos.'+(it.hub?' Atenção: já está no Hub.':'')+'</div>';
    });
    $('fpCancel').onclick=function(){$('pForm').innerHTML='';};
    $('fpSave').onclick=function(){var b=this,o={id:p.id||undefined,nome:$('fpNome').value.trim()};
      document.querySelectorAll('[data-pk]').forEach(function(i){o[i.dataset.pk]=i.value.trim();});
      if(S._pBase){o.cpfCnpj=S._pBase.cpfCnpj;o.origem=S._pBase.origem;}else if(!ed)o.origem='manual';
      if(!o.nome&&!o.fazenda){$('fpErr').textContent='Informe o nome do contato ou da fazenda.';return;}
      b.disabled=true;salvarProsp(o,function(){toast(ed?'Prospecto salvo.':'Prospecto incluído.');$('pForm').innerHTML='';lista();}).then(function(){b.disabled=false;});};
    $('fpNome').focus();window.scrollTo(0,0);
  }
  $('pNovo').onclick=function(){formProsp(null);};
  var pinta=cascata('pr',f,abertos,lista,buscaCasc(f,'pQ'));
  $('pQ').oninput=function(){f.q=this.value;lista();};
  lista();
}


/* ---------- Alta Integra: Prospectos e Novos clientes (21/12/2026) ----------
   Fael: o Hub centraliza o cadastro do Integra (prospectos, novos clientes, clientes com ficha e stakeholding);
   o dash Alta Integra só recebe do Hub quem está ativo e mostra os resultados comerciais.
   Prospecto = linha da aba Integra com status "prospecto". Passar para cliente/sem interesse: Rafael e Ana. */
function intLocal(leve){var c=intParaHub(leve),L=S.data.clientesInt,i=L.findIndex(function(x){return x.id===c.id;});if(i>=0)L[i]=c;else L.push(c);
  if(S.prog==='integra')S.data.clientes=L;index();return c;}
function intStatus(id,status,motivo){var o={id:id,status:status};if(status==='sem_interesse'){o.motivoSaida=motivo||'';o.saidaEm=new Date().toISOString().slice(0,10);}
  return call('save_integra',{cliente:o}).then(function(r){if(!r.ok){toast(r.message||r.error,'alert');return r;}intLocal(r.leve);return r;});}
function novoInt(o){return call('novo_integra',{cliente:o}).then(function(r){if(!r.ok){toast(r.message||r.error,'alert');return r;}intLocal(r.leve);return r;});}
function vProspInt(){
  var D=S.data,todos=!!S.session.todos,f=soltaCasc(S.pifil=S.pifil||novoCasc({q:''}));
  var emConversa=function(){return D.clientes.filter(function(c){return c.status==='prospecto';});};
  $('view').innerHTML='<div class="ph"><div><h1>Prospectos Alta Integra</h1><p>Clientes em conversa para entrar no projeto. Abra a ficha para completar dados, logo e stakeholding.'+(todos?' Quando fechar, use <b>Passar para cliente</b>.':' Quando fechar, avise Rafael ou Ana para passar para cliente.')+'</p></div>'+
    '<div class="act">'+(todos?'<button class="btn ghost" id="piSug">'+ic('trend')+'Ver sugestões</button>':'')+'<button class="btn gold" id="piNovo">'+ic('plus')+'Novo prospecto</button></div></div>'+
    '<div id="piForm"></div><div class="card"><div class="toolbar"><div class="search">'+ic('search')+'<input id="piQ" placeholder="Buscar cliente, cidade, distrital ou técnico" value="'+esc(f.q)+'"></div>'+cascataHtml('pi')+'</div><div id="piList"></div></div>';
  function lista(){
    var q=nrm(f.q);
    pinta();
    var L=emConversa().filter(function(c){return passaCasc(c,f)&&(!q||nrm([c.cliente,c.municipio,c.estado,c.regional,c.distrital,c.tecnico].join(' ')).indexOf(q)>=0);})
      .sort(function(a,b){return String(a.cliente).localeCompare(b.cliente);});
    $('piList').innerHTML=L.length?'<div class="cards">'+L.map(function(c){var dd=jsonOu(c.dados,{});
      return '<div class="pcard"><div class="t click" data-id="'+esc(c.id)+'" style="cursor:pointer">'+avCli(c)+'<div style="min-width:0"><b>'+esc(c.cliente)+'</b><span>'+esc(cidUf(c))+'</span></div></div>'+
        '<div class="kv3">'+[['Regional',c.regional],['Distrital',c.distrital],['Técnico',c.tecnico],['Vacas',Number(soDig(c.vacasLact))?nfmt(c.vacasLact):''],['Pessoas no stakeholding',c.nStake||''],['Prospecto desde',dd.prospectoEm&&fmtD(dd.prospectoEm)]].filter(function(x){return x[1];}).map(function(x){return '<div><span>'+x[0]+':</span> '+esc(x[1])+'</div>';}).join('')+'</div>'+
        '<div class="bts"><button class="btn sm ghost" data-pio="'+esc(c.id)+'">'+ic('doc',15)+'Abrir ficha</button>'+
        (todos?'<button class="btn sm" data-pia="'+esc(c.id)+'">'+ic('check',15)+'Passar para cliente</button><button class="btn sm danger" data-pin="'+esc(c.id)+'">Sem interesse</button>':'')+'</div>'+
        (todos?'<div data-pinb="'+esc(c.id)+'" class="hidden"><div class="field" style="margin:4px 0 8px"><label>Motivo (opcional)</label><input data-pim placeholder="Ex.: fechou com outra empresa"></div><button class="btn sm danger" data-piok="'+esc(c.id)+'">Confirmar: sem interesse</button></div>':'')+'</div>';}).join('')+'</div>'
      :'<div class="empty"><div class="ic">'+ic('target')+'</div>'+(f.q||temCasc(f)?'Nenhum prospecto com esse filtro.':'Nenhum prospecto do Alta Integra. Clique em <b>Novo prospecto</b>'+(todos?' ou veja as sugestões em <b>Novos clientes</b>':'')+'.')+'</div>';
    hydrate($('piList'));bindRows($('piList'));
    document.querySelectorAll('[data-pio]').forEach(function(b){b.onclick=function(){openFicha(b.dataset.pio);};});
    document.querySelectorAll('[data-pia]').forEach(function(b){b.onclick=function(){
      if(b.dataset.ok!=='1'){b.dataset.ok='1';b.innerHTML=ic('check',15)+'Confirmar: entrou no projeto';return;}
      b.disabled=true;intStatus(b.dataset.pia,'ativo').then(function(r){if(r.ok){toast('Passou para cliente do Alta Integra.');lista();}else b.disabled=false;});};});
    document.querySelectorAll('[data-pin]').forEach(function(b){b.onclick=function(){document.querySelector('[data-pinb="'+b.dataset.pin+'"]').classList.toggle('hidden');};});
    document.querySelectorAll('[data-piok]').forEach(function(b){b.onclick=function(){b.disabled=true;
      intStatus(b.dataset.piok,'sem_interesse',b.parentNode.querySelector('[data-pim]').value.trim()).then(function(r){if(r.ok){toast('Movido para Inativos (sem interesse).');lista();}else b.disabled=false;});};});
  }
  function form(){
    S._piBase=null;
    $('piForm').innerHTML='<div class="card"><div class="ch"><h2>Novo prospecto Alta Integra</h2></div>'+
      '<div class="field bsrch"><label for="piNome">Cliente</label><div style="position:relative"><div class="search">'+ic('search')+'<input id="piNome" autocomplete="off" placeholder="Digite para buscar na lista de clientes da Alta, ou escreva o nome"></div><div class="bsug hidden" id="piSugB"></div></div><div class="muted" id="piInfo" style="font-size:12px;margin-top:6px"></div><div id="piNote"></div></div>'+
      '<div class="f3">'+[['municipio','Município'],['estado','UF'],['regional','Regional'],['distrital','Distrital'],['contato1','Contato'],['tel1','Telefone']].map(function(x){return '<div class="field"><label>'+x[1]+'</label><input data-pk="'+x[0]+'"'+(x[0]==='tel1'?' inputmode="tel"':'')+'></div>';}).join('')+
      '<div class="field"><label>Vacas em lactação</label><input data-pk="vacasLact" inputmode="numeric"></div></div>'+
      (todos?'<div class="field"><label>Técnico responsável</label><select id="piTec">'+opcoesTecnico()+'</select></div>':'')+
      '<div class="field"><label>Observação</label><textarea data-pk="obs" style="min-height:70px"></textarea></div>'+
      '<div style="display:flex;gap:10px;align-items:center"><button class="btn gold" id="piSave">'+ic('check')+'Incluir prospecto</button><button class="btn ghost" id="piCancel">Cancelar</button><span class="err" id="piErr" style="margin:0"></span></div></div>';
    hydrate($('piForm'));
    ligarBusca($('piNome'),$('piSugB'),$('piInfo'),function(it){
      var r=it.base;if(!r){$('piNome').value=it.hub.cliente;$('piNote').innerHTML='<div class="bnote warn">'+ic('alert',14)+' <b>'+esc(it.hub.cliente)+'</b> já está no Alta Integra.</div>';return;}
      $('piNome').value=r.cliente;
      var set=function(k,v){var el=document.querySelector('#piForm [data-pk="'+k+'"]');if(el&&v)el.value=v;};
      set('municipio',r.municipio);set('estado',r.estado);set('regional',r.regional);set('distrital',r.distrital);
      S._piBase={cpfCnpj:r.cpfCnpj,origem:'base de vendas da Alta',gerReg:r.gerReg,vendedor:r.vendedor,perfil:r.perfil,ultCompra:r.ult};
      $('piNote').innerHTML='<div class="bnote">'+ic('check',14)+' Cliente da Alta: cidade, UF, regional e distrital preenchidos.'+(it.hub?' Atenção: já está no Alta Integra.':'')+'</div>';
    });
    $('piCancel').onclick=function(){$('piForm').innerHTML='';};
    $('piSave').onclick=function(){var b=this,o={cliente:$('piNome').value.trim()};
      document.querySelectorAll('#piForm [data-pk]').forEach(function(i){o[i.dataset.pk]=i.dataset.pk==='vacasLact'?soDig(i.value):i.value.trim();});
      if(S._piBase)Object.assign(o,S._piBase);else o.origem='manual';
      if($('piTec'))Object.assign(o,lerTecnico($('piTec')));
      if(!o.cliente){$('piErr').textContent='Informe o cliente.';return;}
      b.disabled=true;novoInt(o).then(function(r){b.disabled=false;if(r.ok){toast('Prospecto incluído.');$('piForm').innerHTML='';lista();}});};
    $('piNome').focus();window.scrollTo(0,0);
  }
  $('piNovo').onclick=form;
  if($('piSug'))$('piSug').onclick=function(){go('sugestoes');};
  var pinta=cascata('pi',f,emConversa,lista,buscaCasc(f,'piQ'));
  $('piQ').oninput=function(){f.q=this.value;lista();};
  lista();
}
/* Novos clientes do Alta Integra: as sugestões de entrada que estavam na aba "Novos clientes" do dash Integra.
   21/12/2026 (Fael: "não tem como colocar?" os filtros de ano, produto e sêmen de leite): a base vem do PRÓPRIO
   dash Integra publicado (leite-dashs tools/entradas_hub.py → data/hub/<f>-vendas.bin, mesma chave da lista de
   clientes), por cliente, ano e produto. Os números batem com o dash. Só Rafael e Ana. */
var AN_INST=/\b(SECRETARIA|PREFEITURA|GOVERNO|MUNICIPIO|MINISTERIO|UNIVERSIDADE|UNIV|FACULDADE|ESCOLA|COLEGIO|INSTITUTO|INST|FUNDACAO|EMBRAPA|EPAMIG|EMATER|EMPAER|CODEVASF|ASSISTENCIA TECNICA E EXTENSAO|EMP ASSIST|CIA DE DESENVOLVIMENTO|SINDICATO|ASSOCIACAO|SENAR|SENAI|SEBRAE|CEFET|IFET|ESTADO DE|DEPARTAMENTO|CAMARA|HOSPITAL|IGREJA|DIOCESE|CONGREGACAO|PENITENCIARIA|EXERCITO|POLICIA|CONSORCIO)\b/;
var AN_REV=/\b(COOPERATIVA|COOP|INSEMINACAO|GENETICA|REPRODUCAO|DISTRIBUIDORA|COMERCIO|COMERCIAL|REVENDA|PRODUTOS AGROPECUARIOS|AGRO COM|ATACADO)\b/;
function brl(v){return 'R$ '+Math.round(Number(v)||0).toLocaleString('pt-BR');}
function carregarVendasHub(){
  if(S.vendasHub)return S.vendasHub;
  S.vendasHub=call('base_alta').then(function(d){
    if(!d.ok)throw new Error(d.message||d.error);
    if(d.vazia||!d.fonte){avisoHub('base','A base de vendas da Alta não está ligada no servidor do Hub (propriedade BASE_ALTA_FONTE). A aba Novos clientes do Integra e a busca do Novo cliente ficam sem a lista.');
      throw new Error('a base de vendas não está ligada no servidor do Hub (BASE_ALTA_FONTE)');}
    var f=Object.assign({},d.fonte,{url:String(d.fonte.url).replace(/\.bin(\?.*)?$/,'-vendas.bin')});
    return abrirBase(f).then(function(t){var r=JSON.parse(t);
      r.c.forEach(function(x){x._n=nrm(x[0]);x._s=nrm(x[0]+' '+x[3]);var f=regionalFechada(x[2]);if(f)x[2]=f.para;});return r;});
  }).catch(function(e){S.vendasHub=null;throw e;});
  return S.vendasHub;
}
function vSugInt(){
  if(!S.session.todos){go('prospectos');return;}
  var f=S.sgf=S.sgf||{ano:'',prod:'',n:50,perfil:'LA',tipo:'TODOS',inst:true,rev:false,sl:true,reg:'',dist:'',q:''};
  $('view').innerHTML='<div class="ph"><div><h1>Novos clientes Alta Integra</h1><p>Sugestões de entrada: clientes da Alta que ainda não estão no projeto, do maior para o menor faturamento. Use <b>Levar para Prospectos</b> para começar a conversa.</p></div></div>'+
    '<div class="card"><div id="sgCtl" class="toolbar" style="align-items:flex-end"></div><div id="sgObs" class="muted" style="font-size:12.5px;margin:-4px 0 12px"></div><div id="sgList"><div class="loading"><div class="spin"></div>Carregando a base de vendas…</div></div></div>';
  Promise.all([carregarVendasHub(),carregarBase().catch(function(){return null;})]).then(function(x){
    var V=x[0],B=x[1];if(S.tab!=='sugestoes')return;
    var docPor={};if(B&&B.rows)B.rows.forEach(function(r){if(r._d&&!docPor[r._n])docPor[r._n]=r;});
    if(!f.ano||V.anos.indexOf(Number(f.ano))<0)f.ano=String(V.anos[0]);
    // Regional e Distrital em cascata: cada um só oferece o que existe com o outro já escolhido (Fael, 22/12/2026).
    var regs={},dists={},cascata=function(){regs={};dists={};V.c.forEach(function(c){if(c[2]&&(!f.dist||c[1]===f.dist))regs[c[2]]=1;if(c[1]&&(!f.reg||c[2]===f.reg))dists[c[1]]=1;});
      if(f.reg)regs[f.reg]=1;if(f.dist)dists[f.dist]=1;};cascata();
    var opsDe=function(obj,cur,todos){return '<option value="">'+todos+'</option>'+Object.keys(obj).sort().map(function(v){return '<option'+(v===cur?' selected':'')+'>'+esc(v)+'</option>';}).join('');};
    var so=function(id,lbl,obj,cur,todos){return '<div class="field" style="margin:0"><label>'+lbl+'</label><select id="'+id+'">'+opsDe(obj,cur,todos)+'</select></div>';};
    var sel=function(id,lbl,ops,cur){return '<div class="field" style="margin:0"><label>'+lbl+'</label><select id="'+id+'">'+ops.map(function(o){return '<option value="'+esc(o[0])+'"'+(String(o[0])===String(cur)?' selected':'')+'>'+esc(o[1])+'</option>';}).join('')+'</select></div>';};
    var cb=function(id,lbl,on,tip){return '<label title="'+esc(tip)+'" style="display:flex;gap:6px;align-items:center;font-size:13px"><input type="checkbox" id="'+id+'" style="width:auto"'+(on?' checked':'')+'>'+lbl+'</label>';};
    $('sgCtl').innerHTML='<div class="search" style="flex:1;min-width:200px">'+ic('search')+'<input id="sgQ" placeholder="Buscar cliente ou cidade" value="'+esc(f.q)+'"></div>'+
      sel('sgAno','Ano',V.anos.map(function(a){return [a,a];}),f.ano)+
      sel('sgProd','Produto',[['','Faturamento geral']].concat(V.nomes.map(function(n,i){return [String(i),n];})),f.prod)+
      so('sgReg','Regional',regs,f.reg,'Todas')+so('sgDist','Distrital',dists,f.dist,'Todos')+
      sel('sgPerfil','Perfil',[['LA','Leite e Ambos'],['CORTE','Só Corte'],['TODOS','Todos']],f.perfil)+
      sel('sgTipo','Tipo',[['TODOS','Todos'],['PF','Pessoa física (CPF)'],['PJ','Pessoa jurídica (CNPJ)']],f.tipo)+
      '<div class="field" style="margin:0;width:110px"><label>Nº de clientes</label><input id="sgN" type="number" min="1" max="500" value="'+f.n+'"></div>'+
      cb('sgSl','só quem já comprou sêmen de leite',f.sl,'Só quem já comprou sêmen de leite (europeu ou tropical) em qualquer ano da base. Quem comprou só Colostro, Alta LYTE etc. sai da lista.')+
      cb('sgInst','ocultar órgãos públicos, institutos e fundações',f.inst,'Esconde nomes com SECRETARIA, PREFEITURA, UNIVERSIDADE, INSTITUTO, FUNDACAO, EMBRAPA, ASSOCIACAO etc. Busca por palavras no nome, pode errar.')+
      cb('sgRev','ocultar revendas e cooperativas',f.rev,'Esconde nomes com COOPERATIVA, DISTRIBUIDORA, COMERCIAL, INSEMINACAO, GENETICA etc.');
    function lista(){
      var ano=String(f.ano),pi=f.prod===''?-1:Number(f.prod),mm=V.maxM[ano],per=mm>=0?'jan–'+String(V.meses[mm]||'').toLowerCase()+'/'+ano:ano;
      $('sgObs').innerHTML='Faturamento líquido de devoluções em '+esc(per)+', a mesma base e a mesma conta da aba que estava no dash Alta Integra (produtos do departamento Leite). Ficam de fora os clientes que já estão no Alta Integra (ativos, prospectos, saídas ou sem interesse). Perfil e tipo vêm do cadastro de vendas; órgãos e revendas, só pelo nome.';
      var H={};S.data.clientesInt.forEach(function(c){if(c.status!=='excluido')H[nrm(c.cliente)]=c;});
      var q=nrm(f.q),val=function(c){var v=c[7][ano];if(!v)return 0;if(pi>=0)return v[pi];var t=0;v.forEach(function(z){t+=z;});return t;};
      var tot=function(c){var v=c[7][ano],t=0;if(v)v.forEach(function(z){t+=z;});return t;};
      var L=V.c.filter(function(c){
        if(!(val(c)>0))return false;if(H[c._n])return false;
        if(f.reg&&c[2]!==f.reg)return false;if(f.dist&&c[1]!==f.dist)return false;
        if(f.perfil==='LA'&&c[4]===0)return false;if(f.perfil==='CORTE'&&c[4]!==0)return false;
        if(f.tipo==='PF'&&c[5]!==0)return false;if(f.tipo==='PJ'&&c[5]!==1)return false;
        if(f.sl&&!c[6])return false;if(f.inst&&AN_INST.test(c._n))return false;if(f.rev&&AN_REV.test(c._n))return false;
        if(q&&c._s.indexOf(q)<0)return false;return true;})
        .sort(function(a,b){return val(b)-val(a);}).slice(0,Math.max(1,Math.min(500,Number(f.n)||50)));
      var mix=function(c){var v=c[7][ano]||[];return V.nomes.filter(function(n,i){return v[i]>0;}).join(', ');};
      $('sgList').innerHTML=L.length?'<div class="tblw"><table class="t"><thead><tr><th>#</th><th>Cliente</th><th class="n">'+(pi>=0?esc(V.nomes[pi]):'Faturamento geral')+'</th>'+(pi>=0?'<th class="n">Faturamento geral</th>':'')+'<th>Produtos que compra</th><th>Distrital</th><th>Regional</th><th>Cidade</th><th></th></tr></thead><tbody>'+
        L.map(function(c,i){return '<tr><td class="n">'+(i+1)+'</td><td><b>'+esc(c[0])+'</b></td><td class="n">'+brl(val(c))+'</td>'+(pi>=0?'<td class="n">'+brl(tot(c))+'</td>':'')+
          '<td style="font-size:12.5px">'+esc(mix(c))+'</td><td>'+esc(c[1])+'</td><td>'+esc(c[2])+'</td><td>'+esc(c[3])+'</td>'+
          '<td class="n"><button class="btn sm gold" data-sg="'+i+'">'+ic('plus',14)+'Levar para Prospectos</button></td></tr>';}).join('')+'</tbody></table></div>'
        :'<div class="empty">Nenhum cliente com esses filtros.</div>';
      hydrate($('sgList'));
      document.querySelectorAll('[data-sg]').forEach(function(b){b.onclick=function(){var c=L[Number(b.dataset.sg)],r=docPor[c._n]||{};b.disabled=true;
        var m=/^(.*)-([A-Z]{2})$/.exec(c[3]||'');
        novoInt({cliente:c[0],municipio:r.municipio||(m?m[1]:c[3]),estado:r.estado||(m?m[2]:''),regional:c[2],distrital:c[1],cpfCnpj:r._d||'',origem:'Novos clientes (base de vendas)',gerReg:r.gerReg||'',vendedor:r.vendedor||'',perfil:r.perfil||'',ultCompra:r.ult||''})
          .then(function(x){if(x.ok){toast(c[0]+' foi para Prospectos.');var tr=b.closest('tr');if(tr)tr.style.opacity='.45';b.outerHTML='<span class="pill ok">Em Prospectos</span>';}else b.disabled=false;});};});
    }
    var liga=function(id,k,tipo){var el=$(id);el[tipo==='txt'?'oninput':'onchange']=function(){f[k]=tipo==='cb'?el.checked:el.value;lista();};};
    liga('sgQ','q','txt');liga('sgAno','ano');liga('sgProd','prod');liga('sgPerfil','perfil');liga('sgTipo','tipo');liga('sgN','n');
    [['sgReg','reg'],['sgDist','dist']].forEach(function(x){$(x[0]).onchange=function(){f[x[1]]=this.value;cascata();$('sgReg').innerHTML=opsDe(regs,f.reg,'Todas');$('sgDist').innerHTML=opsDe(dists,f.dist,'Todos');lista();};});
    liga('sgSl','sl','cb');liga('sgInst','inst','cb');liga('sgRev','rev','cb');
    lista();
  }).catch(function(e){$('sgList').innerHTML='<div class="err">Não consegui abrir a base de vendas: '+esc(e.message)+'</div>';});
}
