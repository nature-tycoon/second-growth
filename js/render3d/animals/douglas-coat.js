// Project markings in rest space so nods and ear turns carry the coat.
// Body and tail colours are a Douglas squirrel's own (Cole, 2026-12-22): dark brown back, orange belly,
// black flank line, rust tail with a pale tip, all soft-edged. p.w is how much a point belongs to the tail.
export const douglasCoat = `
vec3 douglasInk(float r, float g, float b) { return pow(vec3(r,g,b)/255., vec3(2.2)); }
vec3 douglasBody(vec4 p) {
  float x=p.x, h=p.y, z=abs(p.z);
  float px=x/.0134, line=.0134*(248.-.18*(px+74.)+.00085*(px+40.)*(px+40.));
  vec3 c=mix(mix(douglasInk(134.,100.,72.),douglasInk(94.,68.,52.),smoothstep(3.1,4.9,h-.12*x)),douglasInk(128.,92.,66.),smoothstep(2.6,4.6,x)*.75);
  float under=smoothstep(-.12,.2,line-h)*smoothstep(-2.15,-1.35,x-.3*(h-1.9)*(h-1.9))*(1.-smoothstep(2.3,3.1,x));
  c=mix(c,douglasInk(238.,144.,62.),under);
  float t=(x+.35)/2.;
  c=mix(c,douglasInk(34.,24.,23.),smoothstep(-.08,.1,.2*(1.-t*t)-abs(h-line-.06))*.92);
  float throat=smoothstep(-.25,.3,4.7+.10*(x-4.)-h)*smoothstep(1.4,2.2,x-.22*(h-3.))*(1.-smoothstep(.6,1.15,z))*smoothstep(2.2,2.9,h);
  c=mix(c,douglasInk(240.,196.,138.),throat);
  c=mix(c,douglasInk(150.,104.,70.),(1.-smoothstep(.25,.75,h))*(1.-under*.5)); // feet
  c=mix(c,douglasInk(134.,66.,36.),smoothstep(6.3,6.9,h)*(1.-smoothstep(3.3,3.7,x))*smoothstep(.45,.7,z)); // ears
  float tip=smoothstep(-.9,1.5,h-.585*x-10.93)*smoothstep(-.6,1.,-5.2-x);
  vec3 plume=mix(douglasInk(118.,58.,34.),douglasInk(176.,86.,42.),smoothstep(2.6,6.2,h));
  plume=mix(plume,douglasInk(236.,190.,128.),max(tip*.85,smoothstep(.75,1.2,z)*.22));
  return mix(c,plume,smoothstep(.1,.6,p.w));
}
vec3 douglasCoat(vec4 p) {
  vec3 base=douglasBody(p);
  float x=p.x, h=p.y, z=abs(p.z);
  if (x>2.3 && h>4.0) {
    float cheek=smoothstep(2.6,4.6,x)*(1.0-smoothstep(4.69,5.22,h-.035*(x-4.0)));
    base=mix(base,vec3(.84,.57,.32),cheek*.85);
    vec2 uv=vec2(x-4.65,h-5.84+.24*(x-4.65));
    float r=length(uv/vec2(.311,.246));
    float rim=(1.-smoothstep(1.35,1.92,r))*smoothstep(.02,.18,abs(uv.y));
    base=mix(base,vec3(.94,.70,.42),rim);
    base=mix(base,vec3(.033,.014,.009),1.-smoothstep(.95,1.16,r));
    base=mix(base,vec3(.108,.046,.021),1.-smoothstep(.73,.82,r));
    base=mix(base,vec3(.012,.009,.011),1.-smoothstep(.137,.165,length(uv)));
    base=mix(base,vec3(.87),1.-smoothstep(.025,.049,length(uv-vec2(.052,.078))));
    float lip=h-4.55-.095*(x-5.35)-.44*(x-5.35)*(x-5.35);
    float mouth=(1.-smoothstep(.008,.034,abs(lip)))*smoothstep(4.98,5.32,x)*(1.-smoothstep(5.77,5.96,x));
    base=mix(base,vec3(.095,.036,.021),mouth);
    float nose=smoothstep(5.87,5.99,x)*(1.-smoothstep(5.21,5.29,h));
    base=mix(base,vec3(.116,.049,.029),nose);
    base*=1.-.78*(1.-smoothstep(.028,.06,length(vec2(z-.135,h-5.07))))*nose;
  }
  return base;
}`;
