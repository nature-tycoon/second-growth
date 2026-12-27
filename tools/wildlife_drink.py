"""Offline planted quadruped motion. Local +X forward, Z up, consistent units."""
import numpy as np


def ramp(a, b, values):
    q = np.clip((values-a)/(b-a), 0, 1)
    return q*q*(3-2*q)


def mix(a, b, weight):
    return a+(b-a)*weight[:, None]


def reach(pivot, muzzle, pitch, water):
    """Vertical skull travel for a chosen pitch and lip landmark."""
    angle = np.radians(pitch)
    dx, dz = np.subtract(muzzle, pivot)
    return water-pivot[1]-dx*np.sin(angle)-dz*np.cos(angle)


def crouch(vertices, edges, arcs, weights, spread, iterations=46):
    """Compile a fitted rig once. Blend in rest space, smooth along skin only."""
    x, y, z = vertices.T
    a, b = edges.T
    ids, neighbors = np.r_[a, b], np.r_[b, a]
    degree = np.bincount(ids, minlength=len(x))[:, None]
    if np.any(degree == 0):
        raise ValueError('Disconnected vertex')
    for name, w in weights.items():
        if w.shape != x.shape or not np.all((0 <= w) & (w <= 1)):
            raise ValueError('Invalid weight '+name)

    def pose(t):
        if not 0 <= t <= 1:
            raise ValueError('Expected drink depth 0..1')

        if t == 0:
            return vertices.copy()

        def rotate(name):
            cx, cz, dx, dz, degrees = arcs[name]
            angle = np.radians(degrees*t)
            c, s = np.cos(angle), np.sin(angle)
            return np.array([cx+dx*t+(x-cx)*c-(z-cz)*s, y,
                             cz+dz*t+(z-cz)*c+(x-cx)*s]).T

        trunk = mix(rotate('body'), rotate('neck'), weights['neck'])
        trunk = mix(trunk, rotate('head'), weights['head'])
        hind = mix(rotate('foot'), rotate('shin'), weights['hock'])
        hind = mix(hind, rotate('thigh'), weights['knee'])
        fore = mix(rotate('forearm'), rotate('upper'), weights['elbow'])
        leg = mix(hind, fore, weights['front'])
        leg[:, 1] += np.sign(y)*t*spread
        leg = mix(vertices, leg, weights['lift'])
        target = mix(trunk, leg, weights['limb'])
        for _ in range(iterations):
            mean = np.array([np.bincount(ids, v[neighbors]) for v in target.T]).T/degree
            target += (mean-target)*weights['smooth'][:, None]*.48
        return target
    return pose


def animate(obj, scene, pose, scale=1):
    """Add lowering, hold and reverse to an object with a neutral basis."""
    if len(obj.data.shape_keys.key_blocks) != 1:
        raise ValueError('Expected only the neutral basis')
    for i in range(1, 7):
        key = obj.shape_key_add(name=f'Fold {i}')
        key.data.foreach_set('co', (pose(i/6)*scale).astype('f').ravel())
        for j in sorted({0, i-1, i, min(6, i+1)}):
            key.value = float(i == j)
            for frame in {1+j*4, 61-j*4}:
                key.keyframe_insert('value', frame=frame)
    scene.frame_start, scene.frame_end = 1, 61
    scene.frame_set(1)


def audit(rest, frames, edges, masks, *, water, contact, tolerance, edge_limit,
          elbow_sign=-1, resolution=0):
    """Stream evaluated poses. Return landmark tracks for a small regression lock."""
    required = ('lf','rf','lh','rh','skull','lip','chest','left','right','nape','throat')
    for name in required:
        mask = masks[name]
        if mask.dtype != bool or mask.shape != (len(rest),) or not mask.any():
            raise ValueError('Missing landmark '+name)
    if np.any(sum(masks[k].astype(int) for k in required[:4]) > 1):
        raise ValueError('Overlapping feet')
    feet = np.logical_or.reduce([masks[k] for k in required[:4]])
    skull = rest[masks['skull']]
    if len(skull) < 4:
        raise ValueError('Incomplete skull')
    a, b = edges.T
    def lengths(v):
        return np.linalg.norm(v[a]-v[b], axis=1)
    base = lengths(rest)
    if not len(base) or base.min() <= 0:
        raise ValueError('Check welded skin edges')
    if not 0 <= resolution <= np.median(base):
        raise ValueError("Resolution exceeds median edge")
    def centers(v):
        return np.array([v[masks[k]].mean(axis=0) for k in required])
    neutral = centers(rest)
    tracks = []
    worst = 1
    for i, v in enumerate(frames):
        def check(ok, fault):
            if not ok:
                raise ValueError(f'Frame {i}: {fault}')
        check(v.shape == rest.shape and np.isfinite(v).all(), 'invalid coordinates')
        check(np.max(abs(v[feet]-rest[feet])) <= tolerance, 'foot drift')
        face = v[masks['skull']]
        # Best rigid fit, excluding reflections.
        u, _, vt = np.linalg.svd((skull-skull.mean(0)).T @ (face-face.mean(0)))
        rot = u @ vt
        check(np.linalg.det(rot)>0 and np.max(abs((skull-skull.mean(0)) @ rot -
              (face-face.mean(0)))) <= tolerance, 'skull deformation')
        posed = lengths(v)
        # A sampled implicit master can have sub-micron slivers. Measure
        # deformation at the sampling resolution. Reduced meshes use zero.
        ratio = np.maximum(posed, resolution)/np.maximum(base, resolution)
        check(ratio.min() >= 1/edge_limit and ratio.max() <= edge_limit,
              f'skin edge range {ratio.min():.3f}..{ratio.max():.3f}')
        worst = max(worst, ratio.max(), 1/ratio.min())
        points = centers(v)
        shift = points-neutral
        check(np.all(elbow_sign*shift[7:9,0] >= -tolerance), 'elbow direction')
        gap = v[masks['lip'],2].min()-water
        check(gap >= -tolerance, 'muzzle submerged')
        if i in contact:
            check(abs(gap) <= tolerance, f'muzzle gap {gap:g}')
            check(shift[6,2] < 0, 'chest did not lower')
            check(np.all(elbow_sign*shift[7:9,0] > 0), 'elbows did not fold')
        if i == 0:
            check(np.max(abs(v-rest)) <= tolerance, 'start')
        tracks.append(points)
    if not tracks or not contact or not set(contact) <= set(range(len(tracks))):
        raise ValueError('Missing contact frames')
    check(np.max(abs(v-rest)) <= tolerance, 'recovery')
    print(f'{len(tracks)} frames, worst skin edge factor {worst:.3f}')
    return np.array(tracks)


