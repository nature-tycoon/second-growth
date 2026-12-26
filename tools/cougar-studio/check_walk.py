"""Measure rear reach and stance on the exported animation."""
import numpy as np
from check_gallop import OUT, read_clip


def measure(path,clip='Walk'):
    _,time,poses,other = read_clip(path,clip,('Run',))
    travel = time[:-1]/time[-1]*(.362/.62 if clip=='Walk' else .408/.68)
    support = np.zeros(len(travel))
    lag = []
    for name in ['hindR','hindL','frontR','frontL']:
        paw = poses[name+'3'][:-1]
        planted = paw[:,1]-paw[:,1].min()<.0001
        support += planted
        # In-place animation wraps mid-stance for some paws.
        x = paw[:,0]+travel
        drift = np.diff(x)[planted[1:] & planted[:-1]]
        assert np.max(abs(drift))<.001
        if name.startswith('hind'):
            lag.append(np.max(poses['Pelvis'][:-1,0]-paw[:,0]))
    print(path.parent.name,clip,'peak hind trail (mm)',np.round(np.array(lag)*1000),'minimum support',support.min())
    assert support.min()>=2
    return np.array(lag),other


old = OUT/'pre-walk/Cougar-Motion.glb'
if old.exists():
    before,baseline = measure(old)
after,rest = measure(OUT/'Cougar-Motion.glb')
if old.exists():
    # Verify the later neck edit separately before comparing historical buffers.
    from check_neck import verify_join
    prior_neck = verify_join()
    if prior_neck:
        rest = measure(prior_neck)[1]
    assert rest==baseline, 'A buffer outside Walk and Run changed'
    assert np.all(before-after>.05)
assert np.max(after)<.20

assert np.max(measure(OUT/'Cougar-Motion.glb','Stalk')[0])<.23
