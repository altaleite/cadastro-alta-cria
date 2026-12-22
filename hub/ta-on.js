/* Alta CRIA tá-on: convite automático (POP Tá-On, etapas 5 a 11).
   O técnico escolhe a fazenda (só a carteira dele; Rafael e Ana veem todas), a data e o horário.
   O Hub monta a imagem do convite sobre a arte do técnico (hub/ta-on/*.jpg, tiradas do PPT
   "Alta CRIA Tá-On"), prepara as mensagens de WhatsApp de cada contato e abre o evento no Outlook.
   Usa só window.HubAPI (index.html). */
(function(){
'use strict';

// Arte de cada técnico: posição (px na imagem 1080x1080) onde entram Fazenda/Cliente/Data/Horário.
// Posições copiadas das caixas de texto do PPT.
var FUNDOS=[
  {k:'RAFAEL AZEVEDO',  n:'Rafael Azevedo',   f:'rafael-azevedo',    x:573,y:521,w:490},
  {k:'PAULA TIVERON',   n:'Paula Tiveron',    f:'paula-tiveron',     x:627,y:466,w:430},
  {k:'ALICE NASSER',    n:'Alice Nasser',     f:'alice-nasser',      x:626,y:466,w:430},
  {k:'BIANCA RIBEIRO',  n:'Bianca Ribeiro',   f:'bianca-ribeiro',    x:592,y:510,w:465},
  {k:'RAYCE FERREIRA',  n:'Rayce Ferreira',   f:'rayce-ferreira',    x:592,y:510,w:465},
  {k:'TIMOTHEO SILVEIRA',n:'Timotheo Silveira',f:'timotheo-silveira',x:592,y:510,w:465},
  {k:'ITAMAR AGUIAR',   n:'Itamar Aguiar',    f:'itamar-aguiar',     x:666,y:475,w:400},
  {k:'ALEXANDRE SCARPA',n:'Alexandre Scarpa', f:'alexandre-scarpa',  x:660,y:463,w:405},
  {k:'ANA LUIZA',       n:'Ana Luiza',        f:'ana-luiza',         x:660,y:463,w:405}
];
var COR='#002060', DUR=50;
var MESES=['janeiro','fevereiro','março','abril','maio','junho','julho','agosto','setembro','outubro','novembro','dezembro'];
var SEM=['domingo','segunda-feira','terça-feira','quarta-feira','quinta-feira','sexta-feira','sábado'];

var H, fil=null, st={cid:'',dMan:false,aid:'',data:'',hi:'09:00',hf:'09:50',fundo:'',msg:'confirma',q:'',ov:{},corpo:null};

function $(id){return document.getElementById(id);}
function esc(s){return H.esc(s);}
function ic(n,s){return H.ic(n,s);}
function nrm(s){return String(s||'').normalize('NFD').replace(/[̀-ͯ]/g,'').toUpperCase().replace(/[^A-Z0-9 ]+/g,' ').replace(/\s+/g,' ').trim();}
function soDig(t){return String(t||'').replace(/\D/g,'');}
function telWa(t){var d=soDig(t);if(d.length<8)return '';if(d.length>=12&&d.indexOf('55')===0)return d;return '55'+d.replace(/^0+/,'');}
function pad(n){return (n<10?'0':'')+n;}
function iso(d){return d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());}
function parseD(s){var m=String(s||'').match(/^(\d{4})-(\d{2})-(\d{2})$/);return m?new Date(+m[1],+m[2]-1,+m[3]):null;}
function dBr(s){var d=parseD(s);return d?pad(d.getDate())+'/'+pad(d.getMonth()+1)+'/'+d.getFullYear():'';}
function dCurta(s){var d=parseD(s);return d?pad(d.getDate())+'/'+pad(d.getMonth()+1):'';}
function dImg(s){var d=parseD(s);return d?pad(d.getDate())+' de '+MESES[d.getMonth()]+' ('+SEM[d.getDay()].replace('-feira','')+')':'';}
function maisMin(h,m){var p=String(h||'').split(':');if(p.length<2)return '';var t=(+p[0])*60+(+p[1])+m;t=((t%1440)+1440)%1440;return pad(Math.floor(t/60))+':'+pad(t%60);}
function hTxt(h){return String(h||'').replace(':00','h').replace(/^(\d\d):(\d\d)$/,'$1h$2');}
function proxUtil(){var d=new Date();d.setDate(d.getDate()+1);while(d.getDay()===0||d.getDay()===6)d.setDate(d.getDate()+1);return iso(d);}
function nomeFazenda(c){return String(c.fazenda||c.cliente||'').replace(/^fazenda\s+/i,'').trim();}
function nomeSobrenome(n){var p=String(n||'').trim().split(/\s+/).filter(Boolean);return p.length>1?p[0]+' '+p[p.length-1]:(p[0]||'');}
function fundoDe(nome){var t=nrm(nome).split(' ');for(var i=0;i<FUNDOS.length;i++){var k=FUNDOS[i].k.split(' ');if(k.every(function(x){return t.indexOf(x)>=0;}))return FUNDOS[i].f;}return '';}
function F(f){for(var i=0;i<FUNDOS.length;i++)if(FUNDOS[i].f===f)return FUNDOS[i];return null;}
function cli(){return st.cid?(H.data().byId||{})[st.cid]:null;}
function lista(){return H.clientes().filter(function(c){return c.status!=='saida'&&c.status!=='excluido'&&c.status!=='candidato';})
  .sort(function(a,b){return String(a.fazenda||a.cliente).localeCompare(String(b.fazenda||b.cliente));});}
function contatos(c){return c?(H.contatosDe(c)||[]):[];}
function emails(c){var m={},o=[];contatos(c).forEach(function(p){String(p.email||'').split(/[;,\s]+/).forEach(function(e){e=e.trim();if(/@/.test(e)&&!m[e.toLowerCase()]){m[e.toLowerCase()]=1;o.push(e);}});});return o;}
// Quem vai fazer a reunião é o dono da arte escolhida (Fael 22/12: o Rafael pode fazer o tá-on de uma fazenda da Paula).
// Nome completo pela equipe do Hub; sem arte escolhida, o técnico do cliente.
function quemFaz(c){if(c&&c.tecnico&&(!st.fundo||fundoDe(c.tecnico)===st.fundo))return c.tecnico;
  var m=(H.data().equipe||[]).filter(function(p){return st.fundo&&fundoDe(p.nome)===st.fundo;})[0],f=F(st.fundo);return m?m.nome:f?f.n:H.sessao().nome||'';}
function tecNome(c){return quemFaz(c);}
// Mensagem do dia da reunião (também usada no quadro de ações prioritárias).
function msgHoje(c,hora,quem){return saud()+', equipe da fazenda '+nomeFazenda(c)+'! Passando para confirmar a nossa reunião Alta CRIA tá-on de hoje'+(hora?', às '+hTxt(hora):'')+', pela plataforma Microsoft Teams. O link de acesso está no e-mail do convite. Podemos confirmar a presença de vocês?\n'+nomeSobrenome(quem);}
function extrasKey(){return 'altaCriaHub.taon.extras.'+String(H.sessao().email||'').toLowerCase();}
function lsGet(k){try{return localStorage.getItem(k)||'';}catch(e){return '';}}
function lsSet(k,v){try{localStorage.setItem(k,v);}catch(e){}}

/* ---------- textos do POP ---------- */
function textos(c){
  var faz=c?nomeFazenda(c):'XX', tec=nomeSobrenome(tecNome(c));
  var data=dBr(st.data), hi=st.hi, hf=st.hf;
  return {
    confirma:{rot:'Confirmação (vai com a imagem)',txt:
      'Informações importantes sobre a sua reunião "Alta CRIA tá-on":\n\n'+
      '📅 '+data+', das '+hi+' às '+hf+'\n\n'+
      '💻 A reunião acontecerá pela plataforma Microsoft Teams. Recomendamos que você se organize com antecedência para evitar imprevistos.\n\n'+
      '📧 O link de acesso já foi enviado para o seu e-mail.\n\n'+
      '👥 Caso queira convidar alguém para participar, é só reencaminhar o e-mail com o link. Fique à vontade!\n\n'+
      '⏰ Teremos uma tolerância de 10 minutos para o início da reunião.\n\n'+
      'Nos vemos em breve!'},
    hoje:{rot:'Confirmação no dia da reunião',txt:msgHoje(c||{},hi,tecNome(c))},
    lembrete:{rot:'Lembrete (1 hora antes)',txt:
      'Olá, equipe da fazenda '+faz+'! Passando para lembrar que a nossa reunião Alta CRIA tá-on começa daqui a 1 hora, às '+hi+', pela plataforma Microsoft Teams. O link de acesso está no e-mail do convite. Até já!\n'+tec},
    horarios:{rot:'Horários disponíveis',txt:
      'Que ótimo! Seguem os meus horários disponíveis para o Alta CRIA tá-on (enquanto não forem preenchidos). É só me responder com o horário escolhido:\n\n'+
      'Data '+(dCurta(st.data)||'xx/xx')+'\n9h -\n10h -\n11h -\n12h -\n15h -\n16h -\n17h -'},
    relatorio:{rot:'Envio do relatório (DCU e Ideagri)',txt:
      'Olá, cliente Alta CRIA! Tudo bem? Encaminho o seu Relatório Alta CRIA atualizado. Ficamos à disposição para esclarecer quaisquer dúvidas. '+
      'Aproveito para informar que tenho disponibilidade para realizarmos o Alta CRIA tá-on — uma reunião on-line, com duração de até 50 minutos, pela plataforma Microsoft Teams, com o objetivo de analisar e discutir em conjunto os dados apresentados no relatório. '+
      'Caso tenham interesse, por gentileza, respondam a esta mensagem com SIM, para que possamos dar andamento ao agendamento. Fico à disposição para qualquer dúvida. Um abraço e até breve!'},
    excel:{rot:'Envio do relatório (Excel)',txt:
      'Olá cliente Alta CRIA, tudo bem? Aqui está o seu relatório Alta CRIA atualizado!\n\n'+
      '⚠️ ATENÇÃO: Faça o download da sua planilha e passe a utilizá-la para o lançamento dos dados! Planilhas antigas não serão mais aceitas! Por favor, nunca delete ou adicione colunas e nunca lance os números com unidades (kg, %, etc). Obs: por favor, compartilhe a mesma com o responsável pelos lançamentos!\n\n'+
      'Aproveito para informar que tenho disponibilidade para fazermos o Alta CRIA tá-on, uma reunião on-line de até 50 minutos pela plataforma Teams, para discutirmos os dados do relatório. Caso possuam interesse, favor responder essa mensagem com SIM para darmos prosseguimento.\n\n'+
      'Qualquer dúvida, estamos à disposição!\nAbraços'}
  };
}
var ORDEM=['relatorio','excel','horarios','confirma','hoje','lembrete'];

/* ---------- imagem ---------- */
var IMGS={};
function carregar(f){if(!IMGS[f])IMGS[f]=new Promise(function(ok,err){var i=new Image();i.onload=function(){ok(i);};i.onerror=err;i.src='ta-on/'+f+'.jpg';});return IMGS[f];}
function fonte(px,bold){return (bold?'bold ':'')+px+'px "Trebuchet MS", Lato, sans-serif';}
function linhas(ctx,rot,val,w,px){
  ctx.font=fonte(px,true);var lw=ctx.measureText(rot+' ').width;ctx.font=fonte(px,false);
  var out=[],cur='',first=true,pal=String(val||'').split(/\s+/).filter(Boolean);
  pal.forEach(function(p){var t=cur?cur+' '+p:p;var lim=first?w-lw:w;
    if(cur&&ctx.measureText(t).width>lim){out.push({t:cur,ind:first});first=false;cur=p;}else cur=t;});
  out.push({t:cur,ind:first});return {lw:lw,l:out};
}
function desenhar(){
  var cv=$('tCv');if(!cv)return Promise.resolve();
  var c=cli(), fd=F(st.fundo);
  var ctx=cv.getContext('2d');
  if(!fd){ctx.fillStyle='#EEF2F8';ctx.fillRect(0,0,1080,1080);ctx.fillStyle=COR;ctx.font=fonte(36,true);ctx.textAlign='center';ctx.fillText('Escolha a arte do técnico',540,540);ctx.textAlign='left';return Promise.resolve();}
  var rows=LINHAS.map(function(l){return [l[1]+':',val(l[0])];}).filter(function(r){return String(r[1]).trim();});
  var p=(document.fonts&&document.fonts.load)?Promise.all([document.fonts.load(fonte(29,true)),document.fonts.load(fonte(29,false))]).catch(function(){}):Promise.resolve();
  return p.then(function(){return carregar(fd.f);}).then(function(img){
    ctx.drawImage(img,0,0,1080,1080);
    var px=29,blocos,tot;
    for(;px>=20;px--){blocos=rows.map(function(r){return linhas(ctx,r[0],r[1],fd.w,px);});tot=blocos.reduce(function(s,b){return s+b.l.length;},0);if(tot*px*1.32<=300)break;}
    var y=fd.y, lh=Math.round(px*1.32);
    ctx.fillStyle=COR;ctx.textBaseline='top';
    rows.forEach(function(r,i){var b=blocos[i];
      ctx.font=fonte(px,true);ctx.fillText(r[0],fd.x,y);
      b.l.forEach(function(l){ctx.font=fonte(px,false);ctx.fillText(l.t,fd.x+(l.ind?b.lw:0),y);y+=lh;});});
  }).catch(function(){H.toast('Não consegui carregar a arte do técnico.','alert');});
}
// Linhas da imagem: vêm do cadastro/horário, mas o técnico pode editar qualquer uma (Fael 15/12: tudo editável).
var LINHAS=[['fazenda','Fazenda'],['cliente','Cliente'],['data','Data'],['horario','Horário'],['duracao','Duração']];
function padrao(k){var c=cli();
  if(k==='fazenda')return c?(c.fazenda||''):'';
  if(k==='cliente')return c?(c.cliente||''):'';
  if(k==='data')return dImg(st.data);
  if(k==='horario')return st.hi&&st.hf?st.hi+' às '+st.hf:'';
  if(k==='duracao')return st.fundo==='rafael-azevedo'?'':DUR+' min'; // a arte do Rafael já traz a duração
  return '';}
function val(k){return Object.prototype.hasOwnProperty.call(st.ov,k)?st.ov[k]:padrao(k);}
function blob(){return new Promise(function(ok){$('tCv').toBlob(ok,'image/png');});}
function arquivo(){var c=cli();return 'Convite tá-on - '+(c?nomeFazenda(c):'fazenda')+' - '+(dBr(st.data).replace(/\//g,'-'))+'.png';}
function baixar(){marcar();desenhar().then(blob).then(function(b){var a=document.createElement('a');a.href=URL.createObjectURL(b);a.download=arquivo();document.body.appendChild(a);a.click();setTimeout(function(){URL.revokeObjectURL(a.href);a.remove();},1500);});}
function copiarImg(){
  if(!(navigator.clipboard&&window.ClipboardItem)){H.toast('Este navegador não copia imagem. Use Baixar imagem.','alert');return;}
  desenhar().then(function(){return navigator.clipboard.write([new ClipboardItem({'image/png':blob()})]);})
    .then(function(){marcar();H.toast('Imagem copiada. No Outlook ou WhatsApp Web, é só colar (Ctrl+V).');})
    .catch(function(){H.toast('Não consegui copiar. Use Baixar imagem.','alert');});
}
function compartilhar(){
  desenhar().then(blob).then(function(b){var f=new File([b],arquivo(),{type:'image/png'});var t=textos(cli()).confirma.txt;
    if(navigator.canShare&&navigator.canShare({files:[f]})){marcar();return navigator.share({files:[f],text:t}).catch(function(){});}
    H.toast('Compartilhar imagem funciona no celular. No computador, use Copiar ou Baixar.','alert');});
}

/* ---------- Outlook ---------- */
function corpoEmail(c){
  return 'Olá! Segue o convite para a reunião Alta CRIA tá-on da fazenda '+nomeFazenda(c)+'.\n\n'+
    'Data: '+dBr(st.data)+'\nHorário: '+st.hi+' às '+st.hf+'\nPlataforma: Microsoft Teams (o link está neste convite)\nDuração: até '+DUR+' minutos\n\n'+
    'Caso queira convidar alguém para participar, é só reencaminhar este convite. Teremos uma tolerância de 10 minutos para o início da reunião.\n\n'+
    'Nos vemos em breve!\n'+nomeSobrenome(tecNome(c))+'\nAlta CRIA Leite';
}
function corpo(c){return st.corpo!=null?st.corpo:corpoEmail(c);}
function linkOutlook(c){
  var to=emails(c).concat(String(($('tExtras')||{}).value||'').split(/[;,\s]+/).filter(function(e){return /@/.test(e);}));
  var q={path:'/calendar/action/compose',rru:'addevent',subject:'Alta CRIA TÁ-ON – '+nomeFazenda(c),
    startdt:st.data+'T'+st.hi+':00',enddt:st.data+'T'+st.hf+':00',body:corpo(c),location:'Microsoft Teams',to:to.join(',')};
  return 'https://outlook.office.com/calendar/deeplink/compose?'+Object.keys(q).map(function(k){return k+'='+encodeURIComponent(q[k]);}).join('&');
}

/* ---------- marcar a reunião ----------
   Gerar o convite (baixar, copiar, compartilhar ou abrir no Outlook) já marca a reunião na ficha e nas ações
   prioritárias. Cada fazenda tem uma reunião agendada por vez: mudou data, horário ou quem faz, a mesma é atualizada. */
function agendada(c){return c?(H.data().acoes||[]).filter(function(a){return a.clienteId===c.id&&a.tipo===TIPO_TAON&&situacaoAcao(a)==='agendada'&&a.data>=today();})
  .sort(function(a,b){return (b.id===st.aid)-(a.id===st.aid)||a.data.localeCompare(b.data);})[0]||null:null;}
function igual(a,c){var d=detalhes(a);return a.data===st.data&&d.hora===st.hi&&d.horaFim===st.hf&&nrm(d.quem)===nrm(quemFaz(c));}
var salvando=false;
function marcar(){
  var c=cli();if(!c||!st.data||!st.hi||salvando)return;
  if(st.data<today()){H.toast('A data já passou. Escolha outra para marcar a reunião.','alert');return;}
  var a=agendada(c);if(a&&igual(a,c))return;
  var e=Agenda.etapaDoDia(st.data),resumo='Reunião agendada para '+dBr(st.data)+', das '+st.hi+' às '+st.hf+' (convite gerado no Hub).',
    det={hora:st.hi,horaFim:st.hf,quem:quemFaz(c),etapaId:e?e.id:'',origem:'convite',situacao:'agendada'},D=H.data(),p;
  salvando=true;situacao(c);
  if(a)p=H.salvarReuniao(a,{data:st.data,resumo:resumo,detalhes:det},'Reunião atualizada na ficha e nas ações prioritárias.');
  else p=H.call('add_acao',{acao:{clienteId:c.id,tipo:TIPO_TAON,data:st.data,participantes:[],resumo:resumo,detalhes:det}}).then(function(d){
    if(!d.ok){H.toast('Não marcou: '+(d.message||d.error),'alert');return false;}
    D.acoes.push(d.acao);st.aid=d.acao.id;H.toast('Reunião marcada na ficha e nas ações prioritárias.');return true;});
  p.then(function(ok){salvando=false;if(ok&&H.data()===D)H.index();situacao(cli());});
}
function situacao(c){var el=$('tSit');if(!el||!c)return;var a=agendada(c),ok=a&&igual(a,c);
  el.innerHTML=salvando?'Salvando…':ok?ic('check',14)+' Marcada para '+dBr(a.data)+', às '+esc(detalhes(a).hora)+', com '+esc(nomeSobrenome(quemFaz(c)))+'. No dia, o Hub lembra de confirmar.'
    :a?'Já marcada para '+dBr(a.data)+', às '+esc(detalhes(a).hora||'')+'. Ao gerar o convite, passa para a data, o horário e o técnico acima.':'Ao gerar o convite, a reunião entra na ficha e nas ações prioritárias.';
  if($('tReg')){$('tReg').disabled=salvando||!!ok;$('tReg').lastChild.textContent=a&&!ok?'Atualizar reunião':'Marcar reunião';}}
// Data sugerida: reunião já marcada; senão, o primeiro dia da janela de quem faz (ou o próximo dia útil, se já abriu).
function sugerir(){var c=cli();if(!c||st.dMan)return;var a=agendada(c),x=Agenda.proximoTaon(c,quemFaz(c)),u=proxUtil();
  if(a){var d=detalhes(a);st.data=a.data;st.hi=d.hora||st.hi;st.hf=d.horaFim||maisMin(st.hi,DUR);return;}
  st.data=x&&x.j.ini>u?x.j.ini:u;}
function avisoJanela(c){
  var t=quemFaz(c),x=Agenda.proximoTaon(c,t);if(!x)return '';
  var fora=st.data&&(st.data<x.j.ini||st.data>x.j.fim);
  return '<div class="bnote'+(fora?' warn':'')+'">'+ic(fora?'alert':'cal',14)+' Tá-on de '+esc(nomeSobrenome(t))+' na '+esc(x.e.nome.toLowerCase())+(x.e.taon.publico==='vip'?' (só VIP)':'')+': <b>'+Agenda.faixa(x.j.ini,x.j.fim)+'</b>'+(x.j.geral?', data geral':'')+(fora?'. A data escolhida está fora desse período.':'')+'</div>';}

/* ---------- tela ---------- */
function render(view){
  H=window.HubAPI;
  if(!st.data)st.data=proxUtil();
  if(!fil)fil=novoCasc({tec:tecInicial()});soltaCasc(fil);
  var todos=true, L=lista();
  if(st.cid&&!cli())st.cid='';
  var c=cli();
  if(c&&!st.fundo)st.fundo=fundoDe(c.tecnico)||fundoDe(H.sessao().nome);
  if(!st.fundo)st.fundo=fundoDe(H.sessao().nome);
  sugerir();
  var T=textos(c), cont=contatos(c), em=c?emails(c):[];
  var opts=L.filter(function(x){return x.id===st.cid||passaCasc(x,fil)&&(!st.q||nrm([x.fazenda,x.cliente,x.municipio,x.id,todos?x.tecnico:''].join(' ')).indexOf(nrm(st.q))>=0);});
  view.innerHTML=
    '<div class="ph"><div><h1>Reunião Alta CRIA tá-on</h1><p>Escolha a fazenda, a data e o horário. O Hub monta o convite, as mensagens e o evento do Outlook.</p></div></div>'+
    '<div class="grid g2">'+
      '<div class="card"><div class="ch"><h2>1. Fazenda e horário</h2></div><div class="fcasc tfil">'+cascataHtml('t')+'</div>'+
        '<div class="field"><label>Buscar fazenda</label><input id="tQ" placeholder="Fazenda, titular, cidade ou código" value="'+esc(st.q)+'"></div>'+
        '<div class="field"><label>Fazenda ('+opts.length+')</label><select id="tCli"><option value="">Escolha a fazenda…</option>'+
          opts.map(function(x){return '<option value="'+esc(x.id)+'"'+(x.id===st.cid?' selected':'')+'>'+esc((x.fazenda||x.cliente)+' · '+(x.cliente||'')+(x.vip==='SIM'?' · VIP':'')+(todos&&x.tecnico?' · '+x.tecnico.split(' ')[0]:''))+'</option>';}).join('')+'</select></div>'+
        '<div class="f3"><div class="field"><label>Data</label><input type="date" id="tData" value="'+esc(st.data)+'"></div>'+
          '<div class="field"><label>Início</label><input type="time" id="tHi" value="'+esc(st.hi)+'" step="300"></div>'+
          '<div class="field"><label>Fim</label><input type="time" id="tHf" value="'+esc(st.hf)+'" step="300"></div></div>'+
        '<div class="field"><label>Quem vai fazer o tá-on (arte do convite)</label><select id="tFundo"><option value="">Escolha…</option>'+FUNDOS.map(function(f){return '<option value="'+f.f+'"'+(f.f===st.fundo?' selected':'')+'>'+esc(f.n)+'</option>';}).join('')+'</select>'+
          (c&&c.tecnico&&!fundoDe(c.tecnico)?'<small class="muted">Ainda não há arte de '+esc(c.tecnico)+' no PPT. Escolha uma acima.</small>':'')+'</div>'+
        (c?'<div class="bnote">'+ic('check',14)+' Técnico da fazenda: <b>'+esc(c.tecnico||'—')+'</b>'+(st.fundo&&chaveCad(quemFaz(c))!==chaveCad(c.tecnico)?' · convite e mensagens saem em nome de <b>'+esc(nomeSobrenome(quemFaz(c)))+'</b>':'')+(c.municipio?' · '+esc(c.municipio)+(c.estado?'/'+esc(c.estado):''):'')+' · código <b>'+esc(c.id)+'</b></div>'+avisoJanela(c):'')+
      '</div>'+
      '<div class="card"><div class="ch"><h2>2. Imagem do convite</h2></div>'+
        '<canvas id="tCv" width="1080" height="1080" style="width:100%;max-width:440px;display:block;margin:0 auto;border-radius:12px;box-shadow:0 2px 10px rgba(0,32,96,.12)"></canvas>'+
        '<div style="display:flex;gap:8px;flex-wrap:wrap;justify-content:center;margin-top:12px">'+
          '<button class="btn" id="tBaixar"'+(c?'':' disabled')+'>'+ic('down')+'Baixar imagem</button>'+
          '<button class="btn ghost" id="tCopiar"'+(c?'':' disabled')+'>'+ic('copy')+'Copiar imagem</button>'+
          '<button class="btn ghost" id="tShare"'+(c?'':' disabled')+'>'+ic('wa')+'Compartilhar (celular)</button></div>'+
        (c?'<div style="margin-top:14px"><div class="ch" style="padding:0;margin-bottom:8px"><h2 style="font-size:15px">Textos da imagem</h2><span class="sub">pode editar; linha vazia some da imagem</span>'+
          '<div class="r"><button class="btn ghost" id="tRest" style="padding:5px 10px;font-size:12.5px">Voltar ao original</button></div></div>'+
          LINHAS.map(function(l){return '<div class="field" style="margin-bottom:8px"><label>'+l[1]+'</label><input data-ln="'+l[0]+'" value="'+esc(val(l[0]))+'"></div>';}).join('')+'</div>':'')+
      '</div>'+
    '</div>'+
    (c?
    '<div class="grid g2">'+
      '<div class="card"><div class="ch"><h2>3. Mensagens para a fazenda</h2></div>'+
        '<div class="field"><label>Mensagem</label><select id="tMsg">'+ORDEM.map(function(k){return '<option value="'+k+'"'+(k===st.msg?' selected':'')+'>'+esc(T[k].rot)+'</option>';}).join('')+'</select></div>'+
        '<div class="field"><textarea id="tTxt" rows="10" style="width:100%">'+esc(T[st.msg].txt)+'</textarea></div>'+
        (st.msg==='confirma'?'<p class="muted" style="font-size:12.5px;margin:-6px 0 10px">Mande a imagem junto: no celular use <b>Compartilhar</b>; no WhatsApp Web use <b>Copiar imagem</b> e cole na conversa.</p>':'')+
        '<div class="field"><label>Contatos da fazenda</label>'+
          (cont.filter(function(p){return telWa(p.tel);}).length?'<ul class="feed">'+cont.map(function(p,i){var w=telWa(p.tel);return w?'<li><div class="meta"><b>'+esc(p.nome||'Contato '+(i+1))+'</b>'+(p.funcao?' · '+esc(p.funcao):'')+'<span>'+esc(p.tel)+'</span></div><a class="btn gold" style="margin-left:auto" target="_blank" rel="noopener" data-wa="'+w+'">'+ic('wa')+'WhatsApp</a></li>':'';}).join('')+'</ul>'
            :'<div class="muted">Nenhum telefone cadastrado. Inclua os contatos na ficha do cliente.</div>')+
        '</div><button class="btn ghost" id="tCopTxt">'+ic('copy')+'Copiar texto</button>'+
      '</div>'+
      '<div class="card"><div class="ch"><h2>4. Evento no Outlook</h2></div>'+
        '<p class="muted" style="font-size:13px;margin:0 0 10px">Título <b>Alta CRIA TÁ-ON – '+esc(nomeFazenda(c))+'</b>, '+esc(dBr(st.data))+' das '+esc(st.hi)+' às '+esc(st.hf)+'.</p>'+
        '<div class="field"><label>E-mails da fazenda</label><div>'+(em.length?esc(em.join(', ')):'<span class="muted">Nenhum e-mail cadastrado na ficha.</span>')+'</div></div>'+
        '<div class="field"><label>E-mails do distrital e do regional</label><input id="tExtras" placeholder="distrital@altagenetics.com, regional@altagenetics.com" value="'+esc(lsGet(extrasKey()))+'"><small class="muted">O Hub lembra estes e-mails para os próximos convites.</small></div>'+
        '<div class="field"><label>Texto do convite (corpo do e-mail)</label><textarea id="tCorpo" rows="8" style="width:100%">'+esc(corpo(c))+'</textarea></div>'+
        '<ol style="font-size:13px;padding-left:18px;margin:0 0 12px;line-height:1.6"><li>Clique em <b>Abrir no Outlook</b> (o evento abre já preenchido).</li><li>Ligue <b>Reunião do Teams</b>.</li><li>Clique em <b>Copiar imagem</b> aqui e cole (Ctrl+V) no corpo do convite.</li><li>Clique em <b>Enviar</b>.</li></ol>'+
        '<div style="display:flex;gap:8px;flex-wrap:wrap"><a class="btn" id="tOut" target="_blank" rel="noopener">'+ic('ext')+'Abrir no Outlook</a>'+
        '<button class="btn ghost" id="tReg">'+ic('check')+'Marcar reunião</button></div><div class="muted" id="tSit" style="font-size:12.5px;margin-top:10px"></div>'+
      '</div>'+
    '</div>'
    :'<div class="card"><div class="empty"><div class="ic">'+ic('meet')+'</div>Escolha a fazenda para montar o convite.</div></div>');

  desenhar();
  cascata('t',fil,lista,function(){var x=cli();if(x&&!passaCasc(x,fil)){st.cid='';st.ov={};st.corpo=null;st.dMan=false;}render(view);});
  $('tQ').oninput=function(){st.q=this.value;var p=this.selectionStart;render(view);var q=$('tQ');q.focus();try{q.setSelectionRange(p,p);}catch(e){}};
  $('tCli').onchange=function(){st.cid=this.value;st.ov={};st.corpo=null;st.dMan=false;st.aid='';var x=cli(),a=agendada(x);st.fundo=x?((a&&fundoDe(detalhes(a).quem))||fundoDe(x.tecnico)||st.fundo):st.fundo;render(view);};
  $('tData').onchange=function(){st.data=this.value;st.dMan=true;delete st.ov.data;st.corpo=null;render(view);};
  $('tHi').onchange=function(){st.dMan=true;st.hi=this.value;st.hf=maisMin(this.value,DUR);delete st.ov.horario;st.corpo=null;render(view);};
  $('tHf').onchange=function(){st.dMan=true;st.hf=this.value;delete st.ov.horario;st.corpo=null;render(view);};
  $('tFundo').onchange=function(){st.fundo=this.value;st.corpo=null;render(view);};
  $('tBaixar').onclick=baixar;$('tCopiar').onclick=copiarImg;$('tShare').onclick=compartilhar;
  if(!c)return;
  $('tMsg').onchange=function(){st.msg=this.value;render(view);};
  view.querySelectorAll('[data-wa]').forEach(function(a){a.onmouseenter=a.onfocus=a.ontouchstart=function(){a.href='https://wa.me/'+a.dataset.wa+'?text='+encodeURIComponent($('tTxt').value);};
    a.href='https://wa.me/'+a.dataset.wa+'?text='+encodeURIComponent($('tTxt').value);});
  $('tTxt').oninput=function(){var v=this.value;view.querySelectorAll('[data-wa]').forEach(function(a){a.href='https://wa.me/'+a.dataset.wa+'?text='+encodeURIComponent(v);});};
  $('tCopTxt').onclick=function(){var v=$('tTxt').value;(navigator.clipboard?navigator.clipboard.writeText(v):Promise.reject()).then(function(){H.toast('Texto copiado.');}).catch(function(){$('tTxt').select();document.execCommand('copy');H.toast('Texto copiado.');});};
  var out=$('tOut');out.href=linkOutlook(c);
  $('tExtras').oninput=function(){lsSet(extrasKey(),this.value);out.href=linkOutlook(c);};
  out.addEventListener('click',marcar);
  $('tReg').onclick=marcar;situacao(c);
  view.querySelectorAll('[data-ln]').forEach(function(i){i.oninput=function(){st.ov[i.dataset.ln]=i.value;desenhar();};});
  $('tRest').onclick=function(){st.ov={};render(view);};
  $('tCorpo').oninput=function(){st.corpo=this.value;out.href=linkOutlook(c);};
}

window.TaOn={render:render,msgHoje:msgHoje,abrir:function(id,acaoId){H=window.HubAPI;fil=novoCasc();st.cid=id||'';st.q='';st.aid=acaoId||'';st.ov={};st.corpo=null;st.dMan=false;
  var c=cli(),a=agendada(c);st.fundo=(a&&fundoDe(detalhes(a).quem))||(c&&fundoDe(c.tecnico))||'';}};
})();
