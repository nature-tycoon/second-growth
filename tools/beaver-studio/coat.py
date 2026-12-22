"""Bake the reference colours and facial landmarks onto each reduced skin.

--fur also paints soft clumps along the lie of the coat, into the fur/ folder."""
import sys
from build import (out, portrait, ramp, lip, eye_frame, texels, xatlas, distance_transform_edt,
                   cKDTree, np, trimesh, Image, base64, json)



def noise(q,seed):
    """Smooth value noise, about -1 to 1. Sampled in 3D so UV seams match."""
    from scipy.ndimage import map_coordinates
    grid=np.random.default_rng(seed).uniform(-1,1,(32,32,32))
    return map_coordinates(grid,q.T,order=3,mode='grid-wrap')*1.6


def fur(p,level):
    """Clump shade and mask. Hair lies back toward the tail and down the flank."""
    x,y,z=p.T
    # Hair runs straight back from the neck, then curves down over the rump.
    back=np.minimum(x-250,0)
    r=np.hypot(back,np.minimum(y-228,0))
    along=np.where(x>250,x-250,-95*np.arctan2(-back,np.maximum(228-y,1)))
    wander=noise(p/60,1)*7
    across=np.column_stack((r-.3*np.maximum(x-250,0)+wander,z+.6*wander))
    clump=noise(np.column_stack((along/40,across/6.5)),2)
    if level!='Far':
        clump=.6*clump+.55*noise(np.column_stack((along/22,across/2.8)),3)
    # Bare tail and feet stay plain. Fade out before the sculpted face.
    mask=ramp(150,172,x)*ramp(236,222,y)*ramp(462,405,x)
    return clump.clip(-1,1),mask


def colour(p,level=None):
    x,y,z=p.T
    z=abs(z)
    rgb=np.empty((len(x),3),'f')
    rgb[:]=[149,86,50]
    def layer(c,t):
        rgb[:]+=(c-rgb)*np.clip(t,0,1)[:,None]
    layer([172,100,58],ramp(190,65,y)*.74)
    layer([194,126,78],ramp(160,219,y)*ramp(57,28,z)*ramp(170,250,x))
    layer([74,56,52],ramp(145,135,x))
    layer([78,57,50],ramp(232,240,y)*ramp(164,198,x))
    layer([98,74,65],ramp(249,254,y)*ramp(184,206,x))
    if level:
        clump,mask=fur(p,level)
        layer([92,49,29],ramp(128,62,y)*mask*.42)
        layer([88,46,27],ramp(.2,-1,clump)*mask*.3)
        layer([214,142,88],ramp(-.1,1,clump)*mask*.24)
    cheek=ramp(116,126,y+8*ramp(436,463,x))*ramp(421,449,x)*ramp(170,151,y)
    layer([213,141,83],cheek*.86)
    layer([229,163,105],ramp(487,506,x)*ramp(118,129,y))
    layer([214,148,94],ramp(412,466,x)*ramp(148,154,y))
    ear=ramp(17,9,np.hypot((x-433)*.82,y-90))*ramp(36,45,z)
    layer([106,54,31],ear)
    # Map the near eye from the frontal reference in its local tangent plane.
    # Confine the transfer to the socket so side projections cannot duplicate it.
    u,v,d=eye_frame(x,y,z)
    mask=ramp(15,7,np.hypot(u,v*1.25))*ramp(-7,-1,d)
    if np.any(mask>0):
        from scipy.ndimage import map_coordinates
        sel=mask>0
        xy=[262+v[sel]*3.65,930-u[sel]*2.6]
        src=np.stack([map_coordinates(portrait[:,:,j],xy,order=1) for j in range(3)],1)
        rgb[sel]+=(src-rgb[sel])*mask[sel,None]*.78
    aperture=np.hypot(u/6.1,(v-.38)/3.85)
    lid=ramp(1.29,1.06,aperture)*mask
    layer([64,32,18],lid*.85)
    eye=ramp(1.03,.94,aperture)*mask
    layer([26,15,12],eye)
    iris=np.hypot(u+.12,v-.18)
    layer([181,102,46],eye*ramp(4.05,3.34,iris)*ramp(-3,3,v))
    layer([28,16,14],eye*ramp(2.48,2.06,iris))
    layer([255,250,227],eye*ramp(1.06,.48,np.hypot(u-1.33,v+1.14)))
    # Trace the leather, tapering into the cleft below the nostrils.
    nose=np.hypot(z/(11.5-4*ramp(120,129,y)),(y-119.8)/9.1)
    leather=ramp(1.09,.93,nose)*ramp(504,509,x)
    layer([110,86,79],leather)
    layer([91,68,62],ramp(116,127,y)*leather)
    layer([29,17,15],ramp(1.46,.89,np.hypot((z-6.6)/2.6,(y-122+.22*(z-6.6))/2.35))*leather)
    layer([118,68,41],ramp(.88,.18,z)*ramp(124,129,y)*ramp(146,143,y)*ramp(505,510,x))
    layer([109,59,33],ramp(1.7,.12,abs(y-lip(x,z)))*ramp(488,500,x)*ramp(23,16,z))
    for a,b in [(13,132),(16,134),(13.5,137),(18,131)]:
        layer([149,82,48],ramp(1.1,.2,np.hypot(z-a,y-b))*ramp(500,505,x)*.68)
    return rgb.clip(0,255).astype('u1')


