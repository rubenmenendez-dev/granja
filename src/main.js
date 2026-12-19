import * as THREE from "three";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { ShaderPass } from "three/addons/postprocessing/ShaderPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";

const canvas = document.querySelector("#world");
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
renderer.setClearColor(0x000000, 0);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.8));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.08;
renderer.outputColorSpace = THREE.SRGBColorSpace;

const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0xbfcbaa, 0.0046);

const camera = new THREE.PerspectiveCamera(48, window.innerWidth / window.innerHeight, 0.1, 260);
camera.position.set(0, 5.8, 34);

const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
composer.addPass(new UnrealBloomPass(new THREE.Vector2(window.innerWidth, window.innerHeight), 0.12, 0.45, 0.92));

const cinematicShader = {
  uniforms: {
    tDiffuse: { value: null },
    exposure: { value: 1.02 },
    contrast: { value: 1.08 },
    saturation: { value: 1.12 },
    vignette: { value: 0.28 }
  },
  vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
  fragmentShader: `
    uniform sampler2D tDiffuse; uniform float exposure; uniform float contrast; uniform float saturation; uniform float vignette;
    varying vec2 vUv;
    void main(){
      vec3 c=texture2D(tDiffuse,vUv).rgb;
      c*=exposure;
      c=(c-.5)*contrast+.5;
      float l=dot(c,vec3(.299,.587,.114));
      c=mix(vec3(l),c,saturation);
      vec2 p=vUv-.5; float v=1.0-smoothstep(.18,.72,length(p)*vignette);
      c*=mix(1.0-vignette,v,v);
      gl_FragColor=vec4(c,1.0);
    }`
};
const cinematicPass = new ShaderPass(cinematicShader);
composer.addPass(cinematicPass);
composer.addPass(new OutputPass());

const hemi = new THREE.HemisphereLight(0xcfe2ef, 0x3d4a2d, 2.05);
scene.add(hemi);
const sun = new THREE.DirectionalLight(0xffe7b5, 3.2);
sun.position.set(-38, 62, 28);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.camera.left = -90;
sun.shadow.camera.right = 90;
sun.shadow.camera.top = 90;
sun.shadow.camera.bottom = -90;
sun.shadow.camera.near = 1;
sun.shadow.camera.far = 180;
sun.shadow.bias = -0.00018;
scene.add(sun);

function makeTerrainTexture() {
  const size = 512;
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#71815b";
  ctx.fillRect(0, 0, size, size);
  for (let i = 0; i < 26000; i++) {
    const g = 90 + Math.random() * 48;
    ctx.fillStyle = `rgba(${g * 0.72},${g},${g * 0.62},${0.05 + Math.random() * 0.12})`;
    const x = Math.random() * size, y = Math.random() * size;
    ctx.fillRect(x, y, 1 + Math.random() * 2, 1 + Math.random() * 2);
  }
  const texture = new THREE.CanvasTexture(c);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(22, 22);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = renderer.capabilities.getMaxAnisotropy();
  return texture;
}

const ground = new THREE.Mesh(
  new THREE.PlaneGeometry(300, 300, 90, 90),
  new THREE.MeshStandardMaterial({ map: makeTerrainTexture(), color: 0x9ba67d, roughness: 0.94, metalness: 0 })
);
ground.rotation.x = -Math.PI / 2;
ground.receiveShadow = true;
ground.visible = false;
scene.add(ground);

const roadTexture = (() => {
  const c = document.createElement("canvas"); c.width = c.height = 256;
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#8f8066"; ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 2200; i++) {
    const v = 80 + Math.random() * 75;
    ctx.fillStyle = `rgba(${v},${v * .92},${v * .72},.24)`;
    ctx.fillRect(Math.random()*256, Math.random()*256, 1+Math.random()*2, 1+Math.random()*2);
  }
  const t = new THREE.CanvasTexture(c); t.wrapS=t.wrapT=THREE.RepeatWrapping; t.repeat.set(3,24); t.colorSpace=THREE.SRGBColorSpace; return t;
})();
const road = new THREE.Mesh(new THREE.PlaneGeometry(7, 125), new THREE.MeshStandardMaterial({ map:roadTexture, roughness:.96 }));
road.rotation.x=-Math.PI/2; road.position.set(-2,-.01,18); road.receiveShadow=true; scene.add(road);
road.visible=false;

