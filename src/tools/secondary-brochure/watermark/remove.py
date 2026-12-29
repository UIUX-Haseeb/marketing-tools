#!/usr/bin/env python3
"""Takes the Provident logo off listing photos (trial, demo listings). See ../README.md > Watermarks.

    python3 remove.py <work folder> [REF ...]

The work folder holds match.json ({"REF/01.jpg": {"orig": "file.jpg" or null}}), the portal's originals in
orig/, and gets the clean pictures in out/. Needs numpy and Pillow. Nothing in the app runs this.
A photo with a logo is I = 255*a + B*s, with a the white added and s what is left of the picture B;
logos.npz holds the four logos' shapes, so B can be worked out, then the letter edges are refilled.
"""
import json,os,sys
from concurrent.futures import ProcessPoolExecutor as PP
import numpy as np
from PIL import Image
HERE=os.path.dirname(os.path.abspath(__file__))+'/'
R=HERE+'../../../../public/tools/secondary-brochure/real/'
S=os.path.join(sys.argv[1],'') if len(sys.argv)>1 else ''
MATCH=json.load(open(S+'match.json')) if S else {}

def blur(a,s):
    r=max(1,int(3*s));k=np.exp(-np.arange(-r,r+1)**2/(2*s*s));k/=k.sum()
    p=np.pad(a,[(r,r),(r,r)]+[(0,0)]*(a.ndim-2),'edge')
    out=sum(k[i]*p[i:i+a.shape[0]] for i in range(2*r+1))
    return sum(k[i]*out[:,i:i+a.shape[1]] for i in range(2*r+1))

