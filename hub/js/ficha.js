/* Alta CRIA Hub — base de clientes da Alta e ficha do cliente. Arquivo do hub/index.html dividido em 22/12/2026 (auditoria do bioma).
 * Os arquivos de hub/js/ carregam em ordem e dividem as mesmas variáveis (S, call, render...); o que roda ao abrir
 * fica em inicio.js, que carrega por último. */
'use strict';


/* ---------- base de clientes da Alta (busca do Novo cliente) ----------
   Lista de todos os clientes da Alta com venda de 2025 em diante (Power BI + zip distrital).
   Vem do servidor uma vez por sessão, compactada. Ao escolher um nome, a ficha nova
   já sai preenchida com titular, CPF/CNPJ, cidade, UF e regional. */
function nrm(s){return String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toUpperCase().replace(/[^A-Z0-9 ]+/g,' ').replace(/\s+/g,' ').trim();}
function fmtDoc(d){d=String(d||'').replace(/\D/g,'');if(d.length===11)return d.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/,'$1.$2.$3-$4');if(d.length===14)return d.replace(/(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})/,'$1.$2.$3/$4-$5');return d;}
function b64bytes(b64){var bin=atob(b64),u=new Uint8Array(bin.length);for(var i=0;i<bin.length;i++)u[i]=bin.charCodeAt(i);return u;}
/* O arquivo é IV(12) + AES-256-GCM(gzip(csv)), publicado junto com os dashs (leite-dashs/data/hub).
   A chave vem do servidor do Hub, só para quem fez login. */
