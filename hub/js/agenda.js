/* Alta CRIA Hub — agenda do ano: coletas, questionário e tá-on, geral e VIP, com as datas de cada técnico (Fael, 22/12/2026).
 * As datas moram na aba Coletas da planilha (coluna "agenda") e são editadas aqui por Rafael e Ana. O servidor lê o mesmo
 * dado em Agenda.gs (agenda_): mexeu em lerEtapa, mexa lá também.
 * Outras telas usam: Agenda.etapas(), etapa(id), etapaAtual(), envioDe(etapa, técnico), taonDe(etapa, cliente, técnico). */
'use strict';
var Agenda=(function(){
  function lerEtapa(r){
    var a=jsonOu(r.agenda,{})||{},t=a.taon||{};
    return {id:r.id,coletaId:r.id,tipo:r.tipo||'coleta',nome:r.nome,publico:r.publico||'todos',lembretes:a.lembretes||[],ini:r.data,fim:a.fim||r.data,
      analise:a.analise||'',envio:a.envio||'',envioTec:a.envioTec||{},taon:t.publico?{publico:t.publico,padrao:t.padrao||null,tec:t.tec||{}}:null};
  }
  function ler(coletas){return (coletas||[]).map(lerEtapa).sort(function(a,b){return a.ini.localeCompare(b.ini);});}
  function etapas(){return (S.data&&S.data.agenda)||[];}
  function etapa(id){return etapas().filter(function(e){return e.id===id;})[0]||null;}
  function comTaon(){return etapas().filter(function(e){return e.tipo==='coleta'&&e.taon;});}
  function doTec(mapa,nome){var k=chaveCad(nome),v=null;Object.keys(mapa||{}).forEach(function(n){if(chaveCad(n)===k)v=mapa[n];});return v;}
  // Etapa de coleta que está valendo: a última cujo lembrete já saiu; antes da primeira, a próxima.
  function etapaAtual(){var L=etapas().filter(function(e){return e.tipo==='coleta';}),h=today(),at=null;
    L.forEach(function(e){if((e.lembretes[0]||e.ini)<=h)at=e;});return at||L[0]||null;}
  function envioDe(e,tec){return doTec(e.envioTec,tec)||e.envio||'';}
  // geral = true quando o técnico não tem data própria e está usando a data geral.
  function janela(e,tec){if(!e||!e.taon)return null;var f=doTec(e.taon.tec,tec),g=!f;f=f||e.taon.padrao;return f?{ini:f[0],fim:f[1],geral:g}:null;}
  function valePara(publico,c){return publico!=='vip'||c.vip==='SIM';}
  function taonDe(e,c,tec){var j=janela(e,tec||(c&&c.tecnico));return {vale:!!j&&(!c||valePara(e.taon.publico,c)),ini:j?j.ini:'',fim:j?j.fim:'',geral:!!(j&&j.geral)};}
  // A que etapa pertence uma reunião feita neste dia: vai do começo da coleta até a véspera da próxima.
  function etapaDoDia(d){var at=null;comTaon().forEach(function(e){if(e.ini<=d)at=e;});return at;}
  var ATRASO=14; // dias depois da janela em que o tá-on da etapa ainda é cobrado
  function limite(j){var x=new Date(j.fim+'T12:00:00');x.setDate(x.getDate()+ATRASO);return x.toISOString().slice(0,10);}
  // Próxima janela de tá-on (ou a que está aberta ou acabou de passar) de quem vai fazer; para cliente, só as que valem para ele.
  function proximoTaon(c,tec){var h=today();return comTaon().map(function(e){return {e:e,j:taonDe(e,c,tec)};}).filter(function(x){return x.j.vale&&limite(x.j)>=h;})[0]||null;}
  function dm(d){return d?d.slice(8,10)+'/'+d.slice(5,7):'';}
  function faixa(a,b){return !b||a===b?dm(a):(a.slice(0,7)===b.slice(0,7)?a.slice(8,10)+' a '+dm(b):dm(a)+' a '+dm(b));}

  /* ---------- próximas datas (uma linha no Meu dia) ---------- */
  function proximas(tec,n){
    var h=today(),o=[];
    etapas().forEach(function(e){
      var vip=e.publico==='vip'?' (só VIP)':'',q=e.tipo==='questionario';
      e.lembretes.forEach(function(d){o.push([d,d,'Lembrete por e-mail']);});
      o.push([e.ini,e.fim,(q?'Questionário online':'Coleta')+vip]);
      if(e.analise)o.push([e.analise,e.analise,'Análise']);
      var en=tec?envioDe(e,tec):e.envio;if(en)o.push([en,en,'Envio dos relatórios'+vip]);
      if(e.taon){var v=e.taon.publico==='vip'?' (só VIP)':'';
        if(tec){var j=janela(e,tec);if(j)o.push([j.ini,j.fim,'Tá-on'+v]);}
        else gruposTaon(e).forEach(function(g){o.push([g.ini,g.fim,'Tá-on'+v+(g.quem.length?' de '+lista(g.quem.map(primeiro)):'')]);});}
    });
    return o.filter(function(x){return x[1]>=h;}).sort(function(a,b){return a[0].localeCompare(b[0])||a[1].localeCompare(b[1]);}).slice(0,n||4)
      .map(function(x){return {ini:x[0],fim:x[1],txt:x[2],agora:x[0]<=h};});
  }
  function lista(l){return l.length>1?l.slice(0,-1).join(', ')+' e '+l[l.length-1]:l[0]||'';}
  function gruposTaon(e){var g={};Object.keys(e.taon.tec).forEach(function(n){var f=e.taon.tec[n],k=f.join();(g[k]=g[k]||{ini:f[0],fim:f[1],quem:[]}).quem.push(n);});
    var l=Object.keys(g).map(function(k){return g[k];});if(!l.length&&e.taon.padrao)l.push({ini:e.taon.padrao[0],fim:e.taon.padrao[1],quem:[]});
    return l.sort(function(a,b){return a.ini.localeCompare(b.ini)||a.fim.localeCompare(b.fim);});}
  function linhaHtml(tec){var L=proximas(tec,4);if(!L.length)return '';
    return '<div class="agl"><b>'+ic('cal',15)+'Próximas datas</b>'+L.map(function(x){return '<span class="'+(x.agora?'on':'')+'"><i>'+(x.agora?'agora, até '+dm(x.fim):faixa(x.ini,x.fim))+'</i>'+esc(x.txt)+'</span>';}).join('')+'<button type="button" class="linkbtn" data-agenda>Ver agenda</button></div>';}

  /* ---------- quadro da aba Agenda ---------- */
  // Técnicos com cliente ativo que ainda usam a data geral do tá-on.
  function semData(){var com={};comTaon().forEach(function(e){Object.keys(e.taon.tec).forEach(function(n){com[chaveCad(n)]=1;});});
    return tecnicosCria().filter(function(n){return !com[chaveCad(n)];});}
  function tecnicosCria(){var m={};(S.data.clientesCria||S.data.clientes).forEach(function(c){if(c.status==='ativo'&&c.tecnico)m[c.tecnico]=1;});return Object.keys(m).sort(function(a,b){return a.localeCompare(b);});}
  function quadroHtml(){
    var E=etapas(),h=today();if(!E.length)return '';
    var eu=meuTec(),falta=semData(),pub=function(p){return p==='vip'?'<span class="pill vip">Só VIP</span>':'<span class="pill">Todos</span>';},prox=E.filter(function(e){return fimTudo(e)>=h;})[0];
    var env=function(e){var x=Object.keys(e.envioTec);return e.envio?dm(e.envio)+(x.length?'<small>'+x.map(function(n){return esc(primeiro(n))+' '+dm(e.envioTec[n]);}).join(', ')+'</small>':''):'<span class="muted">—</span>';};
    return '<div class="card"><div class="ch"><h2>Agenda '+esc(E[0].ini.slice(0,4)===E[E.length-1].ini.slice(0,4)?E[0].ini.slice(0,4):'')+'</h2><span class="sub">coletas, questionário e tá-on</span></div>'+
      '<div class="tblw agq"><table class="t"><thead><tr><th>Etapa</th><th>Quem envia</th><th>Lembrete</th><th>Período</th><th>Análise</th><th>Envio pelos técnicos</th><th>Tá-on</th></tr></thead><tbody>'+
      E.map(function(e){return '<tr class="'+(fimTudo(e)<h?'pas':e===prox?'prox':'')+'"><td><b>'+esc(e.nome)+'</b></td><td>'+pub(e.publico)+'</td><td>'+(e.lembretes.map(dm).join(' e ')||'<span class="muted">—</span>')+'</td><td>'+faixa(e.ini,e.fim)+'</td><td>'+(dm(e.analise)||'<span class="muted">—</span>')+'</td><td>'+env(e)+'</td>'+
        '<td class="agt">'+(e.taon?pub(e.taon.publico)+gruposTaon(e).map(function(g){var meu=g.quem.some(function(n){return chaveCad(n)===chaveCad(eu);});return '<div class="'+(meu&&eu?'meu':'')+'"><b>'+faixa(g.ini,g.fim)+'</b> '+esc(g.quem.map(primeiro).join(', '))+'</div>';}).join(''):'<span class="muted">—</span>')+'</td></tr>';}).join('')+
      '</tbody></table></div>'+(falta.length?'<p class="muted pnota">'+esc(lista(falta.map(primeiro)))+' ainda '+(falta.length>1?'não têm':'não tem')+' datas próprias de tá-on. Até definir, vale a data geral de cada etapa'+(S.session.todos?' (em <b>Editar etapa</b> dá para pôr as datas).':'.')+'</p>':'')+'</div>';
  }
  function fimTudo(e){var m=[e.fim,e.envio];Object.keys(e.envioTec).forEach(function(n){m.push(e.envioTec[n]);});
    if(e.taon){if(e.taon.padrao)m.push(e.taon.padrao[1]);Object.keys(e.taon.tec).forEach(function(n){m.push(e.taon.tec[n][1]);});}
    return m.filter(Boolean).sort().pop();}

  /* ---------- formulário da etapa (Rafael e Ana) ---------- */
  function formHtml(x){
    var e=lerEtapa(Object.assign({nome:'',data:''},x)),t=e.taon||{publico:'',padrao:['',''],tec:{}},nomes=tecnicosCria();
    Object.keys(t.tec).concat(Object.keys(e.envioTec)).forEach(function(n){if(!nomes.some(function(m){return chaveCad(m)===chaveCad(n);}))nomes.push(n);});
    var d=function(id,rot,v){return '<div class="field"><label for="'+id+'">'+rot+'</label><input id="'+id+'" type="date" value="'+esc(v||'')+'"></div>';};
    var s=function(id,rot,v,o){return '<div class="field"><label for="'+id+'">'+rot+'</label><select id="'+id+'">'+o.map(function(p){return '<option value="'+p[0]+'"'+(p[0]===v?' selected':'')+'>'+p[1]+'</option>';}).join('')+'</select></div>';};
    return '<div class="card"><div class="ch"><h2>'+(x.id?'Editar etapa':'Nova etapa')+'</h2></div>'+
      '<div class="f3"><div class="field"><label for="coNome">Nome</label><input id="coNome" maxlength="60" placeholder="Ex.: Coleta jan/28" value="'+esc(x.nome)+'"></div>'+s('agTipo','O que é',e.tipo,[['coleta','Coleta de dados'],['questionario','Questionário online']])+s('agPub','Quem envia',e.publico,[['todos','Todos os clientes'],['vip','Só clientes VIP']])+'</div>'+
      '<div class="f3">'+d('coData','Início',x.data)+d('agFim','Fim',x.id?e.fim:'')+d('agLem1','1º lembrete por e-mail',e.lembretes[0])+'</div>'+
      '<div class="f3">'+d('agLem2','2º lembrete (se houver)',e.lembretes[1])+d('agAna','Análise',e.analise)+d('agEnv','Envio pelos técnicos',e.envio)+'</div>'+
      '<div class="f3">'+s('agTp','Tá-on',t.publico,[['','Sem tá-on nesta etapa'],['todos','Todos os clientes'],['vip','Só clientes VIP']])+d('agTi','Tá-on geral: início',(t.padrao||[])[0])+d('agTf','Tá-on geral: fim',(t.padrao||[])[1])+'</div>'+
      '<details class="agd"'+(x.id?' open':'')+'><summary>Datas de cada técnico</summary><p class="muted pnota" style="margin:0 0 8px">Em branco, vale a data geral.</p><div class="tblw"><table class="t"><thead><tr><th>Técnico</th><th>Tá-on: início</th><th>Tá-on: fim</th><th>Envio (se for outro dia)</th></tr></thead><tbody>'+
        nomes.map(function(n){var f=doTec(t.tec,n)||['',''],v=doTec(e.envioTec,n)||'';return '<tr data-agn="'+esc(n)+'"><td>'+esc(n)+'</td>'+[f[0],f[1],v].map(function(z,i){return '<td><input type="date" aria-label="'+['Início do tá-on','Fim do tá-on','Envio'][i]+' de '+esc(n)+'" value="'+esc(z)+'"></td>';}).join('')+'</tr>';}).join('')+'</tbody></table></div></details>'+
      '<p class="muted pnota" style="margin:12px 0">Os clientes só aparecem como pendentes a partir do início. Quem entrar no programa depois dele fica como "não se aplica".</p>'+
      '<div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap"><button class="btn gold" id="coOk">'+ic('check')+'Salvar etapa</button><button class="btn ghost" id="coNo">Cancelar</button>'+(x.id?'<button class="btn danger" id="coX">Excluir etapa</button>':'')+'<span class="err" id="coErr" style="margin:0"></span></div></div>';
  }
  function lerForm(){
    var v=function(id){return $(id).value;},a={fim:v('agFim'),lembretes:[v('agLem1'),v('agLem2')].filter(Boolean),analise:v('agAna'),envio:v('agEnv'),envioTec:{}},tec={};
    document.querySelectorAll('[data-agn]').forEach(function(tr){var i=tr.querySelectorAll('input'),n=tr.dataset.agn;if(i[0].value||i[1].value)tec[n]=[i[0].value,i[1].value];if(i[2].value)a.envioTec[n]=i[2].value;});
    if(v('agTp'))a.taon={publico:v('agTp'),padrao:[v('agTi'),v('agTf')],tec:tec};
    return {nome:v('coNome').trim(),data:v('coData'),tipo:v('agTipo'),publico:v('agPub'),agenda:a};
  }
  document.addEventListener('click',function(e){if(e.target.closest&&e.target.closest('[data-agenda]')){if(S.prog!=='cria')setProg('cria',true);go('coletas');}});
  return {ler:ler,limite:limite,etapas:etapas,etapa:etapa,etapaAtual:etapaAtual,envioDe:envioDe,taonDe:taonDe,janela:janela,valePara:valePara,etapaDoDia:etapaDoDia,proximoTaon:proximoTaon,comTaon:comTaon,
    faixa:faixa,dm:dm,linhaHtml:linhaHtml,quadroHtml:quadroHtml,formHtml:formHtml,lerForm:lerForm};
})();
window.Agenda=Agenda;
