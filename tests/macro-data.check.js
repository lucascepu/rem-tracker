const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const M=require('../data/macro-model');
const dir=path.join(__dirname,'../data/macro');
const read=f=>JSON.parse(fs.readFileSync(path.join(dir,f),'utf8'));
const c=M.validateCatalog(read('catalog.json'));
assert.equal(c.groups.length,10);
assert.ok(c.groups.some(g=>g.id==='cer'));
const files=[];
for(const g of c.groups)for(const s of g.series)if(s.file){
  const d=M.validateSeries(read(s.file),s);
  files.push(s.file);
  if(g.status==='active')assert.ok(d.records.length,'Active series has no records: '+s.id);
}
assert.ok(files.includes('cer.json'));
const def=c.groups.find(g=>g.id==='cer').series[0];
const base=read('cer.json');
const fixture={...base,source:{name:'Fixture',url:'https://example.invalid/test'},retrievedAt:'2026-12-29T12:00:00Z',records:[]};
const row=(date,value,kind='official',asOf='2026-12-29',asOfBasis='publication')=>({date,value,kind,asOf,asOfBasis});
const records=M.mergeRecords([],[
  row('2026-12-01',100,'official','2026-12-01'),
  row('2026-12-01',99,'rem','2026-11-29'),
  row('2026-12-01',101,'official','2026-12-02'),
  row('2026-12-02',102,'technical'),
  row('2027-01-01',103,'official')
]);
M.validateSeries({...fixture,records},def);
assert.deepEqual(M.latest(records).map(r=>r.value),[101,102,103]);
assert.deepEqual(M.latest(records,{kind:'rem'}).map(r=>r.value),[99]);
assert.deepEqual(M.latest(records,{from:'2026-12-02',to:'2026-12-31'}).map(r=>r.value),[102]);
assert.equal(M.mergeRecords(records,records).length,records.length);
assert.throws(()=>M.mergeRecords(records,[{...records[0],value:555}]),/Conflicto/);
assert.throws(()=>M.validateSeries({...fixture,records:[records[0],records[0]]}),/duplicada/);
assert.throws(()=>M.validateSeries({...fixture,records:[row('2026-02-30',1)]}),/inválida/);
assert.throws(()=>M.validateSeries({...fixture,records:[row('2026-12-01',NaN)]}),/inválida/);
assert.throws(()=>M.validateSeries({...fixture,source:{name:'BCRA',url:null},records}),/Faltan/);
assert.throws(()=>M.validateSeries({...fixture,records:records.slice().reverse()}),/desordenadas/);
assert.throws(()=>M.validateCatalog({...c,groups:[...c.groups,c.groups[0]]}),/Grupo inválido/);
assert.match(M.csv([row('2026-12-01',123.45)]),/123,45/);
console.log('Macro Data: catálogo, almacenamiento, vintages, prioridad oficial, conflictos, filtros y CSV OK');
