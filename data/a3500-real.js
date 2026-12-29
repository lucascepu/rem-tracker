/* Fuente de observado para Accuracy TC: BCRA A3500 (promedio simple por ruedas).
   Histórico completo almacenado en data/a3500-monthly.csv, a partir del XLS oficial.
   La última rueda se deriva de la serie diaria; el último mes se considera parcial.
   NO utilizar SIOPEL ni BNA para errores del REM. */
(function(){
  const url='data/a3500-monthly.csv';
  const asNumber=s=>s===undefined||s===null||!String(s).trim()?NaN:Number(String(s).trim().replace(/\./g,'').replace(',','.'));
  window.A3500_HISTORY={monthly:{},source:'BCRA A3500 · TCR diario / TCNPM oficial',url,asOf:null,status:'loading'};
  Promise.all([url,'data/a3500-daily.csv'].map(u=>fetch(u,{cache:'no-store'}).then(r=>{if(!r.ok)throw Error('HTTP '+r.status);return r.text()}))).then(([text,daily])=>{
    const asOf=daily.trim().split(/\r?\n/).at(-1).split(';')[0];
    if(!/^\d{4}-\d{2}-\d{2}$/.test(asOf))throw Error('Invalid A3500 asOf');
    const rows=text.replace(/^\uFEFF/,'').trim().split(/\r?\n/).slice(1),monthly={};
    rows.forEach(line=>{
      const [period,mean,count,official]=line.split(';');
      const avg=asNumber(mean),n=Number(count),tcnpm=asNumber(official);
      if(!/^\d{4}-\d{2}$/.test(period)||!Number.isFinite(avg)||!Number.isInteger(n))return;
      monthly[period]={avg,n,tcnpm:Number.isFinite(tcnpm)?tcnpm:null,closed:period<asOf.slice(0,7),source:'BCRA A3500'};
    });
    window.A3500_HISTORY={monthly,source:'BCRA · A3500 promedio simple diario (TCNPM)',url,asOf,status:'ready'};
    // Separate UI source from SIOPEL intraday. Last incomplete month remains unavailable for Accuracy.
    window.refreshA3500History?.();
  }).catch(e=>{window.A3500_HISTORY.status='error';console.warn('A3500 no disponible',e)});
})();