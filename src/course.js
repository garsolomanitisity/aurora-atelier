'use strict';
// Small, lightweight objects only. Static guard rails and buildings use the
// permanent obstacle grid. Loose items keep momentum after first contact.
let courseItems=[],courseGroups=[],courseStamp=1,activeObjects=0,boxesDown=0;
const parkKit=[
 {type:'cone',m:.005,r:.22,height:.68,k:.51},
 {type:'crate',m:.038,r:.52,height:1.1,k:.26},
 {type:'tire',m:.022,r:.41,height:.33,k:.57},
 {type:'panel',m:.038/6,r:.462,height:.064,k:.33}
];
function resetCourse(){
  for(let a of courseItems){
    Object.assign(a,{x:a.home.x,z:a.home.z,y:a.home.y+a.height*.5,
       pitch:0,roll:0,h:a.home.h,vx:0,vy:0,vz:0,rx:0,ry:0,rz:0,
       floor:a.home.y,hidden:a.id===3,active:false,hit:false,timer:0,cool:0});
  }
  activeObjects=0;boxesDown=0;courseStamp++;
}
function makeCourse(){
  courseItems.length=0;
  function add(id,u,v,h=0){
    let p=runway(u,v);p.h+=h;p.y=deckHeight(p.x,p.z);
    courseItems.push({...parkKit[id],id,home:p});
  }
  for(let j of flights)for(let s of [-1,1]){
    for(let k=0;k<4;k++)add(0,j.u+s*(j===flights[1]&&s<0?6.49:4.93-.26*k),j.v-(23+5*k)*j.sign);
    for(let k=0;k<3;k++)add(0,j.u+s*6.26,j.v+(43+20*k)*j.sign);
  }
  for(let s of [-1,1]){
    for(let i=0;i<9;i++){
      let a=tau*i/9;
      add(0,-39+sin(a)*6.6,26*s+cos(a)*6.6);
    }
    for(let i=0;i<6;i++)add(2,-51+i*4,66*s,.43*i);
  }
  // A clear northbound lane beside the main jump. Each sealed balsa box
  // is a single rigid prop. Three successive gates reward clean alignment.
  for(let k=0;k<3;k++)for(let s of [-1,1])for(let j=0;j<2;j++){
    add(1,-16+.64*s,[-42,.4,56][k]+j*1.45,.146*s*(j-.5));
  }
  for(let v=-64;v<=65;v+=12)for(let s of [-1,1])add(0,-16+3.17*s,v===8?5:v===20?24:v);
  // Allocate a reusable set of six wooden faces per breakable box.
  for(let a of courseItems.filter(p=>p.id===1)){
    a.start=courseItems.length;
    for(let j=0;j<6;j++)courseItems.push({...parkKit[3],id:3,home:a.home});
  }
  resetCourse();
}
function splitBox(a,relative,nx,nz){
  a.hidden=true;a.active=false;activeObjects--;
  const seed=cos(13.1*a.start);
  const kick=min(9.31,relative*(.273+.046*seed)),spin=min(20.5,relative*(.564+.083*seed)),offset=.491;
  // Opposite faces get paired velocity changes. Their centres inherit the
  // momentum of the whole box. Ground contact and air drag act afterwards.
  for(let i=0;i<6;i++){
    const d=courseItems[a.start+i],s=i%2?1:-1,axis=i>>1;
    const x=s*(axis===0?nz:axis===1?nx:0),z=s*(axis===0?-nx:axis===1?nz:0);
    const y=axis===2?s:0;
    const lateral=(axis===0?.953:axis===1?-.482:.86)*s;
    const fore=s*(axis===1?.43:axis===2?.12:.08);
    const up=s*(axis===2?.49:axis===1?.345:-.19);
    const side=sin(a.start*17+axis*.86);
    Object.assign(d,{hidden:false,hit:true,active:true,cool:.285,timer:5.53,
      floor:a.floor,x:a.x+offset*x,z:a.z+offset*z,y:a.y+offset*y,
      pitch:axis===1?s*PI*.5:0,roll:axis===0?s*PI*.5:0,h:a.h,
      vx:a.vx+kick*(nx*fore+nz*lateral),vy:a.vy+kick*up,vz:a.vz+kick*(nz*fore-nx*lateral),
      rx:spin*s*(.679+.322*side),ry:spin*s*(.281-.433*side),rz:spin*s*(.52*side-.47)});
    activeObjects++;
  }
}
function hitProps(c){
  if(c.air&&c.clearance>2.5)return;
  const fx=sin(c.h),fz=-cos(c.h);
  // Contact points on the same bumper see the same incoming velocity.
  // Apply a single aggregate wrench so a symmetric row cannot steer the car.
  let fxSum=0,fzSum=0,moment=0,peak=0,kind=0,armX=0,armZ=0,normX=0,normZ=0,sum=0;
  for(let a of courseItems){
    if(a.hidden)continue;
    let dx=a.x-c.x,dz=a.z-c.z;
    if(!a.cool&&abs(dx)<3.2&&abs(dz)<3.2&&a.y+.5*a.height>c.y+.036&&a.y-.5*a.height<c.y+1.32){
      let u=clamp(dx*fx+dz*fz,-2.039,2.039),r=clamp(-dx*fz+dz*fx,-.726,.726);
      const px=fx*u-fz*r,pz=fz*u+fx*r;
      let x=dx-px,z=dz-pz,d=hypot(x,z);
      if(d<.211+a.r){
        let nx=x/max(d,.001),nz=z/max(d,.001);
        const sx=c.vx-a.vx,sz=c.vz-a.vz;
        const arm=px*nz-pz*nx,omega=c.w+c.twist,inv=c.guard?1/1.89:1/2.07;
        let relative=sx*nx+sz*nz+arm*omega;
        if(relative>.43){
          const mass=bodyMass(c),bounce=a.id===1?.035:a.id===2?.27:.132;
          const gain=(1+bounce)*relative/((1+arm*arm*inv)/mass+1/a.m);
          fxSum-=gain*nx/mass;fzSum-=gain*nz/mass;
          moment-=gain*arm*inv/mass;
          a.vx+=gain*nx/a.m;a.vz+=gain*nz/a.m;
          // Trade a fraction of the normal impulse for a pop and spin.
          let t=a.id===0?.32:a.id===2?.21:a.id===3?.16:.245;
          a.vy=min(9.5,relative*.42,relative*t+.7);
          a.rx=clamp(relative*(nx*.78-nz*.26),-19,19);
          a.rz=clamp(relative*(nz*.76+nx*.26),-22,22);
          a.ry=clamp(arm*relative*.56,-13,13);
          a.h=atan2(nx,-nz);a.cool=.16;a.timer=6.8;
          if(!a.active)activeObjects++;
          if(a.id===1&&!a.hit)boxesDown++;
          a.active=a.hit=true;
          if(a.id===1&&relative>11.35)splitBox(a,relative,nx,nz);
          if(relative>3.2&&a.id!==3){
            let strength=min(11.5,1.64+relative*(a.id===0?.068:a.id===1?.255:.095));
            if(strength>peak){peak=strength;kind=a.type;}
            sum+=gain;armX+=gain*dx;armZ+=gain*dz;
            normX-=gain*nx;normZ-=gain*nz;
          }
        }
      }
    }
  }
  if(fxSum||fzSum||moment){
    c.vx+=fxSum;c.vz+=fzSum;setYaw(c,c.w+c.twist+moment);
    if(sum)crashEvent(c,peak,kind,armX/sum,armZ/sum,normX/sum,normZ/sum);
  }
}
function moveItems(c,dt){
  if(!activeObjects&&!inField(c.x,c.z,7))return;
  hitProps(c);
  if(typeof unit!=='undefined'&&closeToUnit(c))for(let m of unit.cars)if(m.speed>.1)hitProps(m);
  if(!activeObjects)return;
  let dirty=false;
  for(let a of courseItems){
    if(!a.active)continue;
    dirty=true;
    a.cool=max(0,a.cool-dt);a.timer-=dt;
    if(a.id===3){
      const speed=hypot(a.vx,a.vz,a.vy);
      const drag=1/(1+dt*.039*speed*(.71+.29*abs(sin(a.pitch))));
      a.vx*=drag;a.vz*=drag;a.vy*=drag;
    }
    a.vy-=9.81*dt;
    a.x+=a.vx*dt;a.z+=a.vz*dt;a.y+=a.vy*dt;
    a.pitch+=dt*a.rx;a.h=angle(a.h+a.ry*dt);a.roll+=dt*a.rz;
    let moving=abs(a.vx)+abs(a.vz);
    if(moving>.05)a.floor=inField(a.x,a.z)?deckHeight(a.x,a.z):max(.015,surface(a.x,a.z));
    let extent=a.height*.5*abs(cos(a.pitch)*cos(a.roll))+a.r*(abs(sin(a.pitch))+.6*abs(sin(a.roll)));
    if(a.id===3)extent=a.height*.5*abs(cos(a.pitch)*cos(a.roll))+a.r*(abs(sin(a.pitch))+abs(cos(a.pitch)*sin(a.roll)));
    if(a.y<a.floor+extent){
      a.y=a.floor+extent;
      if(a.vy<0)a.vy=a.vy<-.98?-a.vy*a.k:0;
      const drag=exp(-dt*(a.id===2?2.27:4.81));
      a.vx*=drag;a.vz*=drag;a.rx*=drag;a.rz*=drag;a.ry*=drag;
      if(moving<3){
        const q=PI*.5;
        a.pitch=damp(a.pitch,a.id===0?PI*.5+round((a.pitch-PI*.5)/PI)*PI:a.id===3?round(a.pitch/PI)*PI:round(a.pitch/q)*q,7.5,dt);
        a.roll=damp(a.roll,round(a.roll/PI)*PI,9.5,dt);
      }
    }
    if(a.timer<=0||(moving<.08&&abs(a.vy)<.078&&abs(a.rx)+abs(a.rz)<.14)){
      a.active=false;activeObjects--;a.cool=0;a.vx=a.vz=a.vy=0;
    }
  }
  if(dirty)courseStamp++;
}
function snapshotItems(frame,last){
  if(last&&last.courseStamp===courseStamp&&last!==frame){
    frame.items=last.items;
  }else{
    let out=new Float32Array(courseItems.length*6),i=0;
    for(let p of courseItems){out[i++]=p.x;out[i++]=p.hidden?-999:p.y;out[i++]=p.z;out[i++]=p.pitch;out[i++]=p.h;out[i++]=p.roll;}
    frame.items=out;
  }
  frame.courseStamp=courseStamp;
}
function setupItems(){
  makeCourse();
  const m=shader('col=haze(lighting(C,n,shadow(P)),D,dist);',{},
    vertex.replace('modelMatrix*vec4(position','modelMatrix*instanceMatrix*vec4(position').replace('mat3(modelMatrix)*normal','mat3(modelMatrix*instanceMatrix)*normal'));
  for(let kind of parkKit){
    let batch=new Batch(),o={x:0,y:0,z:0,h:0};
    let half=kind.height/2,h=kind.height;
    const rubber=rgb(0x181921),red=rgb(0xff4815),cream=rgb(0xfcebd3);
    if(kind.type==='cone'){
      batch.box(o,.478,.074,.478,rubber,0,-half+.037);
      for(let [n,l,color] of [[.06,.32,red],[.32,.49,cream],[.49,.68,red]]){
        batch.beam(V(0,n-half,0),V(0,l-half,0),.184-n*.217,color,10,.184-l*.217);
      }
    }else if(kind.type==='crate'){
      batch.box(o,1.05,1.02,1.05,rgb(0xb37342));
      for(let s of [-1,1]){
        for(let j=-2;j<3;j++){
          batch.box(o,1.05,.182,.04,rgb(j%2?0xcc945d:0xd7a66e),0,j*.19,s*.518);
          batch.box(o,.04,.182,1.05,rgb(j%2?0xd19d61:0xc99152),s*.518,j*.19,0);
        }
        for(let d of [-1,1]){
          batch.box(o,.086,1.12,1.112,rubber,s*.393);
          batch.box(o,1.112,1.12,.086,rubber,0,0,d*.394);
          batch.box(o,.048,1.135,1.121,red,s*.393);
        }
        let p={...o,z:.542*s};
        batch.box(p,.62,.49,.012,rubber);
        for(let n=-1;n<=1;n++)
          batch.beam(V(n*.146-.062,-.136,.556*s),V(n*.146+.062,.136,.556*s),.064,n?cream:red,4);
      }
    }else if(kind.type==='panel'){
      for(let j=0;j<5;j++)batch.box(o,1.015,.055,.196,rgb(j%2?0xca8951:0xe2b578),0,0,(j-2)*.201);
      for(let s of [-1,1]){
        batch.box(o,.098,.067,1.025,rubber,.353*s,0,0);
        batch.box(o,.047,.071,1.03,red,.353*s,0,0);
      }
    }else{
      const ring=(r,y,i)=>V(cos(i*tau/18)*r,y,sin(i*tau/18)*r);
      for(let i=0;i<18;i++){
        for(let s of [-1,1]){
          batch.face(ring(.393,s*.159,i),ring(.393,s*.159,i+1),ring(.226,s*.159,i+1),ring(.226,s*.159,i),i%4?rubber:rgb(0x665f53),1,1,0,0,s>0);
          batch.face(ring(.415,s*.125,i),ring(.415,s*.125,i+1),ring(.393,s*.159,i+1),ring(.393,s*.159,i),rgb(0x48474a),1,1,0,0,s>0);
        }
        for(let r of [.415,.226])batch.face(ring(r,-.13,i),ring(r,-.13,i+1),ring(r,.13,i+1),ring(r,.13,i),rubber,1,1,0,0,r>.3);
      }
    }
    let items=courseItems.filter(i=>i.type===kind.type);
    let mesh=new T.InstancedMesh(batch.geo(),m,items.length);
    mesh.frustumCulled=false;mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);scene.add(mesh);
    courseGroups.push({mesh,items,indices:items.map(i=>courseItems.indexOf(i))});
  }
  const g=new T.PlaneGeometry(1,1);
  g.rotateX(-PI*.5);
  const mat=new T.ShaderMaterial({
    vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}',
    fragmentShader:'varying vec2 v;void main(){gl_FragColor=vec4(.041,.032,.033,.58*(1.-smoothstep(.09,.5,length(v-.5))));}',
    transparent:true,depthWrite:false
  });
  shadowItems=new T.InstancedMesh(g,mat,courseItems.length);
  shadowItems.frustumCulled=false;scene.add(shadowItems);
}
let shadowItems,drawnState=null;
const transformItem=new T.Object3D();
function drawItems(c){
  if(!shadowItems)return;
  const visible=inField(c.x,c.z,148);
  shadowItems.visible=visible;
  const overrides=replay?.items;
  let sig=overrides||courseStamp;
  for(let {mesh,items,indices} of courseGroups){
    mesh.visible=visible;
    if(!visible||sig===drawnState)continue;
    let count=0;
    for(let i=0;i<items.length;i++){
      let a=items[i],j=indices[i],k=6*j,m=transformItem;
      if(overrides?overrides[k+1]<-900:a.hidden){
        m.scale.setScalar(0);m.position.set(0,-999,0);m.updateMatrix();shadowItems.setMatrixAt(j,m.matrix);continue;
      }
      if(overrides){
        m.position.fromArray(overrides,k);
        m.rotation.set(overrides[k+3],-overrides[k+4],overrides[k+5],'YXZ');
      }else{
        m.position.set(a.x,a.y,a.z);m.rotation.set(a.pitch,-a.h,a.roll,'YXZ');
      }
      if(a.id===3){
        let axis=(i%6)>>1;
        m.scale.set(axis===0?1.022:axis===1?.622:.83,1,axis===0?.87:axis===1?1.04:.661);
      }else m.scale.setScalar(1);
      m.updateMatrix();mesh.setMatrixAt(count++,m.matrix);
      m.position.y=(overrides?surface(m.position.x,m.position.z):a.floor)+.022;
      m.rotation.set(0,0,0);m.scale.setScalar(a.r*(a.id===3?3.58:4.45));
      m.updateMatrix();shadowItems.setMatrixAt(j,m.matrix);
    }
    mesh.count=count;
    mesh.instanceMatrix.needsUpdate=true;
  }
  if(visible&&sig!==drawnState){shadowItems.instanceMatrix.needsUpdate=true;drawnState=sig;}
}
