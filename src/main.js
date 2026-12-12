import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import './style.css';
import { createKnifeSystem } from './knife.js';

const app=document.querySelector('#app'),loading=document.querySelector('#loading'),hud=document.querySelector('#hud');
const $=id=>document.getElementById(id);
const scene=new THREE.Scene();
scene.background=new THREE.Color(0xbfc0bd);
scene.fog=new THREE.Fog(0xbfc0bd,150,560);
const camera=new THREE.PerspectiveCamera(73,innerWidth/innerHeight,.08,900);
camera.position.set(0,1.68,18);

const renderer=new THREE.WebGLRenderer({antialias:true,powerPreference:'high-performance'});
renderer.setPixelRatio(Math.min(devicePixelRatio,1.35));
renderer.setSize(innerWidth,innerHeight);
renderer.outputColorSpace=THREE.SRGBColorSpace;
renderer.toneMapping=THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure=1.12;
renderer.shadowMap.enabled=true;
renderer.shadowMap.type=THREE.PCFSoftShadowMap;
app.prepend(renderer.domElement);

scene.add(new THREE.HemisphereLight(0xf4f3ef,0x62645f,2.0));
const sun=new THREE.DirectionalLight(0xffffff,2.15);
sun.position.set(-90,140,80);
sun.castShadow=true;
sun.shadow.mapSize.set(1536,1536);
sun.shadow.camera.left=-230;sun.shadow.camera.right=230;
sun.shadow.camera.top=230;sun.shadow.camera.bottom=-230;
sun.shadow.bias=-.00025;
scene.add(sun);
const fill=new THREE.DirectionalLight(0xdce0df,.45);
fill.position.set(90,35,-100);scene.add(fill);

const mat=(color,roughness=1,metalness=0)=>new THREE.MeshStandardMaterial({color,roughness,metalness});
const tileMats=[0xe4e4e0,0xd3d3cf,0xc1c2be,0xefefeb].map(c=>mat(c));
const tileGeo=new THREE.PlaneGeometry(10,10);
tileGeo.rotateX(-Math.PI/2);
const dummy=new THREE.Object3D();
const groups=tileMats.map(()=>[]);
for(let ix=0;ix<80;ix++)for(let iz=0;iz<60;iz++){
 const x=-395+ix*10,z=-295+iz*10;
 const n=(ix*13+iz*17+ix*iz*3)%4;
 dummy.position.set(x,0,z);dummy.updateMatrix();groups[n].push(dummy.matrix.clone());
}
groups.forEach((matrices,i)=>{
 const mesh=new THREE.InstancedMesh(tileGeo,tileMats[i],matrices.length);
 matrices.forEach((m,j)=>mesh.setMatrixAt(j,m));
 mesh.instanceMatrix.needsUpdate=true;mesh.receiveShadow=true;scene.add(mesh);
});
const grid=new THREE.GridHelper(800,80,0x777875,0xa9aaa6);
grid.position.y=.018;grid.material.transparent=true;grid.material.opacity=.19;scene.add(grid);

