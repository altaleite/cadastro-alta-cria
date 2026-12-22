/* Alta CRIA Hub — filtros de distrital, regional e técnico em cascata, iguais em todas as abas (Fael, 22/12/2026).
 * Cada filtro só oferece o que existe com os outros já escolhidos. O valor escolhido nunca sai sozinho da lista: se não
 * sobrar ninguém, ele continua à vista. Aba nova: cascataHtml('xx') na barra e cascata('xx', f, ...) depois de desenhar. */
'use strict';

var SEM_CAD='-';
function chaveCad(v){return nrm(v)||SEM_CAD;}
function distritalDe(c){return String(c.distrital||dadosDe(c).distrital||'').trim();}
var FIL_CASC=[
  // Distrital pela chave primeiro+último nome: no CRIA está "Timotheo Silveira" e no Integra "Timotheo Souza Silveira".
  {k:'dist',id:'Dist',todos:'Todos os distritais',sem:'Sem distrital no cadastro',val:distritalDe,chave:function(v){return chavePessoa(v)||SEM_CAD;},rot:function(v){return nomeProprio(v);}},
  {k:'reg',id:'Reg',todos:'Todas as regionais',sem:'Sem regional no cadastro',val:function(c){return String(c.regional||'').trim();},chave:chaveCad,rot:String},
  {k:'tec',id:'Tec',todos:'Todos os técnicos',sem:'Sem técnico no cadastro',val:function(c){return String(c.tecnico||'').trim();},chave:chaveCad,rot:String}];
function opcoesFiltro(L,F){var o={};L.forEach(function(c){var v=F.val(c),k=F.chave(v);if(!o[k])o[k]=k===SEM_CAD?F.sem:F.rot(v);});return o;}
// O cliente passa nos filtros de f? "fora" ignora um deles, para montar as opções dele.
function passaCasc(c,f,fora){return FIL_CASC.every(function(F){return F.k===fora||!f[F.k]||F.chave(F.val(c))===f[F.k];});}
function passaLugar(c,f){return passaCasc(c,f,'tec');}
function temCasc(f){return !!(f.dist||f.reg||f.tec);}
function limpaCasc(f){f.dist=f.reg=f.tec='';}
function novoCasc(o){return Object.assign({dist:'',reg:'',tec:''},o||{});}
// Tudo o que está no cadastro do programa aberto (clientes e, no CRIA, prospectos).
function cadastroProg(){return S.data.clientes.concat(S.prog==='integra'?[]:S.data.prospectos).filter(function(c){return c.status!=='excluido';});}
// Filtro que não existe em L (por padrão, os clientes do programa aberto) (ao trocar CRIA/Integra) é solto, para não esconder clientes sem aviso.
function soltaCasc(f,L){L=L||S.data.clientes.filter(function(c){return c.status!=='excluido';});if(f.tec)f.tec=chaveCad(f.tec);
  FIL_CASC.forEach(function(F){f[F.k]=f[F.k]||'';if(f[F.k]&&!opcoesFiltro(L,F)[f[F.k]])f[F.k]='';});return f;}
// Nome para mostrar do valor escolhido ('' quando não há filtro).
function nomeCasc(f,k){if(!f[k])return '';var F=FIL_CASC.filter(function(x){return x.k===k;})[0];return opcoesFiltro(cadastroProg(),F)[f[k]]||'';}
function textoCasc(f){return FIL_CASC.map(function(F){return nomeCasc(f,F.k);}).filter(Boolean).join(' · ');}
function cascataHtml(pre,rotTec){return FIL_CASC.map(function(F){var r=F.k==='tec'&&rotTec||F.todos;return '<select id="'+pre+F.id+'" data-todos="'+esc(r)+'" aria-label="'+esc(r)+'"></select>';}).join('')+
  '<button type="button" class="btn ghost sm hidden" id="'+pre+'Limpa">Limpar filtros</button>';}
/* Preenche os três filtros e liga os cliques. universo() = registros que a aba mostra sem estes filtros; mudou() redesenha
 * a aba; extra (opcional) = {tem:função, limpa:função} para a busca entrar no "Limpar filtros". Devolve a função que repinta. */
function cascata(pre,f,universo,mudou,extra){
  function pinta(){
    var L=universo();
    FIL_CASC.forEach(function(F){var el=$(pre+F.id),cur=f[F.k],o=opcoesFiltro(L.filter(function(c){return passaCasc(c,f,F.k);}),F);
      if(cur&&!o[cur])o[cur]=nomeCasc(f,F.k)||cur;
      el.innerHTML='<option value="">'+esc(el.dataset.todos)+'</option>'+Object.keys(o).sort(function(a,b){return (a===SEM_CAD?1:0)-(b===SEM_CAD?1:0)||o[a].localeCompare(o[b],'pt-BR');})
        .map(function(k){return '<option value="'+esc(k)+'"'+(k===cur?' selected':'')+'>'+esc(o[k])+'</option>';}).join('');});
    botao();
  }
  function botao(){$(pre+'Limpa').classList.toggle('hidden',!(temCasc(f)||(extra&&extra.tem())));}
  FIL_CASC.forEach(function(F){$(pre+F.id).onchange=function(){f[F.k]=this.value;pinta();mudou();};});
  $(pre+'Limpa').onclick=function(){limpaCasc(f);if(extra)extra.limpa();pinta();mudou();};
  pinta();pinta.botao=botao;return pinta;
}
// "Limpar filtros" que também limpa a caixa de busca da aba.
function buscaCasc(f,id){return {tem:function(){return !!f.q;},limpa:function(){f.q='';$(id).value='';}};}