const textureLoader = new THREE.TextureLoader();
const photo = textureLoader.load(`${import.meta.env.BASE_URL}assets/casa-granja.jpg`);
photo.colorSpace = THREE.SRGBColorSpace;
photo.anisotropy = renderer.capabilities.getMaxAnisotropy();
scene.background = photo;
const photoPanel = new THREE.Mesh(
  new THREE.PlaneGeometry(82, 61.5),
  new THREE.MeshBasicMaterial({ map: photo, toneMapped: false })
);
photoPanel.position.set(-3, 30.75, -75);
photoPanel.visible=false;
scene.add(photoPanel);

function box(w,h,d,material,x,y,z) {
  const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),material);
  m.position.set(x,y,z); m.castShadow=true; m.receiveShadow=true; return m;
}
function cylinder(rt,rb,h,segments,material,x,y,z) {
  const m=new THREE.Mesh(new THREE.CylinderGeometry(rt,rb,h,segments),material);
  m.position.set(x,y,z); m.castShadow=true; m.receiveShadow=true; return m;
}

function createFence() {
  const wood = new THREE.MeshStandardMaterial({ color:0x826d50, roughness:.82 });
  const group=new THREE.Group();
  for(let i=-42;i<=42;i+=4.2){
    group.add(cylinder(.09,.11,2.4,8,wood,i,1.2,-29));
  }
  for(let y=0.7;y<2;y+=.9){
    const rail=box(84,.16,.16,wood,0,y,-29); group.add(rail);
  }
  scene.add(group);
  return group;
}
const fence=createFence();
fence.visible=false;

function createBarn() {
  const red=new THREE.MeshStandardMaterial({color:0x783b2e,roughness:.78,metalness:.02});
  const dark=new THREE.MeshStandardMaterial({color:0x332a20,roughness:.82});
  const roof=new THREE.MeshStandardMaterial({color:0x4a4840,roughness:.72,metalness:.18});
  const g=new THREE.Group();
  g.add(box(16,8,13,red,0,4,0));
  const roofMesh=new THREE.Mesh(new THREE.ConeGeometry(13,5,4),roof);
  roofMesh.position.set(0,10,0); roofMesh.rotation.y=Math.PI/4; roofMesh.scale.z=.72; roofMesh.castShadow=true; g.add(roofMesh);
  g.add(box(5,6,.18,dark,0,3,6.55));
  g.add(box(.35,6,.22,dark,-2.5,3,6.7)); g.add(box(.35,6,.22,dark,2.5,3,6.7));
  g.position.set(34,0,-34); g.rotation.y=-.12; scene.add(g); return g;
}
const barn=createBarn();
barn.visible=false;

function createCoop() {
  const white=new THREE.MeshStandardMaterial({color:0xb9ad82,roughness:.86});
  const dark=new THREE.MeshStandardMaterial({color:0x5a4b35,roughness:.9});
  const g=new THREE.Group();
  g.add(box(9,5,7,white,0,2.5,0));
  const roof=new THREE.Mesh(new THREE.ConeGeometry(8,3.5,4),dark); roof.position.set(0,6,0); roof.rotation.y=Math.PI/4; roof.scale.z=.72; roof.castShadow=true; g.add(roof);
  g.add(box(2.1,2.8,.15,dark,0,1.4,3.58));
  g.position.set(-34,0,-18); scene.add(g); return g;
}
const coop=createCoop();
coop.visible=false;

