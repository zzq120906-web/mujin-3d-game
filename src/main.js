import * as THREE from 'three';
import './style.css';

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

// First-person character: procedural two-arm rig with shoulder, elbow and wrist joints.
const hands=new THREE.Group();camera.add(hands);scene.add(camera);
const sleeveMat=mat(0x555b58,.92),sleeveEdge=mat(0x343936),gloveMat=mat(0x272d2b,.86),gloveHighlight=mat(0x555d58,.7),stitchMat=mat(0x959b91);
const outfitPresets={
 field:{sleeve:0x555b58,edge:0x343936,glove:0x272d2b,highlight:0x555d58,stitch:0x959b91},
 olive:{sleeve:0x59604a,edge:0x353c2e,glove:0x30372b,highlight:0x626b53,stitch:0x999c7d},
 urban:{sleeve:0x858783,edge:0x545754,glove:0x414644,highlight:0x777e79,stitch:0xb8bab4}
};
function applyOutfit(name){
 const p=outfitPresets[name]||outfitPresets.field;
 sleeveMat.color.setHex(p.sleeve);sleeveEdge.color.setHex(p.edge);
 gloveMat.color.setHex(p.glove);gloveHighlight.color.setHex(p.highlight);stitchMat.color.setHex(p.stitch);
 localStorage.setItem('mujin-outfit',name in outfitPresets?name:'field');
}
function makeFinger(parent,x,y,z,len=.105,angle=0){
 const finger=new THREE.Mesh(new THREE.CapsuleGeometry(.018,len*.45,3,7),gloveMat);
 finger.position.set(x,y,z);finger.rotation.x=angle;finger.castShadow=true;parent.add(finger);
 const knuckle=new THREE.Mesh(new THREE.SphereGeometry(.021,7,6),gloveHighlight);
 knuckle.position.set(x,y+.012,z-.025);parent.add(knuckle);
}
const armRigs=[];
for(const side of [-1,1]){
 const shoulder=new THREE.Group();shoulder.position.set(side*.34,-.29,-.53);hands.add(shoulder);
 const upper=new THREE.Mesh(new THREE.CylinderGeometry(.085,.105,.34,10),sleeveMat);
 upper.position.set(0,-.17,.025);upper.rotation.x=-.12;upper.castShadow=true;shoulder.add(upper);
 const upperSeam=new THREE.Mesh(new THREE.BoxGeometry(.012,.22,.012),stitchMat);
 upperSeam.position.set(side*.072,-.17,-.01);shoulder.add(upperSeam);
 const elbow=new THREE.Group();elbow.position.set(0,-.34,.005);shoulder.add(elbow);
 const forearm=new THREE.Mesh(new THREE.CylinderGeometry(.073,.088,.34,10),sleeveMat);
 forearm.position.set(0,-.17,-.015);forearm.rotation.x=-.1;forearm.castShadow=true;elbow.add(forearm);
 const cuff=new THREE.Mesh(new THREE.CylinderGeometry(.084,.088,.075,10),sleeveEdge);
 cuff.position.set(0,-.335,-.035);cuff.castShadow=true;elbow.add(cuff);
 const cuffLine=new THREE.Mesh(new THREE.CylinderGeometry(.086,.086,.014,10),stitchMat);
 cuffLine.position.set(0,-.337,-.035);elbow.add(cuffLine);
 const wrist=new THREE.Group();wrist.position.set(0,-.37,-.055);elbow.add(wrist);
 const palm=new THREE.Mesh(new THREE.BoxGeometry(.145,.105,.18),gloveMat);
 palm.position.set(0,-.045,-.065);palm.rotation.x=-.12;palm.castShadow=true;wrist.add(palm);
 const backplate=new THREE.Mesh(new THREE.BoxGeometry(.105,.018,.105),gloveHighlight);
 backplate.position.set(0,.012,-.07);wrist.add(backplate);
 for(let f=0;f<4;f++)makeFinger(wrist,(f-1.5)*.032,-.075,-.16,.105,-.12);
 const thumb=new THREE.Mesh(new THREE.CapsuleGeometry(.021,.075,3,7),gloveMat);
 thumb.position.set(side*.095,-.055,-.075);thumb.rotation.z=side*-.72;thumb.rotation.x=-.35;wrist.add(thumb);
 const seam=new THREE.Mesh(new THREE.BoxGeometry(.012,.012,.2),stitchMat);
 seam.position.set(side*.055,.015,.015);wrist.add(seam);
 armRigs.push({shoulder,elbow,wrist,side});
}
applyOutfit(localStorage.getItem('mujin-outfit')||'field');
$('characterSkin').value=localStorage.getItem('mujin-outfit')||'field';
$('characterSkin').addEventListener('change',()=>applyOutfit($('characterSkin').value));

