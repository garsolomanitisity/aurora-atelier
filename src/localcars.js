'use strict';
// Due, a small three-door, and Lido, a long-roof family car. The wheels,
// lamps, glazing and body are rendered in one draw per visible vehicle.
const locals=[];
function commuterMesh(long){
  const paint=[-1,0,0],glass=[-2,0,0],tail=[-3,0,0],whiteLight=[-4,0,0];
  const alloy=rgb(0xc2c5c3),dark=rgb(0x1c2227),rubber=rgb(0x18191c),inset=rgb(0x0d1014);
  let b=new Batch(),ax=long?1.29:1.13,end=long?2.149:1.914,tall=long?1.45:1.505;
  // z, width, belt, shoulder, window sill, roof and roof width
  const profile=[
    [-end,.668,.693,.636,.67,.693,.614],
    [-end+.062,.751,.741,.702,.716,.741,.642],
    [-end+.25,.842,.812,.809,.78,.812,.694],
    [-ax,.877,.876,.881,.843,.876,.707],
    [-.914,.87,.897,.896,.889,.915,.726],
    [-.663,.862,.923,.92,.917,1.156,.687],
    [-.312,.856,.934,.928,.926,tall-.078,.644],
    [.05,.862,.939,.932,.936,tall,.626],
    [.632,.869,.96,.958,.952,tall-.014,.639],
    [ax-.102,.878,.994,.967,.971,tall-.057,.659],
    [end-.5,.86,1.012,.99,.978,tall-(long?.094:.182),.667],
    [end-.17,.816,.984,.94,.936,1.054,.694],
    [end-.064,.77,.974,.902,.916,.974,.702],
    [end,.685,.904,.874,.892,.904,.631]
  ];
  let stations=[...profile.map(x=>x[0])];
  for(let u of [-1,1])for(let i=-11;i<=11;i++)stations.push(u*ax+.358*sin(i*PI/22));
  for(let z of [-.82,-.694,-.39,-.22,.21,.296,ax+.074,end-.28])stations.push(z);
  stations.sort((a,b)=>a-b);
  stations=stations.filter((x,j)=>!j||x-stations[j-1]>.002);
  function row(z,side){
    let [,w,h,shoulder,g,r,rw]=section(z,profile);
    let dz=abs(abs(z)-ax),low=dz<.358?.32+sqrt(.358**2-dz**2):.158;
    let belt=g-.026,roof=max(r,belt);
    return [[0,roof+.017],[rw*.735,roof+.004],[rw*.958,roof-.013],[rw,roof-.041],
      [w*.92,belt],[w*.978,shoulder-.052],[w,shoulder-.092],[w*.991,mix(low,shoulder-.1,.73)],
      [w*.984,low+.052],[w*.971,low],[.586,low],[0,.165]].map(([x,y])=>V(side*x,y,z));
  }
  for(let sign of [-1,1]){
    for(let j=0;j<11;j++){
      let prev=-1;
      for(let i=0;i<stations.length-1;i++){
        let z1=stations[i],z2=stations[i+1],z=(z1+z2)*.5;
        let windowPane=j<2&&(z>-.82&&z<-.22||z>ax+.074&&z<end-.17)
          ||j===3&&z>-.663&&z<ax+.074&&!(z>.21&&z<.296);
        let col=windowPane?glass:j>8?inset:j===8?dark:paint;
        let A=row(z1,sign),B=row(z2,sign);
        if(prev!==col){b.vert(A[j],col);b.vert(A[j+1],col);}
        let k=b.p.length/3;
        b.vert(B[j],col);b.vert(B[j+1],col);
        if(sign===1)b.join(k-2,k,k+1,k-1);else b.join(k-1,k+1,k,k-2);
        prev=col;
      }
    }
    for(let side of [-1,1]){
      let z=side*end,r=row(z,sign);
      for(let i=0;i<11;i++){
        let k=b.p.length/3;
        b.vert(V(0,.49,z),paint);b.vert(r[i],paint);b.vert(r[i+1],paint);
        if(side*sign>0)b.i.push(k,k+2,k+1);else b.i.push(k,k+1,k+2);
      }
    }
    b.beam(V(sign*.782,.902,-.6),V(sign*.94,.984,-.626),.036,dark);
    b.box(origin,.169,.106,.146,paint,sign*.947,1.004,-.648);
    b.box(origin,.141,.076,.012,alloy,sign*.947,1.003,-.57);
    let cnt=long?2:1;
    for(let m=0;m<cnt;m++){
      let z=m?.855:.116;
      b.box(origin,.026,.033,.163,alloy,sign*(m?.869:.856),.794,z);
      let a=m?.916:.259;
      b.beam(V(sign*.869,.876,a),V(sign*.855,.229,a-.025),.0054,dark,4);
    }
    b.beam(V(sign*.819,.913,-.665),V(sign*.807,.951,ax+.06),.012,alloy,4);
    if(long)b.beam(V(sign*.525,1.447,-.221),V(sign*.535,1.403,1.387),.022,dark);
    b.box(origin,.355,.123,.083,dark,sign*.489,.568,-end-.004);
    b.box(origin,.295,.068,.067,rgb(0x999a91),sign*.49,.573,-end-.036);
    b.box(origin,.313,.021,.015,whiteLight,sign*.492,.597,-end-.073);
    for(let k=0;k<2;k++)
      b.beam(V(sign*(.399+k*.14),.558,-end-.066),V(sign*(.399+k*.14),.558,-end-.084),.027,whiteLight,10,.011);
    b.box(origin,.257,.112,.078,tail,sign*.568,.806,end+.005);
    b.box(origin,.149,.036,.017,alloy,sign*.515,.793,end+.047);
    b.box(origin,.33,.043,.042,tail,sign*.523,.876,end+.021);
    b.box(origin,.157,.027,.05,rgb(0xc3241c),sign*.537,.317,end+.023);
    b.beam(V(sign*.712,.721,end-.05),V(sign*.814,.771,end-.191),.043,tail);
    b.beam(V(sign*.543,.223,end-.065),V(sign*.543,.223,end+.055),.061,alloy,10);
    b.beam(V(sign*.543,.223,end+.051),V(sign*.543,.223,end+.064),.05,inset,10);
  }
  for(let z of [-end,end]){
    let s=Math.sign(z);
    b.box(origin,1.372,.134,.125,dark,0,.225,z);
    b.box(origin,1.299,.023,.018,alloy,0,.306,z+s*.066);
    b.box(origin,.457,.115,.038,rgb(0xdddcd5),0,s<0?.397:.527,z+s*.058);
    let plate=(x,y)=>V(s*x,(s<0?.397:.527)+y,z+s*.09);
    b.face(plate(-.223,-.055),plate(.223,-.055),plate(.223,.055),plate(-.223,.055),[-5,0,0]);
    b.box(origin,.063,.06,.053,alloy,0,s<0?.585:.804,z+s*.038);
  }
  b.box(origin,.884,.145,.064,inset,0,.38,-end-.008);
  b.box(origin,.547,.134,.076,dark,0,.566,-end-.006);
  for(let j=0;j<3;j++)b.box(origin,.508,.008,.034,alloy,0,.522+.044*j,-end-.034);
  b.box(origin,.427,.028,.074,tail,0,tall-.097,ax-.01);
  b.box(origin,1.335,.045,.023,dark,0,.764,end+.014);
  b.box(origin,1.318,.008,.024,alloy,0,.776,end+.019);
  for(let side of [-1,1]){
    b.box(origin,.011,.349,.014,dark,side*.564,.573,end+.009);
    b.box(origin,.285,.017,.044,whiteLight,side*.538,.843,end+.035);
    b.box(origin,.312,.017,.048,tail,side*.537,.844,end+.054);
    b.beam(V(side*.593,.912,end-.016),V(side*.654,1.334,end-.465),.019,dark,4);
  }
  b.box(origin,1.129,.013,.011,dark,0,.392,end+.004);
  b.box(origin,.369,.014,.037,dark,0,.693,end+.028);
  b.box(origin,1.33,.036,.176,paint,0,tall-.072,ax+.022);
  b.beam(V(.076,1.014,end-.095),V(-.396,1.105,end-.157),.014,dark,5);
  let wheelsAt=b.p.length/3;
  for(let x of [-1,1])for(let z of [-ax,ax]){
    let at=(r,i=0,j=0)=>V(r*x,.316+i,z+j);
    b.beam(at(.625),at(.846),.316,rubber,20);
    for(let i=0;i<20;i++){
      let a=i*tau/20,c=(i+1)*tau/20;
      let rim=(r,R,t)=>at(r,R*cos(t),R*sin(t));
      b.face(rim(.846,.316,a),rim(.846,.316,c),rim(.859,.269,c),rim(.859,.269,a),rubber);
      b.face(rim(.859,.269,a),rim(.859,.269,c),rim(.859,.214,c),rim(.859,.214,a),rubber);
      b.face(rim(.86,.215,a),rim(.86,.215,c),rim(.86,.195,c),rim(.86,.195,a),alloy);
      b.face(rim(.856,.201,a),rim(.856,.201,c),rim(.856,.001,c),rim(.856,.001,a),dark);
      if(i%2===0)b.face(rim(.864,.039,a-.3),rim(.864,.039,a+.3),rim(.866,.202,c-.13),rim(.866,.202,a+.056),alloy);
    }
    b.beam(at(.861),at(.869),.05,alloy,9,.012);
  }
  let g=b.geo();
  let w=g.attributes.uv;
  for(let i=wheelsAt;i<w.count;i++)w.setXY(i,Math.sign(g.attributes.position.getZ(i))*ax,2);
  return g;
}