function createTree(x,z,scale=1) {
  const g=new THREE.Group();
  const bark=new THREE.MeshStandardMaterial({color:0x5d4a32,roughness:.92});
  const leaf=new THREE.MeshStandardMaterial({color:0x4f6541,roughness:.86});
  g.add(cylinder(.38*scale,.58*scale,5.4*scale,10,bark,0,2.7*scale,0));
  for(let i=0;i<7;i++){
    const crown=new THREE.Mesh(new THREE.IcosahedronGeometry((1.65+Math.random()*1.15)*scale,2),leaf);
    const a=i*1.7;
    crown.position.set(Math.cos(a)*(1.4+Math.random()*1.1)*scale,5+Math.random()*2.2*scale,Math.sin(a)*(1.1+Math.random()*1.1)*scale);
    crown.castShadow=true; crown.receiveShadow=true; g.add(crown);
  }
  g.position.set(x,0,z); scene.add(g); return g;
}
const trees=[[-48,-42,1.4],[-43,-33,1.1],[43,-48,1.35],[49,-31,1.2],[51,-8,1.05],[-54,-4,1.3],[-49,12,1.15],[55,20,1.3],[38,24,1]].map(t=>createTree(...t));
trees.forEach(tree=>tree.visible=false);

function createVegetableRow(row) {
  const group=new THREE.Group();
  const soil=new THREE.MeshStandardMaterial({color:0x4c3828,roughness:.98});
  const leaf=new THREE.MeshStandardMaterial({color:0x557b3b,roughness:.72});
  const fruit=new THREE.MeshStandardMaterial({color:0x7e9a48,roughness:.58});
  for(let i=0;i<7;i++){
    const z=i*1.55;
    const plant=new THREE.Group();
    plant.add(box(.8,.08,1.25,soil,0,.04,z));
    for(let j=0;j<4;j++){
      const stem=cylinder(.025,.035,.65,6,leaf,0,.34,z);
      stem.rotation.z=(j%2?1:-1)*(.32+Math.random()*.18);
      plant.add(stem);
      const head=new THREE.Mesh(new THREE.IcosahedronGeometry(.18,1),j%3===0?fruit:leaf);
      head.position.set((j%2?1:-1)*.28,.66,z+(j>1?-.18:.12)); head.castShadow=true; plant.add(head);
    }
    plant.userData.growth=1;
    group.add(plant);
  }
  group.position.set(row,-.01,-12);
  scene.add(group);
  return group;
}
const cropRows=[createVegetableRow(-22),createVegetableRow(-16),createVegetableRow(-10)];
cropRows.forEach(row=>row.visible=false);

function createChicken(x,z) {
  const g=new THREE.Group();
  const white=new THREE.MeshStandardMaterial({color:0xe9e3d1,roughness:.78});
  const red=new THREE.MeshStandardMaterial({color:0x9a3e31,roughness:.66});
  const beak=new THREE.MeshStandardMaterial({color:0xd69c4e,roughness:.62});
  const body=new THREE.Mesh(new THREE.SphereGeometry(.48,20,14),white); body.scale.set(.9,1,.72); body.position.y=.55; body.castShadow=true; g.add(body);
  const head=new THREE.Mesh(new THREE.SphereGeometry(.3,18,12),white); head.position.set(.1,1.05,.38); head.castShadow=true; g.add(head);
  const comb=new THREE.Mesh(new THREE.SphereGeometry(.13,10,8),red); comb.position.set(.1,1.32,.38); comb.scale.set(.55,1,.55); g.add(comb);
  const beakMesh=new THREE.Mesh(new THREE.ConeGeometry(.09,.22,8),beak); beakMesh.position.set(.1,1.02,.68); beakMesh.rotation.x=Math.PI/2; g.add(beakMesh);
  g.position.set(x,0,z); g.userData.baseX=x; g.userData.baseZ=z; g.userData.phase=Math.random()*6; scene.add(g); return g;
}
const chickens=[createChicken(-31,-12),createChicken(-28,-9),createChicken(-25,-13),createChicken(-34,-15)];
chickens.forEach(chicken=>chicken.visible=false);

