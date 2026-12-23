/* Alta CRIA Hub — Inativos, Documentos, Novos clientes, Equipe, CSV e ponte para outras telas. Arquivo do hub/index.html dividido em 22/12/2026 (auditoria do bioma).
 * Os arquivos de hub/js/ carregam em ordem e dividem as mesmas variáveis (S, call, render...); o que roda ao abrir
 * fica em inicio.js, que carrega por último. */
'use strict';

/* ---------- Inativos: clientes que saíram do programa + prospectos sem interesse ---------- */
function vInativos(){
  var D=S.data,f=soltaCasc(S.ifil=S.ifil||novoCasc({q:''}),cadastroProg());
  // Saídas e sem interesse do programa aberto (no CRIA, o sem interesse vem dos prospectos).
  var fora=function(){return D.clientes.filter(function(c){return c.status==='saida'||(S.prog==='integra'&&c.status==='sem_interesse');})
    .concat(S.prog==='integra'?[]:D.prospectos.filter(function(p){return p.status==='sem_interesse';}));};
  $('view').innerHTML='<div class="ph"><div><h1>Inativos</h1><p>Clientes que saíram do '+(S.prog==='integra'?'Alta Integra':'programa')+' e prospectos sem interesse.</p></div></div>'+
    '<div class="card"><div class="toolbar"><div class="search">'+ic('search')+'<input id="iQ" placeholder="Buscar fazenda, titular, cidade ou motivo" value="'+esc(f.q)+'"></div>'+cascataHtml('i')+'</div><div id="iList"></div></div>';
  function lista(){
    var q=nrm(f.q),filtra=q||temCasc(f);pinta();
    var sai=D.clientes.filter(function(c){return c.status==='saida'&&passaCasc(c,f);}).filter(function(c){return !q||nrm([c.fazenda,c.cliente,c.municipio,c.motivoSaida,c.tecnico,c.id].join(' ')).indexOf(q)>=0;})
      .sort(function(a,b){return (a.fazenda||a.cliente).localeCompare(b.fazenda||b.cliente);});
    if(S.prog==='integra')return listaInt(q);
    var sem=D.prospectos.filter(function(p){return p.status==='sem_interesse'&&passaCasc(p,f);}).filter(function(p){return !q||nrm([p.nome,p.fazenda,p.municipio,p.motivo,p.tecnico].join(' ')).indexOf(q)>=0;})
      .sort(function(a,b){return (b.statusEm||'').localeCompare(a.statusEm||'');});
    $('iList').innerHTML='<div class="ch"><h2>Saíram do programa</h2><span class="sub">'+sai.length+'</span></div>'+
      (sai.length?'<div class="cards">'+sai.map(function(c){
        return '<div class="pcard click" data-id="'+esc(c.id)+'"><div class="t">'+avCli(c)+'<div style="min-width:0"><b>'+esc(c.fazenda||c.cliente)+'</b><span>'+esc(c.cliente)+' · cód. '+esc(c.id)+'</span></div></div>'+
          '<div class="kv3">'+[['Cidade',cidUf(c)],['Saída',c.saidaEm],['Motivo',c.motivoSaida],['Técnico',c.tecnico]].filter(function(x){return x[1];}).map(function(x){return '<div><span>'+x[0]+':</span> '+esc(x[1])+'</div>';}).join('')+'</div></div>';}).join('')+'</div>'
        :'<div class="empty">Nenhum cliente com saída'+(filtra?' com esse filtro':'')+'.</div>')+
      '<div class="ch" style="margin-top:22px"><h2>Sem interesse</h2><span class="sub">'+sem.length+' prospecto'+(sem.length===1?'':'s')+'</span></div>'+
      (sem.length?'<div class="cards">'+sem.map(function(p){
        return '<div class="pcard"><div class="t"><div class="av2">'+esc(ini(p.fazenda||p.nome))+'</div><div style="min-width:0"><b>'+esc(p.nome||p.fazenda)+'</b><span>'+esc(p.fazenda&&p.nome?p.fazenda:'')+'</span></div></div>'+
          '<div class="kv3">'+[['Cidade',[p.municipio,p.estado].filter(Boolean).join('/')],['Desde',fmtD(p.statusEm)],['Motivo',p.motivo],['Telefone',fmtTel(p.telefone)],['Incluído por',p.tecnico]].filter(function(x){return x[1];}).map(function(x){return '<div><span>'+x[0]+':</span> '+esc(x[1])+'</div>';}).join('')+'</div>'+
          '<div class="bts"><button class="btn sm ghost" data-pv="'+esc(p.id)+'">'+ic('undo',15)+'Voltar para prospectos</button></div></div>';}).join('')+'</div>'
        :'<div class="empty">Nenhum prospecto sem interesse'+(filtra?' com esse filtro':'')+'.</div>');
    hydrate($('iList'));bindRows($('iList'));
    document.querySelectorAll('[data-pv]').forEach(function(b){b.onclick=function(){b.disabled=true;salvarProsp({id:b.dataset.pv,status:'aberto',motivo:''},function(){toast('Voltou para Prospectos.');lista();});};});
  }
  // Alta Integra (21/12/2026): saídas e prospectos sem interesse do próprio Integra.
  function listaInt(q){
    var filtra=q||temCasc(f),bate=function(c){return passaCasc(c,f)&&(!q||nrm([c.cliente,c.municipio,c.motivoSaida,c.tecnico,c.distrital,c.id].join(' ')).indexOf(q)>=0);};
    var sai=D.clientes.filter(function(c){return c.status==='saida'&&bate(c);}).sort(function(a,b){return String(a.cliente).localeCompare(b.cliente);});
    var sem=D.clientes.filter(function(c){return c.status==='sem_interesse'&&bate(c);}).sort(function(a,b){return String(a.cliente).localeCompare(b.cliente);});
    var card=function(c,kv){return '<div class="pcard click" data-id="'+esc(c.id)+'"><div class="t">'+avCli(c)+'<div style="min-width:0"><b>'+esc(c.cliente)+'</b><span>'+esc(cidUf(c))+'</span></div></div>'+
      '<div class="kv3">'+kv.filter(function(x){return x[1];}).map(function(x){return '<div><span>'+x[0]+':</span> '+esc(x[1])+'</div>';}).join('')+'</div></div>';};
    $('iList').innerHTML='<div class="ch"><h2>Saíram do Alta Integra</h2><span class="sub">'+sai.length+'</span></div>'+
      (sai.length?'<div class="cards">'+sai.map(function(c){return card(c,[['Saída',c.saidaEm],['Motivo',c.motivoSaida],['Técnico',c.tecnico]]);}).join('')+'</div>':'<div class="empty">Nenhuma saída'+(filtra?' com esse filtro':'')+'.</div>')+
      '<div class="ch" style="margin-top:22px"><h2>Prospectos sem interesse</h2><span class="sub">'+sem.length+'</span></div>'+
      (sem.length?'<div class="cards">'+sem.map(function(c){return card(c,[['Motivo',c.motivoSaida],['Desde',c.saidaEm&&fmtD(c.saidaEm)],['Técnico',c.tecnico]]);}).join('')+'</div>':'<div class="empty">Nenhum prospecto sem interesse'+(filtra?' com esse filtro':'')+'.</div>');
    hydrate($('iList'));bindRows($('iList'));
  }
  var pinta=cascata('i',f,fora,lista,buscaCasc(f,'iQ'));
  $('iQ').oninput=function(){f.q=this.value;lista();};
  lista();
}