const solid=[];
const buildingMat=[0xbabbb7,0xd0d0cc,0xaeadab,0xd9d9d4].map(c=>mat(c,.96));
const roofMat=mat(0x858783),glassMat=mat(0x626a69,.32,.12),darkMat=mat(0x565a58),trimMat=mat(0x989a95);
function addBox(x,y,z,w,h,d,material,cast=true){
 const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),material);
 m.position.set(x,y,z);m.castShadow=cast;m.receiveShadow=true;scene.add(m);return m;
}
function addRoad(x,z,w,d){
 const road=new THREE.Mesh(new THREE.PlaneGeometry(w,d),mat(0x858783));
 road.rotation.x=-Math.PI/2;road.position.set(x,.045,z);road.receiveShadow=true;scene.add(road);
}
function addLine(x,z,w,d,color=0xc9c9c4){
 const m=new THREE.Mesh(new THREE.PlaneGeometry(w,d),mat(color));
 m.rotation.x=-Math.PI/2;m.position.set(x,.062,z);scene.add(m);
}
function addBuilding(x,z,w,d,h,variant=0,rotation=0){
 const body=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),buildingMat[variant%buildingMat.length]);
 body.position.set(x,h/2,z);body.rotation.y=rotation;body.castShadow=true;body.receiveShadow=true;scene.add(body);
 const roof=addBox(x,h+.09,z,w+.22,.18,d+.22,roofMat);
 roof.rotation.y=rotation;
 solid.push({x,z,w:w*.94,d:d*.94,h,low:false});
 const floors=Math.max(1,Math.floor((h-1.6)/2.5));
 const cols=Math.max(2,Math.floor(w/2.5));
 for(let row=0;row<floors;row++)for(let col=0;col<cols;col++){
  const lx=-w/2+1.25+col*(w-2.5)/Math.max(1,cols-1);
  const ly=1.45+row*2.35;
  const front=new THREE.Mesh(new THREE.BoxGeometry(.78,.92,.065),glassMat);
  front.position.set(x+lx,h>ly?ly:h*.55,z-d/2-.035);front.rotation.y=rotation;scene.add(front);
  if(col%2===0){
   const side=new THREE.Mesh(new THREE.BoxGeometry(.065,.92,.78),glassMat);
   side.position.set(x+w/2+.035,h>ly?ly:h*.55,z-d/2+1.3+col*.25);
   side.rotation.y=rotation;scene.add(side);
  }
 }
 // Door, lintel and rooftop ventilation details.
 const door=new THREE.Mesh(new THREE.BoxGeometry(1.05,1.9,.09),darkMat);
 door.position.set(x,h>2.2?1: h*.35,z-d/2-.06);door.rotation.y=rotation;scene.add(door);
 addBox(x+w*.24,h+.3,z,.72,.48,.72,trimMat);
 addBox(x-w*.22,h+.26,z,.5,.4,.5,darkMat);
 if(variant===2){
  const rubble=addBox(x+w*.28,.35,z+d*.3,Math.min(3,w*.35),.7,1.5,trimMat);
  rubble.rotation.y=.3;
 }
}
function addLowObstacle(x,z,w,d,h,color=0x9b9d98){
 addBox(x,h/2,z,w,h,d,mat(color));
 solid.push({x,z,w,d,h,low:true});
}
function addTree(x,z,scale=1){
 const trunk=new THREE.Mesh(new THREE.CylinderGeometry(.13*scale,.2*scale,2.1*scale,7),mat(0x85837e));
 trunk.position.set(x,1.05*scale,z);trunk.castShadow=true;scene.add(trunk);
 const crownMat=mat(0xb6b9b1);
 for(let i=0;i<4;i++){
  const crown=new THREE.Mesh(new THREE.IcosahedronGeometry(.85*scale,1),crownMat);
  crown.position.set(x+Math.sin(i*2.1)*.43*scale,2.15*scale+(i%2)*.48*scale,z+Math.cos(i*2.1)*.43*scale);
  crown.castShadow=true;scene.add(crown);
 }
 solid.push({x,z,w:.55*scale,d:.55*scale,h:2.4*scale,low:false});
}
function addStreetlight(x,z){
 const pole=new THREE.Mesh(new THREE.CylinderGeometry(.055,.075,5.2,8),darkMat);
 pole.position.set(x,2.6,z);pole.castShadow=true;scene.add(pole);
 const arm=addBox(x+.55,5.05,z,.95,.08,.08,trimMat);
 const lamp=addBox(x+1.02,4.96,z,.45,.12,.32,mat(0xe4e2d7,.4));
}
function addRoadMarkings(){
 for(const z of [-180,-120,-60,60,120,180])for(let x=-385;x<390;x+=15)addLine(x,z,5,.16,0xb7b9b4);
 for(const x of [-180,-120,120,180])for(let z=-285;z<290;z+=15)addLine(x,z,.16,5,0xb7b9b4);
}
addRoad(0,0,15,600);addRoad(-150,0,11,600);addRoad(150,0,11,600);
addRoad(0,-150,800,12);addRoad(0,150,800,12);
addRoad(0,-65,620,8);addRoad(0,65,620,8);
addRoad(-75,0,8,590);addRoad(75,0,8,590);
addRoadMarkings();
for(const x of [-9,9,-159,-141,141,159])for(const z of [-270,270])addBox(x,.12,z,1.1,.24,16,trimMat,false);
for(const z of [-290,290])for(let x=-390;x<=390;x+=20)addBox(x,.12,z,13,.24,.35,trimMat,false);

// Irregular abandoned-village blocks. Distances leave clear lanes and a spawn courtyard.
const plots=[
 [-245,-225,26,22,8],[-190,-225,22,28,6],[-105,-225,30,22,10],[5,-225,24,26,7],[105,-225,28,22,9],[215,-225,34,25,11],[300,-220,23,24,6],
 [-255,-175,23,26,7],[-185,-165,31,22,10],[-95,-165,24,28,8],[100,-165,30,24,12],[205,-165,24,25,7],[295,-160,30,24,9],
 [-265,-95,30,22,7],[-185,-95,24,28,8],[-105,-95,33,23,11],[110,-95,30,24,9],[205,-95,28,24,7],[300,-95,31,25,10],
 [-265,95,28,25,8],[-190,100,30,24,11],[-105,100,23,28,7],[105,100,32,24,10],[205,100,23,27,8],[300,100,30,24,12],
 [-255,170,25,24,7],[-175,175,32,24,9],[-95,175,24,25,6],[100,175,30,25,8],[200,175,28,23,10],[290,175,32,26,7],
 [-245,235,26,24,9],[-150,235,30,22,7],[-45,235,25,25,8],[70,235,28,22,6],[180,235,32,25,10],[285,235,24,23,8]
];
plots.forEach((p,i)=>addBuilding(p[0],p[1],p[2],p[3],p[4],i%4,(i%5===0?.025:0)));
// A few raised warehouse blocks and an open checkpoint yard.
addBuilding(-330,20,34,55,13,2);
addBuilding(330,-20,42,48,15,1);
addBuilding(335,210,48,32,12,3);
addLowObstacle(-18,42,4,1.2,.85,0x999b96);
addLowObstacle(23,42,4,1.2,.85,0x999b96);
addLowObstacle(-42,-30,2.5,2.5,.9,0xaaa9a3);
addLowObstacle(-35,-30,2.5,2.5,.9,0xaaa9a3);
addLowObstacle(45,28,5,1.1,.78,0x8e918c);
addLowObstacle(52,28,5,1.1,.78,0x8e918c);
for(let i=0;i<30;i++){
 const x=-360+(i*47)%720,z=-270+((i*83)%540);
 if(Math.abs(x)<60&&Math.abs(z)<55)continue;
 addTree(x,z,.75+(i%4)*.12);
}
for(let z=-240;z<=240;z+=80){addStreetlight(-14,z);addStreetlight(164,z)}
// Scattered rubble and concrete slabs give the ground a readable scale.
for(let i=0;i<38;i++){
 const x=-350+(i*61)%700,z=-250+(i*97)%500;
 if(Math.abs(x)<35&&Math.abs(z)<35)continue;
 const r=addBox(x,.16+(i%3)*.07,z,1.1+(i%4)*.35,.32+(i%3)*.14,1.2+(i%2)*.4,mat(i%2?0xb7b8b3:0x9fa19c));
 r.rotation.y=(i%7)*.23;
}

