/**
 * js/main.js
 * Wires HUD, Pre-battle Prep & Merge Grid (click-to-merge & drag-and-drop),
 * Unified Points Mall (3 tabs + points log), and Math Quiz Station
 * (200以内加减法 & 9×9 乘法口诀 with keypad + keyboard input).
 */
(function (global) {
  'use strict';

  window.addEventListener('DOMContentLoaded', function () {
    const Store = global.QiuqiuStore;
    const ArcherTiers = global.QiuqiuArchersTiers;
    const MAX_ARCHER_TIER = global.QiuqiuMaxArcherTier || 10;
    const ROSTER_SIZE = global.QiuqiuRosterSize || 20;
    const MallCatalog = global.QiuqiuMallCatalog;
    const Audio = global.QiuqiuAudio;

    const canvas = document.getElementById('game-canvas');
    const titleOverlay = document.getElementById('title-overlay');
    const resultModal = document.getElementById('result-modal');
    const levelModal = document.getElementById('level-modal');
    const shopModal = document.getElementById('shop-modal');
    const mathModal = document.getElementById('math-modal');

    // HUD elements
    const hudLevelNum = document.getElementById('hud-level-num');
    const hudLevelName = document.getElementById('hud-level-name');
    const hudBlueCount = document.getElementById('hud-blue-count');
    const hudRedCount = document.getElementById('hud-red-count');
    const vsFillBlue = document.getElementById('vs-fill-blue');
    const vsFillRed = document.getElementById('vs-fill-red');
    const hudPoints = document.getElementById('hud-points');
    const hudWind = document.getElementById('hud-wind');
    const turnBanner = document.getElementById('turn-banner');
    const levelTip = document.getElementById('level-tip');

    // Prep & Merge panel
    const prepPanel = document.getElementById('prep-panel');
    const prepTitle = document.getElementById('prep-title');
    const mergeGrid = document.getElementById('merge-grid');
    const prepToast = document.getElementById('prep-toast');
    const btnPrepRecruit = document.getElementById('btn-prep-recruit');
    const btnPrepAutoMerge = document.getElementById('btn-prep-automerge');
    const btnPrepDismiss = document.getElementById('btn-prep-dismiss');
    const btnPrepMath = document.getElementById('btn-prep-math');
    const btnPrepShop = document.getElementById('btn-prep-shop');
    const btnBeginBattle = document.getElementById('btn-begin-battle');

    // Skill bar & collapsible pill & first-shot aim hint
    const skillBar = document.getElementById('skill-bar');
    const skillTogglePill = document.getElementById('skill-toggle-pill');
    const stpIcon = document.getElementById('stp-icon');
    const stpLabel = document.getElementById('stp-label');
    const btnCloseSkillbar = document.getElementById('btn-close-skillbar');
    const aimGuideHint = document.getElementById('aim-guide-hint');
    const btnNormal = document.getElementById('skill-normal');
    const btnFire = document.getElementById('skill-fire');
    const btnCannon = document.getElementById('skill-cannon');
    const btnThor = document.getElementById('skill-thor');
    const btnMeteor = document.getElementById('skill-meteor');
    const btnFrost = document.getElementById('skill-frost');
    const btnDragon = document.getElementById('skill-dragon');
    const btnFirework = document.getElementById('skill-firework');
    const cdFire = document.getElementById('cd-fire');
    const cdCannon = document.getElementById('cd-cannon');
    const cdThor = document.getElementById('cd-thor');
    const lockThor = document.getElementById('lock-thor');
    const cdMeteor = document.getElementById('cd-meteor');
    const lockMeteor = document.getElementById('lock-meteor');
    const cdFrost = document.getElementById('cd-frost');
    const lockFrost = document.getElementById('lock-frost');
    const cdDragon = document.getElementById('cd-dragon');
    const lockDragon = document.getElementById('lock-dragon');
    const cdFirework = document.getElementById('cd-firework');
    const lockFirework = document.getElementById('lock-firework');

    // Drag overlay
    const dragOverlay = document.getElementById('drag-overlay');
    const dragLine = document.getElementById('drag-line');
    const dragStartDot = document.getElementById('drag-start-dot');
    const dragCurDot = document.getElementById('drag-cur-dot');
    const dragPill = document.getElementById('drag-pill');

    // Top controls
    const btnMute = document.getElementById('btn-mute');
    const btnRestart = document.getElementById('btn-restart');
    const btnLevels = document.getElementById('btn-levels');
    const btnShop = document.getElementById('btn-shop');
    const btnMath = document.getElementById('btn-math');
    const btnScout = document.getElementById('btn-scout');
    const btnCam = document.getElementById('btn-cam');

    // Unlocked Free-Camera Bar DOM (declared before QiuqiuGame constructor!)
    const camControlBar = document.getElementById('cam-control-bar');
    const camOrbitSlider = document.getElementById('cam-orbit-slider');
    const camOrbitVal = document.getElementById('cam-orbit-val');
    const camPresetBtns = document.querySelectorAll('.cam-preset-btn');
    const btnCamZoomIn = document.getElementById('btn-cam-zoom-in');
    const btnCamZoomOut = document.getElementById('btn-cam-zoom-out');
    const btnCamReset = document.getElementById('btn-cam-reset');
    const btnCamClose = document.getElementById('btn-cam-close');

    // Math Quiz DOM
    const mathPointsEl = document.getElementById('math-points');
    const mathCorrectEl = document.getElementById('math-correct');
    const mathStreakEl = document.getElementById('math-streak');
    const mathQTag = document.getElementById('math-q-tag');
    const mathQReward = document.getElementById('math-q-reward');
    const mathQText = document.getElementById('math-q-text');
    const mathInputDisplay = document.getElementById('math-input-display');
    const mathFeedback = document.getElementById('math-feedback');

    let latestState = null;
    let game = null;
    let selectedSlotIdx = -1;
    let dismissMode = false;
    let activeMallTab = 'upgrades';
    let mathInputBuffer = '';
    let mathLock = false;
    let prepToastTimer = null;
    let skillBarCollapsed = false;
    let hasDraggedOnce = false;

    const SKILL_META = {
      normal: { icon: '🏹', label: '普通箭雨' },
      fire: { icon: '🔥', label: '燃烧火箭' },
      cannon: { icon: '💣', label: '攻城巨炮' },
      thor: { icon: '⚡', label: '雷神之锤' },
      meteor: { icon: '☄️', label: '陨石天降' },
      frost: { icon: '❄️', label: '寒冰法师' },
      dragon: { icon: '🐉', label: '圣龙光矛' },
      firework: { icon: '🎆', label: '烟花巨箭' }
    };

    function syncSkillBarVisibility() {
      if (!latestState) return;
      const isBattle =
        latestState.state === 'PLAYER_AIM' ||
        latestState.state === 'PLAYER_FIRING' ||
        latestState.state === 'ENEMY_THINKING' ||
        latestState.state === 'ENEMY_FIRING';
      const isAim = latestState.state === 'PLAYER_AIM';

      if (!isBattle) {
        skillBar.classList.add('hidden');
        if (skillTogglePill) skillTogglePill.classList.add('hidden');
        if (aimGuideHint) aimGuideHint.classList.add('hidden');
        return;
      }

      const meta = SKILL_META[latestState.selectedSkill] || SKILL_META.normal;
      if (stpIcon) stpIcon.textContent = meta.icon;
      if (stpLabel) stpLabel.textContent = meta.label;

      skillBar.classList.toggle('hidden', skillBarCollapsed);
      if (skillTogglePill) {
        skillTogglePill.classList.toggle('hidden', !skillBarCollapsed);
      }
      if (aimGuideHint) {
        aimGuideHint.classList.toggle('hidden', !isAim || hasDraggedOnce);
      }
    }

    function showPrepToast(msg) {
      if (!prepToast) return;
      prepToast.textContent = msg;
      clearTimeout(prepToastTimer);
      prepToastTimer = setTimeout(() => {
        prepToast.textContent = '';
      }, 2600);
    }

    function updateSkillLockCd(btn, lockEl, cdEl, unlocked, alive, unlockText, cd, canPick) {
      if (!unlocked) {
        btn.disabled = true;
        lockEl.style.display = 'flex';
        lockEl.textContent = unlockText;
        cdEl.style.display = 'none';
      } else if (alive === false) {
        btn.disabled = true;
        lockEl.style.display = 'flex';
        lockEl.textContent = '已退场';
        cdEl.style.display = 'none';
      } else {
        lockEl.style.display = 'none';
        btn.disabled = !canPick || cd > 0;
        cdEl.style.display = cd > 0 ? 'flex' : 'none';
        if (cd > 0) cdEl.textContent = cd + '回合';
      }
    }

    // =========================================================================
    // RENDER 6-SLOT PREP & MERGE GRID (Lv.1 ~ Lv.10 + Dismiss / Remove!)
    // =========================================================================
    function handleDismissSlot(slotIdx) {
      if (!game || !latestState || latestState.state !== 'PREP') return;
      const res = game.dismissArcher(slotIdx);
      selectedSlotIdx = -1;
      dismissMode = false;
      if (res.ok) {
        showPrepToast('🗑️ 已删除 Lv.' + res.tier + ' ' + res.name + '，返还 +' + res.refund + ' ⭐！');
      } else {
        showPrepToast('💡 ' + (res.reason || '无法删除'));
      }
      renderMergeGrid();
    }

    function renderMergeGrid() {
      if (!latestState || !mergeGrid) return;
      const roster = latestState.roster || [];
      const archerCount = roster.filter((t) => t && t >= 1).length;
      if (latestState.state !== 'PREP') {
        dismissMode = false;
        selectedSlotIdx = -1;
      }
      if (archerCount <= 1) dismissMode = false;
      if (selectedSlotIdx >= 0 && !roster[selectedSlotIdx]) selectedSlotIdx = -1;

      mergeGrid.innerHTML = '';

      if (prepTitle) {
        prepTitle.textContent =
          '🏰 战前布阵与合成（已部署 ' + archerCount + '/' + ROSTER_SIZE + ' · 最高 Lv.10 圣光神王）';
      }

      // Count each tier so mergeable pairs light up with a helpful "可合" badge!
      const tierCounts = {};
      roster.forEach((t) => {
        if (t && t < MAX_ARCHER_TIER) tierCounts[t] = (tierCounts[t] || 0) + 1;
      });

      for (let i = 0; i < ROSTER_SIZE; i++) {
        const tier = roster[i];
        const cell = document.createElement('button');
        cell.type = 'button';
        cell.dataset.slot = String(i);

        if (tier) {
          const info = ArcherTiers[tier] || ArcherTiers[1];
          const canMerge = !dismissMode && tier < MAX_ARCHER_TIER && tierCounts[tier] >= 2;
          const showRemove = archerCount > 1;
          cell.className =
            'merge-slot filled tier-' +
            tier +
            (canMerge ? ' can-merge' : '') +
            (dismissMode ? ' dismiss-target' : '') +
            (selectedSlotIdx === i ? ' selected' : '');
          cell.draggable = !dismissMode;
          cell.title =
            'Lv.' +
            tier +
            ' ' +
            info.name +
            ' | HP ' +
            info.hp +
            ' | ' +
            info.arrows +
            '箭×' +
            info.dmg +
            '伤 | ' +
            (info.perk || '');
          cell.innerHTML =
            (canMerge ? '<span class="ms-merge-dot">可合</span>' : '') +
            (showRemove ? '<span class="ms-remove-btn" title="删除该士兵并返还积分">✕</span>' : '') +
            '<span class="ms-icon">' +
            info.icon +
            '</span><span class="ms-lv">Lv.' +
            tier +
            '</span><span class="ms-name">' +
            info.name +
            '</span>';

          // Direct corner ✕ click removes this soldier safely!
          const rmBadge = cell.querySelector('.ms-remove-btn');
          if (rmBadge) {
            rmBadge.addEventListener('click', function (ev) {
              ev.stopPropagation();
              handleDismissSlot(i);
            });
          }
        } else {
          cell.className = 'merge-slot' + (selectedSlotIdx === i ? ' selected' : '');
          cell.innerHTML = '<span class="ms-empty">＋ 空位</span>';
        }

        // Click / Tap to select, merge, swap, or dismiss (when in dismissMode)!
        cell.addEventListener('click', function () {
          if (!game || latestState.state !== 'PREP') return;
          if (dismissMode) {
            if (!tier) {
              dismissMode = false;
              renderMergeGrid();
              return;
            }
            handleDismissSlot(i);
            return;
          }
          if (selectedSlotIdx < 0) {
            if (!tier) {
              showPrepToast('点击「招募新兵」或「商城」可入驻空位！');
              return;
            }
            selectedSlotIdx = i;
            Audio.playUiClick();
            const info = ArcherTiers[tier] || ArcherTiers[1];
            showPrepToast(
              info.icon +
                ' Lv.' +
                tier +
                ' ' +
                info.name +
                ' · ' +
                info.arrows +
                '箭×' +
                info.dmg +
                '伤 · ' +
                (info.perk || '')
            );
            renderMergeGrid();
          } else if (selectedSlotIdx === i) {
            selectedSlotIdx = -1;
            renderMergeGrid();
          } else {
            const from = selectedSlotIdx;
            selectedSlotIdx = -1;
            const res = game.interactRosterSlots(from, i);
            if (res.action === 'merge') {
              const info = ArcherTiers[res.newTier];
              showPrepToast(
                '✨ 进化 Lv.' +
                  res.newTier +
                  ' ' +
                  info.name +
                  '！' +
                  (info.perk ? '（' + info.perk + '）' : '')
              );
            }
          }
        });

        // Desktop HTML5 Drag-and-Drop Merge!
        cell.addEventListener('dragstart', function (e) {
          if (!tier || dismissMode) {
            e.preventDefault();
            return;
          }
          e.dataTransfer.setData('text/plain', String(i));
          selectedSlotIdx = i;
        });
        cell.addEventListener('dragover', function (e) {
          e.preventDefault();
          cell.classList.add('drag-over');
        });
        cell.addEventListener('dragleave', function () {
          cell.classList.remove('drag-over');
        });
        cell.addEventListener('drop', function (e) {
          e.preventDefault();
          cell.classList.remove('drag-over');
          const from = parseInt(e.dataTransfer.getData('text/plain'), 10);
          selectedSlotIdx = -1;
          if (!isNaN(from) && from !== i && game) {
            const res = game.interactRosterSlots(from, i);
            if (res.action === 'merge') {
              const info = ArcherTiers[res.newTier];
              showPrepToast(
                '✨ 进化 Lv.' +
                  res.newTier +
                  ' ' +
                  info.name +
                  '！' +
                  (info.perk ? '（' + info.perk + '）' : '')
              );
            }
          }
        });

        mergeGrid.appendChild(cell);
      }

      btnPrepAutoMerge.disabled = !latestState.hasMergeablePair;
      btnPrepAutoMerge.classList.toggle('glow', !!latestState.hasMergeablePair);
      btnPrepRecruit.disabled = !latestState.hasEmptySlot;

      if (btnPrepDismiss) {
        const canDismiss = archerCount > 1;
        btnPrepDismiss.disabled = !canDismiss;
        if (!canDismiss) {
          btnPrepDismiss.textContent = '🗑️ 删除士兵';
          btnPrepDismiss.classList.remove('active-dismiss');
        } else if (selectedSlotIdx >= 0 && roster[selectedSlotIdx]) {
          const selTier = roster[selectedSlotIdx];
          const refund = Store.getDismissRefund(selTier);
          btnPrepDismiss.textContent = '🗑️ 删除 Lv.' + selTier + ' (+' + refund + '⭐)';
          btnPrepDismiss.classList.add('active-dismiss');
        } else if (dismissMode) {
          btnPrepDismiss.textContent = '✕ 取消删除';
          btnPrepDismiss.classList.add('active-dismiss');
        } else {
          btnPrepDismiss.textContent = '🗑️ 删除士兵';
          btnPrepDismiss.classList.remove('active-dismiss');
        }
      }
    }

    // =========================================================================
    // INIT 3D GAME ENGINE
    // =========================================================================
    game = new global.QiuqiuGame(canvas, {
      onStateChange: function (st) {
        latestState = st;
        hudLevelNum.textContent = '第 ' + st.levelData.id + ' 关';
        hudLevelName.textContent = st.levelData.name;
        hudBlueCount.textContent = st.blueAlive;
        hudRedCount.textContent = st.redAlive;
        if (vsFillBlue && vsFillRed) {
          const total = Math.max(1, st.blueAlive + st.redAlive);
          const bluePct = Math.max(22, Math.min(78, Math.round((st.blueAlive / total) * 100)));
          vsFillBlue.style.width = bluePct + '%';
          vsFillRed.style.width = 100 - bluePct + '%';
        }
        hudPoints.textContent = st.points;
        levelTip.textContent =
          st.state === 'PREP'
            ? '点击两个同级弓手即可二合一进化，积分不够点「🧮 赚积分」！'
            : st.levelData.subtitle;

        if (hudWind) {
          if (Math.abs(st.wind || 0) >= 0.2 && st.state !== 'PREP') {
            const dir = st.wind > 0 ? '顺风 ➡️' : '逆风 ⬅️';
            hudWind.style.display = 'inline-flex';
            hudWind.textContent = '💨 ' + dir + ' ' + Math.abs(st.wind).toFixed(1);
          } else {
            hudWind.style.display = 'none';
          }
        }

        // Toggle Prep Panel vs Battle Skill Bar
        const isPrep = st.state === 'PREP';
        const isBattle =
          st.state === 'PLAYER_AIM' ||
          st.state === 'PLAYER_FIRING' ||
          st.state === 'ENEMY_THINKING' ||
          st.state === 'ENEMY_FIRING';

        prepPanel.classList.toggle('hidden', !isPrep);
        syncSkillBarVisibility();
        if (!isPrep) selectedSlotIdx = -1;

        // Turn banner
        turnBanner.classList.remove('turn-blue', 'turn-red', 'turn-hidden');
        if (st.state === 'PREP') {
          turnBanner.textContent = '🛠️ 战前布阵与合成阶段';
          turnBanner.classList.add('turn-blue');
        } else if (st.state === 'PLAYER_AIM') {
          turnBanner.textContent = st.levelData.isBoss
            ? '👑 BOSS 战！向后拖拽拉弓瞄准'
            : '🏹 轮到球球发射！向后拖拽拉弓';
          turnBanner.classList.add('turn-blue');
        } else if (st.state === 'PLAYER_FIRING') {
          turnBanner.textContent = '✨ 火力全开！';
          turnBanner.classList.add('turn-blue');
        } else if (st.state === 'ENEMY_THINKING' || st.state === 'ENEMY_FIRING') {
          turnBanner.textContent = '🛡️ 红方反击中！小心掩护';
          turnBanner.classList.add('turn-red');
        } else {
          turnBanner.classList.add('turn-hidden');
        }

        // Skill bar states
        btnNormal.classList.toggle('active', st.selectedSkill === 'normal');
        btnFire.classList.toggle('active', st.selectedSkill === 'fire');
        if (btnCannon) btnCannon.classList.toggle('active', st.selectedSkill === 'cannon');
        btnThor.classList.toggle('active', st.selectedSkill === 'thor');
        if (btnMeteor) btnMeteor.classList.toggle('active', st.selectedSkill === 'meteor');
        btnFrost.classList.toggle('active', st.selectedSkill === 'frost');
        if (btnDragon) btnDragon.classList.toggle('active', st.selectedSkill === 'dragon');
        btnFirework.classList.toggle('active', st.selectedSkill === 'firework');

        const canPick = st.state === 'PLAYER_AIM';
        btnNormal.disabled = !canPick;

        const fireCd = st.cooldowns.fire || 0;
        btnFire.disabled = !canPick || fireCd > 0;
        cdFire.style.display = fireCd > 0 ? 'flex' : 'none';
        if (fireCd > 0) cdFire.textContent = fireCd + '回合';

        if (btnCannon && cdCannon) {
          const cannonCd = st.cooldowns.cannon || 0;
          btnCannon.disabled = !canPick || cannonCd > 0;
          cdCannon.style.display = cannonCd > 0 ? 'flex' : 'none';
          if (cannonCd > 0) cdCannon.textContent = cannonCd + '回合';
        }

        updateSkillLockCd(btnThor, lockThor, cdThor, st.thorUnlocked, st.thorAlive, '🔒第2关', st.cooldowns.thor || 0, canPick);
        if (btnMeteor && lockMeteor && cdMeteor) {
          updateSkillLockCd(btnMeteor, lockMeteor, cdMeteor, st.meteorUnlocked, true, '🔒第3关', st.cooldowns.meteor || 0, canPick);
        }
        updateSkillLockCd(btnFrost, lockFrost, cdFrost, st.frostUnlocked, st.wizardAlive, '🔒第4关', st.cooldowns.frost || 0, canPick);
        if (btnDragon && lockDragon && cdDragon) {
          updateSkillLockCd(btnDragon, lockDragon, cdDragon, st.dragonUnlocked, true, '🔒第5关', st.cooldowns.dragon || 0, canPick);
        }
        updateSkillLockCd(btnFirework, lockFirework, cdFirework, st.fireworkUnlocked, true, '🔒第6关', st.cooldowns.firework || 0, canPick);

        if (btnScout) {
          btnScout.classList.toggle('active-toggle', !!st.scoutingEnemy);
          btnScout.style.display = st.cameraMode === 'original' ? 'inline-flex' : 'none';
        }
        if (btnCam) {
          const isCustomCam = Math.abs(st.camOrbit || 0) > 0.05 || Math.abs((st.camZoom || 1) - 1) > 0.05;
          btnCam.classList.toggle('active-toggle', isCustomCam || (camControlBar && !camControlBar.classList.contains('hidden')));
        }
        syncCameraBarUI(st);

        renderMergeGrid();
        renderMallItems();
        refreshMathStats();
      },

      onDragUpdate: function (d) {
        if (!d.active) {
          document.body.classList.remove('is-aiming');
          dragOverlay.style.display = 'none';
          return;
        }
        document.body.classList.add('is-aiming');
        // Auto-collapse skill bar & hide first-shot hint as soon as player drags!
        hasDraggedOnce = true;
        if (aimGuideHint) aimGuideHint.classList.add('hidden');
        if (!skillBarCollapsed) {
          skillBarCollapsed = true;
          syncSkillBarVisibility();
        }
        dragOverlay.style.display = 'block';
        dragStartDot.style.left = d.startX + 'px';
        dragStartDot.style.top = d.startY + 'px';
        dragCurDot.style.left = d.curX + 'px';
        dragCurDot.style.top = d.curY + 'px';
        dragLine.setAttribute('x1', d.startX);
        dragLine.setAttribute('y1', d.startY);
        dragLine.setAttribute('x2', d.curX);
        dragLine.setAttribute('y2', d.curY);

        // Keep #drag-pill cleanly anchored at the bottom center (via CSS) so it NEVER blocks the trajectory arc!
        dragPill.classList.remove('pill-cancel', 'pill-lock-head', 'pill-lock-hit');
        if (d.valid) {
          const iconMap = {
            thor: '⚡',
            frost: '❄️',
            firework: '🎆',
            fire: '🔥',
            cannon: '💣',
            meteor: '☄️',
            dragon: '🐉',
            normal: '🏹'
          };
          const stats = '仰角 ' + d.angleDeg + '° · 力度 ' + d.powerPct + '%';
          if (d.hitKind === 'headshot') {
            dragPill.textContent = '🎯 爆头锁定！' + stats;
            dragPill.classList.add('pill-lock-head');
          } else if (d.hitKind === 'tnt') {
            dragPill.textContent = '💥 锁定炸药桶！' + stats;
            dragPill.classList.add('pill-lock-head');
          } else if (d.hitKind === 'enemy') {
            dragPill.textContent = '🎯 锁定敌人！' + stats;
            dragPill.classList.add('pill-lock-hit');
          } else {
            dragPill.textContent = (iconMap[d.skill] || '🏹') + ' ' + stats;
          }
        } else {
          dragPill.textContent = '向后下方拖拽拉弓（松手取消）';
          dragPill.classList.add('pill-cancel');
        }
      },

      onLevelEnd: function (res) {
        const titleEl = document.getElementById('result-title');
        const subEl = document.getElementById('result-subtitle');
        const badgeEl = document.getElementById('result-badge');
        const starsEl = document.getElementById('result-stars');
        const rewardEl = document.getElementById('result-reward');
        const btnPrimary = document.getElementById('btn-result-primary');
        const btnMathRes = document.getElementById('btn-result-math');
        const btnSecondary = document.getElementById('btn-result-secondary');

        if (res.victory) {
          badgeEl.textContent = res.isFinalLevel ? '👑' : '🏆';
          starsEl.style.display = 'block';
          starsEl.textContent = '⭐'.repeat(res.stars) + '☆'.repeat(3 - res.stars);
          titleEl.textContent = res.isFinalLevel ? '球球通关啦！全岛城堡之王！' : '大获全胜！';
          titleEl.className = 'modal-title title-win';
          subEl.textContent = res.isFinalLevel
            ? '太厉害了球球！你征服了八大奇幻世界全部 30 座堡垒！'
            : '第 ' + res.level.id + ' 关「' + res.level.name + '」挑战成功！';
          rewardEl.style.display = 'inline-flex';
          rewardEl.textContent = '⭐ 本关战利品 +' + res.totalPointsEarned + ' 积分';
          btnPrimary.textContent = res.isFinalLevel ? '🎉 再玩一遍' : '➡️ 下一关';
          btnPrimary.onclick = function () {
            resultModal.classList.add('hidden');
            game.nextLevel();
          };
        } else {
          badgeEl.textContent = '💪';
          starsEl.style.display = 'none';
          titleEl.textContent = '差一点点就赢啦！';
          titleEl.className = 'modal-title title-lose';
          subEl.textContent = '别灰心球球！去做几道数学题赚积分，合成更强弓箭手再战！';
          rewardEl.style.display = 'none';
          btnPrimary.textContent = '🔄 重新布阵';
          btnPrimary.onclick = function () {
            resultModal.classList.add('hidden');
            game.restartLevel();
          };
        }

        btnMathRes.onclick = function () {
          resultModal.classList.add('hidden');
          openMathModal();
        };
        btnSecondary.onclick = function () {
          resultModal.classList.add('hidden');
          openShopModal();
        };

        resultModal.classList.remove('hidden');
      }
    });

    // =========================================================================
    // PREP & TOP BAR ACTIONS
    // =========================================================================
    document.getElementById('btn-start-game').addEventListener('click', function () {
      titleOverlay.classList.add('hidden');
      game.startGame();
    });

    let bossRibbonTimer = null;
    function flashBossRibbon(levelName) {
      const el = document.getElementById('boss-ribbon');
      const txt = document.getElementById('boss-ribbon-text');
      if (!el || !txt) return;
      txt.textContent = levelName + ' · BOSS 降临！';
      el.classList.remove('hidden');
      // Restart CSS animation cleanly
      void el.offsetWidth;
      clearTimeout(bossRibbonTimer);
      bossRibbonTimer = setTimeout(() => el.classList.add('hidden'), 2450);
    }

    btnBeginBattle.addEventListener('click', function () {
      // On short landscape phones, start with skill bar collapsed into compact pill so battlefield stays wide open!
      skillBarCollapsed = window.innerHeight <= 480;
      game.beginBattle();
      if (latestState && latestState.levelData && latestState.levelData.isBoss) {
        flashBossRibbon(latestState.levelData.name.replace('👑 ', ''));
      }
    });

    btnPrepRecruit.addEventListener('click', function () {
      const res = game.recruitArcher(1, 40);
      if (res.ok) showPrepToast('🏹 招募成功！点两个同级弓手即可合成！');
      else showPrepToast(res.reason);
    });

    btnPrepAutoMerge.addEventListener('click', function () {
      dismissMode = false;
      const res = game.autoMerge();
      if (res.action === 'merge') {
        const info = ArcherTiers[res.newTier];
        showPrepToast('✨ 合成成功！进化为 Lv.' + res.newTier + ' ' + info.name + '（' + (info.perk || '') + '）！');
      } else {
        showPrepToast('暂无同级弓手，先招募或做题赚积分吧！');
      }
    });

    if (btnPrepDismiss) {
      btnPrepDismiss.addEventListener('click', function () {
        if (!game || !latestState || latestState.state !== 'PREP') return;
        Audio.unlock();
        Audio.playUiClick();
        const roster = latestState.roster || [];
        if (selectedSlotIdx >= 0 && roster[selectedSlotIdx]) {
          handleDismissSlot(selectedSlotIdx);
          return;
        }
        dismissMode = !dismissMode;
        if (dismissMode) {
          showPrepToast('🗑️ 点击任意士兵卡片即可删除并返还 ⭐ 积分！');
        } else {
          showPrepToast('已退出删除模式');
        }
        renderMergeGrid();
      });
    }

    btnPrepMath.addEventListener('click', openMathModal);
    btnPrepShop.addEventListener('click', openShopModal);

    btnMute.addEventListener('click', function () {
      Audio.unlock();
      const muted = Audio.toggleMute();
      btnMute.textContent = muted ? '🔇' : '🔊';
      if (!muted) Audio.playUiClick();
    });

    btnRestart.addEventListener('click', function () {
      resultModal.classList.add('hidden');
      levelModal.classList.add('hidden');
      shopModal.classList.add('hidden');
      mathModal.classList.add('hidden');
      game.restartLevel();
    });

    function syncCameraBarUI(st) {
      if (!st || !camOrbitSlider) return;
      const orbit = typeof st.camOrbit === 'number' ? st.camOrbit : 0;
      const sliderVal = Math.round(orbit * 100);
      if (document.activeElement !== camOrbitSlider) {
        camOrbitSlider.value = String(sliderVal);
      }
      if (camOrbitVal) {
        camOrbitVal.textContent = Math.round(orbit * 90) + '°';
      }
      camPresetBtns.forEach(function (b) {
        const target = parseFloat(b.dataset.orbit);
        b.classList.toggle('active', Math.abs(orbit - target) <= 0.16);
      });
    }

    if (btnScout) btnScout.addEventListener('click', () => game.toggleScoutEnemy());
    if (btnCam) {
      btnCam.addEventListener('click', function () {
        Audio.unlock();
        Audio.playUiClick();
        if (camControlBar) {
          camControlBar.classList.toggle('hidden');
          const open = !camControlBar.classList.contains('hidden');
          const isCustomCam = latestState && (Math.abs(latestState.camOrbit || 0) > 0.05 || Math.abs((latestState.camZoom || 1) - 1) > 0.05);
          btnCam.classList.toggle('active-toggle', open || isCustomCam);
          if (latestState) syncCameraBarUI(latestState);
        } else {
          game.toggleCameraMode();
        }
      });
    }
    if (camOrbitSlider) {
      camOrbitSlider.addEventListener('input', function () {
        const v = parseInt(camOrbitSlider.value, 10) / 100;
        game.setCamOrbit(v);
      });
    }
    camPresetBtns.forEach(function (btn) {
      btn.addEventListener('click', function () {
        Audio.unlock();
        Audio.playUiClick();
        game.setCamOrbit(parseFloat(btn.dataset.orbit));
      });
    });
    if (btnCamZoomIn) {
      btnCamZoomIn.addEventListener('click', function () {
        Audio.unlock();
        Audio.playUiClick();
        game.adjustCamZoom(-0.12);
      });
    }
    if (btnCamZoomOut) {
      btnCamZoomOut.addEventListener('click', function () {
        Audio.unlock();
        Audio.playUiClick();
        game.adjustCamZoom(0.12);
      });
    }
    if (btnCamReset) {
      btnCamReset.addEventListener('click', function () {
        game.resetFreeCamera();
      });
    }
    if (btnCamClose && camControlBar) {
      btnCamClose.addEventListener('click', function () {
        Audio.unlock();
        Audio.playUiClick();
        camControlBar.classList.add('hidden');
        const isCustomCam = latestState && (Math.abs(latestState.camOrbit || 0) > 0.05 || Math.abs((latestState.camZoom || 1) - 1) > 0.05);
        if (btnCam) btnCam.classList.toggle('active-toggle', !!isCustomCam);
      });
    }
    btnMath.addEventListener('click', openMathModal);
    btnShop.addEventListener('click', openShopModal);

    function handleSkillPick(skillKey) {
      game.selectSkill(skillKey);
      // Clicking any skill icon selects it AND smoothly collapses the bar into the compact bottom pill
      // so the player immediately gets a clear full-screen canvas to drag & shoot!
      if (latestState && latestState.state === 'PLAYER_AIM') {
        skillBarCollapsed = true;
        syncSkillBarVisibility();
      }
    }

    btnNormal.addEventListener('click', () => handleSkillPick('normal'));
    btnFire.addEventListener('click', () => handleSkillPick('fire'));
    if (btnCannon) btnCannon.addEventListener('click', () => handleSkillPick('cannon'));
    btnThor.addEventListener('click', () => handleSkillPick('thor'));
    if (btnMeteor) btnMeteor.addEventListener('click', () => handleSkillPick('meteor'));
    btnFrost.addEventListener('click', () => handleSkillPick('frost'));
    if (btnDragon) btnDragon.addEventListener('click', () => handleSkillPick('dragon'));
    btnFirework.addEventListener('click', () => handleSkillPick('firework'));

    if (btnCloseSkillbar) {
      btnCloseSkillbar.addEventListener('click', function () {
        Audio.unlock();
        Audio.playUiClick();
        skillBarCollapsed = true;
        syncSkillBarVisibility();
      });
    }

    if (skillTogglePill) {
      skillTogglePill.addEventListener('click', function () {
        Audio.unlock();
        Audio.playUiClick();
        skillBarCollapsed = false;
        syncSkillBarVisibility();
      });
    }

    // =========================================================================
    // LEVEL SELECT MODAL
    // =========================================================================
    function openLevelModal() {
      Audio.unlock();
      Audio.playUiClick();
      const grid = document.getElementById('level-grid');
      grid.innerHTML = '';
      const biomeIcons = {
        meadow: '🏝️海岛',
        desert: '🏜️沙漠',
        snow: '❄️雪原',
        volcano: '🌋火山',
        sakura: '🌸樱花',
        jungle: '🌴丛林',
        starlight: '🌌星夜',
        skyisland: '☁️云端'
      };

      global.QiuqiuLevels.forEach(function (lvl, idx) {
        const btn = document.createElement('button');
        const earnedStars = (latestState && latestState.stars && latestState.stars[lvl.id]) || 0;
        const starStr = earnedStars > 0 ? '⭐'.repeat(earnedStars) : '☆☆☆';
        btn.className =
          'level-card' +
          (latestState && latestState.levelIndex === idx ? ' current' : '') +
          (lvl.isBoss ? ' boss-card' : '');
        btn.innerHTML =
          '<div class="lc-top"><span class="lc-num">第 ' +
          lvl.id +
          ' 关</span><span class="lc-stars">' +
          starStr +
          '</span></div><div class="lc-name">' +
          lvl.name +
          '</div><span class="lc-tag">' +
          (biomeIcons[lvl.biome] || '🏝️海岛') +
          '</span>' +
          (lvl.isBoss ? ' <span class="lc-tag lc-boss">👑BOSS</span>' : '');
        btn.addEventListener('click', function () {
          levelModal.classList.add('hidden');
          titleOverlay.classList.add('hidden');
          resultModal.classList.add('hidden');
          game.selectLevel(idx);
        });
        grid.appendChild(btn);
      });
      levelModal.classList.remove('hidden');
    }

    btnLevels.addEventListener('click', openLevelModal);
    document.getElementById('btn-close-levels').addEventListener('click', () => levelModal.classList.add('hidden'));

    // =========================================================================
    // UNIFIED POINTS MALL MODAL
    // =========================================================================
    function setMallNotice(text) {
      const el = document.getElementById('mall-notice');
      if (el) el.textContent = text || '';
    }

    function openShopModal() {
      Audio.unlock();
      Audio.playUiClick();
      mathModal.classList.add('hidden');
      setMallNotice('');
      renderMallItems();
      shopModal.classList.remove('hidden');
    }

    document.querySelectorAll('.mall-tab').forEach(function (tabBtn) {
      tabBtn.addEventListener('click', function () {
        Audio.playUiClick();
        activeMallTab = tabBtn.dataset.tab;
        document.querySelectorAll('.mall-tab').forEach((b) => b.classList.toggle('active', b === tabBtn));
        setMallNotice('');
        renderMallItems();
      });
    });

    function renderMallItems() {
      if (!latestState || !game) return;
      const shopPtsEl = document.getElementById('shop-points');
      if (shopPtsEl) shopPtsEl.textContent = latestState.points;

      const list = document.getElementById('shop-list');
      if (!list) return;
      list.innerHTML = '';

      const filtered = MallCatalog.filter((it) => it.tab === activeMallTab);
      filtered.forEach(function (it) {
        const row = document.createElement('div');
        row.className = 'shop-row';

        let lvTag = '';
        let btnText = '';
        let btnClass = 'btn-buy';
        let disabled = false;

        if (it.kind === 'upgrade') {
          const curLv = (latestState.upgrades && latestState.upgrades[it.id]) || 0;
          const maxed = curLv >= it.maxLevel;
          const cost = Store.getUpgradeCost(it.id);
          lvTag = ' <span class="shop-lv">Lv.' + curLv + '/' + it.maxLevel + '</span>';
          if (maxed) {
            btnText = '已满级';
            btnClass += ' maxed';
            disabled = true;
          } else {
            btnText = '⭐ ' + cost;
            if (latestState.points < cost) btnClass += ' disabled';
          }
        } else if (it.kind === 'skin') {
          const owned = !!(latestState.skins && latestState.skins[it.id]);
          const equipped = !!(latestState.equippedSkins && latestState.equippedSkins[it.id]);
          if (owned) {
            btnText = equipped ? '已装备' : '装备';
            btnClass += equipped ? ' maxed' : '';
          } else {
            btnText = '⭐ ' + it.cost;
            if (latestState.points < it.cost) btnClass += ' disabled';
          }
        } else {
          btnText = '⭐ ' + it.cost;
          if (latestState.points < it.cost) btnClass += ' disabled';
        }

        row.innerHTML =
          '<div class="shop-icon">' +
          it.icon +
          '</div><div class="shop-info"><div class="shop-name">' +
          it.name +
          lvTag +
          '</div><div class="shop-desc">' +
          it.desc +
          '</div></div>';

        const buyBtn = document.createElement('button');
        buyBtn.className = btnClass;
        buyBtn.disabled = disabled;
        buyBtn.textContent = btnText;
        buyBtn.addEventListener('click', function () {
          const res = game.buyMallItem(it.id);
          if (res.ok) {
            if (res.kind === 'skin_toggle') {
              setMallNotice(res.equipped ? '✅ 已装备「' + it.name + '」！' : '已卸下「' + it.name + '」');
            } else {
              setMallNotice('🎉 兑换成功：' + it.name + '！');
            }
          } else {
            setMallNotice('💡 ' + (res.reason || '积分不足，点击上方「🧮 答题赚积分」吧！'));
          }
        });

        row.appendChild(buyBtn);
        list.appendChild(row);
      });

      // On the Skins & Ledger tab, also display recent Points History!
      if (activeMallTab === 'skins') {
        const logBox = document.createElement('div');
        logBox.className = 'points-log-box';
        const logs = latestState.pointsLog || [];
        let html =
          '<div class="points-log-title">📊 球球积分明细（累计答对 ' +
          (latestState.mathCorrect || 0) +
          ' 题 · 最高连对 ' +
          (latestState.mathBestStreak || 0) +
          ' 题）</div>';
        if (logs.length === 0) {
          html += '<div class="points-log-item"><span>暂无记录</span></div>';
        } else {
          logs.slice(0, 8).forEach(function (entry) {
            const cls = entry.delta >= 0 ? 'pl-plus' : 'pl-minus';
            const sign = entry.delta >= 0 ? '+' : '';
            html +=
              '<div class="points-log-item"><span>' +
              entry.reason +
              '</span><span class="' +
              cls +
              '">' +
              sign +
              entry.delta +
              ' ⭐</span></div>';
          });
        }
        logBox.innerHTML = html;
        list.appendChild(logBox);
      }
    }

    document.getElementById('btn-mall-goto-math').addEventListener('click', function () {
      shopModal.classList.add('hidden');
      openMathModal();
    });

    document.getElementById('btn-close-shop').addEventListener('click', function () {
      shopModal.classList.add('hidden');
      if (latestState && (latestState.state === 'VICTORY' || latestState.state === 'DEFEAT')) {
        resultModal.classList.remove('hidden');
      }
    });

    // =========================================================================
    // MATH QUIZ STATION MODAL (200以内加减法 & 9×9 乘法口诀)
    // =========================================================================
    function refreshMathStats() {
      if (mathPointsEl) mathPointsEl.textContent = Store.getPoints();
      if (mathCorrectEl) mathCorrectEl.textContent = Store.data.mathCorrect || 0;
      if (mathStreakEl) mathStreakEl.textContent = Store.quiz.sessionStreak || 0;
      if (mathQReward) {
        const nextReward = Store.quiz.sessionStreak >= 4 ? 40 : Store.quiz.sessionStreak >= 2 ? 30 : 20;
        mathQReward.textContent = '答对 +' + nextReward + ' ⭐';
      }
    }

    function renderMathInput() {
      if (!mathInputDisplay) return;
      if (mathInputBuffer.length === 0) {
        mathInputDisplay.textContent = '请输入答案';
        mathInputDisplay.classList.add('empty');
      } else {
        mathInputDisplay.textContent = mathInputBuffer;
        mathInputDisplay.classList.remove('empty');
      }
    }

    function loadNextMathQuestion() {
      const q = Store.quiz.nextQuestion();
      mathInputBuffer = '';
      mathLock = false;
      mathQTag.textContent = q.tag;
      mathQText.textContent = q.text;
      mathFeedback.textContent = '';
      mathFeedback.className = 'math-feedback';
      renderMathInput();
      refreshMathStats();
    }

    function openMathModal() {
      Audio.unlock();
      Audio.playUiClick();
      shopModal.classList.add('hidden');
      if (!Store.quiz.current) loadNextMathQuestion();
      else {
        mathInputBuffer = '';
        mathLock = false;
        mathQTag.textContent = Store.quiz.current.tag;
        mathQText.textContent = Store.quiz.current.text;
        mathFeedback.textContent = '';
        mathFeedback.className = 'math-feedback';
        renderMathInput();
        refreshMathStats();
      }
      mathModal.classList.remove('hidden');
    }

    function submitMathAnswer() {
      if (mathLock || mathInputBuffer.length === 0) return;
      Audio.unlock();
      const res = Store.quiz.checkAnswer(mathInputBuffer);
      mathLock = true;

      if (res.correct) {
        Store.recordMathCorrect(res.reward, res.streak, res.expr);
        Audio.playMathCorrect(res.streak);
        mathFeedback.className = 'math-feedback ok';
        mathFeedback.textContent =
          '🎉 太棒了球球！' + res.expr + '，获得 +' + res.reward + ' ⭐ 积分！';
        if (game) game.notifyStoreUpdated();
        refreshMathStats();
        setTimeout(() => {
          if (!mathModal.classList.contains('hidden')) loadNextMathQuestion();
        }, 780);
      } else {
        Audio.playMathWrong();
        mathFeedback.className = 'math-feedback err';
        mathFeedback.textContent = '💡 加油哦！正确答案是 ' + res.expected + '，马上来下一题！';
        refreshMathStats();
        setTimeout(() => {
          if (!mathModal.classList.contains('hidden')) loadNextMathQuestion();
        }, 1250);
      }
    }

    function handleMathKey(key) {
      if (mathLock) return;
      Audio.unlock();
      if (key === 'del') {
        mathInputBuffer = mathInputBuffer.slice(0, -1);
        Audio.playUiClick();
        renderMathInput();
      } else if (key === 'ok') {
        submitMathAnswer();
      } else if (/^\d$/.test(key) && mathInputBuffer.length < 3) {
        mathInputBuffer += key;
        Audio.playUiClick();
        renderMathInput();
      }
    }

    document.querySelectorAll('.math-mode-btn').forEach(function (btn) {
      btn.addEventListener('click', function () {
        Audio.playUiClick();
        document.querySelectorAll('.math-mode-btn').forEach((b) => b.classList.toggle('active', b === btn));
        Store.quiz.setMode(btn.dataset.mode);
        loadNextMathQuestion();
      });
    });

    document.querySelectorAll('.kp-btn').forEach(function (btn) {
      btn.addEventListener('click', function () {
        handleMathKey(btn.dataset.key);
      });
    });

    // PC Keyboard support while Math Quiz Modal is open!
    window.addEventListener('keydown', function (e) {
      if (mathModal.classList.contains('hidden')) return;
      if (e.key >= '0' && e.key <= '9') {
        e.preventDefault();
        handleMathKey(e.key);
      } else if (e.key === 'Backspace') {
        e.preventDefault();
        handleMathKey('del');
      } else if (e.key === 'Enter') {
        e.preventDefault();
        handleMathKey('ok');
      } else if (e.key === 'Escape') {
        mathModal.classList.add('hidden');
      }
    });

    document.getElementById('btn-math-goto-shop').addEventListener('click', function () {
      mathModal.classList.add('hidden');
      openShopModal();
    });

    document.getElementById('btn-close-math').addEventListener('click', function () {
      mathModal.classList.add('hidden');
      if (latestState && (latestState.state === 'VICTORY' || latestState.state === 'DEFEAT')) {
        resultModal.classList.remove('hidden');
      }
    });

    window.addEventListener('resize', () => game.onResize());

    renderMergeGrid();
    renderMallItems();
    global._qiuqiuGameInstance = game;
  });
})(window);
