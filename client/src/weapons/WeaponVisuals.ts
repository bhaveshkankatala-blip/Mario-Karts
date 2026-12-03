import * as THREE from 'three';
import type { ActiveWeaponEntity, WeaponId } from '@shared/types';

export interface WeaponMeshHandle {
  group: THREE.Group;
  type: ActiveWeaponEntity['type'];
  update: (entity: ActiveWeaponEntity, dt: number, time: number, racerPosMap: Map<string, THREE.Vector3>) => void;
  dispose: () => void;
}

export function createWeaponEntityMesh(entity: ActiveWeaponEntity): WeaponMeshHandle {
  const group = new THREE.Group();
  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geos.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    mats.push(m);
    return m;
  };

  let animFn: (e: ActiveWeaponEntity, dt: number, time: number, map: Map<string, THREE.Vector3>) => void = () => {};

  if (entity.type === 'emp_mine') {
    const core = new THREE.Mesh(
      trackGeo(new THREE.OctahedronGeometry(1.05, 0)),
      trackMat(new THREE.MeshStandardMaterial({ color: '#0f172a', emissive: '#00f5ff', emissiveIntensity: 1.8 }))
    );
    const ring = new THREE.Mesh(
      trackGeo(new THREE.TorusGeometry(1.65, 0.14, 8, 22)),
      trackMat(new THREE.MeshBasicMaterial({ color: '#00f5ff', transparent: true, opacity: 0.85 }))
    );
    ring.rotation.x = Math.PI * 0.5;
    group.add(core, ring);
    animFn = (_e, dt, time) => {
      core.rotation.y += dt * 3.2;
      core.rotation.x += dt * 1.5;
      const p = 1 + Math.sin(time * 9) * 0.16;
      ring.scale.setScalar(p);
    };
  } else if (entity.type === 'homing_orb') {
    const core = new THREE.Mesh(
      trackGeo(new THREE.SphereGeometry(0.9, 16, 14)),
      trackMat(new THREE.MeshBasicMaterial({ color: '#ff2bd6' }))
    );
    const r1 = new THREE.Mesh(
      trackGeo(new THREE.TorusGeometry(1.35, 0.12, 8, 20)),
      trackMat(new THREE.MeshBasicMaterial({ color: '#00f5ff' }))
    );
    const r2 = new THREE.Mesh(
      trackGeo(new THREE.TorusGeometry(1.35, 0.12, 8, 20)),
      trackMat(new THREE.MeshBasicMaterial({ color: '#facc15' }))
    );
    r2.rotation.x = Math.PI * 0.5;
    group.add(core, r1, r2);
    animFn = (_e, dt) => {
      r1.rotation.x += dt * 8;
      r1.rotation.y += dt * 6;
      r2.rotation.y -= dt * 9;
      r2.rotation.z += dt * 7;
    };
  } else if (entity.type === 'ricochet_disc') {
    const disc = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(1.35, 1.35, 0.24, 24)),
      trackMat(new THREE.MeshBasicMaterial({ color: '#22d3ee' }))
    );
    const rim = new THREE.Mesh(
      trackGeo(new THREE.TorusGeometry(1.42, 0.16, 8, 24)),
      trackMat(new THREE.MeshBasicMaterial({ color: '#ffffff' }))
    );
    rim.rotation.x = Math.PI * 0.5;
    group.add(disc, rim);
    animFn = (_e, dt) => {
      group.rotation.y += dt * 16;
    };
  } else if (entity.type === 'gravity_well') {
    const radius = entity.radius ?? 9;
    const core = new THREE.Mesh(
      trackGeo(new THREE.SphereGeometry(1.6, 16, 14)),
      trackMat(new THREE.MeshBasicMaterial({ color: '#090218' }))
    );
    const field = new THREE.Mesh(
      trackGeo(new THREE.SphereGeometry(radius, 18, 14)),
      trackMat(
        new THREE.MeshBasicMaterial({
          color: '#a855f7',
          wireframe: true,
          transparent: true,
          opacity: 0.38,
        })
      )
    );
    const acc1 = new THREE.Mesh(
      trackGeo(new THREE.TorusGeometry(radius * 0.65, 0.22, 8, 30)),
      trackMat(new THREE.MeshBasicMaterial({ color: '#d946ef', transparent: true, opacity: 0.8 }))
    );
    acc1.rotation.x = Math.PI * 0.45;
    group.add(core, field, acc1);
    animFn = (_e, dt, time) => {
      field.rotation.y -= dt * 2.2;
      acc1.rotation.z += dt * 6.5;
      const s = 0.92 + Math.sin(time * 10) * 0.08;
      field.scale.setScalar(s);
    };
  } else if (entity.type === 'apex_drone') {
    const body = new THREE.Mesh(
      trackGeo(new THREE.ConeGeometry(1.0, 2.8, 4)),
      trackMat(new THREE.MeshStandardMaterial({ color: '#ef4444', emissive: '#ff1744', emissiveIntensity: 1.7 }))
    );
    body.rotation.x = -Math.PI * 0.5;
    const wing = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(3.8, 0.16, 1.1)),
      trackMat(new THREE.MeshBasicMaterial({ color: '#f8fafc' }))
    );
    const beam = new THREE.Mesh(
      trackGeo(new THREE.ConeGeometry(1.8, 7.5, 12, 1, true)),
      trackMat(new THREE.MeshBasicMaterial({ color: '#ef4444', transparent: true, opacity: 0.25, side: THREE.DoubleSide }))
    );
    beam.position.y = -4.2;
    group.add(body, wing, beam);
    animFn = (_e, dt, time) => {
      wing.rotation.z = Math.sin(time * 12) * 0.15;
      beam.rotation.y += dt * 5;
    };
  } else if (entity.type === 'polarity_wave') {
    const ring = new THREE.Mesh(
      trackGeo(new THREE.TorusGeometry(1.0, 0.22, 10, 32)),
      trackMat(new THREE.MeshBasicMaterial({ color: '#f59e0b', transparent: true, opacity: 0.85 }))
    );
    ring.rotation.x = Math.PI * 0.5;
    group.add(ring);
    animFn = (e) => {
      const progress = 1 - Math.max(0, e.ttl / Math.max(0.01, e.maxTtl));
      const sc = 2 + progress * 28;
      ring.scale.set(sc, sc, 1);
      (ring.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 1 - progress);
    };
  } else if (entity.type === 'grapple_beam') {
    const cylGeo = trackGeo(new THREE.CylinderGeometry(0.16, 0.16, 1, 8));
    cylGeo.rotateX(Math.PI * 0.5);
    const beam = new THREE.Mesh(
      cylGeo,
      trackMat(new THREE.MeshBasicMaterial({ color: '#10b981', transparent: true, opacity: 0.92 }))
    );
    group.add(beam);
    animFn = (e, _dt, _time, map) => {
      const pA = map.get(e.ownerId);
      const pB = e.targetId ? map.get(e.targetId) : undefined;
      if (pA && pB) {
        const mid = pA.clone().add(pB).multiplyScalar(0.5);
        const dist = pA.distanceTo(pB);
        group.position.copy(mid);
        group.lookAt(pB);
        beam.scale.set(1, 1, Math.max(0.5, dist));
        group.visible = true;
      } else {
        group.visible = false;
      }
    };
  }

  group.position.set(entity.pos[0], entity.pos[1], entity.pos[2]);

  return {
    group,
    type: entity.type,
    update: (e, dt, time, racerPosMap) => {
      if (e.type !== 'grapple_beam') {
        group.position.lerp(new THREE.Vector3(e.pos[0], e.pos[1], e.pos[2]), Math.min(1, dt * 22));
      }
      animFn(e, dt, time, racerPosMap);
    },
    dispose: () => {
      for (const g of geos) g.dispose();
      for (const m of mats) m.dispose();
    },
  };
}

/**
 * Crisp inline vector SVG icons for all 10 weapons in the Top-Left HUD frame & Roulette
 */
export const WEAPON_ICON_GLYPHS: Record<WeaponId, { symbol: string; short: string }> = {
  emp_mine: { symbol: '✹', short: 'EMP' },
  aegis_shield: { symbol: '⬡', short: 'SHIELD' },
  homing_orb: { symbol: '◎', short: 'HOMING' },
  ricochet_disc: { symbol: '◉', short: 'DISC' },
  gravity_bomb: { symbol: '❂', short: 'GRAV' },
  polarity_scrambler: { symbol: '⚡', short: 'SCRAMBLE' },
  overdrive_nitro: { symbol: '»', short: 'NITRO' },
  grapple_tether: { symbol: '⟴', short: 'GRAPPLE' },
  apex_drone: { symbol: '❖', short: 'DRONE' },
  hyper_warp: { symbol: '✦', short: 'WARP' },
};
