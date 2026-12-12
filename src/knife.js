import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

// CC0 1.0 model: Fixed Blade Survival Knife by Mint Modeler.
// Source and license notes: assets/knives/README.md
const KNIFE_MODEL_URL = 'https://cdn.mint.gg/owned-artifacts/92793df8b80d1976e4f40a2d357dfaa13f73c07faf11ad608e0dc3894289d05c';

export function createKnifeSystem(rightWrist, notify = () => {}) {
  const mount = new THREE.Group();
  mount.name = 'FirstPersonKnifeMount';
  rightWrist.add(mount);

  const modelPivot = new THREE.Group();
  modelPivot.name = 'KnifeModelPivot';
  mount.add(modelPivot);

  const basePosition = new THREE.Vector3(-0.035, -0.055, -0.105);
  const baseRotation = new THREE.Euler(-0.08, -0.08, -0.12);

  let equipped = true;
  let attackRemaining = 0;
  let inspectRemaining = 0;
  let attackCooldown = 0;
  let clock = 0;
  let readyBlend = 1;

  function addProceduralFallback() {
    const fallback = new THREE.Group();
    fallback.name = 'KnifeFallback';

    const steel = new THREE.MeshStandardMaterial({
      color: 0x9fa8a8, metalness: 0.82, roughness: 0.28
    });
    const darkSteel = new THREE.MeshStandardMaterial({
      color: 0x424947, metalness: 0.48, roughness: 0.52
    });
    const grip = new THREE.MeshStandardMaterial({
      color: 0x292f2d, roughness: 0.82
    });

    const bladeShape = new THREE.Shape();
    bladeShape.moveTo(-0.014, 0);
    bladeShape.lineTo(0.014, 0);
    bladeShape.lineTo(0.014, 0.125);
    bladeShape.lineTo(0.006, 0.163);
    bladeShape.lineTo(0, 0.184);
    bladeShape.lineTo(-0.014, 0.125);
    bladeShape.close();

    const blade = new THREE.Mesh(
      new THREE.ExtrudeGeometry(bladeShape, {
        depth: 0.006, bevelEnabled: true, bevelSegments: 1,
        steps: 1, bevelSize: 0.002, bevelThickness: 0.002
      }),
      steel
    );
    blade.position.z = -0.003;
    blade.castShadow = true;
    fallback.add(blade);

    const handle = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.016, 0.078, 4, 8),
      grip
    );
    handle.position.y = -0.057;
    handle.castShadow = true;
    fallback.add(handle);

    const guard = new THREE.Mesh(
      new THREE.BoxGeometry(0.058, 0.009, 0.018),
      darkSteel
    );
    guard.position.y = -0.001;
    guard.castShadow = true;
    fallback.add(guard);

    for (const y of [-0.083, -0.042]) {
      const pin = new THREE.Mesh(
        new THREE.CylinderGeometry(0.004, 0.004, 0.003, 8),
        steel
      );
      pin.rotation.x = Math.PI / 2;
      pin.position.set(0, y, -0.018);
      fallback.add(pin);
    }

    fallback.rotation.x = -Math.PI / 2;
    modelPivot.add(fallback);
  }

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

      if (!Number.isFinite(longestAxis) || longestAxis <= 0) {
        addProceduralFallback();
        return;
      }

      // Center the mesh, then orient its long Y axis toward the view direction.
      model.position.sub(center);
      model.scale.setScalar(0.285 / longestAxis);
      model.rotation.x = -Math.PI / 2;
      model.name = 'CC0_Fixed_Blade_Survival_Knife';

      model.traverse((node) => {
        if (node.isMesh) {
          node.castShadow = true;
          node.receiveShadow = true;
          if (node.material) {
            node.material.side = THREE.DoubleSide;
          }
        }
      });

      modelPivot.add(model);
    },
    undefined,
    (error) => {
      console.warn('CC0 knife model could not be loaded; using local fallback.', error);
      addProceduralFallback();
      notify('外部刀具模型暂不可用，已启用内置备用模型');
    }
  );

  function attack() {
    if (!equipped || attackCooldown > 0) return;
    attackRemaining = 0.42;
    inspectRemaining = 0;
    attackCooldown = 0.58;
    notify('近战攻击动作');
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
