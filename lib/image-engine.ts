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
 const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;const ctx=canvas.getContext('2d');if(!ctx)throw new Error('canvas');if(mime==='image/jpeg'){ctx.fillStyle='#fff';ctx.fillRect(0,0,w,h)}ctx.drawImage(image,0,0,w,h);stage(25);
 const encode=(q:number)=>new Promise<Blob>((resolve,reject)=>canvas.toBlob(b=>b?.type===mime?resolve(b):reject(new Error('format')),mime,q));let best=await encode(.96);const ceiling=target||max;
 if(ceiling&&best.size>ceiling&&mime!=='image/png'){let low=.01,high=.96;best=await encode(low);for(let i=0;i<7;i++){const q=(high+low)/2,b=await encode(q);if(b.size<=ceiling){best=b;low=q}else high=q;stage(30+i*6)}}stage(78);const blob=await growImage(best,Math.max(target,min));const url=URL.createObjectURL(blob);try{const output=new Image();output.src=url;await output.decode();if(output.naturalWidth!==w||output.naturalHeight!==h)throw new Error('decode');stage(100);return {blob,url,width:output.naturalWidth,height:output.naturalHeight}}catch(e){URL.revokeObjectURL(url);throw e}finally{canvas.width=canvas.height=0}
}
