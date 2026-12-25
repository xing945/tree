// D05, 16:9 for 0.11.0, one frame per 1/30s. This file runs only in the local recording tab.
(() => {
  'use strict';
  const {layer,smooth:S,clamp,mix,glow,mote,glint,pearl,random,palette,gold}=Night;
  const {sin,cos,PI,exp,hypot}=Math;
  const w=1280,h=720,r=1.5,W=w*r,H=h*r,rate=30;
  const T=18; // snow animation phase independent of the performance clock
  if(typeof winterEve!=='undefined')winterEve.frame=()=>{};
  const scene=window.__wide || (window.__wide=new SnowScene(layer(),layer(),layer()));
  scene.resize(w,h,r,.5);
  if(!scene.photon.gl)throw new Error('WebGL required');
  const out=layer();out.width=W;out.height=H;
  const ctx=out.getContext('2d',{alpha:false}), b=scene.box, original=window.__view || (window.__view=formationView);
  const peak=(t,a,len)=>exp(-(((t-a)/len)**2));
  const gate=(t,a,b,c,d)=>S(a,b,t)*(1-S(c,d,t));
  const event=(t,k)=>({t,k});
  // Monotone Hermite retiming of the 3D camera. k is elapsed time in the original formation.
  function track(knots) {
    const pts=knots.map(([t,k])=>event(t,k));
    const slope=pts.slice(1).map(({t,k},i)=>(k-pts[i].k)/(t-pts[i].t));
    pts.forEach((p,i)=>p.v=i===0?slope[0]:i===slope.length?slope.at(-1):2/(1/slope[i-1]+1/slope[i]));
    return t=>{
      const hi=pts.findIndex(p=>p.t>t);
      if(hi===0)return t-pts[0].t;
      if(hi<0)return pts.at(-1).k+t-pts.at(-1).t;
      const a=pts[hi-1],z=pts[hi],l=z.t-a.t,u=(t-a.t)/l;
      return mix(a.k,z.k,u*u*(3-2*u))+l*u*(1-u)*(a.v*(1-u)-z.v*u);
    }
  }

  // Original 0.11.0 3D camera. Time in the first column is sample-locked
  // to the C recording plus exactly 50 frames of added chimes.
  const cameraClock=track([
      [3.810,0],[4.352,.573],[4.825,1.054],[5.428,1.654],
      [6.047,2.159],[6.507,2.449],[7.287,3.293],[7.917,3.74],
      [8.522,4.126],[8.96,4.57],[9.483,5.311],[10.388,6.073],
      [10.993,6.482],[11.93,7.385],[12.251,7.632],[12.857,8.276],[13.484,9]
  ]);
  // First two notes on the original chimes, second pair on their exact copies.
  const pickups=[
    [23/30,'silver',.167,.377,.575,-.39,.830],
    [49/30,'rose',.802,.247,.294,.218,.760],
    [73/30,'apricot',.190,.211,.449,-.18,.742],
    [99/30,'amber',.842,.482,.771,.384,.796]
  ];
  let lanes;
  const colorIndex=Object.fromEntries(palette.map((p,j)=>[p.id,j]));
  const colors={silver:[172,217,255],amber:[255,168,61],rose:[255,96,159],apricot:[255,139,95]};
  const rng=random(83124);
  const dust=Array.from({length:336},()=>({u:rng(),v:rng(),a:rng()*Math.PI*2,k:rng(),size:rng(),z:rng()}));
  const sky=new MeteorField();
  sky.setStage('gather');sky.update(b,0,1);
  {
    lanes=pickups.map(([beat,kind,x,y,height,side,duration],i)=>{
      const color=colorIndex[kind], flex=x<.5?1:-1;
      const target={x:b.cx+side*b.tall*.135,y:b.top+height*b.tall};
      // Webpage release: a 70 ms handoff and luminous splash at contact.
      const d={color,y:height,side,time:T+beat-.07,seed:(i*23+color*17)%104,from:{x:target.x/w,y:target.y/h}};
      const start=beat-duration;
      const path=t=>{
        const u=clamp((t-start)/duration), ease=u*u*(3-2*u),arc=sin(PI*ease);
        const xo=x*w+flex*24*(Math.min(t,start)-start),yo=y*h+27*(Math.min(t,start)-start);
        return {x:mix(xo,target.x,ease)+flex*arc*(i%3-1)*25,
           y:mix(yo,target.y,ease)-arc*(59+23*(i%3))+16*sin(ease*PI*2),u};
      };
      const template=sky.byId.get(kind);
      return {beat,kind,start,duration,flex,target,d,path,color,ink:colors[kind],i,
        slot:{...template,id:'s'+i,visible:true,depth:1.12,width:83,height:38,rotation:-flex*.54,ink:colors[kind],grainSeed:template.grainSeed+i*71}};
    });
  }
  // Each light travels from its own source. No selection UI or decorative
  // symbols before the tree flight. Light spreads down the tree on impact.
  function gather(s,t) {
    const list=lanes,choosing=3.62;
    const alive=1-S(choosing-.26,choosing,t);
    s.streamLight=alive;s.items=[];s.held=null;s.drops=[];
    if(t<choosing) {
      for(const m of sky.active){
        if(m.group==='star')continue
        const u=(m.progress+.034*t)%1;
        const x=w*(m.center+(u-.42)*m.travel+.014*sin(6*u+m.wind));
        const y=h*(m.startY+m.fall*u+.011*sin(7*u+m.wind));
        if(Math.abs(x-b.cx)<.208*w||x<24||x>w-24||y<0||y>h*.73)continue;
        s.items.push({...m,x,y,alpha:.21*alive*S(0,78,y)*(1-S(h*.59,h*.75,y)),visible:true});
      }
    }
    for(const p of list){
      if(t>=p.beat-.07)s.drops.push(p.d);
      if(t>=p.beat||t< p.start-1.34)continue;
      const pt=p.path(t),focus=S(p.start-.34,p.start,t);
      const slot={...p.slot,x:pt.x,y:pt.y,alpha:S(p.start-1.34,p.start-.49,t),focus};
      s.items.push(slot);
      if(t>=p.start)s.held={kind:p.kind,id:slot.id,x:pt.x,y:pt.y};
      else if(focus>.07&&!s.held){s.hover=slot.id;s.hoverPoint=pt}
    }
  }
  // Reconstruct a coloured trail from earlier positions. After contact the grains spiral
  // in 3D around the same height band as the falling particles on the website.
  function colorLight(t){
    ctx.save();ctx.scale(r,r);ctx.globalCompositeOperation='lighter';ctx.globalAlpha=1-S(3.76,4.15,t);
    for(const p of lanes) {
      const age=t-p.beat;
      if(t<p.start-.38||age>1.45)continue;
      const col=p.ink,pt=p.path(t),charge=S(p.start-.39,p.start+.025,t);
      const shine=charge*(1-S(.005,.44,age)),arr=peak(age,0,.137),heat=1-S(.02,.56,age);
      glow(ctx,pt.x,pt.y,104+63*arr,78+61*arr,col,.30*shine+.27*arr);
      glow(ctx,pt.x,pt.y,71+70*arr,3+3*arr,col,.55*shine+.36*arr);
      glint(ctx,pt.x,pt.y,16+12*arr,pearl,.95*shine,.14);
      // A beam dispersed by the moving grains, widening behind the selected light.
      if(t>=p.start&&age<.54){
        const head=clamp((t-p.start)/p.duration),span=Math.min(.91,.49/p.duration),sheen=1-S(-.005,.52,age);
        const n=Math.max(1,Math.ceil(head*143));
        for(let j=0;j<n;j++){
          const u=head*(j/n),v=(head-u)/span;
          if(v>1)continue;
          const spot=p.path(p.start+p.duration*u);
          const amp=sheen*(1-v)**1.14*(.61+.39*sin(u*22+p.i+age*8)**2);
          const dy=sin(11*u+p.i*1.3)*14*v+v*v*16;
          const dx=cos(13*u+p.i)*8*v;
          const x=spot.x+dx,y=spot.y+dy;
          mote(ctx,x,y,20,col,amp*.082);
          mote(ctx,x,y,6,col,amp*.49);
          if(j%3===0)mote(ctx,x-4*v,y-2*dy,5.9,col,.76*amp);
          if(j%5===0)glint(ctx,x+5*v,y-13*v,1.3+4*v,pearl,amp*.85,u*2);
        }
      }
      if(heat>.001)for(const q of dust){
        const sample=t-q.u*.56;
        if(sample<p.start||sample>p.beat)continue;
        const path=p.path(sample),d=q.u,fade=(1-d)**1.55;
        const phi=path.u*13.3+q.k*6.283+3*t;
        const rad=(3+24*d)*(q.z+.16);
        const px=path.x+rad*cos(phi), py=path.y+rad*sin(phi)+58*d*d;
        const size=(1.85+q.size**3*6.8)*(.84+.74*q.v);
        mote(ctx,px,py,size,q.k<.14?pearl:col,fade*(1.02+.4*q.v));
        if(q.size>.936)glint(ctx,px,py,size*(.56+.34*q.v),pearl,fade*.82,phi*.04);
      }
      if(age<0)continue;
      const fade=S(0,.065,age)*(1-S(.39,1.38,age));
      const spread=S(.005,.615,age);
      glow(ctx,pt.x,pt.y,b.tall*(.07+spread*.163),b.tall*(.064+spread*.19),col,.152*fade);
      // Light travels both ways from the selected layer, with individual facets
      // circling the cone instead of a static recolour of its silhouette.
      for(let n=0;n<192;n++){
        const q=dust[n],f=n/192,turn=f*PI*2.37+age*5.46+1.7*p.i;
        const rig=clamp(age*1.35-f*.37);
        const yy=clamp(p.d.y+(f-.5)*(.10+.63*rig)+(q.z-.5)*.11,.055,.945);
        const wide=b.tall*(.022+yy*.334)*(1+.21*q.size),z=sin(turn);
        const a=spread**.6;
        const px=mix(pt.x,b.cx+cos(turn)*wide,a);
        const py=mix(pt.y,b.top+b.tall*yy+wide*z*.145,a);
        const factor=fade*(.32+.64*rig)*(.64+.33*z);
        mote(ctx,px,py,5+6.2*q.v,col,factor);
        if(q.k>.88)glint(ctx,px,py,7.1*q.size,col,factor,.23);
      }
      for(const q of dust){
        const dr=age*(.73+q.v*.46);
        const yy=clamp(p.d.y+(q.u-.5)*(.08+dr*1.02),.02,.99);
        const rad=b.tall*(.036+yy*.313)*(.62+.42*q.z);
        const turn=q.a*.65+dr*6.60+p.i*3.619;
        const z=sin(turn),x=b.cx+cos(turn)*rad,y=b.top+b.tall*yy+z*rad*.105;
        const px=mix(pt.x,x,spread),py=mix(pt.y,y,spread);
        const light=fade*(.35+.66*q.v)*(.62+.37*z);
        mote(ctx,px,py,2.55+9*q.size**3,col,1.29*light);
        if(q.size>.952)glint(ctx,px,py,4.5,pearl,light,.26+q.k);
      }
    }
    ctx.restore();
  }

  // Use the moving camera and pinhole projection actually shipped in 0.11.0,
  // including the gold, rose and silver explosions inside the canopy.
  const originalTop=window.__sourceTop||(window.__sourceTop=drawTopStar);
  let activeBox=b,starOpacity=1;
  drawTopStar=(ink,x,y,rad,light,col)=>{
    const socket=Math.abs(activeBox.cx-x)<.01&&Math.abs(activeBox.top-y)<.01;
    if(socket&&starOpacity<.001)return;
    return originalTop(ink,x,y,rad,socket?light*starOpacity:light,col);
  };
  formationView=(box,s)=>{
    const v=original(box,s),camera=v.box.camera;
    if(camera?.inside)camera.aim+=.123*S(2.88,3.29,camera.seconds)*(1-S(4.30,4.82,camera.seconds));
    activeBox=v.box;
    return v;
  };
  // Keep the approach clear and carry the opening into a single spaced finale.
  const projectFestival=window.__baseFestival||(window.__baseFestival=festivalProjection);
  festivalProjection=(box,s,f)=>{
    const p=projectFestival(box,s,f);
    p.power*=f.at<4.65?.35:f.at<5.9?.68:.90;
    if(f.at>6&&f.radius>.195){
      p.y+=h*.051*(1-S(.26,.47,f.y));
      p.radius*=.944;
    }
    return p;
  };
  const originalFire=window.__baseFire||(window.__baseFire=fireProjection);
  fireProjection=(box,s,f)=>{
    const p=originalFire(box,s,f);
    if(!f.recipe) {
      p.x=w*f.x;p.y=h*f.y;p.radius=h*f.radius;
      p.power*=f.soft*(1-S(3.51,4.95,s.time-f.time));
    }
    return p;
  };
  const blooms=[
    [12.817,.255,.306,2,.257,1.07],
    [13.913,.768,.283,0,.266,1.15],
    [14.975,.154,.381,1,.175,.89]
  ].map(([cue,x,y,kind,sz,soft],i)=>{
    const a=makeSkyFire(x,y,T+cue,kind,(.251+i*.59)%1);
    a.radius=sz;a.soft=soft;a.echo=null;return a;
  });
  // The two existing light sculptures only arrive after the whole sky is open.
  const looks=[
    {enter:17.582,front:18.432,leave:19.407,back:20.444,ink:[151,205,255],scale:85},
    {enter:19.409,front:20.285,leave:21.74,back:22.50,ink:[255,196,112],scale:94}
  ];
  const noise=()=>rng()+rng()+rng()-1.5;
  function crystal(j){
    const n=3950;
    return Array.from({length:n},(_,i)=>{
      const m=i%6,f=rng(),a=m*PI/3+PI*.5;
      let x,y,z;
      if(j===0) {
        const k=i%5,foot=k===0||i%7<=1?f:k<3?.46:.718;
        const u=k===0||i%7<=1?0:f*(k<3?.287:.22),v=(k%2===1?1:-1)*u*.791;
        x=cos(a)*(foot+u*.61)-sin(a)*v;y=sin(a)*(foot+u*.61)+cos(a)*v;z=.066*sin(f*PI*6)+noise()*.033;
      } else if(j===1){
        const vert=k=>{let d=k*PI/5-PI/2,rad=k%2===0?1:.464;return [cos(d)*rad,sin(d)*rad]};
        const k=Math.floor(rng()*10),one=vert(k),two=vert(k+1),l=i%4===0?rng()**.54:i%4===1?1:.93+.071*rng();
        x=mix(one[0],two[0],f)*l;y=mix(one[1],two[1],f)*l;z=(1-l)*(i%2?-.41:.41)+.033*noise();
      }
      const d=i%12===0?.231:.021;
      return {x:x+noise()*d,y:y+noise()*d,z:z+noise()*d,a:rng()*PI*2,tint:rng(),size:rng(),spread:rng(),pace:rng()};
    });
  }
  looks.forEach((q,j)=>q.dust=crystal(j));
  const darken=(ink,x,y,r1,r2,strength)=>{
    ink.save();ink.globalCompositeOperation='source-over';glow(ink,x,y,r1,r2,[4,8,21],strength);ink.restore();
  };
  function portraitOfLight(t,look,j){
    const {enter,front,leave,back,ink,scale}=look;
    if(t<=enter||t>=back)return;
    const p=S(enter,front,t),q=S(leave,back,t),a=p*(1-q),v=(t-enter)/(back-enter);
    const cx=w*(j===0?.361-.041*sin(PI*v):.623+.042*sin(PI*v));
    const cy=h*(j===0?.446:.323)+13*cos(PI*v);
    const yaw=(p-1)*1.03+q*.78+.225*sin(3.75*v-.77);
    const sn=sin(yaw),cn=cos(yaw),roll=(v-.54)*(.236)+.068*sin(5.7*v);
    const radius=scale*(.159+1.076*p**.68)*(1-.7*q)*(1+.018*sin(PI*v));
    ctx.save();ctx.scale(r,r);
    darken(ctx,cx,cy,w*.34,h*.62,.51*a);
    ctx.globalCompositeOperation='lighter';
    mote(ctx,cx,cy,105,ink,.52*a);
    glow(ctx,cx,cy,191,189,ink,.268*a);
    const shine=peak(t,front,.184);
    glow(ctx,cx,cy,232,3.2,ink,.26*shine);
    for(const z of look.dust){
      const u=z.x*cn+z.z*sn,depth=z.z*cn-z.x*sn;
      const flight=(1-p)*z.spread*.68+q*(.36+z.spread*.94);
      const parallax=1/(1-.35*depth);
      const x=cx+radius*parallax*(u*cos(roll)-z.y*sin(roll)+flight*cos(z.a));
      const y=cy+radius*parallax*(z.y*cos(roll)+u*sin(roll)+flight*sin(z.a)+q*q*.18);
      const flicker=(.5+.5*cos(4.2*t+z.a+v*z.pace*8))**3;
      const light=(.49+.86*flicker+.14*shine)*(.79+.33*z.pace+.17*depth)*a;
      const color=z.tint<.21?pearl:ink;
      const r=(2.65+z.size**3*6.5)*parallax;
      mote(ctx,x,y,r,color,light);
      if(z.size>.951){mote(ctx,x,y,r*3.7,ink,light*.54);glint(ctx,x,y,6.7*parallax,pearl,light*.94,.14)}
    }
    ctx.restore();
  }

  function frame(i,preview=false) {
    const t=i/rate,time=t+T,k=cameraClock(t),intro=k<0;
    const first=15.556, fully=17.214, spread=S(first,fully,t);
    const pre=-2.542-.218*t;
    const inner=1.735+.17*S(2.84,3.36,k)-1.923*S(3.57,4.28,k);
    const outer=.395-.231*(t-12.35);
    const angle=mix(mix(pre,inner-2*PI,S(.1,2.28,k)),outer-2*PI,S(4.34,7.73,k));
    const s={time,angle,growth:S(0,9,k),tone:'silver',motion:1,decorating:intro,items:[],ornaments:[],trail:[],drops:[],streamLight:0,
      skyTurn:.11+.26*(t-first)+.46*S(17.61,20.86,t),scatter:spread,expanded:spread>.0001,
      tide:{x:0,y:0,held:false,active:false},galaxyMode:'meteor',crown:null,
      fires:blooms.filter(f=>time>=f.time&&time-f.time<4.96)};
    if(intro)gather(s,t);
    else {
      s.drops=lanes.map(p=>p.d);
      s.crown={x:.5,y:b.top/h,time:time-k};
    }
    if(i===0||preview)scene.flow=null;
    scene.lastTime=time-1/rate;
    scene.skyClock=Math.max(0,t-first-1/rate);
    starOpacity=S(5.55,6.07,k);
    scene.draw(s);
    if(!scene.photon.gl||scene.photon.gl.isContextLost())throw Error('WebGL context lost');
    // Keep a faint initial tree so all four deposits read clearly; its own
    // colour field, not a tint over a flat picture, carries each new pigment.
    ctx.drawImage(scene.background,0,0,W,H);
    ctx.globalAlpha=.42+.40*S(.77,3.42,t)+.18*S(3.50,4.87,t);
    ctx.drawImage(scene.photon.output,0,0,W,H);
    ctx.globalAlpha=1;ctx.drawImage(scene.air,0,0,W,H);
    if(t<4.15)colorLight(t);
    if(spread>=.999)looks.forEach((l,j)=>portraitOfLight(t,l,j));
    // Hold the final gold star in focus under the last sustained note.
    if(t>21.08){
      ctx.save();ctx.fillStyle='rgba(3,8,19,'+(.29*S(21.08,21.78,t))+')';
      ctx.fillRect(0,0,W,H);ctx.restore();
    }
    const lens=activeBox.camera;
    window.__director.last={frame:i,time:t,sceneSeconds:k,pigments:s.drops.length,
      depth:lens?.dive??0,inside:lens?.inside??0,zoom:lens?.zoom??1,
      rise:lens?.rise??0,heading:lens?.yaw??0,angle,wide:1-spread,scatter:spread,
      flake:t>looks[0].enter&&t<looks[0].back,star:t>looks[1].enter&&t<looks[1].back};
    return out.toDataURL('image/jpeg',preview?.957:.988).split(',')[1];
  }
  window.__director={frame};
  return [W,H,!!scene.photon.gl];
})();