function abrirBase(f){
  return fetch(f.url,{cache:'no-cache'}).then(function(r){if(!r.ok)throw new Error('arquivo da lista não encontrado ('+r.status+')');return r.arrayBuffer();})
    .then(function(buf){var u=new Uint8Array(buf);
      return crypto.subtle.importKey('raw',b64bytes(f.k),'AES-GCM',false,['decrypt']).then(function(key){
        return crypto.subtle.decrypt({name:'AES-GCM',iv:u.slice(0,12),additionalData:new TextEncoder().encode(f.aad||'hub')},key,u.slice(12));});})
    .then(function(gz){return new Response(new Blob([gz]).stream().pipeThrough(new DecompressionStream('gzip'))).text();});
}
// Regional que fechou (aba Representantes, papel Fechada): a base de vendas ainda traz a antiga, o Hub mostra a que ficou com os clientes.
function regionalFechada(reg){return ((S.data&&S.data.regFechadas)||{})[nrm(reg).toLowerCase()]||null;}
function carregarBase(){
  if(S.base)return S.base;
  S.base=call('base_alta').then(function(d){
    if(!d.ok)throw new Error(d.message||d.error);
    if(d.vazia||!d.fonte){avisoHub('base','A base de vendas da Alta não está ligada no servidor do Hub (propriedade BASE_ALTA_FONTE). A aba Novos clientes do Integra e a busca do Novo cliente ficam sem a lista.');return {rows:[],info:null};}
    return abrirBase(d.fonte).then(function(t){
      var rows=parseCSV(t),ult='';rows.forEach(function(r){r._n=nrm(r.cliente);r._d=String(r.cpfCnpj||'').replace(/\D/g,'');r.valor=Number(r.valor)||0;if(r.ult>ult)ult=r.ult;var f=regionalFechada(r.regional);if(f){r.regional=f.para;r.gerReg=f.gerReg;}});
      return {rows:rows,info:{ult:ult}};});
  }).catch(function(e){S.base=null;throw e;});
  return S.base;
}
function hubPorNome(){var m={};(S.data.clientes||[]).forEach(function(c){[c.cliente,c.fazenda].forEach(function(n){var k=nrm(n);if(k)m[k]=c;});var d=String(c.cpfCnpj||'').replace(/\D/g,'');if(d)m['#'+d]=c;});return m;}
function noHub(r,H){return H[r._n]||(r._d&&H['#'+r._d])||null;}
/* q: texto digitado. Devolve até n itens: clientes do Hub primeiro, depois a base da Alta (começa com > contém; maior valor vendido antes). */
function buscaBase(q,B,n){
  var t=nrm(q).split(' ').filter(Boolean),dq=String(q).replace(/\D/g,'');if(!t.length&&dq.length<4)return [];
  var H=hubPorNome(),out=[],vistos={};
  function bate(txt,doc){if(dq.length>=4&&doc&&doc.indexOf(dq)>=0)return true;for(var i=0;i<t.length;i++)if(txt.indexOf(t[i])<0)return false;return true;}
  (S.data.clientes||[]).forEach(function(c){var txt=nrm([c.cliente,c.fazenda,c.municipio].join(' '));
    if(bate(txt,String(c.cpfCnpj||'').replace(/\D/g,''))){out.push({hub:c,sc:nrm(c.cliente).indexOf(t[0]||'')===0?0:1});vistos[nrm(c.cliente)]=1;}});
  out.sort(function(a,b){return a.sc-b.sc;});out=out.slice(0,4);
  var r2=[];
  ((B&&B.rows)||[]).forEach(function(r){if(vistos[r._n])return;if(bate(r._n+' '+nrm(r.municipio),r._d))r2.push({base:r,hub:noHub(r,H),sc:r._n.indexOf(t[0]||'')===0?0:1});});
  r2.sort(function(a,b){return a.sc-b.sc||b.base.valor-a.base.valor;});
  return out.concat(r2.slice(0,n-out.length));
}
function sugHtml(it){
  if(it.base){var r=it.base;
    return '<b>'+(it.hub?'<span class="tag hub">já no Hub</span>':'')+esc(r.cliente)+'</b><small>'+esc([r.municipio&&(r.municipio+(r.estado?'/'+r.estado:'')),r.regional,r.cpfCnpj&&fmtDoc(r.cpfCnpj),r.ult&&('última compra '+fmtD(r.ult))].filter(Boolean).join(' · '))+'</small>';}
  var c=it.hub;return '<b><span class="tag hub">já no Hub</span>'+esc(c.fazenda||c.cliente)+'</b><small>'+esc([c.cliente,c.municipio&&(c.municipio+(c.estado?'/'+c.estado:'')),c.tecnico].filter(Boolean).join(' · '))+'</small>';
}
/* Liga a caixa de busca: inp = input, box = div de sugestões, pick(item) ao escolher. */
function ligarBusca(inp,box,info,pick){
  var B=null,itens=[],sel=-1;
  function mostra(){
    var q=inp.value.trim();
    if(q.length<2){box.classList.add('hidden');return;}
    itens=buscaBase(q,B,12);sel=-1;
    box.innerHTML=itens.length?itens.map(function(it,i){return '<button type="button" data-i="'+i+'">'+sugHtml(it)+'</button>';}).join(''):'<div class="vazio">'+(B?'Nenhum cliente da Alta com esse nome. Preencha os dados abaixo à mão.':'Carregando a lista de clientes…')+'</div>';
    box.classList.remove('hidden');
    box.querySelectorAll('button').forEach(function(b){b.onmousedown=function(e){e.preventDefault();escolhe(Number(b.dataset.i));};});
  }
  function escolhe(i){var it=itens[i];if(!it)return;box.classList.add('hidden');pick(it);}
  inp.oninput=mostra;inp.onfocus=mostra;
  inp.onblur=function(){setTimeout(function(){box.classList.add('hidden');},150);};
  inp.onkeydown=function(e){var bs=box.querySelectorAll('button');if(!bs.length)return;
    if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();sel=(sel+(e.key==='ArrowDown'?1:-1)+bs.length)%bs.length;bs.forEach(function(b,j){b.classList.toggle('on',j===sel);});bs[sel].scrollIntoView({block:'nearest'});}
    else if(e.key==='Enter'){e.preventDefault();escolhe(sel<0?0:sel);}};
  info.textContent='Carregando a lista de clientes da Alta…';
  carregarBase().then(function(b){B=b;
    info.innerHTML=b.rows.length?'<b>'+b.rows.length.toLocaleString('pt-BR')+'</b> clientes da Alta (compras de 2025'+(b.info&&b.info.ult?' até '+esc(fmtD(b.info.ult)):' em diante')+')'+' e os '+S.data.clientes.length+' do Hub. Digite nome, cidade ou CPF/CNPJ.'
      :'A lista de clientes da Alta ainda não está ligada no servidor do Hub. Por enquanto a busca mostra só quem já está no Hub.';
    if(document.activeElement===inp)mostra();
  }).catch(function(e){info.textContent='Não consegui carregar a lista de clientes da Alta ('+(e.message||'erro')+'). A busca mostra só quem já está no Hub.';B={rows:[]};});
}
/* ---------- Ficha ---------- */
var FIELDS=[['fazenda','Fazenda'],['municipio','Município'],['estado','UF'],['entrada','Entrada no programa'],['cpfCnpj','CPF/CNPJ'],['vip','VIP (SIM/NÃO)'],['altaIntegra','AltaIntegra (SIM/NÃO)']];
var nova={tipo:null,files:[],part:[],outras:[],data:'',resumo:'',pontos:''};
function soDig(v){return String(v==null?'':v).replace(/\D/g,'');}
function milhar(v){var d=soDig(v);return d?Number(d).toLocaleString('pt-BR'):'';}
function jsonOu(v,def){if(v==null||v==='')return def;try{var x=JSON.parse(v);return x==null?def:x;}catch(e){return def;}}
// Participantes: lista [{nome,funcao}] (novo) ou texto livre (lançamentos antigos).
function partLista(p){if(!p)return [];if(Array.isArray(p))return p;var x=jsonOu(p,null);return Array.isArray(x)?x:null;}
function partTexto(p){var l=partLista(p);if(l===null)return String(p||'');return l.map(function(x){return x.nome?x.nome+(x.funcao?' ('+x.funcao+')':''):x.funcao||'?';}).join(', ');}
function detalhes(a){var d=jsonOu(a.detalhes,{});return d&&typeof d==='object'?d:{};}
// Contatos da fazenda: coluna "contatos" (JSON). Clientes antigos: monta a partir de contato1/2.
function contatosDe(c){
  var l=jsonOu(c.contatos,null);if(Array.isArray(l)&&l.length)return l;
  var o=[];
  if(c.contato1||c.tel1)o.push({nome:c.contato1||'',funcao:c.cargo1||'',tel:c.tel1||'',email:''});
  if(c.contato2||c.tel2)o.push({nome:c.contato2||'',funcao:c.cargo2||'',tel:c.tel2||'',email:''});
  if(c.email){if(o[0]&&!o[0].email)o[0].email=c.email;else o.push({nome:'',funcao:'',tel:'',email:c.email});}
  return o;
}
function telWa(t){var d=soDig(t);if(d.length<8)return '';if(d.length>=12&&d.indexOf('55')===0)return d;return '55'+d.replace(/^0+/,'');}
function fmtTel(t){var d=soDig(t).replace(/^55(?=\d{10,11}$)/,'');if(d.length===11)return '('+d.slice(0,2)+') '+d.slice(2,7)+'-'+d.slice(7);if(d.length===10)return '('+d.slice(0,2)+') '+d.slice(2,6)+'-'+d.slice(6);return String(t||'');}
function waLink(tel,txt){return 'https://wa.me/'+(tel?telWa(tel):'')+(txt?'?text='+encodeURIComponent(txt):'');}
function nomeSobrenome(n){var p=String(n||'').trim().split(/\s+/).filter(Boolean);return p.length>1?p[0]+' '+p[p.length-1]:(p[0]||'');}
function nomeFazenda(c){return String(c.fazenda||c.cliente||'').replace(/^fazenda\s+/i,'').trim();}
// Mensagens do WhatsApp (texto do Fael, 14/12/2026). Abrem já escritas; dá para editar antes de enviar.
function msgBoasVindas(c){
  return 'Olá, equipe da fazenda '+nomeFazenda(c)+'! Aqui é '+nomeSobrenome(c.tecnico||S.session.nome)+', técnico de leite da Alta e serei responsável técnico de vocês no Alta CRIA. Sejam muito bem-vindos (as) ao programa! Qualquer dúvida, é só chamar por aqui. Aproveitando, fiquem atentos ao código de vocês no programa, que é '+c.id+'.';
}
var MSG_REGRAS='Contrato de Convivência do Grupo WhatsApp - Alta CRIA.\nEste grupo tem como objetivo compartilhar experiências, informações e comentários referentes ao Alta CRIA e a criação de bezerras. Quaisquer outros comentários fora deste tema NÃO devem ser postados neste grupo. Esta é a nossa regra! Qualquer assunto que esteja ligado a política, religião, futebol, correntes e demais temas NÃO serão bem-vindos neste grupo. Podendo o participante ser excluído do mesmo. Sejamos produtivos, evitem o desnecessário!';
function copiar(t){(navigator.clipboard?navigator.clipboard.writeText(t):Promise.reject()).then(function(){toast('Texto copiado.');},function(){toast('Não consegui copiar. Selecione o texto e copie à mão.','alert');});}
function overlay(html){var o=document.createElement('div');o.className='ovl';o.innerHTML='<div class="box2">'+html+'</div>';document.body.appendChild(o);
  o.addEventListener('click',function(e){if(e.target===o||e.target.closest('[data-x]'))o.remove();});return o;}
