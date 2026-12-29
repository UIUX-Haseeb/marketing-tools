#!/usr/bin/env python3
"""Second step after remove.py: fade the dark photos' bottom, save them for the app (max 1800 px) and
write real/clean-photos.json, with the photos where a trace was seen (SEEN, by eye).

    python3 publish.py <work folder>
"""
import json,os,sys
from concurrent.futures import ProcessPoolExecutor as PP
import numpy as np
from PIL import Image
HERE=os.path.dirname(os.path.abspath(__file__))+'/'
S=os.path.join(sys.argv[1],'')
PUB=HERE+'../../../../public/tools/secondary-brochure/'
def fade(P,top=.70,amt=.34):
    h=P.shape[0];t=np.clip((np.arange(h)/h-top)/(1-top),0,1);t=t*t*(3-2*t)
    f=(t*amt)[:,None,None];return P*(1-f)+np.array([26,41,66])*.45*f
rep={a:(b,c) for a,b,c in json.load(open(S+'rep.json'))};MATCH=json.load(open(S+'match.json'))
# two bold logos, or two on an 800 px original: always a trace. The rest: seen on the before/after sheets.
SEEN={'PR-0910262':[2,3,6,10,14],'PR-09102610':[2,7,12],'PS-1812266':[1,3,8],'PS-1610265':[5,13],'PS-15122620':[1,6],'PS-28122625':[11],'PR-1610265':[14],'PER-2412261':[3,4,5,6,8,10,11,12,13,14]}
def one(k):
    r,f=k.split('/');n=int(f[:2]);st=rep[k][0]
    if st=='clean' and not MATCH[k]['orig']:return k,'real/'+k,False,0   # the portal copy has no logo
    im=Image.open(S+'out/'+k).convert('RGB');im.thumbnail((1800,1800),Image.LANCZOS);dark=0
    if st!='clean':
        P=np.asarray(im).astype(np.float32);h,w=P.shape[:2]
        if P[int(h*.78):,:int(w*.45)].mean()<95:P=fade(P);dark=1
        im=Image.fromarray(np.clip(P,0,255).round().astype(np.uint8))
    os.makedirs(PUB+'clean/'+r,exist_ok=True);im.save(PUB+'clean/'+k,quality=86,optimize=True,progressive=True)
    flag=st!='clean' and (r in('PS-01122615','PR-16102610') or (r=='PER-0510261' and st=='x2' and MATCH[k]['osize'][0]==1600) or n in SEEN.get(r,[]))
    return k,'clean/'+k,flag,dark
if __name__=='__main__':
    with PP(8) as p:R=list(p.map(one,sorted(rep)))
    o={}
    for k,path,fl,d in R:
        e=o.setdefault(k.split('/')[0],dict(photos=[],trace=[],width=[]));e['photos'].append(path);e['width'].append((MATCH[k]['osize'] if MATCH[k]['orig'] else MATCH[k]['size'])[0])
        if fl:e['trace'].append(len(e['photos'])-1)
    json.dump(o,open(HERE+'../real/clean-photos.json','w'),indent=1)
    print(len(R),'flag',sum(x[2] for x in R),'fade',sum(x[3] for x in R),{k:(len(v['photos']),len(v['trace'])) for k,v in o.items()})
