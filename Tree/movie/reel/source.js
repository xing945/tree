const {layer,smooth:S,clamp,mix,glow,mote,glint,pearl,random,palette,
  gold}=Night;
const {sin,cos,PI,exp,hypot}=Math;
const w=1280,h=720,r=1.5,W=w*r,H=h*r,rate=30;
const T=18;

const peak=(t,a,len)=>exp(-(((t-a)/len)**2));
const gate=(t,a,b,c,d)=>S(a,b,t)*(1-S(c,d,t));
const event=(t,k)=>({t,k});

const cameraClock=track([
    [3.810,0],[4.352,.573],[4.825,1.054],[5.428,1.654],
    [6.047,2.159],[6.507,2.449],[7.287,3.293],[7.917,3.74],
    [8.522,4.126],[8.96,4.57],[9.483,5.311],[10.388,6.073],
    [10.993,6.482],[11.93,7.385],[12.251,7.632],[12.857,8.276],
      [13.484,9]
]);

const pickups=[
  [23/30,'silver',.167,.377,.575,-.39,.830],
  [49/30,'rose',.802,.247,.294,.218,.760],
  [73/30,'apricot',.190,.211,.449,-.18,.742],
  [99/30,'amber',.842,.482,.771,.384,.796]
];
let lanes;
const colorIndex=Object.fromEntries(palette.map((p,j)=>[p.id,j]));
const colors={silver:[172,217,255],amber:[255,168,61],rose:[255,96,159],
  apricot:[255,139,95]};

const rng=random(83124);
const dust=Array.from({length:336},()=>({u:rng(),v:rng(),
  a:rng()*Math.PI*2,k:rng(),size:rng(),z:rng()}));
const sky=new MeteorField();
sky.setStage('gather');sky.update(b,0,1);

function ceremonyClock(growth) {
  if (growth <= 0 || growth >= 1) return Night.clamp(growth);
  return 0.5 - Math.sin(Math.asin(1 - 2 * growth) / 3);
}
function ceremonyRise(time) {
  const x = Night.clamp((time - 0.122) / 0.554);
  return x * x * (3 - 2 * x) * 0.54 + x * 0.46;
}

formationView=(box,s)=>{
  const v=original(box,s),camera=v.box.camera;
  if(camera?.inside)camera.aim+=.123*S(2.88,3.29,
    camera.seconds)*(1-S(4.30,4.82,camera.seconds));
  activeBox=v.box;
  return v;
};

function createPhotonCloud() {
  const rand = Night.random(771209);
  const points = new Float32Array(42400 * 8);
  const tiers = 12;
  const fuzz = () => rand() + rand() + rand() - 1.5;
  for (let i = 0; i < points.length; i += 8) {
    const tier = Math.min(tiers - 1, Math.floor(tiers * Math.pow(rand(),
      .63)));
    const height = (tier + .68) / tiers;
    const arms = 7 + Math.floor(tier * .64);
    const a = (Math.floor(rand() * arms) + fuzz() * .49) * Night.tau /
      arms + tier * 2.39996;
    const tip = Math.cos((a - tier * 2.39996) * arms);
    const u = 0.10 + .92 * Math.pow(rand(), .485);
    const crest = Math.sin(a * 3.0 + tier * 4.2);
    let y = height + (u - .70) * (.064 + .057 * height)
        - .028 * Math.sin(Math.PI * u) + .009 * crest + .009 * tip * u
        + fuzz() * (.017 + height * .011);
    let r = (.006 + .316 * Math.pow(height, .944)) * u * (1 + .058 *
      crest + .067 * tip);
    if (rand() < .24) {
      y = .008 + .97 * Math.pow(rand(), .575);
      r = (.006 + .29 * Math.pow(y, .96)) * Math.sqrt(rand());
    }
    if (y < .058) r *= .32 + .68 * Night.smooth(0,.058,y);
    points[i] = r * Math.cos(a);
    points[i + 1] = Night.clamp(y, 0.005, 1.008);
    points[i + 2] = r * Math.sin(a);
    points[i + 3] = rand();
    points[i + 4] = rand();
    points[i + 5] = rand();
    points[i + 6] = rand();
    points[i + 7] = rand();
  }
  return points;
}