function abrirContatos(c){
  var L=contatosDe(c);
  var o=overlay('<div class="hd">'+ic('wa')+'<h2>WhatsApp · '+esc(c.fazenda||c.cliente)+'</h2><button class="x" data-x aria-label="Fechar">'+ic('x')+'</button></div>'+
    '<p class="muted" style="margin:0 0 12px;font-size:13px">Mande as boas-vindas para cada cadastro de WhatsApp da fazenda. As regras são para o grupo do Alta CRIA: use <b>Enviar ao grupo</b> e escolha o grupo no WhatsApp.</p>'+
    (L.length?L.map(function(x){var t=telWa(x.tel);
      return '<div class="ctt"><div class="who"><b>'+esc(x.nome||'(sem nome)')+'</b><span>'+esc([x.funcao,fmtTel(x.tel),x.email].filter(Boolean).join(' · '))+'</span></div><div class="bts">'+
        (t?'<a class="btn sm ghost" target="_blank" rel="noopener" href="'+esc(waLink(x.tel))+'">'+ic('chat',15)+'Conversar</a><a class="btn sm gold" target="_blank" rel="noopener" href="'+esc(waLink(x.tel,msgBoasVindas(c)))+'">'+ic('wa',15)+'Boas-vindas</a><a class="btn sm ghost" target="_blank" rel="noopener" href="'+esc(waLink(x.tel,MSG_REGRAS))+'">'+ic('list',15)+'Regras</a>'+(window.btnLembrete?btnLembrete(c,x):''):'<span class="muted" style="font-size:12.5px">sem telefone</span>')+'</div></div>';}).join('')
      :'<div class="empty">Nenhum contato cadastrado. Inclua na aba Dados da ficha.</div>')+
    NovoCli.contatosHtml(c)+
    '<div class="card" style="margin:14px 0 0;background:#FAFBFE"><h2 style="margin-bottom:8px">Regras do grupo do WhatsApp</h2><div style="white-space:pre-wrap;font-size:13px;color:var(--ink-2)">'+esc(MSG_REGRAS)+'</div>'+
    '<div style="display:flex;gap:8px;margin-top:10px;flex-wrap:wrap"><a class="btn sm" target="_blank" rel="noopener" href="'+esc(waLink('',MSG_REGRAS))+'">'+ic('wa',15)+'Enviar ao grupo</a><button class="btn sm ghost" data-cp="r">'+ic('copy',15)+'Copiar regras</button><button class="btn sm ghost" data-cp="b">'+ic('copy',15)+'Copiar boas-vindas</button></div></div>');
  NovoCli.ligaContatos(o,c);
  o.querySelectorAll('[data-cp]').forEach(function(b){b.onclick=function(){copiar(b.dataset.cp==='r'?MSG_REGRAS:msgBoasVindas(c));};});
}
// Linha do tempo: ações + data do questionário online (vem sozinha da planilha de controle).
function itensTl(c){
  var l=(S.data.acoesPor[c.id]||[]).slice(),q=questDe(c);
  if(q&&!l.some(function(a){return a.tipo==='Questionário respondido'&&a.data===q;}))l.push({id:'',tipo:'Questionário respondido',data:q,virtual:true,criadoEm:''});
  return l.sort(function(a,b){return a.data<b.data?1:a.data>b.data?-1:((b.criadoEm||'').localeCompare(a.criadoEm||''));});
}
function openFicha(id,modo){
  var D=S.data, c=D.byId[id];
  if(!c){toast('Cliente não encontrado na sua lista do Hub.','alert');return;}
  if(modo==='nova'){S.ftab='nova';nova={tipo:null,files:[],part:[],outras:[],data:'',resumo:'',pontos:''};}
  else if(!S._fid||S._fid!==id){S.ftab='dados';nova={tipo:null,files:[],part:[],outras:[],data:'',resumo:'',pontos:''};}
  S._fid=id;
  var tl=itensTl(c), notas=D.notasPor[id]||[];
  if(c.prog==='integra'){var kc=intCache(c.id);if(kc)c.nStake=(jsonOu(kc.x.stake,[])||[]).length;}
  var vac=Number(soDig(c.vacasLact)),lei=Number(soDig(c.leiteDia));
  var adm=S.session.perfil==='admin';
  // Ficha em janela centrada (23/12/2026): trilho à esquerda com quem é o cliente, os números e o menu; à direita o conteúdo.
  // Mesma ordem de menu e mesma aba de entrada nos dois programas; a logo e a cor dizem em qual deles a pessoa está.
  var integ=c.prog==='integra',num=function(v,r,id){return '<div><span>'+r+'</span><b'+(id?' id="'+id+'"':'')+'>'+v+'</b></div>';};
  var nPes=integ?(c.nStake||0):contatosDe(c).filter(function(x){return x.nome;}).length;
  var abas=[['dados','doc','Dados do cliente'],['pessoas','users',(integ?'Stakeholders (':'Pessoas (')+nPes+')'],['tl','clock','Linha do tempo ('+tl.length+')']]
    .concat(integ?[]:[['coletas','cal','Coletas'],['rel','chart','Relatórios ('+relDoCliente(c.id).length+')']],[['notas','note','Notas ('+notas.length+')']]);
  var trilho='<aside class="ftrilho"><img class="fprog" src="assets/'+(integ?'alta-integra.png" alt="Alta Integra"':'alta-cria.png" alt="Alta CRIA"')+'>'+
    '<div class="fquem"><div class="av2">'+esc(ini(c.fazenda||c.cliente))+'</div><div><h2>'+esc(c.fazenda||c.cliente)+'</h2><div class="sub">'+esc([subCli(c),'cód. '+c.id].filter(Boolean).join(' · '))+'</div></div></div>'+
    '<div class="badges">'+statusPill(c)+(integ?'':'<button class="pill vip-tg'+(c.vip==='SIM'?' vip':'')+'" id="fVip" title="'+(c.vip==='SIM'?'Tirar o VIP':'Marcar como VIP')+'">'+(c.vip==='SIM'?'★ VIP':'☆ Marcar VIP')+'</button>')+((D.par||{})[c.id]?'<button class="pill" id="fPar" title="Abrir a ficha deste cliente no outro programa">'+(integ?'Também no Alta CRIA ↗':'Também no Alta Integra ↗')+'</button>':(c.altaIntegra==='SIM'?'<span class="pill">AltaIntegra</span>':''))+'</div>'+
    '<div class="act"><button class="btn gold'+(S.ftab==='nova'?' on':'')+'" data-ft="nova">'+ic('plus',16)+'Registrar ação</button><button class="btn ghost" id="fWa" title="Contatos da fazenda, boas-vindas e regras do grupo">'+ic('wa',16)+'WhatsApp</button></div>'+
    '<nav class="ftabs" aria-label="Partes da ficha">'+abas.map(function(t){return '<button data-ft="'+t[0]+'" class="'+(S.ftab===t[0]?'on':'')+'">'+ic(t[1],16)+'<span>'+t[2]+'</span></button>';}).join('')+'</nav>'+
    '<div class="stats">'+num(c.tecnico?esc(nomeSobrenome(c.tecnico)):'—','Técnico')+num(nfmt(vac),'Vacas em lactação')+(integ?num(nfmt(Number(soDig(c.vacasProj))),'Vacas no projeto'):num(nfmt(lei),'Litros/dia')+num(vac&&lei?(lei/vac).toFixed(1).replace('.',','):'—','L/vaca/dia'))+num(nAno(c,S.ano),'Ações em '+S.ano)+num(esc(rel(ultima(c))),'Último registro')+'</div></aside>';
  var titulo=S.ftab==='nova'?'Registrar ação':abas.filter(function(t){return t[0]===S.ftab;}).map(function(t){return t[2];})[0]||'';
  var body='';
  if(S.ftab==='tl'){
    body=tl.length?'<ul class="tl">'+tl.map(function(a){var at=jsonOu(a.anexos,[]),det=detalhes(a),pt=partTexto(a.participantes),np=Number(det.nPart)||0;
      return '<li><span class="dot" style="background:'+tCor(a.tipo)+'">'+ic(tIc(a.tipo),16)+'</span><div class="box"><div class="t1"><b>'+esc(a.tipo)+'</b>'+(a.ciclo?'<span class="pill">'+esc(a.ciclo)+'</span>':'')+(det.situacao==='agendada'?'<button class="pill warn" data-ar="'+esc(a.id)+'" title="Registrar, remarcar ou cancelar">Agendada ↗</button>':det.situacao==='cancelada'?'<span class="pill off">Cancelada</span>':'')+'<span class="when">'+fmtD(a.data)+(det.hora?' · '+esc(det.hora):'')+'</span></div>'+
        '<div class="m">'+(a.virtual?'data do controle do questionário online':'por '+esc(a.autorNome))+(outroProg(c,a.clienteId)?' <span class="pill">lançada no '+outroProg(c,a.clienteId)+'</span>':'')+'</div>'+
        (pt||np?'<div class="m">Participantes'+(np?' ('+np+')':'')+(pt?': '+esc(pt):'')+'</div>':'')+(a.resumo?'<div class="x">'+esc(a.resumo)+'</div>':'')+
        (det.pontos?'<div class="x"><b>Pontos de atenção:</b> '+esc(det.pontos)+'</div>':'')+
        at.map(function(f){return '<button class="att" data-f="'+esc(f.fileId)+'">'+ic('clip',14)+esc(f.nome)+'</button>';}).join('')+
        (!a.virtual&&(a.autorEmail===S.session.email||adm)?'<button class="del" title="Excluir ação" aria-label="Excluir ação" data-del="'+esc(a.id)+'">'+ic('trash',15)+'</button>':'')+'</div></li>';}).join('')+'</ul>'
      :'<div class="card"><div class="empty"><div class="ic">'+ic('clock')+'</div><b>Nenhuma ação registrada ainda</b><div style="margin:4px 0 12px">Registre a primeira visita ou reunião deste cliente.</div><button class="btn gold" data-ft="nova">'+ic('plus')+'Registrar ação</button></div></div>';
  } else if(S.ftab==='nova'){
    nova.tipo=nova.tipo||D.tipos[0];
    body='<div class="card"><h2 style="margin-bottom:12px">O que foi feito?</h2><div class="chips">'+D.tipos.map(function(t){return '<button class="chip'+(t===nova.tipo?' on':'')+'" data-tp="'+esc(t)+'"><span class="dot" style="background:'+tCor(t)+'">'+ic(tIc(t),15)+'</span>'+esc(curto(t))+'</button>';}).join('')+'</div><div id="novaBox"></div></div>';
  } else if(S.ftab==='pessoas'){
    body='<div id="ppBox"><div class="card"><div class="loading"><div class="spin"></div>Carregando as pessoas…</div></div></div>';
  } else if(S.ftab==='dados'&&c.prog==='integra'){
    body='<div class="card" id="iDados"><div class="loading"><div class="spin"></div>Carregando a ficha do Integra…</div></div>';
  } else if(S.ftab==='dados'){
    var podeTec=S.session.todos||adm;
    var tecOpts='<option value="">—</option>'+D.equipe.map(function(e){return '<option value="'+esc(e.email)+'"'+(String(c.tecnicoEmail).toLowerCase()===String(e.email).toLowerCase()?' selected':'')+'>'+esc(e.nome)+'</option>';}).join('');
    var cts=contatosDe(c);if(!cts.length)cts=[{nome:'',funcao:'',tel:'',email:''}];
    var fld=function(k){var f=FIELDS.filter(function(x){return x[0]===k;})[0];return '<div class="field"><label>'+f[1]+'</label><input data-k="'+k+'" value="'+esc(c[k])+'"></div>';};
    var sec=function(t,html){return '<div class="isec"><h3>'+t+'</h3><div class="kv">'+html+'</div></div>';};
    body='<div class="card">'+
      sec('Identificação','<div class="field bsrch d2"><label for="cTit">Titular (faturamento)</label><div style="position:relative"><div class="search">'+ic('search')+'<input id="cTit" data-k="cliente" autocomplete="off" value="'+esc(c.cliente)+'" placeholder="Digite para buscar na lista de clientes da Alta, ou escreva o nome"></div><div class="bsug hidden" id="cTitSug"></div></div><small class="muted" id="cTitInfo"></small><div id="cTitNote"></div></div>'+fld('fazenda')+fld('cpfCnpj'))+
      sec('Localização e carteira',fld('municipio')+fld('estado')+lugarHtml(distritalDe(c),c.regional)+
        '<div class="field"><label>Técnico responsável</label><select id="cTec"'+(podeTec?'':' disabled title="Só admins trocam o técnico"')+'>'+tecOpts+'</select></div>'+
        (adm?'<div class="field"><label>Situação</label><select id="cStatus" title="Saída: vai para a aba Inativos. Excluído: some do Hub e do dash.">'+[['ativo','Ativo'],['candidato','Candidato'],['saida','Saída (deixou o programa)'],['excluido','Excluído (cadastro errado)']].map(function(o){return '<option value="'+o[0]+'"'+(c.status===o[0]?' selected':'')+'>'+o[1]+'</option>';}).join('')+'</select><small class="muted">Saída vai para Inativos. Excluído some do Hub e do dash.</small></div>':'')+
        (adm&&c.status==='saida'?'<div class="field"><label>Data de saída</label><input data-k="saidaEm" value="'+esc(c.saidaEm)+'" placeholder="dd/mm/aaaa"></div><div class="field"><label>Motivo da saída</label><input data-k="motivoSaida" value="'+esc(c.motivoSaida)+'"></div>':''))+
      sec('Rebanho','<div class="field"><label>Vacas em lactação</label><input data-n="vacasLact" inputmode="numeric" value="'+esc(milhar(c.vacasLact))+'"></div>'+
        '<div class="field"><label>Leite/dia (L)</label><input data-n="leiteDia" inputmode="numeric" value="'+esc(milhar(c.leiteDia))+'"></div>')+
      sec('Programa',fld('entrada')+fld('vip')+fld('altaIntegra'))+
      '<p class="muted fnota">Contatos e pessoas da fazenda ficam em <button class="linkbtn" type="button" data-ft="pessoas">Pessoas</button>: são eles que aparecem no botão WhatsApp e no convite tá-on.</p>'+
      '<div class="savebar"><button class="btn" id="cSave">'+ic('check')+'Salvar dados</button><span class="err" id="cErr"></span>'+
      (c.atualizadoEm?'<small class="muted">Atualizado em '+esc(fmtD(c.atualizadoEm)+' '+String(c.atualizadoEm).slice(11,16))+' por '+esc(c.atualizadoPor)+'</small>':'')+'</div></div>';
  } else if(S.ftab==='coletas'){
    body=fichaColetasHtml(c);
  } else if(S.ftab==='rel'){
    body=fichaRelatoriosHtml(c);
  } else if(S.ftab==='notas'){
    body='<div class="card"><div class="ch"><h2>Nova nota</h2><span class="sub">cada nota vira um card, com data e quem escreveu</span></div><textarea id="nTxt" placeholder="Escreva a nota"></textarea>'+
      '<div style="display:flex;gap:10px;align-items:center;margin-top:10px"><button class="btn" id="nSave">'+ic('check')+'Salvar nota</button><span class="err" id="nErr" style="margin:0"></span></div></div>'+
      (notas.length?notas.map(function(n){var o=n.origem||'hub',tg={trello:'Trello',observacao:'Observação do cadastro','notas antigas':'Notas antigas'}[o];
        return '<div class="ncard"><div class="m">'+ic('note',14)+'<b style="color:var(--ink)">'+fmtD(n.data)+'</b>'+(n.autorNome?' · '+esc(n.autorNome):'')+(tg?' <span class="tag '+(o==='trello'?'trello':o==='observacao'?'observacao':'antigas')+'">'+tg+'</span>':'')+(outroProg(c,n.clienteId)?' <span class="pill">nota do '+outroProg(c,n.clienteId)+'</span>':'')+'</div><div class="x">'+esc(n.texto)+'</div>'+
          jsonOu(n.anexos,[]).map(function(f){return '<button class="att" data-f="'+esc(f.fileId)+'">'+ic('clip',14)+esc(f.nome)+'</button>';}).join('')+
          ((n.autorEmail===S.session.email||adm||S.session.todos)?'<button class="del" title="Apagar nota" aria-label="Apagar nota" data-dn="'+esc(n.id)+'">'+ic('trash',15)+'</button>':'')+'</div>';}).join('')
        :'<div class="empty"><div class="ic">'+ic('note')+'</div>Nenhuma nota ainda.</div>');
  }
  $('fichaBody').innerHTML=trilho+'<section class="fconteudo"><header class="fcab"><h2>'+titulo+'</h2><button class="x" id="fClose" aria-label="Fechar">'+ic('x')+'</button></header><div class="fbody">'+Prio.fichaHtml(c)+body+'</div></section>';S._sujo=false;
  $('ficha').classList.remove('hidden');document.body.style.overflow='hidden';
  $('fClose').onclick=closeFicha;
  Prio.ligar($('fichaBody'),function(){openFicha(c.id);render();});
  $('fWa').onclick=function(){abrirContatos(c);};
  if($('fPar'))$('fPar').onclick=function(){var pid=D.par[c.id];setProg(c.prog==='integra'?'cria':'integra');S._fid=null;openFicha(pid);};
  if($('fVip'))$('fVip').onclick=function(){var b=this,nv=c.vip==='SIM'?'NÃO':'SIM';b.disabled=true;
    call('save_cliente',{cliente:{id:c.id,vip:nv}}).then(function(d){b.disabled=false;if(!d.ok){toast(d.message||d.error,'alert');return;}
      Object.assign(D.byId[c.id],d.cliente);index();toast(nv==='SIM'?'Marcado como VIP.':'VIP retirado.','check');openFicha(c.id);render();});};
  document.querySelectorAll('#fichaBody [data-ft]').forEach(function(b){b.onclick=function(){S.ftab=b.dataset.ft;openFicha(c.id);};});
  if(S.ftab==='nova')ligarNova(c);
  if(S.ftab==='dados')(c.prog==='integra'?fichaIntegra:ligarDados)(c);
  if(S.ftab==='pessoas')vPessoas(c);
  if(S.ftab==='coletas')ligarFichaColetas(c);
  if(S.ftab==='rel')ligarRel($('fichaBody'));
  if($('nSave'))$('nSave').onclick=function(){var b=this,t=$('nTxt').value.trim();if(!t){$('nErr').textContent='Escreva a nota.';return;}
    b.disabled=true;call('add_nota',{nota:{clienteId:c.id,texto:t,data:today()}}).then(function(d){b.disabled=false;if(!d.ok){$('nErr').textContent=d.message||d.error;return;}
      D.notas.push(d.nota);index();toast('Nota salva.');openFicha(c.id);});};
  document.querySelectorAll('#fichaBody [data-dn]').forEach(function(x){x.onclick=function(){
    if(x.dataset.ok!=='1'){x.dataset.ok='1';x.style.background='var(--bad)';x.style.color='#fff';x.title='Clique de novo para apagar';return;}
    call('delete_nota',{id:x.dataset.dn}).then(function(d){if(!d.ok){toast(d.error,'alert');return;}D.notas=D.notas.filter(function(n){return n.id!==x.dataset.dn;});index();openFicha(c.id);});};});
  document.querySelectorAll('#fichaBody [data-f]').forEach(function(x){x.onclick=function(){baixar(x,x.dataset.f);};});
  document.querySelectorAll('#fichaBody [data-ar]').forEach(function(x){x.onclick=function(){abrirReuniao(x.dataset.ar);};});
  document.querySelectorAll('#fichaBody [data-del]').forEach(function(x){x.onclick=function(){
    if(x.dataset.ok!=='1'){x.dataset.ok='1';x.classList.add('ok');x.innerHTML=ic('trash',14)+'Confirmar';return;}
    call('delete_acao',{id:x.dataset.del}).then(function(d){if(!d.ok){toast(d.error,'alert');return;}
      D.acoes=D.acoes.filter(function(a){return a.id!==x.dataset.del;});index();openFicha(c.id);render();});};});
}
function baixar(btn,fileId){btn.disabled=true;call('get_anexo',{fileId:fileId}).then(function(d){btn.disabled=false;if(!d.ok){toast(d.error,'alert');return;}
  var a=document.createElement('a');a.href=URL.createObjectURL(new Blob([b64bytes(d.base64)],{type:d.mime}));a.download=d.nome;a.click();});}