function initLocalCars(){
  const families=[commuterMesh(false),commuterMesh(true)];
  const team=!window.runQA||options.team!=='0'?fleetBody(model,+((window.runQA&&options.cell)||.077),window.runQA?+(options.qem??2):2):null;
  let upper=vertex.replace('void main(){','uniform vec2 rotationWheel; uniform vec4 travel; varying vec3 coach;uniform vec3 dentL,dentR; varying float crushed; void main(){').replace(
    'vec4 p=modelMatrix*vec4(position,1.);',
    `vec3 local=position;
     coach=position;
     crushed=0.;
     mat2 rot=mat2(1.,0.,0.,1.);
     if(uv.y>1.5){
       if(abs(uv.y-3.)>.1)rot=mat2(rotationWheel.x,-rotationWheel.y,rotationWheel.y,rotationWheel.x);
       vec2 axis=vec2(abs(uv.x)>1.35?.346:.316,uv.x);
       local.yz=rot*(local.yz-axis)+axis;
       vec2 offset=uv.x<0.?travel.xy:travel.zw;
       local.y+=position.x>0.?offset.y:offset.x;
     }else if(dot(dentL+dentR,vec3(1.))>.001){
       vec3 dents=mix(dentL,dentR,smoothstep(-.58,.58,position.x));
       float corner=mix(dents.x,dents.z,step(0.,position.z))*smoothstep(1.06,1.957,abs(position.z));
       float door=dents.y*smoothstep(.61,.86,abs(position.x))*(1.-smoothstep(.62,1.41,abs(position.z)));
       float fold=.031*sin(position.x*11.2+position.y*19.+position.z*14.6);
       crushed=(door+corner)*(1.-smoothstep(.71,1.31,position.y));
       local.z-=sign(position.z)*corner*(.219+fold)*(1.-smoothstep(.73,1.3,position.y));
       local.x-=sign(position.x)*(.058*corner+.154*door)*(1.-smoothstep(.71,1.3,position.y));
       local.y+=crushed*(fold+.051+.044*cos(position.y*8.6));
     }
     vec4 p=modelMatrix*vec4(local,1.);`
  ).replace('N=mat3(modelMatrix)*normal','N=mat3(modelMatrix)*vec3(normal.x,rot*normal.yz)');
  // Keep the everyday traffic program small. A separate variant for the
  // three stunt cars works across their two detail levels in one draw.
  const squadVertex='attribute vec4 leftKey,rightKey,crossKey;\n'+
    upper.slice(0,upper.indexOf('vec3 dents=mix('))+
    `float s=step(0.,position.z);
       vec4 key=leftKey*mix(dentL.x,dentL.z,s)+rightKey*mix(dentR.x,dentR.z,s)+crossKey*mix(dentL.y,dentR.y,step(0.,position.x));
       local+=key.xyz*.508;
       crushed=clamp(key.w,0.,1.);
     }
     `+upper.slice(upper.indexOf('vec4 p=modelMatrix*vec4(local,1.);'));
  let body=`
    if(dot(n,D)>0.)n=-n;
    float shade=shadow(P+n*.072)*(1.-uTunnel);
    if(C.r<-.5){
      vec3 r=reflect(D,n);
      vec3 env=mix(vec3(.155,.17,.21),sky(r),smoothstep(-.19,.22,r.y));
      env=mix(env,vec3(.18,.17,.14),uTunnel*.82);
      float f=pow(1.-sat(dot(-D,n)),3.);
      float spot=pow(sat(dot(r,uSun)),176.)*shade*directLight();
      env*=1.-.41*uClimate.z;
      float strip=sin(r.x*4.+r.z*3.)*.087+sin(r.x*11.-r.z*9.)*.069;
      env*=.58+.42*smoothstep(strip-.104,strip+.02,r.y);
      if(C.r>-1.5){
        vec3 tint=uPaint;
        if(team>.5){
          float stripe=smoothstep(.013,.022,abs(coach.x))*(1.-smoothstep(.146,.172,abs(coach.x)));
          float edge=1.-smoothstep(.03,.054,abs(coach.y-.255));
          float amount=max(stripe*smoothstep(.46,.73,coach.y),edge*(1.-smoothstep(.9,1.09,abs(coach.z))));
          tint=mix(tint,vec3(.038,.042,.075),amount);
          float x=abs(coach.x),z=coach.z,y=coach.y;
          float dy=y-(.806+.072*z+.012*z*z);
          if(x>.481){
            float edge=min(min(z+.749-1.41*dy,.848-z-.967*dy),min(dy,1.195-y-.205*sq(z-.176)));
            if(edge>-.02){
              float post=smoothstep(.007,.021,abs(z-.297+.14*dy));
              tint=mix(vec3(.019,.026,.038),vec3(.024,.045,.079),smoothstep(.0,.018,edge)*post);
            }
            if(z>.275&&z<1.04&&y>.16&&y<.69){
              float h=y-.205;
              float intake=min(min(z-.325-.34*(.427-h),.895-z-.22*h),min(h,.43-h-.22*sq(z-.625)));
              tint=mix(tint,vec3(.016,.018,.027),smoothstep(-.01,.013,intake));
            }
            if(x>.799&&y<.736){
              float gap=min(abs(z+.778),abs(z-.301-.054*(y-.28)));
              tint*=.35+.65*smoothstep(.002,.012,gap);
              vec2 uv=vec2((z+.196)*-sign(coach.x)/.52+.5,(y-.482)/.393+.5);
              if(min(min(uv.x,uv.y),min(1.-uv.x,1.-uv.y))>0.){
                vec4 decal=texture2D(badgeMap,vec2(.01+.98*uv.x,(3.-team+.016+.968*uv.y)/3.),-.7);
                tint=mix(tint,decal.rgb,decal.a);
              }
            }
          }
        }
        col=lighting(tint,n,shade)*.77+env*(.164+.613*f)+vec3(1.2,.89,.5)*spot;
        col+=vec3(.139,.151,.189)*pow(sat(1.-abs(r.y-.23)),8.);
        if(team>.5&&abs(coach.x)>.50){
          float y=coach.y,z=coach.z,h=y-(.806+.072*z+.012*z*z);
          float edge=min(min(z+.749-1.41*h,.848-z-.967*h),min(h,1.195-y-.205*sq(z-.176)));
          if(edge>-.02)col=mix(vec3(.017,.026,.041),
            vec3(.037,.046,.082)+env*(.39+.61*f)+spot*.93,
            smoothstep(.003,.016,edge)*smoothstep(.009,.019,abs(z-.297+.14*h)));
        }
      }
      else if(C.r>-2.5)col=vec3(.037,.051,.064)+env*(.203+.61*f)+vec3(.71,.54,.41)*spot;
      else if(C.r>-3.5)col=vec3(.69,.063,.021)+vec3(.63,.31,.13)*uBrake;
      else if(C.r>-4.5)col=team>.5&&coach.z>0.?vec3(1.38,.072,.015):vec3(1.35,1.31,1.15);
      else col=texture2D(carplate,UV).rgb*.946;
    }else{
      col=lighting(C,n,shade);
      if(UV.y>3.7&&team>.5){
        vec3 r=reflect(D,n);
        float m=pow(max(0.,1.-abs(r.y-.235)),8.);
        col=col*.74+sky(r)*.141+m*vec3(.29,.254,.23)*(.89-.57*uClimate.z);
      }
    }
    if(crushed>.05){
      float chip=smoothstep(.64,.74,texture2D(grain,vec2(coach.x*.34+coach.z*.26,coach.y*1.1)).r);
      col=mix(col*(1.-.32*crushed),vec3(.36,.352,.33),chip*crushed);
    }
    col=haze(col,D,dist);
  `;

  let shadeGeo=new T.PlaneGeometry(3.63,6.31);
  shadeGeo.rotateX(-PI/2);
  let shade=new T.ShaderMaterial({
    transparent:true,depthWrite:false,side:T.DoubleSide,
    polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1,
    vertexShader:'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`varying vec2 u;void main(){
      vec2 p=(u-.5)*vec2(3.63,6.31);
      float d=length(max(abs(p)-vec2(.665,1.47),vec2(0.)));
      float opacity=.68*(1.-smoothstep(.055,.917,d));
      gl_FragColor=vec4(.023,.018,.022,opacity);
    }`
  });
  const enableClose=!window.runQA||(options.close===undefined?options.qem===undefined:options.close!=='0');
  const detail=team&&enableClose?teamClose(model):null;
  const teamMarks=teamPlate();
  const tags=['TR 493 RO','VA 813 CE','FE 160 LM','LE 222 SO'].map(paintPlate);
  for(let i=0;i<31;i++){
    let brake=U(0),dentL=U(V()),dentR=U(V()),wheel=U(new T.Vector2(1,0));
    let travel=U(new T.Vector4());
    let material=shader(body,{},team&&i>=28?squadVertex:upper,{dentL,dentR,travel,team:U(team&&i>=28?i-27:0),badgeMap:teamMarks,carplate:tags[i%4],uBrake:brake,rotationWheel:wheel,uPaint:U(V(...rgb(localCoat(i))))});
    material.fragmentShader='uniform float team;uniform sampler2D badgeMap;varying float crushed;varying vec3 coach;\n'+material.fragmentShader;
    let car=new T.Mesh(team&&i>=28?team:families[i%2],material),contact=new T.Mesh(shadeGeo,shade);
    contact.position.y=.036;contact.scale.z=i%2?1:.91;
    contact.renderOrder=3;car.add(contact);scene.add(car);car.visible=false;
    locals.push({car,brake,wheel,dentL,dentR,travel,team,detail});
  }
  density=clamp(readSave('traffic',1)|0,0,2);
  seedTraffic();
}
function drawLocals(c,frames=traffic){
  let range=min(275,presets[quality].range*.67)**2;
  for(let i=0;i<locals.length;i++){
    let {car,brake,wheel,dentL,dentR,travel}=locals[i];
    let v=i<28?frames[i]:activeUnit(player)?(replay?replay.stunt:unit.views)[i-28]:null;
    if(!v||mode||(v.x-c.x)**2+(v.z-c.z)**2>range){car.visible=false;continue;}
    car.visible=true;
    car.position.set(v.x+cos(v.h)*(v.side||0),v.y+.009+(v.lift||0),v.z+sin(v.h)*(v.side||0));
    if(i>=28&&locals[i].detail){
      const {team,detail}=locals[i];
      // Hysteresis avoids changing representation at a single threshold.
      const dist=car.position.distanceToSquared(camera.position);
      const reach=(car.geometry===detail?9.46:8.1)/Math.tan(camera.fov*PI/360);
      car.geometry=quality&&dist<reach*reach?detail:team;
    }
    car.rotation.set(v.pitch,-v.h,v.bank,'YXZ');
    travel.value.set(v.w0||0,v.w1||0,v.w2||0,v.w3||0);
    dentL.value.set(v.lf,v.ls,v.lr);
    dentR.value.set(v.rf,v.rs,v.rr);
    brake.value=v.brake;wheel.value.set(cos(v.spin),sin(v.spin));
  }
}
