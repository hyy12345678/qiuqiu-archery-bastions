/**
 * js/textures.js
 * Procedural HTML5 Canvas textures for 《qiuqiu Archery Bastions: Castle War》.
 * Zero external image dependencies — works 100% offline & via file://!
 * Gives castles crisp cartoon stone masonry, warm wooden planks, emerald temple tiles,
 * royal heraldry banners, and lush per-biome vertical sky gradients.
 */
(function (global) {
  'use strict';

  const THREE = global.THREE;

  function makeCanvas(w, h) {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    return c;
  }

  function wrapTexture(canvas, repeatX, repeatY) {
    const tex = new THREE.CanvasTexture(canvas);
    tex.encoding = THREE.sRGBEncoding;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    if (repeatX || repeatY) tex.repeat.set(repeatX || 1, repeatY || 1);
    tex.userData.shared = true;
    return tex;
  }

  /** Crisp cartoon castle stone masonry (ivory/warm sandstone bricks like Archery Bastions!) */
  function createStoneTexture(palette) {
    const c = makeCanvas(256, 256);
    const ctx = c.getContext('2d');
    const pal = palette || {
      mortar: '#b3becd',
      bricks: ['#edf2f8', '#e3eaf3', '#f4f7fb', '#dbe4f0']
    };

    ctx.fillStyle = pal.mortar;
    ctx.fillRect(0, 0, 256, 256);

    const rows = 8;
    const cols = 4;
    const rh = 256 / rows;
    const cw = 256 / cols;
    const gap = 3;

    for (let r = 0; r < rows; r++) {
      const offset = (r % 2) * (cw * 0.5);
      for (let col = -1; col <= cols; col++) {
        const x = col * cw + offset;
        const y = r * rh;
        const color = pal.bricks[(r * 3 + col + 8) % pal.bricks.length];
        ctx.fillStyle = color;

        // Rounded chunky brick
        const bx = x + gap;
        const by = y + gap;
        const bw = cw - gap * 2;
        const bh = rh - gap * 2;
        ctx.fillRect(bx, by, bw, bh);

        // Subtle bright top highlight & bottom shade for 3D bevel pop!
        ctx.fillStyle = 'rgba(255,255,255,0.45)';
        ctx.fillRect(bx, by, bw, 3);
        ctx.fillStyle = 'rgba(25,45,75,0.09)';
        ctx.fillRect(bx, by + bh - 3, bw, 3);
      }
    }

    return wrapTexture(c, 1, 1);
  }

  /** Warm cartoon oak wood planks with grain & iron nail heads */
  function createWoodTexture() {
    const c = makeCanvas(256, 256);
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#7d461c';
    ctx.fillRect(0, 0, 256, 256);

    const planks = 6;
    const ph = 256 / planks;
    const tones = ['#d98b3f', '#ce7f35', '#e2964a', '#c8772e'];

    for (let i = 0; i < planks; i++) {
      const y = i * ph;
      ctx.fillStyle = tones[i % tones.length];
      ctx.fillRect(0, y + 2, 256, ph - 4);

      // Highlight top edge
      ctx.fillStyle = 'rgba(255,235,190,0.28)';
      ctx.fillRect(0, y + 2, 256, 4);

      // Subtle wood grain lines
      ctx.strokeStyle = 'rgba(110,58,18,0.18)';
      ctx.lineWidth = 2;
      for (let g = 0; g < 3; g++) {
        const gy = y + 10 + g * 10;
        ctx.beginPath();
        ctx.moveTo(0, gy);
        ctx.bezierCurveTo(85, gy + (g % 2 ? 3 : -3), 170, gy + (g % 2 ? -3 : 3), 256, gy);
        ctx.stroke();
      }

      // Cute iron rivets near ends
      ctx.fillStyle = '#4e5866';
      [18, 238].forEach((rx) => {
        ctx.beginPath();
        ctx.arc(rx, y + ph * 0.5, 4.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.45)';
        ctx.beginPath();
        ctx.arc(rx - 1.2, y + ph * 0.5 - 1.2, 1.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#4e5866';
      });
    }

    return wrapTexture(c, 1, 1);
  }

  /** Glossy emerald scalloped roof tiles (signature Archery Bastions temple roof!) */
  function createGreenTileTexture() {
    const c = makeCanvas(256, 256);
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#186b43';
    ctx.fillRect(0, 0, 256, 256);

    const rows = 6;
    const cols = 6;
    const rh = 256 / rows;
    const cw = 256 / cols;

    for (let r = 0; r < rows; r++) {
      const off = (r % 2) * (cw * 0.5);
      for (let col = -1; col <= cols; col++) {
        const cx = col * cw + off + cw * 0.5;
        const cy = r * rh + rh * 0.5;
        ctx.fillStyle = (r + col) % 2 === 0 ? '#2ec273' : '#26ad64';
        ctx.beginPath();
        ctx.arc(cx, cy, cw * 0.48, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = 'rgba(255,255,255,0.22)';
        ctx.beginPath();
        ctx.arc(cx - 4, cy - 5, cw * 0.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    return wrapTexture(c, 1, 1);
  }

  /** Heraldic Team Banner Texture (Blue Crown / Red Crossed Swords) */
  function createBannerTexture(team) {
    const c = makeCanvas(128, 192);
    const ctx = c.getContext('2d');

    ctx.fillStyle = team === 'blue' ? '#1f84ff' : '#ff334b';
    ctx.fillRect(0, 0, 128, 192);

    // Gold border trim
    ctx.strokeStyle = '#ffd54a';
    ctx.lineWidth = 10;
    ctx.strokeRect(10, 10, 108, 162);

    // Center emblem
    ctx.fillStyle = '#ffe052';
    if (team === 'blue') {
      // Royal Crown emblem
      ctx.beginPath();
      ctx.moveTo(30, 118);
      ctx.lineTo(26, 66);
      ctx.lineTo(48, 86);
      ctx.lineTo(64, 54);
      ctx.lineTo(80, 86);
      ctx.lineTo(102, 66);
      ctx.lineTo(98, 118);
      ctx.closePath();
      ctx.fill();
    } else {
      // Crossed Swords emblem
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 11;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(36, 56);
      ctx.lineTo(92, 122);
      ctx.moveTo(92, 56);
      ctx.lineTo(36, 122);
      ctx.stroke();
      ctx.fillStyle = '#ffe052';
      ctx.beginPath();
      ctx.arc(64, 89, 10, 0, Math.PI * 2);
      ctx.fill();
    }

    const tex = new THREE.CanvasTexture(c);
    tex.encoding = THREE.sRGBEncoding;
    tex.userData.shared = true;
    return tex;
  }

  /** Dynamic lush vertical Sky Dome gradient texture */
  function createSkyGradientTexture(topHex, midHex, botHex) {
    const c = makeCanvas(32, 256);
    const ctx = c.getContext('2d');
    const grad = ctx.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0.0, topHex);
    grad.addColorStop(0.48, midHex);
    grad.addColorStop(0.76, botHex);
    grad.addColorStop(1.0, botHex);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 32, 256);

    const tex = new THREE.CanvasTexture(c);
    tex.encoding = THREE.sRGBEncoding;
    return tex;
  }

  const Library = {
    stoneLight: createStoneTexture({
      mortar: '#b6c2d1',
      bricks: ['#f3f6fa', '#e7edf5', '#fbfcfe', '#dfe7f1']
    }),
    stoneDark: createStoneTexture({
      mortar: '#59677c',
      bricks: ['#8796ab', '#79889e', '#94a3b8', '#6f7e94']
    }),
    woodPlank: createWoodTexture(),
    greenTile: createGreenTileTexture(),
    bannerBlue: createBannerTexture('blue'),
    bannerRed: createBannerTexture('red'),
    createSkyGradientTexture
  };

  global.QiuqiuTextures = Library;
})(window);
