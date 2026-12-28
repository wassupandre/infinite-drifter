import fs from 'fs';import vm from 'vm';import zlib from 'zlib';import {MeshoptEncoder as E} from 'meshoptimizer';await E.ready;
const w={window:{}};vm.runInNewContext(fs.readFileSync('carro_original.js','utf8'),w);const C=w.window.CAR;let b=Buffer.from(C.data,'base64');const ab=b.buffer.slice(b.byteOffset,b.byteOffset+b.length);let t=0,V=0;
for(const p of C.parts){const I=new Uint32Array(p.b?new Uint32Array(ab,p.x,p.i):new Uint16Array(ab,p.x,p.i)),L=new Uint32Array(p.b?new Uint32Array(ab,p.y,p.z):new Uint16Array(ab,p.y,p.z)),J=new Uint32Array(I);V+=p.v;
 const [re,n]=E.reorderMesh(J,true,true);const v=new Uint8Array(n*12),d=new DataView(v.buffer),q=new Int16Array(ab,p.p,p.v*4),nn=new Int8Array(ab,p.n,p.v*4);for(let i=0;i<p.v;i++){const k=re[i];if(k===0xffffffff)continue;for(let a=0;a<3;a++){d.setInt16(k*12+a*2,Math.round(q[i*4+a]/4),true);d.setInt8(k*12+8+a,nn[i*4+a])}}
 const M=L.map(x=>re[x]);const x=[E.encodeVertexBuffer(v,n,12),E.encodeIndexBuffer(new Uint8Array(J.buffer),J.length,4),E.encodeIndexBuffer(new Uint8Array(M.buffer),M.length,4)];t+=x.reduce((s,y)=>s+y.length,0);p._=x;p.n_=n}

const P=C.parts.map(p=>({g:p.g,m:p.m,v:p.i&&new Set(new Uint32Array(p.b?new Uint32Array(ab,p.x,p.i):new Uint16Array(ab,p.x,p.i))).size,i:p.i,z:p.z,t:p._.map(x=>x.length)}));
C.parts.forEach((p,k)=>{P[k].v=p.n_});
const all=Buffer.concat(C.parts.flatMap(p=>p._.map(x=>Buffer.from(x))));
fs.writeFileSync('../car.js','// Mustang otimizado a partir do OBJ enviado. Compactado com meshoptimizer: por peca, vertices (0,4 mm), faces e faces da versao leve\nwindow.CAR='+JSON.stringify({wheels:C.wheels,parts:P,data:all.toString('base64')})+';');
console.log('ok',P.reduce((s,p)=>s+p.v,0),'verts');