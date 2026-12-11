import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { KTX2Loader } from 'three/addons/loaders/KTX2Loader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import './style.css';

const app=document.querySelector('#app'),loading=document.querySelector('#loading'),hud=document.querySelector('#hud');
const scene=new THREE.Scene();scene.background=new THREE.Color(0x9ca99b);scene.fog=new THREE.Fog(0x9ca99b,85,300);
const camera=new THREE.PerspectiveCamera(72,innerWidth/innerHeight,.1,600);camera.position.set(0,1.7,14);
const renderer=new THREE.WebGLRenderer({antialias:true,powerPreference:'high-performance'});renderer.setPixelRatio(Math.min(devicePixelRatio,1.6));renderer.setSize(innerWidth,innerHeight);renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;app.prepend(renderer.domElement);
scene.add(new THREE.HemisphereLight(0xe4eadf,0x44483d,2));const sun=new THREE.DirectionalLight(0xffe6c9,2);sun.position.set(-35,60,30);sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);scene.add(sun);
const ground=new THREE.Mesh(new THREE.PlaneGeometry(800,600),new THREE.MeshStandardMaterial({color:0x68765b,roughness:1}));ground.rotation.x=-Math.PI/2;ground.receiveShadow=true;scene.add(ground);
function box(x,y,z,w,h,d,c){const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),new THREE.MeshStandardMaterial({color:c,roughness:.95}));m.position.set(x,y+h/2,z);m.castShadow=true;m.receiveShadow=true;scene.add(m);return m}
function house(x,z,w=8,d=7,h=3.8){box(x,h/2,z,w,h,d,0x858477);const roof=new THREE.Mesh(new THREE.ConeGeometry(Math.max(w,d)*.72,2.4,4),new THREE.MeshStandardMaterial({color:0x4c5148}));roof.position.set(x,h+1,z);roof.rotation.y=Math.PI/4;scene.add(roof)}
function tree(x,z,s=1){const trunk=new THREE.Mesh(new THREE.CylinderGeometry(.15*s,.22*s,2*s,7),new THREE.MeshStandardMaterial({color:0x554634}));trunk.position.set(x,s,z);scene.add(trunk);const crown=new THREE.Mesh(new THREE.IcosahedronGeometry(1.35*s,1),new THREE.MeshStandardMaterial({color:0x40583b}));crown.position.set(x,2.5*s,z);crown.castShadow=true;scene.add(crown)}
function road(x,z,w,d){const m=new THREE.Mesh(new THREE.PlaneGeometry(w,d),new THREE.MeshStandardMaterial({color:0x414640}));m.rotation.x=-Math.PI/2;m.position.set(x,.02,z);scene.add(m)}
road(0,0,14,230);road(-45,0,100,9);road(38,-35,95,8);
for(let i=0;i<8;i++)house(-27+(i%2)*18,-82+Math.floor(i/2)*24,8,7,3.8);
for(let i=0;i<6;i++)house(24+(i%2)*19,-70+Math.floor(i/2)*25,9,8,4);
for(let i=0;i<42;i++){let x=(Math.random()-.5)*230,z=(Math.random()-.5)*220;if(Math.abs(x)>17||Math.abs(z)>120)tree(x,z,.65+Math.random()*.55)}
box(64,1.6,48,18,3.2,14,0x59645b);box(-55,1.4,38,7,2.8,7,0x827b68);
const grid=new THREE.GridHelper(800,80,0x77836d,0x77836d);grid.position.y=.015;grid.material.transparent=true;grid.material.opacity=.12;scene.add(grid);

// 可动画白模骨架：不依赖外部角色或动作文件，先验证比例、动作状态和移动衔接。
const player=new THREE.Group();scene.add(player);
const fallback=new THREE.Group();player.add(fallback);
let characterMixer=null,characterActions={},activeCharacterAction=null,characterModelLoaded=false;
const white=new THREE.MeshStandardMaterial({color:0xe8e8e2,roughness:.8}),jointMat=new THREE.MeshStandardMaterial({color:0xb8bcb5,roughness:.9});
function limb(parent,x,y,z,sx,sy,sz,mat=white){const m=new THREE.Mesh(new THREE.BoxGeometry(sx,sy,sz),mat);m.position.set(x,y,z);m.castShadow=true;parent.add(m);return m}
const torso=new THREE.Group();torso.position.y=1.25;fallback.add(torso);limb(torso,0,.25,0,.48,.7,.25);limb(torso,0,.72,0,.32,.22,.28,jointMat);
const head=new THREE.Mesh(new THREE.SphereGeometry(.17,12,10),white);head.position.set(0,.82,0);head.castShadow=true;torso.add(head);
const arms=[],legs=[];
for(const side of [-1,1]){const arm=new THREE.Group();arm.position.set(side*.31,.53,0);torso.add(arm);limb(arm,0,-.27,0,.15,.55,.16);limb(arm,0,-.57,.015,.14,.12,.14,jointMat);arms.push(arm);
const leg=new THREE.Group();leg.position.set(side*.14,.92,0);fallback.add(leg);limb(leg,0,-.38,0,.19,.72,.2);limb(leg,0,-.76,-.07,.2,.16,.34,jointMat);legs.push(leg)}
player.position.set(0,0,10);

