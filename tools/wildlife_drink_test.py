"""Run with Blender's bundled Python and -B. No scene or species assets needed."""
import tempfile
from pathlib import Path
import unittest
import numpy as np
from wildlife_drink import audit, lock, reach


class DrinkTest(unittest.TestCase):
    def setUp(self):
        self.rest = np.array([[1,1,0],[1,-1,0],[-1,1,0],[-1,-1,0],
                              [2,0,1],[3,0,1],[2,1,1],[2,0,2],
                              [0,0,2],[1,1,1],[1,-1,1],[1,0,2],[1,0,1]],float)
        self.down = self.rest.copy()
        self.down[4:8,2] -= 1
        self.down[8,2] -= .5
        self.down[9:11,0] -= .25
        names = 'lf rf lh rh skull lip skull skull chest left right nape throat'.split()
        self.masks = {name:np.array(names)==name for name in names}
        self.masks['skull'][5] = True

    def check_motion(self):
        return audit(self.rest, [self.rest,self.down,self.rest], np.array([[11,12]]),
                     self.masks, water=0, contact=[1], tolerance=.001, edge_limit=8)

    def test_lock(self):
        self.assertAlmostEqual(reach((0,1),(1,1),-90,0),0)
        tracks = self.check_motion()
        with tempfile.TemporaryDirectory() as d:
            path = Path(d)/'motion.npy'
            lock(path, tracks, .001, create=True)
            lock(path, tracks, .001)
            with self.assertRaises(FileExistsError):
                lock(path, tracks, .001, create=True)
            tracks[1,9,2] -= .01
            with self.assertRaisesRegex(ValueError,'landmarks'):
                lock(path, tracks, .001)

    def test_failures(self):
        for idx, axis, delta, fault in [(1,0,.1,'foot'),(9,0,1,'elbow'),(8,2,1,'chest'),
                (slice(4,8),2,.1,'gap'),(6,1,.1,'skull'),(11,2,-.95,'edge')]:
            with self.subTest(fault=fault), self.assertRaisesRegex(ValueError,fault):
                self.down[idx,axis] += delta
                self.check_motion()
            self.down[idx,axis] -= delta


if __name__ == '__main__':
    unittest.main()
