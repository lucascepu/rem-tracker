/* Shared validation and views for versioned Macro Data feeds. */
(function(root,factory){
  const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.MacroDataModel=api;
})(typeof window!=='undefined'?window:globalThis,function(){
  'use strict';
  const KINDS=['official','technical','rem'];
  const FREQUENCIES=['daily','business_daily','monthly','quarterly','annual'];
  const STATUSES=['prepared','existing','planned','active'];
  const ID=/^[a-z][a-z0-9-]*$/;
  const fail=message=>{throw new Error(message)};
  const dateOK=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&!isNaN(Date.parse(s))&&new Date(s).toISOString().slice(0,10)===s;
  const str=v=>typeof v==='string'&&v.trim().length>0;
  const urlOK=v=>typeof v==='string'&&/^https:\/\/[^\s]+$/.test(v);
  function validateCatalog(c){
    if(!c||c.schemaVersion!==1||(!Array.isArray(c.groups)||!c.groups.length))fail('Catálogo inválido');
    const groups=new Set(),ids=new Set();
    for(const g of c.groups){
      if(!g||!str(g.id)||!ID.test(g.id)||groups.has(g.id)||!str(g.name)||!str(g.source)||!STATUSES.includes(g.status)||!Array.isArray(g.series)||!g.series.length)fail('Grupo inválido: '+g?.id);
      groups.add(g.id);
      for(const s of g.series){
        if(!s||!str(s.id)||!ID.test(s.id)||ids.has(s.id)||!str(s.name)||!str(s.unit)||!FREQUENCIES.includes(s.frequency)||!Number.isInteger(s.decimals)||s.decimals<0||s.decimals>10||!(s.file===null||s.file===s.id+'.json'))fail('Serie inválida: '+s?.id);
        ids.add(s.id);
      }
      if(['prepared','active'].includes(g.status)&&!g.series.some(s=>s.file))fail('Grupo sin archivo: '+g.id);
    }
    return c;
  }
  const key=r=>[r.date,r.kind,r.asOf].join('|');
  const compare=(a,b)=>a.date.localeCompare(b.date)||a.kind.localeCompare(b.kind)||a.asOf.localeCompare(b.asOf);
  function validateSeries(d,definition){
    if(!d||d.schemaVersion!==1||!str(d.id)||!ID.test(d.id)||!str(d.name)||!str(d.unit)||!FREQUENCIES.includes(d.frequency)||!str(d.source?.name)||!(d.source.url===null||urlOK(d.source.url))||!(d.retrievedAt===null||(typeof d.retrievedAt==='string'&&Number.isFinite(Date.parse(d.retrievedAt))))||!Array.isArray(d.records))fail('Archivo de serie inválido');
    if(definition&&['id','name','unit','frequency'].some(k=>d[k]!==definition[k]))fail('Metadatos no coinciden con catálogo: '+d.id);
    if(d.records.length&&(!d.source.url||!d.retrievedAt))fail('Faltan fuente oficial o fecha de captura: '+d.id);
    const seen=new Set();
    let prev=null;
    for(const r of d.records){
      if(!r||!dateOK(r.date)||!dateOK(r.asOf)||!Number.isFinite(r.value)||!KINDS.includes(r.kind)||!['publication','capture'].includes(r.asOfBasis))fail('Observación inválida: '+JSON.stringify(r));
      if(d.frequency==='monthly'&&!r.date.endsWith('-01'))fail('Fecha mensual debe ser AAAA-MM-01');
      if(seen.has(key(r)))fail('Observación duplicada: '+key(r));
      if(prev&&compare(prev,r)>0)fail('Observaciones desordenadas');
      seen.add(key(r));prev=r;
    }
    return d;
  }
  // Preserve vintages: a correction must use a distinct asOf, never overwrite a stored value.
  function mergeRecords(previous,incoming){
    const map=new Map(previous.map(r=>[key(r),r]));
    for(const r of incoming){
      const old=map.get(key(r));
      if(old&&(old.value!==r.value||old.asOfBasis!==r.asOfBasis))fail('Conflicto con registro histórico: '+key(r));
      if(!old)map.set(key(r),r);
    }
    return [...map.values()].sort(compare);
  }
  // Within each selected kind/date show latest vintage. Combined view prefers official,
  // otherwise most recent non-official reference. All vintages remain in the JSON.
  function latest(records,{kind='all',from='',to=''}={}){
    const map=new Map();
    for(const r of records){
      if((kind!=='all'&&r.kind!==kind)||(from&&r.date<from)||(to&&r.date>to))continue;
      const old=map.get(r.date);
      if(!old||(r.kind==='official'&&old.kind!=='official')||
        ((r.kind==='official')===(old.kind==='official')&&(r.asOf>old.asOf||(r.asOf===old.asOf&&r.kind==='rem'&&old.kind!=='rem'))))map.set(r.date,r);
    }
    return [...map.values()].sort((a,b)=>a.date.localeCompare(b.date));
  }
  function csv(records){
    return '\uFEFFFecha;Valor;Tipo;Fecha de referencia;Origen referencia\r\n'+records.map(r=>[r.date,String(r.value).replace('.',','),r.kind,r.asOf,r.asOfBasis].join(';')).join('\r\n')+'\r\n';
  }
  return {validateCatalog,validateSeries,mergeRecords,latest,csv,dateOK};
});