function ctRow(x){return '<div class="crow"><input data-cn placeholder="Nome" value="'+esc(x.nome)+'"><input data-cf placeholder="Função (ex.: Proprietário)" value="'+esc(x.funcao)+'"><input data-ct placeholder="Telefone / WhatsApp" inputmode="tel" value="'+esc(x.tel)+'"><input data-ce placeholder="E-mail" type="email" value="'+esc(x.email)+'"><button class="xbtn" type="button" data-crm title="Remover contato" aria-label="Remover contato">'+ic('x',15)+'</button></div>';}
function ligarDados(c){
  var D=S.data;S._titDados=null;
  ligarLugar($('fichaBody'));
  document.querySelectorAll('#fichaBody [data-n]').forEach(function(i){i.oninput=function(){var v=milhar(i.value);if(v!==i.value)i.value=v;};});
  // Titular: sugere a lista de clientes da Alta (base de vendas), mas aceita nome digitado.
  ligarBusca($('cTit'),$('cTitSug'),$('cTitInfo'),function(it){
    if(it.base){var r=it.base;$('cTit').value=r.cliente;
      var set=function(k,v){var el=document.querySelector('#fichaBody [data-k="'+k+'"]');if(el&&v&&!el.value.trim())el.value=v;};
      var cpf=document.querySelector('#fichaBody [data-k="cpfCnpj"]');if(cpf&&r.cpfCnpj)cpf.value=fmtDoc(r.cpfCnpj);
      set('municipio',r.municipio);set('estado',r.estado);lugarPoe($('fichaBody'),r.distrital,r.regional);
      S._titDados={distrital:r.distrital,gerReg:r.gerReg,vendedor:r.vendedor,perfil:r.perfil,ultCompra:r.ult,origem:'base de vendas da Alta'};
      $('cTitNote').innerHTML='<div class="bnote">'+ic('check',14)+' Titular ligado à base de vendas'+(r.cpfCnpj?' ('+esc(fmtDoc(r.cpfCnpj))+')':'')+(r.distrital?', distrital '+esc(r.distrital):'')+'. Clique em <b>Salvar dados</b>.</div>';}
    else if(it.hub){$('cTit').value=it.hub.cliente;if(it.hub.id!==c.id)$('cTitNote').innerHTML='<div class="bnote warn">'+ic('alert',14)+' Este titular já está no Hub na fazenda <b>'+esc(it.hub.fazenda||it.hub.cliente)+'</b> (cód. '+esc(it.hub.id)+').</div>';}
  });
  $('cSave').onclick=function(){
    var o={id:c.id};
    document.querySelectorAll('#fichaBody [data-k]').forEach(function(i){o[i.dataset.k]=i.value.trim();});
    document.querySelectorAll('#fichaBody [data-n]').forEach(function(i){o[i.dataset.n]=soDig(i.value);});
    // Contatos: gravados pela aba Pessoas (21/12/2026).
    if(!$('cTec').disabled){var te=$('cTec').value;o.tecnicoEmail=te;var m=D.equipe.filter(function(e){return e.email===te;})[0];o.tecnico=m?m.nome:'';}
    if($('cStatus'))o.status=$('cStatus').value;
    if(S._titDados)o.dados=S._titDados;
    var lg=lerLugar($('fichaBody'));if(lg.regional!==undefined)o.regional=lg.regional;
    if(lg.distrital)o.dados=Object.assign({},o.dados||{},{distrital:lg.distrital});
    if(!o.cliente&&!o.fazenda){$('cErr').textContent='Informe ao menos o titular ou a fazenda.';return;}
    var b=this;b.disabled=true;$('cErr').textContent='';
    call('save_cliente',{cliente:o}).then(function(d){b.disabled=false;
      if(!d.ok){$('cErr').textContent=d.message||d.error;return;}
      Object.assign(D.byId[c.id],d.cliente);index();toast('Salvo.');openFicha(c.id);render();});
  };
}
var INT_CAMPOS=[['cliente','Cliente (titular)'],['categoria','Categoria'],['municipio','Município'],['estado','UF'],['contato1','Contato 1'],['cargo1','Função 1'],['tel1','Telefone 1'],
  ['contato2','Contato 2'],['cargo2','Função 2'],['tel2','Telefone 2'],['compraContato','Contato de compras'],['compraTel','Telefone de compras'],['refAlta','Referência Alta'],['refTel','Telefone da referência'],
  ['altaCria','Também no Alta CRIA?'],['advGenetica','Assessoria genética?'],['software','Software'],['monitoramento','Monitoramento']];
