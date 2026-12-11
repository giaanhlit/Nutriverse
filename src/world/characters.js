import * as THREE from 'three';
import { cloneRebuildAsset } from './assetRegistry.js';

function tagNpcMeshes(root, npcId) {
  root.traverse((c) => {
    if (!c.isMesh) return;
    c.castShadow = true;
    c.receiveShadow = true;
    c.layers.enable(1);
    c.userData.npcId = npcId;
  });
}

function collectRigPivots(root) {
  const byName = new Map();
  root.traverse((obj) => {
    if (obj.name) byName.set(obj.name, obj);
  });
  return {
    torso: byName.get('Torso') || null,
    head: byName.get('Head') || null,
    armL: byName.get('ArmL') || null,
    armR: byName.get('ArmR') || null,
    forearmL: byName.get('ForearmL') || null,
    forearmR: byName.get('ForearmR') || null,
    legL: byName.get('LegL') || null,
    legR: byName.get('LegR') || null,
    sprout: byName.get('Accessory_Sprout') || null,
    capCrown: byName.get('CapCrown') || null,
    spores: byName.get('SporeGroup') || null
  };
}

function makeFallbackBox(color, height) {
  const g = new THREE.Group();
  const m = new THREE.Mesh(
    new THREE.CylinderGeometry(0.22, 0.25, height, 14),
    new THREE.MeshStandardMaterial({ color, roughness: 0.55 })
  );
  m.position.y = height * 0.5;
  g.add(m);
  return g;
}

export function createBibiCharacter() {
  const group = new THREE.Group();
  group.name = 'npc_bibi';
  const model = cloneRebuildAsset('char_bibi', { cloneGeometry: false, cloneMaterials: false }) || makeFallbackBox(0x22b573, 1.15);
  group.add(model);
  const rig = collectRigPivots(model);
  // Natural friendly explorer resting arm posture
  if (rig.armL) rig.armL.rotation.z = -0.14;
  if (rig.armR) rig.armR.rotation.z = 0.22;
  group.userData.npcId = 'bibi';
  group.userData.animParts = rig;
  tagNpcMeshes(group, 'bibi');
  return group;
}

export function createProfessorNutriCharacter() {
  const group = new THREE.Group();
  group.name = 'npc_professor';
  const model = cloneRebuildAsset('char_professor', { cloneGeometry: false, cloneMaterials: false }) || makeFallbackBox(0xffffff, 1.65);
  group.add(model);
  const rig = collectRigPivots(model);
  // Hold digital Nutri Tablet up casually in left hand
  if (rig.armL) {
    rig.armL.rotation.x = -0.36;
    rig.armL.rotation.z = -0.10;
  }
  if (rig.forearmL) rig.forearmL.rotation.x = -0.62;
  if (rig.armR) rig.armR.rotation.z = 0.14;
  group.userData.npcId = 'professor';
  group.userData.animParts = rig;
  tagNpcMeshes(group, 'professor');
  return group;
}

export function createMrGermCharacter() {
  const group = new THREE.Group();
  group.name = 'npc_mr_germ';
  const model = cloneRebuildAsset('char_mr_germ', { cloneGeometry: false, cloneMaterials: false }) || makeFallbackBox(0x9b5de5, 1.05);
  group.add(model);
  const rig = collectRigPivots(model);
  if (rig.armL) rig.armL.rotation.z = -0.35;
  if (rig.armR) rig.armR.rotation.z = 0.35;
  group.userData.npcId = 'mr_germ';
  group.userData.animParts = rig;
  tagNpcMeshes(group, 'mr_germ');
  return group;
}

export function createCashierCharacter() {
  const group = new THREE.Group();
  group.name = 'npc_cashier';
  const model = cloneRebuildAsset('char_cashier', { cloneGeometry: false, cloneMaterials: false }) || makeFallbackBox(0x1ea36a, 1.55);
  group.add(model);
  const rig = collectRigPivots(model);
  if (rig.armL) rig.armL.rotation.z = -0.12;
  if (rig.armR) rig.armR.rotation.z = 0.18;
  group.userData.npcId = 'cashier';
  group.userData.animParts = rig;
  tagNpcMeshes(group, 'cashier');
  return group;
}

export function createNutriSealMesh() {
  const group = new THREE.Group();
  group.name = 'nutri_seal_emblem';
  const model = cloneRebuildAsset('nutri_seal', { cloneGeometry: false, cloneMaterials: false });
  if (model) {
    group.add(model);
  } else {
    const disc = new THREE.Mesh(
      new THREE.CylinderGeometry(0.24, 0.24, 0.08, 24),
      new THREE.MeshStandardMaterial({ color: 0xffd166, metalness: 0.45, roughness: 0.25 })
    );
    disc.rotation.x = Math.PI / 2;
    group.add(disc);
  }
  return group;
}

