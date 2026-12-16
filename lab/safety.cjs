// Aurora test processes only. Read the OS memory counters and bound the
// lifetime of the private test browser. No resident background service.
const fs=require('node:fs'),os=require('node:os');
const free=()=>Math.floor(os.freemem()/1048576);
const disk=()=>{let d=fs.statfsSync('.');return Math.floor(d.bavail*d.bsize/1048576)};
function guard(tag,abort,small=false){
 const initial=free(),volume=disk(),start=Date.now();
 // Light = one capped, GPU-free physics worker. All browser jobs are full size.
 const floor=small?880:/^(film|take-|footprint|high-ram|low-ram|interior|run-vista|run-photo)/.test(tag)?2050:1920;
 if(initial<floor||volume<2500)throw Error('Deferring test. Available '+initial+' MiB RAM and '+volume+' MiB disk.');
 let low=initial,stopped=false,last=initial,below=0;
 const tick=setInterval(()=>{
   last=free(); low=Math.min(last,low);
   below=last<640?below+1:0;
   if(last<490||below>=3){stopped=true;console.error('Stopped test under memory pressure',last);abort(4);}
 },240);
 return function close(code){
    clearInterval(tick);
    const sample={tag,initial,low,after:free(),volume,stopped,code,ms:Date.now()-start};
    fs.appendFileSync('lab/budget.jsonl',JSON.stringify(sample)+'\n');
    return sample;
 };
}
module.exports=guard;
if(require.main===module)console.log({availableMiB:free(),diskMiB:disk()});
