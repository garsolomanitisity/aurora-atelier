// Extract longitudinal support functions of the painted bumpers at five
// stations on each end. Coordinates and key deltas are in 100 µm units.
const fs=require('node:fs'),zlib=require('node:zlib');
const s=fs.readFileSync('assets/vela.js','utf8');
const a=JSON.parse(s.slice(s.indexOf('={')+1,s.lastIndexOf(';')));
const b=zlib.inflateSync(Buffer.from(a.data,'base64')),d=new Int16Array(b.buffer,b.byteOffset,b.byteLength>>1);
const bands=Array.from({length:6},()=>[]);
let k=0;
for(const [assembly,mat,n,t] of a.groups){
  if(assembly==='body'&&mat==='paint'){
    for(let j=0;j<n;++j){
      let x=d[k+3*j],y=d[k+3*j+1],z=d[k+3*j+2],i=k+11*n+4*j;
      if(y<1920||y>6650||Math.abs(z)<15000||x>0)continue;
      const f= -x>7420&&-x<8280?0:-x>3700&&-x<4850?1:-x<525?2:-1;
      if(f<0)continue;
      const band=(z>0?3:0)+f;
      bands[band].push([Math.abs(z),Math.sign(z)*d[i+2],Math.sign(z)*d[i+4*n+2],Math.sign(z)*d[i+8*n+2]]);
    }
  }
  k+=n*(['body','wing','sport'].includes(assembly)?23:11)+3*t;
}
// Keep the meaningful planes in a greedy fit to the upper envelope.
// Ignore lateral-door motion. Its maximum influence is reported separately.
function support(band,l,r){let best=-Infinity,p;
  for(let row of band){const [x,a,b]=row,f=x+l*a+r*b;if(f>best){p=row;best=f;}}
  return [best,p];}
const fit=bands.map((band,n)=>{
  const points=[support(band,0,0)[1]];
  for(;;){
    let err=0,next;
    for(let i=0;i<=32;i++)for(let j=0;j<=32;j++){
      const [z,p]=support(band,i/32,j/32);
      const e=z-support(points,i/32,j/32)[0];
      if(e>err){err=e;next=p;}
    }
    if(err<8)break;
    points.push(next);
  }
  let max=0;
  for(let i=0;i<=100;i++)for(let j=0;j<=100;j++)max=Math.max(max,support(band,i/100,j/100)[0]-support(points,i/100,j/100)[0]);
  console.log('station',n,'samples',band.length,'max error mm',max*.1,'door key mm',.1*Math.max(...band.map(p=>Math.abs(p[3]))));
  return points.flatMap(p=>p.slice(0,3));
});
const out='// Generated with node workshop/caliper.cjs\nconst bumperSupport='+JSON.stringify(fit)+';\n';
fs.writeFileSync('src/bumper.js',out);
console.log(out);