/* ---------- Documentos do programa (download para toda a equipe; Rafael e Ana incluem) ---------- */
function fmtTam(n){n=Number(n)||0;return n>1048576?(n/1048576).toFixed(1).replace('.',',')+' MB':Math.max(1,Math.round(n/1024))+' KB';}
function vDocumentos(){
  var D=S.data,pode=!!S.session.todos;
  var L=D.documentos.slice().sort(function(a,b){return String(a.nome).localeCompare(String(b.nome));});
  $('view').innerHTML='<div class="ph"><div><h1>Documentos</h1><p>'+(S.prog==='integra'?'Arquivos da equipe para baixar.':'Arquivos do programa para baixar: planilha de coleta, consulta SQL do Ideagri, apresentação e outros.')+'</p></div></div>'+
    (pode?'<div class="card"><div class="ch"><h2>Adicionar documento</h2></div><div class="f2"><div class="field"><label for="dNome">Nome</label><input id="dNome" placeholder="Ex.: Planilha de coleta de dados"></div><div class="field"><label for="dDesc">Descrição (opcional)</label><input id="dDesc" placeholder="Para que serve"></div></div>'+
      '<label class="drop">'+ic('upload')+'<div><b>Escolher arquivo</b></div><div style="font-size:12.5px" id="dArq">até 20 MB</div><input type="file" id="dFile"></label>'+
      '<div style="display:flex;gap:10px;align-items:center;margin-top:12px"><button class="btn gold" id="dSave">'+ic('check')+'Enviar documento</button><span class="err" id="dErr" style="margin:0"></span></div></div>':'')+
    (L.length?'<div class="cards">'+L.map(function(d){return '<div class="pcard dcard"><div class="t"><div class="ic2">'+ic('doc')+'</div><div style="min-width:0"><b>'+esc(d.nome)+'</b><span>'+esc(d.arquivo)+' · '+fmtTam(d.tamanho)+'</span></div></div>'+
      (d.descricao?'<div class="kv3">'+esc(d.descricao)+'</div>':'')+'<div class="kv3"><div><span>Enviado por</span> '+esc(d.criadoPor)+' em '+fmtD(d.criadoEm)+'</div></div>'+
      '<div class="bts"><button class="btn sm" data-dd="'+esc(d.fileId)+'">'+ic('dl',15)+'Baixar</button>'+(pode?'<button class="btn sm danger" data-dx="'+esc(d.id)+'">Remover</button>':'')+'</div></div>';}).join('')+'</div>'
      :'<div class="card"><div class="empty"><div class="ic">'+ic('doc')+'</div>Nenhum documento ainda.'+(pode?' Use o quadro acima para incluir.':'')+'</div></div>');
  document.querySelectorAll('[data-dd]').forEach(function(b){b.onclick=function(){baixar(b,b.dataset.dd);};});
  document.querySelectorAll('[data-dx]').forEach(function(b){b.onclick=function(){
    if(b.dataset.ok!=='1'){b.dataset.ok='1';b.textContent='Confirmar remoção';return;}
    b.disabled=true;call('delete_documento',{id:b.dataset.dx}).then(function(d){if(!d.ok){toast(d.error,'alert');b.disabled=false;return;}
      D.documentos=D.documentos.filter(function(x){return x.id!==b.dataset.dx;});toast('Documento removido.');vDocumentos();hydrate($('view'));});};});
  if(!pode)return;
  $('dFile').onchange=function(){var f=this.files[0];$('dArq').textContent=f?f.name+' · '+fmtTam(f.size):'até 20 MB';if(f&&!$('dNome').value)$('dNome').value=f.name.replace(/\.[^.]+$/,'');};
  $('dSave').onclick=function(){var b=this,f=$('dFile').files[0];$('dErr').textContent='';
    if(!f){$('dErr').textContent='Escolha o arquivo.';return;}
    if(f.size>20*1024*1024){$('dErr').textContent='Arquivo acima de 20 MB.';return;}
    b.disabled=true;b.textContent='Enviando…';
    readB64(f).then(function(b64){return call('upload_documento',{nome:$('dNome').value.trim()||f.name,descricao:$('dDesc').value.trim(),arquivo:f.name,mime:f.type,base64:b64});})
      .then(function(d){b.disabled=false;b.innerHTML=ic('check')+'Enviar documento';if(!d.ok){$('dErr').textContent=d.message||d.error;return;}
        D.documentos.push(d.documento);toast('Documento incluído.');vDocumentos();hydrate($('view'));});
  };
}