function createCow(x,z) {
  const g=new THREE.Group();
  const white=new THREE.MeshStandardMaterial({color:0xdedbd0,roughness:.82});
  const black=new THREE.MeshStandardMaterial({color:0x30302b,roughness:.82});
  const horn=new THREE.MeshStandardMaterial({color:0xc5ae82,roughness:.58});
  g.add(box(1.9,1.35,3.2,white,0,1.65,0));
  g.add(box(.12,1.1,.12,black,-.55,.95,1.1)); g.add(box(.12,1.1,.12,black,.55,.95,1.1));
  g.add(box(.12,1.1,.12,black,-.55,.95,-1.1)); g.add(box(.12,1.1,.12,black,.55,.95,-1.1));
  g.add(box(1.1,1.1,1.2,white,.0,2.35,1.95));
  g.add(box(.9,.22,.7,black,.0,1.95,2.58));
  for(const sx of [-.45,.45]){
    g.add(cylinder(.07,.07,.62,8,horn,sx,3.05,2.1));
  }
  g.add(cylinder(.09,.09,.35,8,black,-.32,2.45,2.82));
  g.add(cylinder(.09,.09,.35,8,black,.32,2.45,2.82));
  g.position.set(x,0,z); g.userData.phase=Math.random()*10; scene.add(g); return g;
}
const cows=[createCow(22,-21),createCow(27,-25)];
cows.forEach(cow=>cow.visible=false);

function createPerson() {
  const g=new THREE.Group();
  const skin=new THREE.MeshStandardMaterial({color:0x9f7558,roughness:.66});
  const shirt=new THREE.MeshStandardMaterial({color:0x9a9b78,roughness:.78});
  const pants=new THREE.MeshStandardMaterial({color:0x3f4c43,roughness:.82});
  const boots=new THREE.MeshStandardMaterial({color:0x3a3027,roughness:.72});
  const hair=new THREE.MeshStandardMaterial({color:0x2c2119,roughness:.88});

  const torso=new THREE.Mesh(new THREE.CapsuleGeometry(.52,1.15,8,12),shirt); torso.position.y=1.95; torso.scale.set(.82,1,.58); torso.castShadow=true; g.add(torso);
  const waist=new THREE.Mesh(new THREE.CylinderGeometry(.48,.54,.34,12),pants); waist.position.y=1.22; waist.castShadow=true; g.add(waist);
  const neck=new THREE.Mesh(new THREE.CylinderGeometry(.16,.18,.26,10),skin); neck.position.y=2.82; neck.castShadow=true; g.add(neck);
  const head=new THREE.Mesh(new THREE.SphereGeometry(.38,24,18),skin); head.position.set(0,3.22,0); head.scale.set(.82,1,.78); head.castShadow=true; g.add(head);
  const hairMesh=new THREE.Mesh(new THREE.SphereGeometry(.39,20,12,0,Math.PI*2,0,Math.PI*.47),hair); hairMesh.position.set(0,3.43,-.02); hairMesh.scale.set(.86,.58,.82); hairMesh.castShadow=true; g.add(hairMesh);
  for(const sx of [-.12,.12]){
    const eye=new THREE.Mesh(new THREE.SphereGeometry(.035,8,6),new THREE.MeshStandardMaterial({color:0x17140f,roughness:.3}));
    eye.position.set(sx,3.25,.29); g.add(eye);
  }
  const nose=new THREE.Mesh(new THREE.ConeGeometry(.055,.16,8),skin); nose.position.set(0,3.16,.39); nose.rotation.x=Math.PI/2; g.add(nose);
  const hat=new THREE.Mesh(new THREE.CylinderGeometry(.55,.58,.12,20),new THREE.MeshStandardMaterial({color:0xa79a66,roughness:.88}));
  hat.position.set(0,3.63,0); g.add(hat);
  const brim=new THREE.Mesh(new THREE.CylinderGeometry(.72,.72,.045,24),new THREE.MeshStandardMaterial({color:0x918151,roughness:.9}));
  brim.position.set(0,3.57,0); g.add(brim);

  g.userData.limbs={};
  for(const sx of [-1,1]){
    const arm=new THREE.Group();
    const upper=new THREE.Mesh(new THREE.CapsuleGeometry(.11,.58,5,8),shirt); upper.position.y=-.32; upper.castShadow=true; arm.add(upper);
    const hand=new THREE.Mesh(new THREE.SphereGeometry(.13,10,8),skin); hand.position.y=-.75; hand.castShadow=true; arm.add(hand);
    arm.position.set(sx*.58,2.45,0); arm.rotation.z=sx*.1; g.add(arm); g.userData.limbs[sx<0?"leftArm":"rightArm"]=arm;
  }
  for(const sx of [-1,1]){
    const leg=new THREE.Group();
    const upper=new THREE.Mesh(new THREE.CapsuleGeometry(.16,.75,6,10),pants); upper.position.y=-.4; upper.castShadow=true; leg.add(upper);
    const boot=new THREE.Mesh(new THREE.BoxGeometry(.28,.19,.48),boots); boot.position.set(0,-.93,.09); boot.castShadow=true; leg.add(boot);
    leg.position.set(sx*.28,1.35,0); g.add(leg); g.userData.limbs[sx<0?"leftLeg":"rightLeg"]=leg;
  }
  g.position.set(0,0,24); g.rotation.y=Math.PI; scene.add(g); return g;
}
const person=new THREE.Group();
person.position.set(0,0,24);
person.rotation.y=Math.PI;
person.userData.limbs={};
scene.add(person);
const personLoader=new GLTFLoader();
personLoader.load(`${import.meta.env.BASE_URL}assets/protagonist.glb`,(gltf)=>{
  const model=gltf.scene;
  model.scale.setScalar(1.18);
  model.rotation.y=Math.PI;
  model.traverse(child=>{
    if(child.isMesh){
      child.castShadow=true;
      child.receiveShadow=true;
      child.material=child.material.clone();
      child.material.roughness=Math.min(child.material.roughness??.7,.76);
    }
  });
  person.add(model);
});

