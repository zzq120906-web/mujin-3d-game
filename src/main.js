import * as THREE from 'three';
import './style.css';

const app=document.querySelector('#app'),loading=document.querySelector('#loading'),hud=document.querySelector('#hud');
const scene=new THREE.Scene();
scene.background=new THREE.Color(0xd9d9d6);
scene.fog=new THREE.Fog(0xd9d9d6,110,430);
const camera=new THREE.PerspectiveCamera(72,innerWidth/innerHeight,.1,700);
camera.position.set(0,1.68,16);
const renderer=new THREE.WebGLRenderer({antialias:true,powerPreference:'high-performance'});
renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));
renderer.setSize(innerWidth,innerHeight);
renderer.outputColorSpace=THREE.SRGBColorSpace;
renderer.toneMapping=THREE.ACESFilmicToneMapping;
app.prepend(renderer.domElement);
scene.add(new THREE.HemisphereLight(0xffffff,0x777777,2.1));
const sun=new THREE.DirectionalLight(0xffffff,1.7);sun.position.set(-35,70,25);scene.add(sun);

// 灰白马赛克白模：规则方格地表 + 不同灰度的体块建筑。
const tileGeo=new THREE.PlaneGeometry(10,10);
const tileMats=[0xe9e9e6,0xd4d4d1,0xbfc0bd,0xf5f5f2].map(c=>new THREE.MeshStandardMaterial({color:c,roughness:1}));
for(let x=-40;x<40;x++)for(let z=-30;z<30;z++){
 const tile=new THREE.Mesh(tileGeo,tileMats[(Math.abs(x*7+z*13)+((x*z)%3+3))%4]);
 tile.rotation.x=-Math.PI/2;tile.position.set(x*10,.0,z*10);scene.add(tile);
}
const grid=new THREE.GridHelper(800,80,0x888888,0xb8b8b8);grid.position.y=.025;grid.material.transparent=true;grid.material.opacity=.28;scene.add(grid);
function block(x,z,w,d,h,shade=0xc8c8c5){
 const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),new THREE.MeshStandardMaterial({color:shade,roughness:1}));
 m.position.set(x,h/2,z);m.castShadow=true;m.receiveShadow=true;scene.add(m);
 const roof=new THREE.Mesh(new THREE.BoxGeometry(w+.18,.12,d+.18),new THREE.MeshStandardMaterial({color:0xf0f0ed,roughness:1}));
 roof.position.set(x,h+.06,z);scene.add(roof);
}
for(let i=0;i<16;i++){const x=((i%4)-1.5)*34-12,z=(Math.floor(i/4)-1.5)*38-22;block(x,z,13+(i%3)*3,11+(i%2)*4,5+(i%4)*2,[0xc5c5c2,0xd9d9d6,0xb8b8b5][i%3])}
for(let i=0;i<10;i++)block(-155+i*34,95,18,14,4+(i%3)*2,0xd1d1ce);
function road(x,z,w,d){const m=new THREE.Mesh(new THREE.PlaneGeometry(w,d),new THREE.MeshStandardMaterial({color:0xaaaaa7,roughness:1}));m.rotation.x=-Math.PI/2;m.position.set(x,.04,z);scene.add(m)}
road(0,0,16,600);road(-90,0,230,12);road(90,-70,220,12);

