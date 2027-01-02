/**
 * js/models.js
 * Studio-polished Cartoon 3D procedural models for 《qiuqiu Archery Bastions: Castle War》
 * Combines crisp canvas-textured masonry/wood castles, glossy toy stickman-knights
 * with flared kettle helmets, sculpted capes, layered islands, lollipop trees,
 * billowy horizon cloud banks, and dynamic sky dome.
 */
(function (global) {
  'use strict';

  const THREE = global.THREE;
  const Tex = global.QiuqiuTextures;

  const SharedMats = {
    // Terrain & Nature
    grass: new THREE.MeshStandardMaterial({ color: 0x4be065, roughness: 0.78, flatShading: true }),
    grassLip: new THREE.MeshStandardMaterial({ color: 0x35c452, roughness: 0.82, flatShading: true }),
    cliff: new THREE.MeshStandardMaterial({ color: 0x6f7382, roughness: 0.9, flatShading: true }),
    rock: new THREE.MeshStandardMaterial({ color: 0x8d99ab, roughness: 0.85, flatShading: true }),
    trunk: new THREE.MeshStandardMaterial({ color: 0x8f5228, roughness: 0.85 }),
    leaf1: new THREE.MeshStandardMaterial({ color: 0x5be04d, roughness: 0.62 }),
    leaf2: new THREE.MeshStandardMaterial({ color: 0x2fb84c, roughness: 0.68 }),
    leafHighlight: new THREE.MeshStandardMaterial({ color: 0x89f059, roughness: 0.58 }),
    snowLeaf: new THREE.MeshStandardMaterial({ color: 0xf0f8ff, roughness: 0.6 }),
    cactus: new THREE.MeshStandardMaterial({ color: 0x38ba56, roughness: 0.72 }),
    cloud: new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.92 }),
    cloudHorizon: new THREE.MeshBasicMaterial({ color: 0xf7fbff }),
    foam: new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.78 }),

    // Textured Architecture
    stone: new THREE.MeshStandardMaterial({
      map: Tex ? Tex.stoneLight : null,
      color: 0xffffff,
      roughness: 0.82
    }),
    stoneTrim: new THREE.MeshStandardMaterial({ color: 0xd9e2ee, roughness: 0.76 }),
    stoneDark: new THREE.MeshStandardMaterial({
      map: Tex ? Tex.stoneDark : null,
      color: 0xeef3fa,
      roughness: 0.84
    }),
    woodDeck: new THREE.MeshStandardMaterial({
      map: Tex ? Tex.woodPlank : null,
      color: 0xf5a255,
      roughness: 0.78
    }),
    wood: new THREE.MeshStandardMaterial({
      map: Tex ? Tex.woodPlank : null,
      color: 0xffffff,
      roughness: 0.8
    }),
    woodDark: new THREE.MeshStandardMaterial({ color: 0x7a4219, roughness: 0.86 }),
    roofGreen: new THREE.MeshStandardMaterial({
      map: Tex ? Tex.greenTile : null,
      color: 0xffffff,
      roughness: 0.55
    }),
    roofGreenDark: new THREE.MeshStandardMaterial({ color: 0x1b7c4a, roughness: 0.62 }),
    iron: new THREE.MeshStandardMaterial({ color: 0x414d5e, roughness: 0.4, metalness: 0.45 }),
    kettleHelm: new THREE.MeshStandardMaterial({ color: 0x3e4959, roughness: 0.36, metalness: 0.42 }),
    bannerBlue: new THREE.MeshStandardMaterial({
      map: Tex ? Tex.bannerBlue : null,
      color: 0xffffff,
      roughness: 0.65,
      side: THREE.DoubleSide,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2
    }),
    bannerRed: new THREE.MeshStandardMaterial({
      map: Tex ? Tex.bannerRed : null,
      color: 0xffffff,
      roughness: 0.65,
      side: THREE.DoubleSide,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2
    }),

    // Glossy Toy Rubber-Man Characters (smooth shading for adorable mobile-game polish!)
    skin: new THREE.MeshStandardMaterial({ color: 0xffd2a6, roughness: 0.52 }),
    eye: new THREE.MeshBasicMaterial({ color: 0x182030 }),
    blueBody: new THREE.MeshStandardMaterial({ color: 0x159aff, roughness: 0.3, metalness: 0.08 }),
    blueDark: new THREE.MeshStandardMaterial({ color: 0x0f6bd6, roughness: 0.4 }),
    blueCape: new THREE.MeshStandardMaterial({ color: 0x1869f0, roughness: 0.55, side: THREE.DoubleSide }),
    wizardRobe: new THREE.MeshStandardMaterial({ color: 0x2462e8, roughness: 0.45 }),
    wizardFrost: new THREE.MeshStandardMaterial({
      color: 0x9cf7ff,
      emissive: 0x28ceff,
      emissiveIntensity: 0.95,
      roughness: 0.18
    }),
    iceCube: new THREE.MeshStandardMaterial({
      color: 0xaef6ff,
      emissive: 0x2ec4ff,
      emissiveIntensity: 0.35,
      roughness: 0.15,
      transparent: true,
      opacity: 0.58,
      flatShading: true
    }),
    redBody: new THREE.MeshStandardMaterial({ color: 0xff2e44, roughness: 0.3, metalness: 0.08 }),
    redDark: new THREE.MeshStandardMaterial({ color: 0xc4192d, roughness: 0.4 }),
    shieldFace: new THREE.MeshStandardMaterial({ color: 0x3264c8, roughness: 0.35, metalness: 0.25 }),
    gold: new THREE.MeshStandardMaterial({ color: 0xffcc29, roughness: 0.26, metalness: 0.48 }),
    silver: new THREE.MeshStandardMaterial({ color: 0xeaf2fa, roughness: 0.24, metalness: 0.55 }),
    // High-tier Archer Evolution Armor & Capes (Lv.5 ~ Lv.10!)
    emeraldArmor: new THREE.MeshStandardMaterial({ color: 0x1fc76b, roughness: 0.28, metalness: 0.2 }),
    emeraldCape: new THREE.MeshStandardMaterial({ color: 0x128f4b, roughness: 0.52, side: THREE.DoubleSide }),
    flameArmor: new THREE.MeshStandardMaterial({ color: 0xff621f, emissive: 0x661a00, emissiveIntensity: 0.35, roughness: 0.28 }),
    flameCape: new THREE.MeshStandardMaterial({ color: 0xe03a14, roughness: 0.5, side: THREE.DoubleSide }),
    skyCyanArmor: new THREE.MeshStandardMaterial({ color: 0x14d4f0, roughness: 0.24, metalness: 0.28 }),
    frostKnightArmor: new THREE.MeshStandardMaterial({ color: 0x52c4ff, emissive: 0x155e99, emissiveIntensity: 0.32, roughness: 0.2, metalness: 0.35 }),
    thunderArmor: new THREE.MeshStandardMaterial({ color: 0x9347ff, emissive: 0x3b1380, emissiveIntensity: 0.45, roughness: 0.24, metalness: 0.32 }),
    violetCape: new THREE.MeshStandardMaterial({ color: 0x6b21c8, roughness: 0.48, side: THREE.DoubleSide }),
    celestialArmor: new THREE.MeshStandardMaterial({ color: 0xfff6d6, emissive: 0xffb82e, emissiveIntensity: 0.42, roughness: 0.16, metalness: 0.62 }),
    celestialCape: new THREE.MeshStandardMaterial({ color: 0xffc82e, emissive: 0x995800, emissiveIntensity: 0.25, roughness: 0.35, side: THREE.DoubleSide }),
    celestialGlow: new THREE.MeshStandardMaterial({ color: 0xfff08a, emissive: 0xffd12e, emissiveIntensity: 1.25, roughness: 0.12 }),
    thorGlow: new THREE.MeshStandardMaterial({
      color: 0x70f7ff,
      emissive: 0x1cdbff,
      emissiveIntensity: 1.15,
      roughness: 0.15
    }),
    tntRed: new THREE.MeshStandardMaterial({ color: 0xeb2828, roughness: 0.45 }),
    tntBand: new THREE.MeshStandardMaterial({ color: 0xffe23b, roughness: 0.4 }),
    fireworkPurple: new THREE.MeshStandardMaterial({ color: 0xc73aff, roughness: 0.35 }),
    sailWhite: new THREE.MeshStandardMaterial({ color: 0xfff9ee, roughness: 0.8, side: THREE.DoubleSide }),
    bowWood: new THREE.MeshStandardMaterial({ color: 0x9e531e, roughness: 0.65 }),
    bowString: new THREE.MeshBasicMaterial({ color: 0xf8f8f8 }),
    featherBlue: new THREE.MeshStandardMaterial({ color: 0x45c2ff, roughness: 0.45 }),
    featherRed: new THREE.MeshStandardMaterial({ color: 0xff5a68, roughness: 0.45 }),
    flameOuter: new THREE.MeshBasicMaterial({ color: 0xff6e1a }),
    flameInner: new THREE.MeshBasicMaterial({ color: 0xffe44d }),
    starYellow: new THREE.MeshBasicMaterial({ color: 0xffe033 }),
    flagBlue: new THREE.MeshStandardMaterial({ color: 0x1b88ff, roughness: 0.55, side: THREE.DoubleSide }),
    flagRed: new THREE.MeshStandardMaterial({ color: 0xff364c, roughness: 0.55, side: THREE.DoubleSide }),
    arrowTrailWhite: new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.78 }),
    arrowTrailFire: new THREE.MeshBasicMaterial({ color: 0xffc857, transparent: true, opacity: 0.85 }),
    arrowTrailFrost: new THREE.MeshBasicMaterial({ color: 0x8ef7ff, transparent: true, opacity: 0.88 }),
    arrowTrailFirework: new THREE.MeshBasicMaterial({ color: 0xff7ae5, transparent: true, opacity: 0.88 }),
    arrowTrailStar: new THREE.MeshBasicMaterial({ color: 0xffe45c, transparent: true, opacity: 0.9 }),
    distantMountain: new THREE.MeshStandardMaterial({ color: 0x5aaad6, roughness: 0.92, flatShading: true }),
    distantHill: new THREE.MeshStandardMaterial({ color: 0x49bf7a, roughness: 0.9, flatShading: true }),
    ocean: new THREE.MeshStandardMaterial({ color: 0x2692f5, roughness: 0.28, metalness: 0.1 }),
    sunCore: new THREE.MeshBasicMaterial({ color: 0xfff39e }),
    sunHalo: new THREE.MeshBasicMaterial({ color: 0xffe670, transparent: true, opacity: 0.28 }),
    contactShadow: new THREE.MeshBasicMaterial({ color: 0x10203a, transparent: true, opacity: 0.28, depthWrite: false }),
    iceberg: new THREE.MeshStandardMaterial({ color: 0xdff4ff, roughness: 0.35, flatShading: true }),
    lavaGlow: new THREE.MeshBasicMaterial({ color: 0xff621a, transparent: true, opacity: 0.78 }),
    flowerYellow: new THREE.MeshBasicMaterial({ color: 0xffe44d }),
    flowerPink: new THREE.MeshBasicMaterial({ color: 0xff7eb3 }),
    flowerWhite: new THREE.MeshBasicMaterial({ color: 0xffffff }),
    redCape: new THREE.MeshStandardMaterial({ color: 0xc9142b, roughness: 0.5, side: THREE.DoubleSide }),
    obeliskSand: new THREE.MeshStandardMaterial({ color: 0xebd09a, roughness: 0.75, flatShading: true })
  };

  Object.keys(SharedMats).forEach((k) => {
    SharedMats[k].userData.shared = true;
  });

  /** Per-biome lush sky gradient definitions (8 worlds across 30 levels!) */
  const SKY_PALETTES = {
    meadow: ['#1f8eff', '#5ecbff', '#c8f4ff'],
    desert: ['#2ca7f2', '#7ad8ff', '#ffebb8'],
    snow: ['#2c7ce0', '#7cc7ff', '#e4f5ff'],
    volcano: ['#4a2559', '#c94c57', '#ffba75'],
    sakura: ['#4daeff', '#f5a8d2', '#ffe6f2'],
    jungle: ['#169e9e', '#52deb8', '#d2ffe6'],
    starlight: ['#13184a', '#353e99', '#7f78d2'],
    skyisland: ['#2496ff', '#8cd9ff', '#fff9d6']
  };

  /** Build large gradient sky dome sphere */
  function createSkyDome() {
    const geo = new THREE.SphereGeometry(190, 16, 12);
    geo.userData.shared = true;
    const tex = Tex.createSkyGradientTexture('#1f8eff', '#5ecbff', '#c8f4ff');
    const mat = new THREE.MeshBasicMaterial({ map: tex, side: THREE.BackSide, fog: false, depthWrite: false });
    mat.userData.shared = true;
    const dome = new THREE.Mesh(geo, mat);
    dome.renderOrder = -10;
    return dome;
  }

  /** Apply biome palette to shared materials AND sky dome */
  function applyBiome(biome, biomeKey, skyDome) {
    if (!biome) return;
    SharedMats.grass.color.setHex(biome.grass);
    SharedMats.grassLip.color.setHex(biome.grass).multiplyScalar(0.84);
    SharedMats.cliff.color.setHex(biome.cliff);
    SharedMats.ocean.color.setHex(
      biome.isDesert
        ? 0xf3c567
        : biome.isSnow
        ? 0x1f7ad1
        : biome.ocean || (biomeKey === 'volcano' ? 0x30223d : 0x2b95f5)
    );
    SharedMats.ocean.roughness = biome.isDesert ? 0.88 : 0.28;
    SharedMats.distantMountain.color.setHex(biome.mountain);
    SharedMats.distantHill.color.setHex(biome.hill);
    SharedMats.sunCore.color.setHex(biome.sun);
    SharedMats.sunHalo.color.setHex(biome.sun);
    SharedMats.foam.opacity = biome.isDesert ? 0.0 : 0.78;
    SharedMats.cloudHorizon.color.setHex(
      biomeKey === 'volcano'
        ? 0xffcfb3
        : biomeKey === 'sakura'
        ? 0xffe4f1
        : biomeKey === 'starlight'
        ? 0x9aa4e8
        : 0xf7fbff
    );

    if (skyDome && skyDome.material && Tex) {
      const stops = SKY_PALETTES[biomeKey] || SKY_PALETTES.meadow;
      const oldMap = skyDome.material.map;
      skyDome.material.map = Tex.createSkyGradientTexture(stops[0], stops[1], stops[2]);
      skyDome.material.needsUpdate = true;
      if (oldMap) oldMap.dispose();
    }
  }

  /**
   * Scale BoxGeometry UVs proportionally to world dimensions (w, h, d)
   * so stone bricks and wooden planks NEVER stretch or squish!
   */
  function scaleBoxUVs(geo, w, h, d, tileSize) {
    const t = tileSize || 2.4;
    const uv = geo.attributes.uv;
    // BoxGeometry face order: +X (d,h), -X (d,h), +Y (w,d), -Y (w,d), +Z (w,h), -Z (w,h)
    const faceDims = [
      [d, h],
      [d, h],
      [w, d],
      [w, d],
      [w, h],
      [w, h]
    ];
    for (let f = 0; f < 6; f++) {
      const sx = Math.max(0.5, faceDims[f][0] / t);
      const sy = Math.max(0.5, faceDims[f][1] / t);
      for (let v = 0; v < 4; v++) {
        const idx = f * 4 + v;
        uv.setXY(idx, uv.getX(idx) * sx, uv.getY(idx) * sy);
      }
    }
    uv.needsUpdate = true;
    return geo;
  }

  /** Scale CylinderGeometry side UVs cleanly for round stone towers */
  function scaleCylinderUVs(geo, radius, height, tileSize) {
    const t = tileSize || 2.4;
    const circ = 2 * Math.PI * radius;
    const sx = Math.max(1, Math.round(circ / t));
    const sy = Math.max(0.75, height / t);
    const uv = geo.attributes.uv;
    for (let i = 0; i < uv.count; i++) {
      uv.setXY(i, uv.getX(i) * sx, uv.getY(i) * sy);
    }
    uv.needsUpdate = true;
    return geo;
  }

  function disposeObject3D(obj) {
    if (!obj) return;
    obj.traverse((child) => {
      if (child.geometry && !child.geometry.userData.shared) {
        child.geometry.dispose();
      }
      if (child.material) {
        const mats = Array.isArray(child.material) ? child.material : [child.material];
        mats.forEach((m) => {
          if (m && !m.userData.shared) {
            if (m.map && !m.map.userData?.shared) m.map.dispose();
            m.dispose();
          }
        });
      }
    });
  }

  /** Vibrant shimmering ocean + drifting white sea-foam wave streaks (like ss_9.jpg!) */
  function createOcean() {
    const group = new THREE.Group();

    const geo = new THREE.PlaneGeometry(240, 140, 22, 14);
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position;
    const baseY = new Float32Array(pos.count);
    for (let i = 0; i < pos.count; i++) {
      const y = (Math.random() - 0.5) * 0.16;
      pos.setY(i, y);
      baseY[i] = y;
    }
    geo.computeVertexNormals();
    geo.userData.shared = true;

    const surface = new THREE.Mesh(geo, SharedMats.ocean);
    surface.position.set(0, 0, -4);
    surface.receiveShadow = true;
    surface.userData.baseY = baseY;
    group.add(surface);

    // Cute cartoon white sea-foam streaks floating on the water!
    const streakGeo = new THREE.PlaneGeometry(2.6, 0.28);
    streakGeo.rotateX(-Math.PI / 2);
    streakGeo.userData.shared = true;
    const streaks = [];
    const streakPositions = [
      [-18, -9], [-5, 7], [0, -7], [4, 8], [16, -9],
      [-2, 0.5], [1, -3.5], [22, 6], [-22, 5], [28, -5]
    ];
    streakPositions.forEach((sp, i) => {
      const st = new THREE.Mesh(streakGeo, SharedMats.foam);
      st.position.set(sp[0], 0.09, sp[1]);
      st.scale.x = 0.7 + (i % 3) * 0.45;
      st.userData.phase = i * 1.1;
      st.userData.baseZ = sp[1];
      group.add(st);
      streaks.push(st);
    });

    group.userData.surface = surface;
    group.userData.streaks = streaks;
    return group;
  }

  /** Layered stylized chunky island with rounded grass overhang & secondary terrace (like ss_9.jpg!) */
  function createIsland(cfg) {
    const group = new THREE.Group();
    const { x, y, rx, rz } = cfg;

    // Main faceted cliff body
    const cliffH = y + 3.4;
    const cliffGeo = new THREE.CylinderGeometry(0.96, 0.76, cliffH, 8, 1);
    cliffGeo.scale(rx, 1, rz);
    const cliff = new THREE.Mesh(cliffGeo, SharedMats.cliff);
    cliff.position.set(x, y - cliffH / 2 - 0.42, 0);
    cliff.receiveShadow = true;
    group.add(cliff);

    // Lower darker grass rim
    const lipGeo = new THREE.CylinderGeometry(1.03, 0.99, 0.42, 8, 1);
    lipGeo.scale(rx, 1, rz);
    const lip = new THREE.Mesh(lipGeo, SharedMats.grassLip);
    lip.position.set(x, y - 0.46, 0);
    lip.receiveShadow = true;
    group.add(lip);

    // Vibrant emerald grass plateau top (sits cleanly 0.02 below baseY so castle plinths never Z-fight!)
    const capGeo = new THREE.CylinderGeometry(1.02, 1.04, 0.34, 8, 1);
    capGeo.scale(rx, 1, rz);
    const cap = new THREE.Mesh(capGeo, SharedMats.grass);
    cap.position.set(x, y - 0.19, 0);
    cap.receiveShadow = true;
    group.add(cap);

    // Cute side mini-ledge sticking out into the sea (adds organic toy-island charm!)
    const sideDir = x < 0 ? 1 : -1;
    const ledgeCliff = new THREE.Mesh(
      new THREE.CylinderGeometry(1.75, 1.4, cliffH * 0.75, 6),
      SharedMats.cliff
    );
    ledgeCliff.position.set(x - sideDir * (rx * 0.45), y - cliffH * 0.4 - 0.85, rz * 0.62);
    const ledgeCap = new THREE.Mesh(
      new THREE.CylinderGeometry(1.88, 1.82, 0.42, 6),
      SharedMats.grass
    );
    ledgeCap.position.set(x - sideDir * (rx * 0.45), y - 0.65, rz * 0.62);
    ledgeCap.receiveShadow = true;
    group.add(ledgeCliff, ledgeCap);

    // Bright white shoreline foam ring (animated gentle breathing pulse!)
    const foamGeo = new THREE.RingGeometry(0.96, 1.15, 16);
    foamGeo.rotateX(-Math.PI / 2);
    foamGeo.scale(rx, 1, rz);
    const foam = new THREE.Mesh(foamGeo, SharedMats.foam);
    foam.position.set(x, 0.08, 0);
    group.add(foam);
    group.userData.foam = foam;

    // Cute meadow wildflowers clustered near island edges (visible on Meadow islands)
    if (cfg.addFlowers) {
      const flowerMats = [SharedMats.flowerYellow, SharedMats.flowerPink, SharedMats.flowerWhite];
      const fGeo = new THREE.OctahedronGeometry(0.14, 0);
      fGeo.userData.shared = true;
      for (let i = 0; i < 9; i++) {
        const a = (i / 9) * Math.PI * 2 + 0.3;
        const fr = 0.72 + (i % 3) * 0.07;
        const f = new THREE.Mesh(fGeo, flowerMats[i % flowerMats.length]);
        f.position.set(x + Math.cos(a) * rx * fr, y + 0.08, Math.sin(a) * rz * fr);
        group.add(f);
      }
    }

    return group;
  }

  /** Desert decorative sandstone obelisk with golden capstone */
  function createObelisk(x, y, z, scale) {
    const group = new THREE.Group();
    const s = scale || 1;
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.35, 0.95), SharedMats.obeliskSand);
    base.position.y = 0.175;
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.42, 2.3, 4), SharedMats.obeliskSand);
    shaft.rotation.y = Math.PI / 4;
    shaft.position.y = 1.48;
    shaft.castShadow = true;
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.26, 0.48, 4), SharedMats.gold);
    tip.rotation.y = Math.PI / 4;
    tip.position.y = 2.86;
    group.add(base, shaft, tip);
    group.position.set(x, y, z);
    group.scale.setScalar(s);
    return group;
  }

  /** Floating low-poly Arctic Iceberg for Snow biome */
  function createIceberg(x, z, scale) {
    const group = new THREE.Group();
    const s = scale || 1;
    const m1 = new THREE.Mesh(new THREE.DodecahedronGeometry(1.5, 0), SharedMats.iceberg);
    m1.scale.set(1.4, 0.62, 1.1);
    m1.position.y = 0.35;
    const m2 = new THREE.Mesh(new THREE.ConeGeometry(0.85, 1.5, 5), SharedMats.snowLeaf);
    m2.position.set(0.45, 1.0, -0.2);
    group.add(m1, m2);
    group.position.set(x, 0, z);
    group.scale.setScalar(s);
    group.userData.phase = Math.random() * Math.PI * 2;
    return group;
  }

  /** Cute low-poly gliding Seagull circling high above Meadow islands */
  function createSeagull(cx, y, cz, radius) {
    const group = new THREE.Group();
    const wingGeo = new THREE.BoxGeometry(0.75, 0.06, 0.22);
    wingGeo.userData.shared = true;
    const leftW = new THREE.Mesh(wingGeo, SharedMats.cloud);
    leftW.position.x = -0.36;
    const rightW = new THREE.Mesh(wingGeo, SharedMats.cloud);
    rightW.position.x = 0.36;
    const leftPivot = new THREE.Group();
    leftPivot.add(leftW);
    const rightPivot = new THREE.Group();
    rightPivot.add(rightW);
    group.add(leftPivot, rightPivot);
    return {
      group,
      leftPivot,
      rightPivot,
      cx,
      y,
      cz,
      radius: radius || 12,
      angle: Math.random() * Math.PI * 2,
      speed: 0.28 + Math.random() * 0.16,
      flapPhase: Math.random() * Math.PI * 2
    };
  }

  /** Cute round clustered cartoon lollipop tree (straight from ss_9.jpg!) */
  function createTree(x, y, z, scale, isSnow) {
    const group = new THREE.Group();
    const s = scale || 1;

    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.24, 1.25, 8), SharedMats.trunk);
    trunk.position.y = 0.62;
    trunk.castShadow = true;
    group.add(trunk);

    const mainFoliage = new THREE.Mesh(
      new THREE.SphereGeometry(0.88, 12, 10),
      isSnow ? SharedMats.snowLeaf : SharedMats.leaf2
    );
    mainFoliage.position.set(0, 1.65, 0);
    mainFoliage.castShadow = true;
    group.add(mainFoliage);

    const puff1 = new THREE.Mesh(
      new THREE.SphereGeometry(0.64, 10, 8),
      isSnow ? SharedMats.snowLeaf : SharedMats.leaf1
    );
    puff1.position.set(0.42, 1.88, 0.24);
    puff1.castShadow = true;
    const puff2 = new THREE.Mesh(
      new THREE.SphereGeometry(0.54, 10, 8),
      isSnow ? SharedMats.cloud : SharedMats.leafHighlight
    );
    puff2.position.set(-0.36, 2.02, -0.18);
    group.add(puff1, puff2);

    group.position.set(x, y, z);
    group.scale.setScalar(s);
    return group;
  }

  function createCactus(x, y, z, scale) {
    const group = new THREE.Group();
    const s = scale || 1;
    const main = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.26, 2.1, 10), SharedMats.cactus);
    main.position.y = 1.05;
    main.castShadow = true;
    const topCap = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 8), SharedMats.cactus);
    topCap.position.y = 2.1;
    group.add(main, topCap);

    const armL = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.16, 0.85, 8), SharedMats.cactus);
    armL.position.set(0.35, 1.35, 0);
    armL.rotation.z = -0.35;
    const armR = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.16, 0.72, 8), SharedMats.cactus);
    armR.position.set(-0.33, 1.05, 0);
    armR.rotation.z = 0.4;
    group.add(armL, armR);

    group.position.set(x, y, z);
    group.scale.setScalar(s);
    return group;
  }

  function createRock(x, y, z, scale) {
    const s = scale || 1;
    const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(0.62, 1), SharedMats.rock);
    rock.position.set(x, y + 0.3 * s, z);
    rock.scale.set(1.25 * s, 0.68 * s, 0.95 * s);
    rock.rotation.set(0.2, Math.random() * 3, 0.15);
    rock.castShadow = true;
    rock.receiveShadow = true;
    return rock;
  }

  /** Fluffy soft smooth cartoon cloud */
  function createCloud(x, y, z, scale) {
    const group = new THREE.Group();
    const puffs = [
      { x: 0, y: 0, z: 0, r: 1.65 },
      { x: -1.45, y: -0.25, z: 0.15, r: 1.15 },
      { x: 1.48, y: -0.22, z: -0.1, r: 1.22 },
      { x: 0.45, y: 0.48, z: 0.25, r: 1.1 },
      { x: -0.55, y: 0.35, z: -0.2, r: 0.95 }
    ];
    puffs.forEach((p) => {
      const m = new THREE.Mesh(new THREE.SphereGeometry(p.r, 12, 10), SharedMats.cloud);
      m.position.set(p.x, p.y, p.z);
      m.scale.set(1.12, 0.76, 0.9);
      group.add(m);
    });
    group.position.set(x, y, z);
    group.scale.setScalar(scale || 1);
    group.userData.driftSpeed = 0.25 + Math.random() * 0.32;
    return group;
  }

  function createSun() {
    const group = new THREE.Group();
    const core = new THREE.Mesh(new THREE.SphereGeometry(3.8, 16, 12), SharedMats.sunCore);
    const halo = new THREE.Mesh(new THREE.SphereGeometry(5.6, 16, 12), SharedMats.sunHalo);
    group.add(core, halo);
    group.position.set(62, 27, -26);
    return group;
  }

  /**
   * Lush Horizon Scenery:
   * Signature billowy white cloud bank framing the far horizon (like ss_9.jpg!)
   * + scenic layered peaks / pyramids in the far backdrop!
   */
  function createHorizonScenery() {
    const group = new THREE.Group();

    // 1. Billowy Cartoon Cloud Bank ring along the far +X and -Z horizon!
    const bankSpheres = [
      [58, 4.5, -36, 11], [62, 6.2, -22, 13], [65, 5.0, -8, 12],
      [64, 6.8, 7, 14], [60, 4.8, 22, 12], [54, 4.2, 35, 10],
      [32, 3.8, -54, 12], [12, 5.2, -58, 13], [-12, 4.8, -58, 12], [-34, 4.2, -52, 11]
    ];
    const puffGeo = new THREE.SphereGeometry(1, 14, 10);
    puffGeo.userData.shared = true;
    bankSpheres.forEach((b) => {
      const m = new THREE.Mesh(puffGeo, SharedMats.cloudHorizon);
      m.position.set(b[0], b[1], b[2]);
      m.scale.set(b[3] * 1.15, b[3] * 0.72, b[3] * 1.15);
      group.add(m);
    });

    // 2. Sculpted distant peaks / desert pyramids rising softly behind the cloud bank!
    const peaks = [
      { x: 74, z: -24, r: 19, h: 20, mat: SharedMats.distantMountain },
      { x: 82, z: 2, r: 24, h: 25, mat: SharedMats.distantMountain },
      { x: 76, z: 28, r: 20, h: 19, mat: SharedMats.distantMountain },
      { x: 52, z: -30, r: 13, h: 8.5, mat: SharedMats.distantHill },
      { x: 54, z: 24, r: 12, h: 7.5, mat: SharedMats.distantHill },
      { x: -16, z: -64, r: 22, h: 20, mat: SharedMats.distantMountain },
      { x: 20, z: -62, r: 22, h: 21, mat: SharedMats.distantMountain }
    ];
    peaks.forEach((p) => {
      const geo = new THREE.ConeGeometry(p.r, p.h, 4);
      geo.userData.shared = true;
      const m = new THREE.Mesh(geo, p.mat);
      m.position.set(p.x, p.h * 0.42 - 1.0, p.z);
      m.rotation.y = Math.PI * 0.25;
      group.add(m);
    });

    return group;
  }

  function createTntBarrel(cfg) {
    const group = new THREE.Group();
    const shadow = new THREE.Mesh(new THREE.CircleGeometry(0.56, 12), SharedMats.contactShadow);
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.04;
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.42, 1.15, 12), SharedMats.tntRed);
    body.position.y = 0.58;
    body.castShadow = true;
    const bandTop = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.48, 0.14, 12), SharedMats.iron);
    bandTop.position.y = 0.94;
    const bandMid = new THREE.Mesh(new THREE.CylinderGeometry(0.49, 0.49, 0.28, 12), SharedMats.tntBand);
    bandMid.position.y = 0.58;
    const bandBot = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.14, 12), SharedMats.iron);
    bandBot.position.y = 0.22;
    const spark = new THREE.Mesh(new THREE.OctahedronGeometry(0.17, 0), SharedMats.flameInner);
    spark.position.y = 1.28;
    group.add(shadow, body, bandTop, bandMid, bandBot, spark);
    group.position.set(cfg.x, cfg.y, cfg.z || 0);
    return { group, spark, x: cfg.x, y: cfg.y, z: cfg.z || 0, exploded: false, radius: 0.65 };
  }

  function createVikingShip(cfg) {
    const group = new THREE.Group();
    const hull = new THREE.Mesh(new THREE.BoxGeometry(4.2, 1.1, 2.5), SharedMats.woodDark);
    hull.position.y = 0.85;
    hull.castShadow = true;
    hull.receiveShadow = true;
    const deck = new THREE.Mesh(new THREE.BoxGeometry(3.9, 0.22, 2.3), SharedMats.woodDeck);
    deck.position.y = 1.42;
    deck.receiveShadow = true;

    const prow = new THREE.Mesh(new THREE.ConeGeometry(0.9, 1.8, 6), SharedMats.woodDark);
    prow.rotation.z = Math.PI * 0.45;
    prow.position.set(-2.35, 1.35, 0);
    const stern = new THREE.Mesh(new THREE.ConeGeometry(0.8, 1.4, 6), SharedMats.woodDark);
    stern.rotation.z = -Math.PI * 0.42;
    stern.position.set(2.25, 1.25, 0);
    const dragon = new THREE.Mesh(new THREE.SphereGeometry(0.34, 10, 8), SharedMats.gold);
    dragon.position.set(-2.95, 2.05, 0);

    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.12, 4.4, 8), SharedMats.woodDark);
    mast.position.set(0.2, 3.4, -0.95);
    const sail = new THREE.Mesh(new THREE.BoxGeometry(2.4, 2.1, 0.14), SharedMats.sailWhite);
    sail.position.set(0.2, 3.85, -0.95);
    sail.castShadow = true;
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(2.44, 0.55, 0.16), SharedMats.redBody);
    stripe.position.set(0.2, 3.85, -0.95);

    group.add(hull, deck, prow, stern, dragon, mast, sail, stripe);

    for (let i = -1; i <= 1; i++) {
      const sh = new THREE.Mesh(
        new THREE.CylinderGeometry(0.38, 0.38, 0.12, 12),
        i === 0 ? SharedMats.gold : SharedMats.redBody
      );
      sh.rotation.x = Math.PI / 2;
      sh.position.set(i * 1.1, 1.2, 1.28);
      group.add(sh);
    }

    group.position.set(cfg.x, 0, cfg.z || 0);
    return { group, baseX: cfg.x, phase: Math.random() * Math.PI * 2 };
  }

  /**
   * Sculpted Medieval Castle Block with masonry texture, wooden floor deck inlay,
   * architectural cornice/plinth, corner columns, arched gateway & hanging team banner!
   */
  function createCastleBlock(cfg) {
    const group = new THREE.Group();
    const { x, y, z, w, h, d, type, destructible, hp } = cfg;
    const isBlueSide = x < 0;

    let baseMat = SharedMats.stone;
    if (type === 'stone_dark') baseMat = SharedMats.stoneDark;
    else if (type === 'merlon') baseMat = cfg.goldSkin ? SharedMats.gold : SharedMats.stoneTrim;
    else if (type === 'roof_green') baseMat = cfg.goldSkin ? SharedMats.gold : SharedMats.roofGreen;
    else if (type === 'wood' || type === 'wood_wall') baseMat = SharedMats.wood;

    const mainMat = destructible ? baseMat.clone() : baseMat;
    if (destructible) mainMat.userData.shared = false;

    if (type === 'round_tower') {
      // Iconic Archery Bastions cylindrical medieval stone watchtower (like ss_9.jpg & gp_0.jpg!)
      const r = Math.max(w, d) * 0.48;
      const trimMat = cfg.goldSkin ? SharedMats.gold : SharedMats.stoneTrim;
      const cylGeo = scaleCylinderUVs(new THREE.CylinderGeometry(r, r * 1.04, h, 16), r, h, 2.3);
      const cyl = new THREE.Mesh(cylGeo, mainMat);
      cyl.castShadow = true;
      cyl.receiveShadow = true;
      group.add(cyl);

      // Molded circular stone base ring & upper corbel rim (non-coplanar offsets prevent mobile Z-fighting!)
      const baseRing = new THREE.Mesh(new THREE.CylinderGeometry(r * 1.1, r * 1.14, 0.24, 16), trimMat);
      baseRing.position.y = -h / 2 + 0.16;
      const topRim = new THREE.Mesh(new THREE.CylinderGeometry(r * 1.12, r * 1.04, 0.3, 16), trimMat);
      topRim.position.y = h / 2 - 0.2;
      topRim.receiveShadow = true;
      group.add(baseRing, topRim);

      // Circular warm wooden deck resting cleanly on top (zero coplanar overlap!)
      const deck = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.94, r * 0.94, 0.08, 16), SharedMats.woodDeck);
      deck.position.y = h / 2 + 0.045;
      deck.receiveShadow = true;
      group.add(deck);

      // Ring of 8 chunky medieval crenellation battlements around top rim!
      for (let i = 0; i < 8; i++) {
        const ang = (i / 8) * Math.PI * 2;
        const mTooth = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.44, 0.44), trimMat);
        mTooth.position.set(Math.cos(ang) * (r * 0.96), h / 2 + 0.27, Math.sin(ang) * (r * 0.96));
        mTooth.rotation.y = -ang;
        mTooth.castShadow = true;
        group.add(mTooth);
      }

      // Hanging Heraldic Team Banner facing the battlefield (clear depth offset for mobile GPUs!)
      const bannerFaceX = isBlueSide ? r + 0.12 : -r - 0.12;
      const banner = new THREE.Mesh(
        new THREE.PlaneGeometry(0.95, 1.45),
        isBlueSide ? SharedMats.bannerBlue : SharedMats.bannerRed
      );
      banner.position.set(bannerFaceX, 0.05, 0);
      banner.rotation.y = isBlueSide ? Math.PI / 2 : -Math.PI / 2;
      group.add(banner);
    } else {
      const boxGeo = scaleBoxUVs(new THREE.BoxGeometry(w, h, d), w, h, d, type.indexOf('wood') >= 0 ? 2.2 : 2.5);
      const mainMesh = new THREE.Mesh(boxGeo, mainMat);
      mainMesh.castShadow = true;
      mainMesh.receiveShadow = true;
      group.add(mainMesh);
    }

    if (type === 'stone' || type === 'stone_dark') {
      const trimMat = cfg.goldSkin ? SharedMats.gold : SharedMats.stoneTrim;

      // Molded stone base plinth & top cornice ledge (offset cleanly from ±h/2 to eliminate mobile Z-fighting!)
      const plinth = new THREE.Mesh(new THREE.BoxGeometry(w + 0.24, 0.22, d + 0.24), trimMat);
      plinth.position.y = -h / 2 + 0.15;
      plinth.receiveShadow = true;
      const cornice = new THREE.Mesh(new THREE.BoxGeometry(w + 0.22, 0.2, d + 0.22), trimMat);
      cornice.position.y = h / 2 - 0.15;
      cornice.receiveShadow = true;
      group.add(plinth, cornice);

      // Warm wooden floorboard deck resting cleanly on top of stone block (zero coplanar intersection!)
      if (w >= 2.2) {
        const deck = new THREE.Mesh(
          new THREE.BoxGeometry(w - 0.18, 0.08, d - 0.18),
          SharedMats.woodDeck
        );
        deck.position.y = h / 2 + 0.045;
        deck.receiveShadow = true;
        group.add(deck);
      }

      // Classical corner pilasters on tall stone towers (h >= 2.5)
      if (h >= 2.5 && w >= 2.4) {
        const colGeo = new THREE.CylinderGeometry(0.18, 0.22, h - 0.36, 8);
        const cx = w / 2 - 0.1;
        const cz = d / 2 - 0.1;
        [
          [-cx, cz],
          [cx, cz],
          [-cx, -cz],
          [cx, -cz]
        ].forEach((pos) => {
          const col = new THREE.Mesh(colGeo, trimMat);
          col.position.set(pos[0], 0, pos[1]);
          group.add(col);
        });

        // Hanging Heraldic Team Banner facing the battlefield (clear offset for mobile depth buffer!)
        const bannerFaceX = isBlueSide ? w / 2 + 0.11 : -w / 2 - 0.11;
        const banner = new THREE.Mesh(
          new THREE.PlaneGeometry(1.05, 1.55),
          isBlueSide ? SharedMats.bannerBlue : SharedMats.bannerRed
        );
        banner.position.set(bannerFaceX, 0.1, 0);
        banner.rotation.y = isBlueSide ? Math.PI / 2 : -Math.PI / 2;
        group.add(banner);
      }

      // Arched wooden castle gate on ground-floor wide stone bases (cleanly proud of stone face!)
      if (w >= 4.2 && h >= 2.0 && y <= 4.5) {
        const gateFaceX = isBlueSide ? w / 2 + 0.09 : -w / 2 - 0.09;
        const gate = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.35, 1.15), SharedMats.woodDark);
        gate.position.set(gateFaceX, -h / 2 + 0.74, 0);
        const arch = new THREE.Mesh(new THREE.CylinderGeometry(0.58, 0.58, 0.12, 10), SharedMats.woodDark);
        arch.rotation.z = Math.PI / 2;
        arch.position.set(gateFaceX, -h / 2 + 1.38, 0);
        group.add(gate, arch);
      }
    } else if (type === 'merlon') {
      const teeth = 3;
      const capMat = cfg.goldSkin ? SharedMats.gold : SharedMats.stoneTrim;
      for (let i = 0; i < teeth; i++) {
        const tz = -d / 2 + ((i + 0.5) * d) / teeth;
        const tooth = new THREE.Mesh(new THREE.BoxGeometry(w * 1.1, 0.36, (d / teeth) * 0.58), capMat);
        tooth.position.set(0, h / 2 + 0.18, tz);
        tooth.castShadow = true;
        group.add(tooth);
      }
    } else if (type === 'roof_green') {
      const ridges = 4;
      for (let i = 0; i < ridges; i++) {
        const tz = -d / 2 + ((i + 0.5) * d) / ridges;
        const tile = new THREE.Mesh(
          new THREE.CylinderGeometry(0.2, 0.24, w * 1.32, 8),
          i % 2 === 0 ? SharedMats.roofGreen : SharedMats.roofGreenDark
        );
        tile.rotation.z = Math.PI / 2;
        tile.position.set(0, h / 2 + 0.11, tz);
        group.add(tile);
      }
    } else if (type === 'wood' || type === 'wood_wall') {
      const strapTop = new THREE.Mesh(new THREE.BoxGeometry(w + 0.1, 0.14, d + 0.1), SharedMats.woodDark);
      strapTop.position.y = h / 2 - 0.12;
      const strapBot = new THREE.Mesh(new THREE.BoxGeometry(w + 0.1, 0.14, d + 0.1), SharedMats.woodDark);
      strapBot.position.y = -h / 2 + 0.12;
      group.add(strapTop, strapBot);
      if (type === 'wood_wall') {
        const ironBand = new THREE.Mesh(new THREE.BoxGeometry(w + 0.14, 0.18, d + 0.14), SharedMats.iron);
        group.add(ironBand);
      }
    }

    group.position.set(x, y + h / 2, z || 0);

    return {
      group,
      mainMat,
      type,
      destructible: !!destructible,
      hp: hp || 9999,
      maxHp: hp || 9999,
      destroyed: false,
      x,
      y,
      z: z || 0,
      w,
      h,
      d,
      minX: x - w / 2,
      maxX: x + w / 2,
      minY: y,
      maxY: y + h,
      minZ: (z || 0) - d / 2,
      maxZ: (z || 0) + d / 2,
      flashTimer: 0,
      stuckArrows: []
    };
  }

  function createLadder(cfg) {
    const group = new THREE.Group();
    const h = cfg.h;
    const width = 0.72;
    const railGeo = new THREE.CylinderGeometry(0.055, 0.055, h, 6);
    const leftRail = new THREE.Mesh(railGeo, SharedMats.woodDark);
    leftRail.position.set(0, h / 2, -width / 2);
    const rightRail = new THREE.Mesh(railGeo, SharedMats.woodDark);
    rightRail.position.set(0, h / 2, width / 2);
    group.add(leftRail, rightRail);

    const rungs = Math.max(3, Math.floor(h / 0.52));
    for (let i = 0; i < rungs; i++) {
      const rung = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, width, 6), SharedMats.woodDeck);
      rung.rotation.x = Math.PI / 2;
      rung.position.set(0, ((i + 0.5) / rungs) * h, 0);
      group.add(rung);
    }
    group.position.set(cfg.x, cfg.y, cfg.z || 1.45);
    group.rotation.y = Math.PI / 2;
    return group;
  }

  function createFlag(cfg) {
    const group = new THREE.Group();
    const poleH = 2.75;
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.075, poleH, 8), SharedMats.woodDark);
    pole.position.y = poleH / 2;
    pole.castShadow = true;
    const finial = new THREE.Mesh(new THREE.SphereGeometry(0.15, 10, 8), SharedMats.gold);
    finial.position.y = poleH + 0.06;
    group.add(pole, finial);

    const clothPivot = new THREE.Group();
    clothPivot.position.set(0, poleH - 0.48, 0);

    const shape = new THREE.Shape();
    shape.moveTo(0, 0.44);
    shape.lineTo(1.65, 0.16);
    shape.lineTo(1.28, -0.04);
    shape.lineTo(1.65, -0.3);
    shape.lineTo(0, -0.44);
    shape.closePath();

    const cloth = new THREE.Mesh(
      new THREE.ShapeGeometry(shape),
      cfg.team === 'blue' ? SharedMats.flagBlue : SharedMats.flagRed
    );
    cloth.castShadow = true;
    clothPivot.add(cloth);
    group.add(clothPivot);

    group.position.set(cfg.x, cfg.y, cfg.z || -1.1);
    return { group, clothPivot, phase: Math.random() * Math.PI * 2 };
  }

  function createHealthBar(width) {
    const group = new THREE.Group();
    const bg = new THREE.Mesh(
      new THREE.PlaneGeometry(width + 0.12, 0.24),
      new THREE.MeshBasicMaterial({ color: 0x182336, side: THREE.DoubleSide })
    );
    const fillMat = new THREE.MeshBasicMaterial({ color: 0x45e858, side: THREE.DoubleSide });
    const fill = new THREE.Mesh(new THREE.PlaneGeometry(width, 0.16), fillMat);
    fill.position.z = 0.02;
    group.add(bg, fill);
    group.visible = false;
    return { group, fill, fillMat, maxWidth: width };
  }

  function createStunStars() {
    const group = new THREE.Group();
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2;
      const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.17, 0), SharedMats.starYellow);
      star.position.set(Math.cos(a) * 0.54, 0, Math.sin(a) * 0.54);
      group.add(star);
    }
    group.visible = false;
    return group;
  }

  /** Sculpted tapered flowing cape (3-segment gentle curve instead of a stiff box!) */
  function createFlowingCape(mat) {
    const capeGroup = new THREE.Group();
    const shape = new THREE.Shape();
    shape.moveTo(-0.3, 0);
    shape.lineTo(0.3, 0);
    shape.lineTo(0.46, -1.18);
    shape.quadraticCurveTo(0, -1.32, -0.46, -1.18);
    shape.closePath();

    const geo = new THREE.ShapeGeometry(shape);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.rotation.y = -Math.PI / 2;
    mesh.castShadow = true;
    capeGroup.add(mesh);
    capeGroup.position.set(-0.28, 1.24, 0);
    capeGroup.rotation.z = -0.26;
    return capeGroup;
  }

  /**
   * Build adorable Glossy Toy 3D Stickman-Knight / Hero!
   * Smooth rubber-toy body + iconic medieval flared Kettle Helmet + two arms!
   */
  function createUnit(cfg, team) {
    const role = cfg.role || 'archer';
    const tier = cfg.tier || 1;
    const isThor = role === 'thor';
    const isWizard = role === 'wizard';
    const isCaptain = role === 'captain';
    const isShield = role === 'shield';
    const isBoss = role === 'boss';
    const isBalloon = role === 'balloon';

    const root = new THREE.Group();
    const visual = new THREE.Group();
    root.add(visual);

    // Soft circular ground contact shadow (keeps every character solidly grounded on castle decks!)
    if (!isBalloon) {
      const cShadow = new THREE.Mesh(new THREE.CircleGeometry(0.46, 12), SharedMats.contactShadow);
      cShadow.rotation.x = -Math.PI / 2;
      cShadow.position.y = 0.04;
      visual.add(cShadow);
    }

    let baseBody = team === 'blue' ? SharedMats.blueBody : SharedMats.redBody;
    if (isWizard) baseBody = SharedMats.wizardRobe;
    else if (team === 'blue' && role === 'archer') {
      if (tier === 3) baseBody = SharedMats.gold;
      else if (tier === 5) baseBody = SharedMats.emeraldArmor;
      else if (tier === 6) baseBody = SharedMats.flameArmor;
      else if (tier === 7) baseBody = SharedMats.skyCyanArmor;
      else if (tier === 8) baseBody = SharedMats.frostKnightArmor;
      else if (tier === 9) baseBody = SharedMats.thunderArmor;
      else if (tier >= 10) baseBody = SharedMats.celestialArmor;
    }
    const armorMat = baseBody.clone();
    armorMat.userData.shared = false;
    const darkMat = team === 'blue' ? SharedMats.blueDark : SharedMats.redDark;

    const tierScale = team === 'blue' && role === 'archer' ? 1 + Math.min(tier - 1, 9) * 0.042 : 1.0;
    const scale = isBoss ? 1.74 : isThor ? 1.26 : isWizard ? 1.14 : isCaptain ? 1.12 : isShield ? 1.07 : tierScale;

    // Smooth capsule legs & cute rounded boots
    const legGeo = new THREE.CylinderGeometry(0.125, 0.115, 0.56, 10);
    const footGeo = new THREE.SphereGeometry(0.135, 10, 8);
    [-0.17, 0.17].forEach((lz) => {
      const leg = new THREE.Mesh(legGeo, armorMat);
      leg.position.set(0, 0.3, lz);
      leg.castShadow = true;
      const foot = new THREE.Mesh(footGeo, darkMat);
      foot.scale.set(1.25, 0.72, 1.0);
      foot.position.set(0.05, 0.08, lz);
      visual.add(leg, foot);
    });

    // Smooth glossy rounded torso + shoulders
    const torsoGeo = isWizard
      ? new THREE.CylinderGeometry(0.24, 0.46, 0.98, 12)
      : new THREE.CylinderGeometry(0.32, 0.25, 0.76, 12);
    const torso = new THREE.Mesh(torsoGeo, armorMat);
    torso.position.set(0, isWizard ? 0.8 : 0.88, 0);
    torso.castShadow = true;
    torso.receiveShadow = true;
    visual.add(torso);

    const shoulders = new THREE.Mesh(new THREE.SphereGeometry(0.31, 12, 10), armorMat);
    shoulders.scale.set(0.95, 0.75, 1.18);
    shoulders.position.set(0, 1.2, 0);
    visual.add(shoulders);

    // Belt + shiny buckle
    const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.285, 0.285, 0.13, 12), SharedMats.woodDark);
    belt.position.set(0, 0.62, 0);
    const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 0.16), SharedMats.gold);
    buckle.position.set(0.26, 0.62, 0);
    visual.add(belt, buckle);

    // Smooth round glossy head! (Classic Archery Bastions toy-stickman head!)
    const headGroup = new THREE.Group();
    headGroup.position.set(0, 1.58, 0);
    visual.add(headGroup);

    // Original Archery Bastions blue/red stickmen have vibrant team-colored glossy heads (Thor/Wizard have warm faces!)
    const headMat = isThor || isWizard ? SharedMats.skin : armorMat;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.35, 16, 12), headMat);
    head.castShadow = true;
    headGroup.add(head);

    if (isThor || isWizard) {
      const eyeGeo = new THREE.SphereGeometry(0.052, 8, 8);
      const leftEye = new THREE.Mesh(eyeGeo, SharedMats.eye);
      leftEye.position.set(0.31, 0.03, -0.12);
      const rightEye = new THREE.Mesh(eyeGeo, SharedMats.eye);
      rightEye.position.set(0.31, 0.03, 0.12);
      headGroup.add(leftEye, rightEye);
    }

    let capeMesh = null;
    let hammerMesh = null;
    let auraRing = null;
    let shieldMesh = null;
    let balloonGroup = null;
    const aimPivot = new THREE.Group();
    aimPivot.position.set(0.08, 1.08, 0);
    visual.add(aimPivot);

    if (isThor) {
      // Glowing cyan chest armor plates
      const rune1 = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.095, 0.06, 10), SharedMats.thorGlow);
      rune1.rotation.z = Math.PI / 2;
      rune1.position.set(0.3, 1.02, -0.13);
      const rune2 = rune1.clone();
      rune2.position.z = 0.13;
      visual.add(rune1, rune2);

      // Glossy Winged Silver Viking Helmet!
      const helm = new THREE.Mesh(
        new THREE.SphereGeometry(0.38, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.58),
        SharedMats.silver
      );
      helm.position.y = 0.05;
      helm.castShadow = true;
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.37, 0.045, 8, 16), SharedMats.gold);
      rim.rotation.x = Math.PI / 2;
      rim.position.y = 0.07;
      headGroup.add(helm, rim);

      const wingGeo = new THREE.ConeGeometry(0.14, 0.46, 6);
      const wingL = new THREE.Mesh(wingGeo, SharedMats.silver);
      wingL.position.set(-0.04, 0.28, -0.39);
      wingL.rotation.set(-0.55, 0, 0.35);
      const wingR = new THREE.Mesh(wingGeo, SharedMats.silver);
      wingR.position.set(-0.04, 0.28, 0.39);
      wingR.rotation.set(0.55, 0, 0.35);
      headGroup.add(wingL, wingR);

      const beard = new THREE.Mesh(new THREE.ConeGeometry(0.19, 0.28, 8), SharedMats.gold);
      beard.position.set(0.24, -0.22, 0);
      beard.rotation.z = Math.PI;
      headGroup.add(beard);

      // Tapered sculpted flowing royal blue cape!
      capeMesh = createFlowingCape(SharedMats.blueCape);
      visual.add(capeMesh);

      const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.095, 0.56, 10), SharedMats.skin);
      arm.rotation.z = -Math.PI / 2;
      arm.position.set(0.32, 0.04, 0.28);
      aimPivot.add(arm);

      hammerMesh = createThorHammerMesh(1.02);
      hammerMesh.position.set(0.62, 0.28, 0.28);
      aimPivot.add(hammerMesh);

      // Orbiting electric spark around Mjolnir so Thor always feels mythic!
      const sparkPivot = new THREE.Group();
      sparkPivot.position.set(0.62, 0.72, 0.28);
      const miniSpark = new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 0), SharedMats.thorGlow);
      miniSpark.position.x = 0.42;
      sparkPivot.add(miniSpark);
      aimPivot.add(sparkPivot);
      aimPivot.userData.heroOrb = sparkPivot;

      const auraMat = new THREE.MeshBasicMaterial({
        color: 0x45f3ff,
        transparent: true,
        opacity: 0.88,
        side: THREE.DoubleSide
      });
      auraRing = new THREE.Mesh(new THREE.RingGeometry(0.62, 0.88, 24), auraMat);
      auraRing.rotation.x = -Math.PI / 2;
      auraRing.position.y = 0.06;
      auraRing.visible = false;
      root.add(auraRing);
    } else if (isWizard) {
      const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.58, 0.08, 16), SharedMats.wizardRobe);
      brim.position.y = 0.22;
      const cone = new THREE.Mesh(new THREE.ConeGeometry(0.34, 0.94, 14), SharedMats.wizardRobe);
      cone.position.y = 0.66;
      cone.rotation.z = -0.14;
      const band = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.36, 0.12, 14), SharedMats.gold);
      band.position.y = 0.3;
      headGroup.add(brim, cone, band);

      const beard = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.34, 8), SharedMats.cloud);
      beard.position.set(0.24, -0.24, 0);
      beard.rotation.z = Math.PI;
      headGroup.add(beard);

      const staff = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.065, 1.55, 8), SharedMats.woodDark);
      staff.position.set(0.46, 0.15, 0.28);
      staff.rotation.z = -0.2;
      const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.26, 0), SharedMats.wizardFrost);
      crystal.position.set(0.6, 0.94, 0.28);
      aimPivot.add(staff, crystal);

      // Gently orbiting frost shard around the Ice Wizard's staff crystal!
      const orbPivot = new THREE.Group();
      orbPivot.position.set(0.6, 0.94, 0.28);
      const shard1 = new THREE.Mesh(new THREE.OctahedronGeometry(0.09, 0), SharedMats.wizardFrost);
      shard1.position.x = 0.36;
      const shard2 = shard1.clone();
      shard2.position.x = -0.36;
      orbPivot.add(shard1, shard2);
      aimPivot.add(orbPivot);
      aimPivot.userData.heroOrb = orbPivot;

      const auraMat = new THREE.MeshBasicMaterial({
        color: 0x9cf7ff,
        transparent: true,
        opacity: 0.88,
        side: THREE.DoubleSide
      });
      auraRing = new THREE.Mesh(new THREE.RingGeometry(0.58, 0.84, 24), auraMat);
      auraRing.rotation.x = -Math.PI / 2;
      auraRing.position.y = 0.06;
      auraRing.visible = false;
      root.add(auraRing);
    } else {
      // Archer / Captain / Shield / Boss / Balloon
      if (isBoss) {
        const crownBase = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.32, 0.24, 14), SharedMats.gold);
        crownBase.position.y = 0.32;
        headGroup.add(crownBase);
        for (let c = 0; c < 5; c++) {
          const ang = (c / 5) * Math.PI * 2;
          const spike = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.24, 6), SharedMats.gold);
          spike.position.set(Math.cos(ang) * 0.28, 0.5, Math.sin(ang) * 0.28);
          headGroup.add(spike);
        }
        // Glowing golden Boss eyes + golden shoulder pauldrons + crimson royal cape!
        const bEyeGeo = new THREE.SphereGeometry(0.06, 8, 8);
        const bEyeL = new THREE.Mesh(bEyeGeo, SharedMats.flameInner);
        bEyeL.position.set(0.32, 0.04, -0.12);
        const bEyeR = bEyeL.clone();
        bEyeR.position.z = 0.12;
        headGroup.add(bEyeL, bEyeR);

        [-0.38, 0.38].forEach((pz) => {
          const pauldron = new THREE.Mesh(new THREE.SphereGeometry(0.2, 10, 8), SharedMats.gold);
          pauldron.position.set(0, 1.24, pz);
          visual.add(pauldron);
        });
        const medal = new THREE.Mesh(new THREE.OctahedronGeometry(0.17, 0), SharedMats.gold);
        medal.position.set(0.32, 0.96, 0);
        visual.add(medal);
        capeMesh = createFlowingCape(SharedMats.redCape);
        visual.add(capeMesh);
      } else if (team === 'blue' && role === 'archer' && tier >= 4) {
        // Lv.4 ~ Lv.10 High-Tier Evolved Archers: Progressive Crowns, Capes, Pauldrons, Orbiting Orbs & Aura Rings!
        const crownMat = tier >= 10 ? SharedMats.celestialGlow : tier === 7 || tier === 8 ? SharedMats.silver : SharedMats.gold;
        const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.31, 0.24, 14), crownMat);
        crown.position.y = 0.3;
        headGroup.add(crown);
        const spikes = tier >= 10 ? 6 : tier >= 7 ? 5 : 4;
        for (let c = 0; c < spikes; c++) {
          const ang = (c / spikes) * Math.PI * 2;
          const sp = new THREE.Mesh(
            new THREE.ConeGeometry(0.085, tier >= 10 ? 0.3 : 0.22, 6),
            tier >= 10 && c % 2 === 0 ? SharedMats.thorGlow : crownMat
          );
          sp.position.set(Math.cos(ang) * 0.26, tier >= 10 ? 0.5 : 0.46, Math.sin(ang) * 0.26);
          headGroup.add(sp);
        }

        // Shoulder Pauldrons for Lv.5+
        if (tier >= 5) {
          const pauldronMat = tier >= 10 ? SharedMats.celestialGlow : tier === 8 ? SharedMats.wizardFrost : SharedMats.gold;
          [-0.36, 0.36].forEach((pz) => {
            const pauldron = new THREE.Mesh(new THREE.SphereGeometry(0.165, 10, 8), pauldronMat);
            pauldron.position.set(0, 1.24, pz);
            visual.add(pauldron);
          });
        }

        // Flowing Sculpted Cape tinted to tier theme!
        const capeMat =
          tier >= 10
            ? SharedMats.celestialCape
            : tier === 9
            ? SharedMats.violetCape
            : tier === 6
            ? SharedMats.flameCape
            : tier === 5
            ? SharedMats.emeraldCape
            : SharedMats.blueCape;
        capeMesh = createFlowingCape(capeMat);
        visual.add(capeMesh);

        // Orbiting Elemental Star Orbs for Lv.7 ~ Lv.10!
        if (tier >= 7) {
          const orbPivot = new THREE.Group();
          orbPivot.position.set(0, 1.48, 0);
          const orbMat1 =
            tier >= 10
              ? SharedMats.celestialGlow
              : tier === 9
              ? SharedMats.fireworkPurple
              : tier === 8
              ? SharedMats.wizardFrost
              : SharedMats.thorGlow;
          const orb1 = new THREE.Mesh(new THREE.OctahedronGeometry(tier >= 10 ? 0.14 : 0.11, 0), orbMat1);
          orb1.position.x = 0.62;
          orbPivot.add(orb1);
          if (tier >= 8) {
            const orb2 = new THREE.Mesh(
              new THREE.OctahedronGeometry(tier >= 10 ? 0.13 : 0.1, 0),
              tier >= 10 ? SharedMats.thorGlow : orbMat1
            );
            orb2.position.x = -0.62;
            orbPivot.add(orb2);
          }
          visual.add(orbPivot);
          aimPivot.userData.heroOrb = orbPivot;
        }

        // Radiant Base Aura Ring for Lv.6, Lv.9, Lv.10!
        if (tier === 6 || tier >= 9) {
          const ringColor = tier >= 10 ? 0xffe44d : tier === 9 ? 0xc084fc : 0xff7b29;
          const tierAuraMat = new THREE.MeshBasicMaterial({
            color: ringColor,
            transparent: true,
            opacity: tier >= 10 ? 0.85 : 0.62,
            side: THREE.DoubleSide
          });
          const tierAura = new THREE.Mesh(new THREE.RingGeometry(0.46, 0.68, 20), tierAuraMat);
          tierAura.rotation.x = -Math.PI / 2;
          tierAura.position.y = 0.055;
          root.add(tierAura);
        }
      } else {
        // Iconic Flared Medieval Kettle Helmet (like gp_0.jpg & ss_2.jpg!)
        const helmMat =
          team === 'blue' && role === 'archer' && tier === 3
            ? SharedMats.gold
            : isShield || (team === 'blue' && role === 'archer' && tier === 2)
            ? SharedMats.silver
            : SharedMats.kettleHelm;

        const dome = new THREE.Mesh(
          new THREE.SphereGeometry(0.36, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.54),
          helmMat
        );
        dome.position.y = 0.08;
        dome.castShadow = true;

        // Flared kettle-hat brim!
        const brim = new THREE.Mesh(new THREE.ConeGeometry(0.52, 0.22, 14, 1, true), helmMat);
        brim.material.side = THREE.DoubleSide;
        brim.position.y = 0.14;
        headGroup.add(dome, brim);

        if (isCaptain || tier >= 2) {
          const crestMat =
            isCaptain || (team === 'blue' && role === 'archer' && tier >= 3)
              ? SharedMats.redBody
              : SharedMats.featherBlue;
          const crest = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.22, 0.11), crestMat);
          crest.position.set(-0.02, 0.42, 0);
          headGroup.add(crest);
        }
      }

      if (isShield) {
        const shGroup = new THREE.Group();
        const plate = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.32, 0.96), SharedMats.shieldFace);
        plate.castShadow = true;
        const border = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.44, 1.08), SharedMats.gold);
        const bossKnob = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), SharedMats.gold);
        bossKnob.position.x = 0.09;
        shGroup.add(border, plate, bossKnob);
        shGroup.position.set(0.56, 0.96, 0);
        visual.add(shGroup);
        shieldMesh = shGroup;
      }

      // Two articulated arms (bow arm forward + drawing arm pulling bowstring!)
      const frontArm = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.08, 0.52, 10), armorMat);
      frontArm.rotation.z = -Math.PI / 2;
      frontArm.position.set(0.32, 0, 0.22);
      const drawArm = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.08, 0.4, 10), armorMat);
      drawArm.rotation.z = -Math.PI / 2;
      drawArm.position.set(0.18, 0.06, -0.2);
      aimPivot.add(frontArm, drawArm);

      // Stylized chunky bow with golden grip wrap!
      const bowMat =
        team === 'blue' && role === 'archer' && tier >= 10
          ? SharedMats.celestialGlow
          : team === 'blue' && role === 'archer' && tier === 9
          ? SharedMats.fireworkPurple
          : team === 'blue' && role === 'archer' && tier === 6
          ? SharedMats.flameArmor
          : team === 'blue' && role === 'archer' && tier >= 4
          ? SharedMats.wizardFrost
          : team === 'blue' && role === 'archer' && tier === 3
          ? SharedMats.gold
          : team === 'red' && isBoss
          ? SharedMats.fireworkPurple
          : team === 'red' && isCaptain
          ? SharedMats.flameArmor
          : SharedMats.bowWood;
      const bow = new THREE.Mesh(
        new THREE.TorusGeometry(0.44, 0.056, 8, 16, Math.PI * 1.15),
        bowMat
      );
      bow.position.set(0.5, 0, 0.22);
      bow.rotation.z = -Math.PI * 0.575;
      bow.castShadow = true;
      const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.072, 0.2, 8), SharedMats.gold);
      grip.position.set(0.93, 0, 0.22);
      aimPivot.add(bow, grip);

      const str = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.84, 6), SharedMats.bowString);
      str.position.set(0.38, 0, 0.22);
      aimPivot.add(str);

      const notched = createArrowMesh(team, 'normal', true);
      notched.position.set(0.5, 0, 0.22);
      notched.scale.setScalar(0.88);
      aimPivot.add(notched);
      aimPivot.userData.notchedArrow = notched;
    }

    if (isBalloon) {
      balloonGroup = new THREE.Group();
      const basket = new THREE.Mesh(new THREE.CylinderGeometry(0.66, 0.52, 0.82, 12), SharedMats.woodDeck);
      basket.position.y = 0.42;
      basket.castShadow = true;
      balloonGroup.add(basket);

      [
        [-0.45, -0.45],
        [0.45, -0.45],
        [-0.45, 0.45],
        [0.45, 0.45]
      ].forEach((ro) => {
        const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 1.9, 6), SharedMats.woodDark);
        rope.position.set(ro[0], 1.7, ro[1]);
        balloonGroup.add(rope);
      });

      const envelope = new THREE.Mesh(new THREE.SphereGeometry(1.48, 16, 14), SharedMats.redBody);
      envelope.scale.set(1.0, 1.15, 1.0);
      envelope.position.y = 3.55;
      envelope.castShadow = true;
      const stripe = new THREE.Mesh(new THREE.TorusGeometry(1.45, 0.2, 8, 20), SharedMats.gold);
      stripe.rotation.x = Math.PI / 2;
      stripe.position.y = 3.55;
      const burner = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.42, 0.35, 10), SharedMats.iron);
      burner.position.y = 2.05;
      balloonGroup.add(envelope, stripe, burner);
      visual.add(balloonGroup);
    }

    visual.scale.setScalar(scale);
    if (team === 'red') visual.rotation.y = Math.PI;

    const iceCube = new THREE.Mesh(
      new THREE.BoxGeometry(1.25 * scale, 2.05 * scale, 1.25 * scale),
      SharedMats.iceCube
    );
    iceCube.position.y = 1.05 * scale;
    iceCube.visible = false;
    root.add(iceCube);

    const hpBar = createHealthBar(isBoss ? 2.1 : isThor || isWizard || isCaptain ? 1.35 : 1.05);
    hpBar.group.position.set(0, (isBalloon ? 5.55 : 2.36) * scale, 0);
    if (isBoss || isCaptain) hpBar.group.visible = true;
    root.add(hpBar.group);

    const stunStars = createStunStars();
    stunStars.position.set(0, 2.06 * scale, 0);
    root.add(stunStars);

    root.position.set(cfg.x, cfg.y, cfg.z || 0);

    const defaultHp = isBoss ? 240 : isThor ? 145 : isWizard ? 120 : isCaptain ? 115 : isShield ? 95 : team === 'blue' ? 90 : 65;

    return {
      root,
      visual,
      aimPivot,
      armorMat,
      capeMesh,
      hammerMesh,
      auraRing,
      shieldMesh,
      balloonGroup,
      iceCube,
      hpBar,
      stunStars,
      team,
      role,
      tier,
      slotIndex: cfg.slotIndex !== undefined ? cfg.slotIndex : -1,
      scale,
      hp: cfg.hp || defaultHp,
      maxHp: cfg.hp || defaultHp,
      defense: cfg.defense || 0,
      alive: true,
      stunTurns: 0,
      frozenTurns: 0,
      flashTimer: 0,
      recoilTimer: 0,
      idlePhase: Math.random() * Math.PI * 2,
      baseY: cfg.y,
      onShip: !!cfg.onShip,
      vy: 0,
      falling: false,
      defeatedAnim: null
    };
  }

  /** Sculpted beveled glowing Mjolnir (Thor's Hammer!) */
  function createThorHammerMesh(scale) {
    const group = new THREE.Group();
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.08, 0.96, 10), SharedMats.woodDark);
    handle.position.y = -0.15;
    const wrap = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.25, 10), SharedMats.gold);
    wrap.position.y = -0.35;
    const pommel = new THREE.Mesh(new THREE.SphereGeometry(0.12, 10, 8), SharedMats.gold);
    pommel.position.y = -0.64;

    const head = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.46, 0.8), SharedMats.silver);
    head.position.y = 0.44;
    head.castShadow = true;
    // Chamfered metal caps on left/right faces of Mjolnir
    const cap1 = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.38, 0.9), SharedMats.silver);
    cap1.position.y = 0.44;
    const glowBand = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.16, 0.84), SharedMats.thorGlow);
    glowBand.position.y = 0.44;
    const topKnob = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), SharedMats.gold);
    topKnob.position.y = 0.7;

    group.add(handle, wrap, pommel, head, cap1, glowBand, topKnob);
    group.scale.setScalar(scale || 1);
    return group;
  }

  function createFrostShardMesh() {
    const group = new THREE.Group();
    const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.42, 0), SharedMats.wizardFrost);
    core.scale.set(2.1, 0.72, 0.72);
    const trailGeo = new THREE.ConeGeometry(0.16, 3.8, 6);
    trailGeo.rotateZ(-Math.PI / 2);
    const trail = new THREE.Mesh(trailGeo, SharedMats.arrowTrailFrost);
    trail.position.x = -2.2;
    group.add(core, trail);
    return group;
  }

  function createFireworkMesh() {
    const group = new THREE.Group();
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 1.35, 12), SharedMats.fireworkPurple);
    body.rotation.z = -Math.PI / 2;
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.23, 0.23, 0.32, 12), SharedMats.gold);
    band.rotation.z = -Math.PI / 2;
    const nose = new THREE.Mesh(new THREE.ConeGeometry(0.3, 0.55, 12), SharedMats.tntRed);
    nose.rotation.z = -Math.PI / 2;
    nose.position.x = 0.92;
    const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 1.3, 6), SharedMats.woodDeck);
    stick.rotation.z = -Math.PI / 2;
    stick.position.set(-1.1, -0.14, 0);
    const trailGeo = new THREE.ConeGeometry(0.16, 4.2, 8);
    trailGeo.rotateZ(-Math.PI / 2);
    const trail = new THREE.Mesh(trailGeo, SharedMats.arrowTrailFirework);
    trail.position.x = -2.6;
    group.add(body, band, nose, stick, trail);
    return group;
  }

  function createArrowMesh(team, type, isNotched, starSkin) {
    const group = new THREE.Group();
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.038, 1.35, 6), SharedMats.bowWood);
    shaft.rotation.z = -Math.PI / 2;
    if (!isNotched) shaft.castShadow = true;
    group.add(shaft);

    const tip = new THREE.Mesh(
      new THREE.ConeGeometry(0.1, 0.32, 6),
      starSkin && team === 'blue' && type === 'normal' ? SharedMats.gold : SharedMats.silver
    );
    tip.rotation.z = -Math.PI / 2;
    tip.position.x = 0.78;
    group.add(tip);

    const fMat =
      starSkin && team === 'blue' && type === 'normal'
        ? SharedMats.gold
        : team === 'blue'
        ? SharedMats.featherBlue
        : SharedMats.featherRed;
    const f1 = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.18, 0.03), fMat);
    f1.position.x = -0.56;
    const f2 = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.03, 0.18), fMat);
    f2.position.x = -0.56;
    group.add(f1, f2);

    if (type === 'fire') {
      const flame1 = new THREE.Mesh(new THREE.OctahedronGeometry(0.22, 0), SharedMats.flameOuter);
      flame1.position.x = 0.74;
      flame1.scale.set(1.35, 0.9, 0.9);
      const flame2 = new THREE.Mesh(new THREE.OctahedronGeometry(0.13, 0), SharedMats.flameInner);
      flame2.position.x = 0.78;
      group.add(flame1, flame2);
      group.userData.flame = flame1;
    }

    if (!isNotched) {
      const trailGeo = new THREE.ConeGeometry(0.09, 3.8, 6);
      trailGeo.rotateZ(-Math.PI / 2);
      const trailMat =
        type === 'fire'
          ? SharedMats.arrowTrailFire
          : starSkin && team === 'blue'
          ? SharedMats.arrowTrailStar
          : SharedMats.arrowTrailWhite;
      const trail = new THREE.Mesh(trailGeo, trailMat);
      trail.position.x = -2.4;
      group.add(trail);
      group.userData.trail = trail;
    }

    return group;
  }

  /** Enemy Cartoon Siege Bomb projectile (thrown by Balloons, Captains & Bosses!) */
  function createEnemyBombMesh() {
    const group = new THREE.Group();
    const orb = new THREE.Mesh(new THREE.SphereGeometry(0.42, 12, 10), SharedMats.iron);
    orb.castShadow = true;
    const stripe = new THREE.Mesh(new THREE.TorusGeometry(0.41, 0.06, 6, 14), SharedMats.tntRed);
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 0.16, 8), SharedMats.gold);
    cap.position.y = 0.42;
    const spark = new THREE.Mesh(new THREE.OctahedronGeometry(0.2, 0), SharedMats.flameInner);
    spark.position.set(0, 0.62, 0);
    const trailGeo = new THREE.ConeGeometry(0.15, 3.6, 6);
    trailGeo.rotateZ(-Math.PI / 2);
    const trail = new THREE.Mesh(trailGeo, SharedMats.arrowTrailFire);
    trail.position.x = -2.1;
    group.add(orb, stripe, cap, spark, trail);
    return group;
  }

  /** Enemy Dark Lightning Spear projectile (fired by Bosses & Volcano Elites!) */
  function createEnemyLightningMesh() {
    const group = new THREE.Group();
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.055, 1.85, 8), SharedMats.fireworkPurple);
    shaft.rotation.z = -Math.PI / 2;
    const tip = new THREE.Mesh(new THREE.OctahedronGeometry(0.28, 0), SharedMats.celestialGlow);
    tip.scale.set(1.8, 0.75, 0.75);
    tip.position.x = 0.96;
    const trailGeo = new THREE.ConeGeometry(0.15, 4.2, 6);
    trailGeo.rotateZ(-Math.PI / 2);
    const trail = new THREE.Mesh(trailGeo, SharedMats.arrowTrailFirework);
    trail.position.x = -2.5;
    group.add(shaft, tip, trail);
    return group;
  }

  /** Blue Heavy Siege Cannonball (💣 攻城巨炮: smashes shields & wooden fortresses!) */
  function createCannonballMesh() {
    const group = new THREE.Group();
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.48, 14, 12), SharedMats.iron);
    ball.castShadow = true;
    const band1 = new THREE.Mesh(new THREE.TorusGeometry(0.47, 0.075, 8, 16), SharedMats.gold);
    const band2 = band1.clone();
    band2.rotation.y = Math.PI / 2;
    const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.24, 0), SharedMats.flameInner);
    core.position.x = 0.45;
    const trailGeo = new THREE.ConeGeometry(0.22, 4.4, 8);
    trailGeo.rotateZ(-Math.PI / 2);
    const trail = new THREE.Mesh(trailGeo, SharedMats.arrowTrailFire);
    trail.position.x = -2.4;
    group.add(ball, band1, band2, core, trail);
    return group;
  }

  /** Blue Molten Meteor Boulder (☄️ 陨石天降: triggers 3-meteor volcanic sky barrage!) */
  function createMeteorMesh(scale) {
    const group = new THREE.Group();
    const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(0.56, 0), SharedMats.flameArmor);
    rock.castShadow = true;
    const glow = new THREE.Mesh(new THREE.OctahedronGeometry(0.72, 0), SharedMats.flameOuter);
    glow.scale.set(1.2, 0.92, 0.92);
    const trailGeo = new THREE.ConeGeometry(0.32, 5.2, 8);
    trailGeo.rotateZ(-Math.PI / 2);
    const trail = new THREE.Mesh(trailGeo, SharedMats.arrowTrailFire);
    trail.position.x = -2.9;
    group.add(rock, glow, trail);
    if (scale) group.scale.setScalar(scale);
    return group;
  }

  /** Blue Celestial Dragon Piercing Lance (🐉 圣龙光矛: pierces through multiple enemies & walls!) */
  function createDragonLanceMesh() {
    const group = new THREE.Group();
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.065, 2.5, 8), SharedMats.celestialGlow);
    shaft.rotation.z = -Math.PI / 2;
    const head = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.72, 6), SharedMats.thorGlow);
    head.rotation.z = -Math.PI / 2;
    head.position.x = 1.45;
    // Swept golden dragon-wing fins!
    const finGeo = new THREE.BoxGeometry(0.7, 0.44, 0.06);
    const fin1 = new THREE.Mesh(finGeo, SharedMats.gold);
    fin1.position.set(0.55, 0.2, 0);
    fin1.rotation.z = -0.45;
    const fin2 = new THREE.Mesh(finGeo, SharedMats.gold);
    fin2.position.set(0.55, -0.2, 0);
    fin2.rotation.z = 0.45;
    const trailGeo = new THREE.ConeGeometry(0.22, 5.6, 8);
    trailGeo.rotateZ(-Math.PI / 2);
    const trail = new THREE.Mesh(trailGeo, SharedMats.arrowTrailStar);
    trail.position.x = -3.2;
    group.add(shaft, head, fin1, fin2, trail);
    return group;
  }

  global.QiuqiuModels = {
    SharedMats,
    createSkyDome,
    applyBiome,
    disposeObject3D,
    createOcean,
    createIsland,
    createTree,
    createCactus,
    createObelisk,
    createIceberg,
    createSeagull,
    createRock,
    createCloud,
    createSun,
    createHorizonScenery,
    createTntBarrel,
    createVikingShip,
    createCastleBlock,
    createLadder,
    createFlag,
    createUnit,
    createThorHammerMesh,
    createFrostShardMesh,
    createFireworkMesh,
    createCannonballMesh,
    createMeteorMesh,
    createDragonLanceMesh,
    createEnemyBombMesh,
    createEnemyLightningMesh,
    createArrowMesh
  };
})(window);
