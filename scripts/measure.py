"""Extract symmetric shell stations and an Xbox Series trigger from Wesk's STL scans.
Usage: python scripts/measure.py DIR > /tmp/sections.json
DIR contains the three extracted folders listed in MESHES.md.
"""
import json
import sys
from pathlib import Path
import numpy as np
from scipy.spatial import ConvexHull
from scipy.ndimage import gaussian_filter1d

def vertices(name):
    triangles = np.memmap(Path(sys.argv[1],name),dtype='3f4,(3,3)f4,u2',offset=84,mode='r')
    return triangles['f1'].reshape(-1,3)[::5].astype(float)

def section(front,rear,offset,angle,lift):
    # Different parts were scanned separately. Register on the symmetry and
    # grip end planes. The internal ribs do not contribute to the outer envelope.
    samples=[]
    for file,dy,dz in [(front,0,lift),(rear,offset,-lift)]:
        raw=vertices(file)
        x,y,z=(raw-(raw.max(0)+raw.min(0))/2).T
        if file.startswith('sn30'):
            if file==rear:z*=-1
        elif file!=rear or file.startswith('xbox'):y*=-1
        z+=dz
        y+=dy
        a=np.radians(angle)
        samples.append(np.column_stack([np.abs(x),y*np.cos(a)+z*np.sin(a),z*np.cos(a)-y*np.sin(a)]))
    cloud=np.concatenate(samples)
    xs=cloud[:,0]
    half=np.max(xs)
    radius=np.linspace(0,2*np.pi,32,endpoint=False)
    angles=np.stack([np.cos(radius),np.sin(radius)],axis=1)
    rows=[]
    # A cosine spacing resolves the steep sides of the grip.
    for x in half*np.sin(np.linspace(0,np.pi/2,40)):
        yz=cloud[np.abs(xs-x)<.82,1:]
        hull=ConvexHull(yz)
        center=(yz.max(0)+yz.min(0))*.5
        # Intersect 32 radial lines with the supporting half-spaces.
        n=hull.equations[:,:2]
        dist=(-hull.equations[:,2]-n@center)[:,None]/np.maximum(n@angles.T,1e-9)
        points=center+dist.min(0)[:,None]*angles
        rows.append(points)
    mesh=gaussian_filter1d(rows,1.3,axis=0,mode='reflect')
    mesh=gaussian_filter1d(mesh,.38,axis=1,mode='wrap')
    return np.round(mesh*10).astype(int).tolist()

def trigger():
    # Rigid registration against the right actuator on the Xbox One reference.
    # The separate cap doesn't include an axle. Retain only the external envelope.
    v=(vertices('xbox/Trigger.stl')-[4.43529,43.66991,400.05247]) @ np.array([
        [.99088125,.02741383,-.13191976],[.01841144,-.99744788,-.06898370],[-.13347419,.06592583,-.98885713]])
    # The exposed surface spans the width of the cap at each section.
    rows=[]
    for z in np.linspace(v[:,2].min()+.35,v[:,2].max()-.35,18):
        a=v[abs(v[:,2]-z)<.55,:2]
        center=(a.min(0)+a.max(0))/2
        angle=np.linspace(0,np.pi*2,20,endpoint=False)
        rays=np.stack([np.cos(angle),np.sin(angle)],axis=1)
        eq=ConvexHull(a).equations
        dist=(-eq[:,2]-eq[:,:2]@center)[:,None]/np.maximum(eq[:,:2]@rays.T,1e-9)
        rows.append(np.column_stack([center+dist.min(0)[:,None]*rays,np.full(20,z)]))
    return np.round(gaussian_filter1d(rows,.7,axis=0)*10).astype(int).tolist()

result={
  'xbox':section('xbox/Front Plate.stl','xbox/Back Shell.stl',3,11,9),
  'dualshock-3':section('ps3/Front Shell.stl','ps3/Rear Shell.stl',4.5,15,10),
  'sn-30':section('sn30/SN30 Pro Front.stl','sn30/SN30 Pro Rear.stl',0,0,4.5),
  'trigger':trigger()
}
print(json.dumps(result,separators=(',',':')))
