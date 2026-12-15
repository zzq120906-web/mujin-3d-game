import * as THREE from 'three';
// Module-scope pond state: shared by scene construction and the render loop.
let koi = [];
import { Reflector } from 'three/addons/objects/Reflector.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { BokehPass } from 'three/addons/postprocessing/BokehPass.js';
import './style.css';
// Keep the loading screen diagnostic instead of leaving users with an endless spinner.
const loadingScreen=document.querySelector('#loading');
const loadingSub=document.querySelector('.loading-sub');
let firstFrameRendered=false;
function showBootError(message,stack=''){if(loadingSub)loadingSub.textContent=('启动错误：'+String(message||'未知错误')+' '+String(stack||'').slice(0,180)).slice(0,260);if(loadingScreen){loadingScreen.style.opacity='1';loadingScreen.style.display='flex'}}
window.addEventListener('error',e=>{const where=e.filename?`${e.filename.split('/').pop()}:${e.lineno||0}:${e.colno||0}`:'';showBootError(`${e.message||'脚本运行错误'} ${where}`,e.error?.stack||'');});
window.addEventListener('unhandledrejection',e=>showBootError(e.reason?.message||e.reason||'异步初始化失败',e.reason?.stack||''));
setTimeout(()=>{if(!firstFrameRendered&&loadingSub)loadingSub.textContent='场景仍在启动，请检查 WebGL 或刷新页面';},15000);

const canvas=document.querySelector('#scene');
const scene=new THREE.Scene();
scene.background=new THREE.Color(0x9b9a82);
scene.fog=new THREE.FogExp2(0x777d70,.0065);
const camera=new THREE.PerspectiveCamera(48,innerWidth/innerHeight,.1,700);
camera.position.set(17,11,22);
const renderer=new THREE.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'});
const isTouchDevice=('ontouchstart' in window)||navigator.maxTouchPoints>0;renderer.setPixelRatio(Math.min(devicePixelRatio,isTouchDevice?1.2:1.5));
renderer.setSize(innerWidth,innerHeight);
renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
renderer.outputColorSpace=THREE.SRGBColorSpace;
renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.05;
// Cinematic depth of field: subtle lens blur, deliberately restrained for tablet GPUs.
const composer=new EffectComposer(renderer);
composer.addPass(new RenderPass(scene,camera));
const bokehPass=new BokehPass(scene,camera,{focus:26,aperture:isTouchDevice?.000012:.000018,maxblur:isTouchDevice?.0025:.004,width:innerWidth,height:innerHeight});
composer.addPass(bokehPass);