// Environmental detail pass: fences, utility lines, barriers, dry vegetation and debris.
const fenceMat=mat(0x777a75,.96),rustMat=mat(0x6d6258,.9),concreteMat=mat(0x969892,.98);
function addFence(x,z,length,rotation=0){
 const g=new THREE.Group();g.position.set(x,0,z);g.rotation.y=rotation;scene.add(g);
 for(let i=0;i<=Math.floor(length/2);i++){const p=new THREE.Mesh(new THREE.BoxGeometry(.12,1.35,.12),fenceMat);p.position.set(-length/2+i*2,.675,0);p.castShadow=true;g.add(p)}
 for(const y of [.42,1.08]){const r=new THREE.Mesh(new THREE.BoxGeometry(length,.09,.09),rustMat);r.position.set(0,y,0);r.castShadow=true;g.add(r)}
}
addFence(-285,-35,42);addFence(-285,15,34);addFence(275,35,48,Math.PI/2);addFence(275,105,34,Math.PI/2);
function addConcreteBarrier(x,z,rotation=0){
 const b=new THREE.Mesh(new THREE.BoxGeometry(3.2,.82,.62),concreteMat);b.position.set(x,.41,z);b.rotation.y=rotation;b.castShadow=true;b.receiveShadow=true;scene.add(b);
 const stripe=new THREE.Mesh(new THREE.BoxGeometry(3.22,.13,.64),mat(0xb9b8ae));stripe.position.set(x,.56,z);stripe.rotation.y=rotation;scene.add(stripe);
 solid.push({x,z,w:rotation ? 0.72 : 3.2,d:rotation ? 3.2 : 0.72,h:.82,low:true});
}
[[-26,-8,0],[-22,-8,0],[28,15,Math.PI/2],[32,15,Math.PI/2],[-115,42,0],[118,-42,Math.PI/2]].forEach(p=>addConcreteBarrier(...p));
function addUtilityPole(x,z){
 const pole=new THREE.Mesh(new THREE.CylinderGeometry(.075,.11,7.8,8),rustMat);pole.position.set(x,3.9,z);pole.castShadow=true;scene.add(pole);
 const cross=new THREE.Mesh(new THREE.BoxGeometry(2.2,.12,.14),fenceMat);cross.position.set(x,7.45,z);cross.castShadow=true;scene.add(cross);
 for(const dx of [-.78,0,.78]){const ins=new THREE.Mesh(new THREE.CylinderGeometry(.07,.07,.28,7),concreteMat);ins.position.set(x+dx,7.25,z);scene.add(ins)}
}
[[-300,-250],[-300,0],[-300,250],[300,-250],[300,0],[300,250]].forEach(p=>addUtilityPole(...p));
function addCable(a,b,c){const curve=new THREE.QuadraticBezierCurve3(new THREE.Vector3(...a),new THREE.Vector3((a[0]+b[0])/2,c,(a[2]+b[2])/2),new THREE.Vector3(...b));scene.add(new THREE.Mesh(new THREE.TubeGeometry(curve,24,.018,5,false),rustMat))}
addCable([-300,7.5,-250],[-300,7.5,0],7);addCable([-300,7.5,0],[-300,7.5,250],7);addCable([300,7.5,-250],[300,7.5,0],7);addCable([300,7.5,0],[300,7.5,250],7);
const grassGeo=new THREE.ConeGeometry(.075,.38,4),grassMat=mat(0x858b7c,.98),grass=new THREE.InstancedMesh(grassGeo,grassMat,1250),gd=new THREE.Object3D();
for(let i=0;i<1250;i++){
 const x=-390+((i*73)%780),z=-290+((i*137)%580);
 const road=Math.abs(z)<7||Math.abs(z-65)<5||Math.abs(z+65)<5||Math.abs(z-150)<8||Math.abs(z+150)<8||Math.abs(x)<8||Math.abs(x-75)<5||Math.abs(x+75)<5||Math.abs(x-150)<7||Math.abs(x+150)<7;
 if(road||(Math.abs(x)<42&&Math.abs(z)<42)){gd.position.set(0,-100,0);gd.scale.setScalar(0);gd.updateMatrix();grass.setMatrixAt(i,gd.matrix);continue}
 gd.position.set(x,.16,z);gd.rotation.set(0,(i%11)*.57,0);gd.scale.set(.7+(i%5)*.12,.6+(i%7)*.14,.7+(i%4)*.13);gd.updateMatrix();grass.setMatrixAt(i,gd.matrix)
}
grass.instanceMatrix.needsUpdate=true;grass.receiveShadow=true;scene.add(grass);
const fragGeo=new THREE.BoxGeometry(1,1,1),fragMats=[mat(0xaaa9a2),mat(0x898b85),mat(0xb8b7ae)],frags=fragMats.map(m=>new THREE.InstancedMesh(fragGeo,m,95)),fragCounts=[0,0,0];
for(let i=0;i<285;i++){
 const x=-370+((i*59)%740),z=-275+((i*101)%550);if(Math.abs(x)<48&&Math.abs(z)<48)continue;
 const k=i%3,n=fragCounts[k]++,o=new THREE.Object3D();o.position.set(x,.12+(i%4)*.035,z);o.rotation.set((i%5)*.08,(i%13)*.31,(i%7)*.06);o.scale.set(.25+(i%4)*.14,.16+(i%3)*.08,.22+(i%5)*.11);o.updateMatrix();frags[k].setMatrixAt(n,o.matrix)
}
frags.forEach((m,i)=>{m.count=fragCounts[i];m.instanceMatrix.needsUpdate=true;m.castShadow=true;m.receiveShadow=true;scene.add(m)});

