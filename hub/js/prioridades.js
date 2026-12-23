/* Alta CRIA Hub — ações prioritárias: um quadro só no começo do Meu dia e na ficha do cliente (Fael, 22/12/2026).
 * Cada assunto (tá-on, cliente novo, relatório, cobrança de dados) registra a sua fonte em arquivo próprio:
 *
 *   Prio.fonte({id, nome, ordem, cor, ic, itens:function(){return [{
 *     chave,       // única e estável, ex. 'relatorio:123'. É por ela que o "Feito" fica gravado
 *     clienteId,   // cliente do Alta CRIA (o quadro leva para o Integra quando ele está nos dois)
 *     titulo, detalhe, prazo:'AAAA-MM-DD' ou '',
 *     resp,        // nome completo de quem faz, só quando não é o técnico do cliente
 *     botoes:[{rot, ic, href} ou {rot, ic, fn:function(item,cliente){}}],
 *     feito:true,  // mostra o botão "Feito" (feitoRot troca o texto). Se a pendência some por outro dado, não usar
 *   }];}});
 *
 * itens() é calculada na hora, com o que está em S.data, e devolve só o que vale hoje. */
'use strict';
var Prio=(function(){
  var F=[],MOSTRA=5,aberto={};
  function fonte(f){F=F.filter(function(x){return x.id!==f.id;});F.push(f);F.sort(function(a,b){return (a.ordem||99)-(b.ordem||99);});}
  function clienteDe(id){var D=S.data;return D.byId[id]||D.byId[(D.par||{})[id]]||null;}
  // Todas as pendências do programa aberto, já sem as feitas. Uma fonte com erro não derruba as outras.
  function todas(){
    var feitas=S.data.prioFeitas||{},o=[];
    F.forEach(function(f){var L=[];
      try{L=f.itens()||[];}catch(e){console.error(e);avisoHub('prio:'+f.id,'As ações prioritárias de "'+f.nome+'" não carregaram. Recarregue a página; se continuar, avise o Rafael Azevedo.');}
      L.forEach(function(it){var c=clienteDe(it.clienteId);if(c&&!feitas[it.chave])o.push(Object.assign({},it,{fonte:f,cliente:c}));});});
    return o.sort(function(a,b){return (a.prazo||'9').localeCompare(b.prazo||'9')||String(a.cliente.fazenda||a.cliente.cliente).localeCompare(b.cliente.fazenda||b.cliente.cliente);});
  }
  // Quem faz: resp, quando houver; senão o técnico do cliente. Distrital e regional são sempre do cliente.
  function passa(it,f){return it.resp?passaLugar(it.cliente,f)&&(!f.tec||chaveCad(it.resp)===f.tec):passaCasc(it.cliente,f);}
  function prazoHtml(d){if(!d)return '';var h=today();
    return d<h?'<span class="pill bad">venceu '+Agenda.dm(d)+'</span>':d===h?'<span class="pill warn">hoje</span>':'<span class="pill">até '+Agenda.dm(d)+'</span>';}
  var REG=[];
  function itemHtml(it,semNome,comTec){
    var n=REG.push(it)-1,c=it.cliente,quem=it.resp||c.tecnico;
    var bts=(it.botoes||[]).map(function(b,i){return b.href?'<a class="btn sm'+(i?' ghost':' gold')+'" target="_blank" rel="noopener" href="'+esc(b.href)+'">'+(b.ic?ic(b.ic,14):'')+esc(b.rot)+'</a>'
      :'<button type="button" class="btn sm'+(i?' ghost':' gold')+'" data-pb="'+n+':'+i+'">'+(b.ic?ic(b.ic,14):'')+esc(b.rot)+'</button>';}).join('');
    return '<li'+(semNome?'':' data-id="'+esc(c.id)+'"')+'>'+(semNome?'<span class="dot" style="background:'+(it.fonte.cor||'var(--navy)')+'">'+ic(it.fonte.ic||'list',15)+'</span>':avCli(c))+
      '<div class="meta"><b>'+esc(semNome?it.titulo:(c.fazenda||c.cliente))+(!semNome&&c.vip==='SIM'?' <span class="pill vip">VIP</span>':'')+'</b><span>'+esc([semNome?'':it.titulo,it.detalhe,comTec&&quem?primeiro(quem):''].filter(Boolean).join(' · '))+'</span></div>'+
      (it.semPrazo?'':prazoHtml(it.prazo))+'<div class="pbs">'+bts+(it.feito?'<button type="button" class="btn sm ghost" data-pf="'+n+'">'+(it.feitoRot?'':ic('check',14))+esc(it.feitoRot||'Feito')+'</button>':'')+'</div></li>';
  }
  // Quadro do Meu dia. f = filtros em cascata da tela; mine = a pessoa está vendo a própria carteira.
  function quadroHtml(f,mine){
    REG=[];
    var L=todas().filter(function(it){return passa(it,f);}),tec=nomeCasc(f,'tec'),ag=S.prog==='integra'?'':Agenda.linhaHtml(tec),h=today();
    if(!L.length&&!ag)return '';
    var venc=L.filter(function(i){return i.prazo&&i.prazo<h;}).length;
    return '<div class="card prq"><div class="ch"><h2>Ações prioritárias</h2><span class="sub">'+(L.length?L.length+(L.length>1?' pendências':' pendência')+(venc?', '+venc+(venc>1?' vencidas':' vencida'):''):'nada pendente agora')+'</span></div>'+
      F.map(function(ft){var G=L.filter(function(i){return i.fonte===ft;});if(!G.length)return '';
        var tudo=aberto[ft.id]||G.length<=MOSTRA+1;
        return '<section><h3><span class="dot" style="background:'+(ft.cor||'var(--navy)')+'">'+ic(ft.ic||'list',14)+'</span>'+esc(ft.nome)+' <em>'+G.length+'</em></h3><ul class="prio">'+
          (tudo?G:G.slice(0,MOSTRA)).map(function(i){return itemHtml(i,false,!mine);}).join('')+'</ul>'+
          (G.length>MOSTRA+1?'<button type="button" class="linkbtn" data-pm="'+esc(ft.id)+'">'+(tudo?'Mostrar menos':'Ver todas ('+G.length+')')+'</button>':'')+'</section>';}).join('')+ag+'</div>';
  }
  // Bloco da ficha: as pendências deste cliente (também quando a ficha aberta é a do outro programa).
  function fichaHtml(c){REG=[];
    var L=todas().filter(function(it){return it.cliente.id===c.id;});if(!L.length)return '';
    return '<div class="card prq"><div class="ch"><h2>Ações prioritárias</h2></div><ul class="prio nc">'+L.map(function(i){return itemHtml(i,true,!!i.resp);}).join('')+'</ul></div>';}
  function ligar(root,redesenhar){
    root.querySelectorAll('.prq a.btn').forEach(function(a){a.addEventListener('click',function(e){e.stopPropagation();});});
    var reg=REG;
    root.querySelectorAll('[data-pb]').forEach(function(b){b.onclick=function(e){e.stopPropagation();var p=b.dataset.pb.split(':'),it=reg[p[0]];it.botoes[p[1]].fn(it,it.cliente);};});
    root.querySelectorAll('[data-pf]').forEach(function(b){b.onclick=function(e){e.stopPropagation();b.disabled=true;feito(reg[b.dataset.pf],redesenhar,b);};});
    root.querySelectorAll('[data-pm]').forEach(function(b){b.onclick=function(){aberto[b.dataset.pm]=!aberto[b.dataset.pm];redesenhar();};});
  }
  function feito(it,redesenhar,b){
    var D=S.data;
    return call('prio_feita',{chave:it.chave,clienteId:it.clienteId}).then(function(d){
      if(!d.ok){if(b)b.disabled=false;toast('Não salvou: '+(d.message||d.error),'alert');return;}
      if(S.data!==D)return;(D.prioFeitas=D.prioFeitas||{})[it.chave]=d.feita;redesenhar();
      avisoAcao(it.titulo+' · '+(it.cliente.fazenda||it.cliente.cliente),function(btn,fecha){btn.disabled=true;
        call('prio_feita',{chave:it.chave,clienteId:it.clienteId,desfazer:true}).then(function(r){fecha();if(!r.ok){toast('Não desfez: '+(r.message||r.error),'alert');return;}delete D.prioFeitas[it.chave];if(S.data===D)redesenhar();});});
    });
  }
  // Depois de mudar algo por uma janela: atualiza a tela de trás e a ficha, se estiver aberta.
  function atualizar(){index();var y=window.scrollY;render();window.scrollTo(0,y);if(!$('ficha').classList.contains('hidden')&&S._fid)openFicha(S._fid);}
  return {fonte:fonte,todas:todas,quadroHtml:quadroHtml,fichaHtml:fichaHtml,ligar:ligar,atualizar:atualizar};
})();
window.Prio=Prio;

