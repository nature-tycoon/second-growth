"""Reduce the closed sculpt, then transfer normals and bake the coat to one atlas."""
import fast_simplification
import numpy as np
import trimesh
import xatlas
from PIL import Image
from scipy.ndimage import distance_transform_edt, map_coordinates
from scipy.spatial import cKDTree

SIZE = 2048


def texels(triangles):
    """Yield covered pixel centres and barycentric weights in bounded batches."""
    for first in range(0,len(triangles),128):
        tri = triangles[first:first+128]
        lo = np.ceil(tri.min(axis=1)).astype(int)
        dims = np.maximum(0,np.floor(tri.max(axis=1)).astype(int)-lo+1)
        count = dims.prod(axis=1)
        ids = np.repeat(np.arange(len(tri)),count)
        offset = np.arange(len(ids))-np.repeat(count.cumsum()-count,count)
        width = dims[ids,0]
        xy = lo[ids]+np.column_stack((offset%width,offset//width))
        a,b,c = tri.transpose(1,0,2)
        frame = np.stack([b-a,c-a],axis=2)
        good = abs(np.linalg.det(frame)) > 1e-8
        frame[~good] = np.eye(2)
        uv = np.einsum('nij,nj->ni',np.linalg.inv(frame)[ids],xy-a[ids])
        weights = np.column_stack([1-uv.sum(axis=1),uv])
        keep = good[ids] & (weights.min(axis=1)>=-1e-6)
        yield xy[keep],ids[keep]+first,weights[keep]


def sample(tree, points, values):
    distance, index = tree.query(points,k=4)
    weight = 1/np.maximum(distance,1e-6)**2
    return np.einsum('ij,ijk->ik',weight/weight.sum(axis=1,keepdims=True),values[index])


def bake(image, source, mesh, uv):
    tree = cKDTree(source.vertices)
    normals = sample(tree,mesh.vertices,source.vertex_normals)
    mesh.vertex_normals = trimesh.unitize(normals)
    colors = source.visual.vertex_attributes['color'][:,:3]/255.
    grain = np.asarray(source.visual.material.baseColorTexture)[:,:,0].astype('f')/255
    values = np.column_stack([colors,source.visual.uv])
    pixels = uv.copy()
    pixels[:,1] = 1-pixels[:,1]
    for xy,ids,w in texels(pixels[mesh.faces]*SIZE-.5):
        points = np.einsum('ij,ijk->ik',w,mesh.vertices[mesh.faces[ids]])
        data = sample(tree,points,values)
        u,v = data[:,3:].T
        detail = map_coordinates(grain,[512*(1-v)-.5,512*u-.5],order=1,mode='grid-wrap')
        rgb = np.clip(data[:,:3],0,1)**(1/2.2)*detail[:,None]
        image[xy[:,1],xy[:,0]] = np.round(255*rgb).astype('uint8')


def reduce_coat(body,head):
    atlas = xatlas.Atlas()
    parts = []
    for source,budget,scale in [(body,12400,1),(head,6800,1.8)]:
        vertices,faces = fast_simplification.simplify(source.vertices,source.faces,target_count=budget)
        mesh = trimesh.Trimesh(vertices,faces)
        assert mesh.is_volume and mesh.euler_number == source.euler_number
        # Extra texel density for eyes, ears and muzzle.
        atlas.add_mesh((mesh.vertices*scale).astype('f'),mesh.faces.astype('uint32'))
        parts.append(mesh)
    pack = xatlas.PackOptions()
    pack.resolution = SIZE
    pack.padding = 10
    atlas.generate(pack_options=pack)
    image = np.zeros((SIZE,SIZE,3),dtype='uint8')
    for i,source in enumerate([body,head]):
        mapping,faces,uv = atlas[i]
        part = parts[i]
        normals = part.vertex_normals[mapping]
        split = trimesh.Trimesh(part.vertices[mapping],faces,process=False,vertex_normals=normals)
        bake(image,source,split,uv)
        split.visual = trimesh.visual.TextureVisuals(uv=uv)
        parts[i] = split
    # Extend island edges into empty space so filtered samples never see black.
    gap = ~image.any(axis=2)
    nearest = distance_transform_edt(gap,return_distances=False,return_indices=True)
    image[gap] = image[tuple(nearest[:,gap])]
    material = trimesh.visual.material.PBRMaterial(name='Baked coat',
        baseColorTexture=Image.fromarray(image),metallicFactor=0,roughnessFactor=.91)
    for part in parts:
        part.visual.material = material
    return parts