const hemi=new THREE.HemisphereLight(0xc8d3c7,0x29251d,1.25);scene.add(hemi);
const sun=new THREE.DirectionalLight(0xffd5a0,3.2);sun.position.set(-18,27,13);sun.castShadow=true;sun.shadow.mapSize.set(isTouchDevice?1024:1536,isTouchDevice?1024:1536);sun.shadow.camera.left=-35;sun.shadow.camera.right=35;sun.shadow.camera.top=35;sun.shadow.camera.bottom=-35;sun.shadow.bias=-.00015;scene.add(sun);
const fill=new THREE.DirectionalLight(0x9aafbd,.6);fill.position.set(15,12,-15);scene.add(fill);
// Procedural physically-based surface maps generated locally
function makeSurfaceTexture(kind,base,seed=1){
 const canvas=document.createElement('canvas');canvas.width=canvas.height=512;const ctx=canvas.getContext('2d');
 // Avoid Safari/iOS native fillRect argument failures in some WebKit builds.
 const paintRect=(x,y,w,h)=>{ctx.beginPath();ctx.rect(x,y,w,h);ctx.fill()};ctx.fillStyle=base;paintRect(0,0,512,512);
 let n=seed;const rand=()=>{n=(n*1664525+1013904223)>>>0;return n/4294967296};
 if(kind==='wood'){for(let i=0;i<1800;i++){const y=rand()*512,x=rand()*512,w=18+rand()*180;ctx.strokeStyle=rand()>.5?'rgba(26,15,8,.12)':'rgba(230,190,135,.10)';ctx.lineWidth=.5+rand()*2;ctx.beginPath();ctx.moveTo(x,y);ctx.bezierCurveTo(x+w*.3,y-3,x+w*.7,y+3,x+w,y+(rand()-.5)*5);ctx.stroke()}for(let i=0;i<18;i++){const x=rand()*512,y=rand()*512;ctx.strokeStyle='rgba(20,12,7,.16)';ctx.lineWidth=1+rand()*2;ctx.beginPath();ctx.ellipse(x,y,3+rand()*9,1+rand()*3,rand()*3,0,Math.PI*2);ctx.stroke()}}
 else if(kind==='stone'||kind==='roof'){for(let i=0;i<15000;i++){const v=rand(),a=rand()*.2;ctx.fillStyle=v>.5?'rgba(230,230,215,'+a+')':'rgba(10,12,12,'+a+')';const sz=1+rand()*5;paintRect(rand()*512,rand()*512,sz,sz)}if(kind==='roof'){for(let y=0;y<512;y+=64){ctx.strokeStyle='rgba(5,8,9,.35)';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(512,y);ctx.stroke();for(let x=(y%128?0:32);x<512;x+=64){ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x,y+64);ctx.stroke()}}}}
 else {for(let i=0;i<22000;i++){const a=rand()*.09;ctx.fillStyle=rand()>.5?'rgba(255,244,220,'+a+')':'rgba(40,31,22,'+a+')';paintRect(rand()*512,rand()*512,1+rand()*3)}}
 const tex=new THREE.CanvasTexture(canvas);tex.colorSpace=THREE.SRGBColorSpace;tex.wrapS=tex.wrapT=THREE.RepeatWrapping;tex.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());return tex;
}
const woodTex=makeSurfaceTexture('wood','#493322',17),lightWoodTex=makeSurfaceTexture('wood','#805b39',31),plasterTex=makeSurfaceTexture('plaster','#b39b75',43),stoneTex=makeSurfaceTexture('stone','#55584d',57),slateTex=makeSurfaceTexture('roof','#292e2c',71);
const mat=(color,rough=.8,metal=0)=>new THREE.MeshStandardMaterial({color,roughness:rough,metalness:metal});
const groundMat=mat(0x263126,1),wood=mat(0x493322),woodLight=mat(0x805b39),woodDark=mat(0x2a2119),plaster=mat(0xb39b75),stone=mat(0x55584d),roofMat=mat(0x292e2c,.92),leafMats=[mat(0x26392b),mat(0x344c35),mat(0x40513a),mat(0x536047)];
wood.map=woodTex;wood.bumpMap=woodTex;wood.bumpScale=.055;woodLight.map=lightWoodTex;woodLight.bumpMap=lightWoodTex;woodLight.bumpScale=.045;woodDark.map=woodTex;woodDark.bumpMap=woodTex;woodDark.bumpScale=.035;plaster.map=plasterTex;plaster.bumpMap=plasterTex;plaster.bumpScale=.035;stone.map=stoneTex;stone.bumpMap=stoneTex;stone.bumpScale=.08;roofMat.map=slateTex;roofMat.bumpMap=slateTex;roofMat.bumpScale=.075;
const ground=new THREE.Mesh(new THREE.PlaneGeometry(620,620),groundMat);ground.rotation.x=-Math.PI/2;ground.position.y=-.12;ground.receiveShadow=true;scene.add(ground);
const world=new THREE.Group();scene.add(world);
function box(parent,w,h,d,material,x,y,z){const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),material);m.position.set(x,y,z);m.castShadow=true;m.receiveShadow=true;parent.add(m);return m}
function beam(parent,a,b,r,material){const dir=new THREE.Vector3().subVectors(b,a);const m=new THREE.Mesh(new THREE.CylinderGeometry(r,r,dir.length(),8),material);m.position.copy(a).add(b).multiplyScalar(.5);m.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),dir.normalize());m.castShadow=true;parent.add(m);return m}
const windTargets=[];function tree(x,z,s=1,type=0){const g=new THREE.Group();g.position.set(x,0,z);g.scale.setScalar(s);world.add(g);const trunk=new THREE.Mesh(new THREE.CylinderGeometry(.16,.42,6.8,9,4),woodDark);trunk.position.y=3.35;trunk.castShadow=true;g.add(trunk);const crownGroup=new THREE.Group();crownGroup.position.y=3.1;g.add(crownGroup);for(let b=0;b<7;b++){const a=b*2.399,level=1.1+(b%3)*.65,len=1.5+(b%2)*.55;const start=new THREE.Vector3(0,level,0),end=new THREE.Vector3(Math.cos(a)*len,level+.8,Math.sin(a)*len);beam(crownGroup,start,end,.075,woodDark)}for(let i=0;i<(type===0?18:24);i++){const y=1.6+Math.random()*3.2,a=Math.random()*Math.PI*2,r=Math.sqrt(Math.max(.02,1-Math.pow((y-3.1)/3.2,2)))*(1.25+Math.random()*.55);const leaf=new THREE.Mesh(new THREE.SphereGeometry(.62+Math.random()*.35,9,7),leafMats[(Math.random()*leafMats.length)|0]);leaf.position.set(Math.cos(a)*r,y,Math.sin(a)*r);leaf.scale.set(1.05,.72,.92);leaf.rotation.set(Math.random()*.4,Math.random()*6,Math.random()*.4);leaf.castShadow=true;leaf.receiveShadow=true;crownGroup.add(leaf)}windTargets.push({group:crownGroup,phase:Math.random()*6.28,amp:.018+Math.random()*.025});return g}
function roofPlane(parent,vertices,material){const geo=new THREE.BufferGeometry();const v=vertices.flatMap(p=>[p.x,p.y,p.z]);geo.setAttribute('position',new THREE.Float32BufferAttribute(v,3));geo.setIndex([0,1,2,0,2,3]);geo.computeVertexNormals();const mesh=new THREE.Mesh(geo,material);mesh.material.side=THREE.DoubleSide;mesh.castShadow=true;mesh.receiveShadow=true;parent.add(mesh);return mesh}
// Distant woodland belt: instanced silhouettes extend the forest well beyond the playable clearing.
const farTrunkGeo=new THREE.CylinderGeometry(.18,.34,7,6),farCrownGeo=new THREE.SphereGeometry(1,7,6);
const farTrunks=new THREE.InstancedMesh(farTrunkGeo,woodDark,210);farTrunks.frustumCulled=false;farTrunks.castShadow=false;
const farCanopies=leafMats.map(m=>{const mesh=new THREE.InstancedMesh(farCrownGeo,m,210);mesh.frustumCulled=false;mesh.castShadow=false;return mesh});
const farDummy=new THREE.Object3D();let farIndex=0,canopyCounts=[0,0,0,0];
for(let i=0;i<210;i++){const a=Math.random()*Math.PI*2,r=82+Math.random()*88,x=Math.cos(a)*r,z=Math.sin(a)*r,h=7+Math.random()*9;farDummy.position.set(x,h*.5,z);farDummy.scale.set(.65+Math.random()*.55,h/7,.65+Math.random()*.55);farDummy.rotation.y=Math.random()*6.28;farDummy.updateMatrix();farTrunks.setMatrixAt(farIndex++,farDummy.matrix);const clusters=2+(Math.random()*3|0);for(let j=0;j<clusters;j++){const mi=Math.random()*4|0,idx=canopyCounts[mi]++;if(idx>=210)continue;farDummy.position.set(x+(Math.random()-.5)*5,h*.65+j*.9,z+(Math.random()-.5)*5);farDummy.scale.set(2.4+Math.random()*2,2.7+Math.random()*3,2.4+Math.random()*2);farDummy.rotation.set(Math.random()*.25,Math.random()*6.28,Math.random()*.25);farDummy.updateMatrix();farCanopies[mi].setMatrixAt(idx,farDummy.matrix)}}
farTrunks.instanceMatrix.needsUpdate=true;world.add(farTrunks);farCanopies.forEach((m,i)=>{m.count=canopyCounts[i];m.instanceMatrix.needsUpdate=true;world.add(m)});
const cabin=new THREE.Group();cabin.position.set(0,0,0);world.add(cabin);
// stone foundation and timber frame
box(cabin,10.5,.7,8.2,stone,0,.35,0);
// split wall construction: real front doorway and window openings, hollow interior
box(cabin,.22,3.5,7.5,plaster,-4.79,2.35,0);
box(cabin,.22,3.5,7.5,plaster,4.79,2.35,0);
box(cabin,9.35,3.5,.22,plaster,0,2.35,-3.64);
// front facade lower wall panels
box(cabin,2.1,2.15,.22,plaster,-3.95,1.9,3.64);
box(cabin,2.1,2.15,.22,plaster,3.95,1.9,3.64);
box(cabin,1.25,1.35,.22,plaster,-1.55,1.5,3.64);
box(cabin,1.25,1.35,.22,plaster,1.55,1.5,3.64);
// upper facade above door and windows
box(cabin,1.8,.72,.22,plaster,0,3.76,3.64);
box(cabin,1.45,.72,.22,plaster,-3,3.76,3.64);
box(cabin,1.45,.72,.22,plaster,3,3.76,3.64);
box(cabin,10.1,.22,7.8,woodDark,0,.82,0);
for(const x of [-4.7,4.7])for(const z of [-3.55,3.55])box(cabin,.25,3.9,.25,woodDark,x,2.5,z);
for(const z of [-3.65,3.65]){for(const x of [-3.2,0,3.2])box(cabin,.18,3.8,.18,wood,x,2.5,z);box(cabin,10,.22,.22,woodDark,0,4.1,z)}
// pitched roof planes
roofPlane(cabin,[new THREE.Vector3(-5.6,4.25,-4.25),new THREE.Vector3(0,7.35,-4.25),new THREE.Vector3(0,7.35,4.25),new THREE.Vector3(-5.6,4.25,4.25)],roofMat);
roofPlane(cabin,[new THREE.Vector3(0,7.35,-4.25),new THREE.Vector3(5.6,4.25,-4.25),new THREE.Vector3(5.6,4.25,4.25),new THREE.Vector3(0,7.35,4.25)],roofMat);
beam(cabin,new THREE.Vector3(-5.7,4.2,0),new THREE.Vector3(0,7.45,0),.16,woodDark);beam(cabin,new THREE.Vector3(0,7.45,0),new THREE.Vector3(5.7,4.2,0),.16,woodDark);
for(const z of [-4.27,4.27]){beam(cabin,new THREE.Vector3(-5.55,4.22,z),new THREE.Vector3(0,7.35,z),.13,woodDark);beam(cabin,new THREE.Vector3(0,7.35,z),new THREE.Vector3(5.55,4.22,z),.13,woodDark);beam(cabin,new THREE.Vector3(-5.4,4.28,z),new THREE.Vector3(5.4,4.28,z),.12,woodDark)}
// roof shingle rows
for(const side of [-1,1])for(let row=0;row<8;row++)for(let col=0;col<13;col++){const x=side*(.35+row*.65),z=-3.8+col*.62;const y=7.28-row*.37;const tile=box(cabin,.68,.07,.58,row%3===0?mat(0x343b38):roofMat,x,y,z);tile.rotation.z=side*-.5}
for(const z of [-4.35,4.35])box(cabin,11.4,.22,.28,woodDark,0,4.18,z);
// front windows, door and porch
const glass=new THREE.MeshPhysicalMaterial({color:0xf5c987,emissive:0xffa94f,emissiveIntensity:.42,roughness:.12,metalness:.04,transmission:.58,thickness:.08,transparent:true,opacity:.62,side:THREE.DoubleSide});
const windowDrops=[];function addWindowDrops(x){for(let i=0;i<7;i++){const drop=new THREE.Mesh(new THREE.SphereGeometry(.025+Math.random()*.018,7,6),new THREE.MeshPhysicalMaterial({color:0xc9dce0,transparent:true,opacity:0,roughness:.05,metalness:.1,transmission:.7}));drop.position.set(x- .55+Math.random()*1.1,1.8+Math.random()*1.25,3.91);cabin.add(drop);windowDrops.push({mesh:drop,baseY:drop.position.y,phase:Math.random()*6.28})}}
function windowUnit(x,y,z,rot=0){const g=new THREE.Group();g.position.set(x,y,z);g.rotation.y=rot;box(g,1.55,1.8,.13,woodDark,0,0,0);box(g,1.32,1.55,.06,glass,0,0,.08);box(g,.09,1.6,.1,woodLight,0,0,.14);box(g,1.4,.09,.1,woodLight,0,0,.14);box(g,.07,1.55,.1,woodDark,-.36,0,.15);box(g,.07,1.55,.1,woodDark,.36,0,.15);cabin.add(g)}
windowUnit(-3,2.45,3.83);windowUnit(3,2.45,3.83);addWindowDrops(-3);addWindowDrops(3);windowUnit(4.93,2.45,-1.7,Math.PI/2);windowUnit(4.93,2.45,1.5,Math.PI/2);
const doorPivot=new THREE.Group();doorPivot.position.set(-.72,0,3.83);cabin.add(doorPivot);
box(doorPivot,1.44,2.65,.18,woodDark,.72,2.15,0);box(doorPivot,1.2,2.4,.05,woodLight,.72,2.15,.11);box(doorPivot,.9,2.05,.04,woodDark,.72,2.15,.15);
const doorHandle=new THREE.Mesh(new THREE.SphereGeometry(.075,12,8),new THREE.MeshStandardMaterial({color:0xb28a4c,metalness:.78,roughness:.25}));doorHandle.position.set(1.17,2.12,.2);doorPivot.add(doorHandle);
let doorOpen=false;function toggleDoor(){doorOpen=!doorOpen;doorPivot.rotation.y=doorOpen?-1.35:0;const b=document.querySelector('#doorBtn');if(b)b.textContent=doorOpen?'关门':'开门';}
box(cabin,8,.22,2.1,woodLight,0,.95,5);for(const x of [-3.7,3.7])for(const z of [4.1,5.8])box(cabin,.18,1.5,.18,woodDark,x,.75,z);
for(let i=0;i<3;i++)box(cabin,3+i*.55,.22,.65,stone,0,.32-i*.2,6.35+i*.5);
for(const x of [-3.7,3.7])box(cabin,.13,1.2,.13,woodDark,x,1.5,5.8);
const porchRoof=box(cabin,8.8,.18,2.5,woodDark,0,4.35,5.15);
for(const x of [-3.8,-1.9,0,1.9,3.8])box(cabin,.12,.2,2.35,woodLight,x,4.48,5.15);
for(const x of [-3,3]){box(cabin,1.72,.14,.22,woodDark,x,1.48,4.0);box(cabin,1.72,.12,.2,woodLight,x,3.4,4.0)}
// Door hardware is attached to the animated door leaf.
const chimney=box(cabin,1.15,2.9,1.15,mat(0x55483b),3.1,6.3,-1.6);box(cabin,1.4,.18,1.4,stone,3.1,7.8,-1.6);
// warm lanterns
const lanterns=[];function lamp(x,y,z){const l=new THREE.PointLight(0xffb65d,18,10,2);l.position.set(x,y,z);cabin.add(l);lanterns.push(l);const bulb=new THREE.Mesh(new THREE.SphereGeometry(.12,12,8),new THREE.MeshBasicMaterial({color:0xffd79a}));bulb.position.set(x,y,z);cabin.add(bulb)}
lamp(-4,3.2,4.15);lamp(4,3.1,4.15);lamp(0,3.2,4.2);
// interior room visible through doorway/windows
box(cabin,9,.12,7,woodLight,0,1.02,0);box(cabin,2.8,.5,1.3,woodDark,-2,1.5,-1.5);box(cabin,2.5,.18,1.1,mat(0x8c765e),-2,1.84,-1.5);box(cabin,.18,1.5,.18,woodDark,-3,1.1,-1.8);box(cabin,.18,1.5,.18,woodDark,-1,1.1,-1.8);
for(let z=-3.1;z<=3.1;z+=1.55)box(cabin,9.25,.13,.16,woodDark,0,4.02,z);
for(const x of [-4.65,4.65])for(let y=1.35;y<3.8;y+=.55)box(cabin,.08,.07,7.15,woodLight,x,y,0);
const interiorLight=new THREE.PointLight(0xffb66a,30,18,1.6);interiorLight.position.set(0,3,-.5);cabin.add(interiorLight);
// detailed lived-in cabin interior
const rug=new THREE.Mesh(new THREE.PlaneGeometry(3.2,2.3),new THREE.MeshStandardMaterial({color:0x665342,roughness:1}));rug.rotation.x=-Math.PI/2;rug.position.set(1.4,1.09,-1.25);cabin.add(rug);
for(let i=0;i<12;i++){const plank=box(cabin,8.8,.035,.42,i%2?wood:woodLight,0,1.105,-3.15+i*.55);plank.castShadow=false}
const bedGroup=new THREE.Group();bedGroup.position.set(-3.15,1.12,-1.65);cabin.add(bedGroup);
box(bedGroup,2.4,.42,3.05,woodDark,0,.25,0);box(bedGroup,2.35,.2,2.95,mat(0x9b8b79),0,.55,0);
box(bedGroup,2.25,.16,2.05,mat(0xb9ad99),0,.68,.38);
for(const x of [-.68,.68]){box(bedGroup,.78,.2,.48,mat(0xd7cbb6),x,.82,-.82);box(bedGroup,.8,.08,.5,mat(0x74675b),x,.94,-.82)}
box(bedGroup,2.5,1.25,.18,woodDark,0,.95,-1.48);
const sofa=box(cabin,2.4,.65,1.05,mat(0x625b4b),2.65,1.48,-1.7);box(cabin,2.45,.2,1.1,mat(0x877b65),2.65,1.88,-1.7);
for(const x of [1.55,3.75])box(cabin,.2,1,.95,woodDark,x,1.55,-1.7);
const shelf=box(cabin,.35,2.5,2.3,woodDark,4.35,2.25,-2.55);
for(let y=1.35;y<3.2;y+=.62)box(cabin,.48,.08,2.25,woodLight,4.1,y,-2.55);
for(let i=0;i<9;i++){const book=box(cabin,.22,.38+Math.random()*.2,.12,mat([0x6d4937,0x59604b,0x8c765e][i%3]),3.92+(i%4)*.43,1.62+Math.floor(i/4)*.62,-2.55);book.rotation.z=(Math.random()-.5)*.12}
box(cabin,1.3,.12,.8,woodLight,1.2,1.65,1.1);for(const x of [.7,1.7])for(const z of [.85,1.35])box(cabin,.09,.55,.09,woodDark,x,1.32,z);
const tableLamp=new THREE.PointLight(0xffc477,8,5);tableLamp.position.set(1.2,2.25,1.1);cabin.add(tableLamp);
const lampshade=new THREE.Mesh(new THREE.ConeGeometry(.28,.35,12),mat(0xc5a77a));lampshade.position.set(1.2,2.15,1.1);lampshade.rotation.x=Math.PI;cabin.add(lampshade);
// Fireplace, kitchen and compact bathroom: detailed interior furnishing.
const hearth=box(cabin,1.65,1.25,.72,stone,3.45,1.72,-3.05);box(cabin,1.25,.18,.12,woodDark,3.45,1.25,-2.66);
const fireCore=new THREE.Mesh(new THREE.ConeGeometry(.28,.82,9),new THREE.MeshBasicMaterial({color:0xff7a25}));fireCore.position.set(3.45,1.62,-2.58);cabin.add(fireCore);
const fireGlow=new THREE.PointLight(0xff762d,2.8,5);fireGlow.position.set(3.45,1.9,-2.5);cabin.add(fireGlow);
const kitchen=box(cabin,2.6,.85,.72,woodDark,-.1,1.55,-3.05);box(cabin,2.65,.1,.78,stone,-.1,2.02,-3.05);
for(const x of [-.9,.7]){box(cabin,.78,.62,.08,woodLight,x,1.53,-2.63);box(cabin,.72,.52,.06,woodDark,x,1.53,-2.56)}
const sink=box(cabin,.72,.12,.48,mat(0x858b85,.25,.55),-.85,2.11,-3.03);box(cabin,.18,.18,.18,mat(0x9aaba7,.25,.7),-.85,2.25,-3.25);
box(cabin,.58,.08,.5,mat(0x252a29,.3,.65),.62,2.12,-3.02);for(const x of [.43,.8]){const burner=new THREE.Mesh(new THREE.TorusGeometry(.12,.025,6,16),mat(0x777b78,.3,.7));burner.rotation.x=Math.PI/2;burner.position.set(x,2.18,-3.02);cabin.add(burner)}
// Bathroom enclosure with tiled floor, shower tray, basin and toilet.
box(cabin,2.05,.08,1.95,mat(0x777c75),3.35,1.12,1.85);
for(const x of [2.28,4.36])box(cabin,.08,2.35,2.05,mat(0x8e8d80),x,2.25,1.85);
box(cabin,2.08,.08,.08,woodDark,3.32,2.35,.82);
box(cabin,.72,.82,.62,mat(0xe4dfd1,.28),2.72,1.52,2.35);
const basin=new THREE.Mesh(new THREE.CylinderGeometry(.34,.3,.16,24),mat(0xd8d5c9,.22));basin.position.set(4.02,1.62,1.12);cabin.add(basin);
box(cabin,.75,.22,.85,mat(0xd8d5c9,.25),4.02,1.25,1.25);
const showerGlass=new THREE.MeshPhysicalMaterial({color:0xd9e4df,transparent:true,opacity:.18,roughness:.08,metalness:0,transmission:.75,thickness:.04});box(cabin,.04,2.1,1.8,showerGlass,2.35,2.2,1.85);
// garden beds
function flowerPatch(x,z){for(let i=0;i<28;i++){const px=x+(Math.random()-.5)*2.8,pz=z+(Math.random()-.5)*1.6;const stem=beam(world,new THREE.Vector3(px,0,pz),new THREE.Vector3(px,.3+Math.random()*.25,pz),.018,mat(0x405a36));const petal=new THREE.Mesh(new THREE.SphereGeometry(.1,7,5),mat([0xd7b8a0,0xe5d6b7,0xb6a8c1,0xc3b27e][i%4]));petal.position.set(px,.36,pz);world.add(petal)}}
function planter(x,z,w,d){box(world,w,.3,d,woodDark,x,.15,z);for(let i=0;i<20;i++){const px=x+(Math.random()-.5)*(w-.25),pz=z+(Math.random()-.5)*(d-.25);const plant=new THREE.Mesh(new THREE.ConeGeometry(.13,.5,5),leafMats[i%leafMats.length]);plant.position.set(px,.45,pz);plant.rotation.z=(Math.random()-.5)*.4;plant.castShadow=true;world.add(plant)}}
planter(8,3,3.5,2);planter(8,5.6,3.5,1.6);flowerPatch(-8,4);flowerPatch(5,-7);flowerPatch(-5,-6);
// path stepping stones
for(let i=0;i<17;i++){const z=9+i*.9,x=-.5+Math.sin(i*.48)*1.1;const p=new THREE.Mesh(new THREE.CylinderGeometry(.65,.72,.16,7),stone);p.position.set(x,.03,z);p.rotation.y=Math.random();p.scale.set(1,.5,.75);p.receiveShadow=true;world.add(p)}
// Stream with a planar reflection render target (mobile resolution is capped).
const waterGeo=new THREE.PlaneGeometry(12,48,1,1);
const waterMirror=new Reflector(waterGeo,{clipBias:.003,textureWidth:isTouchDevice?512:1024,textureHeight:isTouchDevice?512:1024,color:0x65736d});waterMirror.rotation.x=-Math.PI/2;waterMirror.position.set(-13,.025,2);waterMirror.material.transparent=true;waterMirror.material.opacity=.82;world.add(waterMirror);
const waterTint=new THREE.Mesh(new THREE.PlaneGeometry(12,48,1,1),new THREE.MeshPhysicalMaterial({color:0x496b65,roughness:.16,metalness:.12,transparent:true,opacity:.22,clearcoat:1,clearcoatRoughness:.08,side:THREE.DoubleSide}));waterTint.rotation.x=-Math.PI/2;waterTint.position.set(-13,.031,2);waterTint.receiveShadow=true;world.add(waterTint);

 // Koi and water lilies. Keep fish state in this scope because the render loop animates it.
 koi.length=0;
 for(let i=0;i<5;i++){
   const fish=new THREE.Group();
   const body=new THREE.Mesh(new THREE.SphereGeometry(.22,14,10),new THREE.MeshStandardMaterial({color:i%2?0xe9e1ca:0xc56b3d,roughness:.38,metalness:.02}));
   body.scale.set(1.9,.58,.72);body.castShadow=true;fish.add(body);
   const patch=new THREE.Mesh(new THREE.SphereGeometry(.12,10,8),new THREE.MeshStandardMaterial({color:i%2?0xc66a3c:0xf0eadc,roughness:.5}));
   patch.position.set(.08,.105,.015);patch.scale.set(1.05,.5,.75);fish.add(patch);
   const tail=new THREE.Mesh(new THREE.ConeGeometry(.14,.38,9),new THREE.MeshStandardMaterial({color:i%2?0xe9e1ca:0xc56b3d,roughness:.45}));
   tail.rotation.z=-Math.PI/2;tail.position.x=-.48;fish.add(tail);
   const finMat=new THREE.MeshStandardMaterial({color:i%2?0xe9e1ca:0xc56b3d,roughness:.5,side:THREE.DoubleSide});
   for(const side of [-1,1]){const fin=new THREE.Mesh(new THREE.ConeGeometry(.09,.25,7),finMat);fin.rotation.z=side*.9;fin.position.set(.02,-.08,side*.13);fish.add(fin)}
   const homeX=-13+(Math.random()-.5)*5.5,homeZ=-16+Math.random()*35;
   fish.position.set(homeX,.12,homeZ);world.add(fish);
   koi.push({fish,tail,homeX,homeZ,phase:Math.random()*Math.PI*2,speed:.45+Math.random()*.35});
 }
 const lilyMat=new THREE.MeshStandardMaterial({color:0x42633c,roughness:.82,side:THREE.DoubleSide});
 for(let i=0;i<13;i++){
   const a=i*2.399,r=1.1+Math.random()*4.1;
   const pad=new THREE.Mesh(new THREE.CircleGeometry(.38+Math.random()*.28,20,0,Math.PI*1.72),lilyMat);
   pad.rotation.x=-Math.PI/2;pad.rotation.z=Math.random()*6.28;
   pad.position.set(-13+Math.cos(a)*r,.085,2+Math.sin(a)*r*2.25);world.add(pad);
   if(i%3===0){const flower=new THREE.Group();for(let j=0;j<7;j++){const petal=new THREE.Mesh(new THREE.SphereGeometry(.055,8,6),new THREE.MeshStandardMaterial({color:0xe9d8c6,roughness:.65}));petal.scale.set(.8,1.8,.7);petal.rotation.z=j*Math.PI*2/7;flower.add(petal)}flower.position.set(pad.position.x,.19,pad.position.z);world.add(flower)}
 }

