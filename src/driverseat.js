'use strict';
// Only the nose and the tops of both wings are visible from inside the car.
// Build their index ranges once. Use the original paint, shading, decal,
// normals, shape keys and driver depth buffer. The near-projection trim
// and windscreen are subsequently drawn in front of these world surfaces.
let seatHeight=clamp(readSave('seat',0)|0,-2,2);
let passengerPage=clamp(readSave('passenger',0)|0,0,2);
const readoutNames=['Navigation','Dynamics','Impact'];
function seatControl(code){
  if(code==='End'){
    passengerPage=wrap(passengerPage+1,3);save('passenger',passengerPage);
    if(cabin)cabin.nav.last=-1;
    say(readoutNames[passengerPage]+'   /   End   Next screen',1.43);
  }else{
    seatHeight=clamp(seatHeight+(code==='PageUp'?1:-1),-2,2);
    save('seat',seatHeight);
    say('Seat   /   '+['Low','−1','Standard','+1','High'][2+seatHeight],1.24);
  }
}
function extractFront(m){
  const root=new T.Group();
  root.matrixAutoUpdate=false;root.visible=false;
  root.name='Driver sight line';
  for(let o of m.body.children){
    if(!o.isMesh||o===m.service||o.material.userData.part===-2)continue;
    const base=o.geometry,idx=base.index?.array,p=base.attributes.position;
    if(!idx)continue;
    const tris=[];
    const front=i=>p.getZ(i)<-.967&&p.getY(i)>.452;
    for(let i=0;i<idx.length;i+=3){
      let x=idx[i],y=idx[i+1],z=idx[i+2];
      if(front(x)||front(y)||front(z))tris.push(x,y,z);
    }
    if(!tris.length)continue;
    const g=new T.BufferGeometry();
    for(let k in base.attributes)g.setAttribute(k,base.attributes[k]);
    g.setIndex(tris);g.boundingSphere=base.boundingSphere;
    let cover=new T.Mesh(g,o.material);
    root.add(cover);
  }
  scene.add(root);
  return root;
}
function sightLine(){
  if(!driverView||(window.runQA&&options.bonnet==='0'))return null;
  let nose=model.frontClip??=extractFront(model);
  model.body.updateWorldMatrix(true,false);
  nose.matrix.copy(model.body.matrixWorld);
  nose.matrixWorldNeedsUpdate=true;
  nose.visible=true;
  return nose;
}

function paintInstrument(nav,c){
  const g=nav.g;
  const text=(s,x,y,size,color='#f1f1ee',align='left',weight=750)=>{
    g.fillStyle=color;g.font=weight+' '+size+'px "Segoe UI",Arial';g.textAlign=align;
    g.fillText(s,x,y);
  };
  const white='#f6f4ed',cyan='#7af4d4',dim='#8299a8',hot='#ff6943',dark='#152832';
  const bar=(x,y,w,h,col,r=4)=>{
    g.fillStyle=col;g.beginPath();g.roundRect(x,y,w,h,r);g.fill();
  };
  g.save();
  g.textBaseline='alphabetic';
  if(passengerPage===1){
    text('TRAVEL   /   MM',18,33,22,cyan);
    text('BRAKES   /   kJ',304,33,22,cyan);
    for(let i=0;i<4;i++){
      const d=Math.round(c.wheelsY[i]*1000),y=50+i*43;
      text(['FL','FR','RL','RR'][i],18,y+23,23,dim);
      bar(57,y+6,136,15,dark);
      const px=clamp(d/116,-1,1)*65;
      bar(125+min(px,0),y+6,abs(px)+2,15,d>72?hot:d<0?'#70a6d6':cyan);
      bar(125,y,2,27,white,0);
      text((d>0?'+':'')+d,270,y+23,25,white,'right');
    }
    for(let i=0;i<2;i++){
      const w=i?c.rotorRear:c.rotorFront,y=50+i*53;
      text(i?'R':'F',303,y+22,21,dim);
      text(round(w),495,y+23,28,white,'right');
      bar(304,y+29,192,8,dark);
      bar(304,y+29,max(2,192*clamp(w/1500)),8,w>915?hot:cyan);
    }
    text(c.air?'AIR   '+c.clearance.toFixed(1)+' m':(c.ax/9.81).toFixed(2)+' g',305,198,33,c.air?'#98c3ff':white);
  }else{
    // Six independent zones. This panel is driven by the same permanent
    // loads as panel repair and steering, never by the garage preview.
    const d=c.dents,bits=c.damageMask||0;
    text('BODY   /   06',20,33,21,cyan);
    for(let j=0;j<6;j++){
      const s=j%2?1:-1,row=floor(j/2),y=45+row*55;
      const v=d[j],color=v>.65?hot:v>.185?'#ffbf69':cyan;
      const x=122+s*23;
      bar(x-20,y,40,48,v>.02?color:'#235354',row===1?5:11);
      bar(x-12,y+6,24,35,v>.02?'#07202d44':'#376b71',5);
      text(round(v*100)+'%',s<0?70:174,y+32,21,color,s<0?'right':'left');
    }
    const n=bits.toString(2).split('1').length-1;
    text('MOUNTS',266,33,21,dim);
    text(n?n+'  LOST':'INTACT',266,82,36,n?hot:white);
    text('LAST CONTACT',266,131,20,dim);
    const kind=c.strike?.kind;
    text(kind?kind.toUpperCase():'CLEAR',266,177,34,kind?'#ffbe68':cyan);
    if(kind)text('K    REPAIR',266,207,19,dim);
  }
  g.restore();nav.atlas.needsUpdate=true;
}
