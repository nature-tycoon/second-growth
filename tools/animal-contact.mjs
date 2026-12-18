// Input is four XY pairs per frame in model units. Heights are relative to the level ground plane.
export function summarize({ xy, distance, length }) {
  return ['FL', 'FR', 'BL', 'BR'].map((leg, j) => {
    let min = Infinity, max = -Infinity, slip = 0, contacts = 0, previous = false;
    for (let i = j * 2; i < xy.length; i += 8) {
      const h = xy[i + 1] / length, down = Math.abs(h) <= .001;
      min = Math.min(min, h);
      max = Math.max(max, h);
      if (down && previous) {
        contacts++;
        slip += Math.abs(1 + (xy[i] - xy[i - 8]) / distance);
      }
      previous = down;
    }
    const pct = n => +(100 * n).toFixed(3);
    return { leg, contacts, slip: contacts ? pct(slip / contacts) : null, low: pct(min), high: pct(max) };
  });
}
