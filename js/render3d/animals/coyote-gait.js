// Same stride multiplier for the actor's distance clock and the planted paw.
const start = 1.03, full = 1.25, extension = .32;
export function gallopScale(gait) {
  const t = Math.min(1, Math.max(0, (gait - start) / (full - start)));
  return 1 + extension * t*t*(3-2*t);
}

const blend = `smoothstep(${start}, ${full}, gait)`;
export const COYOTE_STEP = `
  float gallop = ${blend};
  if (gallop > 0.0) {
    // Rotary sequence: left hind, right hind, right fore, left fore.
    // Both pairs have a short airborne gap before the next landing.
    bool fore = aPart < 2.5;
    // Interpolate landing times along the short arc of the cycle.
    // Mixing two posed legs instead would leave a hovering foot.
    // (The left hind walks in at .82 and goes on round to 1.21, not back through half a cycle.)
    float shift = fore ? (aPart < 1.5 ? -.21 : .21) : (aPart < 3.5 ? .71 : .29);
    float landing = (off > 1. ? .5 : 0.) - lag*(1.-gallop) + shift*gallop;
    float c = fract(ph * .159154943 - landing);
    float support = mix(stance, .328, gallop);
    float flight = clamp((c - support) / (1. - support), 0., 1.);
    float gather = sin(3.14159265 * flight);
    float arc = gather*gather;
    float distancePerCycle = uStride * gait * (1. + ${extension} * gallop);
    float dx = (.5*support - c + smoothstep(0., 1., flight)) * distancePerCycle;
    float swing = smoothstep(0.,1.,flight);
    float height = 4.*swing*(1.-swing)*.2*gait;
    float dy = mix(height,arc*(fore ? .46 : .39),gallop)*aPivot.y - abs(sin(ph))*uBob*gait;
    // Elbow folds back, stifle leads the hock. Release the pastern last.
    float level = clamp(position.y/aPivot.y,0.,1.);
    float bend = 4.*level*(1.-level);
    dx += gallop*(fore ? -.22 : .22)*aPivot.y*arc*bend;
    // Shorten the limb while it reaches outward in suspension.
    float suspension = sin(6.2831853*flight);
    dy += gallop*.10*aPivot.y*smoothstep(.0,.13,flight)*(1.-smoothstep(.87,1.,flight))*abs(suspension);
    float paw = 1. - smoothstep(.09,.27,level);
    dx -= gallop*paw*arc*aPivot.y*.12;
    stepX = dx;
    stepY = dy;
  }
`;

export const COYOTE_TAIL = `
  // Feather the dock, then carry the free brush back behind the hocks.
  // Integrate the turn along the centreline so the brush keeps its
  // length and thickness while the short section at the dock bends.
  vec2 axis = vec2(-.514496,-.857493);
  vec2 rel = position.xy-aPivot.xy;
  float lengthOnTail = max(0.,dot(axis,rel)-.027*uLength);
  float carry = smoothstep(.0,.82,gait);
  float stream = max(${blend},max(-fly,0.));
  float turn = .04 + .34*carry + .45*stream + .055*sin(ph-.9)*carry;
  float radius = .175*uLength/turn;
  float lift = min(turn,lengthOnTail/radius);
  vec2 curved = radius*vec2(sin(lift),cos(lift)-1.);
  vec2 arcEnd = axis*curved.x + vec2(-axis.y,axis.x)*curved.y;
  vec2 from = aPivot.xy + axis*(.027*uLength + radius*lift);
  p = rotZ(p,vec3(from,0.),-lift);
  p.xy += arcEnd - axis*radius*lift;
  n = rotZ(n,zero,-lift);
`;

export const COYOTE_BODY = `
  if (aAnim.y > ${start} && aAnim.z == 0.) {
    float run = smoothstep(${start}, ${full}, aAnim.y);
    float beat = animPhase() - 1.00;
    float fold = cos(beat);
    float x = position.x/uLength;
    float spine = smoothstep(-.29,.31,x);
    float torso = smoothstep(.12,.55,position.y/uLength);
    float onBack = (aPart > .5 && aPart < 4.5) ? torso : 1.;
    float waist = 4.*spine*(1.-spine);
    // Round the lumbar spine in gathered suspension. The shoulder
    // and hip absorb weight half a cycle apart, with a quiet head.
    float pitch = sin(beat-.1)*(spine-.5);
    vec2 flex = vec2((.5-spine)*fold*.10,
      .049*fold*waist + .095*pitch - .031*cos(2.*beat+2.95));
    faunaPosition.xy += flex * uLength * onBack * run;
    objectNormal = rotZ(objectNormal,vec3(0.),run*onBack*
      (.15*sin(beat-.1)+.29*(1.-2.*spine)*fold));
  }
`;