for(let i=0;i<42;i++){const rock=new THREE.Mesh(new THREE.DodecahedronGeometry(.35+Math.random()*.7,0),mat(i%2?0x4c5145:0x666456));rock.position.set(-13+(Math.random()-.5)*8,.1, -20+Math.random()*44);rock.scale.y=.5;rock.castShadow=true;rock.receiveShadow=true;world.add(rock)}
// Woodland perimeter with exclusion zones around the cabin, porch and stream.
for(let i=0;i<145;i++){const a=Math.random()*Math.PI*2,r=17+Math.random()*38,x=Math.cos(a)*r,z=Math.sin(a)*r;if(Math.abs(x)<10&&z>-8&&z<12)continue;if(x<-6&&x>-20&&Math.abs(z)<27)continue;tree(x,z,.72+Math.random()*1.35,Math.random()>.55?1:0)}
for(let i=0;i<48;i++){const x=(Math.random()-.5)*76,z=(Math.random()-.5)*76;if(Math.hypot(x,z)<16||(Math.abs(x)<10&&z>-8&&z<12)||(x<-6&&x>-20&&Math.abs(z)<27))continue;tree(x,z,.55+Math.random()*.75,1)}
// undergrowth
for(let i=0;i<260;i++){const x=(Math.random()-.5)*48,z=(Math.random()-.5)*48;if(Math.abs(x)<6&&Math.abs(z)<7)continue;const shrub=new THREE.Mesh(new THREE.IcosahedronGeometry(.25+Math.random()*.5,1),leafMats[(Math.random()*4)|0]);shrub.position.set(x,.22,z);shrub.scale.y=.6;shrub.castShadow=true;world.add(shrub)}
// Dense crossed grass blades; vertex shader bends each blade independently in a travelling wind.
const grassGeo=new THREE.BufferGeometry();const gv=[-.5,0,0,.5,0,0,.22,1,0,-.5,0,0,.22,1,0,-.22,1,0,0,0,-.5,0,0,.5,0,1,.22,0,0,0,-.5,0,1,.22,0,0,-.22];grassGeo.setAttribute('position',new THREE.Float32BufferAttribute(gv,3));grassGeo.setIndex([0,1,2,3,4,5,6,7,8,9,10,11]);grassGeo.computeVertexNormals();
const grassMat=new THREE.MeshStandardMaterial({color:0x657b48,roughness:1,side:THREE.DoubleSide});
grassMat.onBeforeCompile=shader=>{shader.uniforms.uForestTime={value:0};shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nuniform float uForestTime;');shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nfloat bladeHeight=clamp(position.y,0.0,1.0);\nfloat phase=instanceMatrix[3].x*0.71+instanceMatrix[3].z*0.53;\nfloat gust=sin(uForestTime*1.35+phase)+0.35*sin(uForestTime*2.1+phase*1.7);\ntransformed.x += gust*0.14*bladeHeight*bladeHeight;\ntransformed.z += cos(uForestTime*1.1+phase)*0.10*bladeHeight*bladeHeight;');grassMat.userData.windShader=shader};
const grassCount=isTouchDevice?4200:8500,grass=new THREE.InstancedMesh(grassGeo,grassMat,grassCount),dummy=new THREE.Object3D();
for(let i=0;i<grassCount;i++){const x=(Math.random()-.5)*88,z=(Math.random()-.5)*88;if(Math.abs(x)<7&&Math.abs(z)<9){i--;continue}dummy.position.set(x,.015,z);dummy.rotation.y=Math.random()*Math.PI;const h=.55+Math.random()*1.25;dummy.scale.set(.07+Math.random()*.09,h,.07+Math.random()*.09);dummy.updateMatrix();grass.setMatrixAt(i,dummy.matrix)}
grass.instanceMatrix.needsUpdate=true;grass.castShadow=false;grass.receiveShadow=true;world.add(grass);
// rain is a lightweight particle field, enabled only by the rain preset
const rainCount=1100,rainGeo=new THREE.BufferGeometry(),rainPos=new Float32Array(rainCount*3);
for(let i=0;i<rainCount;i++){rainPos[i*3]=(Math.random()-.5)*58;rainPos[i*3+1]=Math.random()*18;rainPos[i*3+2]=(Math.random()-.5)*58}
rainGeo.setAttribute('position',new THREE.BufferAttribute(rainPos,3));
const rain=new THREE.Points(rainGeo,new THREE.PointsMaterial({color:0xb8cbd0,size:.045,transparent:true,opacity:.0,depthWrite:false}));rain.visible=false;scene.add(rain);
const rippleGroup=new THREE.Group();world.add(rippleGroup);const ripples=[];
for(let i=0;i<9;i++){const ring=new THREE.Mesh(new THREE.RingGeometry(.08,.13,24),new THREE.MeshBasicMaterial({color:0xa9c4bd,transparent:true,opacity:0,side:THREE.DoubleSide,depthWrite:false}));ring.rotation.x=-Math.PI/2;ring.position.set(-13+(Math.random()-.5)*7,.045,-18+Math.random()*40);rippleGroup.add(ring);ripples.push({mesh:ring,phase:Math.random()})}
// path lights
for(const z of [8,14,20]){const pole=box(world,.12,2.2,.12,woodDark,3,1.1,z);const glow=new THREE.PointLight(0xffc77d,5,7);glow.position.set(3,2.2,z);world.add(glow);const orb=new THREE.Mesh(new THREE.SphereGeometry(.13,10,8),new THREE.MeshBasicMaterial({color:0xffd89d}));orb.position.copy(glow.position);world.add(orb)}
// subtle floating motes
const moteGeo=new THREE.BufferGeometry(),moteCount=180,motePositions=new Float32Array(moteCount*3);for(let i=0;i<moteCount;i++){motePositions[i*3]=(Math.random()-.5)*40;motePositions[i*3+1]=Math.random()*8;motePositions[i*3+2]=(Math.random()-.5)*40}moteGeo.setAttribute('position',new THREE.BufferAttribute(motePositions,3));const motes=new THREE.Points(moteGeo,new THREE.PointsMaterial({color:0xe8d8ae,size:.045,transparent:true,opacity:.48}));scene.add(motes);
// orbit controls (lightweight, touch + mouse)
let mode='orbit',drag=false,lastX=0,lastY=0,yaw=0,pitch=-.28,dist=30,target=new THREE.Vector3(0,2,0),walkYaw=0,walkPitch=0,inside=false;
function orbitUpdate(){camera.position.set(target.x+Math.sin(yaw)*Math.cos(pitch)*dist,target.y+Math.sin(pitch)*dist,target.z+Math.cos(yaw)*Math.cos(pitch)*dist);camera.lookAt(target)}
orbitUpdate();
canvas.addEventListener('pointerdown',e=>{drag=true;lastX=e.clientX;lastY=e.clientY;canvas.setPointerCapture(e.pointerId)});
canvas.addEventListener('pointerup',()=>drag=false);
canvas.addEventListener('pointermove',e=>{if(!drag)return;const dx=e.clientX-lastX,dy=e.clientY-lastY;lastX=e.clientX;lastY=e.clientY;if(mode==='orbit'){yaw-=dx*.005;pitch=Math.max(-.15,Math.min(1.05,pitch+dy*.004));orbitUpdate()}else{walkYaw-=dx*.0035;walkPitch=Math.max(-1,Math.min(1,walkPitch-dy*.003));camera.rotation.order='YXZ';camera.rotation.set(walkPitch,walkYaw,0)}});
canvas.addEventListener('wheel',e=>{if(mode==='orbit'){dist=Math.max(9,Math.min(65,dist+e.deltaY*.025));orbitUpdate()}},{passive:true});
let pinchStart=0;canvas.addEventListener('touchstart',e=>{if(e.touches.length===2)pinchStart=Math.hypot(e.touches[0].clientX-e.touches[1].clientX,e.touches[0].clientY-e.touches[1].clientY)},{passive:true});canvas.addEventListener('touchmove',e=>{if(mode==='orbit'&&e.touches.length===2){const d=Math.hypot(e.touches[0].clientX-e.touches[1].clientX,e.touches[0].clientY-e.touches[1].clientY);if(pinchStart){dist=Math.max(9,Math.min(65,dist+(pinchStart-d)*.035));orbitUpdate()}pinchStart=d}},{passive:true});
let keys={};window.addEventListener('keydown',e=>{keys[e.key.toLowerCase()]=true});window.addEventListener('keyup',e=>{keys[e.key.toLowerCase()]=false});
const joystickBase=document.querySelector('#joystickBase'),joystickKnob=document.querySelector('#joystickKnob');let joystickActive=false,joyX=0,joyY=0,joyPointer=null;
function updateJoystick(e){const r=joystickBase.getBoundingClientRect(),cx=r.left+r.width/2,cy=r.top+r.height/2,dx=e.clientX-cx,dy=e.clientY-cy,max=r.width*.34,len=Math.hypot(dx,dy),scale=len>max?max/len:1;joyX=dx*scale/max;joyY=dy*scale/max;joystickKnob.style.transform='translate('+((joyX*max))+'px,'+((joyY*max))+'px)';joystickBase.classList.toggle('is-running',Math.hypot(joyX,joyY)>.76)}
function resetJoystick(){joystickActive=false;joyPointer=null;joyX=0;joyY=0;joystickKnob.style.transform='translate(0,0)';joystickBase.classList.remove('is-running')}
joystickBase.addEventListener('pointerdown',e=>{e.preventDefault();e.stopPropagation();joystickActive=true;joyPointer=e.pointerId;joystickBase.setPointerCapture(e.pointerId);updateJoystick(e)});
joystickBase.addEventListener('pointermove',e=>{if(joystickActive&&e.pointerId===joyPointer){e.preventDefault();updateJoystick(e)}});
['pointerup','pointercancel','lostpointercapture'].forEach(ev=>joystickBase.addEventListener(ev,e=>{if(e.pointerId===joyPointer||ev==='lostpointercapture')resetJoystick()}));
function setMode(m){mode=m;drag=false;resetJoystick();document.body.classList.toggle('mode-walk',m==='walk');document.querySelectorAll('[data-mode]').forEach(b=>b.classList.toggle('active',b.dataset.mode===m));document.querySelector('#walkControls').style.display=m==='walk'?'block':'none';if(m==='walk'){camera.position.set(0,1.7,11);walkYaw=0;walkPitch=0;camera.rotation.order='YXZ';camera.rotation.set(0,walkYaw,0);document.querySelector('#hint').textContent='左侧摇杆移动 · 右侧拖动屏幕转动视角 · 推到底部边缘可奔跑'}else{orbitUpdate();document.querySelector('#hint').textContent='拖动观察 · 双指缩放 · 点击「探索」进入第一人称'}}
document.querySelectorAll('[data-mode]').forEach(b=>b.addEventListener('click',()=>setMode(b.dataset.mode)));
document.querySelector('#mobileMode').addEventListener('click',()=>setMode(mode==='orbit'?'walk':'orbit'));