/* ---------- reuniões agendadas ----------
 * Agendada ou cancelada não conta como contato feito; vira "realizada" quando alguém registra o que aconteceu. */
function situacaoAcao(a){return String(a.detalhes||'').indexOf('situacao')<0?'':detalhes(a).situacao||'';}
function acaoFeita(a){var s=situacaoAcao(a);return s!=='agendada'&&s!=='cancelada';}
function salvarReuniao(a,dados,msg){
  return call('atualizar_acao',Object.assign({id:a.id},dados)).then(function(d){
    if(!d.ok){toast('Não salvou: '+(d.message||d.error),'alert');return false;}
    S.data.acoes=S.data.acoes.map(function(x){return x.id===a.id?d.acao:x;});if(msg)toast(msg);return d.acao;});}
// Janela única da reunião: registrar o que aconteceu, remarcar ou cancelar. Serve para qualquer ação agendada.
function abrirReuniao(id,modo){
  var a=S.data.acoes.filter(function(x){return x.id===id;})[0];if(!a)return;
  var D=S.data,c=D.byId[a.clienteId]||D.byId[(D.par||{})[a.clienteId]]||{},det=detalhes(a),reg=modo!=='remarcar';
  var pess=contatosDe(c).filter(function(p){return p.nome;}),part=(partLista(a.participantes)||[]).map(function(p){return {nome:p.nome||'',funcao:p.funcao||''};});
  var o=overlay('<div class="hd">'+ic('meet')+'<h2>'+esc((reg?'Registrar: ':'Alterar: ')+curto(a.tipo))+'</h2><button class="x" data-x aria-label="Fechar">'+ic('x')+'</button></div>'+
    '<p class="muted" style="margin:0 0 12px">'+esc(c.fazenda||c.cliente||'')+' · marcada para '+fmtD(a.data)+(det.hora?', das '+esc(det.hora)+(det.horaFim?' às '+esc(det.horaFim):''):'')+(det.quem?' · com '+esc(det.quem):'')+'</p>'+
    (reg?'<div class="field"><label for="arData">Data em que aconteceu</label><input type="date" id="arData" max="'+today()+'" value="'+esc(a.data>today()?today():a.data)+'"></div>'+
        '<div id="arPart"></div>'+
        '<div class="field"><label for="arRes">Resumo da conversa</label><textarea id="arRes" rows="4"></textarea></div><div class="field"><label for="arPon">Pontos de atenção</label><textarea id="arPon" rows="2">'+esc(det.pontos||'')+'</textarea></div>'
      :'<div class="f3"><div class="field"><label for="arData">Data</label><input type="date" id="arData" value="'+esc(a.data)+'"></div><div class="field"><label for="arHi">Início</label><input type="time" id="arHi" value="'+esc(det.hora||'')+'"></div><div class="field"><label for="arHf">Fim</label><input type="time" id="arHf" value="'+esc(det.horaFim||'')+'"></div></div>'+
        '<p class="muted pnota" style="margin:0 0 12px">Mudou o horário? Avise a fazenda e altere também o convite no Outlook.</p>')+
    '<div style="display:flex;gap:10px;flex-wrap:wrap;align-items:center"><button class="btn gold" id="arOk">'+ic('check')+(reg?'Salvar como realizada':'Salvar nova data')+'</button>'+
      '<button class="btn ghost" id="arTroca">'+(reg?'Remarcar':'Já aconteceu')+'</button><button class="btn danger" id="arCanc">Cancelar reunião</button><span class="err" id="arErr" style="margin:0"></span></div>');
  // Participantes (Ana, 23/12/2026): número e nome/função livres, como no registro pela ficha; os contatos são atalho.
  function lerPart(){o.querySelectorAll('#arPart .prow').forEach(function(r,i){part[i]={nome:r.querySelector('[data-pn]').value,funcao:r.querySelector('[data-pf]').value};});}
  // Nome e função juntos: a fazenda pode ter dois contatos com o mesmo nome.
  function linhaDe(p){var k=function(x){return nrm(x.nome)+'|'+nrm(x.funcao);};return part.map(k).indexOf(k(p));}
  function pintaPart(){
    $('arPart').innerHTML=(pess.length?'<div class="field"><label>Contatos da fazenda que participaram</label><div class="arp">'+pess.map(function(p,i){return '<label><input type="checkbox" data-ap="'+i+'"'+(linhaDe(p)>=0?' checked':'')+'>'+esc(p.nome)+(p.funcao?' <small>'+esc(p.funcao)+'</small>':'')+'</label>';}).join('')+'</div></div>':'')+partCampos(part,'arNP');
    $('arNP').onchange=function(){lerPart();var n=+this.value;while(part.length<n)part.push({nome:'',funcao:''});part.length=n;pintaPart();
      var v=Array.prototype.filter.call(o.querySelectorAll('#arPart [data-pn]'),function(x){return !x.value;})[0];if(v)v.focus();};
    o.querySelectorAll('[data-ap]').forEach(function(x){x.onchange=function(){lerPart();var p=pess[x.dataset.ap],i=linhaDe(p);
      if(!x.checked){if(i>=0)part.splice(i,1);}
      else if(i<0){var n={nome:p.nome,funcao:p.funcao||''},v=part.map(function(y){return !y.nome.trim()&&!y.funcao.trim();}).indexOf(true);if(v>=0)part[v]=n;else part.push(n);}
      pintaPart();o.querySelector('[data-ap="'+x.dataset.ap+'"]').focus();};});
  }
  if(reg)pintaPart();
  var fim=function(bt,dados,msg){bt.disabled=true;salvarReuniao(a,dados,msg).then(function(ok){bt.disabled=false;if(ok){o.remove();Prio.atualizar();}});};
  $('arTroca').onclick=function(){o.remove();abrirReuniao(id,reg?'remarcar':'');};
  $('arCanc').onclick=function(){if(this.dataset.ok!=='1'){this.dataset.ok='1';this.textContent='Clique de novo para cancelar';return;}fim(this,{detalhes:{situacao:'cancelada'}},'Reunião cancelada.');};
  $('arOk').onclick=function(){
    var d=$('arData').value,res;if(!d){$('arErr').textContent='Informe a data.';return;}
    if(!reg){if(d<today()){$('arErr').textContent='A nova data não pode ser antes de hoje.';return;}
      var hi=$('arHi').value,hf=$('arHf').value;fim(this,{data:d,resumo:'Reunião agendada para '+fmtD(d)+(hi?', das '+hi+(hf?' às '+hf:''):'')+'.',detalhes:{hora:hi,horaFim:hf,situacao:'agendada'}},'Reunião remarcada.');return;}
    if(d>today()){$('arErr').textContent='A data não pode ser depois de hoje.';return;}
    res=$('arRes').value.trim();if(!res){$('arErr').textContent='Escreva um resumo.';$('arRes').focus();return;}
    lerPart();fim(this,{data:d,resumo:res,participantes:partLimpa(part),detalhes:{pontos:$('arPon').value.trim(),situacao:'realizada',nPart:part.length}},'Reunião registrada.');
  };
}
// WhatsApp com a mensagem pronta: um contato com telefone abre direto; mais de um, escolhe na lista.
function botaoWhats(c,rot,texto){
  var L=contatosDe(c).filter(function(p){return telWa(p.tel);});
  if(L.length===1)return {rot:rot,ic:'wa',href:waLink(L[0].tel,texto)};
  return {rot:rot,ic:'wa',fn:function(){
    overlay('<div class="hd">'+ic('wa')+'<h2>'+esc(rot)+'</h2><button class="x" data-x aria-label="Fechar">'+ic('x')+'</button></div><p class="muted" style="margin:0 0 12px">'+esc(c.fazenda||c.cliente)+'</p>'+
      (L.length?L.map(function(p){return '<div class="ctt"><div class="who"><b>'+esc(p.nome||'(sem nome)')+'</b><span>'+esc([p.funcao,fmtTel(p.tel)].filter(Boolean).join(' · '))+'</span></div><div class="bts"><a class="btn sm gold" target="_blank" rel="noopener" href="'+esc(waLink(p.tel,texto))+'">'+ic('wa',15)+'Abrir WhatsApp</a></div></div>';}).join('')
        :'<div class="empty">Nenhum telefone cadastrado. Inclua na aba Pessoas da ficha.</div>')+
      '<div class="card" style="margin:14px 0 0;background:#FAFBFE"><div style="white-space:pre-wrap;font-size:13px;color:var(--ink-2)">'+esc(texto)+'</div></div>');}};
}