export function createNutriPedestalMesh() {
  const group = new THREE.Group();
  group.name = 'nutri_seal_pedestal';
  const model = cloneRebuildAsset('nutri_pedestal', { cloneGeometry: false, cloneMaterials: false });
  if (model) {
    model.traverse((c) => {
      if (c.isMesh) {
        c.castShadow = true;
        c.receiveShadow = true;
      }
    });
    group.add(model);
  } else {
    const base = new THREE.Mesh(
      new THREE.CylinderGeometry(0.55, 0.65, 0.85, 24),
      new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.35 })
    );
    base.position.y = 0.425;
    group.add(base);
  }
  return group;
}

export function animateCharacters(characters, elapsed, activeSpeakerId = null) {
  if (!characters) return;

  if (characters.bibi) {
    const rig = characters.bibi.userData.animParts || {};
    const talking = activeSpeakerId === 'bibi';
    const bounce = talking ? Math.abs(Math.sin(elapsed * 8.5)) * 0.045 : Math.sin(elapsed * 2.4) * 0.014;
    characters.bibi.position.y = bounce;

    if (rig.torso) rig.torso.rotation.y = Math.sin(elapsed * 1.4) * 0.06;
    if (rig.head) {
      rig.head.rotation.y = Math.sin(elapsed * 1.9) * 0.16;
      rig.head.rotation.x = talking ? Math.sin(elapsed * 9.0) * 0.08 : Math.sin(elapsed * 2.2) * 0.04;
    }
    if (rig.armR) {
      // Friendly wave cycle (+ celebratory energetic wave while talking!)
      rig.armR.rotation.z = 2.15 + Math.sin(elapsed * (talking ? 8.5 : 4.2)) * 0.34;
      rig.armR.rotation.x = -0.18;
    }
    if (rig.forearmR) {
      rig.forearmR.rotation.z = Math.sin(elapsed * 4.2 + 0.5) * 0.18;
    }
    if (rig.armL) rig.armL.rotation.z = -0.16 + Math.sin(elapsed * 2.4) * 0.05;
    if (rig.sprout) rig.sprout.rotation.z = Math.sin(elapsed * 3.8) * 0.14;
  }

  if (characters.professor) {
    const rig = characters.professor.userData.animParts || {};
    const talking = activeSpeakerId === 'professor';
    characters.professor.position.y = talking ? Math.abs(Math.sin(elapsed * 6.5)) * 0.022 : 0;

    if (rig.head) {
      rig.head.rotation.y = Math.sin(elapsed * 1.2 + 1.0) * 0.14;
      rig.head.rotation.x = talking ? Math.sin(elapsed * 7.5) * 0.06 : Math.sin(elapsed * 1.8) * 0.035;
    }
    if (rig.armR) {
      rig.armR.rotation.x = talking ? -0.68 + Math.sin(elapsed * 6.0) * 0.16 : -0.22 + Math.sin(elapsed * 1.6) * 0.06;
      rig.armR.rotation.z = 0.16 + Math.sin(elapsed * 1.6) * 0.04;
    }
    if (rig.armL) {
      rig.armL.rotation.x = -0.34 + Math.sin(elapsed * 1.6) * 0.03;
    }
  }

  if (characters.cashier) {
    const rig = characters.cashier.userData.animParts || {};
    const talking = activeSpeakerId === 'cashier';
    characters.cashier.position.y = talking ? Math.abs(Math.sin(elapsed * 7.2)) * 0.025 : 0;

    if (rig.head) {
      rig.head.rotation.y = Math.sin(elapsed * 1.6 + 2.0) * 0.16;
      rig.head.rotation.x = talking ? Math.sin(elapsed * 7.0) * 0.06 : 0;
    }
    if (rig.armR) {
      rig.armR.rotation.z = 0.55 + Math.sin(elapsed * (talking ? 6.5 : 3.2)) * 0.25;
      rig.armR.rotation.x = -0.25;
    }
    if (rig.armL) rig.armL.rotation.z = -0.14 + Math.sin(elapsed * 2.0) * 0.04;
  }

  if (characters.mrGerm && characters.mrGerm.visible) {
    const rig = characters.mrGerm.userData.animParts || {};
    const talking = activeSpeakerId === 'mr_germ';
    characters.mrGerm.position.y = Math.abs(Math.sin(elapsed * 3.8)) * 0.065;
    if (rig.torso) rig.torso.rotation.y = Math.sin(elapsed * 2.2) * 0.18;
    if (rig.head) rig.head.rotation.z = Math.sin(elapsed * 3.1) * 0.07;
    if (rig.armL) rig.armL.rotation.z = -0.42 + Math.sin(elapsed * 5.0) * 0.22;
    if (rig.armR) rig.armR.rotation.z = 0.42 - Math.sin(elapsed * 5.0) * 0.22;
    if (rig.spores) rig.spores.rotation.y = elapsed * 1.4;
    if (rig.capCrown) rig.capCrown.rotation.z = Math.sin(elapsed * 4.5) * (talking ? 0.14 : 0.06);
  }
}
