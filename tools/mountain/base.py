import math, numpy as np
from scipy.ndimage import map_coordinates, gaussian_filter
from PIL import Image
LAT0,LON0=36.7436,137.7600   # near Shakushi; world: x north (right), z east (towards the viewer), 1 unit = 10 m
MLAT=111000.; MLON=111320*math.cos(math.radians(LAT0))
def load(n):
    d=np.load(f'dem/{n}.npz'); return d['H'].astype(np.float64),int(d['x0']),int(d['y0']),int(d['z'])
def sample(D,x,z):
    H,x0,y0,zz=D; n=2**zz
    lat=LAT0+x*10/MLAT; lon=LON0+z*10/MLON
    px=(lon+180)/360*n; r=np.radians(lat); py=(1-np.arcsinh(np.tan(r))/math.pi)/2*n
    return map_coordinates(H,[(py-y0)*256-.5,(px-x0)*256-.5],order=1,mode='nearest',cval=np.nan)
A=load('dem5a_png_15'); B=load('dem_png_14'); C=load('dem_png_11')
C[0][np.isnan(C[0])]=0
def height(x,z):
    a=sample(A,x,z); b=sample(B,x,z); return np.where(np.isnan(a),b,a)
if __name__=='__main__':
    xs=np.arange(-450,450,1.); zs=np.arange(-250,650,1.)
    X,Z=np.meshgrid(xs,zs); H=height(X,Z)
    gx=np.gradient(H,10,axis=1); gz=np.gradient(H,10,axis=0)
    n=np.stack([-gx,np.ones_like(gx),-gz],-1); n/=np.linalg.norm(n,axis=-1,keepdims=True)
    s=np.array([-.5,.45,.75]); s/=np.linalg.norm(s)
    Image.fromarray((np.clip(n@s,0,1)*255).astype(np.uint8)).save('hs.png')
    from scipy.ndimage import maximum_filter
    pk=(H==maximum_filter(H,61))&(H>2500)
    for j,i in zip(*np.nonzero(pk)): print('peak x%5d z%5d h%.0f'%(xs[i],zs[j],H[j,i]))