function enterCabin(){inside=!inside;if(inside){setMode('walk');camera.position.set(0,1.7,1.2);walkYaw=Math.PI;camera.rotation.set(0,Math.PI,0);document.querySelector('#interiorBtn').innerHTML='↗ <span>离开小屋</span>'}else{camera.position.set(0,1.7,11);document.querySelector('#interiorBtn').innerHTML='⌂ <span>进入小屋</span>'}}
document.querySelector('#interiorBtn').addEventListener('click',enterCabin);document.querySelector('#mobileInside').addEventListener('click',enterCabin);
document.querySelector('#resetBtn').addEventListener('click',()=>{inside=false;setMode('orbit');yaw=.65;pitch=-.28;dist=30;target.set(0,2,0);orbitUpdate();document.querySelector('#interiorBtn').innerHTML='⌂ <span>进入小屋</span>'});
let lightsOn=true;document.querySelector('#lightsBtn').addEventListener('click',()=>{lightsOn=!lightsOn;lanterns.forEach(l=>l.intensity=lightsOn?18:0);interiorLight.intensity=lightsOn?30:0;document.querySelector('#lightsBtn').classList.toggle('active',lightsOn)});
document.querySelector('#doorBtn').addEventListener('click',toggleDoor);
window.addEventListener('keydown',e=>{if(e.key.toLowerCase()==='e'&&mode==='walk')toggleDoor()});
let audioContext=null,ambientGain=null,rainGain=null,streamGain=null,birdsEnabled=false,nextBirdAt=0;
function startAmbient(){if(audioContext){if(audioContext.state==='suspended')audioContext.resume();return}const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return;audioContext=new AC();const length=audioContext.sampleRate*4,buffer=audioContext.createBuffer(1,length,audioContext.sampleRate),data=buffer.getChannelData(0);for(let i=0;i<length;i++)data[i]=(Math.random()*2-1)*.2;const noise=audioContext.createBufferSource();noise.buffer=buffer;noise.loop=true;const low=audioContext.createBiquadFilter();low.type='lowpass';low.frequency.value=520;ambientGain=audioContext.createGain();ambientGain.gain.value=0;noise.connect(low).connect(ambientGain).connect(audioContext.destination);noise.start();rainGain=audioContext.createGain();rainGain.gain.value=0;const rainFilter=audioContext.createBiquadFilter();rainFilter.type='lowpass';rainFilter.frequency.value=1900;const rainNoise=audioContext.createBufferSource();rainNoise.buffer=buffer;rainNoise.loop=true;rainNoise.connect(rainFilter).connect(rainGain).connect(audioContext.destination);rainNoise.start();streamGain=audioContext.createGain();streamGain.gain.value=0;const streamFilter=audioContext.createBiquadFilter();streamFilter.type='lowpass';streamFilter.frequency.value=1100;const streamNoise=audioContext.createBufferSource();streamNoise.buffer=buffer;streamNoise.loop=true;streamNoise.connect(streamFilter).connect(streamGain).connect(audioContext.destination);streamNoise.start();birdsEnabled=true;nextBirdAt=audioContext.currentTime+1.5;}
function birdCall(){if(!audioContext||!birdsEnabled)return;const t=audioContext.currentTime,osc=audioContext.createOscillator(),gain=audioContext.createGain();osc.type='sine';osc.frequency.setValueAtTime(1900+Math.random()*900,t);osc.frequency.exponentialRampToValueAtTime(1050+Math.random()*500,t+.16);gain.gain.setValueAtTime(.0001,t);gain.gain.exponentialRampToValueAtTime(.035,t+.025);gain.gain.exponentialRampToValueAtTime(.0001,t+.19);osc.connect(gain).connect(audioContext.destination);osc.start(t);osc.stop(t+.21);}
document.querySelector('#soundBtn').addEventListener('click',e=>{startAmbient();if(!audioContext)return;const on=e.currentTarget.dataset.on!=='1';e.currentTarget.dataset.on=on?'1':'0';e.currentTarget.textContent=on?'♫ SOUND ON':'♫ SOUND OFF';ambientGain.gain.setTargetAtTime(on?.16:0,audioContext.currentTime,.25);streamGain.gain.setTargetAtTime(on?.075:0,audioContext.currentTime,.4);});