/* ---------- fontes do tá-on ---------- */
var TIPO_TAON='Reunião Alta CRIA tá-on';
function irTaon(id,acaoId){if(S.prog!=='cria')setProg('cria',true);closeFicha();TaOn.abrir(id,acaoId);go('taon');}
function agendadas(){return S.data.acoes.filter(function(a){return situacaoAcao(a)==='agendada'&&a.tipo===TIPO_TAON;});}
Prio.fonte({id:'taon-reuniao',nome:'Reuniões tá-on marcadas',ordem:5,cor:'var(--s1)',ic:'meet',itens:function(){
  var h=today(),o=[];
  agendadas().forEach(function(a){
    var c=S.data.clientesCria.filter(function(x){return x.id===a.clienteId;})[0];if(!c||c.status==='excluido')return; // cadastro excluído (ex.: teste)
    var d=detalhes(a),hora=d.hora||'',resp=d.quem&&chaveCad(d.quem)!==chaveCad(c.tecnico)?d.quem:'';
    var base={clienteId:c.id,resp:resp,prazo:a.data};
    if(a.data===h)o.push(Object.assign({},base,{chave:'taon-conf:'+a.id+':'+a.data,titulo:'Confirmar a reunião de hoje'+(hora?', às '+hora:''),detalhe:'',feito:true,feitoRot:'Já confirmei',
      botoes:[botaoWhats(c,'Confirmar no WhatsApp',TaOn.msgHoje(c,hora,d.quem||c.tecnico))]}));
    if(a.data<=h)o.push(Object.assign({},base,{chave:'taon-reg:'+a.id,titulo:a.data===h?'Registrar a reunião de hoje':'Registrar como foi a reunião',detalhe:a.data===h?'depois que ela acontecer':'',
      botoes:[{rot:'Registrar',ic:'check',fn:function(){abrirReuniao(a.id);}}]}));
    else o.push(Object.assign({},base,{chave:'taon-marc:'+a.id,titulo:'Tá-on dia '+Agenda.dm(a.data)+(hora?', às '+hora:''),detalhe:'',semPrazo:true,
      botoes:[{rot:'Ver convite',ic:'meet',fn:function(){irTaon(c.id,a.id);}},{rot:'Alterar',fn:function(){abrirReuniao(a.id,'remarcar');}}]}));
  });
  return o;}});