def ds(x,k=3):
    h,w=x.shape[-2]//k*k,x.shape[-1]//k*k
    return x[...,:h,:w].reshape(x.shape[:-2]+(h//k,k,w//k,k)).mean((-3,-1))

def sblur(G,s):  # stack blur, n,h,w
    r=int(3*s);k=np.exp(-np.arange(-r,r+1)**2/(2*s*s));k/=k.sum()
    for ax in(1,2):
        n=G.shape[ax]+2*r;P=[(0,0)]*3;P[ax]=(r,r)
        g=np.pad(G,P,'edge');n=g.shape[ax];K=np.zeros(n);K[:2*r+1]=k
        sh=[1,1,1];sh[ax]=-1
        g=np.fft.irfft(np.fft.rfft(g,axis=ax)*np.fft.rfft(K).reshape(sh),n,axis=ax)
        g=np.take(g,range(2*r,2*r+G.shape[ax]),axis=ax);G=g
    return G

def nb(X,m,s): # normalised blur of h,w,3 with mask
    w=blur(m,s)+1e-4;return blur(X*m[...,None],s)/w[...,None]

def qmap(A,k,b=1.15,sg=20,dy=1):
    Ac=np.clip(A,0,1);sh=np.roll(blur(A,sg),dy,0)
    return np.clip((1-k*(Ac+b*sh*(1-Ac)))/(1-k*Ac),.2,1)

def src(k): return S+'orig/'+MATCH[k]['orig'] if MATCH[k]['orig'] else R+k

def templates():
    """name -> (letters 0..1, keep-map s, add-map a, width of the photo it was learnt on, x origin)"""
    T={};p={k:v.astype(np.float32) for k,v in np.load(HERE+'logos.npz').items()};s=p['portal_s'];c=p['portal_c']
    s=np.clip(s/np.median(s[:20]),.1,1);A=np.clip(c/np.median(c[c>120]),0,1.05);A[A<.03]=0
    far=blur(A,12)<.002;s=np.where(far,1,s)
    T['portal']=dict(A=A,s=s,a=np.where(A>0,np.clip(c/255,0,1),0),W=1448,x0=int(.03*1448))
    T['bold']=dict(A=p['bold'],W=1800,x0=90,b=1.15,sg=20,dy=1)
    T['thin']=dict(A=p['thin'],W=1800,x0=90,b=float(p['thin_b']),sg=int(p['thin_sg']),dy=int(p['thin_dy']))
    for n,v in T.items():  # trim to the letters + room for the shadow
        ys,xs=np.where(v['A']>.5);v['box']=(xs.min(),ys.min(),xs.max()+1,ys.max()+1)
    return T

def window(im):
    W,H=im.size;return (int(.03*W),H-int(.18*W),int(.45*W),H-int(.02*W))

def warp(M,v,z,x,y,shape,fillv):
    """place template map so its letter box's top-left lands on (x,y) at zoom z"""
    h,w=shape;bx=v['box'];im=Image.fromarray(M.astype(np.float32)-fillv)
    if z<.8: im=Image.fromarray(blur(np.asarray(im),.45/z))
    # output (X,Y) -> template coords
    o=im.transform((w,h),Image.AFFINE,(1/z,0,bx[0]-x/z+.5/z-.5+0*.5,0,1/z,bx[1]-y/z+.5/z-.5),Image.BICUBIC)
    return np.asarray(o)+fillv

def corr(H,v,z):
    """normalised correlation of a high-passed window with the letters at zoom z -> best score,x,y"""
    bx=v['box'];pad=int(6*z)+2;w=int((bx[2]-bx[0])*z)+2*pad;h=int((bx[3]-bx[1])*z)+2*pad
    if h>=H.shape[0] or w>=H.shape[1]: return -1,0,0
    t=np.clip(warp(v['A'],v,z,pad,pad,(h,w),0),0,1);t=t-t.mean();t/=np.sqrt((t**2).sum())
    fs=(H.shape[0]+h,H.shape[1]+w);F=np.fft.rfft2(H,fs)
    c=np.fft.irfft2(F*np.conj(np.fft.rfft2(t,fs)),fs)[:H.shape[0]-h,:H.shape[1]-w]
    box=np.fft.rfft2(np.ones((h,w)),fs)
    e=np.fft.irfft2(np.fft.rfft2(H*H,fs)*np.conj(box),fs)[:c.shape[0],:c.shape[1]];m=np.fft.irfft2(F*np.conj(box),fs)[:c.shape[0],:c.shape[1]]
    n=c/np.sqrt(np.maximum(e-m*m/(h*w),1e-3));i=np.unravel_index(n.argmax(),n.shape);return float(n[i]),int(i[1]+pad),int(i[0]+pad)

def recipe(r,z):
    W=z[0]
    if r in('PR-12102618','PS-16102612','PR-25052627','PR-30072634'):return []
    if r in('PS-1812266','PR-1610265'):return [('portal',88,80,1.0),('thin',88,66,1.07)]
    if r=='PS-01122615':return [('portal',44,40,1.0),('bold',44,41,1.0)]
    if r=='PR-16102610' or(r=='PER-0510261' and W==1600):return [('bold',89,95,.995),('bold',79,93,.945)]
    if r=='PER-2412261':return 'small'
    if r=='PER-0510261':return [('bold',51,47,.995)]
    if r=='PR-09102610' or r=='PR-0910262':return [('thin',83,94,1.0)]
    if r=='PS-28122625':return [('thin',88,66,1.07)]
    if r=='PS-1610265':return [('bold',79,93,.945)]
    if r=='PS-23092427':return [('bold',97,93,1.015)]
    return [('bold',44,41,1.0)] if W==800 else [('bold',87,82,1.0)]
def hp(X,W):
    Y=X.mean(3);D=np.clip(Y-sblur(Y,.014*W),-60,60);return np.median(D,0) if len(D)>2 else D.mean(0)
def refine_pos(H,t,W,n,x,y,z):
    def sc(x,y,z):
        A=np.clip(warp(t['A'],t,z*W/t['W'],x,y,H.shape,0),0,1);m=blur(A,.004*W)>.02;a=A[m]-A[m].mean();h=H[m]-H[m].mean();return float((a*h).sum()/np.sqrt((a*a).sum()*(h*h).sum()+1e-6))
    p=[x,y,z];b=sc(*p)
    for st in((1,1,.004),(.5,.5,.002),(.25,.25,.001)):
        for _ in range(3):
            ch=False
            for i in range(3):
                for d in(1,-1):
                    q=list(p);q[i]+=d*st[i];c=sc(*q)
                    if c>b+1e-5:p,b,ch=q,c,True
            if not ch:break
    return p,b
def maps_at(t,W,p,shape):
    z=p[2]*W/t['W'];A=np.clip(warp(t['A'],t,z,p[0],p[1],shape,0),0,1.05);A[A<.015]=0
    if 's' in t:
        s=np.clip(warp(t['s'],t,z,p[0],p[1],shape,1),.1,1);a=np.clip(warp(t['a'],t,z,p[0],p[1],shape,0),0,.9);return A,s,a
    return A,None,None
def old_maps(t,W,p,A,k): 
    z=p[2]*W/t['W'];q=qmap(A,k,t['b'],max(2,t['sg']*z),0);return (1-k*A)*q,k*A
def pick_k(x,t,W,p,A,lo=.42,hi=.86):
    if W>1000:
        x=np.moveaxis(ds(np.moveaxis(x,2,0),2),0,2);A0=A;A=ds(A,2);W=W//2
        t=dict(t,W=t['W'])
    core=(A>.85);cf=core.astype(np.float32);o=blur((A>.03).astype(np.float32),1)<.02;of=o.astype(np.float32);sg=max(1.5,.0035*W)
    zz=np.minimum(blur(cf,sg),blur(of,sg));zz=zz*(zz>.06);best=[]
    for k in np.arange(lo,hi,.02):
        s,a=old_maps(t,W,p,A,k);J=np.clip((x-255*a[...,None])/s[...,None],-80,330);D=(nb(J,cf,sg)-nb(J,of,sg))
        best.append(((np.abs(D).mean(2)*zz).sum()/zz.sum(),round(float(k),2)))
    return min(best)
def refill(J,g):
    # nearest clean pixels first; reach further only where there are none
    out=None
    for sg in(12,5,2.0):
        w=blur(g,sg);v=blur(J*g[...,None],sg)/np.maximum(w,1e-5)[...,None];c=np.clip((w-.03)/.12,0,1)[...,None]
        out=v if out is None else out*(1-c)+v*c
    return out
def finish(J,x,As,W):
    u=W/1800;A=np.max(As,0);m=(A>.03).astype(np.float32);core=(A>.85).astype(np.float32);out=(blur(m,1)<.02).astype(np.float32)
    J=np.clip(J,0,255)
    D=np.clip(nb(J,out,max(2.5,5*u))-nb(J,core,max(2,4*u)),-24,24);J=J+D*blur(m,.8)[...,None]*.85
    ring=np.zeros_like(A)
    for a in As:
        g=np.hypot(*np.gradient(a));ring=np.maximum(ring,np.clip(blur((g>.09).astype(np.float32),.7)*1.3,0,1))
    good=(ring<.15).astype(np.float32);Rf=refill(J,good);w=ring[...,None]*.85;J=J*(1-w)+Rf*w
    Y=J.mean(2,keepdims=True);C=J-Y;Cs=blur(C,2.5);mm=blur(m,1)[...,None];J=(Y*(1-.5*mm)+blur(Y,.8)*.5*mm)+C*(1-mm)+Cs*mm
    # soften only where the surroundings are smooth
    M2=np.clip(blur(m,2.2)*1.15,0,1);Y=J.mean(2);d=np.abs(Y-blur(Y,2.5));t=blur(d*out,9)/(blur(out,9)+1e-3);M2=(M2*np.clip(1.25-t/6,.12,1))[...,None]
    return np.clip(J*(1-M2)+blur(J,1.9*max(.6,u))*M2,0,255)
def small(x):
    """the 800 x 600 stamp: learnt pixel for pixel on PER-2412261 (letters, opacity and shadow fixed)"""
    A=np.load(HERE+'logos.npz')['small'].astype(np.float32);k,b,sg=.53,.76,8.25;sh=blur(np.clip(A,0,1),sg)
    J=np.clip((x-255*(k*A)[...,None])/np.maximum(1-k*(A+b*sh*(1-A)),.08)[...,None],0,255)
    G=np.hypot(*np.gradient(A))
    def patch(J,ring,sig):
        g=1-ring;out=None
        for q in sig:
            w=blur(g,q);v=blur(J*g[...,None],q)/np.maximum(w,1e-5)[...,None];c=np.clip((w-.05)/.2,0,1)[...,None];out=v if out is None else out*(1-c)+v*c
        return J*(1-ring[...,None])+out*ring[...,None]
    # brightness: only the letters' outline; colour is stored at half size in a JPEG, so a wider band
    Y=J@np.array([.299,.587,.114],np.float32);C=J-Y[...,None]
    Y=patch(Y[...,None],np.clip(blur((G>.07).astype(np.float32),.6)*1.5,0,1),(5,2,1.2))
    C=patch(C,np.clip(blur((G>.05).astype(np.float32),1.6)*2.2,0,1),(8,4,2.5))
    return np.clip(Y+C,0,255)
def do(r):
    T=templates();rep=[];g={}
    for k in sorted(MATCH):
        if k.startswith(r+'/'):g.setdefault((Image.open(src(k)).size,bool(MATCH[k]['orig'])),[]).append(k)
    os.makedirs(S+'out/'+r,exist_ok=True)
    for (z,ori),ks in g.items():
        W=z[0];ims=[Image.open(src(k)).convert('RGB') for k in ks];bx=window(ims[0]);X=np.stack([np.asarray(i.crop(bx)).astype(np.float32) for i in ims]);X0=X.copy();rc=recipe(r,z)
        if r=='PS-1610268' and not ori:rc=[('portal',88,80 if z[1]==1200 else 94,1.0)]+rc
        if rc=='small':
            for im,x,k in zip(ims,X,ks):
                P=np.asarray(im).copy();P[bx[1]:bx[3],bx[0]:bx[2]]=small(x).round().astype(np.uint8);Image.fromarray(P).save(S+'out/'+k,quality=92,subsampling=0);rep.append((k,'x1',0.))
            continue
        clean0=[False]*len(ks);As=[];info=[]
        for step,(n,x,y,zz) in enumerate(rc):
            t=T[n];p,b=refine_pos(hp(X,W),t,W,n,x,y,zz);A,s,a=maps_at(t,W,p,X.shape[1:3]);As.append(A);Kk=[]
            if step==0:
                for i in range(len(ks)):  # a photo in a stamped listing may itself be clean
                    c=corr(hp(X[i:i+1],W),t,p[2]*W/t['W']);clean0[i]=c[0]<.3 or abs(c[1]-p[0])>6
            if s is None:
                raw=[pick_k(v,t,W,p,A) for v in X];Kk=[(.67 if n=='thin' else .52) if (n=='thin' and not .62<=v[1]<=.72) or (n=='bold' and v[1]<.66 and abs(v[1]-.52)>.04) else v[1] for v in raw]
                S2=[]
                for i,v in enumerate(X):s_,a_=old_maps(t,W,p,A,Kk[i]);S2.append((s_,a_))
            else:S2=[(s,a)]*len(ks)
            X=np.stack([np.clip((v-255*q[1][...,None])/np.maximum(q[0],.08)[...,None],0,255) for v,q in zip(X,S2)])
            info.append((n,round(b,3),[round(float(v),2) for v in p],Kk))
        for i,k in enumerate(ks):
            if not rc or clean0[i]:im=ims[i];st='clean';sc=0.
            else:
                F=finish(X[i],X0[i],As,W);P=np.asarray(ims[i]).copy();P[bx[1]:bx[3],bx[0]:bx[2]]=F.round().astype(np.uint8);im=Image.fromarray(P);st='x%d'%len(rc)
                H=hp(F[None],W);A=As[-1];m=blur(A,.004*W)>.02;q=A[m]-A[m].mean();h=H[m]-H[m].mean();sc=float((q*h).sum()/np.sqrt((q*q).sum()*(h*h).sum()+1e-6))
            im.save(S+'out/'+k,quality=92,subsampling=0);rep.append((k,st,round(sc,3)))
        print(r,z,len(ks),info,'cleanInside',sum(clean0),flush=True)
    return rep
if __name__=='__main__':
    rs=sys.argv[2:] or sorted({k.split('/')[0] for k in MATCH})
    with PP(8) as p:rep=sum(p.map(do,rs),[])
    old=dict((a,(a,b,c)) for a,b,c in json.load(open(S+'rep.json'))) if os.path.exists(S+'rep.json') else {}
    old.update({a[0]:a for a in rep});json.dump(sorted(old.values()),open(S+'rep.json','w'))
    print(sorted([(abs(c),a) for a,b,c in rep if b!='clean'])[-25:])
