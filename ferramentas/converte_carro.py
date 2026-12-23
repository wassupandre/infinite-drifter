# Converte o OBJ original do Mustang no car.js usado pelo jogo.
# Requer Python 3 e: pip install numpy scipy fast-simplification
import numpy as np, base64, json, collections, fast_simplification as fs
import sys,os
if len(sys.argv)<2:sys.exit("Uso: python converte_carro.py caminho/do/modelo.obj")
F=sys.argv[1]
V=[];N=[];o=m=None;S=collections.OrderedDict()
SKIP=('Wheels_Cyl','Front_Head_Light_P','alights','Light_','Light.0','Background','Arches','Front_Bumper','Front_Bottom','Brake_Vents','Rear_Number_Plate_slot','Exhaust_Cut','Door_Panel',"Front_Low_light_cut")
for l in open(F,errors='replace'):
    if l[:2]=='v ':V.append([float(x) for x in l.split()[1:4]])
    elif l[:3]=='vn ':N.append([float(x) for x in l.split()[1:4]])
    elif l[:2]=='o ':o=l[2:].strip()
    elif l[:7]=='usemtl ':m=l[7:].strip()
    elif l[:2]=='f ' and not o.startswith(SKIP):
        c=[t.split('/') for t in l.split()[1:]]
        p=[int(t[0])-1 for t in c];n=[int(t[2])-1 for t in c]
        L=S.setdefault((o,m),[])
        for i in range(1,len(p)-1):L.append((p[0],p[i],p[i+1],n[0],n[i],n[i+1]))