// Técnico do Integra (22/12/2026): escolhido na lista da Equipe, nunca digitado. O servidor acha a pessoa pelo e-mail,
// então o e-mail vai sempre junto com o nome. Técnico atual fora da lista continua aparecendo, para não se perder ao salvar.
// S.data.equipe já vem do servidor só com quem está ativo (e sem o campo "ativo").
function equipeAtiva(){return (S.data.equipe||[]).slice()
  .sort(function(a,b){return String(a.nome).localeCompare(String(b.nome));});}
function opcoesTecnico(x){x=x||{};var em=String(x.tecnicoEmail||'').trim().toLowerCase(),achou=false;
  var ops=equipeAtiva().map(function(m){var on=em?String(m.email).toLowerCase()===em:!!x.tecnico&&m.nome===x.tecnico;if(on)achou=true;
    return '<option value="'+esc(m.email)+'"'+(on?' selected':'')+'>'+esc(m.nome)+'</option>';}).join('');
  return '<option value="">Escolha o técnico</option>'+(!achou&&(x.tecnico||em)?'<option value="'+esc(em)+'" data-atual="1" selected>'+esc(x.tecnico||em)+'</option>':'')+ops;}
function lerTecnico(sel){var o=sel.selectedOptions[0];return {tecnicoEmail:sel.value,tecnico:sel.value||o.dataset.atual?o.textContent:''};}
var SK_PAP=['Decisor','Influenciador','Técnico','Comprador','Usuário','Outro'],SK_REL=['Forte','Neutro','Fraco','Sem contato'];
function reduzImagem(file,M,cb){if(!file||!/^image\//.test(file.type)){toast('Escolha uma imagem.','alert');return;}
  var rd=new FileReader();rd.onload=function(){var im=new Image();im.onload=function(){var k=Math.min(1,M/Math.max(im.width,im.height)),w=Math.max(1,Math.round(im.width*k)),h=Math.max(1,Math.round(im.height*k));
    var cv=document.createElement('canvas');cv.width=w;cv.height=h;var x=cv.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,w,h);x.drawImage(im,0,0,w,h);cb(cv.toDataURL('image/jpeg',.82));};im.src=rd.result;};rd.readAsDataURL(file);}
