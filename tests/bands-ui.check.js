const vm=require('vm'),fs=require('fs'),assert=require('assert/strict');
const root=require('node:path').join(__dirname,'..'),nodes=new Map(),panels=[],graphCalls={},errors=[];
function node(id){if(!nodes.has(id)){let active=false;const el={id,innerHTML:'',textContent:'',style:{},appendChild(){},setAttribute(){},insertAdjacentElement(_,p){panels.push(p)},insertAdjacentHTML(_,t){errors.push(t)},addEventListener(){},querySelector(sel){return node(sel)},classList:{contains(){return active},add(){active=true},remove(){active=false}}};nodes.set(id,el)}return nodes.get(id)}
const w={addEventListener(){},switchRem(){},switchMain(){}},d={getElementById:node,querySelector:node,createElement:tag=>node('new-'+tag+'-'+nodes.size),head:node('head')};
const ctx={window:w,document:d,console:{error:(...args)=>errors.push(args.join(' ')),log:console.log},requestAnimationFrame:f=>f(),setTimeout(){},clearTimeout(){},cssVar:()=> '#abc',enableCanvasTooltip(){},addHit(){},niceRange:()=>[0,3000],xyFactory:(w,h,p,l)=>({x:i=>p.l+i*30,y:y=>h-y/12}),drawAxesCanvas(){},drawPolyline:(c,pts)=>{if(pts.length)c.lineTo(1,1)},canvasSetup:id=>{graphCalls[id]=0;const ctx=new Proxy({},{get:(o,k)=>k==='lineTo'?()=>graphCalls[id]++:()=>{},set:()=>true});return{canvas:{},ctx,w:1000,h:300}}};
vm.createContext(ctx);
for(const f of ['data/rem-history.js','data/bands-history.js','data/bands-model.js','data/bandas.js','data/bands-ui.js'])vm.runInContext(fs.readFileSync(root+'/'+f,'utf8'),ctx,{filename:f});
w.switchRem('bands',{});
assert.equal(errors.length,0,errors.join('\n'));
assert.ok(node('bnd-tbody').innerHTML.includes('2.063,37'));
assert.ok(node('bnd-tbody').innerHTML.includes('2.061,39'));
assert.ok(node('bnd-tbody').innerHTML.includes('ESTIMADO TÉCNICO'));
assert.ok(node('#band-monthly').innerHTML.includes('672,82'));
assert.ok(node('#band-monthly').innerHTML.includes('2.063,37'));
assert.ok(graphCalls['bnd-chart-daily']>100);
assert.ok(graphCalls['bnd-chart-month']>10);
console.log('UI DOM/canvas smoke OK:',graphCalls);
