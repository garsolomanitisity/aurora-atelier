'use strict';
// One node per road sample (about three metres). The route tree is rebuilt
// only when a destination changes. A new starting point is cheap even after
// a cross-country shortcut. Costs are metres, in either direction.
function makeNetwork(){
  let nodes=[],edges=[];
  function link(a,b){
    if(a===b)return;
    let p=nodes[a],q=nodes[b];
    let d=max(.01,hypot(q.x-p.x,q.y-p.y,q.z-p.z));
    edges[a].push([b,d]);edges[b].push([a,d]);
  }
  for(let r of roads){
    r.origin=nodes.length;
    for(let i=0;i<r.pts.length;i++){
      nodes.push(r.pts[i]);edges.push([]);
      if(i>0)link(nodes.length-1,nodes.length-2);
    }
    if(r.loop)link(r.origin,r.origin+r.n);
  }
  function index(id,s){let r=roads[id];return r.origin+clamp(round(s/r.step),0,r.n);}
  for(let {a,s,b,t} of turns)link(index(a,s),index(b,t));
  function near(p){
    let q=p.q||nearest(p.x,p.z);
    if(q.id>=0&&q.d<25)return index(q.id,q.s);
    let d=Infinity,k=0;
    for(let i=0;i<nodes.length;i++){
      let n=nodes[i],D=(p.x-n.x)**2+(p.z-n.z)**2;
      if(D<d){k=i;d=D;}
    }
    return k;
  }
  // Dijkstra from the pinned destination. Binary heap, positive weights.
  function solve(destination){
    let next=new Int32Array(nodes.length).fill(-1);
    let dist=new Float64Array(nodes.length).fill(Infinity);
    let dst=index(destination.id,destination.s);dist[dst]=0;
    let heap=[[0,dst]];
    function add(entry){
      let i=heap.length;
      while(i>0){
        let p=(i-1)>>1;if(heap[p][0]<=entry[0])break;
        heap[i]=heap[p];i=p;
      }
      heap[i]=entry;
    }
    function take(){
      let top=heap[0],last=heap.pop();
      if(heap.length){
        let i=0;
        while(i*2+1<heap.length){
          let j=i*2+1;
          if(j+1<heap.length&&heap[j+1][0]<heap[j][0])j++;
          if(last[0]<=heap[j][0])break;
          heap[i]=heap[j];i=j;
        }
        heap[i]=last;
      }
      return top;
    }
    while(heap.length){
      let [d,i]=take();
      if(d!==dist[i])continue;
      for(let [j,cost] of edges[i])if(dist[j]>cost+d){
        dist[j]=cost+d;next[j]=i;add([dist[j],j]);
      }
    }
    return {next,dist,dst,destination};
  }
  return {nodes,edges,solve,index,near};
}
const network=makeNetwork();
let gps=null, previewRoute=null;
function routeFrom(tree,c){
  let {nodes,near}=network,{next,dist,destination}=tree;
  let from=near(c),p=nodes[from],toRoad=hypot(p.x-c.x,p.z-c.z),j=from;
  let following=[],junctionAt=-1,firstId=p.id;
  for(let k=0;k<nodes.length&&j>=0;k++){
    let node=nodes[j];
    if(node.id!==firstId&&junctionAt<0)junctionAt=k;
    following.push(node);j=next[j];
  }
  let metres=toRoad+dist[from];
  let path=new Path2D();
  if(toRoad>7)path.moveTo(c.x,c.z);
  for(let node of following)path.lineTo(node.x,node.z);
  let a=following[min(4,following.length-1)];
  let dir=angle(atan2(a.x-c.x,c.z-a.z)-c.h);
  let hint='Continue',glyph='↑',turn=metres,nextRoad=destination.name;
  if(junctionAt>=0&&following.length>junctionAt+1){
    let m=following[junctionAt],a=following[max(0,junctionAt-5)],z=following[min(following.length-1,junctionAt+4)];
    let before=junctionAt<3?c.h:atan2(m.x-a.x,a.z-m.z);
    let bend=angle(atan2(z.x-m.x,m.z-z.z)-before);
    if(abs(bend)>.56){
      hint=bend>0?'Turn right':'Turn left';glyph=bend>0?'↱':'↰';
      turn=toRoad+dist[from]-dist[network.index(m.id,m.s)];
      nextRoad=area(m);
    }
  }
  if(toRoad>13){hint='Rejoin road';glyph='◆';turn=toRoad;nextRoad=area(p);}
  else if(abs(dir)>2.05&&metres>28){hint='Turn around';glyph='↶';turn=0;nextRoad=area(p);}
  else if(metres<31){hint='Arriving';glyph='⚑';turn=metres;nextRoad=destination.name;}
  return {tree,from,metres,path,hint,glyph,turn,nextRoad,stamp:simTime};
}
function routeStroke(g,route,width=8){
  if(!route)return;
  g.lineJoin='round';g.lineCap='round';
  g.strokeStyle='#42222f';g.lineWidth=width*1.54;g.stroke(route.path);
  g.strokeStyle='#ffaf43';g.lineWidth=width;g.stroke(route.path);
  let p=route.tree.destination.p;
  g.beginPath();g.arc(p.x,p.z,width*1.36,0,tau);g.fillStyle='#ffd478';g.fill();
  g.strokeStyle='#28182d';g.lineWidth=width*.34;g.stroke();
}
function formatDistance(dist){
  return dist>=1000?(dist/1000).toFixed(2)+' km':max(0,round(dist))+' m';
}
function followDestination(c){
  if(!gps||event)return;
  let p=gps.tree.destination;
  if(!trip&&hypot(c.x-p.p.x,c.z-p.p.z)<13&&abs(c.y-p.p.y)<5){
    say('Arrived at '+p.name);gps=null;
  }else if(simTime-gps.stamp>.19||gps.stamp>simTime)gps=routeFrom(gps.tree,c);
}
function nextInstruction(){
  if(!gps||event)return;
  let x=W*.5,y=driverView?8:20;
  let narrow=driverView;
  let hint=gps.hint+(gps.turn>1?'    '+formatDistance(gps.turn):'');
  let small=gps.nextRoad;
  let width=narrow?234:266;
  rect(x-width/2,y,width,54,'#0b1725eb');
  rect(x-width/2,y,3,54,amber);
  label(gps.glyph,x-width/2+26,y+37,26,amber,700,'center');
  label(hint,x-width/2+49,y+22,15,cream,800);
  label(small,x-width/2+49,y+41,12,aqua,600);
}
// Persist only a coverage bit for each ~18 m span, never raw positions.
const covered=(()=>{
  let sections=roads.map(r=>Math.ceil(r.length/18)),offsets=[],total=0;
  for(let n of sections){offsets.push(total);total+=n;}
  let saved=readSave('mileage2','');
  let bits=new Uint8Array(total);
  if(typeof saved==='string'&&saved.length===total)
    for(let i=0;i<total;i++)bits[i]=+(saved[i]==='1');
  let count=bits.reduce((a,b)=>a+b,0),changed=false,dirty=0;
  function flush(){
    if(!changed)return;
    save('mileage2',bits.join(''));changed=false;dirty=0;
  }
  function visit(c){
    let q=c.q;
    if(q.id<0||q.d>pavementWidth(q.id)||c.speed<2||c.air||c.wet)return;
    let n=sections[q.id],i=offsets[q.id]+clamp(floor(q.s*n/roads[q.id].length),0,n-1);
    if(bits[i])return;
    bits[i]=1;count++;changed=true;
    if(++dirty>=7)flush();
    if(count===total)say('All roads explored');
  }
  function percent(){return count===total?100:floor(count*100/total);}
  function stroke(g){
    g.strokeStyle='#64edd5';g.lineWidth=9;
    for(let r of roads){
      let n=sections[r.id];g.beginPath();let active=false;
      for(let i=0;i<r.n;i++){
        let a=r.pts[i],b=r.pts[i+1];
        if(bits[offsets[r.id]+floor(n*i/r.n)]){
          if(!active)g.moveTo(a.x,a.z);
          g.lineTo(b.x,b.z);active=true;
        }else active=false;
      }
      g.stroke();
    }
  }
  return {visit,percent,stroke,flush};
})();
