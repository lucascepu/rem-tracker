/* Regenerate the single public source of truth after REM/INDEC/BCRA updates. */
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const root=path.join(__dirname,'..'),ctx={window:{},localStorage:{removeItem(){}}};
vm.createContext(ctx);
for(const file of ['data/rem-history.js','data/bands-history.js','data/bands-model.js']){
 vm.runInContext(fs.readFileSync(path.join(root,file),'utf8'),ctx,{filename:file});
}
const {buildFeed}=require('./bands-feed-core.js');
const feed=buildFeed(ctx.window.BANDS_HISTORY,ctx.window.REM_HISTORY,ctx.window.BandsModel,fs.readFileSync(path.join(root,'data/a3500-monthly.csv'),'utf8'));
const output=path.join(root,'data','bandas-bcra.json');
// Fail closed instead of silently dropping an extension to the consumer contract.
if(fs.existsSync(output)){
 const old=JSON.parse(fs.readFileSync(output,'utf8'));
 const requireKeys=(prev,next,label)=>{for(const key of Object.keys(prev||{})){
   if(!Object.prototype.hasOwnProperty.call(next||{},key))throw Error('Feed would lose '+label+'.'+key);
 }};
 requireKeys(old,feed,'root');
 requireKeys(old.assumptions,feed.assumptions,'assumptions');
 requireKeys(old.sources,feed.sources,'sources');
 requireKeys(old.counts,feed.counts,'counts');
 requireKeys(old.fx_actual_a3500_monthly,feed.fx_actual_a3500_monthly,'A3500');
 for(const v of old.rem_vintages||[]){
   const next=feed.rem_vintages.find(x=>x.id===v.id);
   if(!next)throw Error('Feed would lose vintage '+v.id);
   requireKeys(v,next,'vintage '+v.id);
   requireKeys(v.monthly_fx_percentiles,next.monthly_fx_percentiles,'percentiles '+v.id);
 }
}
fs.writeFileSync(output,JSON.stringify(feed,null,2)+'\n');
console.log('Built',output,feed.counts,'REM',feed.assumptions.vintage_used);
