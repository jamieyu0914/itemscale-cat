// DynamoDB JSON → Excel 欄位小幫手
(function(){
var $=function(s){return document.querySelector(s)};
var S={mode:'h'};
var SAMPLE={"PK":"FIELD#123","SK":"EX#100001","EntityType":"Example","title":"範例"};
// key 排序:最外層 PK、SK、EntityType 優先,其餘(含巢狀)不分大小寫依字母排
var KEY_FIRST=['PK','SK','EntityType'];
function keyCmp(top){
 return function(a,b){
  if(top){
   var ia=KEY_FIRST.indexOf(a),ib=KEY_FIRST.indexOf(b);
   if(ia<0)ia=KEY_FIRST.length;if(ib<0)ib=KEY_FIRST.length;
   if(ia!==ib)return ia-ib;
  }
  var la=a.toLowerCase(),lb=b.toLowerCase();
  return la<lb?-1:la>lb?1:a<b?-1:a>b?1:0;
 };
}
function sortKeys(v,top){
 if(Array.isArray(v))return v.map(function(x){return sortKeys(x,false)});
 if(v&&typeof v==='object'){
  var o={};
  Object.keys(v).sort(keyCmp(top)).forEach(function(k){o[k]=sortKeys(v[k],false)});
  return o;
 }
 return v;
}

function unwrap(v){
 if(Array.isArray(v))return v.map(unwrap);
 if(v&&typeof v==='object'){
  var k=Object.keys(v);
  if(k.length===1){
   var t=k[0],x=v[t];
   if(t==='S'||t==='N'||t==='BOOL'||t==='SS'||t==='NS')return x;
   if(t==='NULL')return null;
   if(t==='L'&&Array.isArray(x))return x.map(unwrap);
   if(t==='M'&&x&&typeof x==='object')return unwrap(x);
  }
  var o={};k.forEach(function(key){o[key]=unwrap(v[key])});return o;
 }
 return v;
}
function flat(v,p,o){
 if(v===null||v===undefined){o[p]='';return}
 if(Array.isArray(v)){
  if(!v.length){o[p]='';return}
  if($('#j2xArr').checked&&v.every(function(x){return x===null||typeof x!=='object'})){o[p]=v.join(', ');return}
  v.forEach(function(x,i){flat(x,p?p+'.'+i:String(i),o)});return;
 }
 if(typeof v==='object'){
  var k=Object.keys(v);
  if(!k.length){o[p]='';return}
  k.forEach(function(key){flat(v[key],p?p+'.'+key:key,o)});return;
 }
 o[p]=String(v);
}
function parse(src){
 var d;
 try{d=JSON.parse(src)}catch(e){
  try{d=JSON.parse('['+src.replace(/}\s*{/g,'},{')+']')}catch(e2){throw e}
 }
 if($('#j2xUn').checked)d=unwrap(d);
 if(d&&!Array.isArray(d)){
  if(Array.isArray(d.Items))d=d.Items;else if(d.Item&&typeof d.Item==='object')d=[d.Item];else d=[d];
 }
 d.forEach(function(x){if(x===null||typeof x!=='object'||Array.isArray(x))throw new Error('每一筆資料都必須是物件。')});
 if($('#j2xSort').checked)d=d.map(function(x){return sortKeys(x,true)});
 return d;
}
function guard(v){
 if($('#j2xGuard').checked&&(/^0\d+$/.test(v)||/^\d{11,}$/.test(v)))return "'"+v;
 return v;
}
function esc(s){return s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;')}
function tsvCell(v){return /[\t\n\r"]/.test(v)?'"'+v.replace(/"/g,'""')+'"':v}
var M=null;
function render(){
 var src=$('#j2xIn').value.trim(),err=$('#j2xErr'),out=$('#j2xOut');
 err.textContent='';M=null;$('#j2xSt').textContent='';
 if(!src){out.innerHTML='<div class="j2x-empty">貼上 JSON 後，這裡會出現表格。</div>';return}
 var rows;
 try{rows=parse(src).map(function(d){var o={};flat(d,'',o);return o})}
 catch(e){err.textContent='JSON 格式有誤：'+e.message;out.innerHTML='<div class="j2x-empty">請先修正左側的 JSON。</div>';return}
 var keys=[],seen={};
 rows.forEach(function(r){Object.keys(r).forEach(function(k){if(!seen[k]){seen[k]=1;keys.push(k)}})});
 if($('#j2xEmpty').checked)keys=keys.filter(function(k){return rows.some(function(r){return r[k]})});
 var q=$('#j2xQ').value.trim().toLowerCase();
 if(q)keys=keys.filter(function(k){return k.toLowerCase().indexOf(q)>-1});
 var labels=keys.slice();
 if($('#j2xShort').checked){
  var last=keys.map(function(k){return k.split('.').pop()}),cnt={};
  last.forEach(function(l){cnt[l]=(cnt[l]||0)+1});
  labels=keys.map(function(k,i){return cnt[last[i]]>1?k:last[i]});
 }
 var hdr=$('#j2xHdr').checked;
 var m=[labels].concat(rows.map(function(r){return keys.map(function(k){return r[k]===undefined?'':r[k]})}));
 var isH=S.mode==='h';
 if(!isH)m=m[0].map(function(_,c){return m.map(function(r){return r[c]})});
 // hdr: first row (horizontal) or first column (vertical) holds the key names
 M={m:m,hdr:hdr,isH:isH};
 var h='<table>';
 m.forEach(function(r,ri){
  if(isH&&!hdr&&ri===0)return;
  h+='<tr>';
  r.forEach(function(c,ci){
   if(!isH&&!hdr&&ci===0)return;
   var th=(isH&&ri===0)||(!isH&&ci===0);
   h+=(th?'<th':'<td')+' title="'+esc(c).replace(/"/g,'&quot;')+'">'+esc(c)+(th?'</th>':'</td>');
  });
  h+='</tr>';
 });
 out.innerHTML=h+'</table>';
 $('#j2xSt').textContent=keys.length+' 個欄位，'+rows.length+' 筆資料';
}
function tsv(){
 if(!M)return '';
 var lines=[];
 M.m.forEach(function(r,ri){
  if(M.isH&&!M.hdr&&ri===0)return;
  var cells=r.map(function(c,ci){
   var isHead=(M.isH&&ri===0)||(!M.isH&&ci===0);
   return tsvCell(isHead?c:guard(c));
  });
  if(!M.isH&&!M.hdr)cells=cells.slice(1);
  lines.push(cells.join('\t'));
 });
 return lines.join('\n');
}
function copy(){
 var t=tsv();if(!t)return;
 function ok(){$('#j2xSt').textContent='已複製，可以到 Excel 貼上了'}
 function fb(){
  var a=document.createElement('textarea');a.value=t;a.style.position='fixed';a.style.opacity='0';
  document.body.appendChild(a);a.select();
  try{document.execCommand('copy');ok()}catch(e){$('#j2xSt').textContent='複製失敗，請手動選取表格內容'}
  document.body.removeChild(a);
 }
 if(navigator.clipboard&&navigator.clipboard.writeText){navigator.clipboard.writeText(t).then(ok,fb)}else fb();
}
function setMode(m){S.mode=m;$('#j2xModeH').setAttribute('aria-pressed',m==='h');$('#j2xModeV').setAttribute('aria-pressed',m==='v');render()}
function Node(){return {p:{},obj:null,arr:null,cnt:0}}
function mergeInto(n,v){
 if(v===null||v===undefined){n.p['null']=1;return}
 if(Array.isArray(v)){n.arr=n.arr||Node();v.forEach(function(x){mergeInto(n.arr,x)});return}
 if(typeof v==='object'){
  n.obj=n.obj||{n:0,props:{}};n.obj.n++;
  Object.keys(v).forEach(function(k){var c=n.obj.props[k]=n.obj.props[k]||Node();c.cnt++;mergeInto(c,v[k])});
  return;
 }
 n.p[typeof v]=1;
}
function pascal(k){
 var s=k.replace(/[^A-Za-z0-9]+(.)?/g,function(m,c){return c?c.toUpperCase():''});
 s=s.charAt(0).toUpperCase()+s.slice(1);
 return /^\d/.test(s)?'_'+s:s;
}
function keyName(k){return /^[A-Za-z_$][\w$]*$/.test(k)?k:JSON.stringify(k)}
function typeOf(n,name,ifs,used){
 var t=Object.keys(n.p).filter(function(x){return x!=='null'});
 if(n.obj)t.push(emitIf(name,n.obj,ifs,used));
 if(n.arr){var it=typeOf(n.arr,name+'Item',ifs,used);t.push(it.indexOf('|')>-1?'('+it+')[]':it+'[]')}
 if(n.p['null'])t.push('null');
 return t.length?t.join(' | '):'unknown';
}
function emitIf(name,o,ifs,used){
 var nm=name,i=2;while(used[nm])nm=name+(i++);used[nm]=1;
 var idx=ifs.length;ifs.push('');
 var ex=$('#j2xTsExp').checked?'export ':'';
 var body=Object.keys(o.props).map(function(k){
  var c=o.props[k];
  return '  '+keyName(k)+(c.cnt<o.n?'?':'')+': '+typeOf(c,nm+pascal(k),ifs,used)+';';
 });
 ifs[idx]=ex+'interface '+nm+' {\n'+body.join('\n')+'\n}';
 return nm;
}
function renderTs(){
 var out=$('#j2xTs'),src=$('#j2xIn').value.trim();
 $('#j2xTsSt').textContent='';
 if(!src){out.textContent='// 貼上 JSON 後，這裡會產生型別定義';return}
 var d;try{d=parse(src)}catch(e){out.textContent='// JSON 格式有誤，請先修正左側的內容';return}
 var root=Node();d.forEach(function(x){mergeInto(root,x)});
 if(!root.obj){out.textContent='// 沒有可用的資料';return}
 var name=$('#j2xTsName').value.trim().replace(/[^A-Za-z0-9_$]/g,'')||'Item';
 var ifs=[];emitIf(name,root.obj,ifs,{});
 out.textContent=ifs.join('\n\n')+'\n';
}
function copyTs(){
 var t=$('#j2xTs').textContent;
 function ok(){$('#j2xTsSt').textContent='已複製 .d.ts 內容'}
 function fb(){
  var a=document.createElement('textarea');a.value=t;a.style.position='fixed';a.style.opacity='0';
  document.body.appendChild(a);a.select();
  try{document.execCommand('copy');ok()}catch(e){$('#j2xTsSt').textContent='複製失敗，請手動選取'}
  document.body.removeChild(a);
 }
 if(navigator.clipboard&&navigator.clipboard.writeText){navigator.clipboard.writeText(t).then(ok,fb)}else fb();
}
$('#j2xIn').addEventListener('input',function(){render();renderTs()});
$('#j2xTsName').addEventListener('input',renderTs);
$('#j2xTsExp').addEventListener('change',renderTs);
$('#j2xUn').addEventListener('change',renderTs);
$('#j2xSort').addEventListener('change',renderTs);
$('#j2xTsCopy').onclick=copyTs;
['j2xHdr','j2xShort','j2xArr','j2xEmpty','j2xUn','j2xGuard','j2xSort'].forEach(function(id){$('#'+id).addEventListener('change',render)});
$('#j2xQ').addEventListener('input',render);
$('#j2xModeH').onclick=function(){setMode('h')};
$('#j2xModeV').onclick=function(){setMode('v')};
$('#j2xCopy').onclick=copy;
// Prettier 格式化:縮排 2 格;有勾 key 排序時一併排好(不還原 DynamoDB 型別,保留原本寫法)
function pretty(){
 var src=$('#j2xIn').value.trim(),err=$('#j2xErr');
 if(!src)return;
 var docs,multi=false;
 try{docs=[JSON.parse(src)]}catch(e){
  try{docs=JSON.parse('['+src.replace(/}\s*{/g,'},{')+']');multi=true}
  catch(e2){err.textContent='格式化失敗,這不是合法的 JSON:'+e.message;return}
 }
 var sort=$('#j2xSort').checked;
 function fix(d){
  if(!sort)return d;
  if(Array.isArray(d))return d.map(function(x){return sortKeys(x,true)});
  if(d&&typeof d==='object'&&Array.isArray(d.Items)){
   var o={};Object.keys(d).forEach(function(k){o[k]=k==='Items'?d.Items.map(function(x){return sortKeys(x,true)}):d[k]});return o;
  }
  return sortKeys(d,true);
 }
 $('#j2xIn').value=docs.map(function(d){return JSON.stringify(fix(d),null,2)}).join(multi?'\n':'');
 render();renderTs();
}
$('#j2xPretty').onclick=pretty;
$('#j2xInCopy').onclick=function(){
 var t=$('#j2xIn').value,st=$('#j2xInSt');
 if(!t.trim())return;
 function ok(){st.textContent='已複製 JSON'}
 function fb(){
  var a=document.createElement('textarea');a.value=t;a.style.position='fixed';a.style.opacity='0';
  document.body.appendChild(a);a.select();
  try{document.execCommand('copy');ok()}catch(e){st.textContent='複製失敗,請手動選取'}
  document.body.removeChild(a);
 }
 if(navigator.clipboard&&navigator.clipboard.writeText){navigator.clipboard.writeText(t).then(ok,fb)}else fb();
};
$('#j2xIn').addEventListener('input',function(){$('#j2xInSt').textContent=''});
$('#j2xSample').onclick=function(){$('#j2xIn').value=JSON.stringify(SAMPLE,null,2);render();renderTs()};
$('#j2xClear').onclick=function(){$('#j2xIn').value='';$('#j2xQ').value='';render();renderTs()};
$('#j2xSample').click();
})();

// ---------- tabs ----------
(function(){
 var tabs=[].slice.call(document.querySelectorAll('.tabs .tab'));
 function show(name,push){
  if(!document.getElementById('panel-'+name))name='sizing';
  tabs.forEach(function(t){
   var on=t.dataset.tab===name;
   t.setAttribute('aria-selected',on);t.tabIndex=on?0:-1;
   document.getElementById('panel-'+t.dataset.tab).hidden=!on;
  });
  intro(name);
  if(push)history.replaceState(null,'','#'+name);
 }
 // 每個分頁有自己的標題與說明,存在 panel 的 data-* 上
 function intro(name){
  var d=document.getElementById('panel-'+name).dataset;
  var flow=(d.flow||'').split('|'),f=document.getElementById('introFlow');
  f.textContent=flow[0]+' ';
  var arrow=document.createElement('span');arrow.className='tick';arrow.textContent='→';
  f.appendChild(arrow);f.appendChild(document.createTextNode(' '+(flow[1]||'')));
  document.getElementById('introTitle').textContent=d.title;
  document.getElementById('introDesc').textContent=d.desc;
  document.getElementById('introFoot').textContent=d.foot;
 }
 tabs.forEach(function(t,i){
  t.addEventListener('click',function(){show(t.dataset.tab,true)});
  t.addEventListener('keydown',function(e){
   var d=e.key==='ArrowRight'?1:e.key==='ArrowLeft'?-1:0;if(!d)return;
   var n=tabs[(i+d+tabs.length)%tabs.length];n.focus();show(n.dataset.tab,true);
  });
 });
 window.addEventListener('hashchange',function(){show(location.hash.slice(1),false)});
 show(location.hash.slice(1),false);
})();
