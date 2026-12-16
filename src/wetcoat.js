'use strict';
// One small repeating field, tied to the actual body instead of the image.
// Its channels store the lateral/glass slopes, crown highlight and wet area.
// Pack on a torus so repetition and automatic mip levels have no hard edge.
function tinyDrops(){
  const n=256,data=new Uint8Array(n*n*4),random=randomSource(7743);
  for(let i=0;i<1310;i++){
    const x=random()*n,y=random()*n;
    const r=.64+random()**5*3.79;
    const width=r,height=r*(.89+.665*random()+(i<41?1.47:0));
    const slant=.36*(random()-.5);
    for(let dy=-Math.ceil(height);dy<=Math.ceil(height);dy++)for(let dx=-Math.ceil(width+2);dx<=Math.ceil(width+2);dx++){
      const yy=(dy+floor(y)+.5-y)/height,xx=(dx+floor(x)+.5-x)/width+yy*slant;
      const distance=hypot(xx,yy);
      if(distance>1)continue;
      const pid=((floor(x+dx)&255)+n*(floor(y+dy)&255))*4;
      const m=clamp((1-distance)*r*2.26);
      if(data[pid+3]>m*255)continue;
      const lobe=exp(-((xx+.412)**2+(yy+.48)**2)*26);
      data[pid]=round(m*255*(.5+xx*.5));
      data[pid+1]=round(m*255*(.5+yy*.5));
      data[pid+2]=round(m*255*lobe);
      data[pid+3]=round(m*255);
    }
  }
  const t=new T.DataTexture(data,n,n);
  t.wrapS=t.wrapT=T.RepeatWrapping;t.generateMipmaps=true;
  t.minFilter=T.LinearMipmapLinearFilter;t.magFilter=T.LinearFilter;t.needsUpdate=true;
  return U(t);
}
const beadTint=`
    // Perpendicular projections keep the side skirt, roof and end caps
    // close to the same scale. A tiny resolved bead has a bright meniscus
    // and a dark edge aligned to the local slope. Fade subpixel highlights.
    if(uClimate.x>.3){
      vec3 u=dFdx(metalPoint),v=dFdy(metalPoint);
      float px=max(dot(u,u),dot(v,v));
      float size=1.-smoothstep(.000037,.000236,px);
      vec3 an=abs(cross(u,v));
      an/=max(.000000000001,dot(an,vec3(1.)));
      an=an*an;an=an*an;
      an/=max(.00001,dot(an,vec3(1.)));
      vec3 mm=metalPoint*3.13;
      vec2 side=mm.zy*vec2(1.,-.79);
      vec2 nose=mm.xy*vec2(1.,-.788);
      vec4 field=texture2D(filmDrops,side)*an.x+
                 texture2D(filmDrops,mm.xz)*an.y+
                 texture2D(filmDrops,nose)*an.z;
      float wet=smoothstep(.35,.939,uClimate.x)*mix(.64,1.,uClimate.y);
      float sun=max(.0,dot(n,uSun))*light*directLight();
      vec2 slope=field.rg*2.-field.a;
      float rim=slope.y*.758+slope.x*.586;
      float gleam=max(0.,rim)*.44+field.b*1.25;
      float focus=size*wet*(.7+.3*an.y);
      float dryLoop=1.-.66*uTunnel;
      col*=1.-focus*(field.a*.229+max(.0,-rim)*.49);
      col+=focus*dryLoop*gleam*(vec3(.251,.312,.377)+env*.421+sun*.443)*(1.-.47*uClimate.z);
      col=mix(col,col*.911+env*(.107+.26*edge),.72*wet);
    }
`;
// Sweep on the curved windshield. The spindle number rides in the second
// texture coordinate of the four pieces belonging to each arm.
const servoHeader=`
uniform vec4 uClimate;
uniform float uTime;
float windHeight(vec2 xz){
  float z=xz.y;
  float w=.758-.152*(z+.914);
  float t=clamp(abs(xz.x)/w,.0,1.);
  float height=.79+.631*(z+.934)-.157*max(z+.513,0.);
  float c=.041*smoothstep(.791,1.069,height);
  float t2=t*t;
  return height+c*(.48-.73*t2-.55*t2*t2*t2*t2);
}
`;
const servoTransform=`
    if(uClimate.y>.85){
      float phase=fract(uTime*.812);
      float sweep=.5-.5*cos(min(phase*1.29,1.)*6.2831853);
      float theta=sweep*mix(1.196,1.057,uv.y);
      float px=mix(.098,.651,uv.y);
      vec2 rel=vec2(px-position.x,(position.z+.920)*1.189);
      float c=cos(theta),s=sin(theta);
      rel=mat2(c,s,-s,c)*rel;
      vec2 xz=vec2(px-rel.x,-.920+rel.y*.8410429);
      vec3 drift=vec3(xz.x-position.x,windHeight(xz)-windHeight(position.xz)+.012*sweep,xz.y-position.z);
      p.xyz+=mat3(modelMatrix)*drift;
    }
`;

// Angle of the rubber edge about each measured spindle. Invert the same
// phase as the geometry to recover elapsed time since the last stroke.
// Coverage and reflections are analytic so seeks work in either direction.
const wetPane=beadTint.replace('vec3 mm=metalPoint*3.13;',`
      vec3 mm=metalPoint*1.92;
      float cleared=0.;
      if(uClimate.y>.85&&metalPoint.z<-.15){
        float phase=fract(uTime*.812);
        for(int i=0;i<2;i++){
          float right=float(i),px=mix(.098,.651,right);
          vec2 r=vec2(px-metalPoint.x,(metalPoint.z+.920)*1.189);
          float radius=length(r);
          float start=atan(.042+.104*radius,radius);
          float angle=(atan(r.y,r.x)-start)/mix(1.196,1.057,right);
          float area=smoothstep(.068,.081,radius)*(1.-smoothstep(.622,.637,radius-.195*(1.-right)));
          area*=smoothstep(-.01,.002,angle)*(1.-smoothstep(.993,1.004,angle));
          float turn=acos(clamp(1.-angle*2.,-1.,1.))/6.283185;
          float age=min(fract(phase-turn/1.29),fract(phase-(1.-turn)/1.29));
          cleared=max(cleared,area*(1.-smoothstep(.052,.727,age)));
        }
      }
`).replace('float focus=size*wet*(.7+.3*an.y);',`
      float focus=size*wet*(1.-.954*cleared)*1.783;
      paneAlpha=min(.989,paneAlpha+.148*focus*field.a);
`).replace('1.-focus*(field.a*.229+max(.0,-rim)*.49)','1.-min(.82,focus*(field.a*.326+max(.0,-rim)*.54))')
   .replace('gleam*(vec3(.251,.312,.377)','gleam*(vec3(.48,.551,.697)');
