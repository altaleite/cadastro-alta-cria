/* Relatórios das fazendas: mostra o HTML do relatório isolado do resto do site (Fael, 22/12/2026).
 * O arquivo roda num quadro com sandbox SEM allow-same-origin: um relatório não alcança a sessão do Hub nem dos Dashs,
 * que ficam no mesmo endereço (altaleite.github.io). Não acrescentar allow-same-origin.
 * Usado pela página do cliente (relatorio/index.html) e pelo "Ver" do Hub (hub/js/relatorios.js). */
(function(){
'use strict';
var SANDBOX='allow-scripts allow-popups allow-popups-to-escape-sandbox allow-modals allow-downloads';
// Isolado, o navegador bloqueia localStorage; relatório que usa daria erro. Aqui ele ganha um que vale só enquanto está aberto.
var MEMORIA='<script>(function(){["localStorage","sessionStorage"].forEach(function(n){try{window[n].length;}catch(e){var m={};try{Object.defineProperty(window,n,{configurable:true,value:{getItem:function(k){return Object.prototype.hasOwnProperty.call(m,k)?m[k]:null;},setItem:function(k,v){m[k]=String(v);},removeItem:function(k){delete m[k];},clear:function(){m={};},key:function(i){return Object.keys(m)[i]||null;},get length(){return Object.keys(m).length;}}});}catch(e2){}}});})();<\/script>';
function bytes(b64){var s=atob(b64),u=new Uint8Array(s.length);for(var i=0;i<s.length;i++)u[i]=s.charCodeAt(i);return u;}
// UTF-8 por padrão; arquivo antigo do Windows (Latin-1) é reconhecido pelo próprio conteúdo.
function texto(u){
  if(u[0]===0xFF&&u[1]===0xFE)return new TextDecoder('utf-16le').decode(u);
  if(u[0]===0xFE&&u[1]===0xFF)return new TextDecoder('utf-16be').decode(u);
  try{return new TextDecoder('utf-8',{fatal:true}).decode(u);}catch(e){return new TextDecoder('windows-1252').decode(u);}}
function comMemoria(h){var m=/<head(\s[^>]*)?>/i.exec(h)||/<html(\s[^>]*)?>/i.exec(h)||/<!doctype[^>]*>/i.exec(h),i=m?m.index+m[0].length:0;return h.slice(0,i)+MEMORIA+h.slice(i);}
function quadro(html){var f=document.createElement('iframe');f.setAttribute('sandbox',SANDBOX);f.setAttribute('referrerpolicy','no-referrer');f.title='Relatório';f.srcdoc=comMemoria(html);return f;}
window.VerRelatorio={bytes:bytes,texto:texto,quadro:quadro};
})();
