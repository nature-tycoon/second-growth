export async function loadCougar(T,file,scene){
  const header = new DataView(file).getUint32(12,true)
  const gltf = JSON.parse(new TextDecoder().decode(new Uint8Array(file,20,header)))
  const paint = new T.MeshStandardMaterial({vertexColors:true,roughness:.85})
  const whisker = paint.clone()
  paint.vertexColors=false
  const source = gltf.images[0], view = gltf.bufferViews[source.bufferView]
  const bytes = new Uint8Array(file,28+header+view.byteOffset,view.byteLength)
  const bitmap = await createImageBitmap(new Blob([bytes],{type:source.mimeType}))
  const grain = new T.Texture(bitmap)
  grain.wrapS=grain.wrapT=T.RepeatWrapping
  grain.flipY=false
  grain.colorSpace=T.SRGBColorSpace
  grain.anisotropy=4
  grain.needsUpdate=true
  paint.map=grain
  const clay = new T.MeshStandardMaterial({color:0xeac79f})
  // The generator writes tightly packed attributes with identity transforms.
  function attr(index){
    const a=gltf.accessors[index],v=gltf.bufferViews[a.bufferView]
    const type=({5126:Float32Array,5125:Uint32Array,5121:Uint8Array,5123:Uint16Array})[a.componentType]
    const n=({SCALAR:1,VEC2:2,VEC3:3,VEC4:4})[a.type]
    return new T.BufferAttribute(new type(file,28+header+v.byteOffset+(a.byteOffset||0),n*a.count),n,!!a.normalized)
  }
  const bones = new Map(), skin=gltf.skins?.[0]
  let skeleton, mixer, clips
  const rig = new T.Group()
  if(skin){
    for(const id of skin.joints){
      const bone=new T.Bone(),source=gltf.nodes[id]
      bone.name=source.name
      bone.position.fromArray(source.translation)
      bones.set(id,bone)
    }
    for(const [id,bone] of bones)
      for(const child of gltf.nodes[id].children||[])bone.add(bones.get(child))
    rig.add(bones.get(skin.skeleton))
    rig.updateMatrixWorld(true)
    skeleton=new T.Skeleton([...bones.values()])
  }
  for(const mesh of gltf.meshes){
    const p=mesh.primitives[0],g=new T.BufferGeometry()
    for(const [name,key] of Object.entries({position:'POSITION',normal:'NORMAL',color:'COLOR_0'}))
      if(p.attributes[key]!=null)g.setAttribute(name,attr(p.attributes[key]))
    g.setIndex(attr(p.indices))
    if(p.attributes.TEXCOORD_0!=null)g.setAttribute('uv',attr(p.attributes.TEXCOORD_0))
    const material=g.hasAttribute('uv')?paint:whisker
    if(skin){
      g.setAttribute('skinIndex',attr(p.attributes.JOINTS_0))
      g.setAttribute('skinWeight',attr(p.attributes.WEIGHTS_0))
      const model=new T.SkinnedMesh(g,material)
      model.bind(skeleton,new T.Matrix4())
      model.frustumCulled=false
      scene.add(model)
    }else scene.add(new T.Mesh(g,material))
  }
  if(skin){
    mixer=new T.AnimationMixer(rig)
    clips=gltf.animations.map(clip=>new T.AnimationClip(clip.name,-1,clip.channels.map(c=>{
      const sampler=clip.samplers[c.sampler]
      const rotation=c.target.path==='rotation'
      const Track=rotation?T.QuaternionKeyframeTrack:T.VectorKeyframeTrack
      const key=bones.get(c.target.node).name+(rotation?'.quaternion':'.position')
      return new Track(key,attr(sampler.input).array,attr(sampler.output).array)
    })))
  }
  return {skin,rig,paint,whisker,clay,mixer,clips}
}