function skRowHtml(p,foto){var o=function(arr,v){return '<option value="">—</option>'+arr.map(function(a){return '<option'+(a===v?' selected':'')+'>'+a+'</option>';}).join('');};
  return '<div class="skrow" data-sk="'+esc(p.id||'')+'"><label class="skft" title="Foto">'+(foto?'<img src="'+esc(foto)+'" alt="">':'foto')+'<input type="file" accept="image/*" hidden data-skf></label>'+
    '<input data-s="nome" placeholder="Nome" value="'+esc(p.nome)+'"><input data-s="cargo" placeholder="Cargo" value="'+esc(p.cargo)+'">'+
    '<select data-s="papel">'+o(SK_PAP,(p.papeis&&p.papeis[0])||p.papel)+'</select><select data-s="rel">'+o(SK_REL,p.rel)+'</select>'+
    '<input data-s="tel" placeholder="Telefone" value="'+esc(p.tel)+'"><input data-s="email" placeholder="E-mail" value="'+esc(p.email)+'">'+
    '<button class="del" type="button" title="Tirar esta pessoa" aria-label="Tirar esta pessoa" data-skx>'+ic('trash',14)+'</button></div>';}
/* Ficha do Alta Integra, aba Dados (21/12/2026, Fael: "melhore bastante"): seções claras, logo, campos de sim/não
   como escolha. Os stakeholders ganharam aba própria (vPessoas). Só aqui se edita; o dash Integra lê do Hub. */
