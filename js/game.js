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
      this.cooldowns = { fire: 0, thor: 0, frost: 0, firework: 0 };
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

      // Camera mode & state
      this.cameraMode = 'original';
      this.scoutingEnemy = false;
      this.introTimer = 0;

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

      this.camera = new THREE.PerspectiveCamera(46, window.innerWidth / window.innerHeight, 0.5, 320);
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
      this.sunLight.shadow.bias = -0.0005;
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

    /** 6 tidy Blue Castle archer slots on the open center stone deck (100% unobstructed!) */
    _getBlueSlotPositions(baseY) {
      return [
        { x: -8.7, y: baseY + 2.2, z: 1.0 },
        { x: -8.7, y: baseY + 2.2, z: 0.0 },
        { x: -8.7, y: baseY + 2.2, z: -1.0 },
        { x: -10.3, y: baseY + 2.2, z: 0.95 },
        { x: -10.3, y: baseY + 2.2, z: 0.0 },
        { x: -10.3, y: baseY + 2.2, z: -0.95 }
      ];
    }

    /** Rebuild Blue Castle units cleanly from persistent 6-slot Roster + Level Heroes (Thor & Wizard) */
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

      // 1. Build stationed archers from persistent 6-slot merge roster!
      for (let i = 0; i < 6; i++) {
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

      // 2. Add unlocked Heroes on their flanking towers (Thor left z=-2.2, Wizard right z=+2.25)
      if (this.currentLevelData.thorUnlocked) {
        const thor = Models.createUnit({ x: -11.2, y: baseY + 4.6, z: -2.2, role: 'thor' }, 'blue');
        thor.hp += armorBonus;
        thor.maxHp += armorBonus;
        this.blueUnitsGroup.add(thor.root);
        this.blueUnits.push(thor);
      }
      if (this.currentLevelData.frostUnlocked) {
        const wiz = Models.createUnit({ x: -10.8, y: baseY + 3.8, z: 2.25, role: 'wizard' }, 'blue');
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

      built.blocks.forEach((bCfg) => {
        const cfg = Object.assign({}, bCfg);
        if (cfg.x < 0) {
          if (hasGoldCastle) cfg.goldSkin = true;
          if (cfg.destructible) cfg.hp = (cfg.hp || 85) + fortifyBonus;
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

      // Build Red Units
      built.redUnits.forEach((uCfg) => {
        const u = Models.createUnit(uCfg, 'red');
        this.levelGroup.add(u.root);
        this.redUnits.push(u);
      });

      this.selectedSkill = 'normal';
      this.cooldowns = { fire: 0, thor: 0, frost: 0, firework: 0 };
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
          this.cooldowns = { fire: 0, thor: 0, frost: 0, firework: 0 };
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
      this.cameraMode = this.cameraMode === 'original' ? 'wide' : 'original';
      this.scoutingEnemy = false;
      this.introTimer = 0;
      this._notifyUI();
      return this.cameraMode;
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

      if (skill === 'fire' && this.cooldowns.fire > 0) return;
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

      if (global.PointerEvent) {
        canvas.addEventListener('pointerdown', (e) => {
          if (e.button !== undefined && e.button !== 0 && e.pointerType === 'mouse') return;
          e.preventDefault();
          startDrag(e.clientX, e.clientY, e.pointerId);
        });

        // Listen on window so dragging down onto HUD / off-screen ALWAYS completes cleanly!
        global.addEventListener(
          'pointermove',
          (e) => {
            if (!this.isDragging || e.pointerId !== this.activePointerId) return;
            e.preventDefault();
            moveDrag(e.clientX, e.clientY, e.pointerId);
          },
          { passive: false }
        );

        global.addEventListener('pointerup', (e) => finishDrag(e.pointerId));
        global.addEventListener('pointercancel', (e) => finishDrag(e.pointerId));
      } else {
        // Fallback for older mobile WebViews without PointerEvent
        canvas.addEventListener(
          'touchstart',
          (e) => {
            if (e.touches.length === 0) return;
            e.preventDefault();
            const t = e.touches[0];
            startDrag(t.clientX, t.clientY, t.identifier);
          },
          { passive: false }
        );
        global.addEventListener(
          'touchmove',
          (e) => {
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
          for (let i = 0; i < e.changedTouches.length; i++) {
            if (e.changedTouches[i].identifier === this.activePointerId) {
              finishDrag(e.changedTouches[i].identifier);
              break;
            }
          }
        });
        global.addEventListener('touchcancel', () => finishDrag(null));
      }

      // Prevent pull-to-refresh / rubber-band scroll on canvas in iOS Safari & WeChat
      canvas.addEventListener('touchmove', (e) => e.preventDefault(), { passive: false });
      global.addEventListener('blur', () => finishDrag(null));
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

      if (shooter) {
        const origin = new THREE.Vector3(
          shooter.root.position.x + 0.5,
          shooter.root.position.y + 1.15 * shooter.scale,
          0
        );
        const dotColor =
          this.selectedSkill === 'thor'
            ? 0x5cf4ff
            : this.selectedSkill === 'frost'
            ? 0x9ef7ff
            : this.selectedSkill === 'fire'
            ? 0xffb347
            : this.selectedSkill === 'firework'
            ? 0xff7ae5
            : 0xffffff;
        this.effects.updateTrajectory(origin, vx, vy, GRAVITY, dotColor, this.windAccel, this.clockTime);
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
          skill: this.selectedSkill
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

      // Normal or Fire arrow volley (Lv.4 Royal Archers shoot 2 arrows each!)
      let shooters = this._getAliveBlueArchers();
      if (shooters.length === 0) {
        const fallback = this.blueUnits.find((u) => u.alive);
        if (fallback) shooters = [fallback];
      }
      if (shooters.length === 0) return;

      this.state = 'PLAYER_FIRING';
      this.turnTimer = 0;

      if (skill === 'fire') {
        this.cooldowns.fire = 2;
        this.selectedSkill = 'normal';
      }

      Audio.playVolleyRelease(shooters.length, skill);

      let shotOrder = 0;
      shooters.forEach((u) => {
        const tierInfo = ArcherTiers[u.tier || 1] || ArcherTiers[1];
        const arrowsToFire = u.role === 'archer' ? tierInfo.arrows : 1;
        for (let k = 0; k < arrowsToFire; k++) {
          const delay = shotOrder * 0.045 + k * 0.06 + Math.random() * 0.02;
          const angleJitter = shotOrder === 0 && k === 0 ? 0 : (Math.random() - 0.5) * 0.07;
          const speedJitter = shotOrder === 0 && k === 0 ? 1 : 0.965 + Math.random() * 0.07;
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
            vz: (Math.random() - 0.5) * 0.32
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

      const errRad = ((this.currentLevelData.aiErrorDeg || 4.0) * Math.PI) / 180;
      const pwrJitter = this.currentLevelData.aiPowerJitter || 0.08;

      Audio.playVolleyRelease(readyShooters.length, 'normal');

      readyShooters.forEach((enemy, idx) => {
        const target = aliveBlue[Math.floor(Math.random() * aliveBlue.length)];
        const sx = enemy.root.position.x - 0.55;
        const sy = enemy.root.position.y + 1.15 * enemy.scale;
        const tx = target.root.position.x;
        const ty = target.root.position.y + 1.05;

        const dx = Math.max(4, sx - tx);
        const dy = ty - sy;

        const baseAngle = ((44 + Math.random() * 14) * Math.PI) / 180;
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
          delay: idx * 0.08 + Math.random() * 0.04,
          team: 'red',
          type: enemy.role === 'boss' ? 'fire' : 'normal',
          shooter: enemy,
          tier: 1,
          vx: -Math.cos(finalAngle) * finalSpeed,
          vy: Math.sin(finalAngle) * finalSpeed,
          vz: (Math.random() - 0.5) * 0.32
        });
      });

      this._notifyUI();
    }

    _spawnProjectile(cfg) {
      const starSkin = !!Store.data.equippedSkins.skin_star_arrows;
      let mesh;
      if (cfg.type === 'thor') mesh = Models.createThorHammerMesh(1.25);
      else if (cfg.type === 'frost') mesh = Models.createFrostShardMesh();
      else if (cfg.type === 'firework') mesh = Models.createFireworkMesh();
      else mesh = Models.createArrowMesh(cfg.team, cfg.type, false, starSkin);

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
        sparkTimer: 0
      };
      this._orientProjectile(proj);
      this.projectiles.push(proj);
    }

    _orientProjectile(proj) {
      if (proj.type === 'thor') {
        proj.mesh.rotation.z -= 0.42;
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

        if (p.type === 'fire' && p.sparkTimer > 0.03) {
          p.sparkTimer = 0;
          this.effects.spawnTrailSpark(p.pos, 0xff8c24, 0.2);
        } else if (p.type === 'thor' && p.sparkTimer > 0.025) {
          p.sparkTimer = 0;
          this.effects.spawnTrailSpark(p.pos, 0x5cf4ff, 0.26);
        } else if (p.type === 'frost' && p.sparkTimer > 0.025) {
          p.sparkTimer = 0;
          this.effects.spawnTrailSpark(p.pos, 0x9ef7ff, 0.24);
        } else if (p.type === 'firework' && p.sparkTimer > 0.02) {
          p.sparkTimer = 0;
          this.effects.spawnTrailSpark(p.pos, Math.random() > 0.5 ? 0xffe43b : 0xff62d4, 0.24);
        } else if (starSkin && p.team === 'blue' && p.type === 'normal' && p.sparkTimer > 0.045) {
          p.sparkTimer = 0;
          this.effects.spawnTrailSpark(p.pos, 0xffe45c, 0.16);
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
              if (p.type === 'thor') this._triggerThorStrike(splashPt);
              else if (p.type === 'frost') this._triggerFrostBlast(splashPt);
              else if (p.type === 'firework') this._triggerFireworkBlast(splashPt);
              else if (!this.currentBiome.isDesert) this.effects.spawnWaterSplash(p.pos);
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
          if (p.type === 'thor') this._triggerThorStrike(p.pos.clone());
          else if (p.type === 'frost') this._triggerFrostBlast(p.pos.clone());
          else if (p.type === 'firework') this._triggerFireworkBlast(p.pos.clone());
          if (idx >= 0) this._removeProjectile(idx);
          return true;
        }
      }

      for (let i = 0; i < targets.length; i++) {
        const u = targets[i];
        if (!u.alive) continue;
        const ux = u.root.position.x;
        const uy = u.root.position.y;
        const sc = u.scale;

        if (u.role === 'balloon') {
          const distBalloon = Math.hypot(p.pos.x - ux, p.pos.y - (uy + 3.55 * sc));
          if (distBalloon <= 1.55 * sc) {
            this._handleUnitHit(p, u, true, true);
            return true;
          }
        }

        const headY = uy + 1.54 * sc;
        const distHead = Math.hypot(p.pos.x - ux, p.pos.y - headY);
        const headRadius = (p.type === 'normal' || p.type === 'fire' ? 0.5 : 0.72) * sc;
        if (distHead <= headRadius) {
          this._handleUnitHit(p, u, true, false);
          return true;
        }

        const dx = Math.abs(p.pos.x - ux);
        const minY = uy + 0.12;
        const maxY = uy + 1.24 * sc;
        if (dx <= (p.type === 'normal' || p.type === 'fire' ? 0.5 : 0.72) * sc && p.pos.y >= minY && p.pos.y <= maxY) {
          if (
            u.role === 'shield' &&
            p.type === 'normal' &&
            p.team === 'blue' &&
            p.vel.y > -6.5 &&
            p.pos.x < ux + 0.12
          ) {
            Audio.playShieldClang();
            this.effects.spawnShieldSparks(p.pos);
            this.effects.spawnPopup(new THREE.Vector3(ux - 0.3, uy + 2.0, u.root.position.z), '🛡️ 格挡!', 'popup-shield');
            const idx = this.projectiles.indexOf(p);
            if (idx >= 0) this._removeProjectile(idx);
            return true;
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
      if (p.type === 'thor') this._triggerThorStrike(hitPos);
      else if (p.type === 'frost') this._triggerFrostBlast(hitPos);
      else if (p.type === 'firework') this._triggerFireworkBlast(hitPos);
      else if (p.type === 'fire') this._triggerFireExplosion(hitPos, p.team);
      else {
        Audio.playHitWood();
        this.effects.spawnHitChips(hitPos, isWoodSurface ? 0xc9803c : this.currentBiome.grass, 5);
        this._stickArrowToWorld(p);
      }
      if (idx >= 0) this._removeProjectile(idx);
    }

    _getBaseArrowDamage(team, type, tier) {
      if (team === 'red') return type === 'fire' ? 28 : 22;
      const dmgMult = 1 + (Store.data.upgrades.damage || 0) * 0.18;
      const tierInfo = ArcherTiers[tier || 1] || ArcherTiers[1];
      const base = type === 'fire' ? tierInfo.dmg * 1.25 : tierInfo.dmg;
      return Math.round(base * dmgMult);
    }

    _getSkillMult() {
      const dmgMult = 1 + (Store.data.upgrades.damage || 0) * 0.14;
      const skillMult = 1 + (Store.data.upgrades.skillPower || 0) * 0.18;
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

      const baseDmg = this._getBaseArrowDamage(p.team, p.type, p.tier);
      const finalDmg = isBalloonPop ? baseDmg * 2.5 : isHeadshot ? baseDmg * 2 : baseDmg;

      if (isBalloonPop) {
        Audio.playBalloonPop();
        this.effects.spawnBalloonPop(p.pos);
        this._damageUnit(unit, Math.round(finalDmg), true, 1, '🎈 爆破! -' + Math.round(finalDmg));
      } else {
        Audio.playHitEnemy(isHeadshot);
        this._damageUnit(unit, Math.round(finalDmg), isHeadshot, p.vel.x >= 0 ? 1 : -1);
      }

      if (p.type === 'fire') {
        this._triggerFireExplosion(p.pos.clone(), p.team);
      } else {
        this.shakeIntensity = Math.max(this.shakeIntensity, isHeadshot ? 0.52 : 0.24);
      }

      if (idx >= 0) this._removeProjectile(idx);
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

      const isWood = block.type.indexOf('wood') >= 0;
      if (isWood) Audio.playHitWood();
      else Audio.playHitStone();
      this.effects.spawnHitChips(p.pos, isWood ? 0xc9803c : 0xd0d8e4, 6);

      if (p.type === 'fire') {
        this._triggerFireExplosion(p.pos.clone(), p.team);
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

    _triggerFireExplosion(center, team) {
      Audio.playFireExplosion();
      this.effects.spawnFireExplosion(center);
      this.shakeIntensity = Math.max(this.shakeIntensity, 0.58);

      const radius = 3.4;
      const mult = team === 'blue' ? 1 + (Store.data.upgrades.damage || 0) * 0.18 : 0.7;
      const targets = team === 'blue' ? this.redUnits : this.blueUnits;

      targets.forEach((u) => {
        if (!u.alive) return;
        const dist = Math.hypot(u.root.position.x - center.x, u.root.position.y + 0.9 - center.y);
        if (dist <= radius) {
          const dmg = Math.round(28 * mult * (1 - (dist / radius) * 0.45));
          this._damageUnit(u, dmg, false, team === 'blue' ? 1 : -1, '🔥 -' + dmg);
        }
      });

      this.blocks.forEach((blk) => {
        if (blk.destroyed || !blk.destructible) return;
        if (Math.hypot(blk.x - center.x, blk.y + blk.h / 2 - center.y) <= radius + Math.max(blk.w, blk.h) * 0.5) {
          this._damageBlock(blk, 60 * mult);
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
      const radius = 5.4 + (Store.data.upgrades.skillPower || 0) * 0.35;

      this.redUnits.forEach((u) => {
        if (!u.alive) return;
        const dist = Math.hypot(u.root.position.x - impactPos.x, u.root.position.y + 0.9 - impactPos.y);
        if (dist <= radius) {
          const dmg = Math.round(70 * mult * (1 - (dist / radius) * 0.35));
          this._damageUnit(u, dmg, false, u.root.position.x >= impactPos.x ? 1 : -1, '⚡ -' + dmg);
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
          this._damageBlock(blk, 145 * mult);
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
      const radius = 5.6 + (Store.data.upgrades.skillPower || 0) * 0.35;

      this.redUnits.forEach((u) => {
        if (!u.alive) return;
        const dist = Math.hypot(u.root.position.x - impactPos.x, u.root.position.y + 0.9 - impactPos.y);
        if (dist <= radius) {
          const dmg = Math.round(52 * mult * (1 - (dist / radius) * 0.3));
          this._damageUnit(u, dmg, false, 1, '❄️ -' + dmg);
          if (u.alive) {
            u.frozenTurns = 1;
            if (u.iceCube) u.iceCube.visible = true;
            this.effects.spawnPopup(new THREE.Vector3(u.root.position.x, u.root.position.y + 2.5 * u.scale, u.root.position.z), '🧊 冰冻!', 'popup-frost');
          }
        }
      });

      this.blocks.forEach((blk) => {
        if (blk.destroyed || !blk.destructible) return;
        if (Math.hypot(blk.x - impactPos.x, blk.y + blk.h / 2 - impactPos.y) <= radius) {
          this._damageBlock(blk, 65 * mult);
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
      const radius = 6.2 + (Store.data.upgrades.skillPower || 0) * 0.4;

      this.redUnits.forEach((u) => {
        if (!u.alive) return;
        const dist = Math.hypot(u.root.position.x - impactPos.x, u.root.position.y + 0.9 - impactPos.y);
        if (dist <= radius) {
          const dmg = Math.round(82 * mult * (1 - (dist / radius) * 0.35));
          this._damageUnit(u, dmg, false, u.root.position.x >= impactPos.x ? 1 : -1, '🎆 -' + dmg);
        }
      });

      this.blocks.forEach((blk) => {
        if (blk.destroyed || !blk.destructible) return;
        if (Math.hypot(blk.x - impactPos.x, blk.y + blk.h / 2 - impactPos.y) <= radius + Math.max(blk.w, blk.h) * 0.5) {
          this._damageBlock(blk, 155 * mult);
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

    _damageUnit(unit, dmg, isHeadshot, knockDir, customLabel) {
      if (!unit.alive) return;
      unit.hp = Math.max(0, unit.hp - dmg);
      unit.flashTimer = 0.22;

      const ratio = unit.hp / unit.maxHp;
      unit.hpBar.group.visible = unit.hp > 0 && (unit.role === 'boss' || unit.hp < unit.maxHp);
      unit.hpBar.fill.scale.x = Math.max(0.01, ratio);
      unit.hpBar.fill.position.x = -unit.hpBar.maxWidth * 0.5 * (1 - ratio);
      unit.hpBar.fillMat.color.setHex(ratio > 0.5 ? 0x4be358 : ratio > 0.25 ? 0xffc82c : 0xff4554);

      const headWorld = new THREE.Vector3(unit.root.position.x, unit.root.position.y + 2.0 * unit.scale, unit.root.position.z);

      if (customLabel) {
        this.effects.spawnPopup(headWorld, customLabel, isHeadshot ? 'popup-headshot' : 'popup-dmg');
      } else if (isHeadshot) {
        this.effects.spawnHeadshotBurst(headWorld);
        this.effects.spawnPopup(headWorld, 'HEADSHOT! ⭐ -' + dmg, 'popup-headshot');
      } else {
        this.effects.spawnPopup(headWorld, '-' + dmg, unit.team === 'red' ? 'popup-dmg' : 'popup-blue-dmg');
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
      if (this.cooldowns.thor > 0) this.cooldowns.thor--;
      if (this.cooldowns.frost > 0) this.cooldowns.frost--;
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

      // Calibrated behind-blue-archers framing:
      // Steps far enough behind & slightly elevated so Thor (left tower), ALL 6 center Blue Archers,
      // Ice Wizard (right turret), AND the full Red Castle ahead are 100% visible with zero clipping!
      const behindBluePosX = blueX - (isPortrait ? 19.5 : 17.2);
      const behindBluePosY = blueY + (isPortrait ? 13.6 : 12.2);
      const behindBluePosZ = isPortrait ? 2.4 : 7.6;
      const behindBlueLookX = isPortrait ? 0.2 : 1.6;
      const behindBlueLookY = midY + (isPortrait ? 1.8 : 1.5);
      const behindBlueLookZ = isPortrait ? -1.1 : -0.6;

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
          // Close-up showcase on Blue Castle showing ALL 6 archers + Thor + Wizard cleanly above #prep-panel!
          if (isPortrait) {
            this.camTargetPos.set(blueX + 6.5, blueY + 7.8, 17.2);
            this.camTargetLook.set(blueX - 0.2, blueY - 0.4, 0);
          } else {
            this.camTargetPos.set(blueX + 6.5, blueY + 7.2, 16.4);
            this.camTargetLook.set(blueX - 0.2, blueY + 1.5, 0);
          }
        }
        lerpSpeed = 4.6;
      } else if (this.cameraMode === 'wide') {
        const baseZ = this._getBaseCameraZ();
        if ((this.state === 'PLAYER_FIRING' || this.state === 'ENEMY_FIRING') && this.projectiles.length > 0) {
          let sumX = 0,
            sumY = 0;
          for (let i = 0; i < this.projectiles.length; i++) {
            sumX += this.projectiles[i].pos.x;
            sumY += this.projectiles[i].pos.y;
          }
          const avgX = Math.max(-8, Math.min(10, sumX / this.projectiles.length));
          const avgY = Math.max(3.5, Math.min(14, sumY / this.projectiles.length));
          this.camTargetPos.set(avgX * 0.65, 8.8 + avgY * 0.2, baseZ * 0.86);
          this.camTargetLook.set(avgX * 0.85, Math.max(4.2, avgY * 0.5), 0);
        } else {
          this.camTargetPos.set(0, 9.2, baseZ);
          this.camTargetLook.set(0, 4.4, 0);
        }
      } else {
        if (this.state === 'TITLE') {
          this.camTargetPos.set(behindBluePosX, behindBluePosY, behindBluePosZ);
          this.camTargetLook.set(behindBlueLookX, behindBlueLookY, behindBlueLookZ);
        } else if (this.state === 'VICTORY') {
          this.camTargetPos.set(redClosePosX, redClosePosY, redClosePosZ);
          this.camTargetLook.set(redCloseLookX, redCloseLookY, 0);
        } else if (this.state === 'DEFEAT') {
          this.camTargetPos.set(behindBluePosX, behindBluePosY, behindBluePosZ);
          this.camTargetLook.set(blueX + 1.0, blueY + 3.6, 0);
        } else if (this.state === 'PLAYER_AIM') {
          if (this.introTimer > 0 || this.scoutingEnemy) {
            this.camTargetPos.set(redClosePosX, redClosePosY, redClosePosZ);
            this.camTargetLook.set(redCloseLookX, redCloseLookY, 0);
            lerpSpeed = 4.4;
          } else if (this.isDragging) {
            this.camTargetPos.set(
              behindBluePosX - 1.2,
              behindBluePosY + 0.5,
              behindBluePosZ + (isPortrait ? 0.5 : 1.0)
            );
            this.camTargetLook.set(behindBlueLookX + 0.6, behindBlueLookY + 0.4, behindBlueLookZ);
            lerpSpeed = 5.4;
          } else {
            this.camTargetPos.set(behindBluePosX, behindBluePosY, behindBluePosZ);
            this.camTargetLook.set(behindBlueLookX, behindBlueLookY, behindBlueLookZ);
            lerpSpeed = 4.4;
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
              behindBluePosX + (redClosePosX - behindBluePosX) * ease,
              behindBluePosY + (endY - behindBluePosY) * ease,
              behindBluePosZ + (redClosePosZ - behindBluePosZ) * ease
            );
            this.camTargetLook.set(
              behindBlueLookX + (redCloseLookX - behindBlueLookX) * ease,
              behindBlueLookY + (redCloseLookY - behindBlueLookY) * ease,
              behindBlueLookZ * (1 - ease)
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
              redClosePosX + (behindBluePosX - redClosePosX) * ease,
              redClosePosY + (behindBluePosY - redClosePosY) * ease,
              redClosePosZ + (behindBluePosZ - redClosePosZ) * ease
            );
            this.camTargetLook.set(
              redCloseLookX + (behindBlueLookX - redCloseLookX) * ease,
              redCloseLookY + (behindBlueLookY - redCloseLookY) * ease,
              behindBlueLookZ * ease
            );
            lerpSpeed = 5.8;
          } else {
            this.camTargetPos.set(behindBluePosX, behindBluePosY, behindBluePosZ);
            this.camTargetLook.set(behindBlueLookX, behindBlueLookY, behindBlueLookZ);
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
        hasMergeablePair: Store.hasMergeablePair(),
        hasEmptySlot: Store.findEmptySlot() >= 0,
        wind: this.windAccel,
        blueAlive: this.blueUnits.filter((u) => u.alive).length,
        redAlive: this.redUnits.filter((u) => u.alive).length,
        selectedSkill: this.selectedSkill,
        cooldowns: Object.assign({}, this.cooldowns),
        thorUnlocked: !!(this.currentLevelData && this.currentLevelData.thorUnlocked),
        thorAlive: !!this._getAliveHero('thor'),
        frostUnlocked: !!(this.currentLevelData && this.currentLevelData.frostUnlocked),
        wizardAlive: !!this._getAliveHero('wizard'),
        fireworkUnlocked: !!(this.currentLevelData && this.currentLevelData.fireworkUnlocked),
        upgrades: Object.assign({}, Store.data.upgrades),
        skins: Object.assign({}, Store.data.skins),
        equippedSkins: Object.assign({}, Store.data.equippedSkins),
        pointsLog: Store.data.pointsLog.slice(0, 10),
        cameraMode: this.cameraMode,
        scoutingEnemy: this.scoutingEnemy
      });
    }
  }

  global.QiuqiuGame = ArcheryGame;
})(window);