// Complete first-person arm pair: CC0 rigged WRAD ARMS model.
const hands=new THREE.Group();
camera.add(hands);
scene.add(camera);
const viewmodelLoader=new GLTFLoader();
let viewmodel=null,viewmodelBones=null,viewmodelRest=null,knifeSystem=null;
function setRigStatus(message){const el=$('rig-status');if(el)el.textContent=message;}
const outfitPresets={
 field:{sleeve:0x555b58,edge:0x343936,glove:0x272d2b,highlight:0x555d58,stitch:0x959b91},
 olive:{sleeve:0x59604a,edge:0x353c2e,glove:0x30372b,highlight:0x626b53,stitch:0x999c7d},
 urban:{sleeve:0x858783,edge:0x545754,glove:0x414644,highlight:0x777e79,stitch:0xb8bab4}
};
function applyOutfit(name){
 const p=outfitPresets[name]||outfitPresets.field;
 if(viewmodel)viewmodel.traverse(node=>{
  if((node.isSkinnedMesh||node.isMesh)&&node.material){
   node.material.color.setHex(p.sleeve);
   node.material.needsUpdate=true;
  }
 });
 localStorage.setItem('mujin-outfit',name in outfitPresets?name:'field');
}
viewmodelLoader.load(new URL('../assets/arms/wrad-arms.glb',import.meta.url).href,gltf=>{
 viewmodel=gltf.scene;
 setRigStatus('手臂模型已读取，正在检查骨骼…');
 viewmodel.updateMatrixWorld(true);
 let bounds=new THREE.Box3().setFromObject(viewmodel);
 const size=bounds.getSize(new THREE.Vector3());
 if(bounds.isEmpty()||!Number.isFinite(size.x)||size.x<0.1){
  console.error('First-person arm asset has invalid bounds.');
  return;
 }
 const scale=0.84/size.x;
 viewmodel.scale.setScalar(scale);
 viewmodel.updateMatrixWorld(true);
 bounds=new THREE.Box3().setFromObject(viewmodel);
 const center=bounds.getCenter(new THREE.Vector3());
 // Keep the viewpoint at eye height; place the complete arm model lower and nearer the camera so it cannot sit in front of the player's sightline.
 viewmodel.position.set(-center.x,-0.30-bounds.min.y,-0.48-center.z);
 viewmodel.traverse(node=>{
  if(node.isSkinnedMesh||node.isMesh){
   node.frustumCulled=false;node.castShadow=true;node.receiveShadow=true;
   const mats=Array.isArray(node.material)?node.material:[node.material];
   for(const material of mats){if(material){material.side=THREE.DoubleSide;material.depthTest=true;material.depthWrite=true;material.needsUpdate=true}}
  }
 });
 hands.add(viewmodel);
 const bone=name=>viewmodel.getObjectByName(name);
 const rightWrist=bone('wrist.r');
 const rightSocket=bone('socket.r')||rightWrist;
 const foundBones=Object.values({leftShoulder:bone('shoulder.l'),leftUpper:bone('bicep.l'),leftForearm:bone('forearm.l'),leftWrist:bone('wrist.l'),rightShoulder:bone('shoulder.r'),rightUpper:bone('bicep.r'),rightForearm:bone('forearm.r'),rightWrist}).filter(Boolean).length;
 if(!rightSocket){console.error('Rig has no right-hand socket or wrist; knife mount unavailable.');setRigStatus(`手臂已加载 · 骨骼 ${foundBones}/8 · 右手挂点缺失`)}
 viewmodelBones={
  leftShoulder:bone('shoulder.l'),leftUpper:bone('bicep.l'),leftForearm:bone('forearm.l'),
  leftTwist0:bone('forearm.Twist0.l'),leftTwist1:bone('forearm.Twist1.l'),leftWrist:bone('wrist.l'),
  rightShoulder:bone('shoulder.r'),rightUpper:bone('bicep.r'),rightForearm:bone('forearm.r'),
  rightTwist0:bone('forearm.Twist0.r'),rightTwist1:bone('forearm.Twist1.r'),rightWrist:bone('wrist.r')
 };
 viewmodelRest={};
 for(const [key,value] of Object.entries(viewmodelBones))if(value)viewmodelRest[key]=value.quaternion.clone();
 if(rightSocket){knifeSystem=createKnifeSystem(rightSocket,toast);setRigStatus(`手臂已加载 · 骨骼 ${foundBones}/8 · 刀具系统就绪`)}
 applyOutfit(localStorage.getItem('mujin-outfit')||'field');
 console.info('Complete rigged first-person arms loaded',{width:size.x,height:size.y,depth:size.z,scale});
},undefined,error=>{console.error('First-person arms GLB failed to load.',error);setRigStatus('手臂模型加载失败 · 请刷新页面或检查网络')});
$('characterSkin').value=localStorage.getItem('mujin-outfit')||'field';
$('characterSkin').addEventListener('change',()=>applyOutfit($('characterSkin').value));

