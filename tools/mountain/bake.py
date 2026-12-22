"""Bakes the Hakuba range for the home page: height grids for the mesh, and normals, sky visibility and the
sun's horizon angle for the light. Elevation: GSI Japan (5 m and 10 m).

Run in a scratch folder with `mkdir dem`, then: uv run --with pillow --with numpy --with scipy python fetch.py, then bake.py.
Copy out/range.bin.gz to assets/mountain/range.bin and the two webp files beside it."""
import gzip, struct, numpy as np, time
from scipy.ndimage import map_coordinates, gaussian_filter
from PIL import Image
from base import *
VEX=1.3; K=VEX/10       # metres to world units, a little steeper than life
AZ=np.radians(138); SUN=(np.cos(AZ),np.sin(AZ))   # towards the sun in x (north), z (east)
t0=time.time()
# a wide low map for the far steps
fx=np.arange(-2500,1700,4.); fz=np.arange(-3100,1000,4.)
X,Z=np.meshgrid(fx,fz); far=sample(C,X,Z)
ins=(np.abs(X)<440)&(Z>-240)&(Z<460)
far=np.where(ins,height(X,Z),far)*K
def F(x,z): return map_coordinates(far,[(z+3100)/4,(x+2500)/4],order=1,mode='nearest')
nx0,nx1,nz0,nz1=-440,440,-240,460
bx=np.arange(nx0,nx1,.5); bz=np.arange(nz0,nz1,.5)
near=height(*np.meshgrid(bx,bz))*K; near=gaussian_filter(near,.6)
def N(x,z):
    a=map_coordinates(near,[(z-nz0)*2,(x-nx0)*2],order=1,mode='nearest')
    o=(x<nx0+1)|(x>nx1-2)|(z<nz0+1)|(z>nz1-2)
    return np.where(o,F(x,z),a) if o.any() else a
def bake(x0,x1,z0,z1,w,h,fn,reach,name,q):
    xs=x0+(np.arange(w)+.5)*(x1-x0)/w; zs=z0+(np.arange(h)+.5)*(z1-z0)/h
    X,Z=np.meshgrid(xs,zs); H=fn(X,Z)
    gx=np.gradient(H,(x1-x0)/w,axis=1); gz=np.gradient(H,(z1-z0)/h,axis=0)
    l=1/np.sqrt(1+gx*gx+gz*gz); nx,nz=-gx*l,-gz*l
    d0=(x1-x0)/w
    hz=np.zeros_like(H)
    for d in np.geomspace(d0*1.5,reach,44): hz=np.maximum(hz,(fn(X+SUN[0]*d,Z+SUN[1]*d)-H)/d)
    hz=gaussian_filter(np.arctan(hz),.8)
    # sky visibility, at half size
    Xh,Zh,Hh=X[::2,::2],Z[::2,::2],H[::2,::2]; ao=np.zeros_like(Hh)
    for a in np.arange(8)*np.pi/4+.2:
        m=np.zeros_like(Hh)
        for d in np.geomspace(d0*2,min(reach,90*max(1,d0)),11): m=np.maximum(m,(fn(Xh+np.cos(a)*d,Zh+np.sin(a)*d)-Hh)/d)
        ao+=1-np.sin(np.arctan(m))
    ao=np.asarray(Image.fromarray((ao/8).astype(np.float32)).resize((w,h),Image.BILINEAR))
    enc=lambda v:(np.clip(v,0,1)*255+.5).astype(np.uint8)
    st=np.vstack([enc(nx*.5+.5),enc(nz*.5+.5),enc(ao),enc(np.sqrt(np.clip(hz/1.05,0,1)))])
    im=Image.fromarray(st).convert('RGB'); im.save(f'out/{name}.webp',quality=q,method=6)
    im.save(f'out/{name}.avif',quality=q-15,subsampling='4:0:0') if 0 else None
    import os; print(name,st.shape,os.path.getsize(f'out/{name}.webp')//1024,'KB',round(time.time()-t0),'s',flush=True)
def grid(x0,x1,z0,z1,nx,nz,fn):
    X,Z=np.meshgrid(np.linspace(x0,x1,nx),np.linspace(z0,z1,nz)); q=np.round(fn(X,Z)*32).astype(np.int32).clip(0)
    p=np.pad(q,((1,0),(1,0))); d=p[1:,1:]-p[:-1,1:]-p[1:,:-1]+p[:-1,:-1]; z=((d<<1)^(d>>31)).astype(np.uint32)
    return struct.pack('<4f2I',x0,x1,z0,z1,nx,nz)+(z&255).astype(np.uint8).tobytes()+((z>>8)&255).astype(np.uint8).tobytes()
import os; os.makedirs('out',exist_ok=True)
R1=(-400,400,-130,270); R2=(-2400,1600,-3000,900)
raw=grid(*R1,801,401,N)+grid(*R2,501,489,F)
open('out/range.bin.gz','wb').write(gzip.compress(raw,9)); print('grids',os.path.getsize('out/range.bin.gz')//1024,'KB')
bake(*R1,2048,1024,N,500,'near',82)
bake(*R2,1024,1000,F,900,'far',78)
