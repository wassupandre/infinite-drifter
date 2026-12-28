// Refinamento gráfico: ruído procedural, relevo, rugosidade, oclusão, céu HDR, sombras suaves,
// reflexo planar, translucidez, luz volumétrica, desfoque de movimento e correção de cor.
window.criaVisual = (T, R, cena, cam, { sol, farol, toque }) => {
  const V3 = (x, y, z) => new T.Vector3(x, y, z), MEIO = T.HalfFloatType;

  // ================= Sombras suaves =================
  // Penumbra larga quando quem faz a sombra está longe do chão, nítida perto do contato
  { const C = T.ShaderChunk, a = C.shadowmap_pars_fragment.indexOf('vec2 texelSize = vec2( 1.0 ) / shadowMapSize;'), b = C.shadowmap_pars_fragment.indexOf(') * 0.2;', a);
    if (a > 0 && b > a) C.shadowmap_pars_fragment = C.shadowmap_pars_fragment.slice(0, a) + `vec2 tx = shadowRadius / shadowMapSize; float phi = interleavedGradientNoise( gl_FragCoord.xy ) * PI2, longe = 0.0, som = 0.0;
      if ( shadowRadius < 1.5 ) { for ( int i = 0; i < 4; i ++ ) som += texture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( i, 4, phi ) * tx * 2.2, shadowCoord.z ) ); shadow = som * 0.25; } else { // aparelhos móveis: 4 leituras em vez de 12
      for ( int i = 0; i < 4; i ++ ) longe += texture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( i, 4, phi ) * tx * 5.0, shadowCoord.z - 0.009 ) );
      vec2 raio = tx * mix( 6.0, 1.1, smoothstep( 0.1, 1.0, longe * 0.25 ) );
      for ( int i = 0; i < 8; i ++ ) som += texture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( i, 8, phi ) * raio, shadowCoord.z ) );
      shadow = som * 0.125; }` + C.shadowmap_pars_fragment.slice(b + 8); }

  // ================= Passe de tela cheia =================
  const qC = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1), qG = new T.BufferGeometry(); qG.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)); qG.setAttribute('uv', new T.Float32BufferAttribute([0, 0, 2, 0, 0, 2], 2));
  const qM = new T.Mesh(qG), qS = new T.Scene(); qM.frustumCulled = false; qS.add(qM);
  const passe = (mat, rt) => { const a = R.getRenderTarget(); qM.material = mat; R.setRenderTarget(rt); R.render(qS, qC); R.setRenderTarget(a); };
  const tela = (uniforms, frag, defines = {}) => new T.ShaderMaterial({ uniforms, defines, depthTest: false, depthWrite: false, toneMapped: false, vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: 'varying vec2 vUv;\n' + frag });

  // ================= Ruído procedural =================
  const RUIDO = `float hR(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
  float nR(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hR(i),hR(i+vec2(1.,0.)),f.x),mix(hR(i+vec2(0.,1.)),hR(i+vec2(1.,1.)),f.x),f.y);}
  float fR(vec2 p){return nR(p)*.55+nR(p*2.13+17.)*.29+nR(p*4.31+41.)*.16;}\n`;
  // Alturas que se repetem sem emenda; delas saem o relevo (normal), a oclusão e a rugosidade
  const TIPO = { asfalto: [0, 2.2, .88, .2], terra: [1, 3.2, .9, .15], mato: [2, 3.6, .84, .25], neve: [3, 2.4, .62, .45], brita: [4, 4.6, .82, .3], madeira: [5, 2.2, .78, .3], concreto: [6, 1.8, .8, .3] }, prontas = {};
  const mTex = tela({ tipo: { value: 0 }, saida: { value: 0 }, f: { value: 1 }, ru: { value: new T.Vector2() } }, `uniform int tipo,saida;uniform float f;uniform vec2 ru;
  float h(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
  float n(vec2 p,vec2 e){vec2 i=floor(p),k=fract(p);k=k*k*k*(k*(k*6.-15.)+10.);return mix(mix(h(mod(i,e)),h(mod(i+vec2(1.,0.),e)),k.x),mix(h(mod(i+vec2(0.,1.),e)),h(mod(i+vec2(1.,1.),e)),k.x),k.y);}
  float fb(vec2 u,vec2 e){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*n(u*e+float(i)*7.*0.,e);e*=2.;a*=.5;}return s;}
  vec2 w(vec2 p,float e){vec2 i=floor(p),k=fract(p);float a=9.,b=9.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(x,y),c=mod(i+g,e);vec2 o=vec2(h(c+3.1),h(c+71.7));float d=length(g+o-k);if(d<a){b=a;a=d;}else if(d<b)b=d;}return vec2(a,b);}
  float alt(vec2 u){
    if(tipo==0){vec2 a=w(u*64.,64.),b=w(u*110.,110.);float g=fb(u,vec2(6.)),t=abs(fb(u+.07*fb(u,vec2(9.)),vec2(4.))-.47);return .42*(1.-smoothstep(.1,.62,a.x))+.22*(1.-smoothstep(.1,.6,b.x))+.35*g-.55*smoothstep(.011,.0,t)*smoothstep(.45,.6,fb(u+.37,vec2(3.)));}
    if(tipo==1){vec2 a=w(u*26.,26.);float g=fb(u,vec2(5.));return .7*g+.09*sin(6.28318*(u.y*11.+1.6*n(u*4.,vec2(4.))))+.4*(1.-smoothstep(.06,.3,a.x))*step(.62,h(floor(u*13.)));}
    if(tipo==2){float g=fb(u,vec2(6.));vec2 a=w(u*vec2(46.),46.);return .5*g+.35*n(u*vec2(150.,34.),vec2(150.,34.))+.35*(1.-smoothstep(.0,.55,a.x));}
    if(tipo==3)return .8*n(u*4.,vec2(4.))+.32*fb(u,vec2(9.))+.07*n(u*170.,vec2(170.));
    if(tipo==4){vec2 a=w(u*13.,13.),b=w(u*31.,31.);return max(.95*sqrt(max(0.,1.-a.x*a.x*2.6)),.6*sqrt(max(0.,1.-b.x*b.x*3.2)))+.15*fb(u,vec2(20.));}
    if(tipo==5)return .55*n(u*vec2(5.,60.)+.0,vec2(5.,60.))+.3*n(u*vec2(9.,130.),vec2(9.,130.))+.2*fb(u,vec2(4.));
    vec2 a=w(u*20.,20.);return .7*fb(u,vec2(5.))-.35*(1.-smoothstep(.05,.22,a.x))*step(.6,h(floor(u*10.)))+.2*n(u*140.,vec2(140.));}
  void main(){float e=1./512.,c=alt(vUv);
    if(saida==0){vec2 d=vec2(alt(vUv+vec2(e,0.))-alt(vUv-vec2(e,0.)),alt(vUv+vec2(0.,e))-alt(vUv-vec2(0.,e)))*f;gl_FragColor=vec4(normalize(vec3(-d,1.))*.5+.5,1.);return;}
    float m=0.;for(int i=0;i<8;i++){float a=float(i)*.7854;m+=alt(vUv+vec2(cos(a),sin(a))*(i%2==0?.006:.014));}m/=8.;
    float ao=clamp(1.-(m-c)*2.6,.25,1.);gl_FragColor=vec4(ao,clamp(ru.x+ru.y*(m-c)*3.+(fb(vUv+.5,vec2(8.))-.48)*ru.y*1.6,.08,1.),0.,1.);}`);
  function mapas(tipo, rx = 1, ry = rx) { return prontas[tipo + rx + ry] ??= (() => { const [n, f, r, v] = TIPO[tipo], faz = saida => {
    const rt = new T.WebGLRenderTarget(512, 512, { depthBuffer: false, generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter, magFilter: T.LinearFilter, wrapS: T.RepeatWrapping, wrapT: T.RepeatWrapping, anisotropy: toque ? 4 : 8 });
    const U = mTex.uniforms; U.tipo.value = n; U.saida.value = saida; U.f.value = f; U.ru.value.set(r, v); passe(mTex, rt); rt.texture.repeat.set(rx, ry); return rt.texture; }; return { n: faz(0), o: faz(1) }; })(); }
  // Liga relevo, rugosidade e oclusão em um material
  function reveste(m, tipo, rx, ry, k = 1, ao = 1) { const t = mapas(tipo, rx, ry), novo = !m.normalMap; m.normalMap = t.n; m.roughnessMap = m.aoMap = t.o; m.normalScale.set(k, k); m.aoMapIntensity = ao; if (novo) m.needsUpdate = true; return m; }

  // ================= Materiais do cenário =================
  const G = { bio: { value: V3(0, 1, 0) }, tempo: { value: 0 }, onda: { value: 1 }, reflT: { value: null }, reflM: { value: new T.Matrix4() }, reflK: { value: 0 }, plano: { value: new T.Vector4(0, 1, 0, 0) }, foco: { value: V3(0, 0, 0) }, poca: { value: 0 }, seco: { value: .1 }, sssCor: { value: V3(1, 1, 1) }, sssK: { value: 1 }, neveK: { value: 0 } };
  // O ruído dos materiais é calculado uma vez, aqui, e vira textura: no shader custa uma leitura em vez de dezenas de contas
  const RN = 256, RU = 32, ruA = new Uint8Array(RN * RN); { const h = new Float32Array(128 * 128).map(() => Math.random()), n = (x, y, m) => { const i = Math.floor(x), j = Math.floor(y); let a = x - i, b = y - j; a = a * a * (3 - 2 * a); b = b * b * (3 - 2 * b); const q = (u, v) => h[((v % m + m) % m) * 128 + (u % m + m) % m]; return (q(i, j) * (1 - a) + q(i + 1, j) * a) * (1 - b) + (q(i, j + 1) * (1 - a) + q(i + 1, j + 1) * a) * b; };
    for (let y = 0; y < RN; y++) for (let x = 0; x < RN; x++) { const u = x / RN * RU, v = y / RN * RU; ruA[y * RN + x] = 255 * (n(u, v, 32) * .55 + n(u * 2 + 5, v * 2 + 9, 64) * .29 + n(u * 4 + 3, v * 4 + 7, 128) * .16); } }
  const ruT = new T.DataTexture(ruA, RN, RN, T.RedFormat); ruT.wrapS = ruT.wrapT = T.RepeatWrapping; ruT.minFilter = T.LinearMipmapLinearFilter; ruT.magFilter = T.LinearFilter; ruT.generateMipmaps = true; ruT.needsUpdate = true; G.ruT = { value: ruT };
  const ruido = (x, z) => { const u = ((x / RU % 1) + 1) % 1 * RN | 0, v = ((z / RU % 1) + 1) % 1 * RN | 0; return ruA[v * RN + u] / 255; }, molhado = (x, z) => ruido(x * .27 + 3, z * .27 + 3) > 1 - G.poca.value * .62; // o mesmo que o shader usa para as poças
  // Dois cenários ao mesmo tempo: como a pista sempre avança para -z, a mistura depende só da posição no mundo, com borda irregular
  const BIO = 'uniform vec3 bio,cor2;uniform sampler2D map2,nor2,ocl2;uniform vec2 par2;float bK=0.;\n', bioK = n => `if(bio.z>.5){bK=smoothstep(.25,.75,(-vMu.z-bio.x)/(bio.y-bio.x)+(fT(vMu.xz*.07)*.65+fT(vMu.xz*.31+7.)*.35-.5)*${n.toFixed(2)});if(bK>.003)diffuseColor.rgb=mix(diffuseColor.rgb,cor2*texture2D(map2,vMapUv).rgb,bK);}`;
  const novaMistura = m => m.userData.mix ??= { bio: G.bio, map2: { value: null }, nor2: { value: null }, ocl2: { value: null }, cor2: { value: V3(1, 1, 1) }, par2: { value: new T.Vector2(1, 1) } };
  const suave = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); }, bioEm = (x, z) => { const b = G.bio.value; return b.z < .5 ? 0 : suave(.25, .75, (-z - b.x) / (b.y - b.x) + (ruido(x * .07, z * .07) * .65 + ruido(x * .31 + 7, z * .31 + 7) * .35 - .5) * .5); };
  // Segundo cenário de um material: textura, relevo, cor e rugosidade para onde ele vai mudar
  function mistura(m, map, tipo, rx, cor, rug, k) { const u = novaMistura(m), t = mapas(tipo, rx, rx); u.map2.value = map; u.nor2.value = t.n; u.ocl2.value = t.o; u.cor2.value.set(cor.r, cor.g, cor.b); u.par2.value.set(rug, k); }
  let nMat = 0;
  // macro: manchas grandes de ruído que escondem a repetição; molha: poças e reflexo; folha: luz atravessando; neve: luz espalhada na neve
  function vivo(m, { macro = 0, molha = false, folha = false, neve = false, mix = 0 } = {}) {
    const antes = m.onBeforeCompile, id = `vivo${nMat++}`; m.customProgramCacheKey = () => id;
    m.onBeforeCompile = (s, r) => { antes?.call(m, s, r); Object.assign(s.uniforms, G);
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vMu;varying float vAl;').replace('#include <project_vertex>', '#include <project_vertex>\n{vec4 q=vec4(transformed,1.);\n#ifdef USE_INSTANCING\nq=instanceMatrix*q;\n#endif\nvMu=(modelMatrix*q).xyz;vAl=position.y;}');
      let f = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vMu;varying float vAl;uniform sampler2D reflT;uniform mat4 reflM;uniform float reflK,poca,seco,sssK,neveK;uniform vec4 plano;uniform vec3 foco,sssCor;uniform sampler2D ruT;\n#define fT(p) texture2D(ruT,(p)*.03125).r\n');
      if (macro) f = f.replace('#include <map_fragment>', `#include <map_fragment>\nfloat mR=fT(vMu.xz*.085)*.62+fT(vMu.xz*.41+9.)*.38;diffuseColor.rgb*=1.+${macro.toFixed(2)}*(mR-.5)*2.;`);
      if (molha) f = f.replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\nfloat agua=poca>0.?smoothstep(1.-poca*.62,1.-poca*.62+.09,fT(vMu.xz*.27+3.)):0.;roughnessFactor=mix(roughnessFactor,.07,agua);diffuseColor.rgb*=1.-.42*agua;`)
        .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal=normalize(mix(normal,nonPerturbedNormal,agua*.94));')
        .replace('#include <opaque_fragment>', `if(reflK>0.){vec4 rc=reflM*vec4(vMu,1.);vec3 nW=inverseTransformDirection(normal,viewMatrix)-inverseTransformDirection(nonPerturbedNormal,viewMatrix);vec2 ru=rc.xy/rc.w+nW.xz*.1;
          float nv=saturate(dot(normal,geometryViewDir)),fr=.16+.84*pow(1.-nv,4.),lo=smoothstep(58.,22.,distance(vMu,foco))*smoothstep(1.1,.25,abs(dot(plano.xyz,vMu)+plano.w));
          outgoingLight=mix(outgoingLight,textureLod(reflT,ru,mix(3.6,.3,agua)).rgb,reflK*lo*fr*mix(seco,1.,agua));}\n#include <opaque_fragment>`);
      if (folha) f = f.replace('#include <aomap_fragment>', '#include <aomap_fragment>\nreflectedLight.indirectDiffuse*=mix(.5,1.,smoothstep(-.2,1.6,vAl));');
      if (folha || neve) f = f.replace('#include <lights_fragment_begin>', `#include <lights_fragment_begin>\n#if NUM_DIR_LIGHTS > 0\n{vec3 lS=directionalLights[0].direction,cS=directionalLights[0].color;float so=directLight.color.r/max(cS.r,1e-4);
        ${folha ? 'float fo=max(smoothstep(.015,.09,diffuseColor.g-diffuseColor.r),smoothstep(.62,.85,min(diffuseColor.r,diffuseColor.g))*.7),tr=pow(saturate(dot(geometryViewDir,-normalize(lS+geometryNormal*.35))),3.)*1.5+saturate(-dot(geometryNormal,lS))*.6;reflectedLight.directDiffuse+=cS*mix(.35,1.,so)*tr*fo*sssK*sssCor*diffuseColor.rgb*RECIPROCAL_PI;' : 'reflectedLight.directDiffuse+=neveK*cS*sssCor*diffuseColor.rgb*RECIPROCAL_PI*(.26*(1.-so)+.12*(1.-saturate(dot(geometryNormal,lS))));'}}\n#endif`);
      if (mix) { Object.assign(s.uniforms, novaMistura(m)); const N = T.ShaderChunk.normal_fragment_maps.replace('mapN.xy *= normalScale;', 'if(bK>.003){vec3 m2=texture2D(nor2,vNormalMapUv).xyz*2.-1.;m2.xy*=par2.y;mapN=mix(mapN,m2,bK);}mapN.xy*=normalScale;');
        f = f.replace('void main() {', BIO + 'void main() {').replace('#include <map_fragment>', '#include <map_fragment>\n' + bioK(mix)).replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nif(bK>.003)roughnessFactor=mix(roughnessFactor,par2.x*texture2D(ocl2,vRoughnessMapUv).g,bK);')
          .replace('#include <normal_fragment_maps>', N).replace('#include <aomap_fragment>', T.ShaderChunk.aomap_fragment.replace('texture2D( aoMap, vAoMapUv ).r', 'mix(texture2D(aoMap,vAoMapUv).r,texture2D(ocl2,vAoMapUv).r,bK)')); }
      s.fragmentShader = f; }; m.needsUpdate = true; return m; }
  // Água dos lagos: ondas pequenas de ruído que andam; a chuva agita
  function agua(m) { m.customProgramCacheKey = () => 'agua'; m.onBeforeCompile = s => { Object.assign(s.uniforms, { ruT: G.ruT, tempo: G.tempo, onda: G.onda });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vMu;').replace('#include <project_vertex>', '#include <project_vertex>\nvMu=(modelMatrix*vec4(transformed,1.)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vMu;uniform sampler2D ruT;uniform float tempo,onda;float hA(vec2 p){return texture2D(ruT,(p*.8+tempo*vec2(.35,.2))*.03125).r+.6*texture2D(ruT,(p*2.3-tempo*vec2(.3,.55))*.03125).r;}')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n{vec2 p=vMu.xz;float h=hA(p),e=.3;vec3 g=vec3(h-hA(p+vec2(e,0.)),0.,h-hA(p+vec2(0.,e)))*onda;normal=normalize(normal+(viewMatrix*vec4(g,0.)).xyz);diffuseColor.rgb*=.75+.45*h;}'); }; return m; }

  // ================= Versões simples para o que está longe =================
  const longes = new Map(), envM = { value: V3(1, 1, 1) };
  function longe(m) { let l = longes.get(m); if (l) return l; l = new T.MeshLambertMaterial({ vertexColors: m.vertexColors, side: m.side, flatShading: m.flatShading, map: m.map, color: m.color }); const X = m.userData.mix; l.customProgramCacheKey = () => X ? 'longeB' : 'longe'; l.onBeforeCompile = s => { s.uniforms.envM = envM; if (X) { Object.assign(s.uniforms, X, { ruT: G.ruT }); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vMu;').replace('#include <project_vertex>', '#include <project_vertex>\nvMu=(modelMatrix*vec4(transformed,1.)).xyz;'); s.fragmentShader = s.fragmentShader.replace('void main() {', 'varying vec3 vMu;uniform sampler2D ruT;\n#define fT(p) texture2D(ruT,(p)*.03125).r\n' + BIO + 'void main() {').replace('#include <map_fragment>', '#include <map_fragment>\n' + bioK(.5)); } s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 envM;').replace('#include <lights_fragment_begin>', '#include <lights_fragment_begin>\nirradiance+=envM;'); }; longes.set(m, l); return l; }
  const sincroniza = () => { for (const [m, l] of longes) { l.map = m.map; l.color.copy(m.color); } };

  // ================= Céu HDR =================
  // Panorama em ponto flutuante: degradê, sol, nuvens, serras e estrelas. Serve de fundo e de luz ambiente
  const CEU = { deserto: { z: [0x3f6f9e, 0x3b3a68, 0x070b20], nuvem: .5, serra: [.075, 0x7a5a48], sss: [1.1, 1, .55], neve: 0, poca: 0, seco: .16, dens: .0017 },
    selva: { z: [0x4f8fa8, 0x4b5a6e, 0x07121f], nuvem: .72, serra: [.1, 0x3f5f3c], sss: [1.25, 1.35, .4], neve: 0, poca: .52, seco: .12, dens: .0021 },
    gelo: { z: [0x3d7dbd, 0x55609e, 0x050c24], nuvem: .55, serra: [.13, 0x8fa8c4], sss: [.55, .85, 1.35], neve: 1, poca: .46, seco: .22, dens: .0013 } };
  const rCeu = new T.WebGLRenderTarget(1024, 512, { type: MEIO, depthBuffer: false, wrapS: T.RepeatWrapping }); rCeu.texture.mapping = T.EquirectangularReflectionMapping; const rCeu2 = rCeu.clone(); rCeu2.texture.mapping = T.EquirectangularReflectionMapping; const rCeuL = new T.WebGLRenderTarget(512, 256, { type: MEIO, depthBuffer: false, wrapS: T.RepeatWrapping }); rCeuL.texture.mapping = T.EquirectangularReflectionMapping; let falta = 0;
  const uCeu = { hor: { value: new T.Color() }, zen: { value: new T.Color() }, corS: { value: new T.Color() }, serra: { value: new T.Color() }, dS: { value: V3(0, 1, 0) }, nuv: { value: .5 }, alt: { value: .08 }, noite: { value: 0 } };
  const mCeu = tela(uCeu, `uniform vec3 hor,zen,corS,serra,dS;uniform float nuv,alt,noite;\n${RUIDO}
  void main(){float a=(vUv.x-.5)*6.283185,b=(vUv.y-.5)*3.141593;vec3 d=vec3(cos(b)*cos(a),sin(b),cos(b)*sin(a));float y=d.y,s=max(0.,dot(d,dS));
    vec3 c=mix(hor,zen,pow(clamp(y,0.,1.),.5));c+=corS*(pow(s,6.)*.16+pow(s,60.)*.45)*(1.-.85*noite)+corS*smoothstep(.9988,.9996,s)*mix(26.,7.,noite);
    if(y>0.){vec2 e=vec2(a*max(.35,cos(b)),b)*150.;float r=hR(floor(e));c+=noite*step(.9945,r)*smoothstep(.42,.12,length(fract(e)-.5))*(.35+fract(r*777.))*smoothstep(.08,.4,y)*vec3(.9,.95,1.2)*1.4;
      vec2 p=d.xz/(y+.16)*1.1;float n=fR(p)+.22*fR(p*4.6)-.11,k=smoothstep(1.02-nuv*.72,1.3-nuv*.62,n+.1)*smoothstep(.02,.22,y),l=fR(p+dS.xz*.22);
      vec3 cn=mix(hor*1.12,zen,.18)+corS*(.2+.5*pow(s,4.))*clamp(.5+(n-l)*2.4,0.,1.)*(1.-.94*noite);c=mix(c,cn,k*.85);}
    vec2 az=normalize(d.xz+1e-5);float m1=alt*(.35+.9*fR(az*3.1+5.)),m2=alt*(.15+.75*fR(az*6.3+21.));
    c=mix(c,mix(hor,serra*length(hor)*.8,.4),smoothstep(m1+.004,m1-.004,y));c=mix(c,mix(hor,serra*length(hor)*.62,.22),smoothstep(m2+.004,m2-.004,y));
    c=mix(c,hor,smoothstep(.03,.0,y));c=mix(c,hor*serra*1.6+hor*.12,smoothstep(0.,-.12,y));gl_FragColor=vec4(c,1.);}`);
  const domo = new T.Mesh(new T.SphereGeometry(1, 32, 20), new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, uniforms: { m: { value: rCeu.texture }, m2: { value: rCeu2.texture }, kk: { value: 0 }, nub: { value: 0 }, nev: { value: cena.fog.color } }, vertexShader: 'varying vec3 d;void main(){d=position;vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);gl_Position=vec4(p.xy,p.w*.99999,p.w);}',
    fragmentShader: 'uniform sampler2D m,m2;uniform float kk,nub;uniform vec3 nev;varying vec3 d;void main(){vec3 n=normalize(d);float k=smoothstep(0.,.05,n.y);n.y=max(n.y,.0015);n=normalize(n);vec2 u=vec2(atan(n.z,n.x)*.15915494+.5,asin(n.y)*.31830989+.5);vec3 c=textureLod(m,u,0.).rgb;if(kk>0.)c=mix(c,textureLod(m2,u,0.).rgb,kk);c=mix(c,nev*mix(1.,.72,smoothstep(0.,.5,n.y))+min(c,vec3(1.))*.1,nub);gl_FragColor=vec4(mix(nev,c,k),1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' }));
  domo.frustumCulled = false; domo.renderOrder = 20; // por último: só pinta onde nada cobriu
  cena.add(domo);
  const pm = new T.PMREMGenerator(R); let rEnv = null; const cA = new T.Color(), cB = new T.Color();
  const slots = [{ rt: rCeu, id: '', t: -9 }, { rt: rCeu2, id: '', t: -9 }], tema = { C: {}, t: 0, cor: null }; let luzCh = '';
  const mm = (a, b, k) => a + (b - a) * k, U3 = (o, a, b, k) => o.set(mm(a[0], b[0], k), mm(a[1], b[1], k), mm(a[2], b[2], k)), zenDe = (o, C, t) => { const x = Math.min(1, Math.max(0, t)) * 2, i = Math.min(1, x | 0); return o.set(C.z[i]).lerp(cB.set(C.z[i + 1]), x - i); };
  function preparaCeu(A, B, k, t, hor, corSol, dir, nub) { const U = uCeu; U.hor.value.copy(hor); zenDe(U.zen.value, A, t); if (k) U.zen.value.lerp(zenDe(cA, B, t), k); U.corS.value.copy(corSol).multiplyScalar((1.5 - .7 * t) * (1 - .85 * nub)); U.serra.value.set(A.serra[1]); if (k) U.serra.value.lerp(cA.set(B.serra[1]), k); U.alt.value = mm(A.serra[0], B.serra[0], k); U.dS.value.copy(dir).normalize(); U.nuv.value = mm(A.nuvem, B.nuvem, k); U.noite.value = Math.max(0, Math.min(1, t) * 2 - 1); if (nub) U.zen.value.lerp(cA.copy(hor).multiplyScalar(.72), nub); }
  // Um panorama por cenário; na mudança, o fundo mistura os dois ponto a ponto
  function slot(id, t, l, dir, outro) { const s = slots.find(s => s.id === id) || slots.find(s => s !== outro && s.id !== outro?.id); if (s.id !== id || Math.abs(t - s.t) >= .08) { preparaCeu(CEU[id], CEU[id], 0, t, l.hor, l.cor, dir, 0); passe(mCeu, s.rt); s.id = id; s.t = t; } return s; }
  function ceu({ A, B, k, t, lA, lB, hor, cor, dir, chu, dentro }) { const a = CEU[A], b = B ? CEU[B] : a; if (!B) k = 0;
    tema.t = t; tema.C.dens = mm(a.dens, b.dens, k) * (1 + .6 * chu); tema.cor = [COR[A], COR[B || A], k]; U3(G.sssCor.value, a.sss, b.sss, k); G.neveK.value = mm(a.neve, b.neve, k); G.poca.value = Math.min(.68, mm(a.poca, b.poca, k) + .36 * chu); G.seco.value = mm(a.seco, b.seco, k) + .22 * chu;
    { const q = cena.environmentIntensity * Math.PI * .5; zenDe(cA, a, t); if (k) { const x = cA.clone(); zenDe(cA, b, t); cA.lerp(x, 1 - k); } envM.value.set((hor.r + cA.r) * q, (hor.g + cA.g) * q, (hor.b + cA.b) * q); }
    const sA = slot(A, t, lA, dir), sB = B ? slot(B, t, lB, dir, sA) : null, D = domo.material.uniforms; D.m.value = sA.rt.texture; D.m2.value = (sB || sA).rt.texture; D.kk.value = k; D.nub.value = chu * .82;
    const ch = [A, B, Math.round(k * 7), Math.round(t / .08), Math.round(chu * 3)].join(); if (ch !== luzCh && !falta) { const ja = !rEnv; luzCh = ch; pedido = [a, b, k, t, hor.clone(), cor.clone(), dir, chu * .8]; falta = 2; if (ja) luzCeu(); } }
  let pedido = null; function luzCeu() { falta = 0; preparaCeu(...pedido); passe(mCeu, rCeuL); const a = rEnv; rEnv = pm.fromEquirectangular(rCeuL.texture, rEnv); if (a && a !== rEnv) a.dispose(); cena.environment = rEnv.texture; }

  // ================= Reflexo planar =================
  const espelho = new T.PerspectiveCamera(), rRef = new T.WebGLRenderTarget(4, 4, { type: MEIO, generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter }), nP = V3(0, 1, 0), pP = V3(0, 0, 0), v1 = V3(), v2 = V3(), v3 = V3(), pl = new T.Plane(), v4 = new T.Vector4(), q4 = new T.Vector4(); G.reflT.value = rRef.texture;
  espelho.layers.set(1); cena.traverse(o => { if (o.isLight) o.layers.enable(1); }); farol.layers.enable(1); domo.layers.enable(1); // as mesmas luzes nas duas câmeras: senão cada material seria compilado duas vezes
  let kRef = 0, vezR = 0, temAgua = false;
  const reflete = o => o.traverse(m => m.layers.enable(1));
  function espelha(e) { // e: posição do carro, altura e inclinação da pista
    if (!(vezR % 6)) { temAgua = false; if (G.poca.value) for (let d = 3; d < 46 && !temAgua; d += 3) for (let l = -5; l <= 5; l += 2.5) if (molhado(e.x - Math.sin(e.rumo) * d + Math.cos(e.rumo) * l, e.z - Math.cos(e.rumo) * d - Math.sin(e.rumo) * l)) { temAgua = true; break; } } vezR++;
    const alvo = e.reflexo && Q.reflexo && temAgua ? 1 : 0; kRef += (alvo - kRef) * .12; // só desenha o reflexo se houver água por perto
    if (kRef < .02 && !alvo) { G.reflK.value = 0; return; } G.reflK.value = kRef;
    if (Q.reflexo < .4 && vezR % 2 && kRef > .5) return; // no celular, um quadro sim e outro não
    nP.lerp(v1.set(e.sl * Math.sin(e.rumo), 1, e.sl * Math.cos(e.rumo)).normalize(), .3).normalize(); pP.set(e.x, e.y, e.z); G.foco.value.copy(pP); G.plano.value.set(nP.x, nP.y, nP.z, -nP.dot(pP));
    v1.setFromMatrixPosition(cam.matrixWorld); const d = v2.copy(v1).sub(pP).dot(nP); if (d < .3) return; const olho = v1.clone().addScaledVector(nP, -2 * d);
    v2.set(0, 0, -1).applyQuaternion(cam.quaternion); v2.addScaledVector(nP, -2 * v2.dot(nP)); v3.set(0, 1, 0).applyQuaternion(cam.quaternion); v3.addScaledVector(nP, -2 * v3.dot(nP));
    espelho.position.copy(olho); espelho.up.copy(v3); espelho.lookAt(v2.add(olho)); espelho.fov = cam.fov; espelho.aspect = cam.aspect; espelho.near = cam.near; espelho.far = Q.reflexo < .4 ? 55 : 85; espelho.updateProjectionMatrix(); espelho.updateMatrixWorld(); espelho.matrixWorldInverse.copy(espelho.matrixWorld).invert();
    G.reflM.value.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(espelho.projectionMatrix).multiply(espelho.matrixWorldInverse);
    pl.setFromNormalAndCoplanarPoint(nP, pP).applyMatrix4(espelho.matrixWorldInverse); v4.set(pl.normal.x, pl.normal.y, pl.normal.z, pl.constant); const M = espelho.projectionMatrix, e2 = M.elements; q4.set((Math.sign(v4.x) + e2[8]) / e2[0], (Math.sign(v4.y) + e2[9]) / e2[5], -1, (1 + e2[10]) / e2[14]); v4.multiplyScalar(2 / v4.dot(q4)); e2[2] = v4.x; e2[6] = v4.y; e2[10] = v4.z + 1; e2[14] = v4.w; espelho.projectionMatrixInverse.copy(M).invert();
    const s = R.shadowMap.autoUpdate; R.shadowMap.autoUpdate = false; R.setRenderTarget(rRef); R.clear(); R.render(cena, espelho); R.setRenderTarget(null); R.shadowMap.autoUpdate = s; }

  // ================= Luz volumétrica, oclusão, desfoque e cor =================
  let rCena = null, rL1 = null, rL2 = null, W = 0, H = 0, dpr = 1, temAntes = false; const VP = new T.Matrix4(), iVP = new T.Matrix4(), aVP = new T.Matrix4(), carroI = new T.Matrix4(), olhoA = V3(), dF = V3(), MONTA = `uniform sampler2D tD;uniform mat4 iVP;uniform vec3 olho;vec3 mundo(vec2 u,float d){vec4 p=iVP*vec4(vec3(u,d)*2.-1.,1.);return p.xyz/p.w;}\n`;
  const comum = { tD: { value: null }, iVP: { value: iVP }, olho: { value: V3() } };
  const mLuz = tela({ ...comum, sM: { value: null }, sMat: { value: sol.shadow.matrix }, dS: { value: V3() }, corS: { value: new T.Color() }, dens: { value: 0 }, fP: { value: V3() }, fD: { value: V3() }, fK: { value: 0 }, base: { value: 0 }, px: { value: new T.Vector2() } }, `${MONTA}uniform highp sampler2DShadow sM;uniform mat4 sMat;uniform vec3 dS,corS,fP,fD;uniform float dens,fK,base;uniform vec2 px;
  float ign(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
  void main(){float d=texture2D(tD,vUv).r;vec3 p=mundo(vUv,d),r=p-olho;float L=length(r);r/=L;float j=ign(gl_FragCoord.xy);
    float ao=1.;if(d<.9999&&L<90.){vec3 dx=mundo(vUv+vec2(px.x,0.),texture2D(tD,vUv+vec2(px.x,0.)).r)-p,ex=p-mundo(vUv-vec2(px.x,0.),texture2D(tD,vUv-vec2(px.x,0.)).r),dy=mundo(vUv+vec2(0.,px.y),texture2D(tD,vUv+vec2(0.,px.y)).r)-p,ey=p-mundo(vUv-vec2(0.,px.y),texture2D(tD,vUv-vec2(0.,px.y)).r);
      if(dot(ex,ex)<dot(dx,dx))dx=ex;if(dot(ey,ey)<dot(dy,dy))dy=ey;vec3 n=normalize(cross(dx,dy));if(dot(n,r)>0.)n=-n;float o=0.,ra=clamp(.62/L,.006,.09);
      for(int i=0;i<AOS;i++){float a=(float(i)+j)*2.399963*1.7,k=ra*sqrt((float(i)+.5)/float(AOS));vec2 u=vUv+vec2(cos(a)*px.x/px.y,sin(a))*k;vec3 v=mundo(u,texture2D(tD,u).r)-p;float q=dot(v,v);o+=max(0.,dot(v,n)-.02-.0012*L)/(q+.02)*smoothstep(2.4,.0,q)*sqrt(q+.0001);}
      ao=clamp(1.-1.35*o/float(AOS),.3,1.);ao=mix(ao,1.,smoothstep(45.,90.,L));}
    float fim=min(L,64.),dt=fim/float(PASSOS),c=dot(r,dS),fase=.42+.85*pow(max(0.,c*.5+.5),5.);vec3 s=vec3(0.);
    for(int i=0;i<PASSOS;i++){vec3 q=olho+r*dt*(float(i)+j);vec4 k=sMat*vec4(q,1.);float l=1.;if(all(greaterThan(k.xy,vec2(0.)))&&all(lessThan(k.xy,vec2(1.)))&&k.z<1.)l=texture(sM,vec3(k.xy,k.z-.001));
      float h=exp(-max(0.,q.y-base)*.13);s+=corS*l*fase*h*dens*dt;vec3 f=q-fP;float m=length(f),z=dot(f/m,fD);s+=vec3(1.,.82,.55)*fK*smoothstep(.86,.985,z)/(1.+m*m*.05)*smoothstep(26.,8.,m)*dt;}
    gl_FragColor=vec4(s,ao);}`, { PASSOS: 14, AOS: 7 });
  const mBorra = tela({ ...comum, tL: { value: null }, px: { value: new T.Vector2() } }, `${MONTA}uniform sampler2D tL;uniform vec2 px;void main(){float d0=texture2D(tD,vUv).r;float z0=1./(1.0001-d0);vec4 s=vec4(0.);float w=0.;for(int y=-2;y<2;y++)for(int x=-2;x<2;x++){vec2 u=vUv+(vec2(x,y)+.5)*px;float z=1./(1.0001-texture2D(tD,u).r),k=exp(-abs(z-z0)/z0*14.)+.001;s+=texture2D(tL,u)*k;w+=k;}gl_FragColor=s/w;}`);
  const mFim = tela({ ...comum, tC: { value: null }, tL: { value: null }, aVP: { value: aVP }, carro: { value: carroI }, bor: { value: 0 }, exp: { value: 1.05 }, t: { value: 0 }, somb: { value: V3() }, alta: { value: V3(1, 1, 1) }, sat: { value: 1 }, cont: { value: 1 }, noite: { value: 0 }, asp: { value: 1 }, temL: { value: 1 }, nit: { value: 0 }, cx: { value: new T.Vector4() }, dc: { value: new T.Vector4(1.12, 1.75, -2.65, 2.65) }, px: { value: new T.Vector2() } }, `${MONTA}uniform sampler2D tC,tL;uniform mat4 aVP,carro;uniform float bor,exp,t,sat,cont,asp,noite,temL,nit;uniform vec4 cx,dc;uniform vec2 px;uniform vec3 somb,alta;
  bool noCarro(vec3 p){vec3 q=(carro*vec4(p,1.)).xyz;return abs(q.x)<dc.x&&q.y>.06&&q.y<dc.y&&q.z>dc.z&&q.z<dc.w;}
  float lu(vec3 c){float l=dot(c,vec3(.3,.59,.11));return l/(1.+l);}
  bool naCaixa(vec2 u){return u.x>cx.x&&u.y>cx.y&&u.x<cx.z&&u.y<cx.w;}
  vec3 aces(vec3 c){c*=exp/.6;c=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777)*c;vec3 a=c*(c+.0245786)-.000090537,b=c*(.983729*c+.4329510)+.238081;return clamp(mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602)*(a/b),0.,1.);}
  float gr(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
  void main(){float d=texture2D(tD,vUv).r;vec3 c=texture2D(tC,vUv).rgb;bool borrou=false;
    if(bor>0.){vec3 p=mundo(vUv,d);if(!naCaixa(vUv)||!noCarro(p)){vec4 a=aVP*vec4(p,1.);if(a.w>.1){vec2 v=(vUv-(a.xy/a.w*.5+.5))*bor;float l=length(v*vec2(asp,1.));v*=min(1.,.05/max(l,1e-5));
      if(l>.0008){float w=1.,j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));for(int i=0;i<BORR;i++){vec2 u=vUv+v*((float(i)+j)/float(BORR)-.5);if(u.x<0.||u.x>1.||u.y<0.||u.y>1.)continue;if(naCaixa(u)&&noCarro(mundo(u,texture2D(tD,u).r)))continue;c+=texture2D(tC,u).rgb;w+=1.;}c/=w;borrou=w>1.;}}}}
    if(nit>0.&&!borrou){vec3 a=texture2D(tC,vUv+vec2(px.x,0.)).rgb,b=texture2D(tC,vUv-vec2(px.x,0.)).rgb,e=texture2D(tC,vUv+vec2(0.,px.y)).rgb,f=texture2D(tC,vUv-vec2(0.,px.y)).rgb;
      float la=lu(a),lb=lu(b),le=lu(e),lf=lu(f),lc=lu(c),mi=min(lc,min(min(la,lb),min(le,lf))),ma=max(lc,max(max(la,lb),max(le,lf)));
      if(ma-mi>max(.035,ma*.14)){vec2 g=vec2(la-lb,le-lf),t=normalize(vec2(-g.y,g.x)+1e-5)*px;c=(c+(texture2D(tC,vUv+t*.75).rgb+texture2D(tC,vUv-t*.75).rgb)*1.5)*.25;} // borda: suaviza ao longo dela
      else c=clamp(c+(c*4.-a-b-e-f)*nit,min(min(a,b),min(min(e,f),c)),max(max(a,b),max(max(e,f),c)));} // resto: devolve a nitidez perdida na resolução menor
    if(temL>0.){vec4 l=texture2D(tL,vUv);c=c*l.a+l.rgb;}
    c=aces(max(c,0.));float y=dot(c,vec3(.2126,.7152,.0722));c=mix(vec3(y),c,sat);c*=mix(vec3(1.),alta,smoothstep(.05,.8,y));c+=somb*(1.-y)*(1.-y)*smoothstep(0.,.05,y+.02);
    c=pow(max(c,0.),vec3(1./2.2));c=mix(c,c*c*(3.-2.*c),cont);vec2 q=(vUv-.5)*vec2(min(asp,1.5),1.);c*=1.-.42*smoothstep(.28,1.1,length(q))*(1.+.3*noite);c+=(gr(vUv+fract(t))-.5)*.016;gl_FragColor=vec4(clamp(c,0.,1.),1.);}`, { BORR: 8 });
  // Cor de cada mapa: sombras, luzes, saturação e contraste
  const COR = { deserto: [[-.006, .006, .02], [1.05, 1, .92], 1.05, .28], selva: [[-.004, .012, .008], [1.04, 1.02, .92], 1.08, .28], gelo: [[-.006, .004, .022], [1.03, 1, .97], 1.06, .28] };

  // ================= Qualidade =================
  // malha/material: a partir de quantos metros entram as versões simples; vista: até onde a pista é montada
  const NIV = [{ pos: 1, reflexo: 0, luz: 0, msaa: 0, borr: 1, passos: 1, ao: 1, carroLeve: 1, malha: 30, material: 30, vista: 95, nevoa: [50, 175] }, { pos: 1, carroLeve: 1, msaa: 0, luz: .25, passos: 6, ao: 4, borr: 4, reflexo: .25, malha: 45, material: 55, vista: 115, nevoa: [60, 210] }, { pos: 1, msaa: 2, luz: .4, passos: 10, ao: 6, borr: 7, reflexo: .4, malha: 75, material: 100, vista: 145, nevoa: [70, 260] }]; let Q = NIV[0], borrao = true;
  // Cor da cena em 32 bits por ponto, em vez de 64, onde o aparelho aceita
  const compacto = T.UnsignedInt101111Type && R.extensions.has('EXT_color_buffer_float'); let tipoC = compacto ? { type: T.UnsignedInt101111Type, format: T.RGBFormat } : { type: MEIO };
  let semAlvo = false; // aparelho sem alvo em ponto flutuante: desenho direto
  function alvos() { rCena?.depthTexture?.dispose(); rCena?.dispose(); rL1?.dispose(); rL2?.dispose(); rCena = rL1 = rL2 = null; temAntes = false; const w = Math.max(1, Math.round(W * dpr)), h = Math.max(1, Math.round(H * dpr)); if (semAlvo || !W) return;
    rCena = new T.WebGLRenderTarget(w, h, { ...tipoC, samples: dpr > 1.3 ? 0 : Q.msaa, depthTexture: new T.DepthTexture(w, h, T.UnsignedIntType) }); const a = Math.max(2, Math.round(w * Q.luz)), b = Math.max(2, Math.round(h * Q.luz)); rL1 = new T.WebGLRenderTarget(a, b, { type: MEIO, depthBuffer: false }); rL2 = rL1.clone();
    comum.tD.value = rCena.depthTexture; for (const m of [mLuz, mBorra, mFim]) m.uniforms.tD.value = rCena.depthTexture; mLuz.uniforms.px.value.set(1 / a, 1 / b); mBorra.uniforms.px.value.set(1 / a, 1 / b); mFim.uniforms.px.value.set(1 / w, 1 / h); mFim.uniforms.nit.value = dpr < Math.min(devicePixelRatio || 1, 2) - .05 ? .16 : .07; rRef.setSize(Math.max(8, Math.round(w * (Q.reflexo || .01))), Math.max(8, Math.round(h * (Q.reflexo || .01)))); }
  function nivel(n) { Q = NIV[n]; [cena.fog.near, cena.fog.far] = Q.nevoa; cam.far = Q.nevoa[1] + 30; cam.updateProjectionMatrix(); if (Q.pos) { mLuz.defines.PASSOS = Q.passos; mLuz.defines.AOS = Q.ao; mFim.defines.BORR = Q.borr; mLuz.needsUpdate = mFim.needsUpdate = true; } if (!Q.reflexo) G.reflK.value = kRef = 0; alvos(); }
  function tamanho(w, h, p) { if (w === W && h === H && p === dpr) return; W = w; H = h; dpr = p; alvos(); }
  // Se o aparelho não aceitar o alvo em ponto flutuante, volta para o desenho direto
  const aceita = () => { if (!rCena) return; R.setRenderTarget(rCena); const g = R.getContext(), ok = g.checkFramebufferStatus(g.FRAMEBUFFER) === g.FRAMEBUFFER_COMPLETE; R.setRenderTarget(null); if (!ok && tipoC.format) { tipoC = { type: MEIO }; alvos(); aceita(); } else if (!ok) { semAlvo = true; alvos(); } };
  // Compila sem travar: o navegador trabalha em paralelo e avisa quando terminou
  const compilaA = o => { aceita(); R.setRenderTarget(rCena); let p; try { p = R.compileAsync(o, cam, cena); } catch { p = Promise.resolve(); } R.setRenderTarget(null); return Promise.race([p, new Promise(r => setTimeout(r, 15000))]); };
  // Desenha as amostras uma vez num alvo minúsculo: prepara também os materiais do mapa de sombra
  const mini = new T.WebGLRenderTarget(8, 8, { type: MEIO }), aqueceSombra = (g, l) => { g.position.copy(l.target.position); g.updateMatrixWorld(true); const v = []; for (const f of cena.children) if (f !== g && !f.isLight && f.visible) { v.push(f); f.visible = false; } R.setRenderTarget(mini); R.render(cena, cam); R.render(cena, cam); R.setRenderTarget(null); for (const f of v) f.visible = true; };
  const compila = () => { aceita(); R.setRenderTarget(rCena); R.compile(cena, cam); R.setRenderTarget(null); };

  function render(dt, e) { cam.updateMatrixWorld(); G.tempo.value += dt; if (falta && !--falta) luzCeu(); // um quadro depois do céu, para dividir o trabalho
   
    if (!rCena) { R.render(cena, cam); return; }
    espelha(e); R.setRenderTarget(rCena); R.render(cena, cam); R.setRenderTarget(null);
    VP.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); iVP.copy(VP).invert(); const o = comum.olho.value.setFromMatrixPosition(cam.matrixWorld), t = tema.t, sM = sol.shadow.map?.depthTexture, L = mLuz.uniforms, F = mFim.uniforms;
    if (sM && Q.luz) { L.sM.value = sM; L.dS.value.copy(sol.position).sub(sol.target.position).normalize(); L.corS.value.copy(sol.color).multiplyScalar(sol.intensity); L.dens.value = tema.C.dens * (1 + .5 * t); L.base.value = e.y; farol.getWorldPosition(L.fP.value); farol.target.getWorldPosition(dF); L.fD.value.copy(dF).sub(L.fP.value).normalize(); L.fK.value = .004 + .05 * t * t; passe(mLuz, rL1); mBorra.uniforms.tL.value = rL1.texture; passe(mBorra, rL2); }
    F.temL.value = sM && Q.luz ? 1 : 0; F.tC.value = rCena.texture; F.tL.value = rL2.texture; F.asp.value = W / H; F.t.value = (F.t.value + .137) % 1; F.exp.value = R.toneMappingExposure * (1 + .22 * t);
    const [a, b, k] = tema.cor || [COR.deserto, COR.deserto, 0]; U3(F.somb.value, a[0], b[0], k).multiplyScalar(1 + t); U3(F.alta.value, a[1], b[1], k); F.sat.value = mm(a[2], b[2], k); F.cont.value = mm(a[3], b[3], k); F.noite.value = t;
    F.bor.value = borrao && Q.luz && temAntes && dt > .002 && o.distanceTo(olhoA) < 6 ? Math.min(1.2, .3 / 60 / dt) : 0; carroI.copy(e.carro.matrixWorld).invert(); { let a = 9, b = 9, x = -9, y = -9; for (let i = 0; i < 8; i++) { v1.set((i & 1 ? 1 : -1) * (F.dc.value.x + .08), i & 2 ? F.dc.value.y + .05 : 0, i & 4 ? F.dc.value.w + .1 : F.dc.value.z - .1).applyMatrix4(e.carro.matrixWorld).project(cam); a = Math.min(a, v1.x); x = Math.max(x, v1.x); b = Math.min(b, v1.y); y = Math.max(y, v1.y); } F.cx.value.set(a * .5 + .5, b * .5 + .5, x * .5 + .5, y * .5 + .5); } passe(mFim, null);
    if (dt > .002) { aVP.copy(VP); olhoA.copy(o); temAntes = true; } }

  return { mistura, bioEm, agua, pele: mapas, medida: d => mFim.uniforms.dc.value.set(...d), reveste, vivo, ceu, longe, sincroniza, compilaA, aqueceSombra, reflete, nivel, tamanho, render, compila, G, get Q() { return Q; }, get borrao() { return borrao; }, set borrao(v) { borrao = v; }, corta: () => { temAntes = false; }, _: { rRef, rL2, rCeu, get rCena() { return rCena; } } };
};
