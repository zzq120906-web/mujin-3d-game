import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

// CC0 1.0 model: Fixed Blade Survival Knife by Mint Modeler.
// The local mesh below is created immediately as a dependable fallback. The CC0
// detailed model replaces it only after the remote GLB has loaded and been validated.
const KNIFE_MODEL_URL = 'https://cdn.mint.gg/owned-artifacts/92793df8b80d1976e4f40a2d357dfaa13f73c07faf11ad608e0dc3894289d05c';

export function createKnifeSystem(rightWrist, notify = () => {}) {
  const mount = new THREE.Group();
  mount.name = 'FirstPersonKnifeMount';
  rightWrist.add(mount);

  const modelPivot = new THREE.Group();
  modelPivot.name = 'KnifeModelPivot';
  mount.add(modelPivot);

  // Seat the grip deeper into the palm; the blade projects forward from the fist.
  const basePosition = new THREE.Vector3(0.032, -0.012, -0.065);
  const baseRotation = new THREE.Euler(-0.02, -0.02, -0.06);

  let equipped = true;
  let attackRemaining = 0;
  let inspectRemaining = 0;
  let attackCooldown = 0;
  let clock = 0;
  let readyBlend = 1;

  function addLocalKnife() {
    const knife = new THREE.Group();
    knife.name = 'LocalFirstPersonKnife';

    const steel = new THREE.MeshStandardMaterial({
      color: 0xb7c0c2, metalness: 0.88, roughness: 0.24
    });
    const edgeSteel = new THREE.MeshStandardMaterial({
      color: 0xe4e8e8, metalness: 0.92, roughness: 0.18
    });
    const darkSteel = new THREE.MeshStandardMaterial({
      color: 0x343b3a, metalness: 0.62, roughness: 0.34
    });
    const grip = new THREE.MeshStandardMaterial({
      color: 0x242a28, roughness: 0.86
    });
    const gripRidge = new THREE.MeshStandardMaterial({
      color: 0x424a46, roughness: 0.8
    });

    const bladeShape = new THREE.Shape();
    bladeShape.moveTo(-0.019, 0.006);
    bladeShape.lineTo(0.019, 0.006);
    bladeShape.lineTo(0.018, 0.165);
    bladeShape.lineTo(0.012, 0.238);
    bladeShape.lineTo(0.001, 0.292);
    bladeShape.lineTo(-0.019, 0.216);
    bladeShape.closePath();

    const blade = new THREE.Mesh(
      new THREE.ExtrudeGeometry(bladeShape, {
        depth: 0.009, bevelEnabled: true, bevelSegments: 2,
        steps: 1, bevelSize: 0.0025, bevelThickness: 0.002
      }),
      steel
    );
    blade.position.z = -0.0045;
    blade.castShadow = true;
    knife.add(blade);

    // Narrow bright edge and a shallow darker fuller give the static mesh readable detail.
    const edge = new THREE.Mesh(new THREE.BoxGeometry(0.0028, 0.205, 0.002), edgeSteel);
    edge.position.set(-0.0168, 0.12, 0.0105);
    knife.add(edge);
    const fuller = new THREE.Mesh(new THREE.BoxGeometry(0.0032, 0.16, 0.0018), darkSteel);
    fuller.position.set(0.002, 0.12, 0.0107);
    knife.add(fuller);

    const guard = new THREE.Mesh(new THREE.BoxGeometry(0.073, 0.014, 0.024), darkSteel);
    guard.position.set(0, -0.003, 0.002);
    guard.castShadow = true;
    knife.add(guard);

    const handle = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.017, 0.108, 5, 10),
      grip
    );
    handle.position.set(0, -0.075, 0);
    handle.castShadow = true;
    knife.add(handle);

    for (const y of [-0.035, -0.073, -0.111]) {
      const ring = new THREE.Mesh(
        new THREE.CylinderGeometry(0.018, 0.018, 0.008, 12),
        gripRidge
      );
      ring.position.set(0, y, 0);
      ring.castShadow = true;
      knife.add(ring);
    }

    for (const y of [-0.052, -0.098]) {
      const pin = new THREE.Mesh(
        new THREE.CylinderGeometry(0.004, 0.004, 0.003, 10),
        edgeSteel
      );
      pin.rotation.x = Math.PI / 2;
      pin.position.set(0, y, -0.017);
      knife.add(pin);
    }

    const pommel = new THREE.Mesh(
      new THREE.CylinderGeometry(0.019, 0.019, 0.018, 12),
      darkSteel
    );
    pommel.position.set(0, -0.143, 0);
    knife.add(pommel);

    // Local Y is the knife's length; rotate it forward into camera -Z.
    knife.rotation.x = -Math.PI / 2;
    modelPivot.add(knife);
    return knife;
  }

  let localModel = addLocalKnife();

  const loader = new GLTFLoader();
  loader.load(
    KNIFE_MODEL_URL,
    (gltf) => {
      const model = gltf.scene;
      model.updateMatrixWorld(true);

      const bounds = new THREE.Box3().setFromObject(model);
      const size = bounds.getSize(new THREE.Vector3());
      const center = bounds.getCenter(new THREE.Vector3());
      const longestAxis = Math.max(size.x, size.y, size.z);

      if (!Number.isFinite(longestAxis) || longestAxis <= 0 || bounds.isEmpty()) {
        console.warn('CC0 knife model has invalid bounds; keeping local model.');
        return;
      }

      // Important: apply the same scale to the center offset. An unscaled center
      // translation can move a 1.9 m source model far outside the first-person view.
      const scale = 0.292 / longestAxis;
      model.scale.setScalar(scale);
      model.rotation.x = -Math.PI / 2;
      model.position.copy(center)
        .multiplyScalar(scale)
        .applyQuaternion(model.quaternion)
        .negate();
      model.position.z += 0.006;
      model.name = 'CC0_Fixed_Blade_Survival_Knife';

      model.traverse((node) => {
        if (node.isMesh) {
          node.castShadow = true;
          node.receiveShadow = true;
          node.frustumCulled = false;
          if (node.material) node.material.side = THREE.DoubleSide;
        }
      });

      modelPivot.remove(localModel);
      localModel = null;
      modelPivot.add(model);
      notify('已加载 CC0 刀具模型');
    },
    undefined,
    (error) => {
      console.warn('CC0 knife model could not be loaded; local knife mesh remains active.', error);
    }
  );

  function attack() {
    if (!equipped || attackCooldown > 0) return;
    attackRemaining = 0.42;
    inspectRemaining = 0;
    attackCooldown = 0.58;
    notify('近战攻击');
  }

  function inspect() {
    if (!equipped) {
      notify('请先装备刀具');
      return;
    }
    inspectRemaining = 1.12;
    attackRemaining = 0;
    notify('刀具检视');
  }

  function toggleEquip() {
    equipped = !equipped;
    attackRemaining = 0;
    inspectRemaining = 0;
    notify(equipped ? '已装备刀具' : '刀具已收起');
  }

  function update(dt, state = {}) {
    clock += dt;
    attackCooldown = Math.max(0, attackCooldown - dt);
    attackRemaining = Math.max(0, attackRemaining - dt);
    inspectRemaining = Math.max(0, inspectRemaining - dt);

    readyBlend = THREE.MathUtils.damp(readyBlend, equipped ? 1 : 0, 14, dt);
    mount.visible = readyBlend > 0.015;

    const moving = !!state.moving;
    const run = !!state.run;
    const sway = moving ? Math.sin(clock * (run ? 13 : 7)) : Math.sin(clock * 1.5) * 0.12;

    const targetPosition = basePosition.clone();
    const targetRotation = new THREE.Euler(
      baseRotation.x + sway * 0.035,
      baseRotation.y + (moving ? sway * 0.06 : 0),
      baseRotation.z + (moving ? sway * 0.055 : 0)
    );

    targetPosition.y += moving ? Math.abs(Math.sin(clock * (run ? 13 : 7))) * 0.009 : 0;
    targetPosition.y -= (1 - readyBlend) * 0.55;

    if (attackRemaining > 0) {
      const progress = 1 - attackRemaining / 0.42;
      const weight = Math.sin(progress * Math.PI);
      targetPosition.y += 0.095 * weight;
      targetPosition.z -= 0.105 * weight;
      targetRotation.x -= 0.78 * weight;
      targetRotation.y += 0.72 * weight;
      targetRotation.z += 0.42 * weight;
    } else if (inspectRemaining > 0) {
      const progress = 1 - inspectRemaining / 1.12;
      const weight = Math.sin(progress * Math.PI);
      targetPosition.x -= 0.105 * weight;
      targetPosition.y += 0.115 * weight;
      targetPosition.z -= 0.035 * weight;
      targetRotation.x += 0.42 * weight;
      targetRotation.y += 0.92 * weight;
      targetRotation.z -= 0.72 * weight;
    }

    const blend = 1 - Math.exp(-16 * dt);
    mount.position.lerp(targetPosition, blend);
    mount.rotation.x = THREE.MathUtils.lerp(mount.rotation.x, targetRotation.x, blend);
    mount.rotation.y = THREE.MathUtils.lerp(mount.rotation.y, targetRotation.y, blend);
    mount.rotation.z = THREE.MathUtils.lerp(mount.rotation.z, targetRotation.z, blend);
  }

  return {
    attack,
    inspect,
    toggleEquip,
    update,
    isEquipped: () => equipped
  };
}