/* ---------- Novos clientes ---------- */
var CAMPOS_CAND=['Nome de faturamento 1','CPF/CNPJ','Proprietário','Cidade','Estado','Leite/Dia','N Vacas','Envio de dados','Whats 1','Cargo Whats 1','Número Whats 1','Whats 2','Número Whats 2','E-mail proprietário','Técnico','E-mail Técnico','Contato Alta','Responsável','Observação'];
function vNovos(){
  var D=S.data,L=D.candidatos||[];
  var head='<div class="ph"><div><h1>Novos clientes</h1><p>Cadastros enviados pelo formulário que ainda não foram validados</p></div></div>';
  if(D.candidatosErro){$('view').innerHTML=head+'<div class="card"><div class="empty"><div class="ic">'+ic('alert')+'</div><b>Não consegui ler a planilha de cadastros</b><div>'+esc(D.candidatosErro)+'</div></div></div>';return;}
  var tecOpts='<option value="">Escolha o técnico</option>'+D.equipe.map(function(e){return '<option value="'+esc(e.email)+'">'+esc(e.nome)+'</option>';}).join('');
  $('view').innerHTML=head+'<div id="ncTopo"></div>'+(L.length?'':'<div class="card"><div class="empty"><div class="ic">'+ic('inbox')+'</div><b>Nenhum cadastro aguardando</b><div>Quando um produtor enviar o formulário, ele aparece aqui para aprovação.</div></div></div>')+
    L.map(function(c,i){var f=c.campos;
      return '<div class="card cand"><div class="head"><div class="av2 g">'+esc(ini(f['Fazenda']||f['Nome de faturamento 1']))+'</div><div><h2 style="font-size:17px">'+esc(f['Fazenda']||f['Nome de faturamento 1'])+'</h2><div class="muted" style="font-size:13px">'+esc(f['Cidade'])+(f['Estado']?' · '+esc(f['Estado']):'')+'</div></div>'+(f['Recebido em']?'<span class="when">recebido em '+esc(f['Recebido em'])+'</span>':'')+'</div>'+
        '<div class="kvv">'+CAMPOS_CAND.filter(function(k){return f[k]&&f[k]!=='.';}).map(function(k){return '<div><span>'+esc(k)+'</span><b>'+esc(f[k])+'</b></div>';}).join('')+'</div>'+
        '<div class="bsrch" style="margin:12px 0 0"><label style="font-size:12.5px;font-weight:700">Ligar à base de vendas da Alta</label><p class="muted" style="margin:2px 0 8px;font-size:12px">Escolha o cliente na base para o dash CRIA achar as vendas, o CPF/CNPJ e o distrital. Se ainda não compra da Alta, aprove sem ligar.</p>'+
        '<div style="position:relative"><div class="search">'+ic('search')+'<input id="nQ'+i+'" autocomplete="off" placeholder="Nome do titular, cidade ou CPF/CNPJ" value="'+esc(f['CPF/CNPJ']||f['Nome de faturamento 1']||'')+'"></div><div class="bsug hidden" id="nS'+i+'"></div></div>'+
        '<div class="muted" id="nI'+i+'" style="font-size:12px;margin-top:6px"></div><div id="nN'+i+'"></div></div>'+
        '<div id="nG'+i+'"></div>'+
        '<div class="foot"><div class="field"><label>Técnico responsável</label><select id="cT'+i+'">'+tecOpts+'</select></div>'+(S.session.aprova===false?'<span class="muted" style="font-size:12.5px">Só a Ana e o Rafael aprovam ou recusam.</span>':'<button class="btn gold" data-ap="'+i+'">'+ic('check')+'Validar técnico e aprovar</button><button class="btn danger" data-rc="'+i+'">Recusar</button>')+'</div><div class="err" id="cE'+i+'"></div></div>';}).join('');
  function done(i,msg,cli){D.candidatos.splice(i,1);toast(msg);badge();vNovos();hydrate($('view'));if(cli)NovoCli.aprovado(cli);}
  var liga={};
  L.forEach(function(c,i){
    ligarBusca($('nQ'+i),$('nS'+i),$('nI'+i),function(it){
      if(it.hub){liga[i]=null;NovoCli.ligou(i,null);$('nQ'+i).value=it.hub.cliente;
        $('nN'+i).innerHTML='<div class="bnote warn">'+ic('alert',14)+' <b>'+esc(it.hub.fazenda||it.hub.cliente)+'</b> já está no Hub (código '+esc(it.hub.id)+'). Se for o mesmo cliente, recuse este cadastro para não duplicar.</div>';return;}
      var r=it.base;$('nQ'+i).value=r.cliente;
      liga[i]={cpfCnpj:fmtDoc(r.cpfCnpj),regional:r.regional,municipio:r.municipio,estado:r.estado,
        dados:{distrital:r.distrital,gerReg:r.gerReg,vendedor:r.vendedor,perfil:r.perfil,ultCompra:r.ult,origem:'base de vendas da Alta'}};
      $('nN'+i).innerHTML='<div class="bnote">'+ic('check',14)+' Ligado a <b>'+esc(r.cliente)+'</b>'+(r.cpfCnpj?' ('+esc(fmtDoc(r.cpfCnpj))+')':'')+(r.distrital?', distrital '+esc(r.distrital):'')+'. Agora é só aprovar.</div>';
      NovoCli.ligou(i,r);
    });
  });
  NovoCli.novos(L);
  document.querySelectorAll('[data-ap]').forEach(function(b){b.onclick=function(){var i=+b.dataset.ap,c=L[i],te=$('cT'+i).value;
    if(!te){$('cE'+i).textContent='Escolha o técnico responsável.';return;}
    b.disabled=true;call('aprovar_candidato',{linha:c.linha,chave:c.chave,tecnicoEmail:te,base:NovoCli.base(i,liga[i]),sugerido:NovoCli.sugerido(i)}).then(function(d){b.disabled=false;
      if(!d.ok){$('cE'+i).textContent=d.message||d.error;return;}D.clientes.push(d.cliente);index();done(i,'Cliente aprovado.',d.cliente);});};});
  document.querySelectorAll('[data-rc]').forEach(function(b){b.onclick=function(){var i=+b.dataset.rc,c=L[i];
    if(b.dataset.ok!=='1'){b.dataset.ok='1';b.textContent='Confirmar recusa';return;}
    call('recusar_candidato',{linha:c.linha,chave:c.chave}).then(function(d){if(!d.ok){$('cE'+i).textContent=d.message||d.error;return;}done(i,'Cadastro recusado.');});};});
}

