/**
 * js/effects.js
 * Visual FX, particles, 3D Thor lightning pillar, debris, fire explosions,
 * trajectory preview dots, and world-to-screen cartoon popups.
 */
(function (global) {
  'use strict';

  const THREE = global.THREE;

  class EffectsManager {
    constructor(scene, camera, popupLayer) {
      this.scene = scene;
      this.camera = camera;
      this.popupLayer = popupLayer;

      this.particles = [];
      this.lightningBolts = [];
      this.shockwaves = [];
      this.trajectoryDots = [];
      this.trajectoryGroup = new THREE.Group();
      this.scene.add(this.trajectoryGroup);

      // Shared particle geometries
      this.geoCube = new THREE.BoxGeometry(1, 1, 1);
      this.geoOcta = new THREE.OctahedronGeometry(1, 0);
      this.geoSphere = new THREE.SphereGeometry(1, 6, 6);
      this.geoCoin = new THREE.CylinderGeometry(0.32, 0.32, 0.09, 8);
      this.geoCoin.rotateX(Math.PI / 2);
      this.geoCube.userData.shared = true;
      this.geoOcta.userData.shared = true;
      this.geoSphere.userData.shared = true;
      this.geoCoin.userData.shared = true;

      this._initTrajectoryDots(28);
      this._initImpactMarker();
      this._projVec = new THREE.Vector3();
    }

    _initImpactMarker() {
      this.impactGroup = new THREE.Group();
      this.impactGroup.visible = false;

      // Dark outer contrast ring so reticle pops brightly on sunny sky, snow & desert!
      const haloGeo = new THREE.RingGeometry(0.46, 0.84, 24);
      const haloMat = new THREE.MeshBasicMaterial({
        color: 0x0f1f3d,
        transparent: true,
        opacity: 0.58,
        side: THREE.DoubleSide,
        depthTest: false,
        depthWrite: false
      });
      this.impactHalo = new THREE.Mesh(haloGeo, haloMat);
      this.impactHalo.renderOrder = 19;

      // Main glowing target ring
      const ringGeo = new THREE.RingGeometry(0.52, 0.76, 24);
      this.impactRingMat = new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.96,
        side: THREE.DoubleSide,
        depthTest: false,
        depthWrite: false
      });
      this.impactRing = new THREE.Mesh(ringGeo, this.impactRingMat);
      this.impactRing.renderOrder = 20;

      // Inner bullseye dot
      const coreGeo = new THREE.CircleGeometry(0.24, 16);
      this.impactCoreMat = new THREE.MeshBasicMaterial({
        color: 0xffe033,
        transparent: true,
        opacity: 0.95,
        side: THREE.DoubleSide,
        depthTest: false,
        depthWrite: false
      });
      this.impactCore = new THREE.Mesh(coreGeo, this.impactCoreMat);
      this.impactCore.renderOrder = 21;

      this.impactGroup.add(this.impactHalo, this.impactRing, this.impactCore);
      this.trajectoryGroup.add(this.impactGroup);
    }

    _initTrajectoryDots(count) {
      this.trajectoryOutlines = [];
      for (let i = 0; i < count; i++) {
        const t = i / count;
        const radius = 0.30 * (1 - t * 0.34);

        // Soft dark contrast halo behind each dot so white dots pop vividly on Snow & Desert skies!
        const haloMat = new THREE.MeshBasicMaterial({
          color: 0x10284d,
          transparent: true,
          opacity: 0.42 * (1 - t * 0.45),
          depthWrite: false
        });
        const halo = new THREE.Mesh(this.geoSphere, haloMat);
        halo.scale.setScalar(radius * 1.38);
        halo.visible = false;
        this.trajectoryGroup.add(halo);
        this.trajectoryOutlines.push(halo);

        const mat = new THREE.MeshBasicMaterial({
          color: 0xffffff,
          transparent: true,
          opacity: 0.98 * (1 - t * 0.34)
        });
        const dot = new THREE.Mesh(this.geoSphere, mat);
        dot.scale.setScalar(radius);
        dot.userData.baseRadius = radius;
        dot.visible = false;
        this.trajectoryGroup.add(dot);
        this.trajectoryDots.push(dot);
      }
    }

    /** Render full parabolic trajectory up to predicted 3D impact point + glowing target ring! */
    updateTrajectory(origin, vx, vy, gravity, colorHex, windAccel, time, hitInfo) {
      const wind = windAccel || 0;
      const now = time || 0;
      const disc = Math.max(0, vy * vy + 2 * gravity * Math.max(2, origin.y - 1.5));
      const fullFlightTime = Math.max(0.95, (vy + Math.sqrt(disc)) / gravity);
      const previewTime = hitInfo && hitInfo.time > 0.08 ? hitInfo.time : fullFlightTime * 0.92;

      const isLocked = hitInfo && (hitInfo.kind === 'enemy' || hitInfo.kind === 'headshot' || hitInfo.kind === 'tnt');
      const activeDotColor =
        hitInfo && hitInfo.kind === 'headshot'
          ? 0xffe033
          : isLocked
          ? 0xff5a6e
          : colorHex || 0xffffff;

      const count = this.trajectoryDots.length;
      for (let i = 0; i < count; i++) {
        const dot = this.trajectoryDots[i];
        const halo = this.trajectoryOutlines[i];
        const t = ((i + 0.45) / count) * previewTime;
        const px = origin.x + vx * t + 0.5 * wind * t * t;
        const py = origin.y + vy * t - 0.5 * gravity * t * t;
        if (py < 0.12) {
          dot.visible = false;
          if (halo) halo.visible = false;
          continue;
        }
        const wave = 1 + 0.14 * Math.sin(now * 9 - i * 0.55);
        const r = dot.userData.baseRadius * wave;
        dot.visible = true;
        dot.position.set(px, py, origin.z + 0.22);
        dot.scale.setScalar(r);
        dot.material.color.setHex(activeDotColor);

        if (halo) {
          halo.visible = true;
          halo.position.set(px, py, origin.z + 0.15);
          halo.scale.setScalar(r * 1.38);
        }
      }

      // Position & animate 3D Impact Target Ring right at the exact predicted landing point!
      if (this.impactGroup && hitInfo && hitInfo.hit) {
        this.impactGroup.visible = true;
        this.impactGroup.position.set(hitInfo.x, hitInfo.y, (hitInfo.z || 0) + 0.25);
        if (this.camera) {
          this.impactGroup.lookAt(this.camera.position);
        }

        if (hitInfo.kind === 'headshot') {
          const pulse = 1.15 + 0.22 * Math.sin(now * 14);
          this.impactGroup.scale.setScalar(pulse);
          this.impactRingMat.color.setHex(0xffe033);
          this.impactCoreMat.color.setHex(0xff334e);
        } else if (hitInfo.kind === 'enemy' || hitInfo.kind === 'tnt') {
          const pulse = 1.05 + 0.18 * Math.sin(now * 12);
          this.impactGroup.scale.setScalar(pulse);
          this.impactRingMat.color.setHex(0xff4757);
          this.impactCoreMat.color.setHex(0xffe033);
        } else {
          const pulse = 0.82 + 0.08 * Math.sin(now * 6);
          this.impactGroup.scale.setScalar(pulse);
          this.impactRingMat.color.setHex(0xffffff);
          this.impactCoreMat.color.setHex(0x7be0ff);
        }
      } else if (this.impactGroup) {
        this.impactGroup.visible = false;
      }
    }

    hideTrajectory() {
      for (let i = 0; i < this.trajectoryDots.length; i++) {
        this.trajectoryDots[i].visible = false;
        if (this.trajectoryOutlines && this.trajectoryOutlines[i]) {
          this.trajectoryOutlines[i].visible = false;
        }
      }
      if (this.impactGroup) {
        this.impactGroup.visible = false;
      }
    }

    /** Spawn glowing floating text projected from a 3D world point */
    spawnPopup(worldPos, text, cssClass) {
      if (!this.popupLayer) return;
      this._projVec.copy(worldPos);
      this._projVec.project(this.camera);

      // Only show if in front of camera
      if (this._projVec.z > 1) return;

      const x = (this._projVec.x * 0.5 + 0.5) * window.innerWidth;
      const y = (-this._projVec.y * 0.5 + 0.5) * window.innerHeight;

      const el = document.createElement('div');
      el.className = 'float-popup ' + (cssClass || '');
      el.textContent = text;
      el.style.left = Math.round(x) + 'px';
      el.style.top = Math.round(y) + 'px';
      this.popupLayer.appendChild(el);

      setTimeout(() => {
        if (el.parentNode) el.parentNode.removeChild(el);
      }, 1150);
    }

    /** Spawn cartoon puff smoke + stars + gold coins (kid-friendly, zero blood!) */
    spawnCartoonDefeat(pos, isEnemy) {
      // Soft white cartoon clouds
      for (let i = 0; i < 10; i++) {
        this._spawnParticle({
          geo: this.geoOcta,
          color: i % 2 === 0 ? 0xffffff : 0xdff4ff,
          pos: pos,
          vel: new THREE.Vector3(
            (Math.random() - 0.5) * 6,
            2.2 + Math.random() * 4.5,
            (Math.random() - 0.5) * 4
          ),
          size: 0.35 + Math.random() * 0.35,
          life: 0.65 + Math.random() * 0.35,
          gravity: -1.5,
          grow: 1.4
        });
      }
      // Yellow cartoon stars
      for (let i = 0; i < 6; i++) {
        this._spawnParticle({
          geo: this.geoOcta,
          color: 0xffe033,
          pos: pos,
          vel: new THREE.Vector3(
            (Math.random() - 0.5) * 8,
            4.5 + Math.random() * 4,
            (Math.random() - 0.5) * 5
          ),
          size: 0.24,
          life: 0.8 + Math.random() * 0.3,
          gravity: 11,
          spin: 8
        });
      }
      // Bouncing gold coins when an enemy is defeated!
      if (isEnemy) {
        for (let i = 0; i < 5; i++) {
          this._spawnParticle({
            geo: this.geoCoin,
            color: 0xffcc22,
            pos: new THREE.Vector3(pos.x, pos.y + 0.6, pos.z),
            vel: new THREE.Vector3(
              (Math.random() - 0.5) * 6.5,
              6.5 + Math.random() * 4.2,
              (Math.random() - 0.5) * 4
            ),
            size: 1.0,
            life: 1.05 + Math.random() * 0.35,
            gravity: 16,
            spin: 10
          });
        }
      }
    }

    /** Spawn bright headshot star burst + punchy cartoon impact flash */
    spawnHeadshotBurst(pos) {
      this._spawnShockwave(pos, 0xffe433, 2.8, 0.34);
      this._spawnParticle({
        geo: this.geoOcta,
        color: 0xffffff,
        pos: pos,
        vel: new THREE.Vector3(0, 0.5, 0),
        size: 0.72,
        life: 0.16,
        gravity: 0,
        grow: 0.9,
        spin: 18
      });
      for (let i = 0; i < 12; i++) {
        const angle = (i / 12) * Math.PI * 2;
        const speed = 4.5 + Math.random() * 3.5;
        this._spawnParticle({
          geo: this.geoOcta,
          color: i % 2 === 0 ? 0xffe433 : 0xff7a1a,
          pos: pos,
          vel: new THREE.Vector3(
            Math.cos(angle) * speed,
            Math.sin(angle) * speed + 2.5,
            (Math.random() - 0.5) * 3.5
          ),
          size: 0.26,
          life: 0.65,
          gravity: 9,
          spin: 12
        });
      }
    }

    /** Ambient biome atmosphere particle (falling snowflakes, rising embers, sunlit dust) */
    spawnAmbientBiomeParticle(biomeKey) {
      if (this.particles.length > 75) return;
      if (biomeKey === 'snow') {
        this._spawnParticle({
          geo: this.geoOcta,
          color: 0xffffff,
          pos: new THREE.Vector3(-18 + Math.random() * 40, 15 + Math.random() * 5, -10 + Math.random() * 18),
          vel: new THREE.Vector3(-0.8 + Math.random() * 1.6, -1.6 - Math.random() * 1.2, (Math.random() - 0.5) * 0.8),
          size: 0.14 + Math.random() * 0.1,
          life: 3.4,
          gravity: 0,
          spin: 3
        });
      } else if (biomeKey === 'volcano') {
        this._spawnParticle({
          geo: this.geoOcta,
          color: Math.random() > 0.4 ? 0xff7b24 : 0xffe44d,
          pos: new THREE.Vector3(-16 + Math.random() * 38, 0.5 + Math.random() * 2, -9 + Math.random() * 16),
          vel: new THREE.Vector3((Math.random() - 0.5) * 1.8, 2.2 + Math.random() * 2.2, (Math.random() - 0.5) * 1.2),
          size: 0.12 + Math.random() * 0.09,
          life: 2.4,
          gravity: -0.4,
          spin: 6
        });
      } else if (biomeKey === 'desert') {
        this._spawnParticle({
          geo: this.geoSphere,
          color: 0xffe69c,
          pos: new THREE.Vector3(-16 + Math.random() * 34, 2.5 + Math.random() * 8, -8 + Math.random() * 14),
          vel: new THREE.Vector3(2.2 + Math.random() * 1.8, 0.25 + Math.random() * 0.4, (Math.random() - 0.5) * 0.6),
          size: 0.1,
          life: 2.0,
          gravity: 0
        });
      }
    }

    /** Spawn wood or stone impact chips */
    spawnHitChips(pos, colorHex, count) {
      const n = count || 6;
      for (let i = 0; i < n; i++) {
        this._spawnParticle({
          geo: this.geoCube,
          color: colorHex,
          pos: pos,
          vel: new THREE.Vector3(
            (Math.random() - 0.5) * 6,
            2.5 + Math.random() * 4,
            (Math.random() - 0.5) * 5
          ),
          size: 0.16 + Math.random() * 0.12,
          life: 0.55 + Math.random() * 0.25,
          gravity: 16,
          spin: 9
        });
      }
    }

    /** Spawn tumbling block shatter debris */
    spawnBlockShatter(block) {
      const color = block.type.indexOf('wood') >= 0 ? 0xc9803c : 0xd0d8e4;
      const darkColor = block.type.indexOf('wood') >= 0 ? 0x8a5120 : 0x95a3b8;
      const center = new THREE.Vector3(block.x, block.y + block.h / 2, block.z);

      for (let i = 0; i < 16; i++) {
        const p = new THREE.Vector3(
          center.x + (Math.random() - 0.5) * block.w,
          center.y + (Math.random() - 0.5) * block.h,
          center.z + (Math.random() - 0.5) * block.d * 0.6
        );
        this._spawnParticle({
          geo: this.geoCube,
          color: i % 3 === 0 ? darkColor : color,
          pos: p,
          vel: new THREE.Vector3(
            (Math.random() - 0.5) * 9,
            3.5 + Math.random() * 6.5,
            (Math.random() - 0.5) * 7
          ),
          size: 0.34 + Math.random() * 0.3,
          life: 1.05 + Math.random() * 0.45,
          gravity: 19,
          spin: 8
        });
      }

      // Dust cloud
      for (let i = 0; i < 8; i++) {
        this._spawnParticle({
          geo: this.geoOcta,
          color: 0xf4eee6,
          pos: center,
          vel: new THREE.Vector3(
            (Math.random() - 0.5) * 5,
            1.5 + Math.random() * 3,
            (Math.random() - 0.5) * 4
          ),
          size: 0.55 + Math.random() * 0.4,
          life: 0.7,
          gravity: -1,
          grow: 1.5
        });
      }
    }

    /** Spawn cartoon Fire Arrow explosion */
    spawnFireExplosion(pos) {
      this._spawnShockwave(pos, 0xff7b1c, 4.4, 0.45);
      for (let i = 0; i < 18; i++) {
        const isCore = i < 7;
        this._spawnParticle({
          geo: this.geoOcta,
          color: isCore ? 0xffe44d : i % 2 === 0 ? 0xff5a1a : 0xff9224,
          pos: pos,
          vel: new THREE.Vector3(
            (Math.random() - 0.5) * 9.5,
            2.8 + Math.random() * 6.5,
            (Math.random() - 0.5) * 7
          ),
          size: isCore ? 0.52 : 0.34 + Math.random() * 0.25,
          life: 0.55 + Math.random() * 0.35,
          gravity: 4,
          grow: 0.8,
          spin: 7
        });
      }
    }

    /** Massive red TNT barrel explosion! */
    spawnTntExplosion(pos) {
      this._spawnShockwave(pos, 0xff4c1a, 6.8, 0.58);
      this._spawnShockwave(new THREE.Vector3(pos.x, pos.y + 0.4, pos.z), 0xffe042, 4.8, 0.42);
      for (let i = 0; i < 26; i++) {
        const isWood = i >= 18;
        this._spawnParticle({
          geo: isWood ? this.geoCube : this.geoOcta,
          color: isWood ? 0xd92b2b : i % 3 === 0 ? 0xffe857 : i % 2 === 0 ? 0xff5c1c : 0xff9824,
          pos: pos,
          vel: new THREE.Vector3(
            (Math.random() - 0.5) * 13,
            3.5 + Math.random() * 8.5,
            (Math.random() - 0.5) * 9
          ),
          size: isWood ? 0.3 : 0.48 + Math.random() * 0.35,
          life: 0.72 + Math.random() * 0.4,
          gravity: isWood ? 18 : 5,
          grow: isWood ? 0 : 0.9,
          spin: 9
        });
      }
    }

    /** Crystalline Ice Wizard frost blast */
    spawnFrostExplosion(pos) {
      this._spawnShockwave(pos, 0x7ef6ff, 6.2, 0.55);
      for (let i = 0; i < 24; i++) {
        const a = Math.random() * Math.PI * 2;
        const sp = 3 + Math.random() * 8;
        this._spawnParticle({
          geo: this.geoOcta,
          color: i % 3 === 0 ? 0xffffff : i % 2 === 0 ? 0x7cf5ff : 0x3ec8ff,
          pos: new THREE.Vector3(pos.x, pos.y + 0.4, pos.z),
          vel: new THREE.Vector3(Math.cos(a) * sp, 2.5 + Math.random() * 6.5, Math.sin(a) * sp),
          size: 0.28 + Math.random() * 0.22,
          life: 0.7 + Math.random() * 0.35,
          gravity: 8,
          spin: 11
        });
      }
    }

    /** Dazzling multi-color Firework Rocket burst! */
    spawnFireworkBurst(pos) {
      const palette = [0xff4b7d, 0xffe43b, 0x45f0ff, 0x6dff57, 0xd46bff, 0xff8c2b];
      this._spawnShockwave(pos, 0xff7ae5, 7.6, 0.6);
      this._spawnShockwave(new THREE.Vector3(pos.x, pos.y + 0.5, pos.z), 0xffe43b, 5.4, 0.45);
      for (let i = 0; i < 34; i++) {
        const theta = Math.random() * Math.PI * 2;
        const phi = Math.random() * Math.PI * 0.75;
        const sp = 5.5 + Math.random() * 8.5;
        this._spawnParticle({
          geo: this.geoOcta,
          color: palette[i % palette.length],
          pos: new THREE.Vector3(pos.x, pos.y + 0.6, pos.z),
          vel: new THREE.Vector3(
            Math.cos(theta) * Math.sin(phi) * sp,
            Math.cos(phi) * sp + 3.2,
            Math.sin(theta) * Math.sin(phi) * sp
          ),
          size: 0.3 + Math.random() * 0.22,
          life: 0.85 + Math.random() * 0.45,
          gravity: 11,
          spin: 12
        });
      }
    }

    /** Cartoon hot-air balloon pop */
    spawnBalloonPop(pos) {
      for (let i = 0; i < 16; i++) {
        this._spawnParticle({
          geo: this.geoOcta,
          color: i % 3 === 0 ? 0xffcb2e : 0xff3b4e,
          pos: pos,
          vel: new THREE.Vector3(
            (Math.random() - 0.5) * 9,
            1.5 + Math.random() * 6,
            (Math.random() - 0.5) * 7
          ),
          size: 0.34 + Math.random() * 0.2,
          life: 0.65 + Math.random() * 0.3,
          gravity: 13,
          spin: 10
        });
      }
    }

    /** Metallic deflection sparks off Shield Bearer */
    spawnShieldSparks(pos) {
      for (let i = 0; i < 10; i++) {
        this._spawnParticle({
          geo: this.geoOcta,
          color: i % 2 === 0 ? 0xfff380 : 0xffffff,
          pos: pos,
          vel: new THREE.Vector3(
            -3 - Math.random() * 5,
            2 + Math.random() * 5,
            (Math.random() - 0.5) * 5
          ),
          size: 0.18,
          life: 0.38,
          gravity: 14,
          spin: 12
        });
      }
    }

    /** Molten volcanic meteor crater blast (☄️ 陨石天降!) */
    spawnMeteorStrike(pos) {
      this._spawnShockwave(new THREE.Vector3(pos.x, pos.y + 0.25, pos.z), 0xff5a1f, 5.4, 0.56);
      this._spawnShockwave(new THREE.Vector3(pos.x, pos.y + 0.45, pos.z), 0xffe042, 3.8, 0.42);
      for (let i = 0; i < 26; i++) {
        const a = Math.random() * Math.PI * 2;
        const sp = 2.8 + Math.random() * 8.2;
        this._spawnParticle({
          geo: i % 3 === 0 ? this.geoCube : this.geoOcta,
          color: i % 3 === 0 ? 0xff451a : i % 3 === 1 ? 0xffa624 : 0xffe85c,
          pos: pos,
          vel: new THREE.Vector3(Math.cos(a) * sp, 4.5 + Math.random() * 8.0, Math.sin(a) * sp),
          size: 0.28 + Math.random() * 0.34,
          life: 0.65 + Math.random() * 0.4,
          gravity: 14,
          spin: 11
        });
      }
    }

    /** Radiant golden-cyan energy burst when Dragon Lance pierces an enemy or wall (🐉 圣龙光矛!) */
    spawnDragonPierce(pos) {
      this._spawnShockwave(pos, 0xffe85c, 3.6, 0.42);
      this._spawnShockwave(pos, 0x5cf4ff, 2.4, 0.32);
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * Math.PI * 2;
        const sp = 3.2 + Math.random() * 4.8;
        this._spawnParticle({
          geo: this.geoOcta,
          color: i % 2 === 0 ? 0xffe85c : 0x5cf4ff,
          pos: pos,
          vel: new THREE.Vector3(Math.cos(a) * sp, Math.sin(a) * sp + 1.5, (Math.random() - 0.5) * 4),
          size: 0.24 + Math.random() * 0.14,
          life: 0.5 + Math.random() * 0.25,
          gravity: 4,
          spin: 12
        });
      }
    }

    /** Golden celebratory Merge / Upgrade sparkle burst on Blue Castle (scales up to Lv.10!) */
    spawnMergeEffect(pos, newTier) {
      const tierColors = {
        2: 0x70e8ff,
        3: 0xffcb2e,
        4: 0xe879f9,
        5: 0x22c55e,
        6: 0xff7b29,
        7: 0x38e8ff,
        8: 0x60d5ff,
        9: 0xc084fc,
        10: 0xffe84d
      };
      const color = tierColors[newTier] || 0x70e8ff;
      const maxRad = 3.2 + Math.min(newTier || 1, 10) * 0.22;
      const count = 16 + Math.min(newTier || 1, 10) * 2;
      this._spawnShockwave(new THREE.Vector3(pos.x, pos.y + 0.2, pos.z), color, maxRad, 0.6);
      if (newTier >= 7) {
        this._spawnShockwave(new THREE.Vector3(pos.x, pos.y + 0.45, pos.z), 0xffe84d, maxRad * 1.25, 0.72);
      }
      for (let i = 0; i < count; i++) {
        const a = (i / count) * Math.PI * 2;
        const sp = 2.2 + Math.random() * (3.2 + (newTier || 1) * 0.2);
        this._spawnParticle({
          geo: this.geoOcta,
          color: i % 2 === 0 ? 0xffe84d : color,
          pos: new THREE.Vector3(pos.x, pos.y + 0.8, pos.z),
          vel: new THREE.Vector3(Math.cos(a) * sp, 3.5 + Math.random() * 4.8, Math.sin(a) * sp),
          size: 0.24 + Math.random() * 0.16,
          life: 0.65 + Math.random() * 0.28,
          gravity: 5,
          spin: 10
        });
      }
    }

    /** Spawn water splash when arrows or debris hit the ocean */
    spawnWaterSplash(pos) {
      this._spawnShockwave(new THREE.Vector3(pos.x, 0.14, pos.z), 0xdff9ff, 2.2, 0.5);
      for (let i = 0; i < 8; i++) {
        this._spawnParticle({
          geo: this.geoSphere,
          color: 0xdff9ff,
          pos: new THREE.Vector3(pos.x, 0.2, pos.z),
          vel: new THREE.Vector3(
            (Math.random() - 0.5) * 4.5,
            3.5 + Math.random() * 4.5,
            (Math.random() - 0.5) * 4.5
          ),
          size: 0.2 + Math.random() * 0.15,
          life: 0.6,
          gravity: 16
        });
      }
    }

    /** Spawn small trail puff for flying fire arrows or Thor's hammer */
    spawnTrailSpark(pos, colorHex, size) {
      this._spawnParticle({
        geo: this.geoOcta,
        color: colorHex,
        pos: pos,
        vel: new THREE.Vector3(
          (Math.random() - 0.5) * 1.4,
          0.6 + Math.random() * 1.4,
          (Math.random() - 0.5) * 1.4
        ),
        size: size || 0.18,
        life: 0.26 + Math.random() * 0.12,
        gravity: -1.5,
        spin: 8
      });
    }

    /**
     * Spawn dramatic 3D THOR LIGHTNING BOLT PILLAR from the sky!
     * Thick glowing jagged column + electric branches + shockwave + point light flash!
     */
    spawnThorLightning(impactPos) {
      const boltGroup = new THREE.Group();
      const skyY = impactPos.y + 34;

      // Build thick jagged core beam + outer cyan glow segments
      const segments = 9;
      let prev = new THREE.Vector3(impactPos.x, skyY, impactPos.z);

      const coreMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 1.0 });
      const glowMat = new THREE.MeshBasicMaterial({ color: 0x3ef2ff, transparent: true, opacity: 0.62 });

      for (let i = 1; i <= segments; i++) {
        const t = i / segments;
        const jitter = i === segments ? 0 : 1.35 * (1 - t * 0.4);
        const next = new THREE.Vector3(
          impactPos.x + (Math.random() - 0.5) * jitter * 2,
          skyY - t * (skyY - impactPos.y),
          impactPos.z + (Math.random() - 0.5) * jitter * 1.2
        );

        this._addBeamSegment(boltGroup, prev, next, 0.36, coreMat);
        this._addBeamSegment(boltGroup, prev, next, 0.92, glowMat);

        // Occasional electric fork branch
        if (i >= 3 && i <= 7 && Math.random() < 0.72) {
          const branchEnd = new THREE.Vector3(
            next.x + (Math.random() - 0.5) * 5.2,
            next.y - (2.2 + Math.random() * 3.0),
            next.z + (Math.random() - 0.5) * 3.0
          );
          this._addBeamSegment(boltGroup, next, branchEnd, 0.18, coreMat);
          this._addBeamSegment(boltGroup, next, branchEnd, 0.42, glowMat);
        }

        prev = next;
      }

      // Bright impact glow sphere
      const orb = new THREE.Mesh(
        new THREE.IcosahedronGeometry(1.75, 1),
        new THREE.MeshBasicMaterial({ color: 0x9cfaff, transparent: true, opacity: 0.85 })
      );
      orb.position.copy(impactPos);
      boltGroup.add(orb);

      // Temporary dramatic point light at strike point
      const flashLight = new THREE.PointLight(0x66f5ff, 6.5, 28);
      flashLight.position.set(impactPos.x, impactPos.y + 3, impactPos.z + 2);
      boltGroup.add(flashLight);

      this.scene.add(boltGroup);
      this.lightningBolts.push({
        group: boltGroup,
        coreMat,
        glowMat,
        orbMat: orb.material,
        light: flashLight,
        age: 0,
        duration: 0.72
      });

      // Massive shockwave rings
      this._spawnShockwave(impactPos, 0x4ef4ff, 7.8, 0.62);
      this._spawnShockwave(new THREE.Vector3(impactPos.x, impactPos.y + 0.4, impactPos.z), 0xffffff, 5.2, 0.42);

      // Electric cyan sparks bursting outward
      for (let i = 0; i < 24; i++) {
        const a = Math.random() * Math.PI * 2;
        const sp = 4 + Math.random() * 9;
        this._spawnParticle({
          geo: this.geoOcta,
          color: i % 2 === 0 ? 0x62f4ff : 0xffffff,
          pos: new THREE.Vector3(impactPos.x, impactPos.y + 0.5, impactPos.z),
          vel: new THREE.Vector3(Math.cos(a) * sp, 4 + Math.random() * 7.5, Math.sin(a) * sp),
          size: 0.24 + Math.random() * 0.2,
          life: 0.65 + Math.random() * 0.35,
          gravity: 11,
          spin: 12
        });
      }
    }

    _addBeamSegment(parent, p1, p2, radius, mat) {
      const dir = new THREE.Vector3().subVectors(p2, p1);
      const len = dir.length();
      const geo = new THREE.CylinderGeometry(radius, radius * 0.88, len, 6, 1, false);
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.copy(p1).addScaledVector(dir, 0.5);
      mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
      parent.add(mesh);
    }

    _spawnShockwave(pos, colorHex, maxRadius, duration) {
      const geo = new THREE.RingGeometry(0.45, 0.95, 20);
      geo.rotateX(-Math.PI / 2);
      const mat = new THREE.MeshBasicMaterial({
        color: colorHex,
        transparent: true,
        opacity: 0.9,
        side: THREE.DoubleSide
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(pos.x, Math.max(0.18, pos.y + 0.15), pos.z);
      this.scene.add(mesh);
      this.shockwaves.push({
        mesh,
        mat,
        age: 0,
        duration: duration || 0.5,
        maxRadius: maxRadius || 4.0
      });
    }

    _spawnParticle(cfg) {
      const mat = new THREE.MeshStandardMaterial({
        color: cfg.color,
        roughness: 0.6,
        emissive: cfg.color === 0x62f4ff || cfg.color === 0xffe44d ? cfg.color : 0x000000,
        emissiveIntensity: 0.45,
        flatShading: true,
        transparent: true,
        opacity: 1
      });
      const mesh = new THREE.Mesh(cfg.geo, mat);
      mesh.position.copy(cfg.pos);
      mesh.scale.setScalar(cfg.size);
      this.scene.add(mesh);

      this.particles.push({
        mesh,
        mat,
        vel: cfg.vel,
        age: 0,
        life: cfg.life,
        baseSize: cfg.size,
        gravity: cfg.gravity !== undefined ? cfg.gravity : 14,
        grow: cfg.grow || 0,
        spin: cfg.spin || 0
      });
    }

    update(dt) {
      // Update particles
      for (let i = this.particles.length - 1; i >= 0; i--) {
        const p = this.particles[i];
        p.age += dt;
        if (p.age >= p.life) {
          this.scene.remove(p.mesh);
          p.mat.dispose();
          this.particles.splice(i, 1);
          continue;
        }
        const ratio = p.age / p.life;
        p.vel.y -= p.gravity * dt;
        p.mesh.position.addScaledVector(p.vel, dt);
        if (p.spin) {
          p.mesh.rotation.x += p.spin * dt;
          p.mesh.rotation.y += p.spin * 0.7 * dt;
        }
        const s = p.grow ? p.baseSize * (1 + ratio * p.grow) : p.baseSize * (1 - ratio * 0.65);
        p.mesh.scale.setScalar(Math.max(0.01, s));
        p.mat.opacity = Math.max(0, 1 - ratio * ratio);
      }

      // Update shockwaves
      for (let i = this.shockwaves.length - 1; i >= 0; i--) {
        const sw = this.shockwaves[i];
        sw.age += dt;
        if (sw.age >= sw.duration) {
          this.scene.remove(sw.mesh);
          sw.mesh.geometry.dispose();
          sw.mat.dispose();
          this.shockwaves.splice(i, 1);
          continue;
        }
        const t = sw.age / sw.duration;
        const radius = 0.5 + (sw.maxRadius - 0.5) * (1 - Math.pow(1 - t, 3));
        sw.mesh.scale.setScalar(radius);
        sw.mat.opacity = (1 - t) * 0.85;
      }

      // Update Thor lightning pillars
      for (let i = this.lightningBolts.length - 1; i >= 0; i--) {
        const b = this.lightningBolts[i];
        b.age += dt;
        if (b.age >= b.duration) {
          this.scene.remove(b.group);
          global.QiuqiuModels.disposeObject3D(b.group);
          this.lightningBolts.splice(i, 1);
          continue;
        }
        const t = b.age / b.duration;
        const flicker = Math.sin(b.age * 75) > -0.3 ? 1 : 0.45;
        const fade = Math.max(0, 1 - t);
        b.coreMat.opacity = fade * flicker;
        b.glowMat.opacity = fade * 0.65 * flicker;
        b.orbMat.opacity = fade * 0.85;
        b.light.intensity = fade * 6.5 * flicker;
      }
    }

    /** Clean up all transient FX on level reset */
    clearAll() {
      this.hideTrajectory();

      for (let i = 0; i < this.particles.length; i++) {
        this.scene.remove(this.particles[i].mesh);
        this.particles[i].mat.dispose();
      }
      this.particles.length = 0;

      for (let i = 0; i < this.shockwaves.length; i++) {
        this.scene.remove(this.shockwaves[i].mesh);
        this.shockwaves[i].mesh.geometry.dispose();
        this.shockwaves[i].mat.dispose();
      }
      this.shockwaves.length = 0;

      for (let i = 0; i < this.lightningBolts.length; i++) {
        this.scene.remove(this.lightningBolts[i].group);
        global.QiuqiuModels.disposeObject3D(this.lightningBolts[i].group);
      }
      this.lightningBolts.length = 0;

      if (this.popupLayer) {
        this.popupLayer.innerHTML = '';
      }
    }
  }

  global.QiuqiuEffects = EffectsManager;
})(window);
