const {assets,tr}=window,T=await import(assets.three)
const $=id=>document.getElementById(id),V=T.Vector3,pi=Math.PI,{sin,cos}=Math,clamp=T.MathUtils.clamp
const handheld=document.documentElement.classList.contains('touch')
const scene=new T.Scene,cam=new T.PerspectiveCamera(54,1,.12,650),r=new T.WebGLRenderer({antialias:!handheld})
document.body.prepend(r.domElement)
const loader=new T.TextureLoader()
const [atlas,skyMap,facades,plumes,roadMap,soot,finishes,gear,rooms,sand]=await Promise.all(['atlas','dusk','walls','smoke','road','soot','finishes','gear','rooms','sand'].map(n=>loader.loadAsync(assets[n])))
function tile(x,y,u=1,v=1,source=atlas){
 const img=source.image,c=document.createElement('canvas'),size=img.width/2
 c.width=c.height=handheld?384:620
 c.getContext('2d').drawImage(img,x*size+3,y*size+3,size-6,size-6,0,0,c.width,c.height)
 const tex=new T.CanvasTexture(c)
 tex.colorSpace=T.SRGBColorSpace
 tex.wrapS=tex.wrapT=T.RepeatWrapping
 tex.repeat.set(u,v)
 tex.anisotropy=Math.min(8,r.capabilities.getMaxAnisotropy())
 return tex
}
const quality=()=>$('quality').value
let target
const output=new T.Scene(),ortho=new T.OrthographicCamera(-1,1,1,-1,0,1)
const grade=new T.ShaderMaterial({
 uniforms:{bloomMap:{value:null},sunUV:{value:new T.Vector3()},frame:{value:null},depthMap:{value:null},pixel:{value:new T.Vector2()},clock:{value:0}},
 vertexShader:`varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}`,
 fragmentShader:`uniform sampler2D frame,depthMap,bloomMap;uniform vec3 sunUV;
 uniform vec2 pixel; uniform float clock; varying vec2 v;
 float distanceAt(vec2 p){return .12/(1.-texture2D(depthMap,p).x*(1.-.12/650.));}
 void main(){
  vec3 col=texture2D(frame,v).rgb;
  vec3 glow=vec3(0.);float ao=0.,d=distanceAt(v);
  for(int i=0;i<16;i++){
   float f=float(i),a=f*2.39996;
   vec2 dir=vec2(cos(a),sin(a))*pixel;
   float delta=d-distanceAt(v+dir*(2.+mod(f,6.)*1.65));
   ao+=smoothstep(.025,.24,delta)*(1.-smoothstep(.28,1.7,delta));
  }
  glow=textureLod(bloomMap,v,1.).rgb*.09+textureLod(bloomMap,v,3.).rgb*.12+textureLod(bloomMap,v,5.).rgb*.085;
  float shafts=0.;
  for(int i=0;i<14;i++){
   float f=float(i)/14.;
   shafts+=textureLod(bloomMap,mix(v,sunUV.xy,f*.82),1.).a*(1.-f);
  }
  float edge=smoothstep(.045,.51,dot(v-.5,v-.5));
  vec2 shift=(v-.5)*pixel*edge*2.3;
  col.r=texture2D(frame,v+shift).r;
  col.b=texture2D(frame,v-shift).b;
  col=col*(1.-ao*.035)+glow+vec3(.026,.016,.008)*shafts*sunUV.z*max(0.,1.-length(v-sunUV.xy)*1.65);
  col=mix(col*vec3(.86,.98,1.09),col*vec3(1.10,1.015,.9),smoothstep(.04,.69,col.r));
  col=col*(1.19+.145*col)/(1.+.36*col);
  col*=1.-.46*edge;
  col+=.0042*(fract(sin(dot(v+fract(clock),vec2(71.13,27.37)))*43758.)-.5);
  gl_FragColor=vec4(max(col,vec3(0.)),1.);
  #include <colorspace_fragment>
 }`
})
output.add(new T.Mesh(new T.PlaneGeometry(2,2),grade))
// Reduced-resolution highlights feed several bloom radii. Backlit dust also picks
// up shafts from bright, unoccluded patches of sky.
const brightScene=new T.Scene()
const bright=new T.ShaderMaterial({
 uniforms:{frame:{value:null},depthMap:{value:null},pixel:{value:new T.Vector2()}},
 vertexShader:grade.vertexShader,
 fragmentShader:`uniform sampler2D frame,depthMap;uniform vec2 pixel;varying vec2 v;
 void main(){
  vec3 total=vec3(0.);float sky=0.;
  for(int i=0;i<4;i++){
   vec2 uv=v+vec2(i%2,i/2)*pixel*2.-pixel;
   vec3 c=texture2D(frame,uv).rgb;
   float l=dot(c,vec3(.26,.62,.12));
   total+=min(vec3(4.),c)*smoothstep(.48,1.12,l);
   sky+=smoothstep(.9993,.9998,texture2D(depthMap,uv).r)*smoothstep(.48,.85,l);
  }
  gl_FragColor=vec4(total*.25,sky*.25);
 }`
})
brightScene.add(new T.Mesh(new T.PlaneGeometry(2,2),bright))
let highlights
const sunScreen=new T.Vector3()
function resizeGame(){
 const w=document.documentElement.clientWidth,h=document.documentElement.clientHeight
 const level=quality(),ultra=level==='ultra'
 r.setPixelRatio(Math.min(level==='low'?(handheld?1:.8):ultra?1.75:1.25,devicePixelRatio,Math.sqrt((handheld?1350000:5500000)/(w*h))))
 r.setSize(w,h,false)
 cam.aspect=w/h
 cam.fov=cam.aspect<1?68:54;cam.updateProjectionMatrix()
 r.shadowMap.enabled=level!=='low'
 if(target){target.dispose();highlights.dispose();target=null}
 if(!ultra)return
 const rw=r.domElement.width,rh=r.domElement.height
 target=new T.WebGLRenderTarget(rw,rh,{type:r.extensions.has('EXT_color_buffer_float')?T.HalfFloatType:T.UnsignedByteType,depthTexture:new T.DepthTexture(rw,rh)})
 highlights=new T.WebGLRenderTarget(Math.ceil(rw/3),Math.ceil(rh/3),{depthBuffer:false,generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter})
 bright.uniforms.frame.value=target.texture;bright.uniforms.depthMap.value=target.depthTexture
 bright.uniforms.pixel.value.set(1/rw,1/rh)
 grade.uniforms.bloomMap.value=highlights.texture
 grade.uniforms.frame.value=target.texture;grade.uniforms.depthMap.value=target.depthTexture
 grade.uniforms.pixel.value.set(1/rw,1/rh)
}
function renderWorld(){
 dust.geometry.setDrawRange(0,quality()==='low'?280:target?2800:1150)
 dust.material.uniforms.clock.value=time
 r.setRenderTarget(target||null);r.render(scene,cam)
 if(target){
  sunScreen.copy(cam.position).add(new V(0,.205,-1).multiplyScalar(300)).project(cam)
  grade.uniforms.sunUV.value.set(.5+.5*sunScreen.x,.5+.5*sunScreen.y,sunScreen.z<1?1-night.value:0)
  grade.uniforms.clock.value=time
  r.setRenderTarget(highlights);r.render(brightScene,ortho)
  r.setRenderTarget(null);r.render(output,ortho)
 }
}
const motes=new T.BufferGeometry(),coords=new Float32Array(2800*3)
for(let i=0;i<coords.length;i++)coords[i]=Math.random()*42
motes.setAttribute('position',new T.BufferAttribute(coords,3))
const dust=new T.Points(motes,new T.ShaderMaterial({
 uniforms:{clock:{value:0}},transparent:true,depthWrite:false,blending:T.AdditiveBlending,
 vertexShader:`uniform float clock; varying float alpha,ember;
 void main(){
 vec3 p=position+vec3(clock*.63,sin(position.x+clock*.6)*.6-clock*.17,clock*.23);
 ember=step(.89,fract(position.x*21.14));
 p+=ember*vec3(sin(clock*2.+position.y)*.54,clock*1.34,0.);
 p=mod(p-cameraPosition+21.,42.)-21.;
 float d=length(p);alpha=.44*smoothstep(1.,4.,d)*(1.-smoothstep(12.,21.,d));
 gl_Position=projectionMatrix*viewMatrix*vec4(cameraPosition+p,1.);
 alpha*=mix(.72,2.+sin(clock*4.+position.z),ember);
 gl_PointSize=clamp((28.+34.*ember)/max(1.,d),1.,4.+4.*ember);
 }`,
 fragmentShader:`varying float alpha,ember;void main(){gl_FragColor=vec4(mix(vec3(1.,.77,.46),vec3(1.8,.32,.034),ember),alpha*(1.-smoothstep(.04,.5,length(gl_PointCoord-.5))));}`
}))
dust.frustumCulled=false;scene.add(dust)
// Generate one normal texture per facade atlas. Keep hard trim ridges and
// low-frequency masonry relief separate to avoid exaggerating glass reflections.
function normalAtlas(tile,type){
 const img=tile.image,w=img.width,h=img.height
 const rgba=img.getContext('2d').getImageData(0,0,w,h).data
 const field=new Float32Array(w*h),normals=new Uint8Array(w*h*4)
 for(let y=0,p=0;y<h;y++)for(let x=0;x<w;x++,p++){
  const u=(x*3/w)%1,v=(y*(type===4?4:3)/h)%1
  const luma=(rgba[p*4]*.28+rgba[p*4+1]*.58+rgba[p*4+2]*.14)/255
  const edge=Math.min(u,1-u,v,1-v)
  const border=1-T.MathUtils.smoothstep(edge,.04,.095)
  const trim=1-T.MathUtils.smoothstep(Math.abs(edge-.065),.002,.023)
  field[p]=type<0?luma:type===1?border*.43+trim*.27+luma*.05:
   luma*.53+border*.24+trim*.11
 }
 for(let y=0,p=0;y<h;y++)for(let x=0;x<w;x++,p++){
  const dx=(field[p+(x>0?-1:0)]-field[p+(x<w-1?1:0)])*1.5+
   (field[p+(x>=4?-4:0)]-field[p+(x<w-4?4:0)])*.8
  const dy=(field[p+(y<h-1?w:0)]-field[p+(y>0?-w:0)])*1.5+
   (field[p+(y<h-4?4*w:0)]-field[p+(y>=4?-4*w:0)])*.8
  const f=127/Math.sqrt(dx*dx+dy*dy+1)
  normals[4*p]=128+dx*f;normals[4*p+1]=128+dy*f;normals[4*p+2]=128+f;normals[4*p+3]=255
 }
 const tex=new T.DataTexture(normals,w,h)
 tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.flipY=true;tex.generateMipmaps=true
 tex.magFilter=T.LinearFilter;tex.minFilter=T.LinearMipmapLinearFilter;tex.anisotropy=tile.anisotropy;tex.needsUpdate=true
 return tex
}
function detailWall(material,type){
 const compile=material.onBeforeCompile
 material.onBeforeCompile=shader=>{
  compile.call(material,shader)
  shader.vertexShader='varying vec2 wallUV; varying float tone;\n'+shader.vertexShader.replace('#include <uv_vertex>',`
   #include <uv_vertex>
   wallUV=uv;
   float ix=float(gl_InstanceID);
   tone=fract(sin(ix*13.3)*532.8);
   vec2 shift=vec2(mod(ix,3.)/3.,mod(floor(ix/3.),${type===4?'4.)/4.':'3.)/3.'});
   vMapUv+=shift;
   vNormalMapUv+=shift;
   #ifdef USE_EMISSIVEMAP
    vEmissiveMapUv+=shift;
   #endif
  `)
  shader.fragmentShader='varying vec2 wallUV; varying float tone;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
   float topShade=smoothstep(0.,.155,1.-wallUV.y);
   float sideShade=smoothstep(0.,.046,min(wallUV.x,1.-wallUV.x));
   outgoingLight*=(.69+.31*topShade)*(.78+.22*sideShade)*(.86+.21*tone);
   float rim=pow(1.-abs(dot(normalize(vViewPosition),normal)),3.);
   outgoingLight+=vec3(.15,.17,.19)*rim*${type===1?'1.0':'.15'};
   #include <opaque_fragment>
  `)
 }
 material.customProgramCacheKey=()=>'relief-'+type
}

const night={value:0}
rooms.colorSpace=T.SRGBColorSpace
facades.colorSpace=T.SRGBColorSpace
function roomWindows(material,office){
 material.onBeforeCompile=shader=>{
  Object.assign(shader.uniforms,{night,roomArt:{value:rooms},horizon:{value:skyMap},opposite:{value:facades}})
  const fields='varying vec3 roomRay,mirrorRay,panelPos;varying vec2 pane;varying float roomID;\n'
  shader.vertexShader=fields+shader.vertexShader.replace('#include <project_vertex>',`
    #include <project_vertex>
    mat3 axes=mat3(modelMatrix*instanceMatrix);
    panelPos=(modelMatrix*instanceMatrix*vec4(position,1.)).xyz;
    vec3 eye=panelPos-cameraPosition;
    roomRay=vec3(dot(eye,normalize(axes[0])),dot(eye,normalize(axes[1])),dot(eye,normalize(axes[2])));
    mirrorRay=reflect(eye,normalize(axes[2]));
    roomID=fract(sin(float(gl_InstanceID)*3.13+axes[0].x)*234.1);
    pane=uv;
  `)
  shader.fragmentShader=fields+'uniform sampler2D roomArt,horizon,opposite;uniform float night;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
    vec2 margin=min(pane,1.-pane);
    bool inPane=${office?'margin.x>.07&&margin.y>.084':'margin.x>.19&&margin.y>.185'};
    if(inPane&&abs(pane.x-.5)>.012&&abs(roomRay.z)>.01){
     vec3 rd=vec3(roomRay.xy*vec2(.52,.74)/max(abs(roomRay.z),.01),-1.);
     vec3 cell=vec3(pane,1.);
     vec3 travel=(step(vec3(0.),rd)-cell)/(rd+vec3(.000001));
     vec3 hit=cell+rd*min(travel.z,min(travel.x,travel.y));
     float lamp=step(.68-.29*night,roomID);
     vec2 offset=vec2(lamp>.5?0.:1.,step(.5,fract(roomID*7.)));
     vec2 face=clamp(hit.xy,.01,.99);
     vec3 back=texture2D(roomArt,(offset+face)*.5).rgb;
     vec3 light=mix(vec3(.075,.094,.14),vec3(1.,.54,.21),lamp);
     vec3 room=light*(.15+.13*hit.y+.14*hit.z);
     if(hit.y<.005)room*=.41;
     if(hit.y>.995&&abs(hit.x-.5)<.24&&abs(hit.z-.45)<.105)room=light*2.35;
     if(hit.z<.002)room=back*(1.5+lamp*(.7+night))+.036*light;
     room*=1.+lamp*night*.54;
     room*=.62+.38*smoothstep(.0,.08,min(min(hit.x,1.-hit.x),min(hit.y,1.-hit.y)));
     vec3 ray=normalize(mirrorRay);
     vec2 skyUV=vec2(fract(.5-atan(ray.x,-ray.z)/6.283185),.448+asin(ray.y)/3.141593);
     vec3 env=texture2D(horizon,skyUV).rgb*mix(vec3(1.),vec3(.065,.105,.23),night);
     // Intersect a virtual street wall across the road for parallax in the reflection.
     vec3 q=panelPos+ray*(20./max(.24,max(abs(ray.x),abs(ray.z))));
     float block=floor((q.x+q.z)/14.);
     vec2 uv=fract(vec2((q.x+q.z)/12.,q.y/10.));
     vec3 reflected=texture2D(opposite,vec2(.5,0.)+uv*.49).rgb;
     float roof=11.+14.*fract(sin(block*42.5)*837.);
     env=mix(reflected*.55+vec3(.028,.023,.02),env,smoothstep(roof-.2,roof+.2,q.y));
     float fresnel=pow(1.-abs(normalize(roomRay).z),3.);
     float strength=mix(.29,.84,fresnel)*(1.-.5*night);
     outgoingLight=mix(room,env,strength)+outgoingLight*.14;
    }
    #include <opaque_fragment>
  `)
 }
}