/* ---------- Equipe ---------- */
function vEquipe(){
  $('view').innerHTML='<div class="loading"><div class="spin"></div>Carregando…</div>';
  call('list_equipe').then(function(d){
    if(!d.ok){$('view').innerHTML='<div class="card"><div class="empty">'+esc(d.error)+'</div></div>';return;}
    var ativos=d.equipe.filter(function(m){return String(m.ativo).toUpperCase()==='SIM';}).length;
    $('view').innerHTML='<div class="ph"><div><h1>Equipe</h1><p>'+ativos+' pessoas com acesso. Só entra no Hub quem está ativo aqui.</p></div></div>'+
      '<div class="grid g2"><div class="card"><div class="ch"><h2>E-mails autorizados</h2></div><div class="tblw"><table class="t"><thead><tr><th>Pessoa</th><th>Perfil</th><th></th></tr></thead><tbody>'+
      d.equipe.map(function(m){var on=String(m.ativo).toUpperCase()==='SIM';return '<tr'+(on?'':' style="opacity:.55"')+'><td><div class="cell" style="min-width:200px"><div class="av2 foto-ed" data-foto="'+esc(m.email)+'" title="Trocar foto">'+(m.foto?'<img src="'+esc(m.foto)+'" alt="">':esc(ini(m.nome||m.email)))+'</div><div><b>'+esc(m.nome)+'</b><span>'+esc(m.email)+'</span></div></div></td>'+
        '<td><select data-pe="'+esc(m.email)+'" style="width:auto"><option value="equipe"'+(m.perfil!=='admin'?' selected':'')+'>Equipe</option><option value="admin"'+(m.perfil==='admin'?' selected':'')+'>Admin</option></select></td>'+
        '<td class="n"><button class="btn sm '+(on?'danger':'ghost')+'" data-at="'+esc(m.email)+'" data-v="'+(on?'NAO':'SIM')+'">'+(on?'Remover acesso':'Reativar')+'</button></td></tr>';}).join('')+'</tbody></table></div></div>'+
      '<div class="card"><div class="ch"><h2>Adicionar pessoa</h2></div><div class="field"><label>Nome</label><input id="nNome"></div><div class="field"><label>E-mail</label><input id="nEmail" type="email" placeholder="nome@altagenetics.com"></div>'+
      '<div class="field"><label>Perfil</label><select id="nPerfil"><option value="equipe">Equipe</option><option value="admin">Admin</option></select></div><button class="btn" id="nAdd">'+ic('plus')+'Adicionar</button><div class="err" id="nErr"></div>'+
      '<p class="muted" style="font-size:12.5px;margin:10px 0 0">Clique na foto de alguém para trocar. Cada pessoa também troca a própria clicando no avatar, no canto de cima. Admins aprovam novos clientes, trocam o técnico responsável e gerenciam esta lista.</p></div></div>';
    hydrate($('view'));
    document.querySelectorAll('[data-foto]').forEach(function(a){a.onclick=function(){trocarFoto(a.dataset.foto,vEquipe);};});
    document.querySelectorAll('[data-pe]').forEach(function(s){s.onchange=function(){call('save_membro',{membro:{email:s.dataset.pe,perfil:s.value}}).then(function(r){toast(r.ok?'Perfil alterado.':r.error,r.ok?'check':'alert');});};});
    document.querySelectorAll('[data-at]').forEach(function(b){b.onclick=function(){call('save_membro',{membro:{email:b.dataset.at,ativo:b.dataset.v}}).then(function(r){if(!r.ok){toast(r.error,'alert');return;}vEquipe();refresh();});};});
    $('nAdd').onclick=function(){var em=$('nEmail').value.trim();if(!em){$('nErr').textContent='Informe o e-mail.';return;}
      call('save_membro',{membro:{email:em,nome:$('nNome').value.trim(),perfil:$('nPerfil').value}}).then(function(r){if(!r.ok){$('nErr').textContent=r.error;return;}toast('Pessoa adicionada.');vEquipe();refresh();});};
  });
}
function refresh(cb){call('bootstrap').then(function(d){if(d.ok){S.data=d;d.clientesCria=d.clientes;d.clientesInt=(d.integra||[]).map(intParaHub);if(S.prog==='integra')d.clientes=d.clientesInt;index();badge();meuAv();if(cb)cb();}});}

