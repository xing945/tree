// The launcher supplies the absolute project root and the numeric Ego Lite space.
// Keep each seq frame and camera data together, in display order.
const task=await taskSpace(TASK_ID),page=task.page('p1'),fs=await import('node:fs/promises');
async function read(expression){
  const r=await page.cdp('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true},{timeout:25000});
  if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description||'Evaluation failed');
  return r.result.value;
}
const source=await fs.readFile(base+'/movie/film.js','utf8');
console.log('Recording',await read(source));
const dir=base+'/frames',poses=[];
await fs.mkdir(dir,{recursive:true});
const start=Date.now();
for(let i=0;i<650;i++) {
  const [pic,last]=await read('[__director.frame('+i+'),__director.last]');
  const frame=Buffer.from(pic,'base64');
  if(frame.length<16000||frame[0]!==255||frame[1]!==216||i!==last.frame)throw new Error('Bad frame '+i);
  await fs.writeFile(dir+'/'+String(i).padStart(4,'0')+'.jpg',frame,{flag:'wx'});
  poses.push(last);
  if ((i+1)%100===0||i===649)console.log(i+1,(Date.now()-start)/1000);
}
await fs.writeFile(base+'/frames/poses.json',JSON.stringify(poses),{flag:'wx'});
