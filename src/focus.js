'use strict';
// Small projected footprint, high local sample rate. Render the moving
// player once on a 2 x 2 subpixel lattice with the original projection
// depth. Resolve into the normal raster before translucent smoke and rain.
// Use the normal pass if the crop would cover too much of the frame.
const focusPass={
  live:false,rt:null,quad:null,cam:new T.PerspectiveCamera(),point:V(),
  transform:new T.Matrix4(),screen:new T.Vector4(),uv:new T.Vector2(),
  samples:0,width:0,height:0,calls:0,tris:0
};
function initFocus(){
  const r=focusPass;
  let target=r.rt=new T.WebGLRenderTarget(2,2,{depthBuffer:true,
    depthTexture:new T.DepthTexture(2,2,T.UnsignedIntType)});
  target.depthTexture.minFilter=target.depthTexture.magFilter=T.NearestFilter;
  const material=new T.ShaderMaterial({
    uniforms:{image:U(target.texture),clipZ:U(target.depthTexture),screen:U(r.screen),ratio:U(r.uv)},
    vertexShader:`
      varying vec2 st;
      uniform vec4 screen;
      void main(){
        st=uv;
        vec2 corner=mix(screen.xy,screen.zw,uv);
        gl_Position=vec4(corner,0.,1.);
      }`,
    fragmentShader:`
      varying vec2 st;
      uniform vec2 ratio;
      uniform sampler2D image,clipZ;
      void main(){
        // The colour fetch returns the mean of exactly four premultiplied
        // texels. A near depth at their common edge keeps the car behind a
        // barrier while letting smoke pass between the body and the camera.
        vec2 pos=st*ratio;
        vec4 color=texture2D(image,pos/vec2(textureSize(image,0)));
        if(color.a<.09)discard;
        ivec2 p=ivec2(pos-.5);
        float z00=texelFetch(clipZ,p,0).r;
        float z10=texelFetch(clipZ,p+ivec2(1,0),0).r;
        float z01=texelFetch(clipZ,p+ivec2(0,1),0).r;
        float z11=texelFetch(clipZ,p+ivec2(1,1),0).r;
        gl_FragDepth=min(min(z00,z10),min(z01,z11));
        gl_FragColor=color;
      }`,
    transparent:true,premultipliedAlpha:true,depthTest:true,depthWrite:true
  });
  let overlay=r.quad=new T.Mesh(new T.PlaneGeometry(2,2),material);
  overlay.frustumCulled=false;overlay.renderOrder=-999;
  overlay.visible=false;scene.add(overlay);
  r.clear=new T.Color();
}
function focusCar(w,h,c){
  const r=focusPass,car=model.car;
  r.live=false;r.samples=r.calls=r.tris=0;
  const enabled=window.runQA&&options.focus!==undefined?+options.focus:1;
  if(wantsPrint||!enabled||driverView||cam===2||quality===0||scale<(quality===3?.826:.896)||!car.visible||!renderer.capabilities.isWebGL2)return false;
  // The classic car retains its fixed body box.
  car.updateMatrixWorld();
  let l=1,b=1,t=-1,x=-1;
  const adaptive=!model.classic&&(!window.runQA||options.clusterCrop!=='0');
  if(adaptive){
    const p=cropBody(c,camera);
    if(!p)return false;
    l=p[0];b=p[1];x=p[2];t=p[3];
  }else{
    r.transform.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse).multiply(car.matrixWorld);
    for(let i=0;i<8;i++){
    const p=r.point.set(i&1?1.2:-1.2,i&2?1.42:-.17,i&4?2.415:-2.445).applyMatrix4(r.transform);
    if(p.z<-.98||p.z>=1)return false;
      l=min(p.x,l);x=max(p.x,x);t=max(p.y,t);b=min(p.y,b);
    }
  }
  l=max(0,floor(w*(l+1)*.5)-1);x=min(w,Math.ceil(w*(x+1)*.5)+1);
  b=max(0,floor(h*(b+1)*.5)-1);t=min(h,Math.ceil(h*(t+1)*.5)+1);
  const sx=x-l,sy=t-b;
  const cw=round(w*.522),ch=round(h*.635);
  if(sx<3||sy<3||sx>cw||sy>ch||sx*sy>w*h*.237)return false;
  if(!r.rt)initFocus();
  const rt=r.rt;
  if(rt.width!==2*cw||rt.height!==2*ch)rt.setSize(2*cw,2*ch);
  rt.viewport.set(0,0,sx*2,sy*2);
  rt.scissor.copy(rt.viewport);rt.scissorTest=true;
  r.screen.set(2*l/w-1,2*b/h-1,2*x/w-1,2*t/h-1);r.uv.set(sx*2,sy*2);
  r.cam.copy(camera,false);r.cam.setViewOffset(w,h,l,h-t,sx,sy);
  const old=renderer.getClearAlpha();
  renderer.getClearColor(r.clear);
  renderer.setRenderTarget(rt);renderer.setClearColor(0x000000,0);
  renderer.render(car,r.cam);
  renderer.setClearColor(r.clear,old);
  renderer.setRenderTarget(null);
  r.calls=renderer.info.render.calls;r.tris=renderer.info.render.triangles;
  r.samples=4*sx*sy;r.width=sx;r.height=sy;
  car.visible=false;r.live=true;r.quad.visible=true;return true;
}