const presets={dawn:{bg:0x9e9c88,fog:0x9b9a89,sun:1.5,hemi:1.45,exposure:1.0,label:'EARLY MORNING',caption:'OCTOBER · FIRST LIGHT'},noon:{bg:0xb8c1b2,fog:0xaeb8aa,sun:3.8,hemi:1.8,exposure:1.12,label:'CLEAR MIDDAY',caption:'OCTOBER · HIGH SUN'},dusk:{bg:0x77796b,fog:0x777d70,sun:3.2,hemi:1.25,exposure:1.05,label:'CLEAR EVENING',caption:'OCTOBER · LATE AFTERNOON'},night:{bg:0x151d27,fog:0x202a2b,sun:.22,hemi:.42,exposure:.72,label:'WOODLAND NIGHT',caption:'OCTOBER · AFTER DARK'}};
let currentTime='dusk';function setTime(t){ currentTime=t;const p=presets[t]; scene.background.setHex(p.bg);scene.fog.color.setHex(p.fog); sun.intensity=p.sun;hemi.intensity=p.hemi;renderer.toneMappingExposure=p.exposure; const sunPos={dawn:[-24,12,-5],noon:[-8,34,8],dusk:[-18,27,13],night:[12,9,-18]}[t]; sun.position.set(sunPos[0],sunPos[1],sunPos[2]); sun.color.setHex(t==='night'?0x9db8d8:(t==='noon'?0xfff1d2:0xffc58a)); sun.castShadow=t!=='night'; document.querySelector('#weatherLabel').textContent=p.label;document.querySelector('#timeCaption').textContent=p.caption; document.querySelectorAll('[data-time]').forEach(b=>b.classList.toggle('active',b.dataset.time===t));}
document.querySelectorAll('[data-time]').forEach(b=>b.addEventListener('click',()=>setTime(b.dataset.time)));
let weather='clear';function setWeather(w){weather=w;const fogs={clear:.0065,cloud:.012,fog:.032,rain:.016};scene.fog.density=fogs[w];fill.intensity=w==='cloud'?.9:.6;rain.visible=w==='rain';rain.material.opacity=w==='rain'?.48:0;roofMat.roughness=w==='rain'?.38:.92;glass.roughness=w==='rain'?.035:.12;windowDrops.forEach(d=>d.mesh.material.opacity=w==='rain'?.55:0);if(rainGain&&audioContext)rainGain.gain.setTargetAtTime(w==='rain'?.16:0,audioContext.currentTime,.5);document.querySelectorAll('[data-weather]').forEach(b=>b.classList.toggle('active',b.dataset.weather===w));document.querySelector('#weatherLabel').textContent=w==='rain'?'LIGHT RAIN':w==='fog'?'MISTY WOODLAND':w==='cloud'?'OVERCAST':presets[currentTime].label}
document.querySelectorAll('[data-weather]').forEach(b=>b.addEventListener('click',()=>setWeather(b.dataset.weather)));
// Ambient audio is initialized on the user's first sound-button interaction.
// animation and first-person movement
let prev=performance.now();function animate(now){requestAnimationFrame(animate);const dt=Math.min((now-prev)/1000,.04);prev=now;windTargets.forEach(o=>{o.group.rotation.z=Math.sin(now*.00055+o.phase)*o.amp;o.group.rotation.x=Math.cos(now*.00042+o.phase)*o.amp*.45});if(grassMat.userData.windShader)grassMat.userData.windShader.uniforms.uForestTime.value=now*.001;koi.forEach(k=>{const t=now*.00022*k.speed+k.phase;k.fish.position.x=k.homeX+Math.sin(t)*1.25;k.fish.position.z=k.homeZ+Math.cos(t*.8)*2.1;k.fish.rotation.y=Math.atan2(-Math.sin(t*.8)*1.68,Math.cos(t)*1.25);k.tail.rotation.y=Math.sin(now*.009+k.phase)*.42});if(rain.visible){const rp=rain.geometry.attributes.position;for(let i=0;i<rainCount;i++){rp.array[i*3+1]-=13*dt;rp.array[i*3]-=1.1*dt;if(rp.array[i*3+1]<0){rp.array[i*3+1]=16+Math.random()*3;rp.array[i*3]=(Math.random()-.5)*58;rp.array[i*3+2]=(Math.random()-.5)*58}}rp.needsUpdate=true}ripples.forEach((r,i)=>{const t=(now*.00035+r.phase)%1;r.mesh.scale.setScalar(.45+t*3.2);r.mesh.material.opacity=(1-t)*.18});windowDrops.forEach(d=>{d.mesh.position.y=d.baseY-.08*(.5+.5*Math.sin(now*.0018+d.phase))});if(mode==='walk'){const kForward=(keys.w||keys.arrowup?1:0)-(keys.s||keys.arrowdown?1:0),kSide=(keys.d||keys.arrowright?1:0)-(keys.a||keys.arrowleft?1:0);const forward=joystickActive?-joyY:kForward,side=joystickActive?joyX:kSide,mag=Math.min(1,Math.hypot(forward,side));const sprint=joystickActive?mag>.76:!!keys.shift;const speed=sprint?5.2:2.5;const dir=new THREE.Vector3(Math.sin(walkYaw),0,Math.cos(walkYaw));const right=new THREE.Vector3(dir.z,0,-dir.x);const next=camera.position.clone().addScaledVector(dir,-forward*speed*dt).addScaledVector(right,side*speed*dt);const r=.32;
function blocked(x,z){if(Math.abs(x)>24||z< -25||z>30)return true;if(z>3.48&&z<4.02){if(Math.abs(x)<.78)return !doorOpen;return true}if(x< -4.62+r||x>4.62-r)return Math.abs(z)<3.55;if(z< -3.48&&Math.abs(x)<4.62)return true;if(z>3.48&&Math.abs(x)>4.62)return true;return false}
if(!blocked(next.x,camera.position.z))camera.position.x=next.x;if(!blocked(camera.position.x,next.z))camera.position.z=next.z;
camera.position.x=THREE.MathUtils.clamp(camera.position.x,-24,24);camera.position.z=THREE.MathUtils.clamp(camera.position.z,-25,30);camera.position.y=1.7+Math.sin(now*.008)*.018*(mag>.08?1:0);
fireCore.scale.y=.82+Math.sin(now*.012)*.12;fireCore.rotation.z=Math.sin(now*.009)*.08;fireGlow.intensity=2.3+Math.sin(now*.018)*.8;}const pos=motes.geometry.attributes.position;for(let i=0;i<moteCount;i++){pos.array[i*3+1]+=.0015;if(pos.array[i*3+1]>8)pos.array[i*3+1]=0}pos.needsUpdate=true;waterTint.material.roughness=.16+Math.sin(now*.0008)*.025;if(audioContext&&birdsEnabled&&audioContext.currentTime>nextBirdAt){birdCall();nextBirdAt=audioContext.currentTime+5+Math.random()*8}composer.render();if(!firstFrameRendered){firstFrameRendered=true;if(loadingScreen){loadingScreen.style.opacity='0';setTimeout(()=>loadingScreen.remove(),900)}}}
requestAnimationFrame(animate);
window.addEventListener('resize',()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight);renderer.setPixelRatio(Math.min(devicePixelRatio,isTouchDevice?1.2:1.5));composer.setSize(innerWidth,innerHeight)});
// The loading overlay is dismissed only after the first successful WebGL frame.
