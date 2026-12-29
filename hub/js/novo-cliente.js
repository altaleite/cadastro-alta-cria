/* Alta CRIA Hub — cliente novo (Fael, 22/12/2026).
 * 1) Aba Novos: sugere o técnico (distância até as fazendas que ele já atende + cidade dele + quantidade de clientes),
 *    preenche distrital e regional e mostra a quem falta avisar. Nada vale antes de Ana ou Rafael aprovar.
 * 2) WhatsApp da fazenda: convite do grupo e arquivo com os contatos.
 * 3) Ações prioritárias do cliente novo (quadro de prioridades.js) e Reunião de Apresentação do Programa.
 * Servidor: hub/apps-script/NovoCliente.gs. */
'use strict';
var TIPO_APRES='Reunião de Apresentação do Programa',ANA_APRES='Ana Luiza Resende',GUIA_CRIA='https://altaleite.github.io/leite-dashs/guia-alta-cria/';

var NovoCli=(function(){
  var KM_CLIENTE=1,MIN_CLIENTES=3,PERTO=3; // cada cliente da carteira pesa como 1 km; só entra quem já tem 3+ clientes no CRIA
  var geo=null,apoio=null,st={},conta=null;
  function carregaGeo(){return geo||(geo=fetch('municipios-geo.json?v=20261222').then(function(r){if(!r.ok)throw new Error('mapa das cidades não carregou');return r.json();}).catch(function(e){geo=null;throw e;}));}
  function carregaApoio(){return apoio||(apoio=call('novos_apoio').then(function(d){if(!d.ok)throw new Error(d.message||d.error);return d;}).catch(function(e){apoio=null;throw e;}));}

  /* ---------- distância ---------- */
  function coord(G,mun,uf){uf=String(uf||'').trim().toUpperCase();var n=nrm(mun).replace(new RegExp(' '+uf+'$'),'');return (G[uf]||{})[n]||null;}
  function km(a,b){var r=Math.PI/180,u=Math.pow(Math.sin((b[0]-a[0])*r/2),2)+Math.cos(a[0]*r)*Math.cos(b[0]*r)*Math.pow(Math.sin((b[1]-a[1])*r/2),2);return 12742*Math.asin(Math.sqrt(u));}
  // Carteira de cada técnico: clientes ativos dos dois programas, quem está nos dois conta uma vez.
  function carteiras(){
    var D=S.data,eq={},P={};(D.equipe||[]).forEach(function(m){eq[String(m.email).toLowerCase()]=m.nome;});
    var poe=function(c,prog){if(c.status!=='ativo')return;var e=String(c.tecnicoEmail||'').toLowerCase();if(!eq[e])return;
      var p=P[e]=P[e]||{email:e,nome:eq[e],cria:0,cli:{}};if(prog==='cria')p.cria++;p.cli[(D.pares||{})[c.id]||c.id]=c;};
    (D.clientesInt||[]).forEach(function(c){poe(c,'int');});(D.clientesCria||[]).forEach(function(c){poe(c,'cria');});
    return Object.keys(P).map(function(k){P[k].n=Object.keys(P[k].cli).length;return P[k];}).filter(function(p){return p.cria>=MIN_CLIENTES;});
  }
  function sugerir(G,cidades,mun,uf){
    var aqui=coord(G,mun,uf);if(!aqui)return null;
    return carteiras().map(function(p){
      var l=Object.keys(p.cli).map(function(k){var c=p.cli[k],q=coord(G,c.municipio,c.estado);return q?{c:c,km:km(aqui,q)}:null;}).filter(Boolean).sort(function(a,b){return a.km-b.km;}).slice(0,PERTO);
      if(!l.length)return null;
      p.perto=l;p.km=l.reduce(function(s,x){return s+x.km;},0)/l.length;
      var m=/^(.*?)\s*-\s*([A-Z]{2})$/.exec(cidades[p.email]||''),casa=m&&coord(G,m[1],m[2]);
      if(casa){p.casa=m[1]+'/'+m[2];p.kmCasa=km(aqui,casa);}
      p.nota=(casa?.7*p.km+.3*p.kmCasa:p.km)+KM_CLIENTE*p.n;return p;
    }).filter(Boolean).sort(function(a,b){return a.nota-b.nota;});
  }
  function kmTxt(v){return v<5?'na mesma cidade ou vizinha':'a '+Math.round(v)+' km';}
  function motivo(p){var f=p.perto[0];return p.n+' clientes na carteira ('+p.cria+' no Alta CRIA) · as '+p.perto.length+' fazendas mais próximas ficam '+(p.km<5?'na mesma cidade ou vizinhas':'a '+Math.round(p.km)+' km em média')+' (a mais perto: '+(f.c.fazenda||f.c.cliente)+', '+kmTxt(f.km)+')'+(p.casa?' · mora em '+p.casa+', '+kmTxt(p.kmCasa):'');}

  /* ---------- distrital e regional ---------- */
  function contar(rows){
    var o={dist:{},reg:{},mun:{}};
    var mais=function(m,k,v){if(!k)return;m[k]=m[k]||{};m[k][v]=(m[k][v]||0)+1;};
    rows.forEach(function(r){
      if(r.distrital)o.dist[r.distrital]=(o.dist[r.distrital]||0)+1;
      if(r.regional)mais(o.reg,r.regional,r.gerReg||'');
      var k=nrm(r.municipio)+'|'+String(r.estado||'').trim().toUpperCase();
      if(r.distrital||r.regional)mais(o.mun,k,(r.distrital||'')+'|'+(r.regional||'')+'|'+(r.gerReg||''));});
    return o;}
  function maior(m){return Object.keys(m||{}).sort(function(a,b){return m[b]-m[a];})[0]||'';}
  function opc(l,v,vazio,rot){if(v&&l.indexOf(v)<0)l=[v].concat(l);return '<option value="">'+vazio+'</option>'+l.map(function(x){return '<option value="'+esc(x)+'"'+(x===v?' selected':'')+'>'+esc(rot(x))+'</option>';}).join('');}
  function pintaDR(i,orig){
    var x=st[i],el=$('nDR'+i);if(!el)return;
    el.innerHTML='<div class="foot" style="margin-top:12px"><div class="field"><label>Distrital</label><select id="nDi'+i+'">'+opc(Object.keys(conta.dist).sort(),x.distrital,'Sem distrital',nomeProprio)+'</select></div>'+
      '<div class="field"><label>Regional</label><select id="nRe'+i+'">'+opc(Object.keys(conta.reg).sort(),x.regional,'Sem regional',String)+'</select></div></div>'+
      '<div class="muted" style="font-size:12px;margin-top:6px">'+esc(orig)+(x.gerReg?' Responsável pela regional: '+esc(nomeProprio(x.gerReg))+'.':'')+' Os dois recebem o e-mail de cliente novo.</div>';
    $('nDi'+i).onchange=function(){x.distrital=this.value;};
    $('nRe'+i).onchange=function(){x.regional=this.value;x.gerReg=maior(conta.reg[this.value]);pintaDR(i,'Escolhido à mão.');};
  }
  function lugarDaCidade(i){var x=st[i],m=conta.mun[nrm(x.mun)+'|'+x.uf]||{},k=maior(m);
    var p=k.split('|');x.distrital=p[0]||'';x.regional=p[1]||'';x.gerReg=p[2]||'';
    var tot=Object.keys(m).reduce(function(s,a){return s+m[a];},0);
    pintaDR(i,k?'Preenchido pela cidade: '+m[k]+' de '+tot+' clientes da Alta em '+x.mun+' são deste distrital e desta regional. Confira.':'Nenhum cliente da Alta em '+(x.mun||'(sem cidade)')+' na base de vendas. Escolha à mão.');}

  /* ---------- aba Novos ---------- */
  function ufDe(e){e=String(e||'').trim();if(e.length===2)return e.toUpperCase();
    var U={acre:'AC',alagoas:'AL',amapa:'AP',amazonas:'AM',bahia:'BA',ceara:'CE','distrito federal':'DF','espirito santo':'ES',goias:'GO',maranhao:'MA','mato grosso':'MT','mato grosso do sul':'MS','minas gerais':'MG',para:'PA',paraiba:'PB',parana:'PR',pernambuco:'PE',piaui:'PI','rio de janeiro':'RJ','rio grande do norte':'RN','rio grande do sul':'RS',rondonia:'RO',roraima:'RR','santa catarina':'SC','sao paulo':'SP',sergipe:'SE',tocantins:'TO'};return U[nrm(e).toLowerCase()]||'';}
  function novos(L){
    st={};topo();
    L.forEach(function(c,i){var f=c.campos;st[i]={mun:f['Cidade']||'',uf:ufDe(f['Estado'])};
      $('nG'+i).innerHTML='<div class="bsrch" style="margin:12px 0 0"><label style="font-size:12.5px;font-weight:700">Técnico sugerido</label><div id="nT'+i+'"><p class="muted" style="margin:4px 0;font-size:12.5px">Calculando…</p></div></div><div id="nDR'+i+'"></div>';});
    if(!L.length)return;
    Promise.all([carregaGeo(),carregaApoio().catch(function(){return {cidades:{}};})]).then(function(r){
      L.forEach(function(c,i){var x=st[i],el=$('nT'+i);if(!x||!el)return;
        var l=sugerir(r[0],r[1].cidades||{},x.mun,x.uf);
        if(!l||!l.length){el.innerHTML='<div class="bnote warn">'+ic('alert',14)+' Não achei a cidade "'+esc(x.mun)+'/'+esc(x.uf)+'" no mapa. Escolha o técnico na lista abaixo.</div>';return;}
        x.top=l[0];
        el.innerHTML='<p class="muted" style="margin:2px 0 8px;font-size:12px">Conta pela distância (em linha reta) até as fazendas que cada um já atende e pela quantidade de clientes. É só uma sugestão: vale o técnico escolhido abaixo quando você aprovar.</p>'+
          l.slice(0,3).map(function(p,j){return '<div class="ctt"><div class="who"><b>'+esc(p.nome)+(j?'':' <span class="pill ok" style="display:inline-block">sugerido</span>')+'</b><span>'+esc(motivo(p))+'</span></div><div class="bts"><button type="button" class="btn sm ghost" data-ust="'+esc(p.email)+'">Usar</button></div></div>';}).join('');
        var sel=$('cT'+i),marca=function(){el.querySelectorAll('[data-ust]').forEach(function(b){var on=b.dataset.ust===String(sel.value).toLowerCase();b.textContent=on?'Escolhido':'Usar';b.disabled=on;});};
        var usa=function(e){Array.prototype.forEach.call(sel.options,function(o){if(o.value.toLowerCase()===e)sel.value=o.value;});marca();};
        if(!sel.value)usa(l[0].email);else marca();
        sel.onchange=marca;el.querySelectorAll('[data-ust]').forEach(function(b){b.onclick=function(){usa(b.dataset.ust);};});
      });
    }).catch(function(e){L.forEach(function(c,i){if($('nT'+i))$('nT'+i).innerHTML='<div class="bnote warn">Não consegui calcular a sugestão ('+esc(e.message)+'). Escolha o técnico abaixo.</div>';});});
    carregarBase().then(function(B){conta=conta||contar(B.rows);L.forEach(function(c,i){if(st[i]&&!st[i].ligado)lugarDaCidade(i);});}).catch(function(){});
  }
  function ligou(i,r){var x=st[i];if(!x)return;x.ligado=!!r;if(!conta)return;
    if(!r)return lugarDaCidade(i);
    if(!r.distrital&&!r.regional)return;
    x.distrital=r.distrital||'';x.regional=r.regional||'';x.gerReg=r.gerReg||'';pintaDR(i,'Vem do cadastro deste cliente na base de vendas.');}
  function base(i,liga){var x=st[i]||{},b=liga?Object.assign({},liga,{dados:Object.assign({},liga.dados)}):{dados:{}};
    if($('nDi'+i)){b.regional=x.regional;b.dados.distrital=x.distrital;b.dados.gerReg=x.gerReg;}
    return liga||x.distrital||x.regional?b:null;}
  function sugerido(i){var t=(st[i]||{}).top;return t?t.nome:'';}

  /* ---------- topo da aba: envio, link do grupo e quem falta avisar ---------- */
  function pendentes(cfg){return S.data.clientesCria.filter(function(c){if(c.status!=='ativo')return false;var a=dadosDe(c).avisoNovo;return a&&(a.erro||(a.faltam||[]).length||(cfg.ligado&&a.modo!=='real'));});}
  function topo(){
    var el=$('ncTopo');if(!el)return;
    carregaApoio().then(function(ap){
      if(!$('ncTopo'))return;el=$('ncTopo');
      var cfg=ap.cfg,P=pendentes(cfg),semE=(ap.representantes||[]).filter(function(r){return !r.email&&r.papel!=='Fechada';});
      el.innerHTML='<div class="card"><div class="ch"><h2>E-mail de cliente novo</h2><span class="pill '+(cfg.ligado?'ok':'warn')+'">'+(cfg.ligado?'ligado':'em teste')+'</span></div>'+
        '<p class="muted" style="margin:0 0 10px;font-size:13px">'+(cfg.ligado?'Ao aprovar, técnico, distrital e regional recebem o e-mail na hora.':'Em teste: ao aprovar, o e-mail completo vai só para '+esc(cfg.testePara||'(ninguém: falta configurar)')+'. Distrital e regional não recebem nada. O técnico escolhido recebe o aviso simples de sempre.')+'</p>'+
        (cfg.podeLigar?'<div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:12px"><button class="btn sm ghost" id="ncEx">Mandar um exemplo para mim</button><button class="btn sm'+(cfg.ligado?' ghost':'')+'" id="ncLiga">'+(cfg.ligado?'Voltar para teste':'Ligar o envio de verdade')+'</button></div>':'')+
        (!cfg.podeLigar?'<p class="muted" style="margin:0;font-size:13px">Só a Ana e o Rafael ligam o envio e mudam o link do grupo.</p>':'<div class="field" style="margin:0"><label for="ncGrupo">Link de convite do grupo do WhatsApp</label><div style="display:flex;gap:8px"><input id="ncGrupo" placeholder="https://chat.whatsapp.com/…" value="'+esc(cfg.grupoLink)+'"><button class="btn sm ghost" id="ncGS">Salvar</button></div><small class="muted">No WhatsApp: abra o grupo, Dados do grupo, Convidar via link. Com ele, o Hub monta o convite e a pessoa entra sozinha.</small></div>')+'<div class="err" id="ncErr"></div></div>'+
        (P.length?'<div class="card"><div class="ch"><h2>Falta avisar</h2><span class="sub">'+P.length+' cliente'+(P.length>1?'s':'')+'</span></div>'+P.map(function(c){var a=dadosDe(c).avisoNovo;
          return '<div class="ctt" data-pn="'+esc(c.id)+'"><div class="who"><b>'+esc(c.fazenda||c.cliente)+'</b><span>'+esc([cidUf(c),c.tecnico].filter(Boolean).join(' · '))+(a.erro?' · <b style="color:var(--bad)">não saiu: '+esc(a.erro)+'</b>':a.modo!=='real'?' · só saiu o teste':'')+'</span>'+
            (a.faltam||[]).map(function(f,j){return f.nome||f.regional?'<div style="margin-top:8px"><label style="font-size:12px">'+esc(f.papel)+': '+esc(nomeProprio(f.nome)||f.regional)+' está sem e-mail</label><input type="email" data-fj="'+j+'" placeholder="Preencha o e-mail"></div>':'<div class="bnote warn" style="margin-top:8px">Cliente sem '+esc(f.papel.toLowerCase())+' no cadastro.</div>';}).join('')+
            '</div><div class="bts">'+(cfg.podeLigar?'<button class="btn sm gold" data-env>'+(cfg.ligado?'Enviar':'Enviar teste')+'</button>':'')+'</div></div>';}).join('')+'</div>':'')+
        (semE.length?'<details class="card"><summary><b>Distritais e regionais sem e-mail ('+semE.length+')</b> <span class="muted">preencha antes de precisar</span></summary>'+semE.map(function(r,j){return '<div class="ctt"><div class="who"><b>'+esc(nomeProprio(r.nome)||r.regional)+'</b><span>'+esc([r.papel,r.regional,r.obs].filter(Boolean).join(' · '))+'</span></div><div class="bts"><input type="email" data-re="'+j+'" placeholder="E-mail"><button class="btn sm ghost" data-rs="'+j+'">Salvar</button></div></div>';}).join('')+'</details>':'');
      hydrate(el);
      var erro=function(m){$('ncErr').textContent=m||'';if(m)toast(m,'alert');};
      var cfgNova=function(corpo,msg,b){b.disabled=true;call('config_novos',corpo).then(function(d){b.disabled=false;if(!d.ok)return erro(d.message||d.error);ap.cfg=d.cfg;toast(msg);topo();});};
      if($('ncGS'))$('ncGS').onclick=function(){cfgNova({grupoLink:$('ncGrupo').value.trim()},'Link do grupo salvo.',this);};
      if($('ncEx'))$('ncEx').onclick=function(){var b=this;b.disabled=true;call('aviso_novo',{exemplo:true}).then(function(d){b.disabled=false;if(!d.ok)return erro(d.message||d.error);toast('Exemplo enviado para '+d.para+'.');});};
      if($('ncLiga'))$('ncLiga').onclick=function(){if(this.dataset.ok!=='1'&&!cfg.ligado){this.dataset.ok='1';this.textContent='Confirmar: enviar a técnicos, distritais e regionais';$('ncErr').textContent='Ainda não está ligado. Clique em Confirmar para ligar.';return;}cfgNova({ligado:!cfg.ligado},cfg.ligado?'Voltou para teste.':'Envio ligado.',this);};
      var salvaRep=function(l){return call('salvar_representantes',{lista:l}).then(function(d){if(!d.ok)throw new Error(d.message||d.error);ap.representantes=d.representantes;});};
      el.querySelectorAll('[data-rs]').forEach(function(b){b.onclick=function(){var r=semE[+b.dataset.rs],v=el.querySelector('[data-re="'+b.dataset.rs+'"]').value.trim();if(!v)return erro('Escreva o e-mail.');b.disabled=true;
        salvaRep([{papel:r.papel,nome:r.nome,regional:r.regional,email:v,fonte:'manual'}]).then(function(){toast('E-mail salvo.');topo();}).catch(function(e){b.disabled=false;erro(e.message);});};});
      el.querySelectorAll('[data-pn]').forEach(function(d){var c=P.filter(function(x){return x.id===d.dataset.pn;})[0],a=dadosDe(c).avisoNovo;
        if(d.querySelector('[data-env]'))d.querySelector('[data-env]').onclick=function(){var b=this,l=[];
          d.querySelectorAll('[data-fj]').forEach(function(inp){var f=a.faltam[+inp.dataset.fj],v=inp.value.trim();if(v)l.push({papel:f.papel,nome:f.nome,regional:f.papel==='Regional'?f.regional:'',email:v,fonte:'manual'});});
          if(!l.length&&cfg.ligado&&a.modo==='real'&&!a.erro)return erro('Preencha o e-mail que falta.');
          b.disabled=true;(l.length?salvaRep(l):Promise.resolve()).then(function(){return call('aviso_novo',{id:c.id});}).then(function(r){if(r.dados)c.dados=r.dados;if(!r.ok)throw new Error(r.message||r.error);toast(r.aviso.modo==='real'?'E-mail enviado.':'Teste enviado.');topo();}).catch(function(e){b.disabled=false;erro(e.message);});};});
    }).catch(function(e){if($('ncTopo'))$('ncTopo').innerHTML='<div class="bnote warn" style="margin-bottom:14px">Avisos de cliente novo ainda não disponíveis ('+esc(e.message)+').</div>';});
  }
  function aprovado(c){abrirContatos(c);var a=dadosDe(c).avisoNovo;
    if(a&&a.erro)toast('O e-mail de cliente novo não saiu: '+a.erro,'alert');else if(a&&(a.faltam||[]).length)toast('Faltou e-mail de: '+a.faltam.map(function(f){return f.papel.toLowerCase();}).join(' e ')+'. Preencha na aba Novos.','alert');}

  /* ---------- WhatsApp: grupo e contatos ---------- */
  function msgGrupo(c,nome,link){return 'Olá'+(nome?', '+primeiro(nome):'')+'! Aqui é '+nomeSobrenome(S.session.nome)+', do Alta CRIA. A fazenda '+nomeFazenda(c)+' já faz parte do programa, sejam bem-vindos! Para entrar no nosso grupo do WhatsApp, é só tocar neste link: '+link+'\n\nAqui estão as regras e a agenda do programa: '+GUIA_CRIA;}
  function vcf(c){var e=function(s){return String(s||'').replace(/([\\;,])/g,'\\$1').replace(/\r?\n/g,' ');};
    return contatosDe(c).filter(function(x){return telWa(x.tel);}).map(function(x){var n='CRIA '+c.id+' '+(x.nome||nomeFazenda(c))+' - '+nomeFazenda(c);
      return ['BEGIN:VCARD','VERSION:3.0','N:;'+e(n)+';;;','FN:'+e(n),'ORG:'+e(c.fazenda||c.cliente),'TITLE:'+e(x.funcao),'TEL;TYPE=CELL:+'+telWa(x.tel)].concat(x.email?['EMAIL:'+e(x.email)]:[],['END:VCARD']).join('\r\n');}).join('\r\n')+'\r\n';}
  function contatosHtml(c){if(c.prog==='integra'||!S.session.todos||!contatosDe(c).some(function(x){return telWa(x.tel);}))return '';
    return '<div class="card" style="margin:14px 0 0"><h2 style="margin-bottom:4px">Grupo do Alta CRIA</h2><p class="muted" style="margin:0 0 10px;font-size:13px">O convite já vai com o link do grupo: a pessoa toca e entra. Ou baixe os contatos, abra o arquivo no celular e adicione no grupo.</p><div id="ncConv" style="display:flex;gap:8px;flex-wrap:wrap"></div>'+
      '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:8px"><button class="btn sm ghost" type="button" data-vcf>'+ic('dl',15)+'Baixar contatos</button><button class="btn sm ghost" type="button" data-nums>'+ic('copy',15)+'Copiar números</button></div></div>';}
  function ligaContatos(o,c){
    var v=o.querySelector('[data-vcf]');if(!v)return;
    v.onclick=function(){var a=document.createElement('a');a.href=URL.createObjectURL(new Blob([vcf(c)],{type:'text/vcard;charset=utf-8'}));a.download='contatos-CRIA-'+c.id+'.vcf';a.click();};
    var com=contatosDe(c).filter(function(x){return telWa(x.tel);});
    o.querySelector('[data-nums]').onclick=function(){copiar(com.map(function(x){return '+'+telWa(x.tel);}).join('\n'));};
    carregaApoio().then(function(ap){var b=o.querySelector('#ncConv'),l=ap.cfg.grupoLink;if(!b)return;
      b.innerHTML=l?com.map(function(x){return '<a class="btn sm gold" target="_blank" rel="noopener" href="'+esc(waLink(x.tel,msgGrupo(c,x.nome,l)))+'">'+ic('wa',15)+'Convidar '+esc(primeiro(x.nome)||fmtTel(x.tel))+'</a>';}).join('')
        :'<div class="bnote warn" style="margin:0">Falta o link do grupo. Cole uma vez na aba Novos e o convite passa a sair pronto.</div>';}).catch(function(){});
  }

  /* ---------- ações prioritárias ---------- */
  function mais(d,n){var x=new Date(d+'T12:00:00');x.setDate(x.getDate()+n);return x.toISOString().slice(0,10);}
  function abrirApres(id){if(S.prog==='integra')setProg('cria');openFicha(id,'nova');nova.tipo=TIPO_APRES;openFicha(id);}
  function itens(){
    var D=S.data,out=[];
    (D.clientesCria||[]).forEach(function(c){
      if(c.status!=='ativo')return;var n=dadosDe(c).novoCliente;if(!n||!n.em)return;
      var ac=(D.acoes||[]).filter(function(a){return a.clienteId===c.id||(D.pares||{})[a.clienteId]===c.id;}),tem=function(t){return ac.some(function(a){return a.tipo===t&&acaoFeita(a);});};
      var det='cliente novo, entrou em '+fmtD(n.em),env=((dadosDe(c).formulario)||{})['Envio de dados'],wa={rot:'WhatsApp',ic:'wa',fn:function(){abrirContatos(c);}};
      out.push({chave:'novo-boasvindas:'+c.id,clienteId:c.id,titulo:'Enviar as boas-vindas',detalhe:det,prazo:mais(n.em,2),botoes:[wa],feito:true});
      out.push({chave:'novo-coleta:'+c.id,clienteId:c.id,titulo:'Combinar como a fazenda vai enviar os dados'+(env?' ('+env+')':''),detalhe:det,prazo:mais(n.em,7),botoes:[wa],feito:true});
      // Primeira visita não é cobrada: nem toda fazenda recebe visita presencial (Ana, 23/12/2026). Segue em Registrar ação.
      out.push({chave:'novo-grupo:'+c.id,clienteId:c.id,titulo:'Colocar os contatos no grupo do WhatsApp',detalhe:det,prazo:mais(n.em,2),resp:ANA_APRES,botoes:[wa],feito:true});
      if(!tem(TIPO_APRES))out.push({chave:'novo-apresentacao:'+c.id,clienteId:c.id,titulo:TIPO_APRES,detalhe:det+'; some quando for preenchida',prazo:mais(n.em,15),resp:ANA_APRES,botoes:[wa,{rot:'Preencher',ic:'check',fn:function(){abrirApres(c.id);}}]});
    });
    return out;
  }
  Prio.fonte({id:'novo-cliente',nome:'Cliente novo',ordem:10,cor:'var(--s2)',ic:'users',itens:itens});
  return {novos:novos,ligou:ligou,base:base,sugerido:sugerido,aprovado:aprovado,contatosHtml:contatosHtml,ligaContatos:ligaContatos,itens:itens,sugerir:sugerir,_geo:carregaGeo,vcf:vcf};
})();
