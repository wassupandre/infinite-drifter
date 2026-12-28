import fs from 'fs'; import vm from 'vm'; import { MeshoptSimplifier as S } from 'meshoptimizer';
await S.ready; const f='../car.js', src=fs.readFileSync(f,'utf8'), w={window:{}}; vm.runInNewContext(src,w); const C=w.window.CAR;
let b=Buffer.from(C.data,'base64'); if (b.length%4) b=Buffer.concat([b,Buffer.alloc(4-b.length%4)]); const ab=b.buffer.slice(b.byteOffset,b.byteOffset+b.length); let fim=b.length, ex=[], a=0,d=0;
const mult=p=>p.g.startsWith('wheel')?4:p.g.startsWith('cal')?2:1;
for(const p of C.parts){ if(p.y!=null) throw 'ja tem'; const q=new Int16Array(ab,p.p,p.v*4),P=new Float32Array(p.v*3); for(let i=0;i<p.v;i++)for(let k=0;k<3;k++)P[i*3+k]=q[i*4+k]/10000;
  if(p.x%2) throw 'x'; const I=new Uint32Array(p.b?new Uint32Array(ab,p.x,p.i):new Uint16Array(ab,p.x,p.i)); const erro=p.g==='body'&&p.m==='paint'?.012:.02;
  // junta vértices na mesma posição só para decidir o que simplificar
  const pinta=p.m==='paint'||p.m==='glass'; let J=I; if(!pinta){const M=new Map(),rp=new Uint32Array(p.v);for(let i=0;i<p.v;i++){const k=q[i*4]+','+q[i*4+1]+','+q[i*4+2];if(!M.has(k))M.set(k,i);rp[i]=M.get(k)}J=I.map(v=>rp[v])}
  const alvo=Math.max(36,Math.floor(p.i*(pinta?.24:p.g==='body'?.14:.3)/3)*3),lim=erro/S.getScale(P,3); let [r]=S.simplify(J,P,3,alvo,lim); if(r.length>alvo*1.6)[r]=S.simplifySloppy(J,P,3,null,alvo,lim*2);
  const o=p.b?new Uint32Array(r):new Uint16Array(r); while(fim%4){ex.push(Buffer.alloc(1));fim++} p.y=fim; p.z=o.length; ex.push(Buffer.from(o.buffer)); fim+=o.byteLength; a+=p.i/3*mult(p); d+=p.z/3*mult(p); console.log(p.g,p.m,p.i/3,'->',p.z/3); }
console.log('total',a|0,'->',d|0); C.data=Buffer.concat([b,...ex]).toString('base64'); const {data,...resto}=C;
fs.writeFileSync('../car.js','// Mustang otimizado a partir do OBJ enviado (posicoes em 0,1 mm); y e z: indices da versao leve\nwindow.CAR='+JSON.stringify(resto).slice(0,-1)+',"data": "'+C.data+'"};');
