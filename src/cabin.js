'use strict';
// A separate near projection keeps the dashboard aligned across display sizes.
// The view through the glass and the live rear view use the main world.
let cabin,
  driverView = false;
function makeCabin() {
  let world = new T.Scene(),
    eye = new T.PerspectiveCamera(65, 16 / 9, 0.025, 6);
  let mirrorCam = new T.PerspectiveCamera(26, 4.76, 0.36, 4200);
  mirrorCam.layers.set(0);
  let mirror = new T.WebGLRenderTarget(512, 112, { depthBuffer: true });
  let wheel = new T.Group();
  world.add(wheel);
  const carbon = rgb(0x242731),
    matte = rgb(0x10151c),
    alloy = rgb(0x94949a),
    umber = rgb(0xa45234),
    wine = rgb(0x642a21);
  let pilotY=U(0),carStyle=U(0);
  let leather = shader(`
  if(!gl_FrontFacing)n=-n;
  float grainY=texture2D(grain,vec2(P.x+P.z,P.y-P.z)*7.4).r-.5;
  vec3 hide=C;
  float hideBand=step(C.g*1.66,C.r);
  if(hideBand>.5&&carStyle>.5){
    float wood=texture2D(grain,P.xy*vec2(.29,3.3)).g;
    hide=carStyle>1.5?C*vec3(1.4,1.42,1.17)*(.73+.55*wood):vec3(.3,.046,.021);
  }
  vec3 wp=vec3(uCar.x+uCar.z*(P.x-.327)-uCar.w*P.z, pilotY+P.y+1.09, uCar.y+uCar.w*(P.x-.327)+uCar.z*P.z);
  vec3 direction=vec3(dot(uSun.xz,uCar.zw),uSun.y,dot(uSun.xz,vec2(-uCar.w,uCar.z)));
  float warm=shadow(wp)*(1.-uTunnel)*smoothstep(-.48,.55,-direction.z+.75*abs(direction.x));
  float rim=pow(sat(1.-abs(dot(D,n))),4.);
  float metal=smoothstep(.26,.6,C.b);
  float key=sat(dot(n,direction));
  vec3 reflected=reflect(D,n);
  float gleam=pow(sat(dot(reflected,direction)),30.+metal*32.);
  float window=smoothstep(.06,.68,reflected.y-.39*reflected.z);
  col=hide*(vec3(.495,.517,.57)+sat(n.y)*.18+grainY*.16+(.065+key)*vec3(1.,.729,.36)*warm)
    +vec3(1.,.685,.37)*gleam*(.22+.58*metal)*warm + vec3(.19,.185,.17)*rim
    +vec3(.094,.109,.142)*window*(.21+metal*1.8);
  vec2 strand=(P.xy+vec2(.26,-.29)*P.z)*vec2(254.,391.);
  float band=sin(strand.x-strand.y)*sin(strand.x+strand.y);
  if(C.b<.225&&C.r<.20){
    float weave=band*.43+.5;
    col*=.86+.19*weave;
    col+=vec3(.044,.05,.059)*weave*(.16+window)*(.51+.49*rim);
    col+=vec3(.118,.098,.079)*max(0.,grainY);
  }
  if(hideBand>.5){
    float pores=texture2D(grain,vec2(P.x+P.z,P.y)*vec2(12.,29.)).r;
    col*=.74+.38*pores;
    if(carStyle>1.5){
      float veneer=texture2D(grain,vec2(P.x*.072,P.y*2.13+.007*sin(P.x*41.))).r;
      col+=vec3(.17,.096,.042)*veneer;
    }
  }
  col+=metal*vec3(.107,.114,.142)*(.42+.48*sin(P.y*1390.))*window;
  col+=metal*vec3(.206,.186,.153)*pow(sat(1.-abs(reflected.y-.285)*1.84),6.)*(.63+.37*warm);
  col*=.829+.171*smoothstep(-.36,-.15,P.y+.029*window);
  float occlusion=1.-.27*exp(-sq((P.y+.304)*60.))*smoothstep(.46,.71,-P.z);
  col*=occlusion*(1.-uTunnel*.36);
  col+=vec3(.023,.025,.029)*window*rim;
  col*=mix(vec3(1.),vec3(.40,.5,.674),max(uClimate.z,uClimate.y*.41));
  col+=uClimate.z*vec3(.06,.068,.108)*sat(.53-n.y)*smoothstep(.13,.52,dot(hide,vec3(.333)));
 `,{},vertex,{pilotY,carStyle});
  leather.fragmentShader='uniform float pilotY,carStyle;\n'+leather.fragmentShader;
  const screen = document.createElement('canvas');
  screen.width = 640;
  screen.height = 240;
  let dash = new T.CanvasTexture(screen);
  dash.generateMipmaps = false;
  dash.minFilter = T.LinearFilter;
  const display=shader('if(UV.y>.98-.51*smoothstep(.22,.51,abs(UV.x-.5)))discard;col=texture2D(panel,UV).rgb;', {}, vertex, { panel: U(dash) });
  display.fragmentShader = 'uniform sampler2D panel;\n' + display.fragmentShader;
  const rear = shader('col=texture2D(panel,vec2(1.-UV.x,UV.y)).rgb*vec3(.77,.815,.82);', {}, vertex, {
    panel: U(mirror.texture),
  });
  rear.fragmentShader = 'uniform sampler2D panel;\n' + rear.fragmentShader;
  let b = new Batch(),
    detail = new Batch(),
    mirrorGlass = new Batch(),
    instruments = new Batch();
  function panel(batch, x, y, z, w, h) {
    batch.face(
      V(x - w * 0.5, y - h * 0.5, z),
      V(x + w * 0.5, y - h * 0.5, z),
      V(x + w * 0.5, y + h * 0.5, z),
      V(x - w * 0.5, y + h * 0.5, z)
    );
  }
  // Deep swept dashboard with a padded brow over the instruments.
  for (let i = 0; i < 42; i++) {
    let x = i * 0.048 - 0.79,
      X = x + 0.048;
    function v(t, y, z, curve = 0) {
      let rise = exp(-((abs(t) * 3.74) ** 4));
      return V(t, y + curve * rise, z + t * t * 0.093);
    }
    const section = (y, z, Y, Z, k, l, co) =>
      b.face(v(x, y, z, k), v(X, y, z, k), v(X, Y, Z, l), v(x, Y, Z, l), co);
    section(-0.239, -1.13, -0.217, -0.869, 0.029, 0.094, carbon);
    section(-0.217, -0.869, -0.219, -0.739, 0.094, 0.091, matte);
    section(-0.219, -0.739, -0.229, -0.727, 0.091, 0.091, carbon);
    section(-0.229, -0.727, -0.235, -0.745, 0.091, 0.09, matte);
    section(-0.235, -0.745, -0.306, -0.76, 0.09, 0, matte);
    section(-0.306, -0.76, -0.316, -0.738, 0, 0, alloy);
    section(-0.316, -0.738, -0.38, -0.724, 0, 0, wine);
    section(-0.38, -0.724, -0.633, -0.61, 0, 0, matte);
    if (i % 2 === 0)
      detail.beam(v(x, -0.221, -0.725, 0.091), v(x + 0.027, -0.221, -0.725, 0.091), 0.001, umber, 4);
  }
  panel(instruments, 0, -0.229, -0.721, 0.442, 0.165);
  let nav=cockpitDetails(b,detail,world,leather);
  frontQuarter(b,detail);
  const external=new Batch(),sideGlass=new Batch(),wingMirror=new T.Group();
  world.add(wingMirror);
  interiorMirrors(b,mirrorGlass,external,sideGlass);
  external.mesh(leather,wingMirror);sideGlass.mesh(rear,wingMirror);
  dialFrame(b,rgb(0x6a6f75));
  const windshield=glassAndFascia(world,b,leather,carStyle,pilotY);
  b.mesh(leather, world);
  detail.mesh(leather, world);
  mirrorGlass.mesh(rear, world);
  instruments.mesh(display, world);
  // Flattened wheel, centre stripe, stitching, metal spokes and shift paddles.
  let ring = new Batch(),
    spokes = new Batch(),
    paddles = new Batch(),
    ticks = new Batch();
  let rad = 0.192;
  function tor(a, f, r = 0.021) {
    let t = rad + r * cos(f);
    return V(sin(a) * t, max(-0.164, cos(a) * t), r * sin(f));
  }
  for (let i = 0; i < 96; i++) {
    let a = (i * tau) / 96,
      A = ((i + 1) * tau) / 96;
    for (let j = 0; j < 12; j++) {
      let f = (j * tau) / 12,
        F = ((j + 1) * tau) / 12;
      let col =
        i === 0 || i === 95
          ? rgb(0xf3ab45)
          : i === 1 || i === 94
            ? rgb(0x0d0f10)
            : abs(cos(a)) < 0.45
              ? rgb(0x292930)
              : rgb(0x202128);
      ring.face(tor(a, f), tor(A, f), tor(A, F), tor(a, F), col);
    }
    let u = tor(a, 2.24, 0.0217),
      v = tor(a + 0.04, 2.24, 0.0217);
    ticks.beam(u, v, 0.00087, rgb(0xd28e65), 4);
  }
  const cockpitTrim=columnParts(paddles,spokes,world,wheel,carStyle);
  cockpitTrim.fixed.mesh(leather,world);
  for (let i = 0; i < 24; i++) {
    let a = (i * tau) / 24,
      A = ((i + 1) * tau) / 24;
    let q = (a, r, z) => V(sin(a) * r, cos(a) * r, z);
    spokes.face(q(a, 0.077, 0.015), q(A, 0.077, 0.015), q(A, 0.067, 0.029), q(a, 0.067, 0.029), carbon);
    spokes.face(q(a, 0.067, 0.029), q(A, 0.067, 0.029), V(0, 0, 0.034), V(0, 0, 0.034), matte);
  }
  wheelFinishes(world,wheel,spokes,alloy,umber,carStyle);
  let hoop=new T.ShaderMaterial({uniforms:leather.uniforms,side:T.DoubleSide,vertexShader:leather.vertexShader,
    fragmentShader:leather.fragmentShader.replace('float metal=',`
      if(carStyle>1.5&&C.b<.2){
        float vein=texture2D(grain,vec2(UV.x*.036,UV.y*.231)+P.yz*.21).r;
        hide=vec3(.418,.192,.073)*(.79+.61*vein);
      }
      float metal=`)});
  let rim=ring.mesh(hoop,wheel);
  let hands=racingGloves(wheel,pilotY,carStyle);
  spokes.mesh(leather, wheel);
  let column=new T.Group();
  world.add(column);
  paddles.mesh(leather, column);
  ticks.mesh(leather, wheel);
  wheel.position.set(0, -0.297, -0.511);
  wheel.rotation.order = 'XYZ';
  wheel.rotation.x = -0.16;
  column.position.copy(wheel.position);
  column.rotation.x=wheel.rotation.x;
  cabin = {
    world,nav,pilotY,wingMirror,carStyle,cockpitTrim,hands,windshield,glass:laminatedGlass(world),
    eye,
    wheel,column,
    mirror,
    mirrorCam,
    dash,
    g: screen.getContext('2d'),
    last: -1,
    nextDash: -1,
  };
}
function updateCabin(c) {
  if (!driverView) return;
  if (!cabin) makeCabin();
  navigationView(cabin.nav,c);
  cabin.pilotY.value=c.y;
  cabin.cockpitTrim.update(c);
  cabin.glass(c.dents);
  cabin.wingMirror.visible=!(c.damageMask&1);
  cabin.hands.visible=glovesOn;
  cabin.carStyle.value=c.spec||0;
  let { g, dash, eye, wheel, mirror, mirrorCam } = cabin;
  let aspect = camera.aspect;
  if (eye.aspect !== aspect) {
    eye.aspect = aspect;
    eye.updateProjectionMatrix();
  }
  wheel.rotation.z=-c.steer*clamp(26/(c.speed+7),.49,.99)+.027*c.kick*c.kickX;
  wheel.position.x = -clamp(c.roll,-.12,.12)*.031;
  if(glovesOn)cabin.hands.reach();
  eye.position.set(clamp(c.w,-.7,.7)*.007+c.kickX*c.kick*.016,c.spring*.117+c.kick*.004*sin(simTime*72),c.kickZ*c.kick*.017);
  // Load through the harness. The viewpoint shifts smoothly under
  // braking, while the gauges stay anchored to the steering column.
  eye.position.y+=.018+.013*seatHeight;
  eye.position.z+=.026+clamp(c.ax*.0013,-.019,.012);
  eye.position.x-=clamp(c.ay*.00096,-.014,.014);
  eye.rotation.x=-.111+clamp(c.ax*.00091,-.013,.008);
  cabin.column.position.z=wheel.position.z+smooth(c.shift/.135)*.007;
  eye.rotation.z=clamp(-c.w*.012,-.016,.016);
  if (simTime - cabin.last > (quality<2?.129:.087) || simTime < cabin.last || shadowAt.x > 1e5) {
    cabin.last = simTime;
    const roll=c.barrel+c.roll;
    mirrorCam.up.set(-cos(c.h)*sin(roll),cos(roll),-sin(c.h)*sin(roll));
    mirrorCam.position.set(c.x-.62*cos(c.h)*sin(roll),c.y+.65+.62*cos(roll)+c.tilt,c.z-.62*sin(c.h)*sin(roll));
    mirrorCam.lookAt(c.x - sin(c.h) * 20, mirrorCam.position.y - .09 - Math.tan(c.pitch) * 20, c.z + cos(c.h) * 20);
    renderer.setRenderTarget(mirror);
    renderer.render(scene, mirrorCam);
    renderer.setRenderTarget(null);
  }
  if (!replay&&simTime < cabin.nextDash&&simTime>=cabin.nextDash-.0311) return;
  cabin.nextDash = simTime + 0.031;
  if (c.spec === 2) {
    analogClocks(g, c);
    dash.needsUpdate = true;
    return;
  }
  digitalClocks(g,c);
  dash.needsUpdate = true;
}
function analogClocks(g, c) {
  const circle = (x, y, r, color) => {
    g.fillStyle = color;
    g.beginPath();
    g.arc(x, y, r, 0, tau);
    g.fill();
  };
  g.fillStyle = '#191411';
  g.fillRect(0, 0, 640, 240);
  for (let side of [-1, 1]) {
    let x = 320 + 96 * side,
      y = 124;
    for (let [r, co] of [
      [96, '#bdad94'],
      [93, '#473f37'],
      [90, '#101318'],
    ])
      circle(x, y, r, co);
    let value = side < 0 ? c.rpm / 8000 : (c.speed * 3.6) / 240;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    for (let i = 0; i <= 40; i++) {
      let a = PI * (0.75 + (1.5 * i) / 40);
      let co = side < 0 && i >= 34 ? '#ef6232' : '#ffe4ad';
      g.lineWidth = i % 5 === 0 ? 4 : 2;
      g.strokeStyle = co;
      let r = i % 5 === 0 ? 74 : 82;
      g.beginPath();
      g.moveTo(x + r * cos(a), y + r * sin(a));
      g.lineTo(x + 88 * cos(a), y + 88 * sin(a));
      g.stroke();
      if (i % 5 === 0) {
        g.fillStyle = co;
        g.font = 'bold 20px Arial';
        g.fillText(i * (side < 0 ? 0.2 : 6), x + 62 * cos(a), y + 62 * sin(a));
      }
    }
    g.font = 'bold 14px Arial';
    g.fillStyle = '#e5cc99';
    g.fillText(side < 0 ? 'RPM × 1000' : 'KM/H', x, y + 31);
    g.font = 'bold 28px Arial';
    g.fillText(side < 0 ? c.gear : round(c.speed * 3.6), x, y + 65);
    let a = PI * (0.75 + 1.5 * clamp(value));
    g.lineWidth = 5;
    g.strokeStyle = '#fe6433';
    g.beginPath();
    g.moveTo(x - 13 * cos(a), y - 13 * sin(a));
    g.lineTo(x + 80 * cos(a), y + 80 * sin(a));
    g.stroke();
    circle(x, y, 11, '#ddd1bb');
    circle(x, y, 8, '#272828');
  }
  g.textBaseline = 'alphabetic';
}
function drawCabin() {
  if (!driverView || !cabin) return;
  glassBackdrop(cabin.windshield);
  renderer.autoClear = false;
  renderer.clearDepth();
  renderer.render(cabin.world, cabin.eye);
  renderer.autoClear = true;
}
