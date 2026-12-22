import math, io, sys, numpy as np, concurrent.futures as cf, urllib.request
from PIL import Image
def tx(lon,z): return (lon+180)/360*2**z
def ty(lat,z): r=math.radians(lat); return (1-math.asinh(math.tan(r))/math.pi)/2*2**z
def get(layer,z,x,y):
    try:
        d=urllib.request.urlopen(f'https://cyberjapandata.gsi.go.jp/xyz/{layer}/{z}/{x}/{y}.png',timeout=20).read()
        a=np.asarray(Image.open(io.BytesIO(d)).convert('RGB')).astype(np.int64)
        v=a[...,0]*65536+a[...,1]*256+a[...,2]
        h=np.where(v<2**23,v*.01,(v-2**24)*.01); h[v==2**23]=np.nan
        return h
    except Exception as e: return np.full((256,256),np.nan)
def area(layer,z,lon0,lon1,lat0,lat1):
    x0,x1=int(tx(lon0,z)),int(tx(lon1,z)); y0,y1=int(ty(lat1,z)),int(ty(lat0,z))
    jobs=[(x,y) for y in range(y0,y1+1) for x in range(x0,x1+1)]
    H=np.full(((y1-y0+1)*256,(x1-x0+1)*256),np.nan)
    with cf.ThreadPoolExecutor(8) as ex:
        for (x,y),h in zip(jobs,ex.map(lambda j:get(layer,z,*j),jobs)): H[(y-y0)*256:(y-y0+1)*256,(x-x0)*256:(x-x0+1)*256]=h
    print(layer,z,len(jobs),'tiles',H.shape,'nan',np.isnan(H).mean(),'max',np.nanmax(H))
    np.savez_compressed(f'dem/{layer}_{z}.npz',H=H.astype(np.float32),x0=x0,y0=y0,z=z)
area('dem5a_png',15,137.735,137.81,36.705,36.785)
area('dem_png',14,137.70,137.90,36.67,36.81)
area('dem_png',11,137.35,138.05,36.45,37.0)