/* ---------- CSV (base de vendas) ---------- */
function parseCSV(t){
  var rows=[],row=[],f='',q=false;t=t.replace(/^﻿/,'');
  var l0=t.split('\n')[0];var sep=(l0.split(';').length>l0.split(',').length)?';':',';
  for(var i=0;i<t.length;i++){var ch=t[i];
    if(q){if(ch==='"'){if(t[i+1]==='"'){f+='"';i++;}else q=false;}else f+=ch;}
    else if(ch==='"')q=true; else if(ch===sep){row.push(f);f='';}
    else if(ch==='\n'){row.push(f);rows.push(row);row=[];f='';} else if(ch!=='\r')f+=ch;}
  if(f||row.length){row.push(f);rows.push(row);}
  var h=rows.shift().map(function(x){return x.trim();});
  return rows.filter(function(r){return r.join('').trim();}).map(function(r){var o={};h.forEach(function(k,j){o[k]=r[j]==null?'':r[j];});return o;});
}
function telaLogin(){try{var hint=localStorage.getItem('altaCriaHub.emailHint');if(hint&&!$('lEmail').value)$('lEmail').value=hint;}catch(e){} $('lEmail').focus();}
// Login único (17/12/2026): com sessão aberta nos Dashs Leite (mesmo site), entra sem pedir código.
function sessaoPortal(){try{var p=JSON.parse(localStorage.getItem('leiteDashs.session')||'null');if(p&&p.email&&p.token&&Number(p.expires)>Date.now())return p;}catch(e){}return null;}
