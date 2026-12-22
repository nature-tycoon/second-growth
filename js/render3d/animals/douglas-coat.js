// Project markings in rest space so nods and ear turns carry the coat.
export const douglasCoat = `
vec3 douglasCoat(vec3 p, vec3 base) {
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
