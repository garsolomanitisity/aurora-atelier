'use strict';
// One tiny pre-mipped fracture mask. Different panes sample rotated copies.
// Keep all line generation on the loading path, away from the contact step.
function makeCrystal(){
  const c=document.createElement('canvas');c.width=c.height=512;
  const ctx=c.getContext('2d'),rng=randomSource(28193);
  ctx.translate(256,256);ctx.lineCap='round';
  function line(path,w,alpha){
    ctx.strokeStyle='rgba(255,255,255,'+alpha+')';ctx.lineWidth=w;
    ctx.beginPath();for(const p of path)ctx.lineTo(...p);ctx.stroke();
  }
  const spokes=[];
  for(let j=0;j<21;j++){
    let a=tau*(j+.7*rng())/21,points=[[0,0]];
    let x=0,y=0;
    const length=4+floor(rng()*15);
    for(let i=0;i<length;i++){
      a+=(rng()-.5)*.287;
      const r=3+rng()*16;
      x+=cos(a)*r;y+=sin(a)*r;
      points.push([x,y]);
      if(i>2&&rng()<.17){
        let sub=[[x,y]],p=x,q=y,b=a+(rng()>.5?.81:-.83);
        for(let k=0;k<5;k++){
          p+=cos(b)*(4+11*rng());q+=sin(b)*(4+11*rng());
          sub.push([p,q]);b+=.65*(rng()-.5);
        }
        line(sub,.86,.62);
      }
    }
    line(points,1+rng(),.86);spokes.push(points);
  }
  for(let i=1;i<=6;i++)for(let j=0;j<21;j++){
    if(rng()<.065*i)continue;
    const a=spokes[j][i],b=spokes[(j+1)%21][i];
    if(a&&b)line([a,[(a[0]+b[0])*.46,(a[1]+b[1])*.46],b],.78+rng(),.68);
  }
  for(let i=0;i<128;i++){
    const a=rng()*tau,r=29*rng()**2;
    ctx.fillStyle='rgba(255,255,255,.57)';ctx.fillRect(r*cos(a),r*sin(a),1+2*rng(),1+2*rng());
  }
  const mask=new T.CanvasTexture(c);
  mask.minFilter=T.LinearMipmapLinearFilter;mask.anisotropy=2;
  return U(mask);
}
const laminated=`
  bool engineLid=localMetal.z>.746&&localMetal.y>.91;
  bool projector=UV.x>2.49;
  float paneAlpha=engineLid?.44+.51*pow(1.-abs(dot(n,D)),2.):.434+.521*edge;
  if(projector){
    // Dispersion across the sloped polymer, with a thin polished edge.
    vec2 ab=UV-vec2(2.5,0.);
    float bevel=1.-smoothstep(.004,.046,min(min(ab.x,1.-ab.x),.46*min(ab.y,1.-ab.y)));
    paneAlpha=.207+.395*edge+.12*bevel;
    col=vec3(.026,.067,.108)+env*vec3(.431,.537,.681)+glint*.798+vec3(.089,.117,.186)*bevel;
    if(hasDent>.29){
      float load=localMetal.x<0.?leftSide.x:rightSide.x;
      float fade=smoothstep(.36,.89,load);
      paneAlpha+=fade*.41;col*=1.-fade*.824;
    }
  }else if(!engineLid){
    float brow=smoothstep(1.014,1.204,localMetal.y);
    float sweep=1.-smoothstep(.026,.233,abs(r.y-.65));
    col=vec3(.028,.051,.066)+env*vec3(.556,.672,.791)*(.64+.861*edge)+glint*.815;
    col+=vec3(.043,.068,.096)*sweep*(1.-uClimate.z)*light;
    col*=1.-.39*brow;
    paneAlpha+=.064+.138*brow;
    col=col*(1.-.684*uTunnel)+vec3(.011,.021,.038)*uClimate.z;
    paneAlpha+=.073*smoothstep(.37,.766,abs(localMetal.x));
  }
  ${wetPane}
  if(hasDent>.18){
    bool back=localMetal.z>.71;
    vec3 load=mix(leftSide,rightSide,step(0.,localMetal.x));
    float lens=back?load.z:load.x;
    bool sill=abs(localMetal.x)>.62&&localMetal.z>-.56&&localMetal.z<.742;
    lens=sill?max(load.y,lens*.69):lens;
    float intensity=smoothstep(.384,.967,lens);
    if(intensity>.012){
      vec2 p=sill?vec2(localMetal.z+.178,localMetal.y-.934):
        vec2(abs(localMetal.x)-.354,(back?localMetal.z-1.384:localMetal.z+.714)*1.11);
      if(projector)p=(UV-vec2(3.03,.484))*vec2(.951,.539);
      if(localMetal.x<0.)p=mat2(.891,.454,-.454,.891)*p;
      vec2 phase=.5+p/(.326+.71*intensity);
      float strand=texture2D(crystal,phase,-.48).a;
      float edges=1.-smoothstep(.47,.5,max(abs(phase.x-.5),abs(phase.y-.5)));
      float gap=smoothstep(.628,.958,lens)*(1.-smoothstep(.018,.041,length(p)));
      vec3 gleam=mix(vec3(.324,.477,.525),vec3(.921,.964,1.),light);
      paneAlpha=mix(paneAlpha,.948,edges*strand*intensity);
      col=mix(col,gleam,edges*strand*intensity*.934);
      col*=1.-gap*.52;
    }
  }
`;