let yaw=0,pitch=0,started=false,locked=false,paused=false,elapsed=0,movePhase=0,stamina=100,jumpY=0,jumpV=0,stanceY=0,climbTimer=0,toastTimer;
const keys={},touch={x:0,y:0,prone:false,crouch:false,jump:false,sprint:false};
const clock=new THREE.Clock();
function toast(t){$('toast').textContent=t;$('toast').style.opacity=1;clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').style.opacity=0,1600)}
function updateStamina(){$('staminaText').textContent=Math.round(stamina);$('staminaFill').style.width=stamina+'%'}
function openGamePanel(type){
 document.exitPointerLock?.();
 const panels={
  inventory:{title:'背包',body:'背包界面入口已建立。物品栏、容量、整理和物品详情将在物品系统接入后启用。'},
  map:{title:'地图',body:'当前区域：废弃村庄训练区。完整地图、标记和撤离点导航尚未接入。'},
  pause:{title:'已暂停',body:'训练已暂停。返回游戏即可继续当前动作和计时。'}
 };
 const data=panels[type]||panels.pause;
 $('gamePanelTitle').textContent=data.title;$('gamePanelBody').textContent=data.body;
 $('gamePanel').classList.remove('hidden');paused=true;
}
function closeGamePanel(){$('gamePanel').classList.add('hidden');paused=false}
function performUtilityAction(action){
 if(action==='interact'){toast('附近暂无可交互设施');return}
 if(action==='knifeAttack'){if(knifeSystem)knifeSystem.attack();else toast('刀具未就绪：请查看手臂状态');return}
 if(action==='knifeInspect'){if(knifeSystem)knifeSystem.inspect();else toast('刀具未就绪：请查看手臂状态');return}
 if(action==='knifeSwitch'){if(knifeSystem)knifeSystem.toggleEquip();else toast('刀具未就绪：请查看手臂状态');return}
 if(action==='inventory'||action==='map'||action==='pause')openGamePanel(action);
}
$('closeGamePanel').addEventListener('click',closeGamePanel);
$('resumeGame').addEventListener('click',closeGamePanel);
function start(){started=true;$('start-screen').classList.add('hidden');if(matchMedia('(pointer:fine)').matches)renderer.domElement.requestPointerLock?.();toast('第一人称训练开始')}
$('startButton').addEventListener('click',start);
document.addEventListener('pointerlockchange',()=>locked=document.pointerLockElement===renderer.domElement);
document.addEventListener('mousemove',e=>{if(!locked)return;yaw-=e.movementX*.0022;pitch=THREE.MathUtils.clamp(pitch-e.movementY*.0022,-1.25,1.25)});
document.addEventListener('keydown',e=>{
 keys[e.code]=true;
 if(['Space','ArrowUp','ArrowDown','Tab','Escape'].includes(e.code))e.preventDefault();
 if(e.repeat)return;
 if(e.code==='KeyF')performUtilityAction('interact');
 if(e.code==='KeyV')performUtilityAction('knifeInspect');
 if(e.code==='KeyG')performUtilityAction('knifeSwitch');
 if(e.code==='Tab')performUtilityAction('inventory');
 if(e.code==='KeyM')performUtilityAction('map');
 if(e.code==='Escape'){if(paused)closeGamePanel();else performUtilityAction('pause')}
});
document.addEventListener('keyup',e=>keys[e.code]=false);

// Right-side touch look. The movement stick and action controls retain independent pointer IDs.
let lookPointer=null,lastLookX=0,lastLookY=0;
renderer.domElement.addEventListener('pointerdown',e=>{
 if(editing)return;
 if(e.pointerType==='touch'&&e.clientX>innerWidth*.38&&!e.target.closest('#actions,#utility-actions,#gear,#settings,#confirmExit')){
  lookPointer=e.pointerId;lastLookX=e.clientX;lastLookY=e.clientY;renderer.domElement.setPointerCapture(e.pointerId);
 }else if(e.pointerType==='mouse'&&e.button===0&&started&&locked&&!paused){knifeSystem?.attack()}
 else if(e.pointerType==='mouse'&&started&&!locked&&!e.target.closest('button'))renderer.domElement.requestPointerLock?.();
});
renderer.domElement.addEventListener('pointermove',e=>{
 if(e.pointerId!==lookPointer)return;
 const sens=Number(localStorage.getItem('mujin-sens')||100)/100;
 yaw-=(e.clientX-lastLookX)*.0065*sens;
 pitch=THREE.MathUtils.clamp(pitch-(e.clientY-lastLookY)*.0065*sens,-1.25,1.25);
 lastLookX=e.clientX;lastLookY=e.clientY;
});
function endLook(e){if(e.pointerId===lookPointer)lookPointer=null}
renderer.domElement.addEventListener('pointerup',endLook);renderer.domElement.addEventListener('pointercancel',endLook);

// Analog mobile stick: a short forward push walks; a deep forward push sprints.
const zone=$('stick-zone'),knob=$('stick-knob');let stickId=null,stickCenter={x:0,y:0};
zone.addEventListener('pointerdown',e=>{
 if(editing){beginButtonDrag(e,zone);return}
 stickId=e.pointerId;
 const r=$('stick-base').getBoundingClientRect();
 stickCenter={x:r.left+r.width/2,y:r.top+r.height/2};
 zone.setPointerCapture(e.pointerId);moveStick(e);
});
zone.addEventListener('pointermove',e=>{if(e.pointerId===stickId)moveStick(e)});
function moveStick(e){
 const dx=e.clientX-stickCenter.x,dy=e.clientY-stickCenter.y,len=Math.hypot(dx,dy),max=47,k=Math.min(1,max/(len||1));
 touch.x=dx*k/max;touch.y=-dy*k/max;
 knob.style.transform='translate('+dx*k+'px,'+dy*k+'px)';
}
function releaseStick(e){if(e.pointerId!==stickId)return;stickId=null;touch.x=touch.y=0;knob.style.transform='translate(0,0)'}
zone.addEventListener('pointerup',e=>{if(editing){endButtonDrag(e,zone);return}releaseStick(e)});
zone.addEventListener('pointercancel',e=>{if(editing){endButtonDrag(e,zone);return}releaseStick(e)});

// Movement states are held; contextual controls are one-tap actions.
document.querySelectorAll('#actions button,#utility-actions button').forEach(btn=>{
 const action=btn.dataset.action;
 const held=action==='jump'||action==='sprint';
 btn.addEventListener('pointerdown',e=>{
  if(editing){beginButtonDrag(e,btn);return}
  e.preventDefault();btn.setPointerCapture(e.pointerId);
  if(action==='crouch'||action==='prone'){
   const next=!touch[action],other=action==='crouch'?'prone':'crouch';
   touch[action]=next;
   if(next)touch[other]=false;
   btn.classList.toggle('active',next);
   document.querySelector('#actions [data-action="'+other+'"]')?.classList.toggle('active',touch[other]);
  }else if(held){touch[action]=true;btn.classList.add('active')}
  else performUtilityAction(action);
 });
 const off=()=>{if(held){touch[action]=false;btn.classList.remove('active')}};
 btn.addEventListener('pointerup',e=>{if(editing){endButtonDrag(e,btn);return}off()});
 btn.addEventListener('pointercancel',off);btn.addEventListener('lostpointercapture',off);
});

// Editable mobile key layout: changes remain drafts until Save is pressed.
let editing=false,dirty=false,drag=null;
const actionButtons=[...document.querySelectorAll('#actions button,#utility-actions button'),zone];
const controlKey=b=>b===zone?'stick':b.dataset.action;
function readLayout(){try{return JSON.parse(localStorage.getItem('mujin-layout')||'{}')}catch{return {}}}
function applySavedLayout(){
 const layout=readLayout();
 for(const b of actionButtons){
  b.style.position='';b.style.left='';b.style.top='';b.style.right='';b.style.bottom='';
  const p=layout[controlKey(b)];
  if(p){
   b.style.left=(p.x!==undefined?(p.x*innerWidth)+'px':(typeof p.left==='number'?p.left+'px':p.left));
   b.style.top=(p.y!==undefined?(p.y*innerHeight)+'px':(typeof p.top==='number'?p.top+'px':p.top));
   b.style.right='auto';b.style.bottom='auto';b.style.position='fixed';
  }
 }
 const size=Number(localStorage.getItem('mujin-size')||64),opacity=Number(localStorage.getItem('mujin-opacity')||78),stickSize=Number(localStorage.getItem('mujin-stick-size')||154);
 actionButtons.forEach(b=>{
  if(b===zone){b.style.width=stickSize+'px';b.style.height=stickSize+'px'}
  else{b.style.width=size+'px';b.style.height=size+'px'}
  b.style.opacity=opacity/100;
 });
}
let draft={};
function beginEdit(){
 editing=true;dirty=false;
 draft={layout:readLayout(),size:Number(localStorage.getItem('mujin-size')||64),opacity:Number(localStorage.getItem('mujin-opacity')||78),stickSize:Number(localStorage.getItem('mujin-stick-size')||154)};
 $('settings').classList.remove('hidden');$('editorHint').textContent='拖动摇杆或按钮调整位置；改完点击保存';
 $('buttonSize').value=draft.size;$('opacity').value=draft.opacity;$('stickSize').value=draft.stickSize;
 actionButtons.forEach(b=>b.classList.add('editing'));
}
function previewDraft(){
 actionButtons.forEach(b=>{
  if(b===zone){b.style.width=draft.stickSize+'px';b.style.height=draft.stickSize+'px'}
  else{b.style.width=draft.size+'px';b.style.height=draft.size+'px'}
  b.style.opacity=draft.opacity/100;
 });dirty=true;
}
function beginButtonDrag(e,btn){drag={btn,id:e.pointerId,x:e.clientX,y:e.clientY,left:btn.getBoundingClientRect().left,top:btn.getBoundingClientRect().top};btn.setPointerCapture(e.pointerId)}
function endButtonDrag(e,btn){if(drag&&drag.btn===btn&&drag.id===e.pointerId)drag=null}
document.addEventListener('pointermove',e=>{
 if(!editing||!drag||drag.id!==e.pointerId)return;
 const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
 if(Math.hypot(dx,dy)>3){
  const left=THREE.MathUtils.clamp(drag.left+dx,4,innerWidth-drag.btn.getBoundingClientRect().width-4);
  const top=THREE.MathUtils.clamp(drag.top+dy,60,innerHeight-drag.btn.getBoundingClientRect().height-4);
  drag.btn.style.position='fixed';drag.btn.style.left=left+'px';drag.btn.style.top=top+'px';
  drag.btn.style.right='auto';drag.btn.style.bottom='auto';
  draft.layout[controlKey(drag.btn)]={x:left/innerWidth,y:top/innerHeight};dirty=true;
 }
});
$('buttonSize').addEventListener('input',()=>{draft.size=Number($('buttonSize').value);previewDraft()});
$('opacity').addEventListener('input',()=>{draft.opacity=Number($('opacity').value);previewDraft()});
$('stickSize').addEventListener('input',()=>{draft.stickSize=Number($('stickSize').value);previewDraft()});
$('sensitivity').value=localStorage.getItem('mujin-sens')||100;
$('sensitivity').addEventListener('input',()=>localStorage.setItem('mujin-sens',$('sensitivity').value));
$('gear').addEventListener('click',beginEdit);
$('saveKeys').addEventListener('click',()=>{
 localStorage.setItem('mujin-layout',JSON.stringify(draft.layout));
 localStorage.setItem('mujin-size',String(draft.size));
 localStorage.setItem('mujin-opacity',String(draft.opacity));
 localStorage.setItem('mujin-stick-size',String(draft.stickSize));
 applySavedLayout();
 dirty=false;editing=false;$('settings').classList.add('hidden');
 actionButtons.forEach(b=>b.classList.remove('editing'));toast('新键位已保存');
});
$('exitEditor').addEventListener('click',()=>{if(dirty)$('confirmExit').classList.remove('hidden');else closeEditor(false)});
$('saveExit').addEventListener('click',()=>$('saveKeys').click());
$('discardExit').addEventListener('click',()=>{applySavedLayout();closeEditor(true)});
$('cancelExit').addEventListener('click',()=>$('confirmExit').classList.add('hidden'));
function closeEditor(discard){
 $('confirmExit').classList.add('hidden');$('settings').classList.add('hidden');
 editing=false;dirty=false;drag=null;actionButtons.forEach(b=>b.classList.remove('editing'));
 if(discard)toast('未保存的键位修改已放弃');
}
$('resetKeys').addEventListener('click',()=>{
 draft.layout={};draft.size=64;draft.opacity=78;draft.stickSize=154;
 $('buttonSize').value=64;$('opacity').value=78;$('stickSize').value=154;
 actionButtons.forEach(b=>{b.style.position='';b.style.left='';b.style.top='';b.style.right='';b.style.bottom=''});
 previewDraft();
});
applySavedLayout();

function isBlocked(x,z){
 for(const c of solid){
  if(jumpY>c.h+.18)continue;
  if(x>c.x-c.w/2-.36&&x<c.x+c.w/2+.36&&z>c.z-c.d/2-.36&&z<c.z+c.d/2+.36)return true;
 }
 return false;
}
function lowObstacleAhead(){
 const fx=-Math.sin(yaw),fz=-Math.cos(yaw);
 const px=camera.position.x+fx*.72,pz=camera.position.z+fz*.72;
 return solid.some(c=>c.low&&c.h<=1.05&&Math.abs(px-c.x)<c.w/2+.68&&Math.abs(pz-c.z)<c.d/2+.68);
}
let lastJump=false;
let modeText='待机';
function update(dt){
 if(!started||paused||editing)return;
 const f=(keys.KeyW||keys.ArrowUp?1:0)-(keys.KeyS||keys.ArrowDown?1:0)+touch.y;
 const s=(keys.KeyD||keys.ArrowRight?1:0)-(keys.KeyA||keys.ArrowLeft?1:0)+touch.x;
 const mag=Math.min(1,Math.hypot(f,s));
 const moving=mag>.08,prone=!!(keys.KeyZ||touch.prone),crouch=!!(keys.KeyC||touch.crouch);
 const keyboardRun=!!(keys.ShiftLeft||keys.ShiftRight);
 const wantsRun=(touch.y>=.58||keyboardRun||touch.sprint)&&f>.05&&!prone&&!crouch&&stamina>0;
 const run=wantsRun&&moving;
 const speed=prone?.5:crouch?.95:run?5.4:moving?2.0:0;
 if(run)stamina=Math.max(0,stamina-4*dt);
 else if(!moving)stamina=Math.min(100,stamina+5*dt);

 const jumpPressed=!!(keys.Space||touch.jump);
 if(jumpPressed&&!lastJump&&jumpY===0&&!prone){
  if(stamina<5)toast('体力不足，无法跳跃');
  else{
   stamina=Math.max(0,stamina-5);
   if(lowObstacleAhead()){
    jumpV=6.6;climbTimer=.68;toast('攀爬');
   }else{
    jumpV=5.4;climbTimer=0;toast('跳跃');
   }
  }
 }
 lastJump=jumpPressed;
 jumpV-=14*dt;
 jumpY=Math.max(0,jumpY+jumpV*dt);
 if(jumpY===0){jumpV=0;climbTimer=0}

 const dir=new THREE.Vector3(s,0,-f);
 if(dir.lengthSq()>1)dir.normalize();
 dir.applyAxisAngle(new THREE.Vector3(0,1,0),yaw);
 const step=dir.multiplyScalar(speed*dt);
 const climbing=climbTimer>0&&jumpY>.78;
 if(climbing){
  const forward=new THREE.Vector3(-Math.sin(yaw),0,-Math.cos(yaw));
  step.addScaledVector(forward,3.05*dt);
 }
 const nx=camera.position.x+step.x,nz=camera.position.z+step.z;
 if(!isBlocked(nx,nz)){camera.position.x=nx;camera.position.z=nz}
 else{
  if(!isBlocked(nx,camera.position.z))camera.position.x=nx;
  if(!isBlocked(camera.position.x,nz))camera.position.z=nz;
 }
 if(climbTimer>0)climbTimer=Math.max(0,climbTimer-dt);
 camera.position.x=THREE.MathUtils.clamp(camera.position.x,-394,394);
 camera.position.z=THREE.MathUtils.clamp(camera.position.z,-294,294);

 const targetStance=prone?-.92:crouch?-.46:0;
 stanceY=THREE.MathUtils.damp(stanceY,targetStance,12,dt);
 camera.position.y=1.68+stanceY+jumpY;
 camera.rotation.order='YXZ';camera.rotation.y=yaw;camera.rotation.x=pitch;
 const heading=((THREE.MathUtils.radToDeg(yaw)%360)+360)%360;
 if($('heading'))$('heading').textContent=String(Math.round(heading)).padStart(3,'0')+'°';
 movePhase+=dt*(run?13:moving?7:2);
 const cycle=moving?Math.sin(movePhase):0;
 const swing=moving?cycle*(run?.48:.27):Math.sin(elapsed*1.6)*.018;
 const bob=moving?Math.abs(Math.sin(movePhase*2))*(run?.035:.016):Math.sin(elapsed*1.5)*.009;
 const airborne=jumpY>.08;
 const climbingPose=climbTimer>0&&jumpY>.35;
 if(viewmodelBones&&viewmodelRest){
  const axisX=new THREE.Vector3(1,0,0),axisZ=new THREE.Vector3(0,0,1);
  const rotate=(key,amount,axis=axisX)=>{
   const bone=viewmodelBones[key],rest=viewmodelRest[key];
   if(bone&&rest)bone.quaternion.copy(rest).multiply(new THREE.Quaternion().setFromAxisAngle(axis,amount));
  };
  const phase=movePhase;
  const gait=moving?Math.sin(phase):0;
  const gaitRun=run?1:.66;
  const idle=Math.sin(elapsed*1.25);
  const raise=climbingPose?.48:airborne?.24:prone?-.18:crouch?.10:0;
  const action=knifeSystem?.getAnimationState?.()||{attack:0,inspect:0};
  const attackWeight=Math.sin(action.attack*Math.PI);
  const inspectWeight=Math.sin(action.inspect*Math.PI);

  // Opposing shoulder/elbow cycles: the left arm swings freely while the
  // knife arm is deliberately damped so the blade remains readable in view.
  rotate('leftShoulder',-gait*.24*gaitRun+raise*.34+idle*.012,axisX);
  rotate('rightShoulder',gait*.17*gaitRun+raise*.28+idle*.009,axisX);
  rotate('leftUpper',gait*.34*gaitRun+idle*.018,axisZ);
  rotate('rightUpper',-gait*.18*gaitRun-idle*.012,axisZ);
  rotate('leftForearm',Math.cos(phase)*.13*(moving?gaitRun:0)+raise*.12,axisX);
  rotate('rightForearm',Math.cos(phase+.35)*.075*(moving?gaitRun:0)+raise*.10,axisX);
  rotate('leftTwist0',gait*.045*gaitRun,axisX);
  rotate('leftTwist1',gait*.035*gaitRun,axisX);
  rotate('rightTwist0',-gait*.025*gaitRun,axisX);
  rotate('rightTwist1',-gait*.02*gaitRun,axisX);
  rotate('leftWrist',gait*.055*gaitRun+idle*.012,axisZ);
  rotate('rightWrist',-gait*.035*gaitRun,axisZ);

  // Match the arm pose to the knife's attack and inspection timelines.
  rotate('rightShoulder',-attackWeight*.13-inspectWeight*.18,axisX);
  rotate('rightUpper',-attackWeight*.28+inspectWeight*.22,axisZ);
  rotate('rightForearm',attackWeight*.48-inspectWeight*.30,axisX);
  rotate('rightWrist',attackWeight*.16-inspectWeight*.32,axisZ);
  rotate('leftShoulder',-inspectWeight*.08,axisX);
  rotate('leftUpper',inspectWeight*.10,axisZ);
 }
 // Raise the first-person arms into the lower camera frustum; the previous
 // wrist anchor sat below the visible screen edge at the normal camera FOV.
hands.position.y=.02+stanceY*.3+bob+(climbingPose?.025:0);
 hands.position.x=moving?Math.sin(movePhase)*.014:0;
 hands.rotation.z=moving?Math.sin(movePhase)*.014:Math.sin(elapsed)*.003;
 knifeSystem?.update(dt,{moving,run,airborne,climbing:climbingPose});
 updateStamina();
 elapsed+=dt;
 const left=Math.max(0,900-elapsed);
 $('clock').textContent=String(Math.floor(left/60)).padStart(2,'0')+':'+String(Math.floor(left%60)).padStart(2,'0');
 modeText=climbingPose?'攀爬':airborne?'跳跃':prone?'趴姿':crouch?'蹲姿':run?'跑步':moving?'走路':'待机';
 if($('movementMode'))$('movementMode').textContent=modeText;
}
function animate(){
 requestAnimationFrame(animate);
 const dt=Math.min(clock.getDelta(),.05);
 update(dt);renderer.render(scene,camera);
}
animate();
setTimeout(()=>{
 loading.classList.add('hidden');hud.classList.remove('hidden');
 if(matchMedia('(pointer:coarse)').matches){
  started=true;$('start-screen').classList.add('hidden');
  toast('轻推摇杆走路 · 大幅前推跑步 · 右侧滑动观察');
 }else toast('点击进入训练场 · WASD 移动 · Shift 冲刺');
},650);
addEventListener('resize',()=>{
 camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();
 renderer.setSize(innerWidth,innerHeight);renderer.setPixelRatio(Math.min(devicePixelRatio,1.35));
 if(!editing)applySavedLayout();
});
