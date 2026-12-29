/**
 * js/levels.js
 * 10 handcrafted multi-biome levels inspired by 《Archery Bastions: Castle War》!
 *
 * Biomes:
 *   'meadow'  - 阳光海岛 (Sunny emerald islands & turquoise sea)
 *   'desert'  - 法老沙漠 (Golden desert, pyramids, emerald-tiled temples)
 *   'snow'    - 维京雪原 (Snowy fjords, Viking warships, frost citadels)
 *   'volcano' - 火山要塞 (Sunset volcano peaks & dark basalt fortresses)
 *
 * Special Features:
 *   - TNT Explosive Barrels (`tnt`: [{ x, y, z }])
 *   - Hovering Hot-Air Balloon Bombers (`role: 'balloon'`)
 *   - Shield Bearers (`role: 'shield'` - blocks flat shots, vulnerable to high arcs / AoE!)
 *   - Giant Boss Kings (`role: 'boss'` - towering crowned boss!)
 *   - Enemy Viking Longships (`ships`: [{ x, z }])
 *   - Heroes on Blue Castle: Thor (`role: 'thor'`, Lv2+) & Ice Wizard (`role: 'wizard'`, Lv4+)
 */
(function (global) {
  'use strict';

  const BIOMES = {
    meadow: {
      name: '阳光海岛',
      sky: 0x69cdff,
      fog: 0x9be2ff,
      ocean: 0x169ad8,
      grass: 0x52d65c,
      cliff: 0x9c7b5c,
      mountain: 0x52a6c9,
      hill: 0x4bbf7a,
      sun: 0xfff08a,
      isDesert: false,
      isSnow: false
    },
    desert: {
      name: '法老沙漠',
      sky: 0x56c8f5,
      fog: 0xffe4a8,
      ocean: 0xf2c56b, // Golden desert dunes floor!
      grass: 0xf6cf7c,
      cliff: 0xc9964a,
      mountain: 0xe3b154, // Golden pyramids!
      hill: 0xd69f42,
      sun: 0xfff3a3,
      isDesert: true,
      isSnow: false
    },
    snow: {
      name: '维京雪原',
      sky: 0x76c5f2,
      fog: 0xcceeff,
      ocean: 0x1d78b8,
      grass: 0xeef7ff,
      cliff: 0x708096,
      mountain: 0x9ec5e6,
      hill: 0xd7ecff,
      sun: 0xe8f9ff,
      isDesert: false,
      isSnow: true
    },
    volcano: {
      name: '火山要塞',
      sky: 0xff8d5c,
      fog: 0xffb380,
      ocean: 0x2d2438,
      grass: 0x524659,
      cliff: 0x352c3b,
      mountain: 0x4c374f,
      hill: 0x753c48,
      sun: 0xffd166,
      isDesert: false,
      isSnow: false
    }
  };

  function block(x, y, w, h, type, opts) {
    return Object.assign(
      {
        x: x,
        y: y,
        z: 0,
        w: w,
        h: h,
        d: 3.2,
        type: type,
        destructible: type === 'wood' || type === 'wood_wall',
        hp: type === 'wood_wall' ? 70 : type === 'wood' ? 85 : 9999
      },
      opts || {}
    );
  }

  /** Compact Blue Castle builder (centered around x = -10.5) */
  function makeBlueCastle(baseY, tiers, hasThor, hasWizard, biome) {
    const blocks = [];
    const ladders = [];
    const flags = [];
    const archers = [];
    const trimType = biome === 'desert' ? 'roof_green' : 'merlon';

    // Ground stone foundation platform
    blocks.push(block(-10.5, baseY, 5.8, 2.2, 'stone', { d: 3.6 }));
    blocks.push(block(-7.9, baseY + 2.2, 0.6, 0.7, trimType, { d: 3.5 }));

    // First-floor archers
    archers.push({ x: -9.1, y: baseY + 2.2, z: 0.65, role: 'archer' });
    archers.push({ x: -10.6, y: baseY + 2.2, z: -0.6, role: 'archer' });

    if (tiers >= 2) {
      // Rear tall tower
      blocks.push(block(-12.0, baseY + 2.2, 3.0, 2.8, 'stone', { d: 3.2 }));
      blocks.push(block(-10.75, baseY + 5.0, 0.55, 0.65, trimType, { d: 3.1 }));
      ladders.push({ x: -10.4, y: baseY + 2.2, h: 2.85, z: 1.35, side: 'right' });

      if (hasThor) {
        archers.push({ x: -12.0, y: baseY + 5.0, z: -0.15, role: 'thor' });
        blocks.push(block(-8.6, baseY + 2.2, 1.8, 0.4, 'wood', { d: 2.8, destructible: false }));
        archers.push({ x: -8.7, y: baseY + 2.6, z: -0.35, role: 'archer' });
      } else {
        archers.push({ x: -11.9, y: baseY + 5.0, z: 0.0, role: 'archer' });
      }

      flags.push({ x: -13.0, y: baseY + 5.0, z: -1.1, team: 'blue' });
    }

    if (tiers >= 3) {
      blocks.push(block(-7.1, baseY, 2.0, 1.35, 'stone_dark', { d: 3.1 }));
      blocks.push(block(-6.3, baseY + 1.35, 0.5, 0.65, 'wood_wall', { d: 2.9, hp: 90 }));
      archers.push({ x: -7.2, y: baseY + 1.35, z: 0.25, role: 'archer' });
      flags.push({ x: -8.1, y: baseY + 2.2, z: -1.3, team: 'blue' });
    }

    if (hasWizard) {
      // Ice Wizard stands on a raised side turret next to the rear tower!
      blocks.push(block(-11.4, baseY + 2.2, 1.7, 1.8, 'stone_dark', { d: 1.6, z: 1.55 }));
      archers.push({ x: -11.4, y: baseY + 4.0, z: 1.55, role: 'wizard' });
    }

    return { blocks, ladders, flags, archers };
  }

  const LEVELS = [
    // =========================================================================
    // LEVEL 1: 阳光草坪初战 (Sunny Island, TNT barrel intro!)
    // =========================================================================
    {
      id: 1,
      biome: 'meadow',
      name: '阳光草坪初战',
      subtitle: '向后拖拽拉弓！射中红色炸药桶可以轰飞一片敌人！',
      reward: 80,
      thorUnlocked: false,
      frostUnlocked: false,
      fireworkUnlocked: false,
      wind: 0,
      blueIsland: { x: -10.5, y: 2.0, rx: 5.5, rz: 4.8 },
      redIsland: { x: 10.2, y: 2.0, rx: 5.8, rz: 5.0 },
      aiErrorDeg: 5.5,
      aiPowerJitter: 0.11,
      extraProps: [
        { kind: 'tree', x: -14.5, y: 2.0, z: -2.4, s: 1.0 },
        { kind: 'tree', x: 14.2, y: 2.0, z: -2.5, s: 1.05 },
        { kind: 'rock', x: -6.4, y: 2.0, z: 2.2, s: 0.7 },
        { kind: 'rock', x: 6.2, y: 2.0, z: -2.2, s: 0.75 }
      ],
      build: function () {
        const blue = makeBlueCastle(2.0, 2, false, false, 'meadow');
        const redBlocks = [
          block(10.2, 2.0, 5.8, 2.2, 'stone', { d: 3.6 }),
          block(7.6, 4.2, 0.55, 0.65, 'merlon', { d: 3.4 }),
          block(11.7, 4.2, 2.8, 2.5, 'stone', { d: 3.2 }),
          block(10.55, 6.7, 0.55, 0.6, 'merlon', { d: 3.1 })
        ];
        const redArchers = [
          { x: 8.6, y: 4.2, z: 0.45, hp: 55, role: 'archer' },
          { x: 10.1, y: 4.2, z: -0.45, hp: 55, role: 'archer' },
          { x: 11.8, y: 6.7, z: 0.0, hp: 65, role: 'archer' }
        ];
        const tnt = [{ x: 9.4, y: 4.2, z: 0.1 }];
        const redLadders = [{ x: 10.2, y: 4.2, h: 2.55, z: 1.35, side: 'left' }];
        const redFlags = [{ x: 12.8, y: 6.7, z: -1.0, team: 'red' }];
        return {
          blocks: blue.blocks.concat(redBlocks),
          ladders: blue.ladders.concat(redLadders),
          flags: blue.flags.concat(redFlags),
          blueUnits: blue.archers,
          redUnits: redArchers,
          tnt: tnt,
          ships: []
        };
      }
    },

    // =========================================================================
    // LEVEL 2: 雷神降临！木盾堡垒 (Unlocks THOR!)
    // =========================================================================
    {
      id: 2,
      biome: 'meadow',
      name: '雷神降临！木盾堡垒',
      subtitle: '解锁⚡雷神之锤！一锤召来天雷砸碎木墙和炸药桶！',
      reward: 110,
      thorUnlocked: true,
      frostUnlocked: false,
      fireworkUnlocked: false,
      wind: 0,
      blueIsland: { x: -10.5, y: 2.0, rx: 5.8, rz: 4.9 },
      redIsland: { x: 10.6, y: 2.0, rx: 6.4, rz: 5.2 },
      aiErrorDeg: 4.8,
      aiPowerJitter: 0.1,
      extraProps: [
        { kind: 'tree', x: -14.8, y: 2.0, z: -2.2, s: 1.05 },
        { kind: 'tree', x: 15.2, y: 2.0, z: -2.3, s: 1.0 },
        { kind: 'rock', x: 5.8, y: 2.0, z: 2.2, s: 0.75 }
      ],
      build: function () {
        const blue = makeBlueCastle(2.0, 2, true, false, 'meadow');
        const redBlocks = [
          block(10.8, 2.0, 6.6, 2.2, 'stone', { d: 3.6 }),
          block(7.0, 2.0, 0.9, 3.4, 'wood_wall', { d: 3.4, hp: 60 }),
          block(9.2, 4.2, 2.4, 2.1, 'wood', { d: 3.2, hp: 70 }),
          block(12.5, 4.2, 3.0, 3.3, 'stone', { d: 3.3 }),
          block(11.25, 7.5, 0.55, 0.65, 'merlon', { d: 3.2 })
        ];
        const redArchers = [
          { x: 8.1, y: 4.2, z: 0.45, hp: 60, role: 'archer' },
          { x: 9.2, y: 6.3, z: -0.2, hp: 65, role: 'archer' },
          { x: 10.9, y: 4.2, z: -0.4, hp: 60, role: 'archer' },
          { x: 12.6, y: 7.5, z: 0.1, hp: 75, role: 'archer' }
        ];
        const tnt = [{ x: 10.3, y: 4.2, z: 0.3 }];
        const redLadders = [
          { x: 7.9, y: 4.2, h: 2.15, z: 1.3, side: 'left' },
          { x: 10.9, y: 4.2, h: 3.35, z: 1.35, side: 'left' }
        ];
        const redFlags = [
          { x: 13.6, y: 7.5, z: -1.0, team: 'red' },
          { x: 10.0, y: 6.3, z: -1.1, team: 'red' }
        ];
        return {
          blocks: blue.blocks.concat(redBlocks),
          ladders: blue.ladders.concat(redLadders),
          flags: blue.flags.concat(redFlags),
          blueUnits: blue.archers,
          redUnits: redArchers,
          tnt: tnt,
          ships: []
        };
      }
    },

    // =========================================================================
    // LEVEL 3: 法老绿瓦神庙 (Desert Biome + Shield Bearer!)
    // =========================================================================
    {
      id: 3,
      biome: 'desert',
      name: '法老绿瓦神庙',
      subtitle: '沙漠神庙出现🛡️盾牌兵！抬高抛物线越过盾牌或用火箭破防！',
      reward: 130,
      thorUnlocked: true,
      frostUnlocked: false,
      fireworkUnlocked: false,
      wind: 0,
      blueIsland: { x: -10.6, y: 2.0, rx: 6.0, rz: 5.0 },
      redIsland: { x: 10.8, y: 2.0, rx: 6.8, rz: 5.3 },
      aiErrorDeg: 4.4,
      aiPowerJitter: 0.09,
      extraProps: [
        { kind: 'cactus', x: -14.8, y: 2.0, z: -2.3, s: 1.1 },
        { kind: 'cactus', x: 15.6, y: 2.0, z: -2.1, s: 1.15 },
        { kind: 'rock', x: 5.8, y: 2.0, z: 2.3, s: 0.8 }
      ],
      build: function () {
        const blue = makeBlueCastle(2.0, 3, true, false, 'desert');
        const redBlocks = [
          block(7.8, 2.0, 2.6, 2.4, 'stone', { d: 3.4 }),
          block(7.8, 4.4, 2.4, 2.3, 'wood', { d: 3.1, hp: 80 }),
          block(6.8, 6.7, 0.55, 0.65, 'roof_green', { d: 3.2 }),
          block(10.5, 2.0, 2.6, 2.1, 'stone_dark', { d: 3.4 }),
          block(13.2, 2.0, 3.2, 3.6, 'stone', { d: 3.5 }),
          block(13.2, 5.6, 2.8, 2.9, 'stone', { d: 3.3 }),
          block(12.0, 8.5, 0.65, 0.7, 'roof_green', { d: 3.4 })
        ];
        const redArchers = [
          { x: 7.7, y: 6.7, z: 0.15, hp: 90, role: 'shield' },
          { x: 9.8, y: 4.1, z: 0.4, hp: 65, role: 'archer' },
          { x: 11.1, y: 4.1, z: -0.4, hp: 65, role: 'archer' },
          { x: 12.9, y: 8.5, z: 0.35, hp: 80, role: 'archer' },
          { x: 13.8, y: 8.5, z: -0.35, hp: 80, role: 'archer' }
        ];
        const tnt = [{ x: 10.5, y: 4.1, z: 0.0 }];
        const redLadders = [
          { x: 9.0, y: 4.4, h: 2.35, z: 1.25, side: 'right' },
          { x: 11.65, y: 4.1, h: 4.45, z: 1.35, side: 'left' }
        ];
        const redFlags = [
          { x: 8.7, y: 6.7, z: -1.0, team: 'red' },
          { x: 14.3, y: 8.5, z: -1.0, team: 'red' }
        ];
        return {
          blocks: blue.blocks.concat(redBlocks),
          ladders: blue.ladders.concat(redLadders),
          flags: blue.flags.concat(redFlags),
          blueUnits: blue.archers,
          redUnits: redArchers,
          tnt: tnt,
          ships: []
        };
      }
    },

    // =========================================================================
    // LEVEL 4: 寒冰法师觉醒！热气球奇袭 (Unlocks ICE WIZARD + Hot-Air Balloon!)
    // =========================================================================
    {
      id: 4,
      biome: 'desert',
      name: '寒冰法师与热气球',
      subtitle: '解锁❄️寒冰法师！冰冻敌军，并射爆空中的🎈热气球炸弹兵！',
      reward: 150,
      thorUnlocked: true,
      frostUnlocked: true,
      fireworkUnlocked: false,
      wind: 0,
      blueIsland: { x: -10.6, y: 2.0, rx: 6.0, rz: 5.0 },
      redIsland: { x: 10.8, y: 4.4, rx: 6.5, rz: 5.3 },
      aiErrorDeg: 4.0,
      aiPowerJitter: 0.085,
      extraProps: [
        { kind: 'cactus', x: -14.8, y: 2.0, z: -2.2, s: 1.1 },
        { kind: 'cactus', x: 15.5, y: 4.4, z: -2.1, s: 1.0 },
        { kind: 'rock', x: 5.8, y: 4.4, z: 2.0, s: 0.75 }
      ],
      build: function () {
        const blue = makeBlueCastle(2.0, 3, true, true, 'desert');
        const ry = 4.4;
        const redBlocks = [
          block(7.0, ry, 2.0, 1.9, 'wood', { d: 3.2, hp: 75 }),
          block(6.2, ry + 1.9, 0.55, 0.75, 'roof_green', { d: 3.1 }),
          block(10.6, ry, 5.2, 2.4, 'stone', { d: 3.6 }),
          block(8.25, ry + 2.4, 0.6, 0.65, 'roof_green', { d: 3.5 }),
          block(12.6, ry + 2.4, 2.8, 2.7, 'stone', { d: 3.2 }),
          block(11.45, ry + 5.1, 0.6, 0.65, 'roof_green', { d: 3.2 })
        ];
        const redArchers = [
          { x: 7.1, y: ry + 1.9, z: 0.0, hp: 75, role: 'archer' },
          { x: 9.2, y: ry + 2.4, z: 0.45, hp: 90, role: 'shield' },
          { x: 10.7, y: ry + 2.4, z: -0.45, hp: 75, role: 'archer' },
          { x: 12.6, y: ry + 5.1, z: 0.1, hp: 105, role: 'captain' },
          // Hovering Hot-Air Balloon Bomber floating above the desert temple!
          { x: 9.2, y: ry + 7.6, z: 0.0, hp: 65, role: 'balloon' }
        ];
        const tnt = [{ x: 11.6, y: ry + 2.4, z: 0.2 }];
        const redLadders = [{ x: 11.15, y: ry + 2.4, h: 2.75, z: 1.3, side: 'left' }];
        const redFlags = [
          { x: 13.7, y: ry + 5.1, z: -1.0, team: 'red' },
          { x: 7.7, y: ry + 1.9, z: -1.0, team: 'red' }
        ];
        return {
          blocks: blue.blocks.concat(redBlocks),
          ladders: blue.ladders.concat(redLadders),
          flags: blue.flags.concat(redFlags),
          blueUnits: blue.archers,
          redUnits: redArchers,
          tnt: tnt,
          ships: []
        };
      }
    },

    // =========================================================================
    // LEVEL 5: 👑 法老巨王 BOSS 战 (Desert Boss Stage!)
    // =========================================================================
    {
      id: 5,
      biome: 'desert',
      name: '👑 法老巨王 BOSS 战',
      subtitle: '沙漠巨王 BOSS 登场！先引爆炸药桶，再用冰雷连招集火击败它！',
      reward: 200,
      isBoss: true,
      thorUnlocked: true,
      frostUnlocked: true,
      fireworkUnlocked: false,
      wind: 1.2,
      blueIsland: { x: -10.8, y: 2.2, rx: 6.2, rz: 5.1 },
      redIsland: { x: 11.0, y: 2.2, rx: 7.2, rz: 5.5 },
      aiErrorDeg: 3.6,
      aiPowerJitter: 0.08,
      extraProps: [
        { kind: 'cactus', x: -15.3, y: 2.2, z: -2.2, s: 1.15 },
        { kind: 'cactus', x: 16.4, y: 2.2, z: -2.3, s: 1.1 }
      ],
      build: function () {
        const blue = makeBlueCastle(2.2, 3, true, true, 'desert');
        const y0 = 2.2;
        const redBlocks = [
          block(6.8, y0, 0.85, 3.6, 'wood_wall', { d: 3.5, hp: 85 }),
          block(9.2, y0, 3.6, 2.2, 'stone', { d: 3.6 }),
          block(7.7, y0 + 2.2, 0.55, 0.65, 'roof_green', { d: 3.5 }),
          // Grand Boss Pedestal
          block(13.0, y0, 4.4, 4.4, 'stone', { d: 3.8 }),
          block(11.1, y0 + 4.4, 0.65, 0.7, 'roof_green', { d: 3.7 })
        ];
        const redArchers = [
          { x: 8.3, y: y0 + 2.2, z: 0.45, hp: 95, role: 'shield' },
          { x: 9.8, y: y0 + 2.2, z: -0.45, hp: 75, role: 'archer' },
          { x: 11.8, y: y0 + 4.4, z: 0.75, hp: 80, role: 'archer' },
          { x: 14.3, y: y0 + 4.4, z: -0.75, hp: 80, role: 'archer' },
          // GIANT PHARAOH BOSS KING!
          { x: 13.0, y: y0 + 4.4, z: 0.0, hp: 230, role: 'boss' },
          { x: 9.6, y: y0 + 8.6, z: 0.0, hp: 65, role: 'balloon' }
        ];
        const tnt = [
          { x: 9.1, y: y0 + 2.2, z: 0.0 },
          { x: 11.7, y: y0 + 4.4, z: -0.5 }
        ];
        const redLadders = [{ x: 10.75, y: y0 + 2.2, h: 2.25, z: 1.4, side: 'left' }];
        const redFlags = [
          { x: 14.8, y: y0 + 4.4, z: -1.2, team: 'red' },
          { x: 14.8, y: y0 + 4.4, z: 1.2, team: 'red' }
        ];
        return {
          blocks: blue.blocks.concat(redBlocks),
          ladders: blue.ladders.concat(redLadders),
          flags: blue.flags.concat(redFlags),
          blueUnits: blue.archers,
          redUnits: redArchers,
          tnt: tnt,
          ships: []
        };
      }
    },

    // =========================================================================
    // LEVEL 6: ⛵ 维京战船突袭！烟花解锁 (Snow Biome + Firework Rocket + Pirate Ship!)
    // =========================================================================
    {
      id: 6,
      biome: 'snow',
      name: '⛵ 维京战船突袭',
      subtitle: '解锁🎆烟花巨箭！敌方维京战船开进海峡，一发漫天烟花炸翻它！',
      reward: 210,
      thorUnlocked: true,
      frostUnlocked: true,
      fireworkUnlocked: true,
      wind: -1.4,
      blueIsland: { x: -10.8, y: 2.1, rx: 6.2, rz: 5.2 },
      redIsland: { x: 11.6, y: 2.4, rx: 6.6, rz: 5.4 },
      aiErrorDeg: 3.5,
      aiPowerJitter: 0.075,
      extraProps: [
        { kind: 'tree', x: -15.4, y: 2.1, z: -2.3, s: 1.1 },
        { kind: 'tree', x: 16.5, y: 2.4, z: -2.2, s: 1.15 },
        { kind: 'rock', x: -6.2, y: 2.1, z: 2.4, s: 0.75 }
      ],
      build: function () {
        const blue = makeBlueCastle(2.1, 3, true, true, 'snow');
        const y0 = 2.4;
        const redBlocks = [
          block(10.6, y0, 4.4, 2.4, 'stone', { d: 3.6 }),
          block(8.7, y0 + 2.4, 0.55, 0.65, 'merlon', { d: 3.4 }),
          block(13.2, y0, 3.4, 5.2, 'stone_dark', { d: 3.6 }),
          block(11.75, y0 + 5.2, 0.55, 0.65, 'merlon', { d: 3.4 })
        ];
        const ships = [{ x: 2.6, z: 0.0 }]; // Viking Longship floating in the sea gap!
        const redArchers = [
          // Archers aboard the Viking Longship!
          { x: 1.9, y: 1.45, z: 0.35, hp: 70, role: 'archer', onShip: true },
          { x: 3.3, y: 1.45, z: -0.35, hp: 80, role: 'shield', onShip: true },
          // Castle defenders
          { x: 9.7, y: y0 + 2.4, z: 0.35, hp: 80, role: 'archer' },
          { x: 11.0, y: y0 + 2.4, z: -0.35, hp: 80, role: 'archer' },
          { x: 12.8, y: y0 + 5.2, z: 0.3, hp: 90, role: 'archer' },
          { x: 13.8, y: y0 + 5.2, z: -0.3, hp: 110, role: 'captain' }
        ];
        const tnt = [
          { x: 2.6, y: 1.45, z: 0.0 }, // Barrel right on the Viking ship deck!
          { x: 10.4, y: y0 + 2.4, z: 0.1 }
        ];
        const redLadders = [{ x: 11.4, y: y0 + 2.4, h: 2.85, z: 1.4, side: 'left' }];
        const redFlags = [{ x: 14.5, y: y0 + 5.2, z: -1.0, team: 'red' }];
        return {
          blocks: blue.blocks.concat(redBlocks),
          ladders: blue.ladders.concat(redLadders),
          flags: blue.flags.concat(redFlags),
          blueUnits: blue.archers,
          redUnits: redArchers,
          tnt: tnt,
          ships: ships
        };
      }
    },

    // =========================================================================
    // LEVEL 7: 冰川双塔与飞艇舰队 (Snow Biome, 2 Balloons + Wind!)
    // =========================================================================
    {
      id: 7,
      biome: 'snow',
      name: '冰川双塔与飞艇',
      subtitle: '注意上方风向！空中盘旋着两艘热气球，善用寒冰与烟花清场！',
      reward: 230,
      thorUnlocked: true,
      frostUnlocked: true,
      fireworkUnlocked: true,
      wind: 1.8,
      blueIsland: { x: -10.8, y: 2.2, rx: 6.3, rz: 5.2 },
      redIsland: { x: 11.2, y: 2.6, rx: 7.2, rz: 5.5 },
      aiErrorDeg: 3.2,
      aiPowerJitter: 0.07,
      extraProps: [
        { kind: 'tree', x: -15.5, y: 2.2, z: -2.4, s: 1.15 },
        { kind: 'tree', x: 16.6, y: 2.6, z: -2.2, s: 1.1 }
      ],
      build: function () {
        const blue = makeBlueCastle(2.2, 3, true, true, 'snow');
        const y0 = 2.6;
        const redBlocks = [
          block(7.7, y0, 3.0, 2.2, 'stone', { d: 3.5 }),
          block(6.4, y0 + 2.2, 0.55, 0.9, 'wood_wall', { d: 3.3, hp: 85 }),
          block(10.8, y0, 3.2, 4.2, 'wood', { d: 3.4, hp: 95 }),
          block(14.0, y0, 3.6, 6.2, 'stone_dark', { d: 3.6 }),
          block(12.5, y0 + 6.2, 0.55, 0.65, 'merlon', { d: 3.4 })
        ];
        const redArchers = [
          { x: 7.5, y: y0 + 2.2, z: 0.4, hp: 95, role: 'shield' },
          { x: 8.6, y: y0 + 2.2, z: -0.4, hp: 80, role: 'archer' },
          { x: 10.6, y: y0 + 4.2, z: 0.25, hp: 85, role: 'archer' },
          { x: 13.4, y: y0 + 6.2, z: 0.35, hp: 95, role: 'archer' },
          { x: 14.5, y: y0 + 6.2, z: -0.3, hp: 120, role: 'captain' },
          { x: 7.2, y: y0 + 8.0, z: 0.0, hp: 70, role: 'balloon' },
          { x: 11.6, y: y0 + 9.4, z: 0.0, hp: 70, role: 'balloon' }
        ];
        const tnt = [{ x: 11.3, y: y0 + 4.2, z: -0.3 }];
        const redLadders = [{ x: 12.15, y: y0 + 4.2, h: 2.05, z: 1.4, side: 'left' }];
        const redFlags = [
          { x: 15.2, y: y0 + 6.2, z: -1.0, team: 'red' },
          { x: 11.8, y: y0 + 4.2, z: -1.1, team: 'red' }
        ];
        return {
          blocks: blue.blocks.concat(redBlocks),
          ladders: blue.ladders.concat(redLadders),
          flags: blue.flags.concat(redFlags),
          blueUnits: blue.archers,
          redUnits: redArchers,
          tnt: tnt,
          ships: []
        };
      }
    },

    // =========================================================================
    // LEVEL 8: 👑 霜巨人领主 BOSS 战 (Snow Boss + Warship!)
    // =========================================================================
    {
      id: 8,
      biome: 'snow',
      name: '👑 霜巨人领主 BOSS',
      subtitle: '战船+巨塔联合夹击！用雷神和寒冰轮流控制敌人！',
      reward: 260,
      isBoss: true,
      thorUnlocked: true,
      frostUnlocked: true,
      fireworkUnlocked: true,
      wind: -1.9,
      blueIsland: { x: -10.9, y: 2.2, rx: 6.4, rz: 5.3 },
      redIsland: { x: 11.6, y: 3.0, rx: 7.4, rz: 5.6 },
      aiErrorDeg: 3.0,
      aiPowerJitter: 0.068,
      extraProps: [
        { kind: 'tree', x: -15.6, y: 2.2, z: -2.4, s: 1.15 },
        { kind: 'tree', x: 16.9, y: 3.0, z: -2.2, s: 1.15 }
      ],
      build: function () {
        const blue = makeBlueCastle(2.2, 3, true, true, 'snow');
        blue.archers.push({ x: -9.8, y: 2.2 + 2.2, z: 0.0, role: 'archer' });
        const y0 = 3.0;
        const redBlocks = [
          block(7.8, y0, 3.2, 2.2, 'wood', { d: 3.5, hp: 95 }),
          block(6.5, y0 + 2.2, 0.55, 0.9, 'wood_wall', { d: 3.3, hp: 85 }),
          block(11.4, y0, 3.6, 4.0, 'stone', { d: 3.6 }),
          block(14.6, y0, 3.8, 6.4, 'stone_dark', { d: 3.8 }),
          block(13.0, y0 + 6.4, 0.6, 0.7, 'merlon', { d: 3.6 })
        ];
        const ships = [{ x: 2.2, z: 0.0 }];
        const redArchers = [
          { x: 1.6, y: 1.45, z: 0.3, hp: 80, role: 'archer', onShip: true },
          { x: 2.9, y: 1.45, z: -0.3, hp: 95, role: 'shield', onShip: true },
          { x: 8.0, y: y0 + 2.2, z: 0.0, hp: 85, role: 'archer' },
          { x: 10.9, y: y0 + 4.0, z: 0.4, hp: 95, role: 'shield' },
          { x: 12.1, y: y0 + 4.0, z: -0.4, hp: 90, role: 'archer' },
          { x: 14.6, y: y0 + 6.4, z: 0.0, hp: 270, role: 'boss' },
          { x: 9.8, y: y0 + 8.6, z: 0.0, hp: 75, role: 'balloon' }
        ];
        const tnt = [
          { x: 2.2, y: 1.45, z: 0.0 },
          { x: 8.9, y: y0 + 2.2, z: 0.1 },
          { x: 13.4, y: y0 + 6.4, z: 0.5 }
        ];
        const redLadders = [{ x: 12.6, y: y0 + 4.0, h: 2.45, z: 1.45, side: 'left' }];
        const redFlags = [{ x: 16.0, y: y0 + 6.4, z: -1.1, team: 'red' }];
        return {
          blocks: blue.blocks.concat(redBlocks),
          ladders: blue.ladders.concat(redLadders),
          flags: blue.flags.concat(redFlags),
          blueUnits: blue.archers,
          redUnits: redArchers,
          tnt: tnt,
          ships: ships
        };
      }
    },

    // =========================================================================
    // LEVEL 9: 熔岩要塞与重盾方阵 (Volcano Biome!)
    // =========================================================================
    {
      id: 9,
      biome: 'volcano',
      name: '熔岩要塞重盾阵',
      subtitle: '踏入火山战场！引爆连环炸药桶，瓦解敌方重盾防线！',
      reward: 290,
      thorUnlocked: true,
      frostUnlocked: true,
      fireworkUnlocked: true,
      wind: 2.2,
      blueIsland: { x: -11.0, y: 2.4, rx: 6.4, rz: 5.3 },
      redIsland: { x: 11.4, y: 3.4, rx: 7.5, rz: 5.6 },
      aiErrorDeg: 2.8,
      aiPowerJitter: 0.065,
      extraProps: [
        { kind: 'rock', x: -15.6, y: 2.4, z: -2.3, s: 1.25 },
        { kind: 'rock', x: 16.8, y: 3.4, z: -2.2, s: 1.3 },
        { kind: 'rock', x: 5.6, y: 3.4, z: 2.2, s: 0.9 }
      ],
      build: function () {
        const blue = makeBlueCastle(2.4, 3, true, true, 'volcano');
        blue.archers.push({ x: -9.8, y: 2.4 + 2.2, z: 0.0, role: 'archer' });
        const y0 = 3.4;
        const redBlocks = [
          block(6.4, y0, 0.9, 3.4, 'wood_wall', { d: 3.6, hp: 100 }),
          block(8.8, y0, 3.6, 2.2, 'stone_dark', { d: 3.6 }),
          block(11.6, y0, 2.6, 4.4, 'wood', { d: 3.4, hp: 105 }),
          block(10.5, y0 + 4.4, 0.55, 0.8, 'wood_wall', { d: 3.2, hp: 75 }),
          block(14.5, y0, 4.2, 6.6, 'stone_dark', { d: 3.8 }),
          block(12.7, y0 + 6.6, 0.6, 0.7, 'merlon', { d: 3.6 })
        ];
        const redArchers = [
          { x: 7.9, y: y0 + 2.2, z: 0.45, hp: 105, role: 'shield' },
          { x: 9.3, y: y0 + 2.2, z: -0.45, hp: 90, role: 'archer' },
          { x: 11.4, y: y0 + 4.4, z: 0.35, hp: 100, role: 'shield' },
          { x: 12.2, y: y0 + 4.4, z: -0.4, hp: 90, role: 'archer' },
          { x: 13.8, y: y0 + 6.6, z: 0.4, hp: 100, role: 'archer' },
          { x: 14.9, y: y0 + 6.6, z: 0.0, hp: 140, role: 'captain' },
          { x: 15.8, y: y0 + 6.6, z: -0.45, hp: 100, role: 'archer' },
          { x: 9.5, y: y0 + 8.8, z: 0.0, hp: 80, role: 'balloon' }
        ];
        const tnt = [
          { x: 8.6, y: y0 + 2.2, z: 0.0 },
          { x: 11.7, y: y0 + 4.4, z: 0.0 },
          { x: 13.9, y: y0 + 6.6, z: -0.35 }
        ];
        const redLadders = [{ x: 12.45, y: y0 + 4.4, h: 2.25, z: 1.45, side: 'left' }];
        const redFlags = [
          { x: 16.2, y: y0 + 6.6, z: -1.1, team: 'red' },
          { x: 12.4, y: y0 + 4.4, z: -1.1, team: 'red' }
        ];
        return {
          blocks: blue.blocks.concat(redBlocks),
          ladders: blue.ladders.concat(redLadders),
          flags: blue.flags.concat(redFlags),
          blueUnits: blue.archers,
          redUnits: redArchers,
          tnt: tnt,
          ships: []
        };
      }
    },

    // =========================================================================
    // LEVEL 10: 👑 球球终极决战·火山魔王 (Epic Grand Finale!)
    // =========================================================================
    {
      id: 10,
      biome: 'volcano',
      name: '👑 火山魔王终极决战',
      subtitle: '最终决战！海陆空全面出击，发挥球球军团的全部威力成为城堡之王！',
      reward: 500,
      isBoss: true,
      thorUnlocked: true,
      frostUnlocked: true,
      fireworkUnlocked: true,
      wind: -2.4,
      blueIsland: { x: -11.0, y: 2.5, rx: 6.5, rz: 5.4 },
      redIsland: { x: 11.6, y: 3.8, rx: 7.8, rz: 5.8 },
      aiErrorDeg: 2.5,
      aiPowerJitter: 0.06,
      extraProps: [
        { kind: 'rock', x: -15.8, y: 2.5, z: -2.4, s: 1.3 },
        { kind: 'rock', x: 17.2, y: 3.8, z: -2.3, s: 1.35 }
      ],
      build: function () {
        const blue = makeBlueCastle(2.5, 3, true, true, 'volcano');
        blue.archers.push({ x: -9.8, y: 2.5 + 2.2, z: 0.0, role: 'archer' });
        const y0 = 3.8;
        const redBlocks = [
          block(6.4, y0, 0.9, 3.3, 'wood_wall', { d: 3.6, hp: 105 }),
          block(8.7, y0, 3.6, 2.2, 'stone', { d: 3.6 }),
          block(11.3, y0, 2.8, 4.5, 'wood', { d: 3.4, hp: 110 }),
          block(10.1, y0 + 4.5, 0.55, 0.8, 'wood_wall', { d: 3.2, hp: 80 }),
          block(14.5, y0, 4.6, 5.0, 'stone_dark', { d: 3.9 }),
          block(14.8, y0 + 5.0, 3.6, 3.4, 'stone', { d: 3.6 }),
          block(13.3, y0 + 8.4, 0.6, 0.7, 'merlon', { d: 3.5 })
        ];
        const ships = [{ x: 1.8, z: 0.0 }];
        const redArchers = [
          { x: 1.3, y: 1.45, z: 0.3, hp: 90, role: 'archer', onShip: true },
          { x: 2.4, y: 1.45, z: -0.3, hp: 110, role: 'shield', onShip: true },
          { x: 8.1, y: y0 + 2.2, z: 0.4, hp: 110, role: 'shield' },
          { x: 9.3, y: y0 + 2.2, z: -0.4, hp: 95, role: 'archer' },
          { x: 11.2, y: y0 + 4.5, z: 0.3, hp: 100, role: 'archer' },
          { x: 12.1, y: y0 + 4.5, z: -0.35, hp: 100, role: 'archer' },
          { x: 14.8, y: y0 + 8.4, z: 0.0, hp: 320, role: 'boss' },
          { x: 13.7, y: y0 + 8.4, z: 0.55, hp: 100, role: 'archer' },
          { x: 9.4, y: y0 + 9.2, z: 0.0, hp: 85, role: 'balloon' }
        ];
        const tnt = [
          { x: 1.8, y: 1.45, z: 0.0 },
          { x: 8.8, y: y0 + 2.2, z: 0.0 },
          { x: 11.4, y: y0 + 4.5, z: 0.0 },
          { x: 15.8, y: y0 + 8.4, z: -0.5 }
        ];
        const redLadders = [
          { x: 9.8, y: y0 + 2.2, h: 2.35, z: 1.4, side: 'left' },
          { x: 13.1, y: y0 + 5.0, h: 3.45, z: 1.45, side: 'left' }
        ];
        const redFlags = [
          { x: 16.3, y: y0 + 8.4, z: -1.2, team: 'red' },
          { x: 16.3, y: y0 + 8.4, z: 1.2, team: 'red' },
          { x: 12.1, y: y0 + 4.5, z: -1.1, team: 'red' }
        ];
        return {
          blocks: blue.blocks.concat(redBlocks),
          ladders: blue.ladders.concat(redLadders),
          flags: blue.flags.concat(redFlags),
          blueUnits: blue.archers,
          redUnits: redArchers,
          tnt: tnt,
          ships: ships
        };
      }
    }
  ];

  global.QiuqiuBiomes = BIOMES;
  global.QiuqiuLevels = LEVELS;
})(window);
