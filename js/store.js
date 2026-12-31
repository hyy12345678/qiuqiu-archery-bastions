/**
 * js/store.js
 * Unified Points System (积分系统), Math Quiz Engine (200以内加减法 & 9×9乘法),
 * and Mall Catalog System (商城系统) for 《qiuqiu Archery Bastions: Castle War》.
 *
 * All rewards, recruiting, upgrades, supplies, and skins go cleanly through
 * this single extensible store & points ledger!
 */
(function (global) {
  'use strict';

  const STORAGE_KEY = 'qiuqiu_archery_bastions_store_v3';

  const MAX_ARCHER_TIER = 10;
  const ROSTER_SIZE = 20;

  /** Archer tier stats (Lv.1 ~ Lv.10 Merge Evolution with unique escalating perks!) */
  const ARCHER_TIERS = {
    1: {
      tier: 1, name: '蓝甲新兵', icon: '🏹', hp: 85, dmg: 30, arrows: 1,
      spreadMult: 1.0, headshotMult: 2.0, critChance: 0, refund: 20,
      perk: '基础齐射弓手', color: '#3b9eff'
    },
    2: {
      tier: 2, name: '银盔精锐', icon: '⚔️', hp: 125, dmg: 45, arrows: 1,
      spreadMult: 0.85, headshotMult: 2.0, critChance: 0.1, refund: 40,
      perk: '精准射术·散布-15%', color: '#a8c6e8'
    },
    3: {
      tier: 3, name: '黄金射手', icon: '🌟', hp: 170, dmg: 64, arrows: 1,
      spreadMult: 0.8, headshotMult: 2.3, critChance: 0.2, refund: 75,
      perk: '暴击精通·爆头2.3x', color: '#ffcb2e'
    },
    4: {
      tier: 4, name: '皇家神箭王', icon: '👑', hp: 230, dmg: 54, arrows: 2,
      spreadMult: 0.78, headshotMult: 2.3, critChance: 0.2, refund: 120,
      perk: '双发齐射·连射2箭', color: '#e879f9'
    },
    5: {
      tier: 5, name: '破盾游侠', icon: '🗡️', hp: 300, dmg: 68, arrows: 2,
      spreadMult: 0.72, headshotMult: 2.3, critChance: 0.22, pierceShield: true,
      trailColor: 0x3ee88a, refund: 175,
      perk: '双发+破盾穿甲', color: '#22c55e'
    },
    6: {
      tier: 6, name: '烈焰神射', icon: '🔥', hp: 380, dmg: 82, arrows: 2,
      spreadMult: 0.7, headshotMult: 2.3, critChance: 0.24, pierceShield: true, fireSplash: 24,
      trailColor: 0xff7b29, refund: 240,
      perk: '双发+破盾+附魔火箭溅射', color: '#f97316'
    },
    7: {
      tier: 7, name: '爆破三连王', icon: '💥', hp: 470, dmg: 76, arrows: 3,
      spreadMult: 0.65, headshotMult: 2.35, critChance: 0.26, pierceShield: true,
      explosiveArrow: true, explosionDmg: 42, explosionRadius: 3.3,
      trailColor: 0xff7a2e, refund: 320,
      perk: '三发爆炸箭+破盾·命中范围爆破!', color: '#06b6d4'
    },
    8: {
      tier: 8, name: '寒霜魔导弓', icon: '❄️', hp: 570, dmg: 92, arrows: 3,
      spreadMult: 0.62, headshotMult: 2.35, critChance: 0.28, pierceShield: true, frostChance: 0.35,
      trailColor: 0x8ef5ff, refund: 420,
      perk: '三发+35%冰霜冻结敌人', color: '#38bdf8'
    },
    9: {
      tier: 9, name: '雷霆天罚者', icon: '⚡', hp: 700, dmg: 108, arrows: 3,
      spreadMult: 0.58, headshotMult: 2.4, critChance: 0.3, pierceShield: true, lightningSplash: 30,
      trailColor: 0xc084fc, refund: 550,
      perk: '三发+破盾+命中落雷溅射', color: '#a855f7'
    },
    10: {
      tier: 10, name: '终极圣光神王', icon: '☀️', hp: 900, dmg: 112, arrows: 4,
      spreadMult: 0.52, headshotMult: 2.5, critChance: 0.35, pierceShield: true,
      explosiveArrow: true, explosionDmg: 52, explosionRadius: 3.6,
      lightningSplash: 38, trailColor: 0xffe85c, refund: 720,
      perk: '四发爆炸神箭+破盾+天雷双附魔!', color: '#fde047'
    }
  };

  /** Unified Mall Catalog (Easy to extend with new items or custom parent-child rewards!) */
  const MALL_CATALOG = [
    // --- Tab 1: 军团升级 (Permanent Upgrades) ---
    {
      id: 'damage',
      tab: 'upgrades',
      kind: 'upgrade',
      icon: '🏹',
      name: '锋利箭矢',
      desc: '全员箭矢伤害 +18%',
      maxLevel: 5,
      baseCost: 60,
      stepCost: 50
    },
    {
      id: 'armor',
      tab: 'upgrades',
      kind: 'upgrade',
      icon: '🛡️',
      name: '皇家蓝甲',
      desc: '蓝方全员生命值 +25',
      maxLevel: 5,
      baseCost: 60,
      stepCost: 50
    },
    {
      id: 'skillPower',
      tab: 'upgrades',
      kind: 'upgrade',
      icon: '⚡',
      name: '英雄大招强化',
      desc: '雷神/寒冰/烟花威力 +18% 且范围扩大',
      maxLevel: 4,
      baseCost: 90,
      stepCost: 70
    },
    {
      id: 'fortify',
      tab: 'upgrades',
      kind: 'upgrade',
      icon: '🏰',
      name: '堡垒加固',
      desc: '我方木墙更坚固，全员额外护甲 +15 HP',
      maxLevel: 3,
      baseCost: 80,
      stepCost: 60
    },

    // --- Tab 2: 招募与补给 (Recruits & Instant Battle Supplies) ---
    {
      id: 'recruit_lv1',
      tab: 'supplies',
      kind: 'recruit',
      tier: 1,
      icon: '🏹',
      name: '招募 Lv.1 蓝甲新兵',
      desc: '直接入驻城堡空位，可与同级弓手合成升级！',
      cost: 40
    },
    {
      id: 'recruit_lv2',
      tab: 'supplies',
      kind: 'recruit',
      tier: 2,
      icon: '⚔️',
      name: '招募 Lv.2 银盔精锐',
      desc: '直接获得 2 阶银盔射手，精准度与攻击力大幅提升！',
      cost: 80
    },
    {
      id: 'recruit_lv3',
      tab: 'supplies',
      kind: 'recruit',
      tier: 3,
      icon: '🌟',
      name: '招募 Lv.3 黄金射手',
      desc: '直接获得 3 阶黄金射手（暴击精通·爆头2.3倍）！',
      cost: 160
    },
    {
      id: 'recruit_lv4',
      tab: 'supplies',
      kind: 'recruit',
      tier: 4,
      icon: '👑',
      name: '招募 Lv.4 皇家神箭王',
      desc: '直接获得 4 阶双发神箭王，快速向 5~10 级进化！',
      cost: 300
    },
    {
      id: 'recruit_lv5',
      tab: 'supplies',
      kind: 'recruit',
      tier: 5,
      icon: '🗡️',
      name: '招募 Lv.5 破盾游侠',
      desc: '直接获得 5 阶破盾游侠（双发+无视盾牌格挡），冲刺 10 级神王！',
      cost: 520
    },
    {
      id: 'refresh_skills',
      tab: 'supplies',
      kind: 'consumable',
      icon: '🔋',
      name: '大招充能水晶',
      desc: '立即清零本局所有技能冷却（战斗中可随时使用）',
      cost: 50
    },
    {
      id: 'heal_army',
      tab: 'supplies',
      kind: 'consumable',
      icon: '💖',
      name: '全军恢复药水',
      desc: '立即为场上存活的所有蓝方英雄恢复满血',
      cost: 45
    },

    // --- Tab 3: 荣誉皮肤 (Cosmetic Unlocks) ---
    {
      id: 'skin_gold_castle',
      tab: 'skins',
      kind: 'skin',
      icon: '🏛️',
      name: '黄金皇家城堡',
      desc: '为蓝方城堡镀上闪耀金色城垛与皇家徽章！',
      cost: 160
    },
    {
      id: 'skin_star_arrows',
      tab: 'skins',
      kind: 'skin',
      icon: '✨',
      name: '星光金色箭尾',
      desc: '普通箭雨发射时绽放绚丽的金色星光拖尾！',
      cost: 120
    }
  ];

  // ===========================================================================
  // MATH QUIZ ENGINE (200以内加减法 + 9×9 乘法口诀)
  // ===========================================================================
  class MathQuizEngine {
    constructor() {
      this.mode = 'mixed'; // 'mixed' | 'addsub' | 'mul'
      this.current = null;
      this.sessionStreak = 0;
    }

    setMode(mode) {
      if (mode === 'mixed' || mode === 'addsub' || mode === 'mul') {
        this.mode = mode;
      }
      return this.nextQuestion();
    }

    _randInt(min, max) {
      return Math.floor(Math.random() * (max - min + 1)) + min;
    }

    /** Generate a fresh age-appropriate math problem */
    nextQuestion() {
      let kind = this.mode;
      if (kind === 'mixed') {
        kind = Math.random() < 0.5 ? 'addsub' : 'mul';
      }

      if (kind === 'mul') {
        // 9x9 Multiplication table (2..9 x 2..9 to avoid trivial 1x1)
        const a = this._randInt(2, 9);
        const b = this._randInt(2, 9);
        this.current = {
          kind: 'mul',
          tag: '✖️ 九九乘法',
          a,
          b,
          op: '×',
          text: a + ' × ' + b + ' = ?',
          answer: a * b
        };
      } else {
        // Addition or Subtraction strictly within 200 (results 0..200)
        const isAdd = Math.random() < 0.5;
        if (isAdd) {
          const sum = this._randInt(25, 200);
          const a = this._randInt(11, sum - 11);
          const b = sum - a;
          this.current = {
            kind: 'add',
            tag: '➕ 200以内加法',
            a,
            b,
            op: '+',
            text: a + ' + ' + b + ' = ?',
            answer: sum
          };
        } else {
          const a = this._randInt(28, 200);
          const b = this._randInt(11, a - 8);
          this.current = {
            kind: 'sub',
            tag: '➖ 200以内减法',
            a,
            b,
            op: '−',
            text: a + ' − ' + b + ' = ?',
            answer: a - b
          };
        }
      }

      return this.current;
    }

    /** Check user numeric answer; returns { correct, expected, reward, streak } */
    checkAnswer(inputStr) {
      if (!this.current) this.nextQuestion();
      const val = parseInt(String(inputStr).trim(), 10);
      const expected = this.current.answer;
      const correct = !isNaN(val) && val === expected;

      if (correct) {
        this.sessionStreak++;
        // Generous streak bonus so Qiuqiu gets super excited solving consecutive problems!
        const reward = this.sessionStreak >= 5 ? 40 : this.sessionStreak >= 3 ? 30 : 20;
        return {
          correct: true,
          expected,
          reward,
          streak: this.sessionStreak,
          expr: this.current.text.replace('?', String(expected))
        };
      } else {
        this.sessionStreak = 0;
        return {
          correct: false,
          expected,
          reward: 0,
          streak: 0,
          expr: this.current.text.replace('?', String(expected))
        };
      }
    }
  }

  // ===========================================================================
  // UNIFIED POINTS & MALL STORE MANAGER
  // ===========================================================================
  class StoreManager {
    constructor() {
      this.data = this._load();
      this.quiz = new MathQuizEngine();
    }

    _defaultData() {
      return {
        points: 80, // Starter points so Qiuqiu can immediately try recruiting & merging!
        totalEarned: 80,
        mathCorrect: 0,
        mathBestStreak: 0,
        unlockedLevel: 0,
        currentLevel: 0,
        stars: {},
        // 20 Blue Castle Archer Slots: null = empty, 1..10 = archer tier!
        // Starts with 3 x Lv.1 Archers ready to merge or fight!
        roster: [1, 1, 1].concat(new Array(ROSTER_SIZE - 3).fill(null)),
        upgrades: {
          damage: 0,
          armor: 0,
          skillPower: 0,
          fortify: 0
        },
        skins: {
          skin_gold_castle: false,
          skin_star_arrows: false
        },
        equippedSkins: {
          skin_gold_castle: false,
          skin_star_arrows: false
        },
        pointsLog: [
          { delta: 80, reason: '🎁 新手欢迎礼', ts: Date.now() }
        ]
      };
    }

    _load() {
      const def = this._defaultData();
      try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (raw) {
          const p = JSON.parse(raw);
          const merged = Object.assign({}, def, p);
          merged.upgrades = Object.assign({}, def.upgrades, p.upgrades || {});
          merged.skins = Object.assign({}, def.skins, p.skins || {});
          merged.equippedSkins = Object.assign({}, def.equippedSkins, p.equippedSkins || {});
          merged.stars = Object.assign({}, p.stars || {});
          if (!Array.isArray(merged.roster)) {
            merged.roster = def.roster.slice();
          } else if (merged.roster.length < ROSTER_SIZE) {
            // Preserve all existing recruited/evolved soldiers when upgrading 6 -> 20 slots!
            merged.roster = merged.roster.concat(new Array(ROSTER_SIZE - merged.roster.length).fill(null));
          } else if (merged.roster.length > ROSTER_SIZE) {
            merged.roster = merged.roster.slice(0, ROSTER_SIZE);
          }
          // Guarantee at least 1 archer exists so player can never be empty-handed
          if (!merged.roster.some((r) => r && r >= 1)) {
            merged.roster[0] = 1;
          }
          if (!Array.isArray(merged.pointsLog)) merged.pointsLog = def.pointsLog.slice();
          return merged;
        }
      } catch (_) {}
      return def;
    }

    save() {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(this.data));
      } catch (_) {}
    }

    getPoints() {
      return this.data.points;
    }

    addPoints(amount, reason) {
      const n = Math.max(0, Math.round(amount || 0));
      if (n <= 0) return;
      this.data.points += n;
      this.data.totalEarned += n;
      this._pushLog(+n, reason || '获得积分');
      this.save();
    }

    spendPoints(amount, reason) {
      const n = Math.max(0, Math.round(amount || 0));
      if (this.data.points < n) return false;
      this.data.points -= n;
      this._pushLog(-n, reason || '商城兑换');
      this.save();
      return true;
    }

    _pushLog(delta, reason) {
      this.data.pointsLog.unshift({ delta, reason, ts: Date.now() });
      if (this.data.pointsLog.length > 18) {
        this.data.pointsLog.length = 18;
      }
    }

    recordMathCorrect(reward, streak, expr) {
      this.data.mathCorrect = (this.data.mathCorrect || 0) + 1;
      if (streak > (this.data.mathBestStreak || 0)) {
        this.data.mathBestStreak = streak;
      }
      const bonusTag = streak >= 3 ? ' (🔥' + streak + '连对)' : '';
      this.addPoints(reward, '🧮 答对 ' + expr + bonusTag);
    }

    // --- Catalog Cost & Purchase Helpers ---
    getItem(itemId) {
      return MALL_CATALOG.find((it) => it.id === itemId) || null;
    }

    getUpgradeCost(upgradeId) {
      const it = this.getItem(upgradeId);
      if (!it) return 9999;
      const lv = this.data.upgrades[upgradeId] || 0;
      return it.baseCost + lv * it.stepCost;
    }

    getItemCost(item) {
      if (item.kind === 'upgrade') return this.getUpgradeCost(item.id);
      return item.cost || 0;
    }

    /** Roster Helpers (20 Castle Slots!) */
    getRoster() {
      return this.data.roster;
    }

    countArchers() {
      return this.data.roster.filter((s) => s && s >= 1).length;
    }

    findEmptySlot() {
      return this.data.roster.findIndex((s) => !s);
    }

    getDismissRefund(tier) {
      const info = ARCHER_TIERS[tier];
      return info && info.refund ? info.refund : 20;
    }

    /** Dismiss/remove a recruited soldier from a slot & refund ⭐ points! */
    dismissSlot(slotIdx) {
      if (slotIdx < 0 || slotIdx >= ROSTER_SIZE) return { ok: false, reason: '无效阵位' };
      const tier = this.data.roster[slotIdx];
      if (!tier) return { ok: false, reason: '该阵位本来就是空的哦！' };
      if (this.countArchers() <= 1) {
        return { ok: false, reason: '至少需要保留 1 名士兵守护城堡哦！' };
      }
      const info = ARCHER_TIERS[tier] || ARCHER_TIERS[1];
      const refund = this.getDismissRefund(tier);
      this.data.roster[slotIdx] = null;
      this.addPoints(refund, '🔄 删除 Lv.' + tier + ' ' + info.name + ' 返还');
      this.save();
      return { ok: true, slot: slotIdx, tier, refund, name: info.name };
    }

    /** Recruit an archer of given tier into the first empty castle slot */
    recruitArcher(tier, cost) {
      const slot = this.findEmptySlot();
      if (slot < 0) return { ok: false, reason: ROSTER_SIZE + ' 个阵位已满！可先合成或点「🗑️ 删除士兵」腾出空位！' };
      const defaultCosts = { 1: 40, 2: 80, 3: 160, 4: 300, 5: 520 };
      const price = cost !== undefined ? cost : defaultCosts[tier] || 40;
      if (!this.spendPoints(price, '🏹 招募 Lv.' + tier + ' 弓箭手')) {
        return { ok: false, reason: '积分不足，点击「🧮 答题赚积分」吧！' };
      }
      this.data.roster[slot] = tier;
      this.save();
      return { ok: true, slot, tier };
    }

    /** Merge or Swap two castle slots! Returns { action: 'merge' | 'swap' | 'none', targetSlot, newTier } */
    interactSlots(fromIdx, toIdx) {
      if (fromIdx === toIdx || fromIdx < 0 || toIdx < 0 || fromIdx >= ROSTER_SIZE || toIdx >= ROSTER_SIZE) {
        return { action: 'none' };
      }
      const a = this.data.roster[fromIdx];
      const b = this.data.roster[toIdx];
      if (!a) return { action: 'none' };

      // Same tier and below MAX_ARCHER_TIER (Lv.10) -> MERGE UP!
      if (b && a === b && a < MAX_ARCHER_TIER) {
        const newTier = a + 1;
        this.data.roster[fromIdx] = null;
        this.data.roster[toIdx] = newTier;
        this.save();
        return { action: 'merge', fromSlot: fromIdx, targetSlot: toIdx, newTier };
      }

      // Otherwise swap / move to empty slot
      this.data.roster[toIdx] = a;
      this.data.roster[fromIdx] = b || null;
      this.save();
      return { action: 'swap', fromSlot: fromIdx, targetSlot: toIdx };
    }

    /** Find and merge the lowest-tier mergeable pair automatically! */
    autoMergeOne() {
      for (let tier = 1; tier < MAX_ARCHER_TIER; tier++) {
        const indices = [];
        for (let i = 0; i < ROSTER_SIZE; i++) {
          if (this.data.roster[i] === tier) indices.push(i);
        }
        if (indices.length >= 2) {
          return this.interactSlots(indices[1], indices[0]);
        }
      }
      return { action: 'none' };
    }

    hasMergeablePair() {
      for (let tier = 1; tier < MAX_ARCHER_TIER; tier++) {
        let count = 0;
        for (let i = 0; i < ROSTER_SIZE; i++) {
          if (this.data.roster[i] === tier) count++;
        }
        if (count >= 2) return true;
      }
      return false;
    }

    /** Buy an upgrade or skin from the Mall */
    buyMallItem(itemId) {
      const item = this.getItem(itemId);
      if (!item) return { ok: false, reason: '商品不存在' };

      if (item.kind === 'upgrade') {
        const curLv = this.data.upgrades[item.id] || 0;
        if (curLv >= item.maxLevel) return { ok: false, reason: '已满级' };
        const cost = this.getUpgradeCost(item.id);
        if (!this.spendPoints(cost, '🏪 升级 ' + item.name + ' Lv.' + (curLv + 1))) {
          return { ok: false, reason: '积分不足，去答题赚积分吧！' };
        }
        this.data.upgrades[item.id] = curLv + 1;
        this.save();
        return { ok: true, kind: 'upgrade', item };
      }

      if (item.kind === 'recruit') {
        return this.recruitArcher(item.tier || 1, item.cost);
      }

      if (item.kind === 'skin') {
        if (this.data.skins[item.id]) {
          // Toggle equip
          this.data.equippedSkins[item.id] = !this.data.equippedSkins[item.id];
          this.save();
          return { ok: true, kind: 'skin_toggle', item, equipped: this.data.equippedSkins[item.id] };
        }
        if (!this.spendPoints(item.cost, '👑 兑换皮肤 ' + item.name)) {
          return { ok: false, reason: '积分不足，去答题赚积分吧！' };
        }
        this.data.skins[item.id] = true;
        this.data.equippedSkins[item.id] = true;
        this.save();
        return { ok: true, kind: 'skin_buy', item, equipped: true };
      }

      if (item.kind === 'consumable') {
        if (!this.spendPoints(item.cost, '🎁 兑换 ' + item.name)) {
          return { ok: false, reason: '积分不足，去答题赚积分吧！' };
        }
        return { ok: true, kind: 'consumable', item };
      }

      return { ok: false, reason: '未知商品类型' };
    }
  }

  global.QiuqiuMaxArcherTier = MAX_ARCHER_TIER;
  global.QiuqiuRosterSize = ROSTER_SIZE;
  global.QiuqiuArchersTiers = ARCHER_TIERS;
  global.QiuqiuMallCatalog = MALL_CATALOG;
  global.QiuqiuStore = new StoreManager();
})(window);