var INT_SECOES=[
  ['Identificação',[['cliente','Cliente (titular)'],['categoria','Categoria']]],
  ['Localização',[['municipio','Município'],['estado','UF']]],
  ['Contatos do cadastro',[['contato1','Contato 1'],['cargo1','Função 1'],['tel1','Telefone 1'],['contato2','Contato 2'],['cargo2','Função 2'],['tel2','Telefone 2'],['compraContato','Contato de compras'],['compraTel','Telefone de compras'],['refAlta','Referência Alta'],['refTel','Telefone da referência']]],
  ['Perfil técnico',[['altaCria','Também no Alta CRIA?','sn'],['advGenetica','Assessoria genética?','sn'],['software','Software de gestão'],['monitoramento','Monitoramento']]]];
// Cliente também no Alta CRIA (21/12/2026): o Hub liga sozinho pelo CPF/CNPJ ou pelo titular; aqui dá para corrigir.
// "" = automático, "NAO" = não ligar, código = cliente do CRIA escolhido. Ações e notas passam a aparecer nas duas fichas.
function ligaCriaHtml(c,x){var D=S.data,auto=(D.paresAuto||{})[c.id]||'',v=String(x.criaId||''),cria=(D.clientesCria||[]).filter(function(k){return k.status!=='excluido';})
    .sort(function(a,b){return String(a.cliente).localeCompare(String(b.cliente));});
  var nome=function(k){return k?(k.cliente+(k.fazenda?' · '+k.fazenda:'')+' (cód. '+k.id+')'):'';},ak=cria.filter(function(k){return k.id===auto;})[0];
  return '<div class="field dt"><label>Mesmo cliente no Alta CRIA</label><select data-fi="criaId"><option value=""'+(v?'':' selected')+'>Automático'+(ak?': '+esc(nome(ak)):' (não achei pelo CPF/CNPJ nem pelo titular)')+'</option>'+
    '<option value="NAO"'+(v==='NAO'?' selected':'')+'>Não é cliente do Alta CRIA</option>'+cria.map(function(k){return '<option value="'+esc(k.id)+'"'+(v===k.id?' selected':'')+'>'+esc(nome(k))+'</option>';}).join('')+'</select>'+
    '<small class="muted">Ligado, as ações e notas lançadas em um programa aparecem no outro e contam para o "sem contato".</small></div>';}
function intCache(id){S._ic=S._ic||{};return S._ic[id];}
function intCarregar(id,forca){var k=intCache(id);if(k&&!forca)return Promise.resolve(k);
  return call('get_integra',{id:id}).then(function(d){if(!d.ok)throw new Error(d.message||d.error);S._ic[id]={x:d.cliente,fotos:d.fotos||{}};return S._ic[id];});}
function intAtualiza(c,r){var D=S.data;var h=intParaHub(Object.assign({},r.leve,{contatos:''}));var i=D.clientesInt.findIndex(function(z){return z.id===c.id;});if(i>=0)D.clientesInt[i]=h;
  if(S.prog==='integra')D.clientes=D.clientesInt;index();}
