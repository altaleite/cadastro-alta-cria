/* Alta CRIA Hub — distrital e regional na ficha, em lista e em cascata (Fael, 23/12/2026).
 * Qualquer pessoa da equipe muda a regional (e o distrital) do cliente, no CRIA e no Integra. Nada é digitado:
 * a lista sai da base de vendas da Alta (mesma da busca do Novo cliente) somada ao que já está nos cadastros do Hub.
 * Escolher o distrital põe as regionais dele no topo da lista; escolher a regional acerta o distrital dono dela.
 * Regional que fechou (aba Representantes, papel Fechada) já aparece como a que ficou com os clientes.
 * Uso: lugarHtml(distrital, regional) dentro de um .kv, ligarLugar(caixa) depois de desenhar e lerLugar(caixa) ao salvar
 * (só volta o que mudou, para não reescrever o nome de quem ninguém mexeu). */
'use strict';

function lugarPares(){
  if(S._lugar)return S._lugar;
  var P={dist:{},reg:{}};
  function soma(d,r){d=String(d||'').trim();r=String(r||'').trim();var f=r&&regionalFechada(r);if(f)r=f.para;
    var kd=d?chavePessoa(d):'';
    if(kd){var D=P.dist[kd]=P.dist[kd]||{nome:'',regs:{}};var nm=d.toUpperCase();if(nm.length>D.nome.length)D.nome=nm;if(r)D.regs[r]=(D.regs[r]||0)+1;}
    if(r){var R=P.reg[r]=P.reg[r]||{dists:{}};if(kd)R.dists[kd]=(R.dists[kd]||0)+1;}}
  (S.data.clientesCria||[]).concat(S.data.clientesInt||[]).forEach(function(c){if(c.status!=='excluido')soma(distritalDe(c),c.regional);});
  S._lugar=carregarBase().then(function(B){(B.rows||[]).forEach(function(r){soma(r.distrital,r.regional);});return P;},function(){return P;})
    .then(function(x){S._lugarP=x;return x;});
  return S._lugar;
}
// Distrital que mais aparece com a regional (um distrital cobre várias regionais).
function lugarDonoReg(P,r){var R=P.reg[r],k='',n=-1;if(R)Object.keys(R.dists).forEach(function(d){if(R.dists[d]>n){n=R.dists[d];k=d;}});return k;}

function lugarHtml(dist,reg){
  return '<div class="field"><label>Distrital</label><select data-lugar="d" data-orig="'+esc(dist||'')+'" disabled><option value="">'+esc(dist||'Carregando a lista…')+'</option></select></div>'+
    '<div class="field"><label>Regional</label><select data-lugar="r" data-orig="'+esc(reg||'')+'" disabled><option value="">'+esc(reg||'Carregando a lista…')+'</option></select></div>';}

function ligarLugar(box){
  var sd=box.querySelector('[data-lugar="d"]'),sr=box.querySelector('[data-lugar="r"]');if(!sd||!sr)return Promise.resolve();
  return lugarPares().then(function(P){
    if(!document.body.contains(sd))return;
    var od=sd.dataset.orig,or=sr.dataset.orig,kd0=od?chavePessoa(od):'';
    var nomeD=function(k){return (P.dist[k]&&P.dist[k].nome)||(k===kd0?od:'');};
    function pintaD(k){
      var ks=Object.keys(P.dist);if(k&&ks.indexOf(k)<0)ks.push(k);
      ks.sort(function(a,b){return nomeD(a).localeCompare(nomeD(b),'pt-BR');});
      sd.innerHTML='<option value="">Escolha o distrital</option>'+ks.map(function(x){return '<option value="'+esc(x)+'"'+(x===k?' selected':'')+'>'+esc(nomeProprio(nomeD(x)))+'</option>';}).join('');}
    // Com distrital escolhido, as regionais dele vêm primeiro; as outras ficam abaixo (escolher uma troca o distrital).
    function pintaR(k,r){
      var meu=k&&P.dist[k]?P.dist[k].regs:{},todas=Object.keys(P.reg);if(r&&todas.indexOf(r)<0)todas.push(r);
      todas.sort(function(a,b){return a.localeCompare(b,'pt-BR');});
      var op=function(x){return '<option'+(x===r?' selected':'')+'>'+esc(x)+'</option>';};
      var de=todas.filter(function(x){return meu[x];}),fora=todas.filter(function(x){return !meu[x];});
      sr.innerHTML='<option value="">Escolha a regional</option>'+(de.length?'<optgroup label="Do distrital '+esc(nomeProprio(nomeD(k)))+'">'+de.map(op).join('')+'</optgroup><optgroup label="Outras regionais">'+fora.map(op).join('')+'</optgroup>':fora.map(op).join(''));}
    var r0=or,f=r0&&regionalFechada(r0);if(f)r0=f.para;
    var k0=kd0||(r0?lugarDonoReg(P,r0):'');
    pintaD(k0);pintaR(k0,r0);
    sd.onchange=function(){var k=sd.value,r=sr.value;if(r&&!(k&&P.dist[k]&&P.dist[k].regs[r]))r='';pintaR(k,r);};
    sr.onchange=function(){var r=sr.value,a=sd.value;if(!r||(a&&P.dist[a]&&P.dist[a].regs[r]))return;var k=lugarDonoReg(P,r);if(k&&k!==a){pintaD(k);pintaR(k,r);}};
    sd.disabled=sr.disabled=false;
  });
}
// Preenche (só se estiver vazio) com o que veio da base, ao ligar o titular.
function lugarPoe(box,dist,reg){
  var sd=box.querySelector('[data-lugar="d"]'),sr=box.querySelector('[data-lugar="r"]');if(!sd||!sr||sr.value)return;
  lugarPares().then(function(P){var r=String(reg||'').trim(),f=r&&regionalFechada(r);if(f)r=f.para;
    var k=(dist?chavePessoa(dist):'')||lugarDonoReg(P,r);
    if(k&&!sd.querySelector('option[value="'+k+'"]'))sd.insertAdjacentHTML('beforeend','<option value="'+esc(k)+'">'+esc(nomeProprio(String(dist).toUpperCase()))+'</option>');
    sd.value=k;if(sd.onchange)sd.onchange();if(r){if(![].some.call(sr.options,function(o){return o.value===r;}))sr.insertAdjacentHTML('beforeend','<option>'+esc(r)+'</option>');sr.value=r;}});}
// {distrital, regional} só com o que mudou.
function lerLugar(box){
  var sd=box.querySelector('[data-lugar="d"]'),sr=box.querySelector('[data-lugar="r"]'),o={};if(!sd||!sr||sd.disabled)return o;
  var od=sd.dataset.orig,or=sr.dataset.orig;
  if(sd.value!==(od?chavePessoa(od):'')){var D=sd.value&&S._lugarP&&S._lugarP.dist[sd.value];o.distrital=D?D.nome:'';}
  if(sr.value!==or)o.regional=sr.value;
  return o;}
