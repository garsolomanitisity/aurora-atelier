'use strict';
// Palm, cuff, thumb and four curled fingers are lofted as elliptical sections
// around the actual steering rim. All coordinates are in the wheel's frame.
let glovesOn=!!readSave('gloves',true);
function racingGloves(wheel,pilotY,spec){
  let g=new Batch(),trim=new Batch();
  let charcoal=rgb(0x282a30),shadow=rgb(0x10141b),mid=rgb(0x3c3e43),outline=rgb(0x64605b);
  let thread=rgb(0xb46d3c),stripe=rgb(0xed692e),bone=rgb(0xe4e0d3);
  for(let side of [-1,1]){
    let q=(x,y,z)=>V(side*x,y,z);
    function loft(rings,col,ref=V(1,0,0),sides=12){
      let points=rings.map(t=>q(...t));
      let c=new T.CatmullRomCurve3(points);
      let count=(points.length-1)*3,start=g.p.length/3;
      let axis=ref.clone();
      for(let i=0;i<=count;i++){
        let a=i/count,d=c.getTangent(a),p=c.getPoint(a);
        let n=axis.clone().addScaledVector(d,-axis.dot(d)).normalize();
        let bin=d.clone().cross(n);axis=n;
        let j=min(rings.length-2,floor(a*(rings.length-1)));
        let t=a*(rings.length-1)-j;
        let w=mix(rings[j][3],rings[j+1][3],t);
        let h=mix(rings[j][4],rings[j+1][4],t);
        for(let k=0;k<sides;k++){
          let angle=tau*k/sides;
          let pos=p.clone().addScaledVector(n,w*cos(angle)).addScaledVector(bin,h*sin(angle));
          let color=typeof col==='function'?col(a,pos):col;
          g.vert(pos,color,a,k/sides);
          if(i){
            let u=start+(i-1)*sides+k,v=start+(i-1)*sides+(k+1)%sides;
            g.join(u,v,v+sides,u+sides);
          }
        }
      }
    }
    function seam(coords,color,size=.00094){
      let curve=new T.CatmullRomCurve3(coords.map(t=>q(...t)));
      let dots=curve.getPoints(14);
      for(let j=0;j<14;j++)trim.beam(dots[j],dots[j+1],size,color,5);
    }
    const pad=rgb(0x46474b),milk=rgb(0xe0dbcb),border=rgb(0x080b11);
    // Rise toward the grip. The forearm remains below the instrument
    // sightline at rest and the wrist narrows under the fastening strap.
    loft([[.287,-.351,.211,.068,.057],[.233,-.196,.15,.060,.048],[.219,-.132,.114,.050,.037],[.209,-.098,.099,.044,.034],[.199,-.05,.069,.039,.031],[.198,-.007,.047,.035,.027]],mid);
    loft([[.221,-.136,.115,.059,.048],[.214,-.104,.102,.056,.045],[.207,-.074,.083,.054,.044],[.196,-.041,.064,.048,.04],[.19,-.012,.053,.044,.032]],
      (t,p)=>t<.18?charcoal:t<.32?mid:t<.88?shadow:charcoal);
    // Five metacarpals fan from the wrist. Terminate this volume
    // behind the first joints so each gripping finger has a silhouette.
    loft([[.203,-.062,.083,.039,.033],[.195,-.032,.064,.046,.036],[.192,-.006,.052,.048,.031],[.184,.021,.043,.044,.025],[.174,.047,.035,.038,.023],[.17,.065,.028,.029,.021],[.17,.083,.023,.019,.012],[.17,.087,.021,.002,.002]],
      (t,p)=>t>.78?shadow:charcoal);
    // The back of each finger leads to the first knuckle, then rolls
    // over the outer rim and folds underneath toward the shift paddle.
    for(let i=0;i<4;i++){
      const y=.100-i*.0236;
      const x=sqrt(.193*.193-y*y);
      const s=[.0119,.0129,.0114,.0107][i],k=i/3;
      const lead=x-.015+.005*k;
      loft([[lead-.005,y-.043,.044+.017*k,.002,.002],
        [lead+.002,y-.033,.048+.012*k,s*1.34,.0136],
        [x+.007,y-.017,.046+.008*k,s*1.27,.0167],
        [x+.024,y-.004,.038+.004*k,s*1.11,.0147],
        [x+.034,y+.009,.018,s*1.02,.0131],
        [x+.032,y+.015,-.006,s,.0123],
        [x+.018,y+.015,-.028,s,.0118],
        [x-.004,y+.009,-.033,s*.974,.0111],
        [x-.018,y+.004,-.021,s*.85,.0094],
        [x-.02,y+.004,-.013,.003,.003]
      ],(t,p)=>t<.16?charcoal:t<.35?pad:t<.48?mid:t<.52?milk:shadow,V(-side*.459,1,0),12);
      const top=[x+.013,y-.014,.059+.007*k];
      loft([[x-.006,y-.023,.058+.009*k,.002,.002],
             [...top,s*.973,.0076],
             [x+.024,y-.004,.051+.004*k,s*.922,.0079],
             [x+.031,y+.005,.038,s*.767,.0062],
             [x+.039,y+.01,.024,.003,.002]],
           (t,p)=>t<.08?border:t<.23?mid:t<.59?shadow:t<.68?stripe:mid,V(-side*.46,1,0),10);
      seam([[x-.008,y-.02,.063+.01*k],[x+.005,y-.011,.065+.007*k],[x+.013,y-.004,.064+.006*k],[x+.021,y+.002,.055+.005*k],[x+.026,y+.008,.047]],i===0?bone:outline,.00079);
      seam([[x+.030,y+.012,.043],[x+.034,y+.018,.032],[x+.039,y+.020,.014],[x+.038,y+.026,.002]],i===0?stripe:border,i===0?.0014:.00102);
    }
    // Opposed thumb with a lighter suede edge and a folded gusset.
    loft([[.2,-.017,.058,.021,.017],[.181,.004,.062,.023,.021],
      [.16,.021,.052,.0197,.0195],[.145,.039,.045,.0165,.0178],
      [.139,.059,.037,.0151,.0159],[.144,.075,.027,.0134,.0122],
      [.147,.082,.018,.009,.009],[.147,.083,.014,.002,.002]],
      (t,p)=>t>.76?milk:t>.615?pad:t>.31?mid:charcoal);
    seam([[.18,.002,.083],[.157,.020,.072],[.143,.038,.063],[.136,.058,.052],[.139,.075,.038],[.145,.082,.027]],stripe,.00132);
    seam([[.184,.005,.082],[.163,.023,.071],[.148,.038,.064],[.141,.056,.054],[.144,.072,.041]],shadow,.00116);
    seam([[.235,-.055,.109],[.232,-.028,.095],[.228,.002,.076],[.223,.013,.065],[.219,.024,.052]],bone,.00136);
    seam([[.226,-.056,.118],[.225,-.029,.100],[.222,-.002,.083],[.219,.016,.069],[.216,.027,.066]],stripe,.0021);
  }
  // Fine perforations fade at distance. The same world shadow sampler as the
  // exterior paints moving tree light on the hands, dashboard and sleeves.
  const joints={anchorL:U(V()),anchorR:U(V()),rotL:U(new T.Quaternion()),rotR:U(new T.Quaternion())};
  const original=V(),target=V();
  // Carry the hand rigidly on the rim. Rotate the lower sleeve about the
  // wrist toward the driver's elbow, including the normal and cuff seams.
  function reach(){
    for(let side of [-1,1]){
      const p=(side<0?joints.anchorL:joints.anchorR).value;
      const q=(side<0?joints.rotL:joints.rotR).value;
      p.set(.201*side,-.036,.068).applyQuaternion(wheel.quaternion).add(wheel.position);
      original.set(side*.081,-.302,.142).normalize().applyQuaternion(wheel.quaternion);
      target.set(side*.281,-.562,-.203).sub(p).normalize();
      q.setFromUnitVectors(original,target);
    }
  }
  let sleeveVertex=`
    varying vec3 handPos;
    uniform vec3 anchorL,anchorR;
    uniform vec4 rotL,rotR;
    vec3 spinSleeve(vec4 q,vec3 v){return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v);}
  `+vertex.replace('P=p.xyz;N=mat3(modelMatrix)*normal;',`
      handPos=position;
      N=mat3(modelMatrix)*normal;
      if(position.y<-.002){
        float side=step(0.,position.x);
        float r=smoothstep(.002,.102,-position.y);
        vec3 anchor=mix(anchorL,anchorR,side);
        vec4 q=normalize(mix(vec4(0.,0.,0.,1.),mix(rotL,rotR,side),r));
        p.xyz=anchor+spinSleeve(q,p.xyz-anchor);
        N=spinSleeve(q,N);
      }
      P=p.xyz;`);
  let suit=shader(`
    if(!gl_FrontFacing)n=-n;
    vec3 wp=vec3(uCar.x+uCar.z*(P.x-.327)-uCar.w*P.z,pilotY+1.081+P.y,uCar.y+uCar.w*(P.x-.327)+uCar.z*P.z);
    vec3 dir=vec3(dot(uSun.xz,uCar.zw),uSun.y,dot(uSun.xz,vec2(-uCar.w,uCar.z)));
    float light=shadow(wp)*(1.-uTunnel)*smoothstep(-.55,.51,-dir.z+.64*abs(dir.x));
    vec3 tint=C;
    if(C.r>C.g*1.26){
      tint=mix(C,vec3(.95,.246,.069),step(.5,carStyle));
      tint=mix(tint,vec3(.87,.667,.394),step(1.5,carStyle));
    }
    // Webbing, double welt, angled tricolour badge and perforations.
    vec3 g=vec3(abs(handPos.x),handPos.yz);
    vec2 p=vec2(g.x-.193+.21*g.y,g.y);
    float upper=smoothstep(.026,.051,g.z);
    vec3 scarlet=mix(vec3(.982,.226,.085),vec3(.87,.608,.27),step(1.5,carStyle));
    vec2 cuff=vec2(p.x+.002,p.y+.048-.155*p.x);
    float seam=abs(dot(g-vec3(.218,-.113,.105),vec3(.159,-.874,.46)));
    float tape=smoothstep(.087,.097,-g.y);
    tint=mix(tint,mix(scarlet,vec3(.90,.85,.74),smoothstep(.0023,.0036,seam)),(1.-smoothstep(.0047,.0057,seam))*tape);
    float seam2=abs(g.x-.177+.23*(g.y+.13)+.043*g.z);
    tint=mix(tint,scarlet,(1.-smoothstep(.002,.003,seam2))*smoothstep(.129,.162,-g.y));
    float edge=abs(abs(cuff.y)-.0195);
    float gauntlet=upper*(1.-smoothstep(.019,.021,abs(cuff.y)));
    tint=mix(tint,vec3(.064,.073,.084),gauntlet);
    tint=mix(tint,scarlet,(1.-smoothstep(.001,.0021,edge))*upper);
    vec2 mark=vec2(p.x-.34*p.y-.004,p.y+.004+.11*p.x);
    float badge=(1.-smoothstep(.005,.0065,abs(mark.y)))*(1.-smoothstep(.014,.015,abs(mark.x)))*smoothstep(.064,.074,g.z);
    float cuts=smoothstep(.06,.209,fract(103.*mark.x+.5));
    tint=mix(tint,mix(vec3(.955,.266,.044),vec3(.993,.95,.755),smoothstep(-.012,.012,mark.x)),badge*cuts);
    float jacquard=texture2D(grain,g.xy*8.+g.zz*4.2).r-.5;
    float grainY=texture2D(grain,UV*vec2(.91,.711)).r-.5+.36*jacquard;
    float pores=1.-smoothstep(.10,.311,length(fract((g.xy+g.zz*.43)*254.)-.5));
    float rim=pow(sat(1.-abs(dot(n,D))),3.);
    float spec=pow(sat(dot(reflect(D,n),dir)),13.);
    col=tint*(.77+.37*grainY-.099*pores+.32*sat(n.y)+vec3(1.,.74,.52)*light*sat(dot(n,dir)));
    col+=(.056+.117*light)*rim+vec3(1.,.76,.58)*spec*.19*light;
    col*=1.-.33*uTunnel;
    col*=1.-uClimate.z*.465;
    col+=vec3(.073,.080,.095)*pow(sat(.55+.43*n.y+.22*n.z),3.)*(1.-uClimate.z*.65);`,{},sleeveVertex,{pilotY,carStyle:spec,...joints});
  suit.fragmentShader='varying vec3 handPos;uniform float pilotY,carStyle;\n'+suit.fragmentShader;
  let group=new T.Group();wheel.add(group);
  g.mesh(suit,group);trim.mesh(suit,group);
  group.reach=reach;
  return group;
}