function firePath(h, t) {
  const damp = Math.exp(-h.drag * t),
    f = (1 - damp) / h.drag;
  const bend = h.curl * f * f,
    turn = 2 * h.curl * f * damp;
  return {
    x: h.x + h.vx * f - h.vy * bend + h.wind * t * t,
    y: h.y + h.vy * f + h.vx * bend + h.gravity * t * t,
    vx: h.vx * damp - h.vy * turn + 2 * h.wind * t,
    vy: h.vy * damp + h.vx * turn + 2 * h.gravity * t,
  };
}

const blooms=[
  [12.817,.255,.306,2,.257,1.07],
  [13.913,.768,.283,0,.266,1.15],
  [14.975,.154,.381,1,.175,.89]
].map(([cue,x,y,kind,sz,soft],i)=>{
  const a=makeSkyFire(x,y,T+cue,kind,(.251+i*.59)%1);
  a.radius=sz;a.soft=soft;a.echo=null;return a;
});

function view(box,state){
  const turn=state.skyTurn||0, t=state.skyTime||0,
    phone=clamp((1.17-box.w/box.h)/.65);
  const tilt=.247+.107*Math.sin(turn*.87+.087*t)+.044*phone;
  const roll=-.428-.26*phone+.225*Math.sin(.95*turn+.105*t);
  return {t,turn,tilt,roll,phone,x:.445+.049*phone+.048*Math.sin(turn+
    .084*t),
    y:.364+.035*phone+.029*Math.sin(.115*t-.71*turn)};
}

function project(box,cam,cloud,i,out) {
  const r=cloud[i], h=cloud[i+2], group=cloud[i+3];
  const speed=group<0?.033+.036*(1+group):.069+.153/(1+5.7*r);
  const phase=group<0 ? cam.t*speed : .097*cam.t+
    (speed-.097)*6*Math.sin(cam.t/6);
  const a=cloud[i+1]-cam.turn*(group<0?.51+.46*(1+group):1)-phase;
  const u=r*Math.cos(a), d=r*Math.sin(a);
  const scl=1/(1-.32*d);
  const x=u*scl;
  out.x=(cam.x+x*(1+.56*cam.phone))*box.w;
  out.y=(cam.y+(d*cam.tilt+h+u*cam.roll)*scl)*box.h;
  out.depth=d; out.r=r;out.k=group;
  return out;
}

const looks=[
  {enter:17.582,front:18.432,leave:19.407,back:20.444,ink:[151,205,255],
    scale:85},
  {enter:19.409,front:20.285,leave:21.74,back:22.50,ink:[255,196,112],
    scale:94}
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
      x=cos(a)*(foot+u*.61)-sin(a)*v;y=sin(a)*(foot+u*.61)+cos(a)*v;
        z=.066*sin(f*PI*6)+noise()*.033;
    } else if(j===1){
      const vert=k=>{let d=k*PI/5-PI/2,rad=k%2===0?1:.464;
        return [cos(d)*rad,sin(d)*rad]};
      const k=Math.floor(rng()*10),one=vert(k),two=vert(k+1),
        l=i%4===0?rng()**.54:i%4===1?1:.93+.071*rng();
      x=mix(one[0],two[0],f)*l;y=mix(one[1],two[1],f)*l;
        z=(1-l)*(i%2?-.41:.41)+.033*noise();
    }
    const d=i%12===0?.231:.021;
    return {x:x+noise()*d,y:y+noise()*d,z:z+noise()*d,a:rng()*PI*2,
      tint:rng(),size:rng(),spread:rng(),pace:rng()};
  });
}
looks.forEach((q,j)=>q.dust=crystal(j));
