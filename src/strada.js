'use strict';
// Cockpit. The entire wheel, pedals readout, ambient strips and shift-light
// assembly fit in three small dynamic uniforms. No extra scene reflection.
function columnParts(paddles,spokes,world,wheel,style){
  const silver=rgb(0xb3babf),nickel=rgb(0x727982),ink=rgb(0x10131a),slate=rgb(0x292c32),black=rgb(0x090a0f);
  const led=new Batch(),rimLed=new Batch(),signals=U(new T.Vector4());
  const lit=new T.ShaderMaterial({
    uniforms:{signals,style,weather:atmosphere},
    vertexShader:'attribute vec3 tint;varying vec3 data;void main(){data=tint;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`
     uniform vec4 signals,weather;uniform float style;varying vec3 data;
     void main(){
       vec3 trim=style>1.5?vec3(1.,.62,.225):(style>.5?vec3(1.,.203,.074):vec3(.12,.86,.79));
       float dark=weather.z;
       vec3 col;
       if(data.r<0.){col=trim*(data.g+dark*.062);}
       else if(data.r<1.){
         float x=data.r;
         vec3 lamp=x<.52?vec3(.16,1.,.723):x<.76?vec3(1.25,.681,.044):vec3(1.,.066,.056);
         if(signals.x>.914)lamp=vec3(1.,.114,.044);
         float activate=smoothstep(x-.021,x+.015,(signals.x-.345)*1.78);
         col=mix(vec3(.052,.061,.072)+lamp*.071,lamp,activate);
       }else{
         float on=data.r<1.5?signals.y:data.r<2.5?signals.z:signals.w;
         col=mix(vec3(.066,.08,.092),data.r<1.5?vec3(.934,.164,.112):vec3(.319,.961,.852),on);
       }
       gl_FragColor=vec4(col,1.);
     }`,side:T.DoubleSide
  });
  let fixed=new Batch();
  for(let side of [-1,1]){
    // Carbon paddle, machined chamfer and a recessed +/- badge.
    const pad=(u,v,h=0)=>{
      let x=.103+.038*u+.006*v+.006*sin(v*PI);
      return V(x*side,-.067+.164*v,-.047+.014*(1-u)+.006*sin(v*PI)+h);
    };
    loftPanel(paddles,(u,v)=>pad(u,v),3,10,slate);
    for(let u of [0,1]){
      loftPanel(paddles,(s,v)=>pad(u,s,-.009*v),10,1,nickel);
      loftPanel(paddles,(s,v)=>pad(mix(u,.5,v*.158),s,.0007),10,1,silver);
    }
    for(let v of [0,1]){
      loftPanel(paddles,(s,u)=>pad(s,v,-.009*u),4,1,black);
      loftPanel(paddles,(s,u)=>pad(s,mix(v,.5,u*.037),.0007),4,1,silver);
    }
    loftPanel(paddles,(u,v)=>pad(.18+.64*u,.801+.116*v,.001),2,2,black);
    loftPanel(paddles,(u,v)=>pad(.282+.436*u,.846+.021*v,.002),2,1,silver);
    if(side===1)loftPanel(paddles,(u,v)=>pad(.46+.074*u,.817+.085*v,.003),1,1,silver);
    for(let i=0;i<3;i++)loftPanel(paddles,(u,v)=>pad(.211+u*.58,.61+i*.05+.018*v,.0011),1,1,ink);

    // A tapered spoke. The instrument pods sit on carbon, with a floating
    // rim of satin aluminium and toggle backlights.
    const spoke=(u,v,z=0)=>{
      let x=mix(.046,.18,u);
      let y=mix(-.061,-.027,u)+(.088-.023*u)*v-.007*sin(PI*u);
      return V(x*side,y,.021-.019*u+.005*sin(u*PI)+z);
    };
    loftPanel(spokes,(u,v)=>spoke(u,v),12,3,slate);
    for(let a of [0,1]){
      loftPanel(spokes,(u,v)=>spoke(u,a,-.028*v),10,1,ink);
      loftPanel(spokes,(u,v)=>spoke(u,mix(a,.5,.143*v),.0017),10,1,nickel);
      loftPanel(spokes,(u,v)=>spoke(u,mix(a,.5,.034*v),.002),10,1,silver);
    }
    spokes.box(origin,.073,.035,.012,ink,side*.118,.001,.018);
    for(let j=0;j<3;j++){
      let x=(.095+.023*j)*side;
      let accent=j===0?side===1?rgb(0xba3025):rgb(0x585d69):slate;
      const button=(a,r,h)=>V(x+.0091*r*Math.sign(cos(a))*pow(abs(cos(a)),.55),
        .002+.0108*r*Math.sign(sin(a))*pow(abs(sin(a)),.55),.024+h);
      for(let [r,R,d,D,c] of [[1.1,1,0,.0025,nickel],[1,.91,.0025,.004,ink],[.894,0,.004,.005,accent]]){
        loftPanel(spokes,(u,v)=>button(tau*u,mix(r,R,v),mix(d,D,v)),12,1,c);
      }
      if(j===0){
        for(let k=-1;k<=1;k++)
          spokes.beam(V(x+k*.0028-.0015,-.0003,.029),V(x+k*.0028+.0006,.0053,.029),.00069,silver,4);
      }else if(j===1){
        spokes.beam(V(x-.004,.001,.029),V(x+.004,.001,.029),.00091,silver,4);
        if(side>0)spokes.beam(V(x,-.003,.029),V(x,.005,.029),.00092,silver,4);
      }else{
        for(let k=-1;k<=1;k++)spokes.beam(V(x-.004,.002+k*.003,.029),V(x+.004,.002+k*.003,.029),.00064,silver,4);
      }
      rimLed.box(origin,.009,.0015,.001,j===2?[3,0,0]:j===0?[side===1?2:1,0,0]:[-1,.75,0],x,-.011,.0249);
    }
    for(let j=0;j<4;j++){
      let a=side*(.085+j*.0069);
      rimLed.box(origin,.0036,.0036,.001,[-1,.72,0],a,.021,.019);
    }
    // Lower aluminium bridge and a recessed central spine.
    let strut=(u,v,d=0)=>V(side*(.021+.041*u-.012*v),-.047-.118*v,.002+.022*(1-v)+d);
    loftPanel(spokes,(u,v)=>strut(u,v),4,4,ink);
    loftPanel(spokes,(u,v)=>strut(.83+.15*u,v,.002),1,4,nickel);
    for(let k=0;k<3;k++)loftPanel(spokes,(u,v)=>strut(.18+.37*u,.4+.15*k+.025*v,.001),1,1,nickel);
    // Ambient pinstripe and shadow channel, seen at the edge of the pad.
    for(let j=0;j<48;j++){
      let path=(t,h,z)=>V(side*(.27+t*.0132),-.300+h-.006*sin(t*.11),-.714+z+.093*(.27+t*.0132)**2);
      fixed.beam(path(j,0,0),path(j+1,0,0),.0054,ink,5);
      led.beam(path(j,.0002,.0052),path(j+1,.0002,.0052),.00112,[-1,.82,0],4);
    }
  }
  // A rev strip inlaid into the upper rim. Paired lights climb from
  // each shoulder towards the centre stripe, with their own dark bezel.
  for(let sign of [-1,1]){
    const lens=(a,r,z)=>V(sign*r*sin(a),r*cos(a),z);
    const inset=(u,v,d)=>lens(.073+.689*u,.184+.020*v,.022+d);
    loftPanel(spokes,(u,v)=>inset(u,v,.0008),24,1,black);
    for(let v of [0,1])loftPanel(spokes,(u,w)=>inset(u,v,-w*.006),24,1,slate);
    for(let j=0;j<8;j++){
      let angle=.101+.082*j;
      loftPanel(spokes,(u,v)=>lens(angle+.073*u,.187+.013*v,.0235),2,1,slate);
      loftPanel(rimLed,(u,v)=>lens(angle+.068*u,.188+.011*v,.024),2,1,[(7.5-j)/8,0,0]);
    }
  }
  led.mesh(lit,world);rimLed.mesh(lit,wheel);
  return {fixed,update(c){
    signals.value.set(c.rpm/8000,+!!c.brake,c.gas>.25?1:0,+(c.air>.01||c.slip>.39));
  }};
}