// Marcar o tá-on: da data de envio dos relatórios até 14 dias depois da janela. Só etapas que valem para o cliente (geral ou VIP).
Prio.fonte({id:'taon-marcar',nome:'Marcar o tá-on',ordem:25,cor:'var(--s1)',ic:'cal',itens:function(){
  var h=today(),o=[],E=Agenda.comTaon().filter(function(e){return e.ini<=h;}).slice(-1)[0];if(!E)return o;
  var tem={};S.data.acoes.forEach(function(a){if(a.tipo===TIPO_TAON&&situacaoAcao(a)!=='cancelada'&&a.data>=E.ini)tem[a.clienteId]=1;});
  S.data.clientesCria.forEach(function(c){
    if(c.status!=='ativo'||tem[c.id]||tem[(S.data.par||{})[c.id]])return;
    var j=Agenda.taonDe(E,c),env=Agenda.envioDe(E,c.tecnico);if(!j.vale||h<(env||j.ini)||h>Agenda.limite(j))return;
    var s=sitColeta(c,coletaPorId(E.id));if(s==='na')return;
    o.push({chave:'taon-marcar:'+E.id+':'+c.id,clienteId:c.id,titulo:'Marcar o tá-on, '+Agenda.faixa(j.ini,j.fim),detalhe:s==='falta'?'ainda não enviou os dados':'',prazo:j.fim,feito:true,feitoRot:'Não quer agora',
      botoes:[{rot:'Marcar',ic:'cal',fn:function(){irTaon(c.id);}}]});
  });
  return o;}});
