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

  /** Archer tier stats (Lv.1 ~ Lv.4 Merge Evolution!) */
  const ARCHER_TIERS = {
    1: { tier: 1, name: '蓝甲新兵', icon: '🏹', hp: 85, dmg: 30, arrows: 1, color: '#3b9eff' },
    2: { tier: 2, name: '银盔精锐', icon: '⚔️', hp: 125, dmg: 45, arrows: 1, color: '#a8c6e8' },
    3: { tier: 3, name: '黄金射手', icon: '🌟', hp: 170, dmg: 66, arrows: 1, color: '#ffcb2e' },
    4: { tier: 4, name: '皇家神箭王', icon: '👑', hp: 230, dmg: 54, arrows: 2, color: '#ff70e0' }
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
      desc: '直接获得 2 阶银盔射手，战力大幅提升！',
      cost: 90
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
        // 6 Blue Castle Archer Slots: null = empty, 1..4 = archer tier!
        // Starts with 3 x Lv.1 Archers ready to merge or fight!
        roster: [1, 1, 1, null, null, null],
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
          if (!Array.isArray(merged.roster) || merged.roster.length !== 6) {
            merged.roster = def.roster.slice();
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

    /** Roster Helpers (6 Castle Slots!) */
    getRoster() {
      return this.data.roster;
    }

    findEmptySlot() {
      return this.data.roster.findIndex((s) => !s);
    }

    /** Recruit an archer of given tier (1 or 2) into the first empty castle slot */
    recruitArcher(tier, cost) {
      const slot = this.findEmptySlot();
      if (slot < 0) return { ok: false, reason: '城堡 6 个阵位已满，请先合成升级！' };
      const price = cost !== undefined ? cost : tier === 2 ? 90 : 40;
      if (!this.spendPoints(price, '🏹 招募 Lv.' + tier + ' 弓箭手')) {
        return { ok: false, reason: '积分不足，点击「🧮 答题赚积分」吧！' };
      }
      this.data.roster[slot] = tier;
      this.save();
      return { ok: true, slot, tier };
    }

    /** Merge or Swap two castle slots! Returns { action: 'merge' | 'swap' | 'none', targetSlot, newTier } */
    interactSlots(fromIdx, toIdx) {
      if (fromIdx === toIdx || fromIdx < 0 || toIdx < 0 || fromIdx >= 6 || toIdx >= 6) {
        return { action: 'none' };
      }
      const a = this.data.roster[fromIdx];
      const b = this.data.roster[toIdx];
      if (!a) return { action: 'none' };

      // Same tier and below Lv.4 -> MERGE UP!
      if (b && a === b && a < 4) {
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
      for (let tier = 1; tier <= 3; tier++) {
        const indices = [];
        for (let i = 0; i < 6; i++) {
          if (this.data.roster[i] === tier) indices.push(i);
        }
        if (indices.length >= 2) {
          return this.interactSlots(indices[1], indices[0]);
        }
      }
      return { action: 'none' };
    }

    hasMergeablePair() {
      for (let tier = 1; tier <= 3; tier++) {
        let count = 0;
        for (let i = 0; i < 6; i++) {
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

  global.QiuqiuArchersTiers = ARCHER_TIERS;
  global.QiuqiuMallCatalog = MALL_CATALOG;
  global.QiuqiuStore = new StoreManager();
})(window);