const keys=new Set();
let started=false;
let yaw=Math.PI;
let pitch=-0.12;
let coins=240, energy=100, seeds=12, vegetables=0, eggs=0, milk=0;
let gardenCollected=0, eggCollected=0;
const velocity=new THREE.Vector3();

document.querySelector("#startButton").addEventListener("click",()=>{
  started=true;
  document.querySelector("#startScreen").classList.add("hidden");
  document.querySelector(".cinematic-bars").classList.add("active");
  setTimeout(()=>document.querySelector(".cinematic-bars").classList.remove("active"),700);
  canvas.requestPointerLock?.();
});
canvas.addEventListener("click",()=>{ if(started && document.pointerLockElement!==canvas) canvas.requestPointerLock?.(); });
document.addEventListener("pointerlockchange",()=>{});
document.addEventListener("mousemove",(event)=>{
  if(document.pointerLockElement===canvas || started){
    yaw-=event.movementX*.0022;
    pitch-=event.movementY*.0015;
    pitch=THREE.MathUtils.clamp(pitch,-.42,.28);
  }
});
document.addEventListener("keydown",(event)=>{ keys.add(event.code); if(event.code==="KeyE") interact(); });
document.addEventListener("keyup",(event)=>keys.delete(event.code));

function toast(message) {
  const el=document.querySelector("#toast"); el.textContent=message; el.classList.add("show");
  clearTimeout(toast._timer); toast._timer=setTimeout(()=>el.classList.remove("show"),2200);
}

const interactables=[];
cropRows.forEach(row=>row.children.forEach((plant,index)=>{
  plant.userData.crop=true; plant.userData.ready=true; plant.userData.row=row; plant.userData.index=index;
  interactables.push(plant);
}));
chickens.forEach(chicken=>{ chicken.userData.egg=true; interactables.push(chicken); });
cows.forEach(cow=>{ cow.userData.animal=true; interactables.push(cow); });

let nearby=null;
function nearestInteractable() {
  let best=null, bestDistance=4;
  for(const target of interactables){
    const worldPos=new THREE.Vector3();
    target.getWorldPosition(worldPos);
    const d=worldPos.distanceTo(person.position);
    if(d<bestDistance){ best=target; bestDistance=d; }
  }
  return best;
}