V=np.array(V);N=np.array(N)
K=4.79/9.54
MAT={'Gloss_Red':'paint','Windows.001':'glass','Matte_Black':'matte','Gloss_Black':'gloss','Mirror':'chrome','Material.001':'dark','Material.002':'matte','Material.006':'chrome','Glass.001':'lens','White_Light.001':'lamp','Material.007':'lamp','Material.005':'gloss','White_Light.003':'lamp','Glass.002':'lens','Material':'disc'}
RED={'Front_Head_Lights':.25}
G=collections.OrderedDict()   # (group,mat)->list of (pos,nor) corner arrays
def add(g,mat,P,Q):G.setdefault((g,mat),[]).append((P.reshape(-1,3),Q.reshape(-1,3)))
def flat(P,crease=35):
    # normals smoothed inside crease angle
    fn=np.cross(P[:,1]-P[:,0],P[:,2]-P[:,0]);u=fn/np.maximum(np.linalg.norm(fn,axis=1,keepdims=True),1e-12)
    k=np.round(P.reshape(-1,3)*1e4).astype(int);d=collections.defaultdict(list)
    for i,x in enumerate(map(tuple,k)):d[x].append(i//3)
    out=np.zeros((len(P)*3,3));c=np.cos(np.radians(crease))
    for i,x in enumerate(map(tuple,k)):
        js=d[x];s=[j for j in js if u[j]@u[i//3]>c] or [i//3]
        a=fn[s].sum(0);out[i]=a/max(np.linalg.norm(a),1e-12)
    return out
wc={}
rub=np.array(S[('Rubber/Brakes_Circle.004','Matte_Black')])[:,:3]
for side,sx in(('R',1),('L',-1)):
    for ax,sz in(('F',-1),('B',1)):
        T=V[rub];q=T.mean(1);s=T[(q[:,0]*sx>0)&(q[:,2]*sz>0)].reshape(-1,3)
        wc[ax+side]=(s.min(0)+s.max(0))/2;print(ax+side,wc[ax+side]*K,(s.max(0)-s.min(0))/2*K)
off=np.array([0,-min(V[rub].reshape(-1,3)[:,1])*K,-(wc['FR'][2]+wc['BR'][2])/2*K])
for (o,m),L in S.items():
    L=np.array(L);P=V[L[:,:3]];Q=N[L[:,3:]];n0=len(L)
    for k,r in RED.items():
        if o.startswith(k):
            vv,ii=np.unique(L[:,:3],return_inverse=True)
            a,b=fs.simplify(V[vv].astype(np.float32),ii.reshape(-1,3).astype(np.uint32),1-r);P=a[b].astype(float);Q=flat(P).reshape(-1,3,3);break
    if o.startswith(('Grill','Left_and')):
        f=np.cross(P[:,1]-P[:,0],P[:,2]-P[:,0]);f/=np.maximum(np.linalg.norm(f,axis=1,keepdims=True),1e-12);k=f[:,2]<-.5;P=P[k];Q=Q[k]
    if o.startswith('Bolt'):
        from scipy.sparse import coo_matrix;from scipy.sparse.csgraph import connected_components as cc
        i=L[:,:3];M=coo_matrix((np.ones(2*len(i)),(np.r_[i[:,0],i[:,1]],np.r_[i[:,1],i[:,2]])),shape=(len(V),)*2)
        lab=cc(M,False)[1][i[:,0]];box=[]
        for c in np.unique(lab):
            p=P[lab==c].reshape(-1,3);box.append((p.min(0),p.max(0)))
        print('bolts',len(box));T=[]
        for a,b in box:
            c=(a+b)/2;r=(b-a)[1]/2;R=[np.array([0,r*np.cos(k*np.pi/3),r*np.sin(k*np.pi/3)]) for k in range(7)]
            t=np.array([b[0],c[1],c[2]]);h=np.array([(b-a)[0],0,0])
            for k in range(6):T+=[[t,t+R[k],t+R[k+1]],[t+R[k],t+R[k]-h,t+R[k+1]],[t+R[k+1],t+R[k]-h,t+R[k+1]-h]]
        P=np.array(T);Q=flat(P).reshape(-1,3,3)
    mat=MAT[m];print(o,m,n0,len(P),mat)
    wheel=o.startswith(('Rubber','Spokes','Bolt','Hub'))
    if o.startswith(('Body','Bonnet')) :Q=flat(P,38).reshape(-1,3,3)
    if o.startswith('Body') and mat=='paint':
        for x in(.5,.6,.7):
            k=P.reshape(-1,3)*K+off;print('tras',x,[round(float(k[(abs(k[:,0]-x)<.05)&(abs(k[:,1]-y)<.05)][:,2].max(initial=0)),3) for y in(.7,.76,.84,.92,.98)])
    if not wheel:add('body',mat,P*K+off,Q);continue
    q=P.mean(1);cal=mat=='paint'
    for c,w in wc.items():
        sx=1 if c[1]=='R' else -1;sz=-1 if c[0]=='F' else 1
        if not cal and sx<0:continue
        s=(q[:,0]*sx>0)&(q[:,2]*sz>0)
        if s.any():add(('cal'+c) if cal else 'wheel'+c[0],mat,(P[s]-w)*K,Q[s])
buf=b'';meta=[]
def put(a):
    global buf
    while len(buf)%4:buf+=b'\0'
    x=len(buf);buf+=a.tobytes();return x
tot=0
for (g,mat),L in G.items():
    if g in('wheelF','calFR','calFL'):continue # rodas dianteiras do arquivo vem tortas; o jogo usa as traseiras
    P=np.concatenate([a for a,_ in L]);Q=np.concatenate([b for _,b in L])
    q=np.round(P*10000).astype(np.int16) # 0.1 mm
    n=np.round(np.clip(Q,-1,1)*127).astype(np.int8)
    u,ix=np.unique(np.concatenate([q,n.astype(np.int16)],1),axis=0,return_inverse=True);ix=ix.reshape(-1)
    t=ix.reshape(-1,3);t=t[(t[:,0]!=t[:,1])&(t[:,1]!=t[:,2])&(t[:,0]!=t[:,2])]
    pp=np.zeros((len(u),4),np.int16);pp[:,:3]=u[:,:3];nn=np.zeros((len(u),4),np.int8);nn[:,:3]=u[:,3:]
    big=len(u)>65535;tot+=len(t)
    meta.append(dict(g=g,m=mat,v=len(u),i=t.size,p=put(pp),n=put(nn),x=put(t.astype(np.uint32 if big else np.uint16)),b=int(big)))
wp={c:[float(round(x,4)) for x in w*K+off] for c,w in wc.items()}
print('tris',tot,'bytes',len(buf),wp)
open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','car.js'),'w').write('// Mustang otimizado a partir do OBJ enviado (posicoes em 0,1 mm)\nwindow.CAR='+json.dumps(dict(wheels=wp,parts=meta,data=base64.b64encode(buf).decode()))+';\n')
