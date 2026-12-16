// Vela S uses the long aqua ribbon. R switches to a staged race tachometer,
// live throttle/brake traces and larger upshift indicators.
function digitalClocks(g,c){
  let racing=c.spec===1;
  g.textBaseline='alphabetic';
  let line=racing?'#ff5739':'#72f6d9',soft=racing?'#633132':'#184c52';
  let redline=c.rpm>7110;
  let grad=g.createLinearGradient(0,0,0,224);
  grad.addColorStop(0,racing?'#321d22':'#192931');grad.addColorStop(.66,'#05090f');
  grad.addColorStop(1,'#0b131b');g.fillStyle=grad;g.fillRect(0,0,640,240);
  const text=(x,y,t,size,color,weight=700,ital=false)=>{
    g.fillStyle=color;g.font=(ital?'italic ':'')+weight+' '+size+'px "Segoe UI",Arial';
    g.textAlign='center';g.fillText(String(t),x,y);
  };
  for(let side of [-1,1]){
    let x=320+side*200;
    let value=side>0?c.gas:+!!c.brake;
    let color=side>0?line:'#ff5944';
    g.lineWidth=3;
    for(let i=0;i<8;i++){
      let X=x+side*(11-.194*(i-4)**2)*3;
      g.fillStyle=value*8>i?color:soft;
      g.fillRect(X-10,179-11*i,19,7);
    }
    g.strokeStyle=soft;g.beginPath();
    g.moveTo(320+side*83,108);g.lineTo(320+side*91,181);g.lineTo(320+side*158,181);g.stroke();
  }
  let n=racing?24:36;
  for(let i=0;i<n;i++){
    let p=(i+.5)/n,u=p*2-1,step=242/n;
    let x=199+i*step;
    let y=61+u*u*20;
    let shade=p<.74?line:p<.872?'#ffaf27':'#ff453b';
    if(redline)shade='#ff4436';
    g.fillStyle=p<c.rpm/8000?shade:soft;
    let h=11+(racing?8:3)*p;
    g.beginPath();g.moveTo(x,y+h);g.lineTo(x+4,y);g.lineTo(x+step+2,y);g.lineTo(x+step-2,y+h);g.fill();
  }
  if(redline){
    g.fillStyle='#ff372d';g.fillRect(260,184,120,30);
    text(320,206,'SHIFT',21,'#fffdeb',850,true);
  }else text(320,204,c.air>.1?'AIR   '+c.air.toFixed(1)+' s':racing?'VELA   •   R':'VELA   /   S',15,racing?'#ff7c64':'#66848b',700,true);
  let speed=round(c.speed*3.6),rev=c.vx*sin(c.h)-c.vz*cos(c.h)<-.4;
  text(320,151,speed,speed>99?72:85,cream,800,true);
  text(320,175,'KM/H',18,'#abc2cb');
  text(205,148,rev?'R':c.gear,54,racing?'#fff1df':'#ffba51',800,true);
  text(204,173,manual?'MAN':'AUTO',16,line);
  text(445,141,round(c.rpm),29,redline?'#ff5841':'#f2fffa',800,true);
  text(444,168,'RPM',17,'#a8b6c3');
}
function dialFrame(b,material){
  // A trim bezel around the instrument cluster, following the hood.
  for(let side of [-1,1]){
    let a=V(.094*side,-.147,-.716),p=V(.209*side,-.181,-.715);
    b.beam(a,p,.0021,material,6);b.beam(p,V(.218*side,-.293,-.71),.002,material,6);
  }
}