const paintMap=tile(0,0),stone=tile(0,1),front=tile(1,1)
function surface(map,color,bumpScale,metalness=.06){
 return new T.MeshStandardMaterial({map,color,bumpMap:map,bumpScale,roughness:.78,metalness})
}
const concrete=surface(stone,0xbdb8ac,.085)
scene.fog=new T.FogExp2(0xe3ac82,.009)
skyMap.colorSpace=T.SRGBColorSpace
skyMap.wrapS=T.RepeatWrapping
const sky=new T.Mesh(new T.SphereGeometry(450,80,48),new T.ShaderMaterial({
 side:T.BackSide,depthWrite:false,uniforms:{pano:{value:skyMap},night},
 vertexShader:`varying vec2 st;void main(){st=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
 fragmentShader:`uniform sampler2D pano;uniform float night;varying vec2 st;void main(){
  float v=st.y-.052;
  float d=min(st.x,1.-st.x);
  vec3 a=texture2D(pano,vec2(st.x,v)).rgb;
  vec3 b=texture2D(pano,vec2(1.-st.x,v)).rgb;
  vec3 c=mix(a,b,.5*(1.-smoothstep(0.,.065,d)));
  c=mix(c,vec3(.11,.10,.12),smoothstep(.85,1.,st.y));
  vec2 delta=(st-vec2(.535,.588))*vec2(2.,1.);
  float moon=length(delta);
  vec2 grid=st*vec2(1800.,900.);
  float star=step(.993,fract(sin(dot(floor(grid),vec2(41.57,83.54)))*4532.41));
  vec3 blue=vec3(.009,.021,.057)+vec3(.032,.065,.103)*dot(c,vec3(.3,.55,.15));
  blue+=vec3(.65,.79,1.)*(.18*exp(-moon*42.)+1.7*(1.-smoothstep(.008,.009,moon)));
  blue+=.48*star*smoothstep(.55,.72,st.y)*(1.-smoothstep(.05,.42,length(fract(grid)-.5)));
  c=mix(c,blue,1.-pow(1.-night,2.));
  gl_FragColor=vec4(c,1.);
  #include <colorspace_fragment>
 }`
}))
sky.rotation.y=pi/2
const skyFill=new T.HemisphereLight(0xe2efff,0xc1a78c,1.85)
scene.add(sky,skyFill)
const sun=new T.DirectionalLight(0xffcd91,3.75);sun.position.set(60,46,-65);scene.add(sun)
r.shadowMap.enabled=true;r.shadowMap.type=T.PCFShadowMap;sun.castShadow=true;sun.shadow.mapSize.setScalar(handheld?1024:2048)
Object.assign(sun.shadow.camera,{left:-56,right:56,top:56,bottom:-56,far:230});sun.shadow.normalBias=.045;scene.add(sun.target)
let seed=783
const rand=()=>((seed=seed*16807%2147483647)/2147483647),cube=new T.BoxGeometry,round=new T.CylinderGeometry(1,1,1,20),mats=new Map
function group(p=scene){let g=new T.Group;p.add(g);return g}
function mat(c){if(c.isMaterial)return c;if(!mats.has(c))mats.set(c,new T.MeshStandardMaterial({color:c,roughness:.73,metalness:.16}));return mats.get(c)}
function part(p,c,x,y,z,w,h,l,geo=cube){let m=new T.Mesh(geo,mat(c));m.position.set(x,y,z);m.scale.set(w,h,l);m.castShadow=m.receiveShadow=true;p.add(m);return m}
function batch(g){
 let sets=new Map
 for(let m of [...g.children])if(m.isMesh&&!m.isInstancedMesh){let k=m.geometry.uuid+m.material.uuid;if(!sets.has(k))sets.set(k,[]);sets.get(k).push(m)}
 for(let ms of sets.values())if(ms.length>1){let b=new T.InstancedMesh(ms[0].geometry,ms[0].material,ms.length);ms.forEach((m,i)=>{m.updateMatrix();b.setMatrixAt(i,m.matrix);if(m.fixture)m.fixture.parts.push({mesh:b,index:i,source:m});g.remove(m)});b.castShadow=b.receiveShadow=true;g.add(b)}
}
const dark=0x262828,steel=0x514e44,lit=new T.MeshBasicMaterial({color:0xff4926}),glass=0x203541
mats.set(0x777960,surface(paintMap,0xffffff,.055,.24))
mats.set(0x484e41,surface(paintMap,0xaaa99f,.045,.32))
for(const tint of [0x777960,0x484e41])mats.get(tint).color.multiplyScalar(1.85)
mats.set(steel,surface(stone,0x887f70,.04,.58))
mats.set(dark,surface(stone,0x404144,.035,.35))
mats.set(0x804438,surface(paintMap,0xff9473,.06,.2))
mats.set(0x563732,surface(stone,0x906055,.04))
const chipMap=tile(0,0,1,1,finishes),zinc=tile(0,1,1,1,finishes),brick=tile(1,1,1,1,finishes)
const plate=surface(tile(1,0,1,1,gear),0xd9d6bf,.084,.32)
const pack=surface(tile(0,0,1,1,gear),0xffead4,.097)
const grille=surface(tile(0,1,1,1,gear),0xffecd2,.085,.43)
const pole=surface(zinc,0xa5a6a8,.055,.46)
mats.set(0xa19d87,surface(tile(1,0,1,1,finishes),0xfff5dc,.031,.4))
mats.set(0xd99038,surface(zinc,0xffab39,.031,.12))
for(const c of [0x635b51,0x958878,0x514d48,0x564c49,0x38494e,0x864934,0x74716b,0x47565b,0x645840,glass])mats.set(c,surface(chipMap,c,.11))
const lampFace=new T.MeshBasicMaterial({color:new T.Color(2.1,1.39,.65)})
const tapered=new T.CylinderGeometry(.58,1,1,10)
const lantern=new T.SphereGeometry(1,12,6)
const haloCanvas=document.createElement('canvas');haloCanvas.width=haloCanvas.height=96
const haloCtx=haloCanvas.getContext('2d'),haloGradient=haloCtx.createRadialGradient(48,48,0,48,48,48)
haloGradient.addColorStop(0,'#ffeab4e0');haloGradient.addColorStop(.2,'#ffbd6048');haloGradient.addColorStop(1,'#ff9d4000')
haloCtx.fillStyle=haloGradient;haloCtx.fillRect(0,0,96,96)
const halo=new T.MeshBasicMaterial({map:new T.CanvasTexture(haloCanvas),transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide})
const disc=new T.PlaneGeometry()
const lamps=[]
function lamp(x,z,s){
 const fixture={x,z,bulb:new V(x+2.12*s,6.46,z),parts:[],down:false}
 lamps.push(fixture)
 const first=city.children.length
 part(city,pole,x,.31,z,.39,.62,.39,tapered)
 part(city,pole,x,3.41,z,.121,6.1,.121,tapered)
 part(city,dark,x,.71,z,.14,.22,.14,round)
 part(city,plate,x,.93,z+.114,.23,.48,.12)
 for(let h of [1.33,5.38,6.24])part(city,steel,x,h,z,.127,.088,.127,round)
 part(city,pole,x+.91*s,6.68,z,.074,2.1,.074,round).rotation.z=-s*1.25
 part(city,pole,x+.66*s,6.12,z,.045,1.8,.045,round).rotation.z=-s*.86
 part(city,pole,x+2.12*s,7.02,z,.75,.18,.355,lantern)
 part(city,lampFace,x+2.12*s,6.92,z,.58,.096,.29,lantern)
 for(let a of [0,Math.PI/2])part(city,halo,x+2.12*s,6.85,z,2.2,1.55,1,disc).rotation.y=a
 part(city,halo,x+2.12*s,.04,z,6,7,1,disc).rotation.x=-pi/2
 for(const m of city.children.slice(first))m.fixture=fixture
}


const shadeCanvas=document.createElement('canvas')
shadeCanvas.width=shadeCanvas.height=128
const shadeCtx=shadeCanvas.getContext('2d'),gradient=shadeCtx.createRadialGradient(64,64,0,64,64,64)
gradient.addColorStop(0,'#090605ee');gradient.addColorStop(.58,'#110b0899');gradient.addColorStop(1,'#110b0800')
shadeCtx.fillStyle=gradient;shadeCtx.fillRect(0,0,128,128)
const shade=new T.MeshBasicMaterial({map:new T.CanvasTexture(shadeCanvas),transparent:true,depthWrite:false})
// Raised slabs share the same profile for rendering and wheel contact.
const slabs=[]
const rubbleSize=768,rubble=new Float32Array(rubbleSize*rubbleSize)
function cacheRubble(b,o){
 if(o.w<.35&&o.l<.35)return
 const x=b.g.position.x+o.x,z=b.g.position.z+o.z
 const w=o.w/2,l=(o.t>1?o.t:o.l)/2,r=Math.hypot(w,l)
 const a=cos(o.a),d=sin(o.a)
 for(let i=Math.floor((x-r+96)*4);i<=(x+r+96)*4;i++)
 for(let j=Math.floor((z-r+96)*4);j<=(z+r+96)*4;j++){
  if(i<0||i>=rubbleSize||j<0||j>=rubbleSize)continue
  const u=i/4-96-x,v=j/4-96-z
  if(Math.abs(u*a-v*d)>w||Math.abs(u*d+v*a)>l)continue
  const k=i+j*rubbleSize
  rubble[k]=Math.max(rubble[k],o.y+Math.min(.16,(o.t>1?o.l:o.t)*.5))
 }
}
function debrisHeight(x,z){
 const k=Math.round((x+96)*4)+Math.round((z+96)*4)*rubbleSize
 let h=0
 for(let i=-2;i<=2;i++)for(let j=-2;j<=2;j++)h=Math.max(h,rubble[k+i+j*rubbleSize]-.061*(i*i+j*j))
 return h
}
// A smooth crown spans a single city block. The road mesh, wheels and prints
// all use world-space heights from the same function.
const rises=[
 [0,17,1.25],[34,51,1.56],[-34,17,1.7],[0,-51,1.62],
 [68,-17,1.34],[-68,-51,1.44],[34,-17,1.5]
]
function hill(x,z){
 const cx=Math.round(x/34)*34,cz=Math.floor(z/34)*34+17
 if(Math.abs(x-cx)>=8||Math.abs(z-cz)>=8.4)return 0
 for(const [X,Z,h] of rises)if(cx===X&&cz===Z){
  const lateral=1-T.MathUtils.smoothstep(Math.abs(x-X),3.6,8)
  return h*lateral*cos((z-Z)*pi/16.8)**2
 }
 return 0
}
function pavedRise(g,x,z){
 const geo=new T.PlaneGeometry(17,17,40,64).rotateX(-pi/2)
 const v=geo.attributes.position
 for(let n=0;n<v.count;n++)v.setY(n,hill(v.getX(n)+x,v.getZ(n)+z))
 geo.computeVertexNormals()
 part(g,asphalt,x,0,z,1,1,1,geo)
}
function buildRoads(){
 for(let i=-2;i<=2;i++)for(let j=-2;j<=2;j++){
  if(rises.some(([X,Z])=>X===34*i&&Z===34*j-17))continue
  const x=34*i+(j%2?2:-2),z=j*34-13
  for(let k=0;k<3;k++){
   const pad={x:x+k*2.6,z:z-k*1.03,w:1.29,l:1.45,h:[.25,.46,.33][k]}
   slabs.push(pad)
   part(city,concrete,pad.x,pad.h/2,pad.z,pad.w*2,pad.h,pad.l*2)
   for(let s of [-1,1])part(city,steel,pad.x,pad.h+.006,pad.z+s*1.32,2.5,.014,.09)
  }
 }
}
// Index stones in every two-metre cell reachable by the tread.
const stones=new Map()
function stoneKey(x,z){return Math.floor(x/2)+256*Math.floor(z/2)}
function scatterStones(){
 const stoneMat=[concrete,0x635b51,0x958878,0x514d48]
 function placeStone(x,z,r){
  if(ground(x,z)>.03)return
  const stone={x,z,r,h:r*(.68+rand()*.38)}
  const m=part(city,stoneMat[Math.floor(rand()*4)],x,.012,z,r,stone.h,r,debris)
  m.rotation.y=rand()*pi
  if(r<.065)return
  for(let i=Math.floor((x-1.2)/2);i<=Math.floor((x+1.2)/2);i++)
   for(let j=Math.floor((z-1.2)/2);j<=Math.floor((z+1.2)/2);j++){
    const key=i+256*j
    if(!stones.has(key))stones.set(key,[])
    stones.get(key).push(stone)
   }
 }
 function cluster(x,z,r){
  placeStone(x,z,r)
  for(let k=0;k<9;k++){
   const a=rand()*2*pi,d=r+rand()*1.35
   placeStone(x+d*cos(a),z+d*sin(a),r*(.12+rand()*.32))
  }
 }
 // Left track at the initial heading, then the right one.
 cluster(.7,17.16,.28);cluster(4.29,15.82,.32)
 for(let i=-2;i<=2;i++)for(let j=0;j<34;j++){
  const u=i*34+rand()*14-7,v=rand()*156-78
  cluster(j%2?u:v,j%2?v:u,.09+rand()*.23)
 }
}
function stoneLift(x,z,c,s,radius){
 const list=stones.get(stoneKey(x,z))
 let h=0
 if(list)for(const rock of list){
  const dx=rock.x-x,dz=rock.z-z
  const side=Math.max(0,Math.abs(dx*c-dz*s)-.4)
  const along=dx*s+dz*c,R=radius+rock.r
  const sq=R*R-side*side-along*along
  if(sq>0)h=Math.max(h,rock.h+Math.sqrt(sq)-R)
 }
 return h
}
function ground(x,z){
 let h=Math.max(hill(x,z),debrisHeight(x,z))
 for(const p of slabs){
  const dx=Math.abs(p.x-x)-p.w,dz=Math.abs(p.z-z)-p.l
  if(dx<.48&&dz<.48)h=Math.max(h,p.h*(1-T.MathUtils.smoothstep(Math.max(dx,dz),0,.48)))
 }
 return h
}
function instances(g,geo,color,n){
 let b=new T.InstancedMesh(geo,mat(color),n)
 b.castShadow=b.receiveShadow=true;b.frustumCulled=false;g.add(b);return b
}
function makeTrack(g,s,paint,edge){
 const n=72,base=instances(g,cube,dark,n),pads=instances(g,cube,steel,n),pins=instances(g,round,edge,n)
 const rims=[[1.57,.42,dark,.65],[1.9,.34,paint,.09],[1.96,.23,edge,.065],[2,.13,paint,.06]].map(([x,r,c,w])=>({x,r,w,m:instances(g,round,c,7)}))
 const bolts=instances(g,round,steel,42),obj=new T.Object3D
 let phase=0,spin=0
 function put(mesh,i,x,y,z,w,h,l,a,tilt=0){
  obj.position.set(x,y,z);obj.scale.set(w,h,l);obj.rotation.set(a,0,tilt);obj.updateMatrix();mesh.setMatrixAt(i,obj.matrix)
 }
 return (travel,turn,ys,belt)=>{
  let delta=travel+turn*s*1.59
  spin-=delta/.42
  for(let j=0;j<7;j++){
   let z=(j-3)*.87,y=.69+ys[j]
   for(const {m,x,r,w} of rims)put(m,j,x*s,y,z,r,w,r,spin,pi/2)
   for(let k=0;k<6;k++){
    let a=spin+k*pi/3
    put(bolts,j*6+k,2.01*s,y+.175*cos(a),z+.175*sin(a),.034,.055,.034,0,pi/2)
   }
  }
  // Closed travel path through the displaced wheel contact points.
  const path=[],R=.57
  let length=0
  function point(z,y){
   let prev=path.at(-1)
   if(prev)length+=Math.hypot(z-prev.z,y-prev.y)
   path.push({z,y,length})
  }
  for(let j=0;j<=6;j++)point((j-3)*.87,1.26+ys[j]*Math.abs(j-3)/3)
  for(let j=1;j<=16;j++)point(2.61+R*sin(j*pi/16),.69+ys[6]+R*cos(j*pi/16))
  for(let j=23;j>=0;j--){
   const i=Math.floor(j/4),t=j/4-i
   const interpolated=ys[i]*(1-t)+ys[i+1]*t
   point((j/4-3)*.87,.12+Math.max(interpolated,belt[j]))
  }
  for(let j=1;j<=16;j++)point(-2.61-R*sin(j*pi/16),.69+ys[0]-R*cos(j*pi/16))
  phase=(phase-delta/length)%1
  for(let i=0;i<n;i++){
   const d=((i/n+phase+1)%1)*length
   let j=1
   while(j<path.length-1&&path[j].length<d)j++
   const p=path[j-1],q=path[j],t=(d-p.length)/(q.length-p.length)
   const y=p.y+(q.y-p.y)*t,z=p.z+(q.z-p.z)*t,a=Math.atan2(p.y-q.y,q.z-p.z)
   put(base,i,s*1.59,y,z,.8,.14,length/n*.98,a)
   put(pads,i,s*1.59,y+.085*cos(a),z+.085*sin(a),.87,.055,.084,a)
   put(pins,i,s*2,y,z,.052,.066,.052,0,pi/2)
  }
  for(const m of [base,pads,pins,bolts,...rims.map(r=>r.m)])m.instanceMatrix.needsUpdate=true
 }
}
function suspend(vehicle,move,turn,dt){
 const g=vehicle.g,p=g.position,a=g.rotation.y,ys=[[],[]]
 let mean=0,pitchSum=0,rollSum=0
 const c=cos(a),s=sin(a)
 for(let i=0;i<2;i++)for(let j=0;j<7;j++){
  let x=i?1.59:-1.59,z=(j-3)*.87
  const X=p.x+x*c+z*s,Z=p.z+z*c-x*s
  let h=Math.max(ground(X,Z),stoneLift(X,Z,c,s,.49))
  ys[i].push(h);mean+=h/14;pitchSum-=z*h/42.3864;rollSum+=x*h/35.39
 }
 g.rotation.order='YXZ'
 p.y=T.MathUtils.damp(p.y,mean,12,dt)
 g.rotation.x=T.MathUtils.damp(g.rotation.x,pitchSum+(vehicle===player?recoil*.046*cos(yaw-a):0),14,dt)
 g.rotation.z=T.MathUtils.damp(g.rotation.z,rollSum,13,dt)
 vehicle.tracks.forEach((fn,i)=>{
  const x=i?1.59:-1.59,belt=[]
  const offset=z=>z*g.rotation.x-x*g.rotation.z-p.y
  for(let j=0;j<24;j++){
   const z=(j/4-3)*.87
   const lift=stoneLift(p.x+x*c+z*s,p.z+z*c-x*s,c,s,.16)
   belt.push(lift>0?lift+offset(z):-Infinity)
  }
  fn(move,turn,ys[i].map((h,j)=>h+offset((j-3)*.87)),belt)
 })
}

function tank(enemy){
 let g=group(),t=group(g),bar=group(t),paint=enemy?0x804438:0x777960,edge=enemy?0x563732:0x484e41
 part(g,edge,0,1,0,3.2,1,5.7)
 part(g,paint,0,1.54,0,3.94,.45,6.4)
 part(g,paint,0,1.48,-3.12,3.84,.48,.94).rotation.x=-.42
 for(let i=-7;i<=7;i++)part(g,dark,i*.14,1.78,2.28,.085,.06,1.48)
 const tracks=[]
 for(let s of [-1,1]){
  for(let j=-3;j<=3;j++){
   part(g,edge,1.98*s,1.35,j*.89,.14,.48,.85)
   part(g,paint,2.06*s,1.4,j*.89,.05,.3,.74)
  }
  part(g,lit,s*1.48,1.5,3.23,.32,.17,.07)
  part(g,steel,s*1.17,1.96,2.24,.29,1.64,.29,round).rotation.x=pi/2
  tracks.push(makeTrack(g,s,paint,edge))
 }
 t.position.y=1.81
 part(t,edge,0,.07,0,1.38,.25,1.38,round)
 part(t,paint,0,.57,0,1.85,.95,2.05,new T.CylinderGeometry(.82,1,1,8)).rotation.y=pi/8
 for(let s of [-1,1]){
  part(t,edge,s*1.44,.56,-.53,.57,.74,1.78).rotation.y=-s*.32
  for(let i=0;i<4;i++)part(t,paint,s*1.58,.62,.16+i*.37,.28,.55,.33)
  part(t,edge,s*.72,.66,1.78,1.33,.64,.47)
  part(t,dark,s*.72,.7,2.03,.13,.65,.04)
  part(t,edge,s*.7,1.09,.25,.46,.16,.46,round)
 }
 part(t,dark,-1.18,1.99,1.28,.028,2.4,.028)
 part(t,edge,.64,1.28,-.34,.58,.32,.42);part(t,glass,.64,1.3,-.56,.48,.19,.04)
 bar.position.set(0,.63,-1.32)
 part(bar,edge,0,0,0,.82,.74,.95)
 for(let [z,l,r] of [[-2.26,4.3,.136],[-1,.88,.22],[-2.6,.72,.185],[-4.24,.36,.17]])part(bar,paint,0,0,z,r,l,r,round).rotation.x=pi/2
 for(let side of [-1,1]){
  // Rear stowage straps, fasteners and tail light housings
  for(let z of [1.68,2.77])part(g,dark,side*1.17,1.96,z,.303,.09,.303,round).rotation.x=pi/2
  part(g,dark,side*1.48,1.51,3.2,.55,.27,.05)
  for(let i=-3;i<=3;i++){
   for(let offset of [-.27,.27])part(g,steel,side*2.101,1.44,i*.89+offset,.046,.06,.06,round).rotation.z=pi/2
   part(g,dark,side*1.8,1.78,i*.89,.38,.04,.032)
  }
  part(t,steel,side*1.4,.71,1.6,.06,.45,1.22)
  for(let j=0;j<3;j++)part(t,steel,side*.73,.44+j*.2,2.07,1.43,.043,.045)
  part(t,dark,side*.69,1.19,.27,.12,.045,.44)
  part(t,paint,side*.71,1.23,.27,.26,.045,.1)
  for(let i=0;i<6;i++)part(g,steel,side*(.22+i*.29),1.61,3.21,.055,.055,.05,round).rotation.x=pi/2
 }
 part(g,dark,0,1.24,3.06,1.98,.31,.32)
 for(let j=0;j<3;j++)part(g,steel,0,1.14+j*.09,3.23,1.92,.03,.035)
 // Rear stowage basket and angular side panels.
 for(let side of [-1,1]){
  for(let j=0;j<3;j++){
   const z=-1.33+j*.81
   part(t,paint,side*(1.55+j*.085),.52,z,.43,.76,.78).rotation.set(0,-side*.11,side*.27)
   part(t,edge,side*(1.8+j*.085),.55,z,.045,.22,.71)
  }
  for(let i=0;i<4;i++)part(t,steel,side*(.17+i*.4),.72,2.33,.036,.78,.046)
  part(t,pack,side*.75,.78,2.05,1.39,.79,.68).rotation.z=side*.04
  part(t,pack,side*1.57,.69,1.26,.62,.67,1.27).rotation.x=.08
  part(t,plate,side*1.29,.65,-.97,.95,.65,1.73).rotation.set(-.26,-side*.38,.28*side)
  part(t,grille,side*1.74,.69,-.59,.064,.44,1.21).rotation.y=-.21*side
  part(g,grille,side*.54,1.29,3.24,1.04,.68,.09)
  part(g,plate,side*1.44,1.67,2.59,.87,.43,1.14).rotation.x=.12
  for(let j of [-1,1])part(g,steel,side*1.24+j*.16,.9,3.19,.055,.39,.085)
  part(g,steel,side*1.24,.72,3.21,.37,.066,.092)
  for(let n of [-1,1])part(t,dark,side*.75+n*.34,.78,2.04,.053,.82,.74)
  part(t,edge,side*.88,1.14,.87,.42,.22,.35)
  part(t,canopy,side*.88,1.19,.675,.34,.11,.049)
  for(let j=0;j<7;j++){
   part(g,plate,side*2.085,1.21,j*.84-2.52,.085,.58,.8).rotation.z=side*.13
   part(g,steel,side*2.14,1.44,j*.84-2.52,.04,.085,.42)
  }
  for(let j=0;j<2;j++)part(g,steel,side*(1.32+j*.33),1.02,3.05,.133,.36,.133,round).rotation.x=pi/2
  part(g,dark,side*1.62,.86,3.19,.78,.66,.068)
  part(g,steel,side*1.62,1.16,3.25,.85,.1,.13)
  for(let j=0;j<3;j++)part(g,steel,side*1.63,.99-j*.17,3.24,.61,.038,.08)
 }
 for(let i=0;i<4;i++)part(t,steel,0,.41+i*.21,2.43,3.18,.035,.05)
 part(t,edge,0,.34,2.16,3.13,.09,.56)
 part(t,dark,.99,1.89,1.23,.025,2.13,.025).rotation.x=.09
 for(let i=0;i<8;i++)part(g,steel,0,1.76,1.69+i*.19,2.05,.045,.039)
 batch(g);batch(t);batch(bar)
 const shadow=new T.Mesh(new T.PlaneGeometry(6.8,10),shade)
 shadow.rotation.x=-pi/2;shadow.position.y=.065;g.add(shadow)
 return {g,t,bar,tracks}
}
const missileShape=new T.CylinderGeometry(.15,.15,1.94,12),noseShape=new T.ConeGeometry(.155,.6,12)
function missile(p,hot=false){
 const g=group(p)
 part(g,0xa19d87,0,0,0,1,1,1,missileShape).rotation.x=pi/2
 part(g,dark,0,0,-1.26,1,1,1,noseShape).rotation.x=-pi/2
 part(g,0xd99038,0,0,-.67,.158,.13,.158,round).rotation.x=pi/2
 for(let i=0;i<2;i++)part(g,steel,0,0,.72,.68,.045,.43).rotation.z=i*pi/2
 if(hot)part(g,core,0,0,1.45,.16,.16,.67,sphere)
 return g
}
const canopy=new T.MeshStandardMaterial({map:tile(1,1,1,1,gear),color:0xbedbf2,metalness:.46,roughness:.15,emissive:0x09161c})
const bulb=new T.SphereGeometry(1,12,8)
function heli(){
 let g=group(),t=group(g),tail=group(g),paint=0x777960
 part(g,paint,0,0,.15,1.14,1.19,3.6,bulb)
 part(g,paint,0,-.26,-2.05,.93,.8,1.97,bulb)
 for(let i=0;i<2;i++){
  let z=-2.61+i*1.5,y=.42+i*.49
  part(g,canopy,0,y,z,1.02,1.16,1.31,new T.CylinderGeometry(.68,1,1,4)).rotation.set(-.32,pi/4,0)
  part(g,steel,0,y,z-.87,.062,1.23,.091).rotation.x=-.57
  part(g,paint,0,y+.52,z,1.56,.11,1.7).rotation.x=-.32
  for(let s of [-1,1])part(g,dark,.74*s,y,z-.6,.095,1.29,.12).rotation.x=-.32
 }
 part(g,plate,0,-.59,-3.44,.47,.5,.55,bulb)
 part(g,canopy,0,-.59,-3.86,.32,.21,.16,bulb)
 part(g,paint,0,.55,5,.52,7.5,.88,new T.CylinderGeometry(.33,1,1,9)).rotation.x=1.4
 part(g,paint,0,1.99,8.14,.24,2.64,1.18).rotation.x=.4
 part(g,paint,0,.98,7.55,3.86,.14,.86)
 tail.position.set(.22,2.23,8.04)
 for(let i=0;i<2;i++)part(tail,dark,0,0,0,.085,.18,2.86).rotation.x=i*1.57
 for(let s of [-1,1]){
  part(g,paint,1.12*s,.55,1.04,.67,.68,2.19,bulb)
  for(let z of [-.71,2.85])part(g,dark,1.12*s,.55,z,.45,.47,.45,round).rotation.x=pi/2
  part(g,plate,2.57*s,.1,.04,3.84,.26,1.44).rotation.set(0,-s*.081,-s*.08)
  part(g,plate,.79*s,-.31,-2.2,.57,.83,2.7).rotation.set(-.18,-s*.2,s*.26)
  part(g,grille,1.21*s,.61,-.81,.92,.82,.19).rotation.y=-s*.15
  part(g,steel,1.29*s,.64,2.31,.38,1.62,.38,round).rotation.x=pi/2
  part(g,plate,1.36*s,.01,1.16,.45,.71,2.66).rotation.x=.17
  part(g,plate,4.39*s,.12,.4,.13,.58,1.03).rotation.z=-s*.23
  part(g,steel,1.04*s,-1.18,-.23,.092,1.66,.105).rotation.x=.68
  part(g,steel,s*1.04,-1.17,-.82,.14,1.35,.15).rotation.z=s*.49
  part(g,dark,s*1.35,-1.79,-.82,.41,.29,.41,round).rotation.z=pi/2
  part(g,lit,s*4.49,-.05,0,.15,.1,.18)
  for(let x of [2.28,3.95]){
   part(g,steel,s*x,-.22,0,.41,.64,.93)
   for(let dx of [-.29,.29])missile(g).position.set(s*x+dx,-.61,-.33)
  }
 }
 part(g,dark,0,1.5,0,.21,1.6,.21,round)
 part(g,paint,0,2.6,0,.83,.34,.83,bulb)
 for(let i=0;i<2;i++)part(t,dark,0,2.04,0,15.6,.073,.38).rotation.y=i*pi/2
 batch(g)
 return {g,t,tail}
}

const city=group(),objects=[],enemies=[],player=tank(false),fx=[],shots=[]
let floor=part(scene,concrete,0,-.23,0,480,.4,480);floor.castShadow=false
roadMap.colorSpace=T.SRGBColorSpace
roadMap.anisotropy=Math.min(12,r.capabilities.getMaxAnisotropy())
const asphalt=surface(roadMap,0xeeeeee,.047)
const crossing=surface(tile(1,0,2,2),0xb2b2b2,.065)
const lanePaint=surface(stone,0xfff8db,.024)
const gutter=surface(stone,0x777571,.06)
const iron=surface(stone,0x494641,.05,.63)
const reflector=new T.MeshStandardMaterial({color:0xf3ae53,emissive:0x633306})
const street=group(city)
function cover(g,x,z){
 part(g,iron,x,.011,z,.53,.021,.53,round)
 part(g,dark,x,.023,z,.465,.012,.465,round)
 for(let k=-4;k<=4;k++)part(g,steel,x+k*.09,.032,z,.038,.012,2*Math.sqrt(.43**2-(k*.09)**2))
}
for(let i=-2;i<=2;i++){
 for(let j=-2;j<=2;j++){
  const x=i*34,z=j*34
  part(street,crossing,x,-.05,z,17,.1,17)
  if((i+j)%2===0)cover(street,x+4.7,z-3.5)
 }
}
batch(street)
for(let axis=0;axis<2;axis++){
 const road=group(city);road.rotation.y=axis*pi/2
 for(let i=-2;i<=2;i++)for(let j=-3;j<3;j++){
  const x=34*i,z=34*j+17
  const raised=!axis&&hill(x,z)>0
  if(raised)pavedRise(road,x,z);else part(road,asphalt,x,-.05,z,17,.1,17)
  for(let side of [-1,1]){
   const edge=x+8.35*side
   part(road,gutter,edge,.006,z,.32,.015,17)
   for(let n=-5;n<=5;n++)part(road,concrete,edge+side*.245,.102,z+n*1.54,.235,.21,1.512)
   const drain=z+side*4.8
   part(road,iron,edge,.019,drain,.45,.022,1.15)
   for(let n=-5;n<=5;n++)part(road,steel,edge,.036,drain+n*.093,.405,.023,.035)
   for(let n=-2;n<=2;n++)part(road,reflector,x+.17*side,.027+(raised?hill(x,z+n*3.2):0),z+n*3.2,.085,.055,.15)
   if(!raised&&(i+j+axis)%2===0){
    for(let n=-9;n<=9;n++){
     if(n===0)continue
     part(road,lanePaint,x+n*.81,.009,z+7.24*side,.41,.013,2.11)
    }
    part(road,lanePaint,x+side*4,.01,z+5.53*side,7.25,.012,.25)
   }
  }
  if(!raised&&(i+2*j+axis)%3===0)cover(road,x-2.82,z+1.65)
 }
 batch(road)
}
// A bounded ring of impressions keeps only the most recent track marks.
const imprint=new T.MeshBasicMaterial({color:0x140f0a,transparent:true,opacity:.32,depthWrite:false})
const prints=new T.InstancedMesh(new T.PlaneGeometry(.78,.122),imprint,760)
prints.frustumCulled=false;prints.count=0;scene.add(prints)
const footprint=new T.Object3D(),lastContact=[null,null]
let printIndex=0
function leaveTracks(){
 const a=player.g.rotation.y
 for(let i=0;i<2;i++){
  const side=i?1.59:-1.59
  const p=new V(pos.x+cos(a)*side,.024,pos.z-sin(a)*side)
  const prev=lastContact[i]
  if(!prev){lastContact[i]=p;continue}
  while(p.distanceTo(prev)>.218){
   prev.lerp(p,.218/p.distanceTo(prev))
   const {x,z}=prev,h=hill(x,z)
   if(ground(x,z)>h+.03)continue
   footprint.position.copy(prev);footprint.position.y+=h
   footprint.rotation.set(-pi/2,a,0,'YXZ')
   if(h){
    const normal=new V(hill(x-.05,z)-hill(x+.05,z),.1,hill(x,z-.05)-hill(x,z+.05)).normalize()
    footprint.quaternion.premultiply(new T.Quaternion().setFromUnitVectors(new V(0,1,0),normal))
   }
   footprint.updateMatrix()
   prints.setMatrixAt(printIndex,footprint.matrix)
   printIndex=(printIndex+1)%760;prints.count=Math.min(760,prints.count+1)
   prints.instanceMatrix.needsUpdate=true
  }
 }
}

const debris=new T.DodecahedronGeometry(1),edgeDoor=surface(stone,0x433d38,.08)
const shard=new T.Object3D
const wallTiles=[tile(0,1,1,1,facades),tile(0,0,1,1,facades),tile(1,0,1,1,facades),tile(1,1,1,1,facades),front]
const wallNormals=wallTiles.map(normalAtlas)
concrete.bumpMap=null;concrete.normalMap=normalAtlas(stone,-1);concrete.normalScale.setScalar(.7)
const roofCap=new T.CylinderGeometry(.12,1,1,6)
function architecture(g,h,id){
 const type=(id*7+Math.floor(id/6))%5,parts=[],sets=new Map
 const glazed=type===1
 const bay=wallTiles[type].clone()
 bay.repeat.set(1/3,type===4?.25:1/3);bay.offset.set((id%3)/3,(id%3)/(type===4?4:3));bay.needsUpdate=true
 const facade=surface(bay,glazed?0xffffff:0xe2d6cb,glazed?.012:.115)
 if(type!==3)roomWindows(facade,glazed)
 if(glazed){facade.emissiveMap=bay;facade.emissive.setHex(0x8596ad);facade.roughness=.21}
 const normal=wallNormals[type].clone()
 normal.repeat.copy(bay.repeat);normal.offset.copy(bay.offset);normal.needsUpdate=true
 facade.bumpMap=null;facade.normalMap=normal;facade.normalScale.setScalar(glazed?.69:1.18)
 detailWall(facade,type)
 const trim=[0x564c49,0x38494e,0x864934,0x74716b,0x47565b][type]
 function piece(c,x,y,z,w,t,l,a=0,geo=cube){
  let key=mat(c).uuid+geo.uuid
  if(!sets.has(key))sets.set(key,{c,geo,list:[]})
  const set=sets.get(key),o={set,i:set.list.length,x,y,z,w,t,l,a}
  const swap=Math.abs(a%pi)>1
  o.dx=(swap?l:w)/2;o.dz=(swap?w:l)/2
  o.slab=t===.22&&w>3&&l>3
  set.list.push(o);parts.push(o)
 }
 for(let f=0;f<h/3;f++){
  let y=f*3,top=f>=Math.ceil(h/6)
  let w=type===1&&top?4.55:type===4?5.5:6.48,l=type===2&&top?4.3:6.48
  if(type===0&&f>=2){w-=1.5;l-=.8}
  if(type===3&&top){w-=2.25;l-=1.6}
  if(type===4&&f>=2){w-=Math.floor(f/2)*.66;l-=Math.floor(f/2)*.63}
  let cx=type===1&&top?-1.72:0,cz=type===2&&top?1.9:0
  for(let s of [-1,1])for(let b of [-1,1]){
   piece(concrete,cx+s*w/2,y+2.89,cz+b*l/2,w+.17,.22,l+.17)
   piece(trim,cx+s*(w-.18),y+1.39,cz+b*(l-.18),.48,2.78,.48)
  }
  // Interior partitions and floor beams become visible through broken walls.
  piece(edgeDoor,cx,y+1.36,cz,2.1,2.72,1.8)
  for(let s of [-1,1]){
   piece(steel,cx+s*w*.52,y+2.59,cz,.18,.33,2*l-.6)
   piece(concrete,cx+s*w*.52,y+1.29,cz+s*l*.45,.27,2.58,.27)
  }
  for(let k=0;k<4;k++){
   let a=k*pi/2,u=k%2?l:w,v=k%2?w:l
   function wall(c,x,dy,z,W,H,L){piece(c,cx+x*cos(a)+z*sin(a),y+dy,cz+z*cos(a)-x*sin(a),W,H,L,a)}
   for(let col=-1;col<=1;col++){
    let x=col*u*2/3
    wall(!f&&!col?edgeDoor:facade,x,1.39,v-.15,u*2/3-.025,2.78,.28)
    if((type===2||type===4)&&(f||col)){
     wall(concrete,x,.34,v+.08,u*.55,.13,.36)
     wall(trim,x,2.61,v+.06,u*.59,.12,.27)
    }
    if(type===1||type===3)wall(trim,x-u/3+.18,1.4,v,.25,2.88,.62)
    if(!f&&!col)wall(trim,x,2.73,v+.52,3.95,.21,1.58)
    if(f&&((type===0&&col!==0)||(type===4&&col===0))){
     wall(concrete,x,.1,v+.52,3.2,.2,1.12)
     wall(steel,x,.91,v+1.03,3.2,.09,.09)
     for(let s of [-1,0,1])wall(steel,x+s*1.51,.51,v+1.03,.07,.87,.07)
    }
   }
   if(type===1){
    for(let j of [-1,1])wall(steel,j*(u-1),1.4,v+.13,.13,2.92,.38)
    wall(steel,0,2.9,v+.18,2*u,.12,.43)
   }
   if(type===2&&k%2===0){
    for(let x of [-u*.74,u*.74])wall(trim,x,1.45,v+.16,.38,3,.67)
   }
   if(type===3&&!f)wall(steel,0,2.91,v+.47,u*2,.19,1.64)
   if(type===4&&f%2)wall(concrete,0,2.82,v+.28,u*2,.22,.88)
   if(f%2===0&&type===2)wall(trim,0,2.8,v+.13,u*2,.39,.58)
   if(f===h/3-1)wall(concrete,0,3.25,v-.1,u*2,.55,.22)
  }
 }
 if(type===2){
  for(let x of [-3,3]){
   piece(trim,x,h+1.32,0,.74,4,.74,0,round)
   piece(dark,x,h+3.3,0,.85,.26,.85,0,round)
  }
 }
 if(type===3)piece(steel,0,h+1.43,0,4.66,2.85,4.9,0,roofCap)
 if(type===0||type===4)for(let i=0;i<3;i++)piece(steel,1,h+.47,-1.8+i*1.27,2.5,.92,1.05)
 piece(concrete,-1,h+.8,1,3.6,1.6,3.5)
 if(id%2){
  piece(steel,2,h+1.46,-1,1.19,2.9,1.19,round)
  for(let y of [.24,2.71])piece(dark,2,h+y,-1,1.25,.14,1.25,round)
 }else{
  piece(steel,-1,h+3.45,1,.09,4,.09)
  for(let j=0;j<4;j++)piece(dark,-1,h+5-j*.38,1,2,.05,.05)
 }
 for(const set of sets.values()){
  set.mesh=instances(g,set.geo,set.c,set.list.length)
  for(const o of set.list)place(o)
  set.mesh.frustumCulled=true
 }
 return {parts,sets,glazed}
}
function place(o){
 shard.position.set(o.x,o.y,o.z);shard.scale.set(o.w,o.t,o.l);shard.rotation.set(o.rx||0,o.a,o.rz||0)
 shard.updateMatrix();o.set.mesh.setMatrixAt(o.i,shard.matrix)
}
// Bounds are local to the unbroken structure. Detached debris is handled by the ground grid.
function gap(o,p){
 return Math.hypot(Math.max(0,Math.abs(o.x-p.x)-o.dx),
  Math.max(0,Math.abs(o.y-p.y)-o.t/2),Math.max(0,Math.abs(o.z-p.z)-o.dz))
}
function detach(b,o,d,extra){
 if(o.loose)return
 o.loose=true
 o.delay=extra+d*.023+rand()*.12
 o.vx=o.x*(.14+rand()*.23)+(rand()-.5)*3
 o.vz=o.z*(.14+rand()*.23)+(rand()-.5)*3
 o.vy=rand()*2;o.spin=(rand()-.5)*4
 o.floor=.09+rand()*.32
 o.set.mesh.frustumCulled=false
 b.falling.push(o)
}
function damageBuilding(b,p){
 const local=p.clone().sub(b.g.position)
 const standing=b.sections.parts.filter(o=>!o.loose)
 let nearest,dist=Infinity
 for(const o of standing){
  const d=gap(o,local)
  if(d<dist){nearest=o;dist=d}
 }
 if(!nearest||dist>.5)return
 const floor=Math.min(b.floorHits.length-1,Math.max(0,Math.floor(local.y/3)))
 const q=(local.x>=0?1:0)+(local.z>=0?2:0)
 const hits=++b.zoneHits[q]
 const floorHits=++b.floorHits[floor]
 const slice=hits===2,breach=floorHits===3
 b.hits++
 let count=0
 for(const o of standing){
  const d=gap(o,local)
  const near=o===nearest||d<1.85&&(!o.slab||hits>1)
  const sameCorner=(o.x>=0?1:0)+(o.z>=0?2:0)===q
  const unsupported=slice&&sameCorner&&o.y>floor*3
  const level=breach&&o.y>floor*3&&o.y<(floor+1)*3+.02
  if(near||unsupported||level){
   detach(b,o,d,near?0:.24)
   count++
  }else if(d<4.45){
   o.set.mesh.setColorAt(o.i,new T.Color().setScalar(.24+.12*(d-1.85)))
   o.set.mesh.instanceColor.needsUpdate=true
  }
 }
 b.lost+=count
 const full=b.lost>=b.sections.parts.length*.7||b.hits>=b.limit||breach&&b.floorHits.length===1
 // When a storey gives way the structure above it drops onto the next intact slab.
 if(breach&&!full){
  b.floorHits.splice(floor,1)
  for(const o of standing)if(!o.loose&&o.y>=(floor+1)*3+.02){
   o.drop=(o.drop||0)+3
   o.set.mesh.frustumCulled=false
  }
  b.settling=true;b.dropSpeed=0
 }
 if(full){
  b.hp=0;b.collapse=0;buildings++
  for(const o of standing)if(!o.loose)detach(b,o,gap(o,local),.43)
 }
 notice=1.35
 $('msg').textContent=full?tr('全壊','BUILDING DOWN'):breach?tr('フロア崩落','FLOOR COLLAPSE'):slice?tr('部分崩落','PARTIAL COLLAPSE'):tr((floor+1)+'階　外壁損壊','FLOOR '+(floor+1)+' · WALL BREACHED')
 cloud(p,3.3,'dust');spray(p,20,1)
 if(full||slice||breach)boom(p,full?1.95:1.21,true,b.sections.glazed?'big-explosion2':'big-explosion1')
}
// Low-poly broken slabs replace regular facade panels on ground contact.
const rubbleMats=[surface(chipMap,0xd4c8b4,.15),surface(brick,0xd9bda3,.13),surface(chipMap,0x827977,.14)]
function brokenStone(seed){
 const geo=new T.IcosahedronGeometry(1,0)
 const attr=geo.attributes.position
 for(let i=0;i<attr.count;i++){
  const x=attr.getX(i),y=attr.getY(i),z=attr.getZ(i),j=.86+.26*sin(x*23+y*49+z*31+seed*42)
  attr.setXYZ(i,x*j+.22*y,y*j,z*j+.12*x)
 }
 geo.computeVertexNormals();return geo
}
const chunks=rubbleMats.map((_,i)=>brokenStone(i))
function fracture(b,o){
 if(o.w<.26&&o.l<.26)return
 if(!b.piles){
  b.piles=chunks.map((geo,i)=>{
   const mesh=instances(b.g,geo,rubbleMats[i],b.sections.parts.length*4)
   mesh.count=0;return mesh
  })
 }
 const size=Math.min(1.34,.35+Math.sqrt(o.w*o.t+o.l*o.w)*.27)
 for(let i=0;i<4;i++){
  const mesh=b.piles[Math.floor(rand()*3)]
  const k=i?size*(.21+rand()*.55):size
  const x=o.x+(rand()-.5)*size*1.9,z=o.z+(rand()-.5)*size*1.9
  const h=k*(.18+rand()*.29),y=.08+h*.47
  shard.position.set(x,y,z);shard.rotation.set(rand()*.38,rand()*pi,rand()*.41-.2)
  shard.scale.set(k,h,k*(.48+rand()*.5));shard.updateMatrix()
  mesh.setMatrixAt(mesh.count++,shard.matrix);mesh.instanceMatrix.needsUpdate=true
  cacheRubble(b,{x,y:y+h*.36,z,a:shard.rotation.y,t:h,w:k*1.42,l:k*1.16})
 }
 o.w=o.l=o.t=.0001
}


function collapse(b,dt){
 if(!b.hp)b.collapse+=dt
 if(!b.falling.length&&!b.settling)return
 if(b.settling){
  b.dropSpeed+=dt*12
  b.settling=false
  for(const o of b.sections.parts)if(!o.loose&&o.drop>0){
   const dy=Math.min(o.drop,dt*b.dropSpeed)
   o.y-=dy;o.drop-=dy
   if(o.drop>0)b.settling=true
   place(o)
  }
  if(!b.settling){
   const p=b.g.position
   for(let i=0;i<8;i++)cloud(new V(p.x+6*cos(i*pi/4),1,p.z+6*sin(i*pi/4)),2.3,'dust')
   shake=Math.max(shake,8/(10+p.distanceTo(pos)))
  }
 }
 for(const o of b.falling){
  if((o.delay-=dt)>0)continue

  o.vy-=18*dt;o.y+=dt*o.vy;o.x+=dt*o.vx;o.z+=dt*o.vz
  o.rx=(o.rx||0)+dt*o.spin;o.rz=(o.rz||0)+dt*o.vz*.44;o.a+=dt*o.vx*.18
  if(o.y<=o.floor){
   if(!o.bounced){
    if(rand()<.095)cloud(new V(b.g.position.x+o.x,1,b.g.position.z+o.z),3,'dust')
    o.bounced=true;o.vy=Math.abs(o.vy)*.14;o.vx*=.33;o.vz*=.33;o.spin*=.2
    if(o.t>1)o.rx=pi/2+(rand()-.5)*.42
    else o.rx=(rand()-.5)*.36
    o.rz=(rand()-.5)*.36
   }else {
    o.done=true
    o.y=o.floor
    if(o.t>1&&o.l>1){o.l=.32;o.w=Math.min(o.w,2.5)}
    o.rx=(o.t>1?pi/2:0)+(rand()-.5)*.17
    o.rz=(rand()-.5)*.12
    fracture(b,o)
   }
   o.y=o.floor
  }
  place(o)
 }
 for(const set of b.sections.sets.values())set.mesh.instanceMatrix.needsUpdate=true
 b.falling=b.falling.filter(o=>!o.done)
 if(!b.falling.length&&!b.settling){
  for(const {mesh} of b.sections.sets.values()){mesh.computeBoundingSphere();mesh.frustumCulled=true}
  if(!b.hp)b.sections.parts.length=0
 }
}

for(let i=-3;i<3;i++)for(let j=-3;j<3;j++){
 let x=i*34+17,z=j*34+17,h=6+Math.floor(rand()*8)*3,g=group()
 g.position.set(x,0,z)
 part(city,concrete,x,.06,z,16.6,.2,16.6)
 const sections=architecture(g,h,(i+3)*6+j+3)
 for(let a=0;a<4;a++){
  for(let n=0;n<12;n++){
   const u=rand()*14-7,v=7+rand()*3,k=.08+rand()**3*.58
   part(city,concrete,x+u*cos(a*pi/2)+v*sin(a*pi/2),.16,z+v*cos(a*pi/2)-u*sin(a*pi/2),k,k*.55,k*.87,debris).rotation.y=rand()*pi
  }
 }
 objects.push({g,h,w:7.8,hp:1,building:true,sections,hits:0,lost:0,limit:4+Math.ceil(h/6),falling:[],zoneHits:[0,0,0,0],floorHits:Array(h/3).fill(0)})
 for(let s of [-1,1]){
  lamp(x+s*8.75,z+s*7,s)
 }
}
buildRoads()
scatterStones()
batch(city)
player.g.position.z=25;player.g.rotation.y=-.28
for(let [x,z,air] of [[0,-7],[34,-34],[-34,-57],[4,-40,1],[-22,-68,1]]){
 let e=Object.assign(air?heli():tank(true),{x,z,air,hp:air?1:2,w:air?2.5:2,h:air?3:3,cool:3+rand()*6})
 e.g.position.set(x,air?12:0,z);objects.push(e);enemies.push(e)
}
const tailHistory=[]
function lightTrail(s){
 const count=48,geo=new T.BufferGeometry(),xyz=new T.BufferAttribute(new Float32Array(count*6),3)
 const tex=[],idx=[]
 for(let i=0;i<count;i++){
  tex.push(i/(count-1),0,i/(count-1),1)
  const k=i*2
  if(i)idx.push(k-2,k-1,k,k,k-1,k+1)
 }
 geo.setIndex(idx);geo.setAttribute('position',xyz);geo.setAttribute('uv',new T.Float32BufferAttribute(tex,2))
 const mat=new T.ShaderMaterial({
  uniforms:{strength:{value:0}},side:T.DoubleSide,transparent:true,depthWrite:false,blending:T.AdditiveBlending,
  vertexShader:`varying vec2 st;void main(){st=uv;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}`,
  fragmentShader:`varying vec2 st;uniform float strength;void main(){
   float b=1.-abs(st.y*2.-1.);
   gl_FragColor=vec4(1.,.055,.008,strength*b*b*pow(1.-st.x,1.64));
  }`
 })
 const strip=new T.Mesh(geo,mat);strip.frustumCulled=false;scene.add(strip)
 const flare=new T.Sprite(new T.SpriteMaterial({map:halo.map,transparent:true,depthWrite:false,blending:T.AdditiveBlending,color:0xff2611}))
 flare.position.set(1.48*s,1.5,3.32);flare.scale.set(1.06,.82,1);player.g.add(flare)
 const history=[]
 tailHistory.push(history)
 return dt=>{
  const head=player.g.localToWorld(new V(1.48*s,1.5,3.29))
  if(dt){
   head.stamp=time
   history.unshift(head)
   while(history.length>count||time-history.at(-1).stamp>.26)history.pop()
  }
  const back=history.at(-1)||head
  const distance=head.distanceTo(back)
  mat.uniforms.strength.value=Math.min(1,distance*.72)*(.53+night.value*.41)
  strip.visible=distance>.06&&!dying&&!over
  flare.material.opacity=dying||over?0:.57+night.value*.38
  if(!strip.visible)return
  for(let i=0;i<count;i++){
   const p=history[i]||back
   const u=p===back?1:Math.min(1,(time-p.stamp)/.26)
   geo.attributes.uv.setX(2*i,u);geo.attributes.uv.setX(2*i+1,u)
   xyz.setXYZ(2*i,p.x,p.y-.17,p.z)
   xyz.setXYZ(2*i+1,p.x,p.y+.17,p.z)
  }
  geo.attributes.uv.needsUpdate=true;xyz.needsUpdate=true
 }
}
const rearLights=[lightTrail(-1),lightTrail(1)]
const pools=Array.from({length:3},()=>{const l=new T.PointLight(0xffbd73,0,16);scene.add(l);return l})
const beams=new T.SpotLight(0xffe5ac,0,34,.45,.7,1.55)
player.g.add(beams,beams.target);beams.position.set(0,1.78,-3.66);beams.target.position.set(0,0,-15)
const warmFog=new T.Color(0xe3ac82),coolFog=new T.Color(0x172840)
const warmSun=new T.Color(0xffcd91),coolSun=new T.Color(0x86adff)
const blueSky=new T.Color(0x94b9ff),eveningSky=new T.Color(0xe2efff)
let lightCell=''
function lighting(){
 const n=night.value
 scene.fog.color.copy(warmFog).lerp(coolFog,n)
 sun.color.copy(warmSun).lerp(coolSun,n);sun.intensity=3.75-2.3*n
 skyFill.color.copy(eveningSky).lerp(blueSky,n);skyFill.intensity=1.85-.9*n
 beams.intensity=n*530
 const key=Math.round(pos.x/4)+'/'+Math.round(pos.z/4)
 if(key!==lightCell){
  const nearby=lamps.filter(f=>!f.down).sort((a,b)=>a.bulb.distanceToSquared(pos)-b.bulb.distanceToSquared(pos))
  pools.forEach((l,i)=>{
   l.visible=!!nearby[i]
   if(l.visible)l.position.copy(nearby[i].bulb)
  })
  lightCell=key
 }
 pools.forEach(l=>l.intensity=6+156*n)
}
let yaw=0,pitch=-.093,speed=0,hp=100,cd=0,time=0,active=false,over=false,damage=0,recoil=0,keys={},audio,notice=0,buildings=0
const pos=player.g.position,dir=a=>new V(-sin(a),0,-cos(a))
let phaseTime=0,wave=1,kills=0,intermission=0
function nextWave(){
 wave++
 const used=[]
 // Reuse five vehicles and restore their materials and moving parts.
 for(const e of enemies){
  const candidates=[]
  for(let i=-2;i<=2;i++)for(let j=-2;j<=2;j++){
   const x=i*34,z=j*34,d=Math.hypot(x-pos.x,z-pos.z)
   if(d<32||used.some(p=>p.x===x&&p.z===z))continue
   candidates.push({x,z,score:d+rand()*80})
  }
  const {x,z}=candidates.sort((a,b)=>a.score-b.score)[0]
  used.push({x,z})
  e.g.traverse(m=>{
   if(m.originalPaint){m.material.dispose();m.material=m.originalPaint;delete m.originalPaint}
  })
  Object.assign(e,{x,z,hp:e.air?1:2,destroyed:false,age:0,end:Infinity,cool:3+rand()*5})
  e.g.position.set(x,e.air?12:0,z);e.g.rotation.set(0,pi,0,'YXZ')
  e.g.visible=true;e.t.visible=true;e.t.rotation.set(0,0,0)
  if(!e.air){
   e.t.position.y=1.81;e.bar.rotation.x=0
   suspend(e,0,0,0)
  }
 }
 notice=1.6
 phaseTime=1.75;$('msg').textContent=''
}
function updateWaves(dt){
 if(hp<=0){
  dying=true;rearLights.forEach(fn=>fn(0));releasePad();keys={};speed=0;kick.set(0,0,0)
  $('ui').hidden=true;document.exitPointerLock?.()
  for(const {m} of [...shots,...projectiles])scene.remove(m)
  shots.length=projectiles.length=0
  return
 }
 if(!enemies.every(e=>e.destroyed))return
 if(intermission===0){
  for(const shot of shots)scene.remove(shot.m)
  shots.length=0
  intermission=5
 }
 intermission=Math.max(0,intermission-dt)
 if(intermission===0){nextWave();return}
 notice=.5
 $('msg').textContent=''
}
const recordings=Object.fromEntries(Object.entries(assets).filter(([_,d])=>d instanceof ArrayBuffer))
const buffers={},loops={},decoder=new OfflineAudioContext(2,1,handheld?24000:44100)
let mixer,muted=false,dying=false,deathTime=0,deathStage=0
const decoded=Promise.all(Object.entries(recordings).map(async([name,encoded])=>{
 const data=encoded
 buffers[name]=await decoder.decodeAudioData(data)
 delete recordings[name]
}))
function play(name,p,level=1,loop=false){
 if(!audio||!buffers[name])return
 const src=audio.createBufferSource(),volume=audio.createGain(),pan=audio.createStereoPanner()
 src.buffer=buffers[name];src.loop=loop
 const dist=p?p.distanceTo(pos):0
 volume.gain.value=level/(1+dist*.026)
 if(p)pan.pan.value=clamp(((p.x-pos.x)*cos(yaw)-(p.z-pos.z)*sin(yaw))/(dist+4),-.85,.85)
 src.connect(volume).connect(pan).connect(mixer)
 src.start()
 if(loop)loops[name]={src,volume}
}
function mix(){
 if(!audio)return
 let t=audio.currentTime
 mixer.gain.setTargetAtTime(!muted&&(active||dying)?.82:0,t,.04)
 if(!loops.tracks)return
 const power=Math.min(1,Math.abs(speed)/12+Math.abs(pad.turn)*.44+((keys.KeyA||keys.KeyD) ? .44 : 0))
 loops.tracks.volume.gain.setTargetAtTime(dying?0:power*.53,t,.16)
 loops.tracks.src.playbackRate.setTargetAtTime(.81+power*.27,t,.16)
 let distance=Infinity
 for(const e of enemies)if(e.air&&e.hp)distance=Math.min(distance,e.g.position.distanceTo(pos))
 loops.rotor.volume.gain.setTargetAtTime(dying?0:.32/(1+distance*.043),t,.32)
}
const touchMode=()=>document.documentElement.classList.contains('touch')
const pad={drive:0,turn:0,aimX:0,aimY:0,stick:null,drag:null,trigger:null}
function releasePad(){
 Object.assign(pad,{drive:0,turn:0,aimX:0,aimY:0,stick:null,drag:null,trigger:null})
 $('thumb').style.transform='';$('trigger').classList.remove('pressed');$('aimThumb').style.transform='';pad.aimX=pad.aimY=0
}
function muteSound(){
 muted=!muted
 $('soundKey').textContent=muted?'×':'♪'
 $('audioState').textContent=muted?tr('M  消音中','M  MUTED'):tr('M  音声 ON','M  SOUND ON')
}
function pauseGame(){
 if(!active||dying||over)return
 active=false;keys={};releasePad();document.exitPointerLock?.()
 mix();window.setPaused(true);$('splash').hidden=false;draw()
}
window.pauseGame=pauseGame
function start(touch=touchMode()){
 if(over||dying||!gameReady||active)return
 if(!audio){
  audio=new AudioContext()
  const compressor=audio.createDynamicsCompressor()
  mixer=audio.createGain();mixer.connect(compressor).connect(audio.destination)
  decoded.then(()=>{play('tracks',null,0,true);play('rotor',null,0,true)})
 }
 if(!$('splash').classList.contains('paused'))phaseTime=1.7
 window.setPaused(false);document.activeElement?.blur()
 $('ui').hidden=false;$('splash').hidden=true
 audio.resume()
 if(!touch)r.domElement.requestPointerLock?.()?.catch(()=>{})
 active=true
}
document.onpointerlockchange=()=>{if(!document.pointerLockElement&&!touchMode())pauseGame();keys={}}
onkeydown=e=>{
 if(!gameReady||$('terms').open||$('install').open||e.target?.closest?.('button,select,input,a,summary'))return
 if(!$('splash').hidden){if(e.code==='Enter'&&!e.repeat)start();return}
 if(e.code==='KeyM'&&!e.repeat)muteSound()
 if(dying)return
 keys[e.code]=true
 if(e.code==='KeyR'&&over){title();return}
 if(e.code==='Enter'&&!active)start()
 if(e.code==='Escape')pauseGame()
}
onkeyup=e=>keys[e.code]=false
function rotateView(dx,dy,sx,sy){
 yaw-=dx*sx;pitch=clamp(pitch-dy*sy,-.58,.78)
}
function moveStick(e,right=false){
 const rect=$(right?'trigger':'stick').getBoundingClientRect(),radius=rect.width*.34
 const dx=e.clientX-rect.left-rect.width/2,dy=e.clientY-rect.top-rect.height/2
 const mag=Math.max(radius,Math.hypot(dx,dy))
 const dead=v=>Math.sign(v)*Math.max(0,(Math.abs(v)-.14)/.86)
 if(right){
  const curve=v=>v*(.32+.68*Math.abs(v))
  pad.aimX=curve(dead(dx/mag));pad.aimY=curve(dead(dy/mag))
 }else{pad.drive=dead(-dy/mag);pad.turn=dead(-dx/mag)}
 $(right?'aimThumb':'thumb').style.transform='translate('+radius*dx/mag+'px,'+radius*dy/mag+'px)'
}
function releasePointer(e){
 if(e.pointerId===pad.stick){pad.stick=null;pad.drive=pad.turn=0;$('thumb').style.transform=''}
 if(e.pointerId===pad.trigger){pad.trigger=null;$('trigger').classList.remove('pressed');$('aimThumb').style.transform='';pad.aimX=pad.aimY=0}
 if(e.pointerId===pad.drag?.id)pad.drag=null
}
$('soundKey').onclick=muteSound
$('pause').onclick=pauseGame
$('backHome').onclick=title
$('launch').onclick=()=>{if(touchMode())window.fullGame();start()}
$('result').onclick=()=>{if(over)title()}
window.addEventListener('pointerdown',e=>{
 if(!gameReady||dying||!$('splash').hidden||e.target.closest('#pause,#soundKey'))return
 if(e.pointerType==='mouse'){
  if(e.button)return
  if(over){title();return}
  document.documentElement.classList.remove('touch')
  if(!active)start(false);else fire()
  return
 }
 document.documentElement.classList.add('touch')
 if(over||!$('splash').hidden)return
 e.preventDefault()
 if(!active){start(true);return}
 e.target.setPointerCapture(e.pointerId)
 if(e.target.closest('#stick')&&pad.stick===null){
  pad.stick=e.pointerId;moveStick(e);return
 }
 if(e.target.closest('#trigger')&&pad.trigger===null){
  pad.trigger=e.pointerId;$('trigger').classList.add('pressed');moveStick(e,true);fire();return
 }
 if(!pad.drag)pad.drag={id:e.pointerId,x:e.clientX,y:e.clientY}
})
window.addEventListener('pointermove',e=>{
 if(!active||dying)return
 if(e.pointerType==='mouse'){if(!touchMode())rotateView(e.movementX,e.movementY,.0023,.0019);return}
 if(e.pointerId===pad.stick)moveStick(e)
 if(e.pointerId===pad.trigger)moveStick(e,true)
 if(e.pointerId===pad.drag?.id){
  const scale=2.65/Math.max(380,innerWidth)
  rotateView(e.clientX-pad.drag.x,e.clientY-pad.drag.y,scale,1.5/Math.max(innerHeight,360))
  pad.drag.x=e.clientX;pad.drag.y=e.clientY
 }
})
for(const ev of ['pointerup','pointercancel','lostpointercapture'])window.addEventListener(ev,releasePointer)
window.addEventListener('contextmenu',e=>{if(touchMode())e.preventDefault()})
onblur=pauseGame
document.addEventListener('visibilitychange',()=>{if(document.hidden)pauseGame()})

function destroyPlayer(dt){
 time+=dt;deathTime+=dt;damage=Math.max(0,damage-dt*1.8)
 if(deathStage<4&&deathTime> [.07,.48,.87,1.37][deathStage]){
  const finish=deathStage===3
  const p=pos.clone().add(new V(finish?0:rand()*2-1,1.7,finish?0:rand()*4-2))
  boom(p,finish?3.65:.75+.25*deathStage,false,finish?'bomb4':'bomb3')
  if(finish){
   player.t.rotation.z=.36;player.t.position.y+=.32;player.bar.rotation.x=-.23
   player.g.traverse(m=>{if(m.isMesh&&!m.material.transparent){m.material=m.material.clone();m.material.color.multiplyScalar(.17)}})
  }
  deathStage++
 }
 if(rand()<dt*13){
  const p=pos.clone().add(new V(rand()*2-1,2,rand()*3-1.5))
  cloud(p,2.5,'smoke');cloud(p,1.7,'fire');spray(p,6,.7)
 }
 animateFX(dt)
 if(deathTime>=3.9){
  over=true;active=false;dying=false
  $('result').hidden=false;$('report').textContent='WAVE '+wave+tr('　 /　撃破 ','  /  KILLS ')+kills+tr('　 /　建物破壊 ','  /  BUILDINGS ')+buildings
 }
}

const sandTiles=[0,1,2,3].map(i=>tile(i%2,i>>1,1,1,sand))
const smokeTiles=[tile(0,0,1,1,soot),tile(1,0,1,1,soot),tile(0,1,1,1,soot),tile(0,0,1,1,plumes)]
const fireTile=tile(0,1,1,1,plumes),dustTile=tile(1,1,1,1,plumes)
const sphere=new T.SphereGeometry(1,12,8)
let shake=0
const flashes=Array.from({length:3},()=>{let l=new T.PointLight(0xff8a35,0,17);scene.add(l);return l})
let flashIndex=0
function cloud(p,size,type){
 if(fx.length>(handheld?145:480))return
 const flame=type==='fire',trail=type==='track',dust=type==='dust'||trail,life=trail?.73+rand()*.82:flame?.27+rand()*.32:dust?1.7+rand():3+rand()*2
 const map=trail?sandTiles[Math.floor(rand()*4)]:flame?fireTile:dust?dustTile:smokeTiles[Math.floor(rand()*4)]
 if(map===smokeTiles[1])size*=1.42
 const m=new T.Sprite(new T.SpriteMaterial({map,transparent:true,depthWrite:false,rotation:(rand()-.5)*(flame?1.5:.8),color:flame?0xffffff:dust?0xe4d1bd:0x998e88}))
 scene.add(m);m.position.copy(p);m.scale.setScalar(size*.62)
 fx.push({m,size,life,total:life,flame,dust,v:new V((rand()-.36)*2,flame?3+rand()*3:trail?.34+rand()*.42:dust?1:2.7+rand(),rand()-.5)})
}
const sparkMat=new T.MeshBasicMaterial({color:0xffbf54}),sparkPool=instances(scene,cube,sparkMat,560),sparks=[]
sparkPool.castShadow=false;sparkPool.count=0
function spray(p,n,scale){
 for(let i=0;i<n&&sparks.length<560;i++){
  let v=new V(rand()-.5,rand()-.14,rand()-.5).normalize().multiplyScalar((4+rand()*16)*scale)
  sparks.push({p:p.clone(),v,life:.3+rand()*.85})
 }
}
function boom(p,k,dust=false,clip='bomb1'){
 let lamp=flashes[flashIndex++%3];lamp.position.copy(p);lamp.intensity=140*k*k
 shake=Math.max(shake,Math.min(1.6,k*24/(12+pos.distanceTo(p))))
 spray(p,Math.ceil(k*32),Math.sqrt(k))
 for(let i=0;i<10*k;i++){
  let q=p.clone().add(new V(rand()-.5,rand()*.7,rand()-.5).multiplyScalar(k*1.9))
  cloud(q,k*(1+rand()),dust?'dust':i%3?'fire':'smoke')
 }
 play(clip,p,clip==='bomb3'?.55:.93)
}

function animateFX(dt){
 shake*=Math.exp(-5.5*dt)
 for(let l of flashes)l.intensity*=Math.exp(-12*dt)
 for(let i=fx.length-1;i>=0;i--){
  let f=fx[i],m=f.m,u=1-(f.life-=dt)/f.total
  if(u>=1){scene.remove(m);m.material.dispose();fx.splice(i,1);continue}
  if(!f.flame)f.v.x+=dt*.45;m.position.addScaledVector(f.v,dt)
  m.material.opacity=(1-u)**.72*(f.dust?.63:.96)
  if(f.flame)m.material.color.setRGB(1.55-u,1.23-u,.94-.78*u)
  m.material.rotation+=dt*.09;m.scale.setScalar(f.size*(.62+u*(f.flame?1:2.4)))
 }
 for(let i=sparks.length-1;i>=0;i--){
  let f=sparks[i];f.v.y-=17*dt;f.p.addScaledVector(f.v,dt)
  if(f.p.y<.04){f.p.y=.04;f.v.y=Math.abs(f.v.y)*.4;f.v.multiplyScalar(.7)}
  if((f.life-=dt)<0)sparks.splice(i,1)
 }
 sparks.forEach((f,i)=>{
  shard.position.copy(f.p);shard.lookAt(f.p.clone().add(f.v))
  shard.scale.set(.038,.038,Math.min(f.life,f.v.length()*.035));shard.updateMatrix();sparkPool.setMatrixAt(i,shard.matrix)
 })
 sparkPool.count=sparks.length;sparkPool.instanceMatrix.needsUpdate=true
}

const ray=new T.Ray,box=new T.Box3
function trace(origin,d,maxRange=220,structuresOnly=false){
 ray.set(origin,d)
 let distance=d.y<0?Math.min(maxRange,-origin.y/d.y):maxRange,target
 for(let o of objects)if(o.hp>0&&(!structuresOnly||o.building)){
 let p=o.g.position,w=o.w
 box.min.set(p.x-w,p.y-(o.air?1.5:0),p.z-w);box.max.set(p.x+w,p.y+(o.air?1.5:o.building?o.h+5.5:o.h),p.z+w)
 if(o.building){
   if(!ray.intersectsBox(box))continue
   const point=new V()
   for(const part of o.sections.parts){
    if(part.loose||part.t<.2&&part.w<.25)continue
    const {dx,dz}=part
    box.min.set(p.x+part.x-dx,part.y-part.t/2,p.z+part.z-dz)
    box.max.set(p.x+part.x+dx,part.y+part.t/2,p.z+part.z+dz)
    if(ray.intersectBox(box,point)&&point.distanceTo(origin)<distance){distance=point.distanceTo(origin);target=o}
   }
   continue
  }
  let q=ray.intersectBox(box,new V)
 if(q&&q.distanceTo(origin)<distance){distance=q.distanceTo(origin);target=o}
 }
 return {target,p:ray.at(distance,new V)}
}
function aim(){return trace(cam.position,cam.getWorldDirection(new V))}
const kick=new V,projectiles=[]
const core=new T.MeshBasicMaterial({color:0xfff4b0}),glow=new T.MeshBasicMaterial({color:0xff7820,transparent:true,opacity:.58,blending:T.AdditiveBlending,depthWrite:false})
// Streaks are purely visual. The projectile still follows the game's original path.
const amber=new T.MeshBasicMaterial({color:0xff7424,transparent:true,opacity:.8,blending:T.AdditiveBlending,depthWrite:false})
const hotCore=new T.MeshBasicMaterial({color:new T.Color(2.5,1.54,.67)})
const corona=new T.SpriteMaterial({map:halo.map,color:0xff7636,transparent:true,blending:T.AdditiveBlending,depthWrite:false})
const streak=new T.ConeGeometry(1,1,10)
function enemyRound(origin){
 const m=group()
 const body=part(m,hotCore,0,0,0,.145,.145,.52,sphere)
 const tail=part(m,amber,0,0,1.52,.22,3.15,.22,streak)
 tail.rotation.x=pi/2
 const ring=new T.Sprite(corona)
 ring.scale.setScalar(1.64);m.add(ring)
 for(const mesh of [body,tail])mesh.castShadow=mesh.receiveShadow=false
 const lamp=flashes[flashIndex++%flashes.length]
 lamp.position.copy(origin);lamp.intensity=225
 cloud(origin,1.48,'fire');cloud(origin,1.22,'dust');spray(origin,8,.55)
 return m
}

function fire(){
 if(cd>0||!active||dying)return
 const muzzle=player.bar.localToWorld(new V(0,0,-4.4)),end=aim().p
 const origin=player.g.localToWorld(new V(0,2.44,0)),d=end.clone().sub(origin).normalize()
 const {p,target}=trace(origin,d)
 cd=.92;recoil=1;kick.copy(dir(yaw)).multiplyScalar(-5.8)
 boom(muzzle,1.08,false,'cannon2');shake=1.1
 const m=group()
 part(m,core,0,0,0,.23,.23,.89,sphere)
 part(m,glow,0,0,-1,.43,.43,2.2,sphere)
 m.position.copy(muzzle);m.lookAt(p)
 projectiles.push({m,p,target,wave})
}
function impact(p,target){
 if(p.y<45)boom(p,1.24)
 if(!target?.hp)return
 if(target.building){damageBuilding(target,p);return}
 target.hp--;notice=1.15
 $('msg').textContent=target.hp?tr('命中　◆','HIT ◆'):target.air?tr('ヘリ撃墜','HELICOPTER DOWN'):tr('敵戦車撃破','TANK DESTROYED')
 if(target.hp)return
 target.age=0;target.next=0;target.stage=0;target.vy=1;target.end=Infinity
}
const fallen=new Set()
const hiddenLamp=new T.Matrix4().makeScale(0,0,0)
function setLamp(f,down){
 f.down=down;lightCell=''
 for(const {mesh,index,source} of f.parts){
  mesh.setMatrixAt(index,down?hiddenLamp:source.matrix)
  mesh.instanceMatrix.needsUpdate=true
 }
}
function knockLamps(vehicle){
 const g=vehicle.g,c=cos(g.rotation.y),s=sin(g.rotation.y)
 for(const f of lamps){
  const dx=f.x-g.position.x,dz=f.z-g.position.z
  if(f.down||Math.abs(dx)>4.4||Math.abs(dz)>4.4)continue
  if(Math.abs(dx*c-dz*s)>2.22||Math.abs(dx*s+dz*c)>3.48)continue
  setLamp(f,true)
  const pivot=group()
  pivot.position.set(f.x,.12,f.z)
  for(const {source:m} of f.parts){
   if(m.material===halo||m.material===lampFace)continue
   const piece=m.clone()
   piece.position.x-=f.x;piece.position.z-=f.z
   pivot.add(piece)
  }
  fallen.add({pivot,age:0,sign:Math.sign(dz)||1})
  spray(f.bulb,16,.7);spray(pivot.position,12,.42);cloud(pivot.position,1.2,'dust')
 }
}
function fallLamps(dt){
 for(const f of fallen){
  f.age+=dt
  const t=Math.min(1,f.age/.78)
  f.pivot.rotation.x=f.sign*(1.55*t*(.25+.75*t)-.1*Math.abs(sin((f.age-.78)*14))*Math.exp(-9*Math.max(0,f.age-.78))*Number(t===1))
  if(t===1&&!f.hit){
   f.hit=true
   const p=f.pivot.position.clone();p.z+=f.sign*6.8
   spray(p,10,.45);cloud(p,1.45,'dust')
  }
  if(f.age>4)f.pivot.position.y-=dt
  if(f.age>5){scene.remove(f.pivot);fallen.delete(f)}
 }
}
function drive(dt,turn){
 let move=speed*dt,next=pos.clone().addScaledVector(dir(player.g.rotation.y),move)
 if(blocked(next)){
  const slide=pos.clone()
  slide.x=next.x
  if(blocked(slide))slide.x=pos.x
  slide.z=next.z
  if(blocked(slide))slide.z=pos.z
  move=Math.sign(move)*slide.distanceTo(pos)
  if(Math.abs(move)<.00001)speed=0
  pos.copy(slide)
 }else pos.copy(next)
 next.copy(pos).addScaledVector(kick,dt)
 if(!blocked(next)){move+=kick.dot(dir(player.g.rotation.y))*dt;pos.copy(next)}
 kick.multiplyScalar(Math.exp(-8*dt))
 suspend(player,move,turn,dt)
 knockLamps(player)
 leaveTracks()
 rearLights.forEach(fn=>fn(dt))
 const churn=Math.min(1,Math.abs(speed)/10+Math.abs(turn)/Math.max(.001,dt)*.42)
 if(churn>.14)for(const side of [-1,1])if(rand()<dt*churn*12){
  const p=player.g.localToWorld(new V(side*1.58,0,speed>=0?2.72:-2.72))
  p.y=ground(p.x,p.z)+.28
  cloud(p,.58+churn*.44+rand()*.41,'track')
 }
}
function wreck(e){
 kills++;e.destroyed=true;e.end=e.age
 const p=e.g.position.clone();p.y+=1
 boom(p,3.25,false,'bomb4')
 if(e.air){e.t.visible=false;e.g.rotation.z=1.37;e.g.position.y=1.06+ground(p.x,p.z)}
 else{e.t.rotation.z=.29;e.t.position.y+=.27;e.bar.rotation.x=-.21}
 e.g.traverse(m=>{
  if(m.isMesh&&!m.material.transparent){
   m.originalPaint=m.material;const c=m.material.clone();c.color.multiplyScalar(.19);m.material=c
  }
 })
}
function animateDamage(dt){
 for(let i=projectiles.length-1;i>=0;i--){
  let {m,p,target,wave:firedWave}=projectiles[i],dist=m.position.distanceTo(p)
  if(dist<=dt*94){scene.remove(m);projectiles.splice(i,1);impact(p,target?.building||firedWave===wave?target:null)}
  else m.position.lerp(p,dt*94/dist)
 }
 for(const o of objects)if(o.building&&(o.falling.length||o.settling||o.collapse<1.8))collapse(o,dt)
 for(const e of enemies){
  const p=e.g.position
  if(e.hp){
   if(!e.air&&e.hp===1&&rand()<dt*4)cloud(p.clone().add(new V(0,2,0)),1.25,'smoke')
   continue
  }
  e.age+=dt
  if(e.destroyed&&e.age>e.end+2.1){e.g.visible=false;continue}
  if(!e.destroyed){
   if(e.air){
    e.vy-=6.7*dt;p.y+=e.vy*dt
    p.x+=cos(e.age*3)*dt*3;p.z+=sin(e.age*3)*dt*3
    e.g.rotation.order='YXZ';e.g.rotation.y+=dt*(4+e.age*2.4)
    e.g.rotation.z=.3+e.age*.28;e.g.rotation.x=.25*sin(e.age*6)
    e.t.rotation.y+=dt*Math.max(0,24-9*e.age)
    if(p.y<=1.33+ground(p.x,p.z))wreck(e)
   }else if(e.age>1.86)wreck(e)
   else if(e.age>[.15,.65,1.06,1.56][e.stage]){
    boom(p.clone().add(new V(rand()*3-1.5,1.85,rand()*4-2)),.68+e.stage*.23,false,'bomb3');e.stage++
   }
  }
  if(e.age>e.next&&e.age<e.end+1.25){
   e.next=e.age+(e.destroyed?.16:.068)
   let q=p.clone().add(new V(rand()*1.8-.9,e.air?.2:1.94,rand()*1.6-.8))
   cloud(q,e.destroyed?2.6:1.66,'smoke')
   if(e.age<e.end+.65){cloud(q,1.6,'fire');spray(q,5,.66)}
  }
 }
}

function blocked(p){
 if(Math.max(Math.abs(p.x),Math.abs(p.z))>81)return true
 return objects.some(o=>{
  if(o.air||!(o.hp||o.building&&o.collapse<1.8))return false
  const x=Math.abs(o.g.position.x-p.x),z=Math.abs(o.g.position.z-p.z)
  if(!o.building)return x<o.w+3.1&&z<o.w+3.1
  return Math.max(0,x-6.6)**2+Math.max(0,z-6.6)**2<2.35**2
 })
}
function update(dt){
 if(over)return
 if(dying){destroyPlayer(dt);return}
 phaseTime=Math.max(0,phaseTime-dt);time+=dt;cd=Math.max(0,cd-dt);notice-=dt;damage=Math.max(0,damage-dt*2);recoil=Math.max(0,recoil-dt*2.4)
 if(pad.trigger!==null)rotateView(pad.aimX,pad.aimY,dt*2.15,dt*1.05)
 if(keys.Space||pad.trigger!==null)fire()
 let turn=clamp((keys.KeyA?1:0)-(keys.KeyD?1:0)+pad.turn,-1,1)*dt*1.24
 player.g.rotation.y+=turn
 speed=T.MathUtils.damp(speed,keys.KeyW?14:keys.KeyS?-8:pad.drive*(pad.drive>0?14:8),2.5,dt)
 drive(dt,turn)
 animateDamage(dt)
 fallLamps(dt)
 for(let e of enemies)if(e.hp){
  let p=e.g.position
  if(e.air){p.x=e.x+sin(time*.42)*8;p.y=12+2*sin(time);e.tail.rotation.x+=dt*39;e.t.rotation.y+=dt*27;e.g.rotation.y=Math.atan2(p.x-pos.x,p.z-pos.z)+.42*cos(time*.42);e.g.rotation.z=.14*sin(time*.42)}
  else{
   e.g.rotation.y=pi;e.t.rotation.y=Math.atan2(p.x-pos.x,p.z-pos.z)-pi
   let dz=e.z+4.4*sin(time*.45+e.x)-p.z
   dz=wave>1?clamp(dz,-dt*2,dt*2): cos(time*.45+e.x)*dt*2
   if(p.distanceTo(pos)>7){p.z+=dz;suspend(e,dz,0,dt);knockLamps(e)}
  }
  if(!e.air){
   e.kick=Math.max(0,(e.kick||0)-dt*3.4)
   e.bar.position.z=-1.32+e.kick*.68
  }
  if((e.cool-=dt)<=0&&p.distanceTo(pos)<90){
   e.cool=4+rand()*3
   e.side=-(e.side||1)
   let from=e.air?e.g.localToWorld(new V(e.side*3.95,-.61,-1.5)):p.clone().add(new V(0,2.4,0))
   let d=pos.clone().add(new V(0,1.3,0)).sub(from).normalize()
   if(!e.air){
    const end=e.bar.localToWorld(new V(0,0,-4.4))
    const clearance=trace(from,d,from.distanceTo(end),true)
    if(!clearance.target&&from.distanceTo(pos)>9)from=end
    d=pos.clone().add(new V(0,1.3,0)).sub(from).normalize()
    e.kick=1
   }
   const m=e.air?missile(scene,true):enemyRound(from)
   m.position.copy(from);m.lookAt(from.clone().sub(d))
   play(e.air?'missile1':'cannon2',from,.72)
   shots.push({m,d,life:5,rocket:e.air,next:0})
  }
 }
 for(let i=shots.length-1;i>=0;i--){
  const s=shots[i],p=s.m.position,wall=trace(p,s.d,dt*22,true)
  if(wall.target)p.copy(wall.p)
  else p.addScaledVector(s.d,dt*22)
  if(!s.rocket){
   s.m.children[2].scale.setScalar(1.62+.24*sin(time*45))
   if(time>=s.next){
    s.next=time+.072
    const q=p.clone().addScaledVector(s.d,-1.18)
    if(q.distanceTo(pos)>4)cloud(q,.25,'dust')
   }
  }
  if(s.rocket&&time>=s.next){
   s.next=time+.052
   cloud(p.clone().addScaledVector(s.d,-1.7),.44,'dust')
  }
  let hit=p.distanceToSquared(pos.clone().add(new V(0,1.3,0)))<5
  if(hit||p.y<0||wall.target||(s.life-=dt)<0){
   if(hit){hp=Math.max(0,hp-10);damage=1;play('machine-hit1',null,.88)}
   if(!s.rocket){
    spray(p,hit?27:13,.84)
    cloud(p,hit?1.2:1.75,hit?'smoke':'dust')
    if(hit)shake=Math.max(shake,.75)
   }
   boom(p,.65);scene.remove(s.m);shots.splice(i,1)
  }
 }
 animateFX(dt)
 updateWaves(dt)
}
const map=$('map').getContext('2d')
function draw(){
 const motion=Number($('motion').value)/100,rumble=shake*motion
 let forward=dir(yaw),pivot=pos.clone().add(new V(0,5.6,0)),back=forward.clone().negate()
 let range=Math.max(.1,Math.min(12.6,trace(pivot,back).p.distanceTo(pivot)-.32))
 cam.position.copy(pivot).addScaledVector(back,range);cam.position.y+=rumble*.115*sin(time*93)+recoil*.24*motion+Math.max(0,-pitch-.18)*7
 cam.rotation.set(pitch+rumble*.014*sin(time*64),yaw+rumble*.01*sin(time*82),rumble*.012*sin(time*46),'YXZ');sky.position.copy(cam.position)
 if(dying||over){
  const a=yaw+.23*deathTime*motion
  const center=pos.clone().add(new V(0,2,0))
  const offset=new V(sin(a)*13,4+deathTime*1.1*motion,cos(a)*13)
  const dist=trace(center,offset.clone().normalize()).p.distanceTo(center)
  cam.position.copy(center).add(offset.multiplyScalar(Math.min(1,Math.max(2,dist-.5)/offset.length())))
  cam.lookAt(center);cam.rotation.z+=rumble*.022*sin(time*56);sky.position.copy(cam.position)
 }else{
 const sight=aim()
 $('aim').classList.toggle('locked',!!sight.target&&!sight.target.building)
 let d=player.g.worldToLocal(sight.p);d.y-=2.44
 player.t.rotation.y=Math.atan2(-d.x,-d.z)
 player.bar.rotation.x=clamp(Math.atan2(d.y,Math.hypot(d.x,d.z)-1.32),-.29,1)
 player.bar.position.z=-1.32+recoil*.88
 }
 const dusk=wave===1?0:wave===2?.62:1
 night.value=T.MathUtils.lerp(dusk,wave===1?.62:1,intermission>0?T.MathUtils.smoothstep(5-intermission,0,5):0)
 lighting()
 sun.position.copy(pos).add(new V(60,46,-65));sun.target.position.copy(pos)
 phaseDisplay()
 const phone=touchMode()
 $('pause').hidden=!active||!phone||dying||over
 $('touchControls').hidden=!phone||!active||dying||over

 if(phone)$('trigger').style.setProperty('--reload',Math.round((1-cd/.92)*100)+'%')
 $('audioState').textContent=muted?tr('M  消音中','M  MUTED'):tr('M  音声 ON','M  SOUND ON')
 $('score').textContent='WAVE '+wave+tr('　撃破 ','   KILLS ')+kills+tr('　｜　戦車 ','  |  TANKS ')+enemies.filter(e=>!e.air&&e.hp).length+tr('　 ヘリ ','  HELIS ')+enemies.filter(e=>e.air&&e.hp).length+tr('　｜　ビル破壊 ','  |  BUILDINGS ')+buildings
 $('health').textContent=tr('装甲　','ARMOR ')+hp+' %';$('hp').style.width=hp*2+'px';$('speed').textContent=String(Math.round(Math.abs(speed)*3.6)).padStart(2,'0')+' km/h'
 if(phone){
  $('score').textContent='W'+wave+'   '+tr('撃破 ','KILLS ')+kills+'   '+tr('残り ','LEFT ')+enemies.filter(e=>e.hp).length
  $('hp').style.width=hp+'px'
 }
 $('load').textContent=cd>0?tr('装填中 ','RELOADING ')+cd.toFixed(1):tr('装填完了','READY')
 $('hit').style.opacity=damage
 if(!over&&notice<=0)$('msg').textContent=''
 $('tip').hidden=true
 mix()
 map.clearRect(0,0,320,320);map.save();map.translate(160,160)
 map.fillStyle='#111e22bc';map.strokeStyle='#efddac';map.lineWidth=2;map.beginPath();map.arc(0,0,154,0,2*pi);map.fill();map.stroke();map.clip()
 map.strokeStyle='#ffffff46';map.beginPath();map.arc(0,0,77,0,2*pi);map.moveTo(-106,-154);map.lineTo(0,0);map.lineTo(106,-154);map.stroke()
 map.rotate(yaw)
 for(let o of objects)if(o.hp){
  let x=(o.g.position.x-pos.x)*1.64,y=(o.g.position.z-pos.z)*1.64
  if(o.building){map.fillStyle=o.hits?'#ffb15a88':'#bec7c533';map.fillRect(x-11,y-11,22,22)}
  else{let k=Math.min(1,144/Math.hypot(x,y));map.fillStyle=o.air?'#ffcb61':'#ff5743';map.beginPath();map.arc(x*k,y*k,8,0,2*pi);map.fill()}
 }
 map.rotate(-player.g.rotation.y);map.fillStyle='white';map.beginPath();map.moveTo(0,-16);map.lineTo(10,10);map.lineTo(0,6);map.lineTo(-10,10);map.fill();map.restore()
 renderWorld()
}
const intact=objects.filter(b=>b.building).map(b=>[b,b.sections.parts.map(o=>({...o}))])
const parked=enemies.map(e=>({...e}))
const transforms=[]
for(const unit of [player,...enemies])unit.g.traverse(m=>{
 transforms.push([m,m.position.clone(),m.rotation.clone(),m.material])
})
function title(){
 for(const f of fallen)scene.remove(f.pivot)
 fallen.clear()
 for(const f of lamps)if(f.down)setLamp(f,false)
 active=over=dying=false;releasePad();keys={};document.exitPointerLock?.()
 for(const f of fx){scene.remove(f.m);f.m.material.dispose()}
 for(const f of [...shots,...projectiles])scene.remove(f.m)
 shots.length=projectiles.length=fx.length=sparks.length=sparkPool.count=prints.count=printIndex=0
 lastContact.fill(null);flashes.forEach(l=>l.intensity=0)
 for(const [b,original] of intact){
  if(!b.hits)continue
  b.sections.parts=original.map(o=>({...o}))
  for(const o of b.sections.parts)place(o)
  for(const {mesh} of b.sections.sets.values()){
   mesh.instanceMatrix.needsUpdate=true;mesh.frustumCulled=true;mesh.computeBoundingSphere()
   if(mesh.instanceColor){mesh.instanceColor.array.fill(1);mesh.instanceColor.needsUpdate=true}
  }
  if(b.piles)for(const mesh of b.piles)mesh.count=0
  Object.assign(b,{hp:1,hits:0,lost:0,falling:[],settling:false,collapse:undefined,dropSpeed:0,zoneHits:[0,0,0,0],floorHits:Array(b.h/3).fill(0)})
 }
 for(const [m,p,rot,material] of transforms){
  m.position.copy(p);m.rotation.copy(rot);m.visible=true
  if(material&&m.material!==material){m.material.dispose();m.material=material}
  delete m.originalPaint
 }
 enemies.forEach((e,i)=>Object.assign(e,parked[i],{age:0,end:Infinity,destroyed:false,side:1,kick:0}))
 rubble.fill(0);kick.set(0,0,0)
 yaw=speed=cd=time=damage=recoil=notice=buildings=kills=intermission=shake=deathTime=deathStage=phaseTime=0
 pitch=-.093;hp=100;wave=1
 $('msg').textContent='';$('phase').hidden=$('result').hidden=$('ui').hidden=true
 $('splash').hidden=false;$('pause').hidden=true;window.setPaused(false)
 night.value=0;tailHistory.forEach(h=>h.length=0)
 mix();update(0);draw()
}
function phaseDisplay(){
 const caption=wave>=3?tr('夜の市街戦','NIGHTFALL'):wave===2?tr('日没後の市街戦','BLUE HOUR'):tr('夕暮れの市街戦','URBAN DUSK')
 const stage=$('stage')
 if(stage.nextElementSibling.textContent!==caption)stage.nextElementSibling.textContent=caption
 const number=String(wave).padStart(2,'0')
 if(stage.textContent!==number)stage.textContent=number
 const show=active&&!dying&&(phaseTime>0||intermission>0)
 $('phase').hidden=!show
 if(!show)return
 const a=intermission>0
 $('phase').firstElementChild.textContent='WAVE '+String(wave).padStart(2,'0')+(a?'  CLEAR':'')
 $('phase').lastElementChild.textContent=a?tr('次の部隊まで ','NEXT WAVE IN ')+Math.ceil(intermission)+tr(' 秒',' s'):caption
}
window.refreshGame=()=>{resizeGame();draw()}
let resizing=0
onresize=()=>{
 releasePad()
 cancelAnimationFrame(resizing)
 resizing=requestAnimationFrame(window.refreshGame)
}
resizeGame()

let gameReady=false
update(0);draw()
$('brand').src=$('logo').src
await decoded
gameReady=true;window.markReady()
let wasActive=false,last=performance.now()
function loop(now){
 let dt=Math.min(.1,(now-last)/1000)
 last=now
 if(active){
  while(dt>.0167&&active){update(.0167);dt-=.0167}
  if(active)update(dt)
 }
 if(active||wasActive)draw()
 wasActive=active
 requestAnimationFrame(loop)
}
loop(last)
