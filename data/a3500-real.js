/* Fuente de observado para Accuracy TC: BCRA A3500 (promedio simple por ruedas).
   Histórico completo almacenado en data/a3500-monthly.csv, a partir del XLS oficial.
   Última rueda de la extracción: 2026-12-04; diciembre 2026 es PARCIAL.
   NO utilizar SIOPEL ni BNA para errores del REM. */
(function(){
  const url='data/a3500-monthly.csv';
  const asNumber=s=>s===undefined||s===null||!String(s).trim()?NaN:Number(String(s).trim().replace(/\./g,'').replace(',','.'));
  window.A3500_HISTORY={monthly:{},source:'BCRA A3500 · TCR diario / TCNPM oficial',url,asOf:'2026-12-04',status:'loading'};
  fetch(url,{cache:'no-store'}).then(r=>{if(!r.ok)throw Error('HTTP '+r.status);return r.text()}).then(text=>{
    const rows=text.replace(/^\uFEFF/,'').trim().split(/\r?\n/).slice(1),monthly={};
    rows.forEach(line=>{
      const [period,mean,count,official]=line.split(';');
      const avg=asNumber(mean),n=Number(count),tcnpm=asNumber(official);
      if(!/^\d{4}-\d{2}$/.test(period)||!Number.isFinite(avg)||!Number.isInteger(n))return;
      monthly[period]={avg,n,tcnpm:Number.isFinite(tcnpm)?tcnpm:null,closed:period<'2026-12',source:'BCRA A3500'};
    });
    window.A3500_HISTORY={monthly,source:'BCRA · A3500 promedio simple diario (TCNPM)',url,asOf:'2026-12-04',status:'ready'};
    // Separate UI source from SIOPEL intraday. Last incomplete month remains unavailable for Accuracy.
    window.refreshA3500History?.();
  }).catch(e=>{window.A3500_HISTORY.status='error';console.warn('A3500 no disponible',e)});
})();