def lock(path, tracks, tolerance, *, create=False):
    """Create only on explicit acceptance. Never silently replace a baseline."""
    if create:
        with open(path, 'xb') as out:
            np.save(out, tracks)
    expected = np.load(path, allow_pickle=False)
    if expected.shape != tracks.shape or not np.allclose(expected, tracks, rtol=0, atol=tolerance):
        raise ValueError('Drinking landmarks changed since clay review')


def preview(poses, path, water):
    """Fixed-scale profile and oblique clay projections from dense master points."""
    import bpy
    w, h = 360, 260
    sheet = np.ones((2*h, 3*w, 4), dtype='f')
    sheet[:, :, :3] = .83
    scale = min((w-24)/np.ptp(poses[0][:,0]), (h-30)/(poses[0][:,2].max()-water))
    center = (poses[0][:,0].max()+poses[0][:,0].min())/2
    for row, angle in enumerate((.72, 0)):
        c, s = np.cos(angle), np.sin(angle)
        for col, pose in enumerate(poses):
            x, y, z = pose.T
            px = (((x-center)*c+y*s)*scale+w/2).astype(int)
            py = ((z-water)*scale+12).astype(int)
            depth = np.full((h,w), -np.inf)
            visible = (px>=0)&(px<w)&(py>=0)&(py<h)
            np.maximum.at(depth, (py[visible],px[visible]), ((x-center)*s-y*c)[visible])
            tile = sheet[row*h:(row+1)*h,col*w:(col+1)*w]
            tile[12,:,:3] = (.1,.35,.55)
            for dy, dx in [(0,1),(1,0)]:
                depth = np.maximum(depth, np.roll(depth, (dy,dx), (0,1)))
            solid = np.isfinite(depth)
            tile[solid,:3] = np.clip(.24+depth[solid,None]*scale/w,.06,.7)
    image = bpy.data.images.new('Drink diagnostic', width=3*w, height=2*h)
    try:
        image.pixels.foreach_set(sheet.ravel())
        image.filepath_raw = str(path)
        image.file_format = 'PNG'
        image.save()
    finally:
        bpy.data.images.remove(image)


def review(obj, scene, masks, folder, revision, *, create=False, **limits):
    """Evaluate actual Blender interpolation. Lock only after visual review."""
    import bpy
    def coords(mesh):
        data = np.empty(len(mesh.vertices)*3, 'f')
        mesh.vertices.foreach_get('co', data)
        return data.reshape(-1, 3)
    edges = np.empty(2*len(obj.data.edges), np.int32)
    obj.data.edges.foreach_get('vertices', edges)
    poses = []
    def frames():
        for frame in range(1, 62):
            scene.frame_set(frame)
            p = coords(obj.evaluated_get(bpy.context.evaluated_depsgraph_get()).data)
            if frame in (1, 13, 25):
                poses.append(p.copy())
            yield p
    old = scene.frame_current
    try:
        tracks = audit(coords(obj.data), frames(), edges.reshape(-1, 2), masks,
                       contact=range(24, 37), **limits)
    finally:
        scene.frame_set(old)
    preview(poses, folder/'DrinkDiagnostic.png', limits['water'])
    if revision is None:
        if create:
            raise ValueError('Name the accepted revision')
        print('Preview only, no motion lock checked')
        return
    path = folder/(revision+'-drink.npy')
    lock(path, tracks, limits['tolerance'], create=create)
    print('Created' if create else 'Verified', path)