function interact() {
  if(!started || !nearby) return;
  if(nearby.userData.crop && nearby.userData.ready){
    nearby.userData.ready=false; nearby.visible=false;
    vegetables++; gardenCollected=Math.min(gardenCollected+1,3); seeds=Math.max(0,seeds-1);
    coins+=8; energy=Math.max(0,energy-2);
    document.querySelector("#objectiveGarden").classList.toggle("done",gardenCollected>=3);
    toast("Verdura cosechada · +8");
  }else if(nearby.userData.egg){
    eggs++; eggCollected=Math.min(eggCollected+1,4);
    document.querySelector("#objectiveEgg").classList.toggle("done",eggCollected>=4);
    toast("Huevo recogido");
  }else if(nearby.userData.animal){
    milk++; toast("Leche ordeñada");
  }
  updateHud();
}

function updateHud(){
  document.querySelector("#coinText").textContent=coins;
  document.querySelector("#energyText").textContent=energy;
  document.querySelector("#seedCount").textContent=seeds;
  document.querySelector("#vegetableCount").textContent=vegetables;
  document.querySelector("#eggInventory").textContent=eggs;
  document.querySelector("#milkCount").textContent=milk;
  document.querySelector("#gardenCount").textContent=`${gardenCollected}/3`;
  document.querySelector("#eggCount").textContent=`${eggCollected}/4`;
}

document.querySelectorAll(".slot").forEach(slot=>{
  slot.addEventListener("click",()=>{
    document.querySelectorAll(".slot").forEach(s=>s.classList.remove("selected"));
    slot.classList.add("selected");
  });
});

function updatePerson(dt,t){
  if(!started) return;
  const forward=(keys.has("KeyW")?1:0)-(keys.has("KeyS")?1:0);
  const side=(keys.has("KeyD")?1:0)-(keys.has("KeyA")?1:0);
  const move=new THREE.Vector3();
  const forwardVector=new THREE.Vector3(-Math.sin(yaw),0,-Math.cos(yaw));
  const sideVector=new THREE.Vector3(Math.cos(yaw),0,-Math.sin(yaw));
  move.addScaledVector(forwardVector,forward).addScaledVector(sideVector,side);
  if(move.lengthSq()>0){
    move.normalize();
    const sprint=keys.has("ShiftLeft")&&energy>0;
    const speed=sprint?12:7.2;
    velocity.x=THREE.MathUtils.damp(velocity.x,move.x*speed,7,dt);
    velocity.z=THREE.MathUtils.damp(velocity.z,move.z*speed,7,dt);
    if(sprint){ energy=Math.max(0,energy-dt*1.8); }
  }else{
    velocity.x=THREE.MathUtils.damp(velocity.x,0,9,dt);
    velocity.z=THREE.MathUtils.damp(velocity.z,0,9,dt);
  }
  person.position.addScaledVector(velocity,dt);
  person.position.x=THREE.MathUtils.clamp(person.position.x,-57,57);
  person.position.z=THREE.MathUtils.clamp(person.position.z,-48,48);

  if(move.lengthSq()>0){
    person.rotation.y=THREE.MathUtils.lerp(person.rotation.y,Math.atan2(move.x,move.z),1-Math.exp(-dt*10));
  }
  const moving=Math.min(1,velocity.length()/5);
  const swing=Math.sin(t*11)*.72*moving;
  if(person.userData.limbs.leftLeg){
    person.userData.limbs.leftLeg.rotation.x=swing;
    person.userData.limbs.rightLeg.rotation.x=-swing;
    person.userData.limbs.leftArm.rotation.x=-swing*.55;
    person.userData.limbs.rightArm.rotation.x=swing*.55;
  }
  person.position.y=Math.abs(Math.sin(t*11))*0.025*moving;
  energy=Math.min(100,energy+dt*.045);
  updateHud();
}

function updateCamera(dt){
  const target=person.position.clone().add(new THREE.Vector3(0,2.35,0));
  const distance=10.5;
  const horizontal=Math.cos(pitch);
  const offset=new THREE.Vector3(
    -Math.sin(yaw)*distance*horizontal,
    4.1-Math.sin(pitch)*distance,
    -Math.cos(yaw)*distance*horizontal
  );
  const desired=target.clone().add(offset);
  camera.position.lerp(desired,1-Math.exp(-dt*6));
  camera.lookAt(target);
}

