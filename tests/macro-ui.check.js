const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const path=require('node:path'),root=path.join(__dirname,'..');
const read=p=>fs.readFileSync(path.join(root,p),'utf8');
const html=read('index.html'),nodes=new Map();
for(const id of html.matchAll(/\bid="([^"]+)"/g))nodes.set(id[1],null);
const canvasCalls={stroke:0},downloads=[];
function makeNode(tag='div'){
  const classes=new Set(),listeners={};
  return {tag,textContent:'',children:[],hidden:false,value:'',disabled:false,attrs:{},
    classList:{contains:k=>classes.has(k),toggle(k,on){if(on)classes.add(k);else classes.delete(k)},add:k=>classes.add(k),remove:k=>classes.delete(k)},
    append(...n){this.children.push(...n)},replaceChildren(...n){this.children=n},setAttribute(k,v){this.attrs[k]=v},removeAttribute(k){delete this.attrs[k];delete this[k]},
    addEventListener(k,fn){listeners[k]=fn},fire(k){listeners[k]?.({target:this})},click(){if(tag==='a')downloads.push(this.download);this.fire('click')},remove(){},
    clientWidth:730,clientHeight:260,getContext(){return new Proxy({},{get:(o,k)=>k==='stroke'?()=>canvasCalls.stroke++:()=>{},set:()=>true})}};
}
const document={getElementById(id){assert.ok(nodes.has(id),'Missing HTML id '+id);if(!nodes.get(id))nodes.set(id,makeNode());return nodes.get(id)},createElement:makeNode,body:makeNode()};
const get=id=>document.getElementById(id);
const catalog=JSON.parse(read('data/macro/catalog.json'));
let cer=JSON.parse(read('data/macro/cer.json')),previousCalls=[];
const window={switchMain(key){previousCalls.push(key);get('main-macro').classList.toggle('active',key==='macro')},addEventListener(){},devicePixelRatio:1};
const context={window,document,Intl,Date,console,requestAnimationFrame:fn=>fn(),setTimeout(){},Blob,URL:{createObjectURL:()=> 'blob:test',revokeObjectURL(){}},fetch:async url=>({ok:true,json:async()=>JSON.parse(JSON.stringify(url.endsWith('catalog.json')?catalog:cer))})};
vm.createContext(context);
for(const p of ['data/macro-model.js','data/macro-ui.js'])vm.runInContext(read(p),context,{filename:p});
const flush=()=>new Promise(resolve=>setImmediate(resolve));
(async()=>{
  window.switchMain('macro');await flush();await flush();
  assert.equal(get('macro-list').children.length,10);
  const click=name=>get('macro-list').children.find(n=>n.children[0].children[0].textContent===name).click();
  if(!cer.records.length){
    assert.equal(get('macro-content').hidden,true);
    assert.match(get('macro-status').textContent,/Falta incorporar/);
  }
  click('Inflación (IPC)');await flush();
  if(catalog.groups.find(g=>g.id==='ipc').status==='existing')assert.match(get('macro-status').textContent,/ya se utiliza/);
  click('UVA');await flush();
  if(catalog.groups.find(g=>g.id==='uva').status==='planned')assert.match(get('macro-status').textContent,/planificada/);
  window.switchMain('rem');assert.equal(get('main-macro').classList.contains('active'),false);
  // isolated fixture: never saved to data/macro.
  cer={...cer,source:{name:'Fixture',url:'https://example.invalid'},retrievedAt:'2026-12-29T12:00:00Z',records:Array.from({length:55},(_,i)=>({date:new Date(Date.UTC(2026,0,i+1)).toISOString().slice(0,10),value:100+i,kind:'official',asOf:'2026-12-29',asOfBasis:'capture'}))};
  window.switchMain('macro');click('CER');await flush();
  assert.equal(get('macro-content').hidden,false);
  assert.match(get('macro-status').textContent,/55 observaciones/);
  assert.equal(get('macro-rows').children.length,40);
  assert.ok(canvasCalls.stroke>0);
  get('macro-next').click();assert.equal(get('macro-rows').children.length,15);
  get('macro-from').value='2026-02-01';get('macro-from').fire('change');assert.equal(get('macro-rows').children.length,24);
  get('macro-kind').value='rem';get('macro-kind').fire('change');assert.equal(get('macro-csv').disabled,true);
  get('macro-reset').click();assert.equal(get('macro-rows').children.length,40);
  get('macro-csv').click();assert.deepEqual(downloads,['cer.csv']);
  assert.deepEqual(previousCalls,['macro','rem','macro']);
  console.log('Macro Data UI: panel, estados, selector, gráfico/canvas, filtros, paginación y CSV OK');
})().catch(e=>{console.error(e);process.exitCode=1});