let yaw=0,pitch=0,started=false,locked=false,elapsed=0,movePhase=0,stamina=100,jumpY=0,jumpV=0,stanceY=0,toastTimer;
const keys={},touch={x:0,y:0,prone:false,crouch:false,jump:false,vault:false};
const clock=new THREE.Clock();
function toast(t){$('toast').textContent=t;$('toast').style.opacity=1;clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').style.opacity=0,1600)}
function updateStamina(){$('staminaText').textContent=Math.round(stamina);$('staminaFill').style.width=stamina+'%'}
function start(){started=true;$('start-screen').classList.add('hidden');if(matchMedia('(pointer:fine)').matches)renderer.domElement.requestPointerLock?.();toast('第一人称训练开始')}
$('startButton').addEventListener('click',start);
document.addEventListener('pointerlockchange',()=>locked=document.pointerLockElement===renderer.domElement);
document.addEventListener('mousemove',e=>{if(!locked)return;yaw-=e.movementX*.0022;pitch=THREE.MathUtils.clamp(pitch-e.movementY*.0022,-1.25,1.25)});
document.addEventListener('keydown',e=>{keys[e.code]=true;if(['Space','ArrowUp','ArrowDown'].includes(e.code))e.preventDefault()});
document.addEventListener('keyup',e=>keys[e.code]=false);

// Right-side touch look. The movement stick and action controls retain independent pointer IDs.
let lookPointer=null,lastLookX=0,lastLookY=0;
renderer.domElement.addEventListener('pointerdown',e=>{
 if(e.pointerType==='touch'&&e.clientX>innerWidth*.38&&!e.target.closest('#actions,#gear,#settings,#confirmExit')){
  lookPointer=e.pointerId;lastLookX=e.clientX;lastLookY=e.clientY;renderer.domElement.setPointerCapture(e.pointerId);
 }else if(e.pointerType==='mouse'&&started&&!locked&&!e.target.closest('button'))renderer.domElement.requestPointerLock?.();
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
 if(editing)return;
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
zone.addEventListener('pointerup',releaseStick);zone.addEventListener('pointercancel',releaseStick);

// Action controls are hold-based; vault only clears a low obstacle when one is actually in front.
document.querySelectorAll('#actions button').forEach(btn=>{
 const action=btn.dataset.action;
 btn.addEventListener('pointerdown',e=>{
  if(editing){beginButtonDrag(e,btn);return}
  e.preventDefault();btn.setPointerCapture(e.pointerId);touch[action]=true;btn.classList.add('active');
 });
 const off=()=>{touch[action]=false;btn.classList.remove('active')};
 btn.addEventListener('pointerup',e=>{if(editing){endButtonDrag(e,btn);return}off()});
 btn.addEventListener('pointercancel',off);btn.addEventListener('lostpointercapture',off);
});

// Editable mobile key layout: changes remain drafts until Save is pressed.
let editing=false,dirty=false,drag=null;
const actionButtons=[...document.querySelectorAll('#actions button')];
function readLayout(){try{return JSON.parse(localStorage.getItem('mujin-layout')||'{}')}catch{return {}}}
function applySavedLayout(){
 const layout=readLayout();
 for(const b of actionButtons){
  b.style.position='';b.style.left='';b.style.top='';b.style.right='';b.style.bottom='';
  const p=layout[b.dataset.action];
  if(p){b.style.left=p.left;b.style.top=p.top;b.style.right='auto';b.style.bottom='auto';b.style.position='fixed'}
 }
 const size=Number(localStorage.getItem('mujin-size')||64),opacity=Number(localStorage.getItem('mujin-opacity')||78);
 actionButtons.forEach(b=>{b.style.width=size+'px';b.style.height=size+'px';b.style.opacity=opacity/100});
}
let draft={};
function beginEdit(){
 editing=true;dirty=false;
 draft={layout:readLayout(),size:Number(localStorage.getItem('mujin-size')||64),opacity:Number(localStorage.getItem('mujin-opacity')||78)};
 $('settings').classList.remove('hidden');$('editorHint').textContent='拖动按钮调整位置；调整完成后点击保存';
 $('buttonSize').value=draft.size;$('opacity').value=draft.opacity;
 actionButtons.forEach(b=>b.classList.add('editing'));
}
function previewDraft(){actionButtons.forEach(b=>{b.style.width=draft.size+'px';b.style.height=draft.size+'px';b.style.opacity=draft.opacity/100});dirty=true}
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
  draft.layout[drag.btn.dataset.action]={left:left+'px',top:top+'px'};dirty=true;
 }
});
$('buttonSize').addEventListener('input',()=>{draft.size=Number($('buttonSize').value);previewDraft()});
$('opacity').addEventListener('input',()=>{draft.opacity=Number($('opacity').value);previewDraft()});
$('sensitivity').value=localStorage.getItem('mujin-sens')||100;
$('sensitivity').addEventListener('input',()=>localStorage.setItem('mujin-sens',$('sensitivity').value));
$('gear').addEventListener('click',beginEdit);
$('saveKeys').addEventListener('click',()=>{
 localStorage.setItem('mujin-layout',JSON.stringify(draft.layout));
 localStorage.setItem('mujin-size',String(draft.size));
 localStorage.setItem('mujin-opacity',String(draft.opacity));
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
 draft.layout={};draft.size=64;draft.opacity=78;
 $('buttonSize').value=64;$('opacity').value=78;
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
 const px=camera.position.x+fx*1.05,pz=camera.position.z+fz*1.05;
 return solid.some(c=>c.low&&Math.abs(px-c.x)<c.w/2+.55&&Math.abs(pz-c.z)<c.d/2+.55);
}
let lastJump=false,lastVault=false;
let modeText='待机';
function update(dt){
 if(!started)return;
 const f=(keys.KeyW||keys.ArrowUp?1:0)-(keys.KeyS||keys.ArrowDown?1:0)+touch.y;
 const s=(keys.KeyD||keys.ArrowRight?1:0)-(keys.KeyA||keys.ArrowLeft?1:0)+touch.x;
 const mag=Math.min(1,Math.hypot(f,s));
 const moving=mag>.08,prone=!!(keys.KeyZ||touch.prone),crouch=!!(keys.KeyC||touch.crouch);
 const keyboardRun=!!(keys.ShiftLeft||keys.ShiftRight);
 const wantsRun=(touch.y>=.58||keyboardRun)&&f>.05&&!prone&&!crouch&&stamina>0;
 const run=wantsRun&&moving;
 const speed=prone?.55:crouch?1.05:run?5.4:moving?2.0:0;
 if(run)stamina=Math.max(0,stamina-4*dt);else if(!moving)stamina=Math.min(100,stamina+5*dt);
 updateStamina();
 const dir=new THREE.Vector3(s,0,-f);
 if(dir.lengthSq()>1)dir.normalize();
 dir.applyAxisAngle(new THREE.Vector3(0,1,0),yaw);
 const nx=camera.position.x+dir.x*speed*dt,nz=camera.position.z+dir.z*speed*dt;
 if(!isBlocked(nx,nz)){camera.position.x=nx;camera.position.z=nz}
 else{
  if(!isBlocked(nx,camera.position.z))camera.position.x=nx;
  if(!isBlocked(camera.position.x,nz))camera.position.z=nz;
 }
 camera.position.x=THREE.MathUtils.clamp(camera.position.x,-394,394);
 camera.position.z=THREE.MathUtils.clamp(camera.position.z,-294,294);
 const jumpPressed=!!(keys.Space||touch.jump),vaultPressed=!!(touch.vault||keys.KeyE);
 if(jumpPressed&&!lastJump&&jumpY===0&&!prone){jumpV=5.4}
 if(vaultPressed&&!lastVault&&jumpY===0&&!prone){
  if(lowObstacleAhead())jumpV=7.1;
  else toast('前方没有可翻越的低障碍');
 }
 lastJump=jumpPressed;lastVault=vaultPressed;
 jumpV-=14*dt;jumpY=Math.max(0,jumpY+jumpV*dt);if(jumpY===0)jumpV=0;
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
 armRigs.forEach((arm,i)=>{
  const sign=i===0?1:-1;
  const counter=i===0?1:-1;
  const raise=airborne?.42:prone?-.16:crouch?.08:0;
  arm.shoulder.rotation.x=counter*swing+raise+Math.sin(elapsed*1.4)*.012;
  arm.shoulder.rotation.y=sign*(moving?Math.sin(movePhase+.4)*.045:0);
  arm.shoulder.rotation.z=sign*(.09+(run?.055:0)+(airborne?.08:0));
  arm.elbow.rotation.x=-.18+(run?.16:0)+(airborne?-.2:0)+(prone?.12:0)+Math.max(0,cycle)*.08;
  arm.elbow.rotation.z=-sign*.035;
  arm.wrist.rotation.x=-.08+(moving?Math.cos(movePhase)*.045:0)+(airborne?-.12:0);
 });
 hands.position.y=stanceY*.3+bob;
 hands.position.x=moving?Math.sin(movePhase)*.014:0;
 hands.rotation.z=moving?Math.sin(movePhase)*.014:Math.sin(elapsed)*.003;
 elapsed+=dt;
 const left=Math.max(0,900-elapsed);
 $('clock').textContent=String(Math.floor(left/60)).padStart(2,'0')+':'+String(Math.floor(left%60)).padStart(2,'0');
 modeText=prone?'趴姿':crouch?'蹲姿':run?'跑步':moving?'走路':'待机';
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
});
