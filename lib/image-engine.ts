// Insert inert, format-native metadata. Never append junk beyond the image end.
function crc32(bytes: Uint8Array) { let c = -1; for (const byte of bytes) { c ^= byte; for(let bit=0;bit<8;bit++) c=(c>>>1)^((c&1)?0xedb88320:0) } return (c^-1)>>>0 }
export async function growImage(blob:Blob, goal:number) {
 const extra=Math.ceil(goal)-blob.size; if(extra<=0)return blob;
 if(goal>128*1024*1024)throw new RangeError('size');
 let parts:BlobPart[]=[];
 if(blob.type==='image/png') {const chunk=new Uint8Array(Math.max(12,extra)),v=new DataView(chunk.buffer);v.setUint32(0,chunk.length-12);chunk.set([112,97,68,100],4);v.setUint32(chunk.length-4,crc32(chunk.subarray(4,-4)));parts=[blob.slice(0,-12),chunk,blob.slice(-12)]}
 else if(blob.type==='image/jpeg'){parts.push(blob.slice(0,2));const count=Math.ceil(extra/65537),total=Math.max(extra,count*4);for(let i=0;i<count;i++){const n=Math.floor(total/count)+(i<total%count?1:0),chunk=new Uint8Array(n);chunk.set([255,254,(n-2)>>8,(n-2)&255]);parts.push(chunk)}parts.push(blob.slice(2))}
 else if(blob.type==='image/webp'){const n=Math.max(8,Math.ceil(extra/2)*2),chunk=new Uint8Array(n),size=new Uint8Array(4);chunk.set([80,65,68,32]);new DataView(chunk.buffer).setUint32(4,n-8,true);new DataView(size.buffer).setUint32(0,blob.size+n-8,true);parts=[blob.slice(0,4),size,blob.slice(8),chunk]}else throw new TypeError('format');
 return new Blob(parts,{type:blob.type});
}
export async function encodeImage(image:HTMLImageElement,w:number,h:number,mime:string,min:number,max:number,target:number,stage:(n:number)=>void){
 if(!Number.isInteger(w)||!Number.isInteger(h)||w<1||h<1||w*h>40000000)throw new RangeError('dimensions');
 const paint=(c:HTMLCanvasElement,cw:number,ch:number)=>{const x=c.getContext('2d');if(!x)throw new Error('canvas');if(mime==='image/jpeg'){x.fillStyle='#fff';x.fillRect(0,0,cw,ch)}x.drawImage(image,0,0,cw,ch)};
 const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;paint(canvas,w,h);stage(12);
 const enc=(c:HTMLCanvasElement)=>(q:number)=>new Promise<Blob>((resolve,reject)=>c.toBlob(b=>b?.type===mime?resolve(b):reject(new Error('format')),mime,q));
 const full=enc(canvas),ceiling=target||max;
 let fit:Blob|null=null,best:Blob;
 if(!ceiling||mime==='image/png'){best=await full(.96);stage(70)}
 else{
  // Calibrate the quality search on a half-resolution probe: encoded size
  // scales with area, so a probe costs a quarter of a full-price encode and
  // ×4 estimates the full size. Full price is paid at most twice.
  const hw=Math.max(1,w>>1),hh=Math.max(1,h>>1),pc=document.createElement('canvas');pc.width=hw;pc.height=hh;paint(pc,hw,hh);
  const probe=enc(pc),margin=ceiling*.85,q96=await probe(.96);stage(24);
  if(q96.size*4<=margin){const fb=await full(.96);stage(42);if(fb.size<=ceiling)fit=fb}
  if(!fit){
   let lo=.02,hi=.96,fq=0;
   for(let i=0;i<2;i++){const mid=(lo+hi)/2,b=await probe(mid);stage(30+i*12);if(b.size*4<=margin){fq=mid;lo=mid}else hi=mid}
   const shot=fq>0?fq:.02,fb=await full(shot);stage(78);
   if(fb.size<=ceiling)fit=fb;
   else if(shot>.02){const q2=Math.max(.02,Math.min(.95,shot*(ceiling/fb.size))),fb2=await full(q2);stage(88);fit=fb2.size<=ceiling?fb2:(fb2.size<fb.size?fb2:fb)}
   else fit=fb; // smallest achievable quality still misses the ceiling: keep it and report the deviation
  }
  best=fit as Blob;pc.width=pc.height=0;
 }
 stage(92);const blob=await growImage(best,Math.max(target,min));const url=URL.createObjectURL(blob);
 try{const output=new Image();output.src=url;await output.decode();if(output.naturalWidth!==w||output.naturalHeight!==h)throw new Error('decode');stage(100);return {blob,url,width:output.naturalWidth,height:output.naturalHeight}}catch(e){URL.revokeObjectURL(url);throw e}finally{canvas.width=canvas.height=0}
}
