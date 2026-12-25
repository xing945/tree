// A browser-only player for the 650-frame camera track. No camera, server or media files required.
(()=>{
  'use strict';
  const $=id=>document.getElementById(id),stage=$('stage'),bar=$('bar');
  if(!window.__director){$('status').textContent='未能启动 WebGL。请用支持硬件加速的电脑浏览器打开，或先看制作手册里的实拍演示。';bar.remove();return;}
  const draw=document.createElement('canvas'),ink=draw.getContext('2d');
  const sheet=document.createElement('canvas'),pens=sheet.getContext('2d');
  draw.width=600;draw.height=1080;draw.id='letters';
  sheet.width=1200;sheet.height=5400;pens.scale(2,2);
  const cw=6.92;
  for(const [j,line] of treeScroll.rows.entries()){
    const y=44+j*15;
    pens.font='10px Menlo,Consolas,monospace';pens.textAlign='right';pens.fillStyle='#71849b';
    pens.fillText(String(j+1),59,y);
    pens.textAlign='left';pens.font='11.5px Menlo,Consolas,monospace';
    for(const m of line.matchAll(/'[^']*'|[a-zA-Z_$][\w$]*|\d*\.\d+|\d+|=>|\S/g)){
      const a=m[0];
      pens.fillStyle=/^(const|let|function|new|=>)$/.test(a)?'#79bbff':
        /^(if|for|else|return)$/.test(a)?'#e9a0ee':
        a.startsWith("'")?'#ff9d7f':/^(?:\d|\.\d)/.test(a)?(j>=10&&j<=16||j>=102&&j<=106?'#ff9d7f':'#b5d996'):
        /^[A-Z]/.test(a)?'#61dabd':/^[a-z_]/.test(a)?(line[m.index+a.length]==='('?'#ffdf95':'#a3e2ff'):'#b9ccdd';
      pens.fillText(a,78+cw*m.index,y);
    }
  }
  const fade=ink.createLinearGradient(0,0,0,1080);
  fade.addColorStop(0,'transparent');fade.addColorStop(.067,'#fff');fade.addColorStop(.84,'#fff');fade.addColorStop(.97,'transparent');
  const dark=ink.createLinearGradient(0,0,600,0);
  dark.addColorStop(0,'rgba(4,11,23,.19)');dark.addColorStop(1,'rgba(4,11,23,0)');
  let index=0,playing=false,start=0,show=true,raf=0,timer,first=true;
  const seek=$('scrub'),toggle=$('toggle'),layer=$('layer');
  const showCode=()=>{
    ink.clearRect(0,0,600,1080);
    if(!show)return;
    ink.fillStyle=dark;ink.fillRect(0,0,600,1080);
    ink.globalAlpha=.68;
    ink.drawImage(sheet,0,treeScroll.px[index]*2,1200,2160,0,0,600,1080);
    ink.globalAlpha=1;ink.globalCompositeOperation='destination-in';ink.fillStyle=fade;
    ink.fillRect(0,0,600,1080);ink.globalCompositeOperation='source-over';
  };
  function paint(i,jump=false){
    index=i;
    const c=__director.frame(i,jump);
    if(first){first=false;c.id='tree';stage.append(c,draw);$('status').hidden=true;bar.hidden=false;}
    showCode();
    seek.value=String(index);
    $('time').value=(index/30).toFixed(2)+' s';
  }
  function wake(){
    clearTimeout(timer);bar.classList.remove('rest');
    if(playing)timer=setTimeout(()=>bar.classList.add('rest'),1850);
  }
  function stop(){
    cancelAnimationFrame(raf);playing=false;toggle.textContent=index===649?'再看':'播放';wake();
  }
  function loop(now){
    if(!playing)return;
    const f=Math.max(0,Math.min(649,Math.floor((now-start)*.03)));
    if(f!==index)paint(f);
    if(f===649)stop();else raf=requestAnimationFrame(loop);
  }
  function play(){
    if(playing)return;
    if(index>=649)paint(0,true);
    playing=true;start=performance.now()-index*(1000/30);toggle.textContent='暂停';wake();
    raf=requestAnimationFrame(loop);
  }
  const flip=()=>playing?stop():play();
  toggle.onclick=stage.onclick=flip;
  $('again').onclick=()=>{stop();paint(0,true);play();};
  layer.onclick=()=>{show=!show;showCode();layer.textContent=show?'隐藏代码':'显示代码';};
  seek.oninput=()=>{stop();paint(Number(seek.value),true);stop();};
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stop();});
  document.addEventListener('pointermove',wake,{passive:true});
  document.addEventListener('keydown',e=>{if(e.code==='Space'&&e.target===document.body){e.preventDefault();flip();}});
  paint(0,true);
  if(!matchMedia('(prefers-reduced-motion: reduce)').matches)play();
})();