// 第一人称双手：固定在相机空间，随走路/跑步自然反向摆臂。
const hands=new THREE.Group();camera.add(hands);scene.add(camera);
const sleeveMat=new THREE.MeshStandardMaterial({color:0x777b79,roughness:.95});
const gloveMat=new THREE.MeshStandardMaterial({color:0xb8b9b5,roughness:.9});
const armPivots=[];
for(const side of [-1,1]){
 const pivot=new THREE.Group();pivot.position.set(side*.34,-.34,-.62);hands.add(pivot);armPivots.push(pivot);
 const sleeve=new THREE.Mesh(new THREE.CylinderGeometry(.085,.105,.48,8),sleeveMat);sleeve.rotation.x=-.25;sleeve.position.set(0,-.17,0);pivot.add(sleeve);
 const hand=new THREE.Mesh(new THREE.BoxGeometry(.14,.13,.19),gloveMat);hand.position.set(0,-.42,-.025);pivot.add(hand);
 const thumb=new THREE.Mesh(new THREE.BoxGeometry(.055,.11,.08),gloveMat);thumb.position.set(side*.075,-.4,-.01);pivot.add(thumb);
}
let yaw=0,pitch=0,started=false,locked=false,elapsed=0,movePhase=0,stamina=100,jumpY=0,jumpV=0,toastTimer;
const keys={},touch={x:0,y:0,prone:false,crouch:false,jump:false,vault:false};
const clock=new THREE.Clock();
const $=id=>document.getElementById(id);
function toast(t){$('toast').textContent=t;$('toast').style.opacity=1;clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').style.opacity=0,1500)}
function updateStamina(){$('staminaText').textContent=Math.round(stamina);$('staminaFill').style.width=stamina+'%'}
function start(){started=true;$('start-screen').classList.add('hidden');if(matchMedia('(pointer:fine)').matches)renderer.domElement.requestPointerLock?.();toast('第一人称训练开始')}
$('startButton').addEventListener('click',start);
document.addEventListener('pointerlockchange',()=>locked=document.pointerLockElement===renderer.domElement);
document.addEventListener('mousemove',e=>{if(!locked)return;yaw-=e.movementX*.0022;pitch=THREE.MathUtils.clamp(pitch-e.movementY*.0022,-1.25,1.25)});
document.addEventListener('keydown',e=>{keys[e.code]=true;if(['Space','ArrowUp','ArrowDown'].includes(e.code))e.preventDefault()});
document.addEventListener('keyup',e=>keys[e.code]=false);

// 右半屏拖动视角，独立 pointer id，避免与左摇杆互相抢输入。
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

// 左侧摇杆：小幅推行走，大幅推自动跑步；前后左右均为模拟量。
const zone=$('stick-zone'),knob=$('stick-knob');let stickId=null,stickCenter={x:0,y:0};
zone.addEventListener('pointerdown',e=>{if(editing)return;stickId=e.pointerId;const r=$('stick-base').getBoundingClientRect();stickCenter={x:r.left+r.width/2,y:r.top+r.height/2};zone.setPointerCapture(e.pointerId);moveStick(e)});
zone.addEventListener('pointermove',e=>{if(e.pointerId===stickId)moveStick(e)});
function moveStick(e){const dx=e.clientX-stickCenter.x,dy=e.clientY-stickCenter.y,len=Math.hypot(dx,dy),max=47,k=Math.min(1,max/(len||1));touch.x=dx*k/max;touch.y=-dy*k/max;knob.style.transform='translate('+dx*k+'px,'+dy*k+'px)'}
function releaseStick(e){if(e.pointerId!==stickId)return;stickId=null;touch.x=touch.y=0;knob.style.transform='translate(0,0)'}
zone.addEventListener('pointerup',releaseStick);zone.addEventListener('pointercancel',releaseStick);

// 动作键采用按下/松开状态；跳跃按钮兼作翻越触发入口（后续接入障碍检测）。
document.querySelectorAll('#actions button').forEach(btn=>{
 const action=btn.dataset.action;
 btn.addEventListener('pointerdown',e=>{if(editing){beginButtonDrag(e,btn);return}e.preventDefault();btn.setPointerCapture(e.pointerId);touch[action]=true;btn.classList.add('active')});
 const off=()=>{touch[action]=false;btn.classList.remove('active')};
 btn.addEventListener('pointerup',e=>{if(editing){endButtonDrag(e,btn);return}off()});
 btn.addEventListener('pointercancel',off);btn.addEventListener('lostpointercapture',off);
});

// 键位编辑采用草稿：拖动/尺寸/透明度仅在点保存后生效；退出时询问是否保存。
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
function beginEdit(){editing=true;dirty=false;draft={layout:readLayout(),size:Number(localStorage.getItem('mujin-size')||64),opacity:Number(localStorage.getItem('mujin-opacity')||78)};$('settings').classList.remove('hidden');$('editorHint').textContent='拖动按钮调整位置；调整完成后点击保存';$('buttonSize').value=draft.size;$('opacity').value=draft.opacity;actionButtons.forEach(b=>b.classList.add('editing'))}
function previewDraft(){actionButtons.forEach(b=>{b.style.width=draft.size+'px';b.style.height=draft.size+'px';b.style.opacity=draft.opacity/100});dirty=true}
function beginButtonDrag(e,btn){drag={btn,id:e.pointerId,x:e.clientX,y:e.clientY,left:btn.getBoundingClientRect().left,top:btn.getBoundingClientRect().top,moved:false};btn.setPointerCapture(e.pointerId)}
function endButtonDrag(e,btn){if(!drag||drag.btn!==btn||drag.id!==e.pointerId)return;drag=null}
document.addEventListener('pointermove',e=>{
 if(!editing||!drag||drag.id!==e.pointerId)return;
 const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
 if(Math.hypot(dx,dy)>3){drag.moved=true;const left=THREE.MathUtils.clamp(drag.left+dx,4,innerWidth-btnWidth(drag.btn)-4),top=THREE.MathUtils.clamp(drag.top+dy,60,innerHeight-btnHeight(drag.btn)-4);drag.btn.style.position='fixed';drag.btn.style.left=left+'px';drag.btn.style.top=top+'px';drag.btn.style.right='auto';drag.btn.style.bottom='auto';draft.layout[drag.btn.dataset.action]={left:left+'px',top:top+'px'};dirty=true}
});
function btnWidth(b){return b.getBoundingClientRect().width}function btnHeight(b){return b.getBoundingClientRect().height}
$('buttonSize').addEventListener('input',()=>{draft.size=Number($('buttonSize').value);previewDraft()});
$('opacity').addEventListener('input',()=>{draft.opacity=Number($('opacity').value);previewDraft()});
$('sensitivity').value=localStorage.getItem('mujin-sens')||100;
$('sensitivity').addEventListener('input',()=>{localStorage.setItem('mujin-sens',$('sensitivity').value)});
$('gear').addEventListener('click',beginEdit);
$('saveKeys').addEventListener('click',()=>{
 localStorage.setItem('mujin-layout',JSON.stringify(draft.layout));localStorage.setItem('mujin-size',String(draft.size));localStorage.setItem('mujin-opacity',String(draft.opacity));applySavedLayout();dirty=false;editing=false;$('settings').classList.add('hidden');actionButtons.forEach(b=>b.classList.remove('editing'));toast('新键位已保存');
});
$('exitEditor').addEventListener('click',()=>{
 if(dirty){$('confirmExit').classList.remove('hidden')}else closeEditor(false);
});
$('saveExit').addEventListener('click',()=>{$('saveKeys').click()});
$('discardExit').addEventListener('click',()=>{applySavedLayout();closeEditor(true)});
$('cancelExit').addEventListener('click',()=>$('confirmExit').classList.add('hidden'));
function closeEditor(discard){$('confirmExit').classList.add('hidden');$('settings').classList.add('hidden');editing=false;dirty=false;drag=null;actionButtons.forEach(b=>b.classList.remove('editing'));if(discard)toast('未保存的键位修改已放弃')}
$('resetKeys').addEventListener('click',()=>{draft.layout={};draft.size=64;draft.opacity=78;$('buttonSize').value=64;$('opacity').value=78;actionButtons.forEach(b=>{b.style.position='';b.style.left='';b.style.top='';b.style.right='';b.style.bottom=''});previewDraft()});
applySavedLayout();

function update(dt){
 if(!started)return;
 const f=(keys.KeyW||keys.ArrowUp?1:0)-(keys.KeyS||keys.ArrowDown?1:0)+touch.y;
 const s=(keys.KeyD||keys.ArrowRight?1:0)-(keys.KeyA||keys.ArrowLeft?1:0)+touch.x;
 const mag=Math.min(1,Math.hypot(f,s));
 const moving=mag>.08,prone=!!(keys.KeyZ||touch.prone),crouch=!!(keys.KeyC||touch.crouch);
 const run=mag>=.58&&!prone&&!crouch&&f>0;
 const speed=prone?.55:crouch?1.05:run?5.4:moving?2.0:0;
 if(run)stamina=Math.max(0,stamina-4*dt);else if(!moving)stamina=Math.min(100,stamina+5*dt);
 if(stamina<=0&&run)stamina=0;
 updateStamina();
 const dir=new THREE.Vector3(s,0,-f);if(dir.lengthSq()>1)dir.normalize();dir.applyAxisAngle(new THREE.Vector3(0,1,0),yaw);
 camera.position.addScaledVector(dir,speed*dt);
 camera.position.x=THREE.MathUtils.clamp(camera.position.x,-390,390);camera.position.z=THREE.MathUtils.clamp(camera.position.z,-290,290);
 const jumpPressed=touch.jump||touch.vault||keys.Space;
 if(jumpPressed&&jumpY===0&&!prone){jumpV=touch.vault?6.2:5.2;touch.jump=false;touch.vault=false}
 jumpV-=14*dt;jumpY=Math.max(0,jumpY+jumpV*dt);if(jumpY===0)jumpV=0;
 camera.position.y=1.68+(prone?-.95:crouch?-.48:0)+jumpY;
 camera.rotation.order='YXZ';camera.rotation.y=yaw;camera.rotation.x=pitch;
 movePhase+=dt*(run?13:moving?7:2);
 const swing=moving?Math.sin(movePhase)*(run?.42:.24):Math.sin(movePhase)*.012;
 armPivots[0].rotation.x=swing;armPivots[1].rotation.x=-swing;
 armPivots[0].rotation.z=.08;armPivots[1].rotation.z=-.08;
 hands.position.y=prone?-.22:crouch?-.12:0;
 elapsed+=dt;const left=Math.max(0,900-elapsed);$('clock').textContent=String(Math.floor(left/60)).padStart(2,'0')+':'+String(Math.floor(left%60)).padStart(2,'0');
}
function animate(){requestAnimationFrame(animate);const dt=Math.min(clock.getDelta(),.05);update(dt);renderer.render(scene,camera)}
animate();
setTimeout(()=>{loading.classList.add('hidden');hud.classList.remove('hidden');if(matchMedia('(pointer:coarse)').matches){started=true;toast('左侧摇杆：轻推走路，大幅推跑步；右侧按钮控制姿态')}else toast('点击进入，WASD 移动，鼠标观察')},650);
addEventListener('resize',()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight);renderer.setPixelRatio(Math.min(devicePixelRatio,1.5))});
