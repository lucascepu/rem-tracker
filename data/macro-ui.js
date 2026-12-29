(function(){
  'use strict';
  const M=window.MacroDataModel;
  const $=id=>document.getElementById(id);
  const el=(tag,txt,cls)=>{const n=document.createElement(tag);if(txt!==undefined)n.textContent=txt;if(cls)n.className=cls;return n};
  const base='data/macro/';
  const labels={prepared:'Preparada',existing:'En REM',planned:'Pendiente',active:'Disponible'};
  const frequencies={daily:'Diaria',business_daily:'Ruedas hábiles',monthly:'Mensual',quarterly:'Trimestral',annual:'Anual'};
  const types={official:'Oficial',technical:'Est. técnica',rem:'Proyección REM'};
  const num=(v,s)=>Number(v).toLocaleString('es-AR',{minimumFractionDigits:s.decimals,maximumFractionDigits:s.decimals});
  const fmtDate=d=>d?d.slice(0,10).split('-').reverse().join('/'):'—';
  const today=()=>{const p=Object.fromEntries(new Intl.DateTimeFormat('en-CA',{timeZone:'America/Argentina/Buenos_Aires',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date()).map(x=>[x.type,x.value]));return [p.year,p.month,p.day].join('-')};
  const formatKind=r=>r.kind==='official'&&r.date>today()?'Oficial futura':types[r.kind];
  let catalog=null,group=null,definition=null,dataset=null,filtered=[],page=0,ticket=0,loading=false;
  const pageSize=40;
  const status=(msg,error=false)=>{$('macro-status').textContent=msg;$('macro-status').classList.toggle('error',error)};
  const request=async file=>{const r=await fetch(base+file,{cache:'no-cache'});if(!r.ok)throw Error('HTTP '+r.status);return r.json()};
  function makeMenu(){
    const menu=$('macro-list');menu.replaceChildren();
    for(const g of catalog.groups){
      const item=el('button',undefined,'macro-item');item.type='button';item.setAttribute('aria-pressed',String(g===group));
      const desc=el('div');desc.append(el('div',g.name,'macro-item-name'),el('div',g.source,'macro-item-source'));
      item.append(desc,el('span',labels[g.status], 'macro-tag '+g.status));item.addEventListener('click',()=>selectGroup(g));menu.append(item);
    }
    $('macro-summary').textContent=catalog.groups.length+' grupos de variables · '+catalog.groups.filter(g=>g.status==='active').length+' disponibles en Macro Data';
  }
  function selectGroup(g){
    group=g;makeMenu();
    const picker=$('macro-series');picker.replaceChildren();
    for(const s of g.series){const option=el('option',s.name);option.value=s.id;picker.append(option)}
    $('macro-series-wrap').hidden=g.series.length===1;
    selectSeries(g.series[0]);
  }
  async function selectSeries(s){
    const current=++ticket;definition=s;dataset=null;filtered=[];page=0;
    $('macro-name').textContent=s.name;
    $('macro-frequency').textContent=frequencies[s.frequency];
    $('macro-unit').textContent=s.unit;
    $('macro-source').textContent=group.source;
    $('macro-source').removeAttribute('href');
    $('macro-date').textContent='Sin carga en Macro Data';
    $('macro-content').hidden=true;$('macro-json').hidden=!s.file;$('macro-retry').hidden=true;
    if(s.file)$('macro-json').href=base+s.file;
    if(!s.file){status(group.status==='existing'?'Esta variable ya se utiliza en REM Tracker. Su integración al catálogo común está pendiente; los archivos actuales no se modificaron.':'Variable planificada. Todavía no hay un archivo de datos incorporado.');return}
    status('Consultando serie…');
    try{
      const data=M.validateSeries(await request(s.file),s);
      if(current!==ticket)return;
      dataset=data;
      $('macro-date').textContent=data.retrievedAt?'Captura: '+fmtDate(data.retrievedAt):'Sin carga en Macro Data';
      if(data.source.url)$('macro-source').href=data.source.url;
      if(!data.records.length){status('Estructura de almacenamiento lista. Falta incorporar el histórico oficial; todavía no hay valores para mostrar.');return}
      $('macro-content').hidden=false;
      $('macro-from').value='';$('macro-to').value='';$('macro-kind').value='all';
      render();
    }catch(e){if(current!==ticket)return;status('No se pudo cargar o validar la serie. No se muestran datos sin verificar.',true);$('macro-retry').hidden=false;console.error('Macro Data',e)}
  }
  function render(){
    if(!dataset||!dataset.records.length)return;
    const from=$('macro-from').value,to=$('macro-to').value;
    if(from&&to&&from>to){filtered=[];status('El intervalo de fechas no es válido.',true)}else{
      filtered=M.latest(dataset.records,{kind:$('macro-kind').value,from,to});
      status(filtered.length?filtered.length.toLocaleString('es-AR')+' observaciones en la vista · '+dataset.records.length.toLocaleString('es-AR')+' registros conservados en la base.':'No hay observaciones para estos filtros.');
    }
    const last=filtered.at(-1);
    $('macro-last').textContent=last?num(last.value,definition):'—';
    $('macro-last-date').textContent=last?fmtDate(last.date)+' · '+formatKind(last):'Último dato de la vista';
    $('macro-first').textContent=fmtDate(filtered[0]?.date);
    $('macro-end').textContent=fmtDate(last?.date);
    $('macro-csv').disabled=!filtered.length;
    $('macro-chart').hidden=!filtered.length;$('macro-legend').hidden=!filtered.length;
    page=0;table();chart();
  }
  function table(){
    const rows=$('macro-rows');rows.replaceChildren();
    const reversed=filtered.slice().reverse(),start=page*pageSize;
    for(const r of reversed.slice(start,start+pageSize)){
      const tr=el('tr');for(const val of [fmtDate(r.date),num(r.value,definition),formatKind(r),fmtDate(r.asOf)+(r.asOfBasis==='capture'?' (captura)':'')])tr.append(el('td',val));rows.append(tr);
    }
    $('macro-table-wrap').hidden=!filtered.length;
    $('macro-page').textContent=filtered.length?(start+1)+'–'+Math.min(start+pageSize,filtered.length)+' de '+filtered.length:'0 registros';
    $('macro-prev').disabled=page===0;$('macro-next').disabled=start+pageSize>=filtered.length;
  }
  function chart(){
    const canvas=$('macro-chart');if(!filtered.length||canvas.hidden||!$('main-macro').classList.contains('active'))return;
    const w=canvas.clientWidth,h=canvas.clientHeight;if(w<100||h<100)return;
    const factor=Math.min(window.devicePixelRatio||1,2);canvas.width=w*factor;canvas.height=h*factor;
    const ctx=canvas.getContext('2d');ctx.scale(factor,factor);
    const colors={official:'#5F9F84',technical:'#C29B55',rem:'#6B9FD1'};
    const left=Math.min(86,Math.floor(w*.28)),right=12,top=15,bottom=h-27;
    let lo=Infinity,hi=-Infinity;for(const r of filtered){lo=Math.min(lo,r.value);hi=Math.max(hi,r.value)}
    if(lo===hi){const pad=Math.max(Math.abs(lo)*.01,.0001);lo-=pad;hi+=pad}
    const start=Date.parse(filtered[0].date),end=Date.parse(filtered.at(-1).date);
    const x=r=>left+(w-left-right)*(end===start?.5:(Date.parse(r.date)-start)/(end-start)),y=v=>bottom-(bottom-top)*(v-lo)/(hi-lo);
    ctx.font='10px Inter, sans-serif';ctx.fillStyle='#9AA4AF';ctx.strokeStyle='rgba(255,255,255,.10)';ctx.textAlign='right';
    for(let i=0;i<5;i++){const v=lo+(hi-lo)*i/4,yy=y(v);ctx.beginPath();ctx.moveTo(left,yy);ctx.lineTo(w-right,yy);ctx.stroke();ctx.fillText(num(v,definition),left-5,yy+3)}
    ctx.textAlign='left';ctx.fillText(fmtDate(filtered[0].date),left,h-8);ctx.textAlign='right';if(end!==start)ctx.fillText(fmtDate(filtered.at(-1).date),w-right,h-8);
    let prev=null;
    for(const r of filtered){
      ctx.strokeStyle=ctx.fillStyle=colors[r.kind];ctx.lineWidth=1.5;
      if(prev&&prev.kind===r.kind){ctx.beginPath();ctx.moveTo(x(prev),y(prev.value));ctx.lineTo(x(r),y(r.value));ctx.stroke()}
      if(filtered.length<=200||!prev||prev.kind!==r.kind){ctx.beginPath();ctx.arc(x(r),y(r.value),2,0,Math.PI*2);ctx.fill()}
      prev=r;
    }
  }
  async function start(){
    if(loading)return;if(catalog){requestAnimationFrame(chart);return}
    loading=true;status('Consultando catálogo…');$('macro-retry').hidden=true;
    try{catalog=M.validateCatalog(await request('catalog.json'));selectGroup(catalog.groups[0])}
    catch(e){catalog=null;status('No se pudo consultar el catálogo. Intentá nuevamente.',true);$('macro-retry').hidden=false;console.error('Macro Data',e)}
    finally{loading=false}
  }
  $('macro-series').addEventListener('change',()=>selectSeries(group.series.find(s=>s.id===$('macro-series').value)));
  for(const id of ['macro-from','macro-to','macro-kind'])$(id).addEventListener('change',render);
  $('macro-reset').addEventListener('click',()=>{$('macro-from').value='';$('macro-to').value='';$('macro-kind').value='all';render()});
  $('macro-prev').addEventListener('click',()=>{if(page>0){page--;table()}});
  $('macro-next').addEventListener('click',()=>{if((page+1)*pageSize<filtered.length){page++;table()}});
  $('macro-csv').addEventListener('click',()=>{if(!filtered.length)return;const url=URL.createObjectURL(new Blob([M.csv(filtered)],{type:'text/csv;charset=utf-8'}));const a=el('a');a.href=url;a.download=definition.id+'.csv';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000)});
  $('macro-retry').addEventListener('click',()=>catalog&&definition?selectSeries(definition):start());
  window.addEventListener('resize',()=>requestAnimationFrame(chart));
  const prev=window.switchMain;
  window.switchMain=function(key){if(typeof prev==='function')prev.apply(this,arguments);if(key==='macro')start()};
})();