function fichaIntegra(c){
  var todos=!!S.session.todos;
  intCarregar(c.id,true).then(function(k){
    var box=$('iDados');if(!box)return;
    var x=k.x,logo=x.logo||'';
    var nS=(jsonOu(x.stake,[])||[]).length;c.nStake=nS;var tb=document.querySelector('.ftabs button[data-ft="pessoas"] span');if(tb)tb.textContent='Stakeholders ('+nS+')';
    var campo=function(f){var v=x[f[0]];
      if(f[2]==='sn'){var u=String(v||'').toUpperCase();return '<div class="field"><label>'+f[1]+'</label><select data-fi="'+f[0]+'"><option value="">—</option>'+['SIM','NÃO'].map(function(o){return '<option'+(u===o||(o==='NÃO'&&u==='NAO')?' selected':'')+'>'+o+'</option>';}).join('')+(u&&u!=='SIM'&&u!=='NÃO'&&u!=='NAO'?'<option selected>'+esc(v)+'</option>':'')+'</select></div>';}
      return '<div class="field'+(f[0]==='cliente'?' d2':/^(contato|compraContato|refAlta)/.test(f[0])?' lin':'')+'"><label>'+f[1]+'</label><input data-fi="'+f[0]+'" value="'+esc(v)+'"'+(/^tel|Tel$/.test(f[0])?' inputmode="tel"':'')+'></div>';};
    var sec=function(t,html,k){return '<div class="isec"><h3>'+t+'</h3><div class="kv'+(k||'')+'">'+html+'</div></div>';};
    box.innerHTML='<div class="isec idlogo"><div class="ilogo-row"><div id="iLogo">'+(logo?'<img class="ilogo" src="'+esc(logo)+'" alt="Logo">':'<span class="ilogo vazio">sem logo</span>')+'</div>'+
        '<label class="btn sm ghost">'+ic('upload',14)+'Trocar logo<input type="file" accept="image/*" hidden id="iLogoF"></label>'+(logo?'<button class="linkbtn" type="button" id="iLogoX">Tirar logo</button>':'')+'</div>'+
        '<div><h3>Identificação</h3><div class="kv">'+INT_SECOES[0][1].map(campo).join('')+ligaCriaHtml(c,x)+'</div></div></div>'+
      sec('Localização e carteira',INT_SECOES[1][1].map(campo).join('')+
        lugarHtml(x.distrital,x.regional)+
        (todos?
          '<div class="field"><label for="iTec">Técnico</label><select id="iTec">'+opcoesTecnico(x)+'</select></div>'+
          '<div class="field"><label>Situação</label><select data-fi="status">'+[['ativo','Ativo no projeto'],['prospecto','Prospecto'],['sem_interesse','Prospecto sem interesse'],['saida','Saída'],['excluido','Excluído (cadastro errado)']].map(function(o){return '<option value="'+o[0]+'"'+(x.status===o[0]?' selected':'')+'>'+o[1]+'</option>';}).join('')+'</select></div>'+
          (x.status==='saida'||x.status==='sem_interesse'?'<div class="field"><label>Data de saída</label><input data-fi="saidaEm" value="'+esc(x.saidaEm)+'"></div><div class="field"><label>Motivo</label><input data-fi="motivoSaida" value="'+esc(x.motivoSaida)+'"></div>':'')
        :'<div class="field"><label>Técnico</label><input disabled value="'+esc(x.tecnico)+'"></div>'))+
      sec('Rebanho','<div class="field"><label>Vacas em lactação</label><input data-in="vacasLact" inputmode="numeric" value="'+esc(milhar(x.vacasLact))+'"></div><div class="field"><label>Vacas no projeto</label><input data-in="vacasProj" inputmode="numeric" value="'+esc(milhar(x.vacasProj))+'"></div>')+
      sec('Contatos do cadastro',INT_SECOES[2][1].map(campo).join(''),' k3')+
      sec('Perfil técnico',INT_SECOES[3][1].map(campo).join(''))+
      '<div class="isec"><h3>Observações</h3><textarea data-fi="obs">'+esc(x.obs)+'</textarea></div>'+
      '<div class="savebar"><button class="btn" id="iSave">'+ic('check')+'Salvar dados</button><span class="err" id="iErr"></span>'+
      '<small class="muted">'+[todos?'':'Técnico e situação: só Rafael e Ana mudam.',x.atualizadoEm?'Atualizado em '+esc(fmtD(x.atualizadoEm)+' '+String(x.atualizadoEm).slice(11,16))+' por '+esc(x.atualizadoPor):''].filter(Boolean).join(' ')+'</small></div>';
    hydrate(box);ligarLugar(box);
    box.querySelectorAll('[data-ft]').forEach(function(b){b.onclick=function(){S.ftab=b.dataset.ft;openFicha(c.id);};});
    $('iLogoF').onchange=function(){reduzImagem(this.files[0],180,function(u){logo=u;$('iLogo').innerHTML='<img class="ilogo" src="'+u+'" alt="Logo">';});};
    if($('iLogoX'))$('iLogoX').onclick=function(){logo='';$('iLogo').innerHTML='<span class="ilogo vazio">sem logo</span>';};
    box.querySelectorAll('[data-in]').forEach(function(i){i.oninput=function(){var v=milhar(i.value);if(v!==i.value)i.value=v;};});
    $('iSave').onclick=function(){
      var o={id:c.id,logo:logo};
      box.querySelectorAll('[data-fi]').forEach(function(i){o[i.dataset.fi]=i.value.trim();});
      box.querySelectorAll('[data-in]').forEach(function(i){o[i.dataset.in]=soDig(i.value);});
      if($('iTec'))Object.assign(o,lerTecnico($('iTec')));
      Object.assign(o,lerLugar(box));
      if(!o.cliente){$('iErr').textContent='Informe o cliente.';return;}
      var b=this;b.disabled=true;$('iErr').textContent='';
      call('save_integra',{cliente:o}).then(function(r){b.disabled=false;
        if(!r.ok){$('iErr').textContent=r.message||r.error;return;}
        var cv=String(r.cliente.criaId||''),D=S.data;D.pares=D.pares||{};
        if(cv==='NAO')delete D.pares[c.id];else if(cv)D.pares[c.id]=cv;else if((D.paresAuto||{})[c.id])D.pares[c.id]=D.paresAuto[c.id];else delete D.pares[c.id];
        S._ic[c.id]={x:r.cliente,fotos:k.fotos};intAtualiza(c,r);toast('Dados salvos.');openFicha(c.id);render();});
    };
  }).catch(function(e){var box=$('iDados');if(box)box.innerHTML='<div class="err">'+esc(e.message)+'</div>';});
}