def whiskers(p,n,uv,faces,image):
    # Root the shafts inside the pads. Use the same atlas and draw call.
    from scipy.ndimage import distance_transform_edt
    occupied=np.zeros((image.height,image.width),bool)
    for xy,_,_ in texels(uv[faces]*image.width-.5):
        occupied[xy[:,1],xy[:,0]]=True
    margin=distance_transform_edt(~occupied)
    y,x=np.unravel_index(margin.argmax(),margin.shape)
    assert margin[y,x]>8
    image.paste((229,191,138),(max(0,x-6),max(0,y-6),x+6,y+6))
    for side in [-1,1]:
        for j in range(3):
            at=len(p)
            points=[]; normals=[]; tris=[]
            for k in range(7):
                t=k/6
                center=np.array([505-(14+j*2)*t*t,130+3.3*j-9*t+(16+3*j)*t*t,side*(17+(39-3*j)*t)])
                for i in range(3):
                    a=i*2*np.pi/3
                    axis=np.array([np.cos(a),np.sin(a),0])
                    points.append(center+axis*(.59-.51*t))
                    normals.append([.45,.89,side*.08])
                    if k:
                        b=at+3*k+i;c=at+3*k+(i+1)%3
                        tris.extend([[b-3,c-3,b],[b,c-3,c]])
            p=np.vstack((p,points))
            n=np.vstack((n,normals))
            uv=np.vstack((uv,np.tile((np.array([x,y])+.5)/image.width,(len(points),1))))
            faces=np.vstack((faces,np.array(tris)[:,::-side]))
    return p,n,uv,faces,image


def bake(level,size,master,tree,dest=out,clumps=False):
    mesh=trimesh.load(out/(level+'.ply'),process=False)
    assert mesh.is_volume and mesh.body_count==1 and mesh.euler_number==2
    v=np.array(mesh.vertices)
    v[:,1]=np.minimum(v[:,1],257)
    v[(v[:,1]>255.4)&(v[:,0]>188),1]=257
    atlas=xatlas.Atlas()
    atlas.add_mesh(v.astype('f'),mesh.faces.astype('u4'))
    pack=xatlas.PackOptions()
    pack.resolution,pack.padding=size,5
    atlas.generate(pack_options=pack)
    ids,faces,uv=atlas[0]
    tex=np.zeros((size,size,3),'u1')
    for xy,i,w in texels(uv[faces]*size-.5):
        xyz=np.einsum('nij,ni->nj',v[ids[faces[i]]],w)
        tex[xy[:,1],xy[:,0]]=colour(xyz,clumps and level)
    nearest=distance_transform_edt(tex[:,:,0]==0,return_distances=False,return_indices=True)
    image=Image.fromarray(tex[tuple(nearest)])
    image.save(dest/(level+'.png'))
    p=v[ids]
    faces=faces[:,::-1].copy()
    # Average nearest master normals, then transfer the same normal at every UV split.
    normal=master.vertex_normals[tree.query(v,k=5)[1]].mean(axis=1)
    normal/=np.maximum(.00001,np.linalg.norm(normal,axis=1)[:,None])
    normal=normal[ids]*[1,-1,1]
    if level=='Close':
        p,normal,uv,faces,image=whiskers(p,normal,uv,faces,image)
    def encode(a):
        return base64.b64encode(a.tobytes()).decode()
    raw=np.column_stack((np.rint(p*48),np.rint(normal*32767),np.rint(uv*32767))).astype('<i2')
    obj=dict(data=encode(raw),index=encode(faces.astype('<u2')),rgb=encode(colour(p,clumps and level)))
    (dest/(level+'.js')).write_text('export default '+json.dumps(obj)+';\n')
    glb=trimesh.Trimesh((p-[319,257,0])*[.002,-.002,.002],faces,vertex_normals=normal,
        visual=trimesh.visual.TextureVisuals(uv=uv*[1,-1]+[0,1],image=image),process=False)
    glb.export(dest/(level+'.glb'))
    print(level,len(faces),len(p),size,flush=True)


if __name__=='__main__':
    mesh=trimesh.load(out/'master.ply')
    tree=cKDTree(mesh.vertices)
    clumps='--fur' in sys.argv
    dest=out/'fur' if clumps else out
    dest.mkdir(exist_ok=True)
    for name,size in [('Close',1024),('Usual',512),('Far',256)]:
        bake(name,size,mesh,tree,dest,clumps)