// CC0 人物模型：使用 tevy 的 pinned LOD1（约 656 KB、约 9k 三角面）。
// 该 GLB 使用 Meshopt 几何压缩与 KTX2 纹理，必须同时配置两个解码器。
const characterKtx2=new KTX2Loader()
  .setTranscoderPath('https://cdn.jsdelivr.net/npm/three@0.182.0/examples/jsm/libs/basis/')
  .detectSupport(renderer);
const characterLoader=new GLTFLoader()
  .setKTX2Loader(characterKtx2)
  .setMeshoptDecoder(MeshoptDecoder);
let characterRoot=null;
let idleLookTimer=0;
characterLoader.load(
  'https://tevy.dev/models/casual-walker/v1/lod1.glb',
  gltf=>{
    const model=gltf.scene;
    // 资源朝向 +Z，游戏前进方向为本地 -Z。
    model.rotation.y=Math.PI;
    model.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true}});
    player.add(model);
    characterRoot=model;
    fallback.visible=false;
    characterModelLoaded=true;
    characterMixer=new THREE.AnimationMixer(model);
    for(const clip of gltf.animations){
      const key=clip.name.toLowerCase().replace(/[\\s_-]/g,'');
      characterActions[key]=characterMixer.clipAction(clip);
    }
    const idle=characterActions.idle||gltf.animations[0]&&characterMixer.clipAction(gltf.animations[0]);
    if(idle){activeCharacterAction=idle;idle.reset().fadeIn(.25).play()}
    toast('人物已加载：待机、走路、环顾、挥手');
  },
  undefined,
  error=>{
    console.warn('CC0 character load failed; keeping the white mannequin.',error);
    toast('人物模型未加载，暂用白模');
  }
);
function playCharacter(name,speed=1){
  if(!characterMixer)return;
  const next=characterActions[name];
  if(!next)return;
  if(activeCharacterAction!==next){
    next.reset().fadeIn(.18);
    activeCharacterAction?.fadeOut(.18);
    next.play();
    activeCharacterAction=next;
  }
  next.timeScale=speed;
}
let yaw=0,pitch=0,thirdPerson=false,started=false,locked=false,stamina=100,elapsed=0,movePhase=0,toastTimer,sprintActive=false;
const keys={},touch={x:0,y:0,sprint:false,crouch:false,jump:false};let jumpY=0,jumpV=0;
const clock=new THREE.Clock();const $=id=>document.getElementById(id);
function toast(t){$('toast').textContent=t;$('toast').style.opacity=1;clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').style.opacity=0,1500)}
function updateStamina(){ $('staminaText').textContent=Math.round(stamina);$('staminaFill').style.width=stamina+'%'}
function updateCamera(){camera.rotation.order='YXZ';camera.rotation.y=yaw;camera.rotation.x=pitch;if(thirdPerson){const back=new THREE.Vector3(0,2.2,5.2).applyAxisAngle(new THREE.Vector3(0,1,0),yaw);camera.position.copy(player.position).add(back);camera.lookAt(player.position.x,1.25+jumpY,player.position.z)}else{camera.position.set(player.position.x,1.62+jumpY,player.position.z);camera.rotation.order='YXZ';camera.rotation.y=yaw;camera.rotation.x=pitch}}
function start(){started=true;$('start-screen').classList.add('hidden');if(matchMedia('(pointer:fine)').matches)renderer.domElement.requestPointerLock?.();toast('白模训练场已开始')}
$('startButton').addEventListener('click',start);
document.addEventListener('pointerlockchange',()=>locked=document.pointerLockElement===renderer.domElement);
document.addEventListener('mousemove',e=>{if(!locked)return;yaw-=e.movementX*.002;pitch=THREE.MathUtils.clamp(pitch-e.movementY*.002,-1.2,1.2)});
document.addEventListener('keydown',e=>{keys[e.code]=true;if(['Space','ArrowUp','ArrowDown'].includes(e.code))e.preventDefault();if(e.code==='Escape')locked=false});
document.addEventListener('keyup',e=>keys[e.code]=false);
let lookPointer=null,lastLookX=0,lastLookY=0;
renderer.domElement.addEventListener('pointerdown',e=>{if(e.pointerType==='touch'&&e.clientX>innerWidth*.38){lookPointer=e.pointerId;lastLookX=e.clientX;lastLookY=e.clientY;renderer.domElement.setPointerCapture(e.pointerId)}else if(e.pointerType==='mouse'&&started&&!locked)renderer.domElement.requestPointerLock?.()});
renderer.domElement.addEventListener('pointermove',e=>{if(e.pointerId!==lookPointer)return;const sens=Number(localStorage.getItem('mujin-sens')||100)/100;yaw-=(e.clientX-lastLookX)*.006*sens;pitch=THREE.MathUtils.clamp(pitch-(e.clientY-lastLookY)*.006*sens,-1.2,1.2);lastLookX=e.clientX;lastLookY=e.clientY});
function endLook(e){if(e.pointerId===lookPointer)lookPointer=null}renderer.domElement.addEventListener('pointerup',endLook);renderer.domElement.addEventListener('pointercancel',endLook);

// 虚拟摇杆
const zone=$('stick-zone'),knob=$('stick-knob');let stickId=null,stickCenter={x:0,y:0};
zone.addEventListener('pointerdown',e=>{stickId=e.pointerId;const r=$('stick-base').getBoundingClientRect();stickCenter={x:r.left+r.width/2,y:r.top+r.height/2};zone.setPointerCapture(e.pointerId);moveStick(e)});
zone.addEventListener('pointermove',e=>{if(e.pointerId===stickId)moveStick(e)});
function moveStick(e){const dx=e.clientX-stickCenter.x,dy=e.clientY-stickCenter.y,len=Math.hypot(dx,dy),max=43,k=Math.min(1,max/(len||1));touch.x=dx*k/max;touch.y=-dy*k/max;knob.style.transform='translate('+dx*k+'px,'+dy*k+'px)'}
function releaseStick(e){if(e.pointerId!==stickId)return;stickId=null;touch.x=touch.y=0;knob.style.transform='translate(0,0)'}zone.addEventListener('pointerup',releaseStick);zone.addEventListener('pointercancel',releaseStick);
document.querySelectorAll('#actions button').forEach(btn=>{const action=btn.dataset.action;btn.addEventListener('pointerdown',e=>{e.preventDefault();btn.setPointerCapture(e.pointerId);touch[action]=true;btn.classList.add('active')});const off=()=>{touch[action]=false;btn.classList.remove('active')};btn.addEventListener('pointerup',off);btn.addEventListener('pointercancel',off);btn.addEventListener('lostpointercapture',off)});

// 触控按钮可拖动；大小、透明度、灵敏度设置本地保存
const actionPanel=$('actions');let drag=null;
document.querySelectorAll('#actions button').forEach(btn=>{btn.addEventListener('pointerdown',e=>{if(e.pointerType==='mouse'&&e.button!==0)return;drag={btn,id:e.pointerId,x:e.clientX,y:e.clientY,left:btn.offsetLeft,top:btn.offsetTop,moved:false};});btn.addEventListener('pointermove',e=>{if(!drag||drag.btn!==btn||drag.id!==e.pointerId)return;if(Math.hypot(e.clientX-drag.x,e.clientY-drag.y)>12){drag.moved=true;btn.style.position='fixed';btn.style.left=(e.clientX-btn.offsetWidth/2)+'px';btn.style.top=(e.clientY-btn.offsetHeight/2)+'px';btn.style.right='auto';btn.style.bottom='auto'}});const finish=()=>{if(drag?.btn===btn){if(drag.moved){const layout=JSON.parse(localStorage.getItem('mujin-layout')||'{}');layout[btn.dataset.action]={left:btn.style.left,top:btn.style.top};localStorage.setItem('mujin-layout',JSON.stringify(layout))}drag=null}};btn.addEventListener('pointerup',finish);btn.addEventListener('pointercancel',finish)});
function loadPrefs(){const opacity=localStorage.getItem('mujin-opacity')||72,size=localStorage.getItem('mujin-size')||64,sens=localStorage.getItem('mujin-sens')||100;$('opacity').value=opacity;$('buttonSize').value=size;$('sensitivity').value=sens;applyPrefs();const layout=JSON.parse(localStorage.getItem('mujin-layout')||'{}');for(const [id,p] of Object.entries(layout)){const b=document.querySelector('[data-action="'+id+'"]');if(b){b.style.position='fixed';b.style.left=p.left;b.style.top=p.top;b.style.right='auto';b.style.bottom='auto'}}}
function applyPrefs(){const o=Number($('opacity').value)/100,s=Number($('buttonSize').value);document.querySelectorAll('#actions button').forEach(b=>{b.style.opacity=o;b.style.width=s+'px';b.style.height=s+'px'})}
$('opacity').addEventListener('input',()=>{localStorage.setItem('mujin-opacity',$('opacity').value);applyPrefs()});$('buttonSize').addEventListener('input',()=>{localStorage.setItem('mujin-size',$('buttonSize').value);applyPrefs()});$('sensitivity').addEventListener('input',()=>localStorage.setItem('mujin-sens',$('sensitivity').value));
$('settingsButton').addEventListener('click',()=>$('settings').classList.remove('hidden'));$('closeSettings').addEventListener('click',()=>$('settings').classList.add('hidden'));$('resetLayout').addEventListener('click',()=>{localStorage.removeItem('mujin-layout');document.querySelectorAll('#actions button').forEach(b=>{b.removeAttribute('style')});applyPrefs();toast('按钮布局已恢复')});
$('viewButton').addEventListener('click',()=>{thirdPerson=!thirdPerson;$('viewButton').textContent=thirdPerson?'第一人称视角':'第三人称预览';toast(thirdPerson?'白模第三人称预览':'已切回第一人称')});
function update(dt){if(!started)return;const f=(keys.KeyW||keys.ArrowUp?1:0)-(keys.KeyS||keys.ArrowDown?1:0)+touch.y,s=(keys.KeyD||keys.ArrowRight?1:0)-(keys.KeyA||keys.ArrowLeft?1:0)+touch.x;const crouch=!!(keys.KeyC||touch.crouch),moving=Math.hypot(f,s)>.08;const sprintRequested=!!(keys.ShiftLeft||keys.ShiftRight||touch.sprint)||(touch.y>=.82&&f>0);if(!sprintRequested||crouch||!moving||f<=0)sprintActive=false;else if(!sprintActive&&stamina>20)sprintActive=true;if(stamina<=0)sprintActive=false;const canSprint=sprintActive&&f>0&&!crouch;const speed=crouch?.9:canSprint?5.5:2.2;if(canSprint)stamina=Math.max(0,stamina-4*dt);else if(!moving)stamina=Math.min(100,stamina+5*dt);if(stamina<=0)sprintActive=false;updateStamina();const dir=new THREE.Vector3(s,0,-f).normalize().applyAxisAngle(new THREE.Vector3(0,1,0),yaw);player.position.addScaledVector(dir,speed*dt);player.position.x=THREE.MathUtils.clamp(player.position.x,-380,380);player.position.z=THREE.MathUtils.clamp(player.position.z,-280,280);if(touch.jump||keys.Space){if(jumpY===0)jumpV=5.2;touch.jump=false}jumpV-=14*dt;jumpY=Math.max(0,jumpY+jumpV*dt);if(jumpY===0)jumpV=0;movePhase+=dt*(canSprint?12:moving?7:2);const swing=moving?Math.sin(movePhase)*.55:Math.sin(movePhase)*.025;if(!characterModelLoaded){legs[0].rotation.x=swing;legs[1].rotation.x=-swing;arms[0].rotation.x=-swing*.75;arms[1].rotation.x=swing*.75;torso.rotation.x=crouch?.3:0}else{if(moving){idleLookTimer=0;playCharacter('walk',canSprint?2.45:crouch?.7:1.55)}else{idleLookTimer+=dt;playCharacter(idleLookTimer>7?'lookaround':'idle',1);if(idleLookTimer>12)idleLookTimer=0}}if(characterMixer)characterMixer.update(dt);player.position.y=0;player.rotation.y=yaw;player.visible=thirdPerson;updateCamera();elapsed+=dt;const left=Math.max(0,900-elapsed);$('clock').textContent=String(Math.floor(left/60)).padStart(2,'0')+':'+String(Math.floor(left%60)).padStart(2,'0')}
function animate(){requestAnimationFrame(animate);const dt=Math.min(clock.getDelta(),.05);update(dt);renderer.render(scene,camera)}animate();
loadPrefs();setTimeout(()=>{loading.classList.add('hidden');hud.classList.remove('hidden');if(matchMedia('(pointer:coarse)').matches){started=true;toast('左侧摇杆移动，右侧滑动观察')}else toast('点击画面开始训练')},500);
addEventListener('resize',()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight);renderer.setPixelRatio(Math.min(devicePixelRatio,1.6))});