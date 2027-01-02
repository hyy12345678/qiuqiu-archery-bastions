/**
 * js/game.js
 * Core 3D game engine for 《qiuqiu Archery Bastions: Castle War》
 * Integrates:
 *   - Unified Points System & Mall (`QiuqiuStore`)
 *   - Pre-battle Prep & Merge Phase (`PREP`) with 6 persistent Blue Castle slots (Lv.1~Lv.4 evolution)
 *   - Behind-the-archers 3D camera, 4 biomes, 10 levels, 5 skills, TNT, Balloons, Ships, Bosses & Wind!
 */
(function (global) {
  'use strict';

  const THREE = global.THREE;
  const Models = global.QiuqiuModels;
  const Levels = global.QiuqiuLevels;
  const Biomes = global.QiuqiuBiomes;
  const Audio = global.QiuqiuAudio;
  const EffectsManager = global.QiuqiuEffects;
  const Store = global.QiuqiuStore;
  const ArcherTiers = global.QiuqiuArchersTiers;

  const GRAVITY = 19.5;
  const V_MIN = 7.5;
  const V_MAX = 27.8;

  class ArcheryGame {
    constructor(canvas, uiCallbacks) {
      this.canvas = canvas;
      this.ui = uiCallbacks || {};

      this.currentLevelIndex = Math.min(Store.data.currentLevel || 0, Levels.length - 1);

      // States: 'TITLE' | 'PREP' | 'PLAYER_AIM' | 'PLAYER_FIRING' | 'ENEMY_THINKING' | 'ENEMY_FIRING' | 'VICTORY' | 'DEFEAT'
      this.state = 'TITLE';
      this.selectedSkill = 'normal';
      this.cooldowns = { fire: 0, cannon: 0, thor: 0, meteor: 0, frost: 0, dragon: 0, firework: 0 };
      this.levelPointsEarned = 0;
      this.volleyKills = 0;
      this.windAccel = 0;
      this.currentBiome = Biomes.meadow;

      // Active level entities
      this.levelGroup = null;
      this.blueUnitsGroup = null;
      this.blocks = [];
      this.flags = [];
      this.tntBarrels = [];
      this.ships = [];
      this.icebergs = [];
      this.seagulls = [];
      this.islandFoams = [];
      this.ambientTimer = 0;
      this.currentBiomeKey = 'meadow';
      this.blueUnits = [];
      this.redUnits = [];
      this.projectiles = [];
      this.pendingShots = [];
      this.currentLevelData = null;
      this.initialBlueCount = 3;

      // Timing & juice
      this.clockTime = 0;
      this.lastFrameTime = performance.now();
      this.turnTimer = 0;
      this.slowMoTimer = 0;
      this.slowMoFocus = null;
      this.shakeIntensity = 0;
      this.skyFlashTimer = 0;
      this.skyFlashColor = 0xd9fbff;

      // Slingshot drag state
      this.isDragging = false;
      this.activePointerId = null;
      this.dragStart = { x: 0, y: 0 };
      this.dragCurrent = { x: 0, y: 0 };
      this.aimAngle = 0.65;
      this.aimPower = 0;
      this.aimValid = false;

      // Camera mode & unlocked free-orbit state
      this.cameraMode = 'original';
      this.scoutingEnemy = false;
      this.introTimer = 0;
      // Continuous free camera controls (player-adjustable & persistent across turns!)
      // camOrbit: 0 = behind-blue-archers, 0.45 = 3/4 tactical side-peek, 1.0 = full side-profile
      this.camOrbit = 0;
      this.camPitchOffset = 0;
      this.camPanX = 0;
      this.camZoom = 1.0;

      // Free-camera pointer/touch gesture state
      this._camDrag = { active: false, pointerId: null, lastX: 0, lastY: 0 };
      this._activeTouches = new Map();
      this._pinchState = { active: false, lastDist: 0, lastMidX: 0, lastMidY: 0 };

      this.camPos = new THREE.Vector3(-21, 10.2, 7.8);
      this.camLook = new THREE.Vector3(7, 5.1, -0.3);
      this.camTargetPos = new THREE.Vector3(-21, 10.2, 7.8);
      this.camTargetLook = new THREE.Vector3(7, 5.1, -0.3);

      this._initThree();
      this._initEnvironment();
      this._bindInput();

      this.loadLevel(this.currentLevelIndex, 'TITLE');
      this._rafId = requestAnimationFrame(this._loop.bind(this));
    }

    _initThree() {
      this.renderer = new THREE.WebGLRenderer({
        canvas: this.canvas,
        antialias: true,
        powerPreference: 'high-performance'
      });
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
      this.renderer.setSize(window.innerWidth, window.innerHeight, false);
      this.renderer.shadowMap.enabled = true;
      this.renderer.shadowMap.type = THREE.PCFShadowMap;
      this.renderer.outputEncoding = THREE.sRGBEncoding;
      this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
      this.renderer.toneMappingExposure = 1.04;

      this.scene = new THREE.Scene();
      this.scene.background = new THREE.Color(0x5ecbff);
      this.scene.fog = new THREE.FogExp2(0x9ee5ff, 0.0042);

      // Tight near=2.0 / far=260 quadruples mobile depth-buffer precision to prevent Z-fighting flicker!
      this.camera = new THREE.PerspectiveCamera(46, window.innerWidth / window.innerHeight, 2.0, 260);
      this.camera.position.copy(this.camPos);
      this.camera.lookAt(this.camLook);

      this.hemiLight = new THREE.HemisphereLight(0xe6f7ff, 0x3b6e8c, 0.72);
      this.scene.add(this.hemiLight);

      this.sunLight = new THREE.DirectionalLight(0xfff5dc, 1.05);
      this.sunLight.position.set(-14, 30, 18);
      this.sunLight.castShadow = true;
      this.sunLight.shadow.mapSize.width = 512;
      this.sunLight.shadow.mapSize.height = 512;
      this.sunLight.shadow.camera.near = 5;
      this.sunLight.shadow.camera.far = 90;
      const d = 24;
      this.sunLight.shadow.camera.left = -d;
      this.sunLight.shadow.camera.right = d;
      this.sunLight.shadow.camera.top = d;
      this.sunLight.shadow.camera.bottom = -d;
      this.sunLight.shadow.bias = -0.0012;
      this.sunLight.shadow.normalBias = 0.08;
      this.scene.add(this.sunLight);

      const fillLight = new THREE.DirectionalLight(0x88d4ff, 0.3);
      fillLight.position.set(24, 16, -20);
      this.scene.add(fillLight);

      this.effects = new EffectsManager(
        this.scene,
        this.camera,
        document.getElementById('popup-layer')
      );
    }

    _initEnvironment() {
      this.skyDome = Models.createSkyDome();
      this.scene.add(this.skyDome);

      this.ocean = Models.createOcean();
      this.scene.add(this.ocean);

      this.sunMesh = Models.createSun();
      this.scene.add(this.sunMesh);
      this.horizonScenery = Models.createHorizonScenery();
      this.scene.add(this.horizonScenery);

      this.clouds = [];
      const cloudDefs = [
        [24, 18, -16, 1.35],
        [40, 21, -8, 1.65],
        [44, 19, 12, 1.45],
        [14, 22, -24, 1.5],
        [-10, 21, -24, 1.4],
        [32, 24, -22, 1.8],
        [52, 23, 2, 1.7]
      ];
      cloudDefs.forEach((c) => {
        const cloud = Models.createCloud(c[0], c[1], c[2], c[3]);
        this.scene.add(cloud);
        this.clouds.push(cloud);
      });
    }

    _getBaseCameraZ() {
      const aspect = window.innerWidth / Math.max(1, window.innerHeight);
      if (aspect >= 1.5) return 30;
      return Math.min(58, 30 * (1.5 / Math.max(0.55, aspect)));
    }

    onResize() {
      const w = this.canvas.clientWidth || window.innerWidth;
      const h = this.canvas.clientHeight || window.innerHeight;
      if (w <= 0 || h <= 0) return;
      this._lastW = w;
      this._lastH = h;
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(w, h, false);
    }

    disposeLevel() {
      this.effects.clearAll();

      for (let i = 0; i < this.projectiles.length; i++) {
        this.scene.remove(this.projectiles[i].mesh);
        Models.disposeObject3D(this.projectiles[i].mesh);
      }
      this.projectiles.length = 0;
      this.pendingShots.length = 0;

      if (this.levelGroup) {
        this.scene.remove(this.levelGroup);
        Models.disposeObject3D(this.levelGroup);
        this.levelGroup = null;
        this.blueUnitsGroup = null;
      }

      this.blocks.length = 0;
      this.flags.length = 0;
      this.tntBarrels.length = 0;
      this.ships.length = 0;
      this.icebergs.length = 0;
      this.seagulls.length = 0;
      this.islandFoams.length = 0;
      this.blueUnits.length = 0;
      this.redUnits.length = 0;
      this.isDragging = false;
      this.aimValid = false;
      this.slowMoTimer = 0;
      this.slowMoFocus = null;
      this.shakeIntensity = 0;
      this._settleWait = 0;
      this.turnTimer = 0;
      this.volleyKills = 0;
    }

    /** 20 tidy Blue Castle archer slots (5 columns x 4 rows) on the grand center stone rampart! */
    _getBlueSlotPositions(baseY) {
      const cols = [-8.05, -9.08, -10.1, -11.12, -12.15];
      const rows = [1.15, 0.38, -0.38, -1.15];
      const positions = [];
      for (let c = 0; c < cols.length; c++) {
        for (let r = 0; r < rows.length; r++) {
          positions.push({ x: cols[c], y: baseY + 2.2, z: rows[r] });
        }
      }
      return positions;
    }

    /** Rebuild Blue Castle units cleanly from persistent 20-slot Roster + Level Heroes (Thor & Wizard) */
    _rebuildBlueUnits(highlightSlot, mergedTier) {
      if (!this.levelGroup || !this.currentLevelData) return;

      if (this.blueUnitsGroup) {
        this.levelGroup.remove(this.blueUnitsGroup);
        Models.disposeObject3D(this.blueUnitsGroup);
      }
      this.blueUnitsGroup = new THREE.Group();
      this.levelGroup.add(this.blueUnitsGroup);
      this.blueUnits.length = 0;

      const baseY = this.currentLevelData.blueIsland.y;
      const slots = this._getBlueSlotPositions(baseY);
      const roster = Store.getRoster();
      const armorBonus = (Store.data.upgrades.armor || 0) * 25 + (Store.data.upgrades.fortify || 0) * 15;

      // 1. Build stationed archers from persistent 20-slot merge roster!
      for (let i = 0; i < roster.length && i < slots.length; i++) {
        const tier = roster[i];
        if (!tier) continue;
        const pos = slots[i];
        const tierInfo = ArcherTiers[tier] || ArcherTiers[1];
        const u = Models.createUnit(
          { x: pos.x, y: pos.y, z: pos.z, role: 'archer', tier: tier, slotIndex: i, hp: tierInfo.hp },
          'blue'
        );
        u.hp += armorBonus;
        u.maxHp += armorBonus;
        this.blueUnitsGroup.add(u.root);
        this.blueUnits.push(u);

        if (highlightSlot === i) {
          const fxPos = new THREE.Vector3(pos.x, pos.y, pos.z);
          this.effects.spawnMergeEffect(fxPos, mergedTier || tier);
          if (mergedTier) {
            this.effects.spawnPopup(
              new THREE.Vector3(pos.x, pos.y + 2.4, pos.z),
              '✨ 合成 Lv.' + mergedTier + ' ' + tierInfo.name + '!',
              'popup-combo'
            );
          } else {
            this.effects.spawnPopup(
              new THREE.Vector3(pos.x, pos.y + 2.2, pos.z),
              '🏹 新兵入驻!',
              'popup-coin'
            );
          }
        }
      }

      // 2. Add unlocked Heroes on their flanking towers (Thor left z=-2.85, Wizard right z=+2.65)
      if (this.currentLevelData.thorUnlocked) {
        const thor = Models.createUnit({ x: -11.2, y: baseY + 4.6, z: -2.85, role: 'thor' }, 'blue');
        thor.hp += armorBonus;
        thor.maxHp += armorBonus;
        this.blueUnitsGroup.add(thor.root);
        this.blueUnits.push(thor);
      }
      if (this.currentLevelData.frostUnlocked) {
        const wiz = Models.createUnit({ x: -10.8, y: baseY + 3.8, z: 2.65, role: 'wizard' }, 'blue');
        wiz.hp += armorBonus;
        wiz.maxHp += armorBonus;
        this.blueUnitsGroup.add(wiz.root);
        this.blueUnits.push(wiz);
      }

      this.initialBlueCount = this.blueUnits.length;
      this._updateHeroHighlights();
      this._notifyUI();
    }

    /** Load level into target state ('TITLE' | 'PREP' | 'PLAYER_AIM') */
    loadLevel(index, initialState) {
      this.disposeLevel();

      this.currentLevelIndex = Math.max(0, Math.min(index, Levels.length - 1));
      Store.data.currentLevel = this.currentLevelIndex;
      Store.save();

      const levelDef = Levels[this.currentLevelIndex];
      this.currentLevelData = levelDef;
      this.windAccel = levelDef.wind || 0;

      const biomeKey = levelDef.biome || 'meadow';
      const biome = Biomes[biomeKey] || Biomes.meadow;
      this.currentBiome = biome;
      this.currentBiomeKey = biomeKey;
      Models.applyBiome(biome, biomeKey, this.skyDome);
      this.scene.background.setHex(biome.sky);
      this.scene.fog.color.setHex(biome.fog);

      // Update ocean streak material (lava glow on volcano, white sea foam elsewhere!)
      if (this.ocean && this.ocean.userData.streaks) {
        const streakMat = biomeKey === 'volcano' ? Models.SharedMats.lavaGlow : Models.SharedMats.foam;
        this.ocean.userData.streaks.forEach((st) => {
          st.material = streakMat;
          st.visible = !biome.isDesert;
        });
      }

      this.levelGroup = new THREE.Group();
      this.scene.add(this.levelGroup);

      const isMeadow = biomeKey === 'meadow';
      const blueIslMesh = Models.createIsland(Object.assign({ addFlowers: isMeadow }, levelDef.blueIsland));
      const redIslMesh = Models.createIsland(Object.assign({ addFlowers: isMeadow }, levelDef.redIsland));
      this.levelGroup.add(blueIslMesh, redIslMesh);
      if (blueIslMesh.userData.foam) this.islandFoams.push(blueIslMesh.userData.foam);
      if (redIslMesh.userData.foam) this.islandFoams.push(redIslMesh.userData.foam);

      // Living biome atmospheric props (seagulls in Meadow, icebergs in Snow!)
      if (isMeadow) {
        [
          [0, 14.5, -8, 13],
          [8, 16.2, -12, 11],
          [-6, 15.4, -10, 14]
        ].forEach((g) => {
          const gull = Models.createSeagull(g[0], g[1], g[2], g[3]);
          this.levelGroup.add(gull.group);
          this.seagulls.push(gull);
        });
      } else if (biomeKey === 'snow') {
        [
          [-1, -11, 1.15],
          [4, 11, 0.95],
          [-16, -12, 1.25],
          [18, 12, 1.1]
        ].forEach((ib) => {
          const berg = Models.createIceberg(ib[0], ib[1], ib[2]);
          this.levelGroup.add(berg);
          this.icebergs.push(berg);
        });
      }

      (levelDef.extraProps || []).forEach((p) => {
        if (p.kind === 'tree') this.levelGroup.add(Models.createTree(p.x, p.y, p.z, p.s, biome.isSnow));
        else if (p.kind === 'cactus') this.levelGroup.add(Models.createCactus(p.x, p.y, p.z, p.s));
        else if (p.kind === 'obelisk') this.levelGroup.add(Models.createObelisk(p.x, p.y, p.z, p.s));
        else if (p.kind === 'rock') this.levelGroup.add(Models.createRock(p.x, p.y, p.z, p.s));
      });

      const built = levelDef.build();
      const hasGoldCastle = !!Store.data.equippedSkins.skin_gold_castle;
      const fortifyBonus = (Store.data.upgrades.fortify || 0) * 80;

      (built.ships || []).forEach((sCfg) => {
        const ship = Models.createVikingShip(sCfg);
        this.levelGroup.add(ship.group);
        this.ships.push(ship);
      });

      const lvIdx = this.currentLevelIndex;
      const redBlockHpMult = lvIdx <= 9 ? 1.25 + lvIdx * 0.08 : 1.97 + (lvIdx - 9) * 0.04;

      built.blocks.forEach((bCfg) => {
        const cfg = Object.assign({}, bCfg);
        if (cfg.x < 0) {
          if (hasGoldCastle) cfg.goldSkin = true;
          if (cfg.destructible) cfg.hp = (cfg.hp || 85) + fortifyBonus;
        } else if (cfg.destructible) {
          cfg.hp = Math.round((cfg.hp || 85) * redBlockHpMult);
        }
        const blk = Models.createCastleBlock(cfg);
        this.levelGroup.add(blk.group);
        this.blocks.push(blk);
      });

      (built.tnt || []).forEach((tCfg) => {
        const barrel = Models.createTntBarrel(tCfg);
        this.levelGroup.add(barrel.group);
        this.tntBarrels.push(barrel);
      });

      built.ladders.forEach((lCfg) => this.levelGroup.add(Models.createLadder(lCfg)));
      built.flags.forEach((fCfg) => {
        const flag = Models.createFlag(fCfg);
        this.levelGroup.add(flag.group);
        this.flags.push(flag);
      });

      // Build Blue Units from persistent merge roster + level heroes!
      this._rebuildBlueUnits(-1, 0);

      // Build Red Units with balanced kid-friendly HP & light Armor Defense scaling across ALL 30 levels!
      const redHpMult = lvIdx <= 9 ? 1.15 + lvIdx * 0.14 : 2.41 + (lvIdx - 9) * 0.085;
      const baseRedDef = Math.min(0.2, 0.03 + lvIdx * 0.012);
      built.redUnits.forEach((uCfg) => {
        const roleDefBonus =
          uCfg.role === 'boss' ? 0.08 : uCfg.role === 'shield' ? 0.06 : uCfg.role === 'captain' ? 0.04 : 0;
        const scaledCfg = Object.assign({}, uCfg, {
          hp: Math.round((uCfg.hp || 65) * redHpMult),
          defense: Math.min(0.28, baseRedDef + roleDefBonus)
        });
        const u = Models.createUnit(scaledCfg, 'red');
        this.levelGroup.add(u.root);
        this.redUnits.push(u);
      });

      this.selectedSkill = 'normal';
      this.cooldowns = { fire: 0, cannon: 0, thor: 0, meteor: 0, frost: 0, dragon: 0, firework: 0 };
      this.levelPointsEarned = 0;
      this.turnTimer = 0;
      this.scoutingEnemy = false;
      this.state = initialState || 'PREP';
      this.introTimer = 0;

      this._updateHeroHighlights();
      this._notifyUI();
    }

    // =========================================================================
    // PREP, MERGE & STORE ACTIONS
    // =========================================================================
    startGame() {
      Audio.unlock();
      Audio.playUiClick();
      if (this.state === 'TITLE') {
        this.state = 'PREP';
        this._notifyUI();
      }
    }

    /** Transition from PREP phase into live combat! */
    beginBattle() {
      Audio.unlock();
      Audio.playUiClick();
      if (this.state !== 'PREP') return;
      this.state = 'PLAYER_AIM';
      if (this.cameraMode === 'original' && this.currentLevelData) {
        this.introTimer = 0.95;
      }
      this._updateHeroHighlights();
      this._notifyUI();
    }

    /** Recruit Lv.1 or Lv.2 archer using ⭐ Points during PREP or from Mall */
    recruitArcher(tier, cost) {
      Audio.unlock();
      const res = Store.recruitArcher(tier || 1, cost);
      if (!res.ok) {
        Audio.playMathWrong();
        return res;
      }
      Audio.playCoin();
      if (this.state === 'PREP' || this.state === 'TITLE') {
        this._rebuildBlueUnits(res.slot, 0);
      } else {
        this._notifyUI();
      }
      return res;
    }

    /** Merge or swap two Blue Castle roster slots during PREP */
    interactRosterSlots(fromIdx, toIdx) {
      Audio.unlock();
      if (this.state !== 'PREP') return { action: 'none' };
      const res = Store.interactSlots(fromIdx, toIdx);
      if (res.action === 'merge') {
        Audio.playMerge(res.newTier);
        this._rebuildBlueUnits(res.targetSlot, res.newTier);
      } else if (res.action === 'swap') {
        Audio.playUiClick();
        this._rebuildBlueUnits(-1, 0);
      }
      return res;
    }

    /** One-click auto-merge lowest matching pair */
    autoMerge() {
      Audio.unlock();
      if (this.state !== 'PREP') return { action: 'none' };
      const res = Store.autoMergeOne();
      if (res.action === 'merge') {
        Audio.playMerge(res.newTier);
        this._rebuildBlueUnits(res.targetSlot, res.newTier);
      } else {
        Audio.playMathWrong();
      }
      return res;
    }

    /** Dismiss/remove a recruited archer from a Blue Castle slot during PREP & refund ⭐ Points */
    dismissArcher(slotIdx) {
      Audio.unlock();
      if (this.state !== 'PREP') return { ok: false, reason: '只能在战前布阵阶段遣散士兵哦！' };
      const res = Store.dismissSlot(slotIdx);
      if (!res.ok) {
        Audio.playMathWrong();
        return res;
      }
      Audio.playCoin();
      if (this.currentLevelData) {
        const slots = this._getBlueSlotPositions(this.currentLevelData.blueIsland.y);
        const slotPos = slots[slotIdx];
        if (slotPos) {
          this.effects.spawnCartoonDefeat(new THREE.Vector3(slotPos.x, slotPos.y + 0.8, slotPos.z), false);
          this.effects.spawnPopup(
            new THREE.Vector3(slotPos.x, slotPos.y + 2.2, slotPos.z),
            '🔄 遣散返还 +' + res.refund + ' ⭐',
            'popup-coin'
          );
        }
      }
      this._rebuildBlueUnits(-1, 0);
      return res;
    }

    /** Unified Mall purchase handler */
    buyMallItem(itemId) {
      Audio.unlock();
      const res = Store.buyMallItem(itemId);
      if (!res.ok) {
        Audio.playMathWrong();
        return res;
      }

      Audio.playCoin();

      if (res.kind === 'recruit') {
        if (this.state === 'PREP' || this.state === 'TITLE') {
          this._rebuildBlueUnits(res.slot, 0);
        }
      } else if (res.kind === 'upgrade' || res.kind === 'skin_buy' || res.kind === 'skin_toggle') {
        if (this.state === 'PREP' || this.state === 'TITLE') {
          this.loadLevel(this.currentLevelIndex, this.state);
        }
      } else if (res.kind === 'consumable') {
        if (itemId === 'refresh_skills') {
          this.cooldowns = { fire: 0, cannon: 0, thor: 0, meteor: 0, frost: 0, dragon: 0, firework: 0 };
          Audio.playMerge(3);
        } else if (itemId === 'heal_army') {
          this.blueUnits.forEach((u) => {
            if (!u.alive) return;
            u.hp = u.maxHp;
            u.hpBar.group.visible = false;
            this.effects.spawnPopup(
              new THREE.Vector3(u.root.position.x, u.root.position.y + 2.3 * u.scale, u.root.position.z),
              '💖 满血恢复!',
              'popup-coin'
            );
          });
          Audio.playMerge(2);
        }
      }

      this._notifyUI();
      return res;
    }

    notifyStoreUpdated() {
      this._notifyUI();
    }

    toggleScoutEnemy() {
      Audio.unlock();
      if (this.state !== 'PLAYER_AIM' && this.state !== 'PREP') return;
      Audio.playUiClick();
      this.introTimer = 0;
      this.scoutingEnemy = !this.scoutingEnemy;
      this._notifyUI();
    }

    toggleCameraMode() {
      Audio.unlock();
      Audio.playUiClick();
      if (this.camOrbit > 0.55) {
        this.camOrbit = 0;
        this.cameraMode = 'original';
      } else {
        this.camOrbit = 1.0;
        this.cameraMode = 'wide';
      }
      this.scoutingEnemy = false;
      this.introTimer = 0;
      this._notifyUI();
      return this.cameraMode;
    }

    /** Set continuous camera orbit angle: -0.25 (left peek) .. 0 (behind) .. 0.45 (3/4) .. 1.0 (side) */
    setCamOrbit(val) {
      this.camOrbit = Math.max(-0.25, Math.min(1.05, Number(val) || 0));
      this.cameraMode = this.camOrbit >= 0.72 ? 'wide' : 'original';
      this.scoutingEnemy = false;
      this.introTimer = 0;
      this._notifyUI();
    }

    /** Set camera horizontal pan (-10 .. +14) toward Blue or Red castle */
    setCamPanX(val) {
      this.camPanX = Math.max(-10, Math.min(14, Number(val) || 0));
      this.scoutingEnemy = false;
      this.introTimer = 0;
      this._notifyUI();
    }

    /** Adjust camera zoom multiplier (0.62 = zoom in closer, 1.45 = zoom out wider) */
    adjustCamZoom(delta) {
      this.camZoom = Math.max(0.62, Math.min(1.45, this.camZoom + delta));
      this.introTimer = 0;
      this._notifyUI();
    }

    /** Reset free camera back to default behind-archers framing */
    resetFreeCamera() {
      Audio.unlock();
      Audio.playUiClick();
      this.camOrbit = 0;
      this.camPitchOffset = 0;
      this.camPanX = 0;
      this.camZoom = 1.0;
      this.cameraMode = 'original';
      this.scoutingEnemy = false;
      this.introTimer = 0;
      this._notifyUI();
    }

    restartLevel() {
      Audio.unlock();
      Audio.playUiClick();
      this.loadLevel(this.currentLevelIndex, 'PREP');
    }

    nextLevel() {
      Audio.unlock();
      Audio.playUiClick();
      const nextIdx = (this.currentLevelIndex + 1) % Levels.length;
      this.loadLevel(nextIdx, 'PREP');
    }

    selectLevel(index) {
      Audio.unlock();
      Audio.playUiClick();
      this.loadLevel(index, 'PREP');
    }

    selectSkill(skill) {
      Audio.unlock();
      if (this.state !== 'PLAYER_AIM') return;
      const lvlId = this.currentLevelData ? this.currentLevelData.id : 1;

      if (skill === 'fire' && this.cooldowns.fire > 0) return;
      if (skill === 'cannon' && this.cooldowns.cannon > 0) return;
      if (skill === 'meteor' && (lvlId < 3 || this.cooldowns.meteor > 0)) return;
      if (skill === 'dragon' && (lvlId < 5 || this.cooldowns.dragon > 0)) return;
      if (skill === 'thor') {
        if (!this.currentLevelData.thorUnlocked || !this._getAliveHero('thor') || this.cooldowns.thor > 0) return;
      }
      if (skill === 'frost') {
        if (!this.currentLevelData.frostUnlocked || !this._getAliveHero('wizard') || this.cooldowns.frost > 0) return;
      }
      if (skill === 'firework') {
        if (!this.currentLevelData.fireworkUnlocked || this.cooldowns.firework > 0) return;
      }

      Audio.playUiClick();
      this.selectedSkill = skill;
      this._updateHeroHighlights();
      this._notifyUI();
    }

    _getAliveHero(role) {
      return this.blueUnits.find((u) => u.alive && u.role === role) || null;
    }

    _getAliveBlueArchers() {
      return this.blueUnits.filter((u) => u.alive && u.role === 'archer');
    }

    _updateHeroHighlights() {
      const thor = this._getAliveHero('thor');
      if (thor && thor.auraRing) {
        thor.auraRing.visible = this.selectedSkill === 'thor' && this.state === 'PLAYER_AIM';
      }
      const wiz = this._getAliveHero('wizard');
      if (wiz && wiz.auraRing) {
        wiz.auraRing.visible = this.selectedSkill === 'frost' && this.state === 'PLAYER_AIM';
      }
    }

    // =========================================================================
    // POINTER / TOUCH SLINGSHOT CONTROLS (Window-bound so thumbs never get stuck!)
    // =========================================================================
    _bindInput() {
      const canvas = this.canvas;

      const startDrag = (clientX, clientY, pointerId) => {
        Audio.unlock();
        if (this.state !== 'PLAYER_AIM') return;
        if (this.isDragging) return;

        this.isDragging = true;
        this.activePointerId = pointerId;
        this.introTimer = 0;
        if (this.scoutingEnemy) {
          this.scoutingEnemy = false;
          this._notifyUI();
        }
        this.dragStart.x = clientX;
        this.dragStart.y = clientY;
        this.dragCurrent.x = clientX;
        this.dragCurrent.y = clientY;
        this.aimPower = 0;
        this.aimValid = false;
        this._updateDragVisuals();
      };

      const moveDrag = (clientX, clientY, pointerId) => {
        if (!this.isDragging || pointerId !== this.activePointerId) return;
        this.dragCurrent.x = clientX;
        this.dragCurrent.y = clientY;
        this._computeAimFromDrag();
        this._updateDragVisuals();
      };

      const finishDrag = (pointerId) => {
        if (!this.isDragging) return;
        if (pointerId !== null && pointerId !== this.activePointerId) return;
        this.isDragging = false;
        this.activePointerId = null;
        this.effects.hideTrajectory();
        if (this.ui.onDragUpdate) this.ui.onDragUpdate({ active: false });

        this.blueUnits.forEach((u) => {
          const notched = u.aimPivot && u.aimPivot.userData && u.aimPivot.userData.notchedArrow;
          if (notched) notched.position.x = 0.5;
        });

        if (this.aimValid && this.state === 'PLAYER_AIM') {
          this._firePlayerVolley();
        }
      };

      const cancelBowDrag = () => {
        if (!this.isDragging) return;
        this.isDragging = false;
        this.activePointerId = null;
        this.aimValid = false;
        this.aimPower = 0;
        this.effects.hideTrajectory();
        if (this.ui.onDragUpdate) this.ui.onDragUpdate({ active: false });
        this.blueUnits.forEach((u) => {
          const notched = u.aimPivot && u.aimPivot.userData && u.aimPivot.userData.notchedArrow;
          if (notched) notched.position.x = 0.5;
        });
      };

      const applyOrbitDelta = (dx, dy) => {
        this.scoutingEnemy = false;
        this.introTimer = 0;
        // Dragging right/left orbits smoothly between behind-archers (0) and side-profile (1)
        const orbitScale = window.innerWidth < 640 ? 0.0042 : 0.0028;
        this.camOrbit = Math.max(-0.25, Math.min(1.05, this.camOrbit + dx * orbitScale));
        this.camPitchOffset = Math.max(-4.5, Math.min(11, this.camPitchOffset + dy * 0.035));
        this.cameraMode = this.camOrbit >= 0.72 ? 'wide' : 'original';
        this._notifyUI();
      };

      // Prevent browser context menu on right-click drag so PC players can freely orbit camera!
      canvas.addEventListener('contextmenu', (e) => e.preventDefault());

      // Mouse wheel zooms camera smoothly in/out!
      canvas.addEventListener(
        'wheel',
        (e) => {
          if (this.state === 'TITLE') return;
          e.preventDefault();
          const step = e.deltaY > 0 ? 0.075 : -0.075;
          this.adjustCamZoom(step);
        },
        { passive: false }
      );

      if (global.PointerEvent) {
        canvas.addEventListener('pointerdown', (e) => {
          e.preventDefault();
          // Track touch pointers for 2-finger free camera orbit & pinch-zoom!
          if (e.pointerType === 'touch') {
            this._activeTouches.set(e.pointerId, { x: e.clientX, y: e.clientY });
            if (this._activeTouches.size >= 2) {
              // Switch cleanly to 2-finger camera control without accidentally shooting!
              cancelBowDrag();
              const pts = Array.from(this._activeTouches.values());
              this._pinchState.active = true;
              this._pinchState.lastDist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
              this._pinchState.lastMidX = (pts[0].x + pts[1].x) * 0.5;
              this._pinchState.lastMidY = (pts[0].y + pts[1].y) * 0.5;
              return;
            }
          }

          // PC Right-click / Middle-click / Shift+Left-click -> Free Camera Orbit!
          if (
            e.pointerType === 'mouse' &&
            (e.button === 2 || e.button === 1 || (e.button === 0 && e.shiftKey))
          ) {
            this._camDrag.active = true;
            this._camDrag.pointerId = e.pointerId;
            this._camDrag.lastX = e.clientX;
            this._camDrag.lastY = e.clientY;
            return;
          }

          if (e.button !== undefined && e.button !== 0 && e.pointerType === 'mouse') return;
          startDrag(e.clientX, e.clientY, e.pointerId);
        });

        // Listen on window so dragging down onto HUD / off-screen ALWAYS completes cleanly!
        global.addEventListener(
          'pointermove',
          (e) => {
            if (e.pointerType === 'touch' && this._activeTouches.has(e.pointerId)) {
              this._activeTouches.set(e.pointerId, { x: e.clientX, y: e.clientY });
              if (this._pinchState.active && this._activeTouches.size >= 2) {
                e.preventDefault();
                const pts = Array.from(this._activeTouches.values());
                const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
                const midX = (pts[0].x + pts[1].x) * 0.5;
                const midY = (pts[0].y + pts[1].y) * 0.5;
                const dx = midX - this._pinchState.lastMidX;
                const dy = midY - this._pinchState.lastMidY;
                if (this._pinchState.lastDist > 12 && dist > 12) {
                  const zoomRatio = this._pinchState.lastDist / dist;
                  if (Math.abs(zoomRatio - 1) > 0.005) {
                    this.camZoom = Math.max(0.62, Math.min(1.45, this.camZoom * zoomRatio));
                  }
                }
                applyOrbitDelta(dx, dy);
                this._pinchState.lastDist = dist;
                this._pinchState.lastMidX = midX;
                this._pinchState.lastMidY = midY;
                return;
              }
            }

            if (this._camDrag.active && e.pointerId === this._camDrag.pointerId) {
              e.preventDefault();
              const dx = e.clientX - this._camDrag.lastX;
              const dy = e.clientY - this._camDrag.lastY;
              this._camDrag.lastX = e.clientX;
              this._camDrag.lastY = e.clientY;
              applyOrbitDelta(dx, dy);
              return;
            }

            if (!this.isDragging || e.pointerId !== this.activePointerId) return;
            e.preventDefault();
            moveDrag(e.clientX, e.clientY, e.pointerId);
          },
          { passive: false }
        );

        const onPointerEnd = (e) => {
          if (e.pointerType === 'touch') {
            this._activeTouches.delete(e.pointerId);
            if (this._activeTouches.size < 2) {
              this._pinchState.active = false;
            }
          }
          if (this._camDrag.active && e.pointerId === this._camDrag.pointerId) {
            this._camDrag.active = false;
            this._camDrag.pointerId = null;
          }
          finishDrag(e.pointerId);
        };

        global.addEventListener('pointerup', onPointerEnd);
        global.addEventListener('pointercancel', onPointerEnd);
      } else {
        // Fallback for older mobile WebViews without PointerEvent
        canvas.addEventListener(
          'touchstart',
          (e) => {
            if (e.touches.length === 0) return;
            e.preventDefault();
            if (e.touches.length >= 2) {
              cancelBowDrag();
              this._pinchState.active = true;
              this._pinchState.lastDist = Math.hypot(
                e.touches[1].clientX - e.touches[0].clientX,
                e.touches[1].clientY - e.touches[0].clientY
              );
              this._pinchState.lastMidX = (e.touches[0].clientX + e.touches[1].clientX) * 0.5;
              this._pinchState.lastMidY = (e.touches[0].clientY + e.touches[1].clientY) * 0.5;
              return;
            }
            const t = e.touches[0];
            startDrag(t.clientX, t.clientY, t.identifier);
          },
          { passive: false }
        );
        global.addEventListener(
          'touchmove',
          (e) => {
            if (this._pinchState.active && e.touches.length >= 2) {
              e.preventDefault();
              const dist = Math.hypot(
                e.touches[1].clientX - e.touches[0].clientX,
                e.touches[1].clientY - e.touches[0].clientY
              );
              const midX = (e.touches[0].clientX + e.touches[1].clientX) * 0.5;
              const midY = (e.touches[0].clientY + e.touches[1].clientY) * 0.5;
              if (this._pinchState.lastDist > 12 && dist > 12) {
                this.camZoom = Math.max(0.62, Math.min(1.45, this.camZoom * (this._pinchState.lastDist / dist)));
              }
              applyOrbitDelta(midX - this._pinchState.lastMidX, midY - this._pinchState.lastMidY);
              this._pinchState.lastDist = dist;
              this._pinchState.lastMidX = midX;
              this._pinchState.lastMidY = midY;
              return;
            }
            if (!this.isDragging) return;
            for (let i = 0; i < e.touches.length; i++) {
              if (e.touches[i].identifier === this.activePointerId) {
                e.preventDefault();
                moveDrag(e.touches[i].clientX, e.touches[i].clientY, e.touches[i].identifier);
                break;
              }
            }
          },
          { passive: false }
        );
        global.addEventListener('touchend', (e) => {
          if (e.touches.length < 2) this._pinchState.active = false;
          for (let i = 0; i < e.changedTouches.length; i++) {
            if (e.changedTouches[i].identifier === this.activePointerId) {
              finishDrag(e.changedTouches[i].identifier);
              break;
            }
          }
        });
        global.addEventListener('touchcancel', () => {
          this._pinchState.active = false;
          finishDrag(null);
        });
      }

      // Prevent pull-to-refresh / rubber-band scroll on canvas in iOS Safari & WeChat
      canvas.addEventListener('touchmove', (e) => e.preventDefault(), { passive: false });
      global.addEventListener('blur', () => {
        this._activeTouches.clear();
        this._pinchState.active = false;
        this._camDrag.active = false;
        finishDrag(null);
      });
    }

    _computeAimFromDrag() {
      const dx = this.dragStart.x - this.dragCurrent.x;
      const dy = this.dragCurrent.y - this.dragStart.y;
      const dist = Math.hypot(dx, dy);
      const minDim = Math.min(window.innerWidth, window.innerHeight);
      const maxPull = window.innerWidth < 520 ? Math.max(96, Math.min(152, minDim * 0.36)) : Math.max(125, Math.min(220, minDim * 0.3));

      if (dist < 18) {
        this.aimValid = false;
        this.aimPower = 0;
        return;
      }

      this.aimValid = true;
      this.aimPower = Math.min(1, (dist - 14) / (maxPull - 14));

      const effDx = Math.max(
        18,
        dx + Math.max(0, 65 - dx) * 0.45 * (dy > 0 ? Math.min(1, dy / 90) : 0)
      );
      let angle = Math.atan2(Math.max(12, dy), effDx);
      const minAngle = (8 * Math.PI) / 180;
      const maxAngle = (76 * Math.PI) / 180;
      this.aimAngle = Math.max(minAngle, Math.min(maxAngle, angle));

      Audio.playDrawStretch(this.aimPower);
    }

    /** Simulate exact lead-arrow physics to find the true 3D landing point & target lock! */
    _predictTrajectoryImpact(origin, vx0, vy0, skill) {
      let px = origin.x;
      let py = origin.y;
      const pz = origin.z || 0;
      let vx = vx0;
      let vy = vy0;
      const stepDt = 0.018;
      const maxSteps = 230; // ~4.14s max flight
      const hitRad = skill === 'normal' || skill === 'fire' ? 0.5 : 0.72;
      const tntRad = skill === 'normal' ? 0.85 : 1.15;
      const islands = this.currentLevelData
        ? [this.currentLevelData.blueIsland, this.currentLevelData.redIsland]
        : [];

      for (let s = 1; s <= maxSteps; s++) {
        const t = s * stepDt;
        vx += this.windAccel * stepDt;
        vy -= GRAVITY * stepDt;
        px += vx * stepDt;
        py += vy * stepDt;

        // 1. TNT Barrels
        for (let i = 0; i < this.tntBarrels.length; i++) {
          const b = this.tntBarrels[i];
          if (b.exploded) continue;
          if (Math.hypot(px - b.x, py - (b.y + 0.6)) <= tntRad) {
            return { hit: true, kind: 'tnt', x: b.x, y: b.y + 0.6, z: b.z || 0, time: t };
          }
        }

        // 2. Enemy Red Units (balloon / headshot / body)
        for (let i = 0; i < this.redUnits.length; i++) {
          const u = this.redUnits[i];
          if (!u.alive) continue;
          const ux = u.root.position.x;
          const uy = u.root.position.y;
          const uz = u.root.position.z;
          const sc = u.scale;

          if (u.role === 'balloon' && Math.hypot(px - ux, py - (uy + 3.55 * sc)) <= 1.55 * sc) {
            return { hit: true, kind: 'headshot', x: ux, y: uy + 3.55 * sc, z: uz, time: t };
          }
          const headY = uy + 1.54 * sc;
          if (Math.hypot(px - ux, py - headY) <= hitRad * sc) {
            return { hit: true, kind: 'headshot', x: ux, y: headY, z: uz, time: t };
          }
          if (Math.abs(px - ux) <= hitRad * sc && py >= uy + 0.12 && py <= uy + 1.24 * sc) {
            const shielded = u.role === 'shield' && skill === 'normal' && vy > -6.5 && px < ux + 0.12;
            return {
              hit: true,
              kind: shielded ? 'block' : 'enemy',
              x: ux,
              y: Math.max(uy + 0.4, Math.min(uy + 1.15 * sc, py)),
              z: uz,
              time: t
            };
          }
        }

        // 3. Castle Blocks (same minZ/maxZ check as real projectiles!)
        if (t > 0.18) {
          for (let i = 0; i < this.blocks.length; i++) {
            const blk = this.blocks[i];
            if (blk.destroyed) continue;
            if (
              px >= blk.minX - 0.12 &&
              px <= blk.maxX + 0.12 &&
              py >= blk.minY - 0.08 &&
              py <= blk.maxY + 0.08 &&
              pz >= blk.minZ - 0.25 &&
              pz <= blk.maxZ + 0.25
            ) {
              return { hit: true, kind: 'block', x: px, y: py, z: pz, time: t };
            }
          }
        }

        // 4. Viking Ships
        if (t > 0.18) {
          for (let i = 0; i < this.ships.length; i++) {
            const sh = this.ships[i];
            if (Math.abs(px - sh.baseX) <= 2.2 && py <= 1.5 && py >= 0.2) {
              return { hit: true, kind: 'block', x: px, y: 1.48, z: pz, time: t };
            }
          }
        }

        // 5. Islands
        if (t > 0.2) {
          for (let i = 0; i < islands.length; i++) {
            const isl = islands[i];
            if (Math.abs(px - isl.x) <= isl.rx * 0.96 && py <= isl.y + 0.08 && py >= isl.y - 2.0) {
              return { hit: true, kind: 'ground', x: px, y: isl.y + 0.1, z: pz, time: t };
            }
          }
        }

        // 6. Ocean / out of bounds
        if (py <= 0.15 || px > 42) {
          return { hit: true, kind: 'ground', x: px, y: Math.max(0.2, py), z: pz, time: t };
        }
      }

      return { hit: false, kind: 'none', x: px, y: Math.max(0.2, py), z: pz, time: 2.0 };
    }

    _updateDragVisuals() {
      if (!this.isDragging || !this.aimValid) {
        this.effects.hideTrajectory();
        if (this.ui.onDragUpdate) {
          this.ui.onDragUpdate({
            active: this.isDragging,
            valid: false,
            startX: this.dragStart.x,
            startY: this.dragStart.y,
            curX: this.dragCurrent.x,
            curY: this.dragCurrent.y
          });
        }
        return;
      }

      const speed = V_MIN + this.aimPower * (V_MAX - V_MIN);
      const vx = Math.cos(this.aimAngle) * speed;
      const vy = Math.sin(this.aimAngle) * speed;

      let shooter = null;
      if (this.selectedSkill === 'thor') shooter = this._getAliveHero('thor');
      else if (this.selectedSkill === 'frost') shooter = this._getAliveHero('wizard');
      else {
        const archers = this._getAliveBlueArchers();
        shooter = archers.length > 0 ? archers[0] : this.blueUnits.find((u) => u.alive);
      }

      let hitInfo = null;
      if (shooter) {
        const originYOffset =
          this.selectedSkill === 'thor'
            ? 1.45 * shooter.scale
            : this.selectedSkill === 'frost'
            ? 1.4 * shooter.scale
            : this.selectedSkill === 'firework'
            ? 1.3 * shooter.scale
            : 1.15 * shooter.scale;
        const origin = new THREE.Vector3(
          shooter.root.position.x + 0.55,
          shooter.root.position.y + originYOffset,
          0
        );
        hitInfo = this._predictTrajectoryImpact(origin, vx, vy, this.selectedSkill);
        const dotColor =
          this.selectedSkill === 'thor'
            ? 0x5cf4ff
            : this.selectedSkill === 'frost'
            ? 0x9ef7ff
            : this.selectedSkill === 'cannon'
            ? 0xffcf56
            : this.selectedSkill === 'meteor'
            ? 0xff5e2b
            : this.selectedSkill === 'dragon'
            ? 0xffe85c
            : this.selectedSkill === 'fire'
            ? 0xffb347
            : this.selectedSkill === 'firework'
            ? 0xff7ae5
            : 0xffffff;
        this.effects.updateTrajectory(origin, vx, vy, GRAVITY, dotColor, this.windAccel, this.clockTime, hitInfo);
      }

      this.blueUnits.forEach((u) => {
        if (!u.alive) return;
        if (this.selectedSkill === 'thor') {
          if (u.role === 'thor') u.aimPivot.rotation.z = this.aimAngle - 0.3;
        } else if (this.selectedSkill === 'frost') {
          if (u.role === 'wizard') u.aimPivot.rotation.z = this.aimAngle - 0.2;
        } else if (u.role === 'archer') {
          u.aimPivot.rotation.z = this.aimAngle;
          // Live arrow pullback animation scaled by draw tension!
          const notched = u.aimPivot.userData && u.aimPivot.userData.notchedArrow;
          if (notched) {
            notched.position.x = 0.5 - this.aimPower * 0.24;
          }
        }
      });

      if (this.ui.onDragUpdate) {
        this.ui.onDragUpdate({
          active: true,
          valid: true,
          startX: this.dragStart.x,
          startY: this.dragStart.y,
          curX: this.dragCurrent.x,
          curY: this.dragCurrent.y,
          angleDeg: Math.round((this.aimAngle * 180) / Math.PI),
          powerPct: Math.round(this.aimPower * 100),
          skill: this.selectedSkill,
          hitKind: hitInfo ? hitInfo.kind : 'none'
        });
      }
    }

    // =========================================================================
    // FIRING & HERO SKILLS
    // =========================================================================
    _firePlayerVolley() {
      const speed = V_MIN + this.aimPower * (V_MAX - V_MIN);
      const skill = this.selectedSkill;
      this.volleyKills = 0;

      if (skill === 'thor') {
        const thor = this._getAliveHero('thor');
        if (!thor) return;
        this.state = 'PLAYER_FIRING';
        this.turnTimer = 0;
        this.cooldowns.thor = 3;
        this.selectedSkill = 'normal';
        this._updateHeroHighlights();

        if (thor.hammerMesh) thor.hammerMesh.visible = false;
        thor.recoilTimer = 0.35;

        this._spawnProjectile({
          team: 'blue',
          type: 'thor',
          origin: new THREE.Vector3(thor.root.position.x + 0.65, thor.root.position.y + 1.45 * thor.scale, 0),
          vx: Math.cos(this.aimAngle) * speed,
          vy: Math.sin(this.aimAngle) * speed,
          vz: 0,
          shooter: thor,
          tier: 4
        });
        Audio.playVolleyRelease(1, 'thor');
        this._notifyUI();
        return;
      }

      if (skill === 'frost') {
        const wiz = this._getAliveHero('wizard');
        if (!wiz) return;
        this.state = 'PLAYER_FIRING';
        this.turnTimer = 0;
        this.cooldowns.frost = 3;
        this.selectedSkill = 'normal';
        this._updateHeroHighlights();

        wiz.recoilTimer = 0.32;
        this._spawnProjectile({
          team: 'blue',
          type: 'frost',
          origin: new THREE.Vector3(wiz.root.position.x + 0.65, wiz.root.position.y + 1.4 * wiz.scale, 0),
          vx: Math.cos(this.aimAngle) * speed,
          vy: Math.sin(this.aimAngle) * speed,
          vz: 0,
          shooter: wiz,
          tier: 4
        });
        Audio.playVolleyRelease(1, 'frost');
        this._notifyUI();
        return;
      }

      if (skill === 'cannon' || skill === 'meteor' || skill === 'dragon') {
        const shooters = this._getAliveBlueArchers();
        const lead = shooters[0] || this.blueUnits.find((u) => u.alive);
        if (!lead) return;
        this.state = 'PLAYER_FIRING';
        this.turnTimer = 0;
        this.cooldowns[skill] = skill === 'cannon' ? 2 : 3;
        this.selectedSkill = 'normal';
        this._updateHeroHighlights();

        lead.recoilTimer = 0.35;
        const speedBoost = skill === 'dragon' ? 1.12 : 1.0;
        this._spawnProjectile({
          team: 'blue',
          type: skill,
          origin: new THREE.Vector3(lead.root.position.x + 0.65, lead.root.position.y + 1.35 * lead.scale, 0),
          vx: Math.cos(this.aimAngle) * speed * speedBoost,
          vy: Math.sin(this.aimAngle) * speed * speedBoost,
          vz: 0,
          shooter: lead,
          tier: 10
        });
        Audio.playVolleyRelease(1, skill === 'dragon' ? 'thor' : 'firework');
        this._notifyUI();
        return;
      }

      if (skill === 'firework') {
        const shooters = this._getAliveBlueArchers();
        const lead = shooters[0] || this.blueUnits.find((u) => u.alive);
        if (!lead) return;
        this.state = 'PLAYER_FIRING';
        this.turnTimer = 0;
        this.cooldowns.firework = 3;
        this.selectedSkill = 'normal';
        this._updateHeroHighlights();

        lead.recoilTimer = 0.32;
        this._spawnProjectile({
          team: 'blue',
          type: 'firework',
          origin: new THREE.Vector3(lead.root.position.x + 0.6, lead.root.position.y + 1.3 * lead.scale, 0),
          vx: Math.cos(this.aimAngle) * speed,
          vy: Math.sin(this.aimAngle) * speed,
          vz: 0,
          shooter: lead,
          tier: 4
        });
        Audio.playVolleyRelease(1, 'firework');
        this._notifyUI();
        return;
      }

      // Normal or Fire arrow volley (Lv.4~6 shoot 2 arrows, Lv.7~9 shoot 3 arrows, Lv.10 shoots 4 arrows!)
      let allBlueArchers = this._getAliveBlueArchers();
      if (allBlueArchers.length === 0) {
        const fallback = this.blueUnits.find((u) => u.alive);
        if (fallback) allBlueArchers = [fallback];
      }
      if (allBlueArchers.length === 0) return;

      // Handle enemy frost/lightning crowd-control on Blue archers (never soft-locks: at least 1 breaks free!)
      const shooters = [];
      allBlueArchers.forEach((u) => {
        if (u.frozenTurns > 0) {
          u.frozenTurns--;
          if (u.frozenTurns <= 0 && u.iceCube) u.iceCube.visible = false;
          this.effects.spawnPopup(
            new THREE.Vector3(u.root.position.x, u.root.position.y + 2.3 * u.scale, u.root.position.z),
            '❄️ 冰冻跳过',
            'popup-frost'
          );
        } else if (u.stunTurns > 0) {
          u.stunTurns--;
          if (u.stunTurns <= 0) u.stunStars.visible = false;
          this.effects.spawnPopup(
            new THREE.Vector3(u.root.position.x, u.root.position.y + 2.3 * u.scale, u.root.position.z),
            '💫 眩晕跳过',
            'popup-stun'
          );
        } else {
          shooters.push(u);
        }
      });
      if (shooters.length === 0) {
        const heroBreak = allBlueArchers[0];
        heroBreak.frozenTurns = 0;
        heroBreak.stunTurns = 0;
        if (heroBreak.iceCube) heroBreak.iceCube.visible = false;
        if (heroBreak.stunStars) heroBreak.stunStars.visible = false;
        shooters.push(heroBreak);
        this.effects.spawnPopup(
          new THREE.Vector3(heroBreak.root.position.x, heroBreak.root.position.y + 2.5 * heroBreak.scale, heroBreak.root.position.z),
          '💪 破冰反击!',
          'popup-combo'
        );
      }

      this.state = 'PLAYER_FIRING';
      this.turnTimer = 0;

      if (skill === 'fire') {
        this.cooldowns.fire = 1;
        this.selectedSkill = 'normal';
      }

      Audio.playVolleyRelease(shooters.length, skill);

      let shotOrder = 0;
      const shooterSpacing = Math.min(0.036, 0.3 / Math.max(1, shooters.length));
      shooters.forEach((u, uIdx) => {
        const tierInfo = ArcherTiers[u.tier || 1] || ArcherTiers[1];
        const arrowsToFire = u.role === 'archer' ? tierInfo.arrows : 1;
        const spreadMult = tierInfo.spreadMult || 1.0;
        for (let k = 0; k < arrowsToFire; k++) {
          const delay = uIdx * shooterSpacing + k * 0.045 + Math.random() * 0.015;
          const angleJitter = shotOrder === 0 && k === 0 ? 0 : (Math.random() - 0.5) * 0.07 * spreadMult;
          const speedJitter = shotOrder === 0 && k === 0 ? 1 : 1 + (Math.random() - 0.5) * 0.07 * spreadMult;
          const ang = this.aimAngle + angleJitter;
          const spd = speed * speedJitter;

          this.pendingShots.push({
            delay,
            team: 'blue',
            type: skill,
            shooter: u,
            tier: u.tier || 1,
            vx: Math.cos(ang) * spd,
            vy: Math.sin(ang) * spd,
            vz: (Math.random() - 0.5) * 0.3
          });
          shotOrder++;
        }
      });

      this._notifyUI();
    }

    _startEnemyTurn() {
      const aliveEnemies = this.redUnits.filter((u) => u.alive);
      const aliveBlue = this.blueUnits.filter((u) => u.alive);
      if (aliveEnemies.length === 0 || aliveBlue.length === 0) {
        this._checkEndConditions();
        return;
      }

      const readyShooters = [];
      aliveEnemies.forEach((u) => {
        if (u.frozenTurns > 0) {
          u.frozenTurns--;
          if (u.frozenTurns <= 0 && u.iceCube) u.iceCube.visible = false;
          this.effects.spawnPopup(
            new THREE.Vector3(u.root.position.x, u.root.position.y + 2.3 * u.scale, u.root.position.z),
            '❄️ 冰冻跳过',
            'popup-frost'
          );
        } else if (u.stunTurns > 0) {
          u.stunTurns--;
          if (u.stunTurns <= 0) u.stunStars.visible = false;
          this.effects.spawnPopup(
            new THREE.Vector3(u.root.position.x, u.root.position.y + 2.3 * u.scale, u.root.position.z),
            '💫 眩晕中',
            'popup-stun'
          );
        } else {
          readyShooters.push(u);
        }
      });

      if (readyShooters.length === 0) {
        this._advanceToPlayerTurn();
        return;
      }

      this.state = 'ENEMY_FIRING';
      this.turnTimer = 0;

      const lvIdx = this.currentLevelIndex;
      const biome = this.currentBiomeKey || 'meadow';
      const errRad = ((this.currentLevelData.aiErrorDeg || 4.0) * 0.96 * Math.PI) / 180;
      const pwrJitter = (this.currentLevelData.aiPowerJitter || 0.08) * 0.96;

      Audio.playVolleyRelease(readyShooters.length, 'normal');

      const pickEnemyWeapons = (enemy) => {
        if (enemy.role === 'boss') {
          if (biome === 'snow' || biome === 'starlight') return ['enemy_frost', 'enemy_lightning'];
          if (biome === 'volcano' || biome === 'skyisland') return ['enemy_bomb', 'enemy_lightning'];
          return ['fire', 'enemy_bomb'];
        }
        if (enemy.role === 'captain') {
          if (biome === 'snow') return ['enemy_frost'];
          if (biome === 'volcano' || biome === 'starlight') return ['enemy_lightning'];
          return ['enemy_bomb'];
        }
        if (enemy.role === 'balloon') {
          return ['enemy_bomb'];
        }
        // Regular Red Archers & Shield Bearers keep fun elemental weapons without overwhelming damage!
        const r = Math.random();
        if (biome === 'volcano' || biome === 'skyisland') {
          return [r < 0.28 ? 'enemy_lightning' : r < 0.58 ? 'fire' : 'normal'];
        }
        if (biome === 'snow' || biome === 'starlight') {
          return [r < 0.34 ? 'enemy_frost' : r < 0.55 ? 'fire' : 'normal'];
        }
        if (biome === 'sakura' || biome === 'jungle' || lvIdx >= 3) {
          return [r < 0.35 ? 'fire' : 'normal'];
        }
        if (lvIdx >= 1) {
          return [r < 0.25 ? 'fire' : 'normal'];
        }
        return ['normal'];
      };

      let shotOrder = 0;
      readyShooters.forEach((enemy) => {
        const weapons = pickEnemyWeapons(enemy);
        weapons.forEach((weaponType, wIdx) => {
          const target = aliveBlue[Math.floor(Math.random() * aliveBlue.length)];
          const sx = enemy.root.position.x - 0.55;
          const sy = enemy.root.position.y + 1.15 * enemy.scale;
          const tx = target.root.position.x;
          const ty = target.root.position.y + 1.05;

          const dx = Math.max(4, sx - tx);
          const dy = ty - sy;

          const baseAngle = ((43 + Math.random() * 14) * Math.PI) / 180;
          const cosA = Math.cos(baseAngle);
          const tanA = Math.tan(baseAngle);
          const denom = 2 * cosA * cosA * (dx * tanA - dy);

          let v0 = 20;
          if (denom > 0.5) v0 = Math.sqrt((GRAVITY * dx * dx) / denom);
          v0 += this.windAccel * 0.45;
          v0 = Math.max(9.5, Math.min(V_MAX * 1.05, v0));

          const finalAngle = baseAngle + (Math.random() - 0.5) * 2 * errRad;
          const finalSpeed = v0 * (1 + (Math.random() - 0.5) * 2 * pwrJitter);
          enemy.aimPivot.rotation.z = finalAngle;

          this.pendingShots.push({
            delay: shotOrder * 0.08 + wIdx * 0.07 + Math.random() * 0.03,
            team: 'red',
            type: weaponType,
            shooter: enemy,
            tier: 1,
            vx: -Math.cos(finalAngle) * finalSpeed,
            vy: Math.sin(finalAngle) * finalSpeed,
            vz: (Math.random() - 0.5) * 0.3
          });
          shotOrder++;
        });
      });

      this._notifyUI();
    }

    _spawnProjectile(cfg) {
      const starSkin = !!Store.data.equippedSkins.skin_star_arrows;
      const tierInfo = cfg.team === 'blue' ? ArcherTiers[cfg.tier || 1] : null;
      const arrowVisualType =
        cfg.type === 'normal' && tierInfo && tierInfo.explosiveArrow ? 'fire' : cfg.type;
      let mesh;
      if (cfg.type === 'thor') mesh = Models.createThorHammerMesh(1.25);
      else if (cfg.type === 'frost' || cfg.type === 'enemy_frost') mesh = Models.createFrostShardMesh();
      else if (cfg.type === 'firework') mesh = Models.createFireworkMesh();
      else if (cfg.type === 'cannon') mesh = Models.createCannonballMesh();
      else if (cfg.type === 'meteor' || cfg.type === 'meteor_sky') mesh = Models.createMeteorMesh(cfg.type === 'meteor_sky' ? 1.15 : 0.95);
      else if (cfg.type === 'dragon') mesh = Models.createDragonLanceMesh();
      else if (cfg.type === 'enemy_bomb') mesh = Models.createEnemyBombMesh();
      else if (cfg.type === 'enemy_lightning') mesh = Models.createEnemyLightningMesh();
      else mesh = Models.createArrowMesh(cfg.team, arrowVisualType, false, starSkin);

      mesh.position.copy(cfg.origin);
      this.scene.add(mesh);

      const proj = {
        mesh,
        team: cfg.team,
        type: cfg.type,
        tier: cfg.tier || 1,
        shooter: cfg.shooter,
        pos: cfg.origin.clone(),
        vel: new THREE.Vector3(cfg.vx, cfg.vy, cfg.vz || 0),
        age: 0,
        alive: true,
        sparkTimer: 0,
        hitSet: cfg.type === 'dragon' ? new Set() : null
      };
      this._orientProjectile(proj);
      this.projectiles.push(proj);
    }

    _orientProjectile(proj) {
      if (proj.type === 'thor' || proj.type === 'enemy_bomb' || proj.type === 'cannon' || proj.type === 'meteor' || proj.type === 'meteor_sky') {
        proj.mesh.rotation.z -= 0.36;
        proj.mesh.rotation.y += 0.08;
      } else {
        const angle = Math.atan2(proj.vel.y, proj.vel.x);
        proj.mesh.rotation.set(0, 0, angle);
      }
    }

    // =========================================================================
    // SIMULATION & COLLISIONS
    // =========================================================================
    _updatePendingShots(dt) {
      for (let i = this.pendingShots.length - 1; i >= 0; i--) {
        const s = this.pendingShots[i];
        s.delay -= dt;
        if (s.delay <= 0) {
          if (s.shooter && s.shooter.alive) {
            const dir = s.team === 'blue' ? 1 : -1;
            const origin = new THREE.Vector3(
              s.shooter.root.position.x + dir * 0.55,
              s.shooter.root.position.y + 1.15 * s.shooter.scale,
              s.shooter.root.position.z * 0.35
            );
            s.shooter.recoilTimer = 0.25;
            this._spawnProjectile({
              team: s.team,
              type: s.type,
              tier: s.tier || 1,
              origin,
              vx: s.vx,
              vy: s.vy,
              vz: s.vz,
              shooter: s.shooter
            });
          }
          this.pendingShots.splice(i, 1);
        }
      }
    }

    _updateProjectiles(dt) {
      const subSteps = Math.max(1, Math.ceil(dt / 0.011));
      const stepDt = dt / subSteps;
      const starSkin = !!Store.data.equippedSkins.skin_star_arrows;

      for (let i = this.projectiles.length - 1; i >= 0; i--) {
        const p = this.projectiles[i];
        if (!p.alive) continue;

        p.age += dt;
        p.sparkTimer += dt;

        if ((p.type === 'fire' || p.type === 'enemy_bomb' || p.type === 'cannon') && p.sparkTimer > 0.03) {
          p.sparkTimer = 0;
          this.effects.spawnTrailSpark(p.pos, p.type === 'cannon' ? 0xffcf56 : 0xff8c24, p.type === 'fire' ? 0.2 : 0.26);
        } else if ((p.type === 'meteor' || p.type === 'meteor_sky') && p.sparkTimer > 0.02) {
          p.sparkTimer = 0;
          this.effects.spawnTrailSpark(p.pos, Math.random() > 0.4 ? 0xff5a1f : 0xffe44d, 0.32);
        } else if (p.type === 'dragon' && p.sparkTimer > 0.02) {
          p.sparkTimer = 0;
          this.effects.spawnTrailSpark(p.pos, Math.random() > 0.4 ? 0xffe85c : 0x5cf4ff, 0.28);
        } else if (p.type === 'thor' && p.sparkTimer > 0.025) {
          p.sparkTimer = 0;
          this.effects.spawnTrailSpark(p.pos, 0x5cf4ff, 0.26);
        } else if ((p.type === 'frost' || p.type === 'enemy_frost') && p.sparkTimer > 0.025) {
          p.sparkTimer = 0;
          this.effects.spawnTrailSpark(p.pos, 0x9ef7ff, 0.24);
        } else if (p.type === 'enemy_lightning' && p.sparkTimer > 0.022) {
          p.sparkTimer = 0;
          this.effects.spawnTrailSpark(p.pos, 0xd88cff, 0.25);
        } else if (p.type === 'firework' && p.sparkTimer > 0.02) {
          p.sparkTimer = 0;
          this.effects.spawnTrailSpark(p.pos, Math.random() > 0.5 ? 0xffe43b : 0xff62d4, 0.24);
        } else if (p.team === 'blue' && p.type === 'normal' && p.sparkTimer > 0.04) {
          const tInfo = ArcherTiers[p.tier || 1];
          if (tInfo && tInfo.trailColor) {
            p.sparkTimer = 0;
            this.effects.spawnTrailSpark(p.pos, tInfo.trailColor, p.tier >= 10 ? 0.22 : 0.17);
          } else if (starSkin) {
            p.sparkTimer = 0;
            this.effects.spawnTrailSpark(p.pos, 0xffe45c, 0.16);
          }
        }

        let hit = false;
        for (let step = 0; step < subSteps; step++) {
          p.vel.x += this.windAccel * stepDt;
          p.vel.y -= GRAVITY * stepDt;
          p.pos.addScaledVector(p.vel, stepDt);

          if (this._checkProjectileCollisions(p)) {
            hit = true;
            break;
          }

          if (p.pos.y <= 0.08 || Math.abs(p.pos.x) > 48 || p.age > 6.0) {
            if (p.pos.y <= 0.15 && Math.abs(p.pos.x) <= 44) {
              const splashPt = new THREE.Vector3(p.pos.x, 0.25, 0);
              const tInfo = p.team === 'blue' ? ArcherTiers[p.tier || 1] : null;
              if (p.type === 'thor') this._triggerThorStrike(splashPt);
              else if (p.type === 'frost') this._triggerFrostBlast(splashPt);
              else if (p.type === 'firework') this._triggerFireworkBlast(splashPt);
              else if (p.type === 'cannon') this._triggerCannonBlast(splashPt);
              else if (p.type === 'meteor') this._triggerMeteorShower(splashPt);
              else if (p.type === 'meteor_sky') this._triggerSingleMeteorImpact(splashPt);
              else if (p.type === 'dragon') this.effects.spawnDragonPierce(splashPt);
              else if (p.type === 'enemy_bomb') this._triggerEnemySpecialImpact(splashPt, 'enemy_bomb', null);
              else if (p.type === 'enemy_frost') this._triggerEnemySpecialImpact(splashPt, 'enemy_frost', null);
              else if (p.type === 'enemy_lightning') this._triggerEnemySpecialImpact(splashPt, 'enemy_lightning', null);
              else if (p.type === 'normal' && tInfo && tInfo.explosiveArrow) {
                this._triggerExplosiveArrowBlast(splashPt, tInfo, null);
              } else if (!this.currentBiome.isDesert) this.effects.spawnWaterSplash(p.pos);
            }
            this._removeProjectile(i);
            hit = true;
            break;
          }
        }

        if (!hit && p.alive) {
          p.mesh.position.copy(p.pos);
          this._orientProjectile(p);
        }
      }
    }

    _checkProjectileCollisions(p) {
      const targets = p.team === 'blue' ? this.redUnits : this.blueUnits;

      for (let i = 0; i < this.tntBarrels.length; i++) {
        const b = this.tntBarrels[i];
        if (b.exploded) continue;
        const dist = Math.hypot(p.pos.x - b.x, p.pos.y - (b.y + 0.6));
        if (dist <= (p.type === 'normal' ? 0.85 : 1.15)) {
          const idx = this.projectiles.indexOf(p);
          this._explodeTnt(b);
          if (p.type === 'dragon') {
            this.effects.spawnDragonPierce(p.pos.clone());
            continue; // Dragon Lance pierces right through TNT and keeps flying!
          }
          if (p.type === 'thor') this._triggerThorStrike(p.pos.clone());
          else if (p.type === 'frost') this._triggerFrostBlast(p.pos.clone());
          else if (p.type === 'firework') this._triggerFireworkBlast(p.pos.clone());
          else if (p.type === 'cannon') this._triggerCannonBlast(p.pos.clone());
          else if (p.type === 'meteor') this._triggerMeteorShower(p.pos.clone());
          else if (p.type === 'meteor_sky') this._triggerSingleMeteorImpact(p.pos.clone());
          if (idx >= 0) this._removeProjectile(idx);
          return true;
        }
      }

      for (let i = 0; i < targets.length; i++) {
        const u = targets[i];
        if (!u.alive) continue;
        if (p.hitSet && p.hitSet.has(u)) continue;
        const ux = u.root.position.x;
        const uy = u.root.position.y;
        const sc = u.scale;

        if (u.role === 'balloon') {
          const distBalloon = Math.hypot(p.pos.x - ux, p.pos.y - (uy + 3.55 * sc));
          if (distBalloon <= 1.55 * sc) {
            if (p.type === 'dragon') {
              p.hitSet.add(u);
              this._handleDragonPierceUnit(p, u, true, true);
              continue;
            }
            this._handleUnitHit(p, u, true, true);
            return true;
          }
        }

        const headY = uy + 1.54 * sc;
        const distHead = Math.hypot(p.pos.x - ux, p.pos.y - headY);
        const headRadius = (p.type === 'normal' || p.type === 'fire' ? 0.5 : 0.78) * sc;
        if (distHead <= headRadius) {
          if (p.type === 'dragon') {
            p.hitSet.add(u);
            this._handleDragonPierceUnit(p, u, true, false);
            continue;
          }
          this._handleUnitHit(p, u, true, false);
          return true;
        }

        const dx = Math.abs(p.pos.x - ux);
        const minY = uy + 0.12;
        const maxY = uy + 1.24 * sc;
        if (dx <= (p.type === 'normal' || p.type === 'fire' ? 0.5 : 0.78) * sc && p.pos.y >= minY && p.pos.y <= maxY) {
          if (p.type === 'dragon') {
            p.hitSet.add(u);
            this._handleDragonPierceUnit(p, u, false, false);
            continue;
          }
          const shooterTier = p.team === 'blue' ? ArcherTiers[p.tier || 1] || ArcherTiers[1] : null;
          if (
            u.role === 'shield' &&
            p.type === 'normal' &&
            p.team === 'blue' &&
            p.vel.y > -6.5 &&
            p.pos.x < ux + 0.12
          ) {
            if (shooterTier && shooterTier.pierceShield) {
              this.effects.spawnPopup(new THREE.Vector3(ux - 0.3, uy + 2.3, u.root.position.z), '🗡️ 破盾!', 'popup-combo');
            } else {
              Audio.playShieldClang();
              this.effects.spawnShieldSparks(p.pos);
              this.effects.spawnPopup(new THREE.Vector3(ux - 0.3, uy + 2.0, u.root.position.z), '🛡️ 格挡!', 'popup-shield');
              const idx = this.projectiles.indexOf(p);
              if (idx >= 0) this._removeProjectile(idx);
              return true;
            }
          }
          this._handleUnitHit(p, u, false, false);
          return true;
        }
      }

      if (p.age > 0.18) {
        for (let i = 0; i < this.blocks.length; i++) {
          const blk = this.blocks[i];
          if (blk.destroyed) continue;
          if (
            p.pos.x >= blk.minX - 0.12 &&
            p.pos.x <= blk.maxX + 0.12 &&
            p.pos.y >= blk.minY - 0.08 &&
            p.pos.y <= blk.maxY + 0.08 &&
            p.pos.z >= blk.minZ - 0.25 &&
            p.pos.z <= blk.maxZ + 0.25
          ) {
            if (p.type === 'dragon' && blk.destructible) {
              if (!p.hitSet.has(blk)) {
                p.hitSet.add(blk);
                this.effects.spawnDragonPierce(p.pos.clone());
                this._damageBlock(blk, 260 * this._getSkillMult());
              }
              continue; // Dragon Lance blasts straight through wooden walls!
            }
            this._handleBlockHit(p, blk);
            return true;
          }
        }
      }

      for (let i = 0; i < this.ships.length; i++) {
        const sh = this.ships[i];
        if (p.age > 0.18 && Math.abs(p.pos.x - sh.baseX) <= 2.2 && p.pos.y <= 1.5 && p.pos.y >= 0.2) {
          this._handleSurfaceImpact(p, new THREE.Vector3(p.pos.x, 1.45, 0), true);
          return true;
        }
      }

      const islands = [this.currentLevelData.blueIsland, this.currentLevelData.redIsland];
      for (let i = 0; i < islands.length; i++) {
        const isl = islands[i];
        if (
          p.age > 0.2 &&
          Math.abs(p.pos.x - isl.x) <= isl.rx * 0.96 &&
          p.pos.y <= isl.y + 0.08 &&
          p.pos.y >= isl.y - 2.0
        ) {
          this._handleSurfaceImpact(p, new THREE.Vector3(p.pos.x, isl.y, 0), false);
          return true;
        }
      }

      return false;
    }

    _handleSurfaceImpact(p, hitPos, isWoodSurface) {
      const idx = this.projectiles.indexOf(p);
      const tInfo = p.team === 'blue' ? ArcherTiers[p.tier || 1] : null;
      if (p.type === 'thor') this._triggerThorStrike(hitPos);
      else if (p.type === 'frost') this._triggerFrostBlast(hitPos);
      else if (p.type === 'firework') this._triggerFireworkBlast(hitPos);
      else if (p.type === 'cannon') this._triggerCannonBlast(hitPos);
      else if (p.type === 'meteor') this._triggerMeteorShower(hitPos);
      else if (p.type === 'meteor_sky') this._triggerSingleMeteorImpact(hitPos);
      else if (p.type === 'dragon') {
        Audio.playThorThunder();
        this.effects.spawnDragonPierce(hitPos);
      } else if (p.type === 'fire') this._triggerFireExplosion(hitPos, p.team);
      else if (p.type === 'enemy_bomb' || p.type === 'enemy_frost' || p.type === 'enemy_lightning') {
        this._triggerEnemySpecialImpact(hitPos, p.type, null);
      } else if (p.type === 'normal' && tInfo && tInfo.explosiveArrow) {
        this._triggerExplosiveArrowBlast(hitPos, tInfo, null);
      } else {
        Audio.playHitWood();
        this.effects.spawnHitChips(hitPos, isWoodSurface ? 0xc9803c : this.currentBiome.grass, 5);
        this._stickArrowToWorld(p);
      }
      if (idx >= 0) this._removeProjectile(idx);
    }

    _getBaseArrowDamage(team, type, tier) {
      if (team === 'red') {
        const idx = this.currentLevelIndex;
        const lvMult = idx <= 9 ? 1 + idx * 0.09 : 1.81 + (idx - 9) * 0.045;
        const base =
          type === 'enemy_lightning'
            ? 22
            : type === 'enemy_bomb'
            ? 21
            : type === 'fire'
            ? 20
            : type === 'enemy_frost'
            ? 18
            : 16;
        return Math.round(base * lvMult);
      }
      const dmgMult = 1 + (Store.data.upgrades.damage || 0) * 0.22;
      const tierInfo = ArcherTiers[tier || 1] || ArcherTiers[1];
      const base = (type === 'fire' ? tierInfo.dmg * 1.45 : tierInfo.dmg) * 1.3;
      return Math.round(base * dmgMult);
    }

    _getSkillMult() {
      const dmgMult = 1 + (Store.data.upgrades.damage || 0) * 0.18;
      const skillMult = 1 + (Store.data.upgrades.skillPower || 0) * 0.22;
      return dmgMult * skillMult;
    }

    _handleUnitHit(p, unit, isHeadshot, isBalloonPop) {
      const idx = this.projectiles.indexOf(p);
      if (p.type === 'thor') {
        this._triggerThorStrike(p.pos.clone());
        if (idx >= 0) this._removeProjectile(idx);
        return;
      }
      if (p.type === 'frost') {
        this._triggerFrostBlast(p.pos.clone());
        if (idx >= 0) this._removeProjectile(idx);
        return;
      }
      if (p.type === 'firework') {
        this._triggerFireworkBlast(p.pos.clone());
        if (idx >= 0) this._removeProjectile(idx);
        return;
      }
      if (p.type === 'cannon') {
        this._triggerCannonBlast(p.pos.clone());
        if (idx >= 0) this._removeProjectile(idx);
        return;
      }
      if (p.type === 'meteor') {
        this._triggerMeteorShower(p.pos.clone());
        if (idx >= 0) this._removeProjectile(idx);
        return;
      }
      if (p.type === 'meteor_sky') {
        this._triggerSingleMeteorImpact(p.pos.clone());
        if (idx >= 0) this._removeProjectile(idx);
        return;
      }
      if (p.type === 'enemy_bomb' || p.type === 'enemy_frost' || p.type === 'enemy_lightning') {
        this._triggerEnemySpecialImpact(p.pos.clone(), p.type, unit);
        if (idx >= 0) this._removeProjectile(idx);
        return;
      }

      const tierInfo = p.team === 'blue' ? ArcherTiers[p.tier || 1] || ArcherTiers[1] : null;
      const baseDmg = this._getBaseArrowDamage(p.team, p.type, p.tier);
      const hsMult = tierInfo && tierInfo.headshotMult ? tierInfo.headshotMult : 2.0;
      const isLuckyCrit = !isHeadshot && !isBalloonPop && tierInfo && tierInfo.critChance > 0 && Math.random() < tierInfo.critChance;
      const finalDmg = isBalloonPop ? baseDmg * 2.5 : isHeadshot ? baseDmg * hsMult : isLuckyCrit ? baseDmg * 1.5 : baseDmg;
      const armorPierce = !!(isHeadshot || isBalloonPop || (tierInfo && tierInfo.pierceShield));

      if (isBalloonPop) {
        Audio.playBalloonPop();
        this.effects.spawnBalloonPop(p.pos);
        this._damageUnit(unit, Math.round(finalDmg), true, 1, '🎈 爆破! -' + Math.round(finalDmg), armorPierce);
      } else if (isLuckyCrit) {
        Audio.playHitEnemy(true);
        this._damageUnit(unit, Math.round(finalDmg), true, p.vel.x >= 0 ? 1 : -1, '💥 暴击! -' + Math.round(finalDmg), armorPierce);
      } else {
        Audio.playHitEnemy(isHeadshot);
        this._damageUnit(unit, Math.round(finalDmg), isHeadshot, p.vel.x >= 0 ? 1 : -1, null, armorPierce);
      }

      // High-tier Archer Passive Enchantments (Lv.6 Fire, Lv.8 Frost, Lv.9 Thunder, Lv.10 Dual Fire+Thunder!)
      if (p.team === 'blue' && p.type === 'normal' && tierInfo) {
        if (tierInfo.frostChance && unit.alive && Math.random() < tierInfo.frostChance) {
          unit.frozenTurns = Math.max(unit.frozenTurns || 0, 1);
          if (unit.iceCube) unit.iceCube.visible = true;
          this.effects.spawnFrostExplosion(p.pos.clone());
          this.effects.spawnPopup(
            new THREE.Vector3(unit.root.position.x, unit.root.position.y + 2.5 * unit.scale, unit.root.position.z),
            '❄️ 冰霜冻结!',
            'popup-frost'
          );
        }
        if (tierInfo.explosiveArrow) {
          this._triggerExplosiveArrowBlast(p.pos.clone(), tierInfo, unit);
        } else if (tierInfo.fireSplash) {
          this._triggerTierMiniSplash(p.pos.clone(), 'fire', tierInfo.fireSplash, unit);
        }
        if (tierInfo.lightningSplash) {
          this._triggerTierMiniSplash(p.pos.clone(), 'lightning', tierInfo.lightningSplash, unit);
        }
      }

      if (p.type === 'fire') {
        this._triggerFireExplosion(p.pos.clone(), p.team);
      } else {
        this.shakeIntensity = Math.max(this.shakeIntensity, isHeadshot || isLuckyCrit ? 0.52 : 0.24);
      }

      if (idx >= 0) this._removeProjectile(idx);
    }

    /** Full 3D Explosive Arrow detonation for Lv.7 (爆破三连王) & Lv.10 (终极圣光神王)! */
    _triggerExplosiveArrowBlast(center, tierInfo, excludeUnit) {
      Audio.playFireExplosion();
      this.effects.spawnFireExplosion(center);
      const radius = (tierInfo && tierInfo.explosionRadius) || 3.3;
      this.effects._spawnShockwave(center, 0xffd23f, radius, 0.42);
      this.effects.spawnPopup(new THREE.Vector3(center.x, center.y + 1.6, center.z), '💥 爆破!', 'popup-tnt');
      this.shakeIntensity = Math.max(this.shakeIntensity, 0.56);

      const dmgMult = 1 + (Store.data.upgrades.damage || 0) * 0.16;
      const baseBlast = Math.round(((tierInfo && tierInfo.explosionDmg) || 42) * dmgMult);

      this.redUnits.forEach((u) => {
        if (!u.alive || u === excludeUnit) return;
        const dist = Math.hypot(u.root.position.x - center.x, u.root.position.y + 0.9 - center.y);
        if (dist <= radius) {
          const dmg = Math.max(12, Math.round(baseBlast * (1 - (dist / radius) * 0.35)));
          this._damageUnit(u, dmg, false, u.root.position.x >= center.x ? 1 : -1, '💥 -' + dmg);
        }
      });

      this.blocks.forEach((blk) => {
        if (blk.destroyed || !blk.destructible) return;
        if (Math.hypot(blk.x - center.x, blk.y + blk.h / 2 - center.y) <= radius + Math.max(blk.w, blk.h) * 0.4) {
          this._damageBlock(blk, 78);
        }
      });

      this._igniteNearbyTnt(center, radius);
    }

    /** Mini elemental splash triggered by Lv.6 (Flame), Lv.9 (Thunder), and Lv.10 (Celestial) archers! */
    _triggerTierMiniSplash(pos, kind, bonusDmg, excludeUnit) {
      const dmgMult = 1 + (Store.data.upgrades.damage || 0) * 0.14;
      const dmg = Math.round(bonusDmg * dmgMult);
      const radius = kind === 'lightning' ? 2.8 : 2.3;

      if (kind === 'lightning') {
        this.effects._spawnShockwave(pos, 0xc084fc, 2.8, 0.36);
        this.effects.spawnHitChips(pos, 0xffe44d, 6);
        this.effects.spawnPopup(new THREE.Vector3(pos.x, pos.y + 1.4, pos.z), '⚡ 落雷!', 'popup-thor');
      } else {
        this.effects._spawnShockwave(pos, 0xff7b29, 2.3, 0.34);
        this.effects.spawnHitChips(pos, 0xff9b38, 6);
      }

      this.redUnits.forEach((u) => {
        if (!u.alive || u === excludeUnit) return;
        const dist = Math.hypot(u.root.position.x - pos.x, u.root.position.y + 0.9 - pos.y);
        if (dist <= radius) {
          this._damageUnit(u, dmg, false, u.root.position.x >= pos.x ? 1 : -1);
        }
      });
    }

    _handleBlockHit(p, block) {
      const idx = this.projectiles.indexOf(p);
      if (p.type === 'thor') {
        this._triggerThorStrike(p.pos.clone());
        if (idx >= 0) this._removeProjectile(idx);
        return;
      }
      if (p.type === 'frost') {
        this._triggerFrostBlast(p.pos.clone());
        if (idx >= 0) this._removeProjectile(idx);
        return;
      }
      if (p.type === 'firework') {
        this._triggerFireworkBlast(p.pos.clone());
        if (idx >= 0) this._removeProjectile(idx);
        return;
      }
      if (p.type === 'cannon') {
        this._triggerCannonBlast(p.pos.clone());
        if (idx >= 0) this._removeProjectile(idx);
        return;
      }
      if (p.type === 'meteor') {
        this._triggerMeteorShower(p.pos.clone());
        if (idx >= 0) this._removeProjectile(idx);
        return;
      }
      if (p.type === 'meteor_sky') {
        this._triggerSingleMeteorImpact(p.pos.clone());
        if (idx >= 0) this._removeProjectile(idx);
        return;
      }
      if (p.type === 'dragon') {
        Audio.playThorThunder();
        this.effects.spawnDragonPierce(p.pos.clone());
        if (idx >= 0) this._removeProjectile(idx);
        return;
      }
      if (p.type === 'enemy_bomb' || p.type === 'enemy_frost' || p.type === 'enemy_lightning') {
        this._triggerEnemySpecialImpact(p.pos.clone(), p.type, null);
        if (idx >= 0) this._removeProjectile(idx);
        return;
      }

      const isWood = block.type.indexOf('wood') >= 0;
      if (isWood) Audio.playHitWood();
      else Audio.playHitStone();
      this.effects.spawnHitChips(p.pos, isWood ? 0xc9803c : 0xd0d8e4, 6);

      const tInfo = p.team === 'blue' ? ArcherTiers[p.tier || 1] : null;
      if (p.type === 'fire') {
        this._triggerFireExplosion(p.pos.clone(), p.team);
      } else if (p.type === 'normal' && tInfo && tInfo.explosiveArrow) {
        this._triggerExplosiveArrowBlast(p.pos.clone(), tInfo, null);
      } else {
        this.shakeIntensity = Math.max(this.shakeIntensity, 0.14);
        if (block.destructible) {
          this._damageBlock(block, this._getBaseArrowDamage(p.team, 'normal', p.tier) * 0.78);
        }
        if (!block.destroyed) this._stickArrowToBlock(p, block);
      }

      if (idx >= 0) this._removeProjectile(idx);
    }

    _stickArrowToBlock(p, block) {
      const stuck = Models.createArrowMesh(p.team, 'normal', true);
      stuck.position.copy(p.pos).sub(block.group.position);
      stuck.rotation.set(0, 0, Math.atan2(p.vel.y, p.vel.x));
      block.group.add(stuck);
      block.stuckArrows.push(stuck);
      if (block.stuckArrows.length > 10) {
        const old = block.stuckArrows.shift();
        block.group.remove(old);
        Models.disposeObject3D(old);
      }
    }

    _stickArrowToWorld(p) {
      if (!this.levelGroup) return;
      const stuck = Models.createArrowMesh(p.team, 'normal', true);
      stuck.position.copy(p.pos);
      stuck.rotation.set(0, 0, Math.atan2(p.vel.y, p.vel.x));
      this.levelGroup.add(stuck);
    }

    _explodeTnt(barrel) {
      if (barrel.exploded) return;
      barrel.exploded = true;
      if (this.levelGroup) {
        this.levelGroup.remove(barrel.group);
        Models.disposeObject3D(barrel.group);
      }

      const center = new THREE.Vector3(barrel.x, barrel.y + 0.6, barrel.z);
      Audio.playTntExplosion();
      this.effects.spawnTntExplosion(center);
      this.effects.spawnPopup(new THREE.Vector3(center.x, center.y + 2.2, center.z), '💥 炸药桶大爆炸！', 'popup-tnt');
      this.shakeIntensity = Math.max(this.shakeIntensity, 1.05);

      const radius = 4.6;
      this.redUnits.forEach((u) => {
        if (!u.alive) return;
        const dist = Math.hypot(u.root.position.x - center.x, u.root.position.y + 0.9 - center.y);
        if (dist <= radius) {
          const dmg = Math.round(78 * (1 - (dist / radius) * 0.35));
          this._damageUnit(u, dmg, false, u.root.position.x >= center.x ? 1 : -1, '💥 -' + dmg);
        }
      });

      this.blocks.forEach((blk) => {
        if (blk.destroyed || !blk.destructible) return;
        if (Math.hypot(blk.x - center.x, blk.y + blk.h / 2 - center.y) <= radius + Math.max(blk.w, blk.h) * 0.45) {
          this._damageBlock(blk, 130);
        }
      });

      this.tntBarrels.forEach((other) => {
        if (!other.exploded && Math.hypot(other.x - center.x, other.y - center.y) <= radius) {
          this._explodeTnt(other);
        }
      });
    }

    _igniteNearbyTnt(center, radius) {
      this.tntBarrels.forEach((b) => {
        if (!b.exploded && Math.hypot(b.x - center.x, b.y + 0.6 - center.y) <= radius) {
          this._explodeTnt(b);
        }
      });
    }

    /** Enemy Special Weapons: Siege Bomb (💣), Frost Shard (❄️), Dark Lightning Spear (⚡)! */
    _triggerEnemySpecialImpact(center, weaponType, directUnit) {
      const dmg = this._getBaseArrowDamage('red', weaponType, 1);

      if (weaponType === 'enemy_bomb') {
        Audio.playFireExplosion();
        this.effects.spawnFireExplosion(center);
        this.effects._spawnShockwave(center, 0xff4757, 3.6, 0.45);
        this.effects.spawnPopup(new THREE.Vector3(center.x, center.y + 1.8, center.z), '💣 敌军轰炸!', 'popup-tnt');
        this.shakeIntensity = Math.max(this.shakeIntensity, 0.72);

        const radius = 3.2;
        this.blueUnits.forEach((u) => {
          if (!u.alive) return;
          const dist = Math.hypot(u.root.position.x - center.x, u.root.position.y + 0.9 - center.y);
          if (u === directUnit || dist <= radius) {
            const d = u === directUnit ? dmg : Math.max(8, Math.round(dmg * 0.55 * (1 - (dist / radius) * 0.35)));
            this._damageUnit(u, d, false, -1, '💣 -' + d);
          }
        });
        this.blocks.forEach((blk) => {
          if (blk.destroyed || !blk.destructible || blk.x > 0) return;
          if (Math.hypot(blk.x - center.x, blk.y + blk.h / 2 - center.y) <= radius + 0.5) {
            this._damageBlock(blk, 42);
          }
        });
      } else if (weaponType === 'enemy_frost') {
        Audio.playFrostFreeze();
        this.effects.spawnFrostExplosion(center);
        this.effects.spawnPopup(new THREE.Vector3(center.x, center.y + 1.8, center.z), '❄️ 寒冰箭袭!', 'popup-frost');
        this.shakeIntensity = Math.max(this.shakeIntensity, 0.42);

        const radius = 2.4;
        let frozeOne = false;
        this.blueUnits.forEach((u) => {
          if (!u.alive) return;
          const dist = Math.hypot(u.root.position.x - center.x, u.root.position.y + 0.9 - center.y);
          if (u === directUnit || dist <= radius) {
            const d = u === directUnit ? dmg : Math.max(7, Math.round(dmg * 0.48));
            this._damageUnit(u, d, false, -1, '❄️ -' + d);
            if (!frozeOne && u.alive && u.role === 'archer') {
              frozeOne = true;
              u.frozenTurns = 1;
              if (u.iceCube) u.iceCube.visible = true;
              this.effects.spawnPopup(
                new THREE.Vector3(u.root.position.x, u.root.position.y + 2.5 * u.scale, u.root.position.z),
                '🧊 被冻住!',
                'popup-frost'
              );
            }
          }
        });
      } else if (weaponType === 'enemy_lightning') {
        Audio.playThorThunder();
        this.effects.spawnThorLightning(center);
        this.effects._spawnShockwave(center, 0xc084fc, 3.6, 0.48);
        this.effects.spawnPopup(new THREE.Vector3(center.x, center.y + 2.2, center.z), '⚡ 敌军天雷!', 'popup-thor');
        this.shakeIntensity = Math.max(this.shakeIntensity, 0.85);
        this.skyFlashTimer = 0.18;
        this.skyFlashColor = 0xeed4ff;

        const radius = 2.9;
        let stunnedOne = false;
        this.blueUnits.forEach((u) => {
          if (!u.alive) return;
          const dist = Math.hypot(u.root.position.x - center.x, u.root.position.y + 0.9 - center.y);
          if (u === directUnit || dist <= radius) {
            const d = u === directUnit ? dmg : Math.max(8, Math.round(dmg * 0.52 * (1 - (dist / radius) * 0.3)));
            this._damageUnit(u, d, false, -1, '⚡ -' + d);
            if (!stunnedOne && u.alive && u.role === 'archer') {
              stunnedOne = true;
              u.stunTurns = 1;
              if (u.stunStars) u.stunStars.visible = true;
              this.effects.spawnPopup(
                new THREE.Vector3(u.root.position.x, u.root.position.y + 2.5 * u.scale, u.root.position.z),
                '💫 眩晕!',
                'popup-stun'
              );
            }
          }
        });
      }
    }

    /** 💣 Blue Heavy Siege Cannonball: huge armor-piercing blast & wall demolition! */
    _triggerCannonBlast(impactPos) {
      Audio.playTntExplosion();
      this.effects.spawnTntExplosion(impactPos);
      this.effects.spawnPopup(new THREE.Vector3(impactPos.x, impactPos.y + 2.8, impactPos.z), '💣 攻城巨炮轰击！', 'popup-tnt');
      this.shakeIntensity = Math.max(this.shakeIntensity, 1.05);

      const mult = this._getSkillMult();
      const radius = 4.6 + (Store.data.upgrades.skillPower || 0) * 0.3;

      this.redUnits.forEach((u) => {
        if (!u.alive) return;
        const dist = Math.hypot(u.root.position.x - impactPos.x, u.root.position.y + 0.9 - impactPos.y);
        if (dist <= radius) {
          const dmg = Math.round(165 * mult * (1 - (dist / radius) * 0.3));
          this._damageUnit(u, dmg, false, u.root.position.x >= impactPos.x ? 1 : -1, '💣 -' + dmg, true);
        }
      });

      this.blocks.forEach((blk) => {
        if (blk.destroyed || !blk.destructible) return;
        if (Math.hypot(blk.x - impactPos.x, blk.y + blk.h / 2 - impactPos.y) <= radius + Math.max(blk.w, blk.h) * 0.5) {
          this._damageBlock(blk, 280 * mult);
        }
      });
      this._igniteNearbyTnt(impactPos, radius);
    }

    /** ☄️ Blue Meteor Shower: initial crater blast + spawns 2 extra sky meteors streaking down! */
    _triggerMeteorShower(impactPos) {
      this._triggerSingleMeteorImpact(impactPos);
      this.effects.spawnPopup(new THREE.Vector3(impactPos.x, impactPos.y + 3.4, impactPos.z), '☄️ 陨石天降！', 'popup-tnt');
      this.skyFlashTimer = 0.25;
      this.skyFlashColor = 0xffc699;

      // Spawn 2 blazing sky meteors flanking the target point!
      [-2.6, 2.6].forEach((ox, idx) => {
        this._spawnProjectile({
          team: 'blue',
          type: 'meteor_sky',
          origin: new THREE.Vector3(impactPos.x + ox - 5.5, impactPos.y + 18 + idx * 4.5, 0),
          vx: 11.5,
          vy: -24.5,
          vz: 0,
          shooter: null,
          tier: 10
        });
      });
    }

    _triggerSingleMeteorImpact(impactPos) {
      Audio.playTntExplosion();
      this.effects.spawnMeteorStrike(impactPos);
      this.shakeIntensity = Math.max(this.shakeIntensity, 0.95);

      const mult = this._getSkillMult();
      const radius = 4.5 + (Store.data.upgrades.skillPower || 0) * 0.35;

      this.redUnits.forEach((u) => {
        if (!u.alive) return;
        const dist = Math.hypot(u.root.position.x - impactPos.x, u.root.position.y + 0.9 - impactPos.y);
        if (dist <= radius) {
          const dmg = Math.round(120 * mult * (1 - (dist / radius) * 0.3));
          this._damageUnit(u, dmg, false, u.root.position.x >= impactPos.x ? 1 : -1, '☄️ -' + dmg, true);
        }
      });

      this.blocks.forEach((blk) => {
        if (blk.destroyed || !blk.destructible) return;
        if (Math.hypot(blk.x - impactPos.x, blk.y + blk.h / 2 - impactPos.y) <= radius + Math.max(blk.w, blk.h) * 0.5) {
          this._damageBlock(blk, 220 * mult);
        }
      });
      this._igniteNearbyTnt(impactPos, radius);
    }

    /** 🐉 Blue Dragon Lance: slices straight through enemies, balloons & shields with massive piercing damage! */
    _handleDragonPierceUnit(p, unit, isHeadshot, isBalloonPop) {
      const mult = this._getSkillMult();
      const dmg = Math.round((isBalloonPop ? 320 : isHeadshot ? 265 : 185) * mult);
      Audio.playHitEnemy(true);
      this.effects.spawnDragonPierce(p.pos.clone());
      this.shakeIntensity = Math.max(this.shakeIntensity, 0.65);
      this._damageUnit(
        unit,
        dmg,
        true,
        1,
        (isHeadshot || isBalloonPop ? '🐉 神龙爆穿! -' : '🐉 贯通! -') + dmg,
        true
      );
    }

    _triggerFireExplosion(center, team) {
      Audio.playFireExplosion();
      this.effects.spawnFireExplosion(center);
      this.shakeIntensity = Math.max(this.shakeIntensity, 0.58);

      const radius = team === 'blue' ? 3.8 : 3.4;
      const mult =
        team === 'blue'
          ? 1 + (Store.data.upgrades.damage || 0) * 0.22
          : Math.min(1.55, 0.48 + this.currentLevelIndex * 0.045);
      const targets = team === 'blue' ? this.redUnits : this.blueUnits;
      const baseFireBlast = team === 'blue' ? 58 : 26;

      targets.forEach((u) => {
        if (!u.alive) return;
        const dist = Math.hypot(u.root.position.x - center.x, u.root.position.y + 0.9 - center.y);
        if (dist <= radius) {
          const dmg = Math.round(baseFireBlast * mult * (1 - (dist / radius) * 0.4));
          this._damageUnit(u, dmg, false, team === 'blue' ? 1 : -1, '🔥 -' + dmg, team === 'blue');
        }
      });

      this.blocks.forEach((blk) => {
        if (blk.destroyed || !blk.destructible) return;
        if (Math.hypot(blk.x - center.x, blk.y + blk.h / 2 - center.y) <= radius + Math.max(blk.w, blk.h) * 0.5) {
          this._damageBlock(blk, (team === 'blue' ? 95 : 55) * mult);
        }
      });
      this._igniteNearbyTnt(center, radius);
    }

    _triggerThorStrike(impactPos) {
      Audio.playThorThunder();
      this.effects.spawnThorLightning(impactPos);
      this.effects.spawnPopup(new THREE.Vector3(impactPos.x, impactPos.y + 3.2, impactPos.z), '⚡ 雷神重击！', 'popup-thor');

      this.shakeIntensity = 1.15;
      this.skyFlashTimer = 0.24;
      this.skyFlashColor = 0xd9fbff;

      const mult = this._getSkillMult();
      const radius = 5.6 + (Store.data.upgrades.skillPower || 0) * 0.35;

      this.redUnits.forEach((u) => {
        if (!u.alive) return;
        const dist = Math.hypot(u.root.position.x - impactPos.x, u.root.position.y + 0.9 - impactPos.y);
        if (dist <= radius) {
          const dmg = Math.round(135 * mult * (1 - (dist / radius) * 0.3));
          this._damageUnit(u, dmg, false, u.root.position.x >= impactPos.x ? 1 : -1, '⚡ -' + dmg, true);
          if (u.alive) {
            u.stunTurns = 1;
            u.stunStars.visible = true;
            this.effects.spawnPopup(new THREE.Vector3(u.root.position.x, u.root.position.y + 2.5 * u.scale, u.root.position.z), '💫 眩晕!', 'popup-stun');
          }
        }
      });

      this.blocks.forEach((blk) => {
        if (blk.destroyed || !blk.destructible) return;
        if (Math.hypot(blk.x - impactPos.x, blk.y + blk.h / 2 - impactPos.y) <= radius + Math.max(blk.w, blk.h) * 0.5) {
          this._damageBlock(blk, 195 * mult);
        }
      });
      this._igniteNearbyTnt(impactPos, radius);

      const thor = this._getAliveHero('thor');
      if (thor && thor.hammerMesh) thor.hammerMesh.visible = true;
    }

    _triggerFrostBlast(impactPos) {
      Audio.playFrostFreeze();
      this.effects.spawnFrostExplosion(impactPos);
      this.effects.spawnPopup(new THREE.Vector3(impactPos.x, impactPos.y + 3.0, impactPos.z), '❄️ 极寒冰封！', 'popup-frost');

      this.shakeIntensity = 0.72;
      this.skyFlashTimer = 0.2;
      this.skyFlashColor = 0xc8fbff;

      const mult = this._getSkillMult();
      const radius = 5.8 + (Store.data.upgrades.skillPower || 0) * 0.35;

      this.redUnits.forEach((u) => {
        if (!u.alive) return;
        const dist = Math.hypot(u.root.position.x - impactPos.x, u.root.position.y + 0.9 - impactPos.y);
        if (dist <= radius) {
          const dmg = Math.round(95 * mult * (1 - (dist / radius) * 0.28));
          this._damageUnit(u, dmg, false, 1, '❄️ -' + dmg, true);
          if (u.alive) {
            u.frozenTurns = u.role === 'boss' ? 1 : 2;
            if (u.iceCube) u.iceCube.visible = true;
            this.effects.spawnPopup(new THREE.Vector3(u.root.position.x, u.root.position.y + 2.5 * u.scale, u.root.position.z), '🧊 冰冻!', 'popup-frost');
          }
        }
      });

      this.blocks.forEach((blk) => {
        if (blk.destroyed || !blk.destructible) return;
        if (Math.hypot(blk.x - impactPos.x, blk.y + blk.h / 2 - impactPos.y) <= radius) {
          this._damageBlock(blk, 95 * mult);
        }
      });
    }

    _triggerFireworkBlast(impactPos) {
      Audio.playFireworkBurst();
      this.effects.spawnFireworkBurst(impactPos);
      this.effects.spawnPopup(new THREE.Vector3(impactPos.x, impactPos.y + 3.3, impactPos.z), '🎆 漫天烟花爆破！', 'popup-firework');

      this.shakeIntensity = 1.1;
      this.skyFlashTimer = 0.22;
      this.skyFlashColor = 0xffe5fa;

      const mult = this._getSkillMult();
      const radius = 6.8 + (Store.data.upgrades.skillPower || 0) * 0.4;

      this.redUnits.forEach((u) => {
        if (!u.alive) return;
        const dist = Math.hypot(u.root.position.x - impactPos.x, u.root.position.y + 0.9 - impactPos.y);
        if (dist <= radius) {
          const dmg = Math.round(155 * mult * (1 - (dist / radius) * 0.3));
          this._damageUnit(u, dmg, false, u.root.position.x >= impactPos.x ? 1 : -1, '🎆 -' + dmg, true);
        }
      });

      this.blocks.forEach((blk) => {
        if (blk.destroyed || !blk.destructible) return;
        if (Math.hypot(blk.x - impactPos.x, blk.y + blk.h / 2 - impactPos.y) <= radius + Math.max(blk.w, blk.h) * 0.5) {
          this._damageBlock(blk, 220 * mult);
        }
      });
      this._igniteNearbyTnt(impactPos, radius);
    }

    _damageBlock(block, dmg) {
      if (block.destroyed || !block.destructible) return;
      block.hp -= dmg;
      block.flashTimer = 0.18;
      if (block.hp <= 0) {
        block.destroyed = true;
        Audio.playBlockBreak();
        this.effects.spawnBlockShatter(block);
        this.shakeIntensity = Math.max(this.shakeIntensity, 0.45);
        if (this.levelGroup) {
          this.levelGroup.remove(block.group);
          Models.disposeObject3D(block.group);
        }
        this._checkUnsupportedUnits();
      }
    }

    _checkUnsupportedUnits() {
      const allUnits = this.blueUnits.concat(this.redUnits);
      allUnits.forEach((u) => {
        if (!u.alive || u.role === 'balloon' || u.onShip) return;
        const supportY = this._getSupportYAt(u.root.position.x, u.root.position.y + 0.25);
        if (u.root.position.y > supportY + 0.12) u.falling = true;
      });
    }

    _getSupportYAt(x, currentY) {
      let bestY = -10;
      [this.currentLevelData.blueIsland, this.currentLevelData.redIsland].forEach((isl) => {
        if (Math.abs(x - isl.x) <= isl.rx * 0.96 && isl.y <= currentY) bestY = Math.max(bestY, isl.y);
      });
      this.blocks.forEach((blk) => {
        if (!blk.destroyed && x >= blk.minX - 0.22 && x <= blk.maxX + 0.22 && blk.maxY <= currentY) {
          bestY = Math.max(bestY, blk.maxY);
        }
      });
      return bestY;
    }

    _damageUnit(unit, dmg, isHeadshot, knockDir, customLabel, armorPierce) {
      if (!unit.alive) return;
      let effectiveDmg = dmg;
      let blockedByArmor = false;
      if (unit.defense && unit.defense > 0) {
        const effDef = armorPierce ? unit.defense * 0.5 : unit.defense;
        effectiveDmg = Math.max(8, Math.round(dmg * (1 - effDef)));
        blockedByArmor = !armorPierce && unit.defense >= 0.22;
      }

      unit.hp = Math.max(0, unit.hp - effectiveDmg);
      unit.flashTimer = 0.22;

      const ratio = unit.hp / unit.maxHp;
      unit.hpBar.group.visible = unit.hp > 0 && (unit.role === 'boss' || unit.role === 'captain' || unit.hp < unit.maxHp);
      unit.hpBar.fill.scale.x = Math.max(0.01, ratio);
      unit.hpBar.fill.position.x = -unit.hpBar.maxWidth * 0.5 * (1 - ratio);
      unit.hpBar.fillMat.color.setHex(ratio > 0.5 ? 0x4be358 : ratio > 0.25 ? 0xffc82c : 0xff4554);

      const headWorld = new THREE.Vector3(unit.root.position.x, unit.root.position.y + 2.0 * unit.scale, unit.root.position.z);

      if (customLabel) {
        const displayLabel = effectiveDmg !== dmg ? customLabel.replace('-' + dmg, '-' + effectiveDmg) : customLabel;
        this.effects.spawnPopup(headWorld, displayLabel, isHeadshot ? 'popup-headshot' : 'popup-dmg');
      } else if (isHeadshot) {
        this.effects.spawnHeadshotBurst(headWorld);
        this.effects.spawnPopup(headWorld, 'HEADSHOT! ⭐ -' + effectiveDmg, 'popup-headshot');
      } else {
        const prefix = blockedByArmor ? '🛡️ -' : '-';
        this.effects.spawnPopup(headWorld, prefix + effectiveDmg, unit.team === 'red' ? 'popup-dmg' : 'popup-blue-dmg');
      }

      if (unit.hp <= 0) this._defeatUnit(unit, knockDir, isHeadshot);
      this._notifyUI();
    }

    _defeatUnit(unit, knockDir, isHeadshot) {
      unit.alive = false;
      unit.hpBar.group.visible = false;
      unit.stunStars.visible = false;
      if (unit.iceCube) unit.iceCube.visible = false;

      const isEnemy = unit.team === 'red';
      const pos = unit.root.position.clone().add(new THREE.Vector3(0, 1.0 * unit.scale, 0));
      this.effects.spawnCartoonDefeat(pos, isEnemy);

      if (unit.role === 'balloon' && unit.balloonGroup) {
        unit.balloonGroup.visible = false;
        this.effects.spawnBalloonPop(pos.clone().add(new THREE.Vector3(0, 2.5, 0)));
      }

      unit.defeatedAnim = {
        vx: (knockDir || (isEnemy ? 1 : -1)) * (isHeadshot ? 9.5 : 6.5),
        vy: isHeadshot ? 11.0 : 8.2,
        vz: (Math.random() - 0.5) * 4.0,
        spinX: (Math.random() - 0.5) * 14,
        spinZ: -(knockDir || 1) * 12,
        age: 0
      };

      if (isEnemy) {
        // Modest battle points (math quiz is the big primary way to earn ⭐ Points!)
        const ptBonus = unit.role === 'boss' ? 30 : unit.role === 'captain' ? 12 : 5;
        Store.addPoints(ptBonus, '⚔️ 击倒敌军');
        this.levelPointsEarned += ptBonus;
        Audio.playCoin();

        this.effects.spawnPopup(
          new THREE.Vector3(unit.root.position.x, unit.root.position.y + 2.7 * unit.scale, unit.root.position.z),
          '+' + ptBonus + ' ⭐',
          'popup-coin'
        );

        this.volleyKills++;
        if (this.volleyKills >= 2) {
          const comboBonus = this.volleyKills === 2 ? 10 : this.volleyKills === 3 ? 20 : 30;
          const comboText =
            this.volleyKills === 2
              ? '🔥 双杀 DOUBLE! +' + comboBonus + '⭐'
              : this.volleyKills === 3
              ? '⚡ 三连击 TRIPLE! +' + comboBonus + '⭐'
              : '🌟 超级清场 MEGA! +' + comboBonus + '⭐';
          Store.addPoints(comboBonus, '🔥 战斗连击奖励');
          this.levelPointsEarned += comboBonus;
          Audio.playCombo(this.volleyKills);
          this.effects.spawnPopup(
            new THREE.Vector3(unit.root.position.x, unit.root.position.y + 3.8 * unit.scale, unit.root.position.z),
            comboText,
            'popup-combo'
          );
        }

        const remainingRed = this.redUnits.filter((u) => u.alive).length;
        if (remainingRed === 0) {
          this.slowMoTimer = 1.15;
          this.slowMoFocus = unit.root.position.clone();
          this.shakeIntensity = Math.max(this.shakeIntensity, 0.72);
        }
      }
    }

    _removeProjectile(index) {
      const p = this.projectiles[index];
      if (!p) return;
      p.alive = false;
      this.scene.remove(p.mesh);
      Models.disposeObject3D(p.mesh);
      this.projectiles.splice(index, 1);
    }

    _checkEndConditions() {
      const aliveRed = this.redUnits.filter((u) => u.alive).length;
      const aliveBlue = this.blueUnits.filter((u) => u.alive).length;

      if (aliveRed === 0) {
        this.state = 'VICTORY';
        const surviveRatio = aliveBlue / Math.max(1, this.initialBlueCount);
        const stars = surviveRatio >= 0.8 ? 3 : surviveRatio >= 0.5 ? 2 : 1;
        const lvlId = this.currentLevelData.id;
        Store.data.stars[lvlId] = Math.max(Store.data.stars[lvlId] || 0, stars);

        const victoryPts = Math.round((this.currentLevelData.reward || 100) * 0.35);
        Store.addPoints(victoryPts, '🏆 通关第 ' + lvlId + ' 关');
        this.levelPointsEarned += victoryPts;

        if (this.currentLevelIndex + 1 > Store.data.unlockedLevel) {
          Store.data.unlockedLevel = Math.min(Levels.length - 1, this.currentLevelIndex + 1);
        }
        Store.save();
        Audio.playVictory();
        this._notifyUI();
        if (this.ui.onLevelEnd) {
          this.ui.onLevelEnd({
            victory: true,
            stars,
            level: this.currentLevelData,
            totalPointsEarned: this.levelPointsEarned,
            isFinalLevel: this.currentLevelIndex === Levels.length - 1
          });
        }
        return true;
      }

      if (aliveBlue === 0) {
        this.state = 'DEFEAT';
        Audio.playDefeat();
        this._notifyUI();
        if (this.ui.onLevelEnd) {
          this.ui.onLevelEnd({
            victory: false,
            stars: 0,
            level: this.currentLevelData,
            totalPointsEarned: this.levelPointsEarned
          });
        }
        return true;
      }

      return false;
    }

    _advanceToPlayerTurn() {
      if (this._checkEndConditions()) return;
      if (this.cooldowns.fire > 0) this.cooldowns.fire--;
      if (this.cooldowns.cannon > 0) this.cooldowns.cannon--;
      if (this.cooldowns.thor > 0) this.cooldowns.thor--;
      if (this.cooldowns.meteor > 0) this.cooldowns.meteor--;
      if (this.cooldowns.frost > 0) this.cooldowns.frost--;
      if (this.cooldowns.dragon > 0) this.cooldowns.dragon--;
      if (this.cooldowns.firework > 0) this.cooldowns.firework--;
      this.state = 'PLAYER_AIM';
      this._updateHeroHighlights();
      this._notifyUI();
    }

    // =========================================================================
    // ANIMATION & MAIN LOOP
    // =========================================================================
    _updateUnitsAndWorld(dt) {
      this.clockTime += dt;

      if (this.ocean && !this.currentBiome.isDesert) {
        const surf = this.ocean.userData.surface;
        if (surf) {
          const pos = surf.geometry.attributes.position;
          const baseY = surf.userData.baseY;
          for (let i = 0; i < pos.count; i++) {
            const x = pos.getX(i);
            const z = pos.getZ(i);
            pos.setY(i, baseY[i] + Math.sin(this.clockTime * 1.8 + x * 0.16 + z * 0.2) * 0.14);
          }
          pos.needsUpdate = true;
        }
        const streaks = this.ocean.userData.streaks || [];
        for (let i = 0; i < streaks.length; i++) {
          const st = streaks[i];
          st.position.z = st.userData.baseZ + Math.sin(this.clockTime * 0.9 + st.userData.phase) * 0.8;
        }
      }

      const cloudWind = this.windAccel !== 0 ? Math.sign(this.windAccel) * 0.5 : 0.35;
      for (let i = 0; i < this.clouds.length; i++) {
        const c = this.clouds[i];
        c.position.z += (c.userData.driftSpeed + cloudWind * 0.4) * dt;
        if (c.position.z > 32) c.position.z = -32;
        if (c.position.z < -32) c.position.z = 32;
      }

      for (let i = 0; i < this.flags.length; i++) {
        const f = this.flags[i];
        f.clothPivot.rotation.y = Math.sin(this.clockTime * 4.4 + f.phase) * 0.26;
      }

      for (let i = 0; i < this.ships.length; i++) {
        const sh = this.ships[i];
        sh.group.position.y = Math.sin(this.clockTime * 2.2 + sh.phase) * 0.14;
        sh.group.rotation.z = Math.sin(this.clockTime * 1.8 + sh.phase) * 0.04;
      }

      // Gently breathing shoreline foam rings
      for (let i = 0; i < this.islandFoams.length; i++) {
        const fm = this.islandFoams[i];
        const pulse = 1.0 + Math.sin(this.clockTime * 2.1 + i * 1.3) * 0.035;
        fm.scale.set(pulse, 1, pulse);
      }

      // Floating Arctic icebergs
      for (let i = 0; i < this.icebergs.length; i++) {
        const ib = this.icebergs[i];
        ib.position.y = Math.sin(this.clockTime * 1.4 + ib.userData.phase) * 0.12;
        ib.rotation.y += dt * 0.06;
      }

      // Circling meadow seagulls
      for (let i = 0; i < this.seagulls.length; i++) {
        const g = this.seagulls[i];
        g.angle += g.speed * dt;
        const nx = g.cx + Math.cos(g.angle) * g.radius;
        const nz = g.cz + Math.sin(g.angle) * g.radius;
        g.group.position.set(nx, g.y + Math.sin(this.clockTime * 2 + g.flapPhase) * 0.35, nz);
        g.group.rotation.y = -g.angle;
        const flap = Math.sin(this.clockTime * 7.5 + g.flapPhase) * 0.42;
        g.leftPivot.rotation.z = flap;
        g.rightPivot.rotation.z = -flap;
      }

      // Ambient Snow / Volcano / Desert atmospheric particles
      this.ambientTimer += dt;
      if (this.ambientTimer >= 0.18) {
        this.ambientTimer = 0;
        if (this.currentBiomeKey === 'snow' || this.currentBiomeKey === 'volcano' || this.currentBiomeKey === 'desert') {
          this.effects.spawnAmbientBiomeParticle(this.currentBiomeKey);
        }
      }

      for (let i = 0; i < this.tntBarrels.length; i++) {
        const b = this.tntBarrels[i];
        if (b.exploded) continue;
        const s = 0.85 + Math.sin(this.clockTime * 16 + i) * 0.3;
        b.spark.scale.setScalar(s);
        b.spark.rotation.y += dt * 8;
      }

      for (let i = 0; i < this.blocks.length; i++) {
        const blk = this.blocks[i];
        if (blk.destroyed || !blk.destructible) continue;
        if (blk.flashTimer > 0) {
          blk.flashTimer -= dt;
          blk.mainMat.emissive.setHex(blk.flashTimer > 0 ? 0xff7733 : 0x000000);
        } else {
          const dmgRatio = 1 - blk.hp / blk.maxHp;
          blk.mainMat.color.setRGB(0.95 - dmgRatio * 0.32, 0.92 - dmgRatio * 0.36, 0.88 - dmgRatio * 0.35);
          // Slight splintered wobble/tilt when heavily damaged!
          blk.group.rotation.z = dmgRatio > 0.45 ? (blk.x > 0 ? -0.05 : 0.05) * dmgRatio : 0;
        }
      }

      const allUnits = this.blueUnits.concat(this.redUnits);
      for (let i = 0; i < allUnits.length; i++) {
        const u = allUnits[i];
        if (u.alive) {
          if (u.role === 'balloon') {
            u.root.position.y = u.baseY + Math.sin(this.clockTime * 1.8 + u.idlePhase) * 0.45;
            u.visual.rotation.z = Math.sin(this.clockTime * 1.3 + u.idlePhase) * 0.05;
          } else if (u.onShip) {
            u.root.position.y = u.baseY + Math.sin(this.clockTime * 2.2) * 0.14;
          } else if (u.frozenTurns <= 0) {
            const bounce = Math.sin(this.clockTime * 3.4 + u.idlePhase) * 0.03;
            u.visual.position.y = Math.max(0, bounce);
          }

          if (u.capeMesh) u.capeMesh.rotation.z = -0.22 + Math.sin(this.clockTime * 5.2) * 0.11;
          if (u.aimPivot && u.aimPivot.userData && u.aimPivot.userData.heroOrb) {
            u.aimPivot.userData.heroOrb.rotation.y += dt * 3.8;
            u.aimPivot.userData.heroOrb.rotation.x += dt * 2.2;
          }
          if (u.auraRing && u.auraRing.visible) {
            u.auraRing.scale.setScalar(1 + Math.sin(this.clockTime * 6) * 0.12);
            u.auraRing.rotation.z += dt * 1.8;
          }
          if (u.stunStars.visible) u.stunStars.rotation.y += dt * 4.5;
          if (u.flashTimer > 0) {
            u.flashTimer -= dt;
            u.armorMat.emissive.setHex(u.flashTimer > 0 ? 0xffffff : 0x000000);
            u.armorMat.emissiveIntensity = u.flashTimer > 0 ? 0.65 : 0;
          }
          if (u.recoilTimer > 0) {
            u.recoilTimer -= dt;
            u.aimPivot.position.x = 0.08 - Math.sin(Math.max(0, u.recoilTimer) * 12) * 0.12;
          } else {
            u.aimPivot.position.x = 0.08;
          }

          if (u.falling) {
            u.vy -= GRAVITY * dt;
            u.root.position.y += u.vy * dt;
            const groundY = this._getSupportYAt(u.root.position.x, u.root.position.y + 0.3);
            if (u.root.position.y <= groundY) {
              u.root.position.y = groundY;
              const impactSpeed = Math.abs(u.vy);
              u.vy = 0;
              u.falling = false;
              if (impactSpeed > 9.5) this._damageUnit(u, 20, false, 0, '跌落 -20');
            } else if (u.root.position.y <= 0.1) {
              if (!this.currentBiome.isDesert) this.effects.spawnWaterSplash(u.root.position);
              this._damageUnit(u, 999, false, 0, '💦 落水!');
            }
          }
        } else if (u.defeatedAnim) {
          const a = u.defeatedAnim;
          a.age += dt;
          a.vy -= GRAVITY * dt;
          u.root.position.x += a.vx * dt;
          u.root.position.y += a.vy * dt;
          u.root.position.z += a.vz * dt;
          u.visual.rotation.x += a.spinX * dt;
          u.visual.rotation.z += a.spinZ * dt;
          if (a.age > 0.75) {
            const shrink = Math.max(0, 1 - (a.age - 0.75) * 2.6);
            u.root.scale.setScalar(shrink);
            if (shrink <= 0.01) {
              u.root.visible = false;
              u.defeatedAnim = null;
            }
          }
        }
      }
    }

    _updateCamera(realDt) {
      if (!this.currentLevelData) return;

      const aspect = (this.canvas.clientWidth || window.innerWidth) / Math.max(1, this.canvas.clientHeight || window.innerHeight);
      const isPortrait = aspect < 1.05;
      const portraitFactor = isPortrait ? Math.min(1.65, 1.05 / Math.max(0.45, aspect)) : 1.0;

      const desiredFov = isPortrait ? 56 : 46;
      if (Math.abs(this.camera.fov - desiredFov) > 0.2) {
        this.camera.fov = desiredFov;
        this.camera.updateProjectionMatrix();
      }

      const blueIsl = this.currentLevelData.blueIsland;
      const redIsl = this.currentLevelData.redIsland;
      const blueX = blueIsl.x;
      const blueY = blueIsl.y;
      const redX = redIsl.x;
      const redY = redIsl.y;
      const midY = (blueY + redY) * 0.5;

      if (this.introTimer > 0) this.introTimer = Math.max(0, this.introTimer - realDt);

      // Calibrated behind-blue-archers framing (orbit = 0) & full side-profile framing (orbit = 1)
      const behindBluePosX = blueX - (isPortrait ? 19.5 : 17.2);
      const behindBluePosY = blueY + (isPortrait ? 13.6 : 12.2);
      const behindBluePosZ = isPortrait ? 2.4 : 7.6;
      const behindBlueLookX = isPortrait ? 0.2 : 1.6;
      const behindBlueLookY = midY + (isPortrait ? 1.8 : 1.5);
      const behindBlueLookZ = isPortrait ? -1.1 : -0.6;

      const baseZ = this._getBaseCameraZ();
      const sidePosX = 0.2;
      const sidePosY = midY + (isPortrait ? 8.2 : 7.2);
      const sidePosZ = baseZ;
      const sideLookX = 0.6;
      const sideLookY = midY + 2.4;
      const sideLookZ = 0;

      // Helper to compute player's unlocked free-orbit camera pose at any orbit/pan/pitch/zoom!
      const computeFreeView = (orbitVal) => {
        const o = Math.max(-0.25, Math.min(1.05, orbitVal));
        const arcZ = o > 0 ? Math.sin(Math.min(1, o) * Math.PI) * (isPortrait ? 18.0 : 5.5) : 0;
        const px = behindBluePosX + (sidePosX - behindBluePosX) * o + this.camPanX;
        const py = Math.max(4.4, behindBluePosY + (sidePosY - behindBluePosY) * o + this.camPitchOffset);
        const pz = behindBluePosZ + (sidePosZ - behindBluePosZ) * o + arcZ;

        const lx = behindBlueLookX + (sideLookX - behindBlueLookX) * o + this.camPanX;
        const ly = behindBlueLookY + (sideLookY - behindBlueLookY) * o;
        const lz = behindBlueLookZ + (sideLookZ - behindBlueLookZ) * o;

        // Apply smooth zoom around look target
        const zScale = this.camZoom;
        return {
          pos: new THREE.Vector3(lx + (px - lx) * zScale, Math.max(3.8, ly + (py - ly) * zScale), lz + (pz - lz) * zScale),
          look: new THREE.Vector3(lx, ly, lz)
        };
      };

      const userView = computeFreeView(this.camOrbit);

      const redClosePosX = redX - (isPortrait ? 11.2 * portraitFactor * 0.78 : 8.8);
      const redClosePosY = redY + 6.2;
      const redClosePosZ = isPortrait ? 10.4 * portraitFactor * 0.82 : 9.8;
      const redCloseLookX = redX + 0.5;
      const redCloseLookY = redY + 3.8;

      let lerpSpeed = 4.8;

      if (this.slowMoTimer > 0 && this.slowMoFocus) {
        this.camTargetPos.set(this.slowMoFocus.x - 6.2, Math.max(5.2, this.slowMoFocus.y + 3.2), 7.8 * portraitFactor);
        this.camTargetLook.set(this.slowMoFocus.x, this.slowMoFocus.y + 1.0, 0);
        lerpSpeed = 6.5;
      } else if (this.state === 'PREP') {
        if (this.scoutingEnemy) {
          this.camTargetPos.set(redClosePosX, redClosePosY, redClosePosZ);
          this.camTargetLook.set(redCloseLookX, redCloseLookY, 0);
        } else {
          // Close-up showcase on Blue Castle (also responds smoothly to free orbit & zoom!)
          const prepBasePos = isPortrait
            ? new THREE.Vector3(blueX + 6.5, blueY + 7.8, 17.2)
            : new THREE.Vector3(blueX + 6.5, blueY + 7.2, 16.4);
          const prepBaseLook = isPortrait
            ? new THREE.Vector3(blueX - 0.2, blueY - 0.4, 0)
            : new THREE.Vector3(blueX - 0.2, blueY + 1.5, 0);
          if (Math.abs(this.camOrbit) > 0.04 || Math.abs(this.camPanX) > 0.2 || Math.abs(this.camZoom - 1) > 0.04) {
            this.camTargetPos.copy(userView.pos);
            this.camTargetLook.copy(userView.look);
          } else {
            this.camTargetPos.copy(prepBasePos);
            this.camTargetLook.copy(prepBaseLook);
          }
        }
        lerpSpeed = 4.6;
      } else if (this.camOrbit >= 0.72) {
        // Wide / Side-Profile unlocked view: stays stable on full battlefield while allowing custom pan & zoom!
        if ((this.state === 'PLAYER_FIRING' || this.state === 'ENEMY_FIRING') && this.projectiles.length > 0 && Math.abs(this.camPanX) < 0.5) {
          let sumX = 0,
            sumY = 0;
          for (let i = 0; i < this.projectiles.length; i++) {
            sumX += this.projectiles[i].pos.x;
            sumY += this.projectiles[i].pos.y;
          }
          const avgX = Math.max(-8, Math.min(10, sumX / this.projectiles.length));
          const avgY = Math.max(3.5, Math.min(14, sumY / this.projectiles.length));
          this.camTargetPos.set(
            userView.pos.x + avgX * 0.35,
            userView.pos.y + (avgY - 5) * 0.14,
            userView.pos.z * 0.92
          );
          this.camTargetLook.set(userView.look.x + avgX * 0.5, Math.max(3.8, avgY * 0.45), 0);
        } else {
          this.camTargetPos.copy(userView.pos);
          this.camTargetLook.copy(userView.look);
        }
        lerpSpeed = 5.2;
      } else {
        if (this.state === 'TITLE') {
          this.camTargetPos.copy(userView.pos);
          this.camTargetLook.copy(userView.look);
        } else if (this.state === 'VICTORY') {
          this.camTargetPos.set(redClosePosX, redClosePosY, redClosePosZ);
          this.camTargetLook.set(redCloseLookX, redCloseLookY, 0);
        } else if (this.state === 'DEFEAT') {
          this.camTargetPos.copy(userView.pos);
          this.camTargetLook.set(blueX + 1.0, blueY + 3.6, 0);
        } else if (this.state === 'PLAYER_AIM') {
          if (this.introTimer > 0 || this.scoutingEnemy) {
            this.camTargetPos.set(redClosePosX, redClosePosY, redClosePosZ);
            this.camTargetLook.set(redCloseLookX, redCloseLookY, 0);
            lerpSpeed = 4.4;
          } else if (this.isDragging) {
            // Subtle tactical side-peek (+0.16 orbit) when aiming from default dead-behind view so depth reads clearer!
            const aimOrbit = this.camOrbit < 0.18 ? this.camOrbit + 0.16 : this.camOrbit;
            const dragView = computeFreeView(aimOrbit);
            this.camTargetPos.copy(dragView.pos);
            this.camTargetLook.copy(dragView.look);
            lerpSpeed = 5.2;
          } else {
            this.camTargetPos.copy(userView.pos);
            this.camTargetLook.copy(userView.look);
            lerpSpeed = 5.0;
          }
        } else if (this.state === 'PLAYER_FIRING') {
          if (this.projectiles.length > 0) {
            let sumX = 0,
              sumY = 0;
            for (let i = 0; i < this.projectiles.length; i++) {
              sumX += this.projectiles[i].pos.x;
              sumY += this.projectiles[i].pos.y;
            }
            const avgX = sumX / this.projectiles.length;
            const avgY = sumY / this.projectiles.length;
            const rawProg = (avgX - blueX) / Math.max(8, redX - blueX);
            const t = Math.max(0, Math.min(1, rawProg * 1.4));
            const ease = t * t * (3 - 2 * t);
            const endY = Math.max(redClosePosY, Math.min(redY + 8.4, avgY * 0.35 + redY + 3.4));
            this.camTargetPos.set(
              userView.pos.x + (redClosePosX - userView.pos.x) * ease,
              userView.pos.y + (endY - userView.pos.y) * ease,
              userView.pos.z + (redClosePosZ - userView.pos.z) * ease
            );
            this.camTargetLook.set(
              userView.look.x + (redCloseLookX - userView.look.x) * ease,
              userView.look.y + (redCloseLookY - userView.look.y) * ease,
              userView.look.z * (1 - ease)
            );
            lerpSpeed = 6.2;
          } else {
            this.camTargetPos.set(redClosePosX, redClosePosY, redClosePosZ);
            this.camTargetLook.set(redCloseLookX, redCloseLookY, 0);
            lerpSpeed = 5.2;
          }
        } else if (this.state === 'ENEMY_THINKING') {
          this.camTargetPos.set(redClosePosX, redClosePosY, redClosePosZ);
          this.camTargetLook.set(redCloseLookX, redCloseLookY, 0);
          lerpSpeed = 4.8;
        } else if (this.state === 'ENEMY_FIRING') {
          if (this.projectiles.length > 0) {
            let sumX = 0;
            for (let i = 0; i < this.projectiles.length; i++) sumX += this.projectiles[i].pos.x;
            const avgX = sumX / this.projectiles.length;
            const rawProg = (redX - avgX) / Math.max(8, redX - blueX);
            const t = Math.max(0, Math.min(1, rawProg * 1.4));
            const ease = t * t * (3 - 2 * t);
            this.camTargetPos.set(
              redClosePosX + (userView.pos.x - redClosePosX) * ease,
              redClosePosY + (userView.pos.y - redClosePosY) * ease,
              redClosePosZ + (userView.pos.z - redClosePosZ) * ease
            );
            this.camTargetLook.set(
              redCloseLookX + (userView.look.x - redCloseLookX) * ease,
              redCloseLookY + (userView.look.y - redCloseLookY) * ease,
              userView.look.z * ease
            );
            lerpSpeed = 5.8;
          } else {
            this.camTargetPos.copy(userView.pos);
            this.camTargetLook.copy(userView.look);
            lerpSpeed = 5.2;
          }
        }
      }

      const lerpAlpha = 1 - Math.exp(-realDt * lerpSpeed);
      this.camPos.lerp(this.camTargetPos, lerpAlpha);
      this.camLook.lerp(this.camTargetLook, lerpAlpha);

      let sx = 0,
        sy = 0;
      if (this.shakeIntensity > 0.01) {
        sx = (Math.random() - 0.5) * 2 * this.shakeIntensity;
        sy = (Math.random() - 0.5) * 2 * this.shakeIntensity;
        this.shakeIntensity *= Math.exp(-realDt * 8.5);
      } else {
        this.shakeIntensity = 0;
      }

      if (this.skyFlashTimer > 0) {
        this.skyFlashTimer -= realDt;
        this.scene.background.setHex(this.skyFlashTimer > 0.1 ? this.skyFlashColor : this.currentBiome.sky);
        if (this.skyDome) this.skyDome.visible = this.skyFlashTimer <= 0.1;
      } else {
        this.scene.background.setHex(this.currentBiome.sky);
        if (this.skyDome) this.skyDome.visible = true;
      }

      this.camera.position.set(this.camPos.x + sx, this.camPos.y + sy, this.camPos.z);
      this.camera.lookAt(this.camLook);
    }

    _loop(now) {
      this._rafId = requestAnimationFrame(this._loop.bind(this));

      const cw = this.canvas.clientWidth || window.innerWidth;
      const ch = this.canvas.clientHeight || window.innerHeight;
      if (cw !== this._lastW || ch !== this._lastH) this.onResize();

      const rawDt = Math.max(0.001, (now - this.lastFrameTime) / 1000);
      const realDt = Math.min(0.14, rawDt);
      this.lastFrameTime = now;

      let timeScale = 1.0;
      if (this.slowMoTimer > 0) {
        this.slowMoTimer -= realDt;
        timeScale = 0.28;
      }
      const simDt = realDt * timeScale;

      // Keep pulsing trajectory dots alive while player holds aim steady!
      if (this.isDragging && this.aimValid && this.state === 'PLAYER_AIM') {
        this._updateDragVisuals();
      }

      this._updatePendingShots(simDt);
      this._updateProjectiles(simDt);
      this._updateUnitsAndWorld(simDt);
      this.effects.update(simDt);
      this._updateCamera(realDt);

      if (this.state === 'PLAYER_FIRING') {
        this.turnTimer += rawDt;
        if (this.turnTimer > 8.5) {
          this.pendingShots.length = 0;
          while (this.projectiles.length > 0) this._removeProjectile(0);
        }
        if (this.pendingShots.length === 0 && this.projectiles.length === 0 && this.slowMoTimer <= 0) {
          if (!this._settleWait) this._settleWait = 0;
          this._settleWait += realDt;
          if (this._settleWait >= 0.65) {
            this._settleWait = 0;
            if (!this._checkEndConditions()) {
              this.state = 'ENEMY_THINKING';
              this._enemyThinkTimer = 0.65;
              this._notifyUI();
            }
          }
        }
      } else if (this.state === 'ENEMY_THINKING') {
        this._enemyThinkTimer -= realDt;
        if (this._enemyThinkTimer <= 0) this._startEnemyTurn();
      } else if (this.state === 'ENEMY_FIRING') {
        this.turnTimer += rawDt;
        if (this.turnTimer > 8.5) {
          this.pendingShots.length = 0;
          while (this.projectiles.length > 0) this._removeProjectile(0);
        }
        if (this.pendingShots.length === 0 && this.projectiles.length === 0 && this.slowMoTimer <= 0) {
          if (!this._settleWait) this._settleWait = 0;
          this._settleWait += realDt;
          if (this._settleWait >= 0.6) {
            this._settleWait = 0;
            this._advanceToPlayerTurn();
          }
        }
      }

      this.renderer.render(this.scene, this.camera);
    }

    _notifyUI() {
      if (!this.ui.onStateChange) return;
      this.ui.onStateChange({
        state: this.state,
        levelIndex: this.currentLevelIndex,
        levelData: this.currentLevelData,
        biomeName: this.currentBiome ? this.currentBiome.name : '',
        totalLevels: Levels.length,
        unlockedLevel: Store.data.unlockedLevel,
        stars: Object.assign({}, Store.data.stars),
        points: Store.getPoints(),
        mathCorrect: Store.data.mathCorrect || 0,
        mathBestStreak: Store.data.mathBestStreak || 0,
        roster: Store.getRoster().slice(),
        archerCount: Store.countArchers(),
        hasMergeablePair: Store.hasMergeablePair(),
        hasEmptySlot: Store.findEmptySlot() >= 0,
        wind: this.windAccel,
        blueAlive: this.blueUnits.filter((u) => u.alive).length,
        redAlive: this.redUnits.filter((u) => u.alive).length,
        selectedSkill: this.selectedSkill,
        cooldowns: Object.assign({}, this.cooldowns),
        thorUnlocked: !!(this.currentLevelData && this.currentLevelData.thorUnlocked),
        thorAlive: !!this._getAliveHero('thor'),
        meteorUnlocked: !!(this.currentLevelData && this.currentLevelData.id >= 3),
        frostUnlocked: !!(this.currentLevelData && this.currentLevelData.frostUnlocked),
        wizardAlive: !!this._getAliveHero('wizard'),
        dragonUnlocked: !!(this.currentLevelData && this.currentLevelData.id >= 5),
        fireworkUnlocked: !!(this.currentLevelData && this.currentLevelData.fireworkUnlocked),
        upgrades: Object.assign({}, Store.data.upgrades),
        skins: Object.assign({}, Store.data.skins),
        equippedSkins: Object.assign({}, Store.data.equippedSkins),
        pointsLog: Store.data.pointsLog.slice(0, 10),
        cameraMode: this.cameraMode,
        camOrbit: this.camOrbit,
        camZoom: this.camZoom,
        camPanX: this.camPanX,
        scoutingEnemy: this.scoutingEnemy
      });
    }
  }

  global.QiuqiuGame = ArcheryGame;
})(window);
