/* Tab BANDAS: presentation and CSV only; calculations delegated to BandsModel. */
(function(){
  const main=document.querySelector('main'),nav=document.querySelector('.main-tabs');
  if(!main||!nav)return;
  // Same model and source as Detalle REM and the public JSON.
  const H=window.BANDS_HISTORY,REM=window.REM_HISTORY;
  if(!H||!REM||!window.BandsModel)return;
  const model=window.BandsModel.create({rows:H.rows,rem:REM});
  const fmt=n=>Number.isFinite(n)?Number(n).toLocaleString('es-AR',{minimumFractionDigits:2,maximumFractionDigits:2}):'—';
  const display=v=>{
    const rf=model.rateFor(v.date.slice(0,7),'rem');
    return {date:v.date,lower:v.piso,upper:v.techo,type:v.status,ipc:rf?.ref||'',rate:rf?rf.rate/100:null};
  };
  const official=model.rows.filter(r=>r.date>='2026-11-01').map(r=>display({...r,status:'OFICIAL'}));
  const forecast=model.projection('rem','2027-12-31',{allDays:true}).slice(1).map(display);
  const closes=model.monthly('rem','2026-12','2027-12').map(r=>({...display({...r,date:r.endDate}),lastRueda:r.lastRueda}));
  const assumptions=Object.fromEntries(closes.map(r=>[r.ipc,r.rate==null?null:r.rate*100]));
  const tail=model.implied?.rate/100;
  const anchor=model.valueAt(model.lastOfficial);
  const latestIpc=Object.keys(REM.actualIpc).sort().at(-1),actualIpc=REM.actualIpc[latestIpc];
  const ipcDoc=REM.actualIpcSources[latestIpc];
  window.BANDAS_HISTORY={official,forecast,closes,assumptions,monthlyImputed:tail,updated:H.meta.retrievedAt};
  const style=document.createElement('style');
  style.textContent='.band-kpis{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px;margin:14px 0 20px}.band-kpi{border:1px solid var(--border);background:var(--surface);border-radius:7px;padding:14px}.band-kpi-label{font-size:11px;color:var(--faint)}.band-kpi-value{font-size:22px;font-weight:650;margin-top:5px}.band-help{color:var(--muted);font-size:11px;line-height:1.8;margin-bottom:18px}.band-table{width:100%;border-collapse:collapse;font-variant-numeric:tabular-nums}.band-table th,.band-table td{padding:10px 11px;border-bottom:1px solid var(--border);font-size:11px;text-align:right}.band-table th:first-child,.band-table td:first-child{text-align:left}.band-table td:last-child{text-align:left}.band-table th{font-size:10px;color:var(--muted)}.band-a{color:var(--blue);text-decoration:none}.band-actions{display:flex;gap:10px;flex-wrap:wrap;margin:15px 0}.band-dl{border:1px solid var(--border2);background:var(--surface2);padding:9px 13px;color:var(--text);font:600 11px var(--font);border-radius:5px;cursor:pointer}@media(max-width:680px){.band-kpis{grid-template-columns:1fr}.band-table td,.band-table th{padding:8px 5px;font-size:10px}}';
  document.head.appendChild(style);
  const btn=document.createElement('button');btn.className='main-tab';btn.textContent='BANDAS';btn.onclick=function(){switchMain('bandas',this)};nav.appendChild(btn);
  const panel=document.createElement('section');panel.className='main-panel';panel.id='main-bandas';
  const refName={1:'Ene',2:'Feb',3:'Mar',4:'Abr',5:'May',6:'Jun',7:'Jul',8:'Ago',9:'Sep',10:'Oct',11:'Nov',12:'Dic'};
  panel.innerHTML=`
    <div class="section-head"><div><div class="kicker">BCRA · ${model.vintage?.label||'REM'}</div><div class="section-title">Bandas cambiarias y proyección REM</div></div><div class="section-sub">Oficial hasta ${anchor.date} · escenario 2027</div></div>
    <div class="band-kpis">
      <div class="band-kpi"><div class="band-kpi-label">IPC observado · ${latestIpc}</div><div class="band-kpi-value">${fmt(actualIpc)}%</div><div class="band-help">INDEC · ${ipcDoc?.published||''}</div></div>
      <div class="band-kpi"><div class="band-kpi-label">Techo oficial · ${anchor.date}</div><div class="band-kpi-value">$${fmt(anchor.techo)}</div><div class="band-help">Valor diario BCRA · no estimado</div></div>
      <div class="band-kpi"><div class="band-kpi-label">Techo simulado · 31/12/2027</div><div class="band-kpi-value">$${closes.length?fmt(closes[closes.length-1].upper):'—'}</div><div class="band-help">Modelo REM + supuestos explícitos</div></div>
    </div>
    <p class="band-help">La banda se ajusta según IPC INDEC con rezago de dos meses (T−2). Los valores diarios publicados por el BCRA hasta ${anchor.date} son <strong>oficiales</strong>, aun si difieren de la regla teórica. El cierre calendario posterior a la última rueda se estima con IPC observado; luego se aplican las medianas REM disponibles. Cuando no existe una mediana mensual, se usa una tasa mensual implícita de ${Number.isFinite(tail)?(tail*100).toFixed(4).replace('.',','):'—'}%. La composición de medianas no es una predicción oficial.</p>
    <div class="band-actions"><button class="band-dl" id="download-bandas">Descargar bandas diarias · CSV</button>
      <a class="band-a" href="https://www.bcra.gob.ar/regimen-de-bandas-cambiarias/" target="_blank" rel="noopener noreferrer">Valores diarios oficiales BCRA ↗</a>
      <a class="band-a" href="${ipcDoc?.url||'https://www.indec.gob.ar/Nivel3/Tema/3/5'}" target="_blank" rel="noopener noreferrer">IPC observado INDEC ↗</a>
    </div>
    <div class="section"><div class="section-head"><div><div class="section-title">Cierre de mes · bandas</div></div><div class="section-sub">ARS por USD</div></div>
      <div class="tbl-wrap"><table class="band-table"><thead><tr><th>Mes</th><th>IPC aplicado</th><th>Piso $/USD</th><th>Techo $/USD</th><th>Fuente</th></tr></thead><tbody id="band-monthly"></tbody></table></div>
    </div>
    <p class="band-help">En 2027, el ajuste se distribuye geométricamente por días calendario. El BCRA publica valores para fechas operativas: la trayectoria simulada no pretende reproducir su fórmula diaria exacta. El piso proyectado sigue la variación mensual descendente (1−IPC), partiendo del último piso oficial publicado. Con cada nuevo IPC se debe reemplazar la proyección correspondiente.</p>
  `;
  main.appendChild(panel);
  const rows=closes;
  panel.querySelector('#band-monthly').innerHTML=rows.map((r,i)=>{
    const mm=Number(r.date.slice(5,7)),yy=r.date.slice(0,4),source=r.type;
    const rt=r.rate==null?null:r.rate*100;
    return '<tr><td>'+refName[mm]+' '+yy+'</td><td>'+(rt==null?'—':fmt(rt)+'%')+'</td><td>$'+fmt(r.lower)+'</td><td>$'+fmt(r.upper)+'</td><td>'+source+(r.lastRueda?'<br><small>Última rueda '+r.lastRueda.date+' · $'+fmt(r.lastRueda.techo)+'</small>':'')+'</td></tr>';
  }).join('');
  const download=panel.querySelector('#download-bandas');
  download.addEventListener('click',()=>{
    const all=[...official,...forecast],header='Fecha;Piso ARS/USD;Techo ARS/USD;Tipo;IPC ref;IPC aplicado %';
    const body=all.map(r=>[r.date,fmt(r.lower),fmt(r.upper),r.type,r.ipc,r.rate==null?'':(r.rate*100).toFixed(6).replace('.',',')].join(';'));
    const blob=new Blob(['\uFEFF'+[header,...body].join('\r\n')],{type:'text/csv;charset=utf-8'});
    const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='Bandas_BCRA_REM_nov2026_2027.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);
  });
})();