function updateAnimals(t,dt){
  chickens.forEach((chicken,i)=>{
    const phase=t*.38+chicken.userData.phase;
    chicken.position.x=chicken.userData.baseX+Math.sin(phase)*(1.2+i*.08);
    chicken.position.z=chicken.userData.baseZ+Math.cos(phase*.7)*.7;
    chicken.rotation.y=-phase*.7;
  });
  cows.forEach((cow,i)=>{
    cow.rotation.y=Math.sin(t*.12+cow.userData.phase)*.14;
    cow.position.y=Math.sin(t*.7+cow.userData.phase)*.018;
  });
  cropRows.forEach(row=>row.children.forEach((plant,i)=>{
    plant.rotation.z=Math.sin(t*.7+i*.31)*.018;
  }));
}

function updateTime(t){
  const minutes=390+t*.8;
  const hour=Math.floor(minutes/60)%24;
  const minute=Math.floor(minutes%60);
  document.querySelector("#clock").textContent=`DÍA 1 · ${String(hour).padStart(2,"0")}:${String(minute).padStart(2,"0")}`;
  sun.intensity=2.8+Math.sin(t*.015)*.22;
}

function updateMinimap(){
  const c=document.querySelector("#minimap"), ctx=c.getContext("2d");
  ctx.clearRect(0,0,220,220);
  ctx.fillStyle="rgba(99,126,82,.90)"; ctx.beginPath(); ctx.arc(110,110,105,0,Math.PI*2); ctx.fill();
  ctx.fillStyle="rgba(174,154,105,.75)";
  ctx.fillRect(100,10,20,200);
  ctx.fillStyle="rgba(49,53,43,.84)";
  ctx.fillRect(54,28,112,54);
  ctx.fillStyle="rgba(105,78,53,.9)"; ctx.fillRect(154,48,30,38);
  ctx.fillStyle="rgba(96,116,72,.9)";
  ctx.fillRect(28,73,42,25);ctx.fillRect(28,102,42,25);ctx.fillRect(28,131,42,25);
  ctx.fillStyle="rgba(170,190,210,.9)";
  ctx.beginPath(); ctx.arc(110-person.position.x*1.7,110-person.position.z*1.7,5,0,Math.PI*2); ctx.fill();
  ctx.strokeStyle="rgba(255,255,255,.9)";ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(110-person.position.x*1.7,115-person.position.z*1.7);ctx.lineTo(110-person.position.x*1.7-Math.sin(yaw)*11,110-person.position.z*1.7-Math.cos(yaw)*11);ctx.stroke();
}

function updateInteraction(){
  nearby=nearestInteractable();
  const el=document.querySelector("#interaction");
  if(nearby){
    let text="Interactuar";
    let type="ACTIVIDAD";
    if(nearby.userData.crop && nearby.userData.ready){text="Cosechar"; type="CULTIVO";}
    if(nearby.userData.egg){text="Recoger huevo"; type="ANIMALES";}
    if(nearby.userData.animal){text="Ordeñar"; type="ANIMALES";}
    document.querySelector("#interactionText").textContent=text;
    document.querySelector("#interactionType").textContent=type;
    el.classList.add("visible");
  }else el.classList.remove("visible");
  const px=Math.abs(person.position.x)<20&&person.position.z>-20&&person.position.z<-4?"HUERTO":
    person.position.x>10?"ESTABLO":person.position.x<-20?"GALLINERO":"CAMPO PRINCIPAL";
  document.querySelector("#locationChip").textContent=px;
}

const clock=new THREE.Clock();
function animate(){
  requestAnimationFrame(animate);
  const dt=Math.min(clock.getDelta(),.05);
  const t=clock.elapsedTime;
  updatePerson(dt,t);
  updateCamera(dt);
  updateAnimals(t,dt);
  updateTime(t);
  updateInteraction();
  updateMinimap();
  composer.render();
}
animate();

window.addEventListener("resize",()=>{
  const w=window.innerWidth,h=window.innerHeight;
  camera.aspect=w/h;camera.updateProjectionMatrix();
  renderer.setSize(w,h);composer.setSize(w,h);
  cinematicPass.uniforms.vignette.value=w/h<.8?.38:.28;
});
