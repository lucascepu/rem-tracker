/* TAMAR bancos privados, TNA %. Fuente oficial BCRA serie 8811; fecha de referencia.
   CSV cargado hasta 03/12/2026. Último mes, parcial, nunca se usa para Accuracy. */
(function(){
  const path='data/tamar-bcra-8811-daily.csv';
  window.TAMAR_BCRA={status:'loading',monthly:{},daily:[],lastDate:null,source:'BCRA · TAMAR en pesos de bancos privados · serie 8811'};
  fetch(path,{cache:'no-store'}).then(r=>{if(!r.ok)throw Error('HTTP '+r.status);return r.text()}).then(txt=>{
    const daily=[],groups={};let seen=new Set();
    txt.replace(/^\uFEFF/,'').trim().split(/\r?\n/).slice(1).forEach(line=>{
      const [date,raw]=line.split(',');const value=Number(raw);
      if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||!Number.isFinite(value)||seen.has(date))return;
      seen.add(date);daily.push({date,value});
      const ym=date.slice(0,7);(groups[ym] ||= []).push(value);
    });
    daily.sort((a,b)=>a.date.localeCompare(b.date));
    const lastDate=daily.at(-1)?.date||null;
    const monthly=Object.fromEntries(Object.entries(groups).map(([ym,values])=>[
      ym,{avg:values.reduce((a,b)=>a+b,0)/values.length,n:values.length,
        closed:ym<lastDate.slice(0,7),source:'BCRA serie 8811'}]));
    window.TAMAR_BCRA={status:'ready',monthly,daily,lastDate,source:'BCRA · TAMAR en pesos de bancos privados · serie 8811'};
    window.refreshTamarBcra?.();
  }).catch(error=>{window.TAMAR_BCRA.status='error';console.warn('TAMAR BCRA: error de carga',error)});
})();