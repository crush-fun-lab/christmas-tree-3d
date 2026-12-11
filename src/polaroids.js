import { HOLIDAY_YEAR } from './config.js';
import { state } from './state.js';
import { drawProceduralHolidayArt } from './polaroid-art.js';

const THREE = window.THREE;

export function createPolaroidManager({ photoGroup, renderer, TREE_HEIGHT, TREE_BASE_RADIUS, SPIRAL_TURNS, galleryCounter }) {
  const polaroids = [];
  let uploadedBlobUrls = [];

  // Shared immutable geometries & base materials
  const cardGeo = new THREE.BoxGeometry(1.78, 2.16, 0.058);
  const sheenGeo = new THREE.PlaneGeometry(1.74, 2.12);
  const auraGeo = new THREE.PlaneGeometry(1.94, 2.34);
  const clipGeo = new THREE.BoxGeometry(0.22, 0.16, 0.06);

  const cardEdgeMat = new THREE.MeshStandardMaterial({
    color: 0xf4d27a,
    metalness: 0.92,
    roughness: 0.16,
    emissive: 0xb45309,
    emissiveIntensity: 0.28,
  });

  const clipMat = new THREE.MeshStandardMaterial({
    color: 0xf5d073,
    metalness: 0.9,
    roughness: 0.18,
    emissive: 0xb45309,
    emissiveIntensity: 0.2,
  });

  function createSheenTexture() {
    const sc = document.createElement('canvas');
    sc.width = 256;
    sc.height = 256;
    const sctx = sc.getContext('2d');
    const g = sctx.createLinearGradient(0, 0, 256, 256);
    g.addColorStop(0.0, 'rgba(255,255,255,0)');
    g.addColorStop(0.38, 'rgba(255,250,235,0)');
    g.addColorStop(0.49, 'rgba(255,248,225,0.42)');
    g.addColorStop(0.55, 'rgba(255,255,255,0.16)');
    g.addColorStop(0.65, 'rgba(255,255,255,0)');
    g.addColorStop(1.0, 'rgba(255,255,255,0)');
    sctx.fillStyle = g;
    sctx.fillRect(0, 0, 256, 256);
    const tex = new THREE.CanvasTexture(sc);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    return tex;
  }

  function createPaperGrainCanvas() {
    const g = document.createElement('canvas');
    g.width = 128;
    g.height = 128;
    const gctx = g.getContext('2d');
    const imgData = gctx.createImageData(128, 128);
    for (let i = 0; i < imgData.data.length; i += 4) {
      const v = 232 + Math.floor((Math.random() - 0.5) * 26);
      imgData.data[i] = v;
      imgData.data[i + 1] = v - 4;
      imgData.data[i + 2] = v - 11;
      imgData.data[i + 3] = 28;
    }
    gctx.putImageData(imgData, 0, 0);
    return g;
  }

  const sheenTex = createSheenTexture();
  const paperGrainTile = createPaperGrainCanvas();
  const TEX_SCALE = 0.72;
  const TEX_W = Math.round(660 * TEX_SCALE);
  const TEX_H = Math.round(804 * TEX_SCALE);

  function createPlaceholderTexture() {
    const c = document.createElement('canvas');
    c.width = 64;
    c.height = 78;
    const ctx = c.getContext('2d');
    const g = ctx.createLinearGradient(0, 0, 64, 78);
    g.addColorStop(0, '#f1ece0');
    g.addColorStop(1, '#e4dcc9');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 64, 78);
    ctx.fillStyle = '#16283d';
    ctx.fillRect(5, 5, 54, 54);
    const tex = new THREE.CanvasTexture(c);
    tex.minFilter = THREE.LinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.generateMipmaps = false;
    return tex;
  }
  const placeholderTex = createPlaceholderTexture();

  // Frame-paced texture upload queue (max 1 card draw + GPU upload per frame)
  const textureQueue = [];
  let queueScheduled = false;
  function enqueueTextureTask(fn) {
    textureQueue.push(fn);
    if (!queueScheduled) {
      queueScheduled = true;
      requestAnimationFrame(processTextureQueue);
    }
  }
  function processTextureQueue() {
    queueScheduled = false;
    const task = textureQueue.shift();
    if (task) task();
    if (textureQueue.length > 0) {
      queueScheduled = true;
      requestAnimationFrame(processTextureQueue);
    }
  }

  function createLuxuryPolaroidFront({ img, art, caption, idx }) {
    const c = document.createElement('canvas');
    c.width = TEX_W;
    c.height = TEX_H;
    const ctx = c.getContext('2d');
    ctx.scale(TEX_SCALE, TEX_SCALE);
    const W = 660;
    const H = 804;

    // 1. Warm ivory archival cotton paper base
    const paperGrad = ctx.createLinearGradient(0, 0, W, H);
    paperGrad.addColorStop(0, '#f1ece0');
    paperGrad.addColorStop(0.5, '#eae3d3');
    paperGrad.addColorStop(1, '#e4dcc9');
    ctx.fillStyle = paperGrad;
    ctx.fillRect(0, 0, W, H);

    // 2. Cotton linen grain overlay
    const pat = ctx.createPattern(paperGrainTile, 'repeat');
    if (pat) {
      ctx.fillStyle = pat;
      ctx.fillRect(0, 0, W, H);
    }

    // 3. Delicate gold-foil outer hairlines
    ctx.strokeStyle = 'rgba(196, 152, 68, 0.58)';
    ctx.lineWidth = 4;
    ctx.strokeRect(10, 10, W - 20, H - 20);
    ctx.strokeStyle = 'rgba(120, 96, 60, 0.16)';
    ctx.lineWidth = 2;
    ctx.strokeRect(18, 18, W - 36, H - 36);

    // 4. Photo well with subtle recessed bevel shadow
    const pad = 42;
    const size = 576;
    ctx.save();
    ctx.fillStyle = 'rgba(40, 32, 22, 0.22)';
    ctx.fillRect(pad - 3, pad - 3, size + 6, size + 6);
    ctx.beginPath();
    ctx.rect(pad, pad, size, size);
    ctx.clip();

    if (img) {
      const iw = img.naturalWidth || img.width || 1;
      const ih = img.naturalHeight || img.height || 1;
      const scale = Math.max(size / iw, size / ih);
      const dw = iw * scale;
      const dh = ih * scale;
      const offsetY = dh > size ? (size - dh) * 0.28 : (size - dh) / 2;
      ctx.drawImage(img, pad + (size - dw) / 2, pad + offsetY, dw, dh);
    } else if (art) {
      drawProceduralHolidayArt(ctx, art, pad, pad, size, idx);
    } else {
      const grad = ctx.createLinearGradient(pad, pad, pad + size, pad + size);
      grad.addColorStop(0, '#1e3a5f');
      grad.addColorStop(1, '#0f172a');
      ctx.fillStyle = grad;
      ctx.fillRect(pad, pad, size, size);
    }

    const innerShadow = ctx.createLinearGradient(pad, pad, pad, pad + 26);
    innerShadow.addColorStop(0, 'rgba(0,0,0,0.22)');
    innerShadow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = innerShadow;
    ctx.fillRect(pad, pad, size, 26);
    ctx.restore();

    ctx.strokeStyle = 'rgba(182, 142, 72, 0.45)';
    ctx.lineWidth = 2.5;
    ctx.strokeRect(pad, pad, size, size);

    // 5. Gold-foil bottom corner accents
    ctx.fillStyle = '#b98932';
    ctx.font = '600 22px Georgia, serif';
    ctx.textAlign = 'left';
    ctx.fillText('✦', 44, pad + size + 104);
    ctx.textAlign = 'right';
    ctx.fillText('NO.' + String(idx + 1).padStart(2, '0'), W - 44, pad + size + 104);

    // 6. Editorial italic caption
    ctx.fillStyle = '#3d342a';
    ctx.font = 'italic 500 35px Baskerville, Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(caption || 'Merry Christmas', W / 2, pad + size + 78);

    ctx.strokeStyle = 'rgba(185, 137, 50, 0.5)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(W / 2 - 48, pad + size + 114);
    ctx.lineTo(W / 2 + 48, pad + size + 114);
    ctx.stroke();

    const tex = new THREE.CanvasTexture(c);
    tex.anisotropy = Math.min(2, renderer.capabilities.getMaxAnisotropy() || 1);
    tex.minFilter = THREE.LinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.generateMipmaps = false;
    tex.needsUpdate = true;
    return tex;
  }

  function createChristmasPostcardBack(caption, wish, idx) {
    const c = document.createElement('canvas');
    c.width = TEX_W;
    c.height = TEX_H;
    const ctx = c.getContext('2d');
    ctx.scale(TEX_SCALE, TEX_SCALE);
    const W = 660;
    const H = 804;

    const bg = ctx.createLinearGradient(0, 0, W, H);
    bg.addColorStop(0, '#efe8d8');
    bg.addColorStop(1, '#e1d6be');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    const pat = ctx.createPattern(paperGrainTile, 'repeat');
    if (pat) {
      ctx.fillStyle = pat;
      ctx.fillRect(0, 0, W, H);
    }

    ctx.strokeStyle = '#b98932';
    ctx.lineWidth = 5;
    ctx.strokeRect(22, 22, W - 44, H - 44);
    ctx.strokeStyle = 'rgba(185, 137, 50, 0.45)';
    ctx.lineWidth = 2;
    ctx.strokeRect(34, 34, W - 68, H - 68);

    // Festive postage stamp
    ctx.fillStyle = '#991b1b';
    ctx.fillRect(W - 160, 56, 102, 118);
    ctx.strokeStyle = '#f5d073';
    ctx.lineWidth = 3;
    ctx.strokeRect(W - 152, 64, 86, 102);
    ctx.fillStyle = '#fde68a';
    ctx.font = 'bold 42px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText('❄', W - 109, 122);
    ctx.font = '600 16px -apple-system, sans-serif';
    ctx.fillText('DEC 25', W - 109, 152);

    // Postmark seal
    ctx.strokeStyle = 'rgba(130, 96, 56, 0.45)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(W - 210, 115, 42, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = 'rgba(120, 88, 48, 0.65)';
    ctx.font = '600 14px -apple-system, sans-serif';
    ctx.fillText('NORTH POLE', W - 210, 110);
    ctx.fillText(String(HOLIDAY_YEAR), W - 210, 130);

    // Header
    ctx.fillStyle = '#9b2226';
    ctx.font = 'italic 600 44px Baskerville, Georgia, serif';
    ctx.textAlign = 'left';
    ctx.fillText('Merry Christmas', 62, 118);

    ctx.fillStyle = '#7c6a52';
    ctx.font = '500 20px Georgia, serif';
    ctx.fillText('MEMORY CARD  #' + String(idx + 1).padStart(2, '0') + '  ·  ' + (caption || ''), 64, 166);

    ctx.strokeStyle = 'rgba(185, 137, 50, 0.45)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(62, 212);
    ctx.lineTo(W - 62, 212);
    ctx.stroke();

    // Blessing message
    const text = wish || '愿圣诞的星光与温暖，陪伴你度过每一个闪耀的日子。';
    ctx.fillStyle = '#3a3026';
    ctx.font = '500 32px "PingFang SC", "Microsoft YaHei", sans-serif';
    ctx.textAlign = 'center';
    const maxPerLine = 13;
    const lines = [];
    for (let i = 0; i < text.length; i += maxPerLine) {
      lines.push(text.slice(i, i + maxPerLine));
    }
    const startY = 390 - (lines.length - 1) * 28;
    lines.forEach((line, li) => {
      ctx.fillText(line, W / 2, startY + li * 58);
    });

    ctx.strokeStyle = 'rgba(140, 116, 86, 0.22)';
    ctx.lineWidth = 1.5;
    for (let l = 0; l < 3; l++) {
      const ly = 540 + l * 48;
      ctx.beginPath();
      ctx.moveTo(90, ly);
      ctx.lineTo(W - 90, ly);
      ctx.stroke();
    }

    // Crimson Wax Seal Emblem
    const wx = W / 2;
    const wy = H - 148;
    const waxGrad = ctx.createRadialGradient(wx - 10, wy - 10, 4, wx, wy, 42);
    waxGrad.addColorStop(0, '#dc2626');
    waxGrad.addColorStop(0.68, '#991b1b');
    waxGrad.addColorStop(1, '#640f0f');
    ctx.fillStyle = waxGrad;
    ctx.beginPath();
    ctx.arc(wx, wy, 42, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(253, 224, 130, 0.72)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(wx, wy, 32, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#fde68a';
    ctx.font = 'bold 30px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('❄', wx, wy + 1);

    ctx.fillStyle = '#9a6f22';
    ctx.font = 'italic 500 24px Georgia, serif';
    ctx.fillText('With Warmest Holiday Wishes', W / 2, H - 70);

    const tex = new THREE.CanvasTexture(c);
    tex.anisotropy = Math.min(2, renderer.capabilities.getMaxAnisotropy() || 1);
    tex.minFilter = THREE.LinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.generateMipmaps = false;
    tex.needsUpdate = true;
    return tex;
  }

  function clearUploadedBlobUrls() {
    uploadedBlobUrls.forEach((u) => URL.revokeObjectURL(u));
    uploadedBlobUrls = [];
  }

  function disposeCurrentCards() {
    while (polaroids.length) {
      const p = polaroids.pop();
      photoGroup.remove(p.holder);
      if (p.frontMat.map && p.frontMat.map !== placeholderTex) p.frontMat.map.dispose();
      if (p.backMat.map && p.backMat.map !== placeholderTex) p.backMat.map.dispose();
      if (p.sheenMat.map) p.sheenMat.map.dispose();
      p.frontMat.dispose();
      p.backMat.dispose();
      p.sheenMat.dispose();
      p.auraMat.dispose();
    }
  }

  function updateGalleryCounter() {
    const n = polaroids.length;
    if (!n) return;
    const rawIdx = state.focusedCardIndex >= 0 ? state.focusedCardIndex : Math.round(state.carouselIndex);
    const idx = ((rawIdx % n) + n) % n;
    galleryCounter.textContent = idx + 1 + ' / ' + n + ' · ' + polaroids[idx].caption;
  }

  function buildPolaroidCards(photoList, blobUrlsToTrack = []) {
    disposeCurrentCards();
    clearUploadedBlobUrls();
    uploadedBlobUrls = blobUrlsToTrack;

    const count = photoList.length;
    for (let i = 0; i < count; i++) {
      const item = photoList[i];
      const holder = new THREE.Group();

      const frontMat = new THREE.MeshBasicMaterial({
        map: placeholderTex,
        toneMapped: false,
      });
      const backMat = new THREE.MeshBasicMaterial({
        map: placeholderTex,
        toneMapped: false,
      });

      const cardMaterials = [cardEdgeMat, cardEdgeMat, cardEdgeMat, cardEdgeMat, frontMat, backMat];
      const frontMesh = new THREE.Mesh(cardGeo, cardMaterials);
      frontMesh.userData.polaroidIndex = i;

      const clonedSheen = sheenTex.clone();
      clonedSheen.needsUpdate = true;
      const sheenMat = new THREE.MeshBasicMaterial({
        map: clonedSheen,
        transparent: true,
        opacity: 0.0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const sheenMesh = new THREE.Mesh(sheenGeo, sheenMat);
      sheenMesh.position.z = 0.032;

      const auraMat = new THREE.MeshBasicMaterial({
        color: 0xfde68a,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const auraMesh = new THREE.Mesh(auraGeo, auraMat);
      auraMesh.position.z = -0.04;

      const clipMesh = new THREE.Mesh(clipGeo, clipMat);
      clipMesh.position.set(0, 1.1, 0.0);

      holder.add(frontMesh, sheenMesh, auraMesh, clipMesh);

      if (item.src) {
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.decoding = 'async';
        img.onload = () => {
          enqueueTextureTask(() => {
            if (!polaroids.some((entry) => entry.frontMat === frontMat)) return;
            const oldMap = frontMat.map;
            frontMat.map = createLuxuryPolaroidFront({ img, art: item.art, caption: item.caption, idx: i });
            frontMat.needsUpdate = true;
            if (oldMap && oldMap !== placeholderTex) oldMap.dispose();
          });
        };
        img.src = item.src;
      } else {
        enqueueTextureTask(() => {
          if (!polaroids.some((entry) => entry.frontMat === frontMat)) return;
          const oldMap = frontMat.map;
          frontMat.map = createLuxuryPolaroidFront({ img: null, art: item.art, caption: item.caption, idx: i });
          frontMat.needsUpdate = true;
          if (oldMap && oldMap !== placeholderTex) oldMap.dispose();
        });
      }

      // Align card's top gold clip (y = +1.1 * 0.38 ≈ 0.42) right onto the spiral ribbon curve
      const t = 0.13 + (i / Math.max(count - 1, 1)) * 0.77;
      const ribbonY = (0.47 - t * 0.94) * TREE_HEIGHT - 0.7;
      const treeY = ribbonY - 0.42;
      const treeR = t * TREE_BASE_RADIUS + 0.46;
      const treeAngle = t * Math.PI * 2 * SPIRAL_TURNS;
      const tiltZ = (i % 2 === 0 ? 1 : -1) * (0.045 + (i % 3) * 0.02);

      // Wide 3D floating nebula coordinates (3 depth layers across full viewport)
      const goldenAngle = 2.399963229728653;
      const frac = (i + 0.5) / Math.max(count, 1);
      const floatAngle = i * goldenAngle + (i % 2 === 0 ? 0.22 : -0.18);
      const tier = i % 3;
      const layerR = (tier === 0 ? 10.8 : tier === 1 ? 14.2 : 17.2) + Math.cos(i * 1.7) * 1.1;
      const floatY = (0.5 - frac) * 12.6 + Math.sin(i * 2.1) * 1.25;
      const floatTiltX = ((i % 3) - 1) * 0.14;
      const floatTiltZ = (i % 2 === 0 ? 1 : -1) * (0.08 + (i % 4) * 0.035);
      const floatOrbitSpeed = (i % 2 === 0 ? 1 : -1) * (0.028 + (i % 4) * 0.012);

      photoGroup.add(holder);
      polaroids.push({
        index: i,
        caption: item.caption || 'Memory #' + (i + 1),
        wish: item.wish || '',
        backReady: false,
        holder,
        frontMesh,
        frontMat,
        backMat,
        auraMat,
        clipMesh,
        treeY,
        treeR,
        treeAngle,
        tiltZ,
        floatAngle,
        floatRadius: layerR,
        floatY,
        floatTiltX,
        floatTiltZ,
        floatOrbitSpeed,
        swayPhase: Math.random() * Math.PI * 2,
        sheenMat,
        hoverLerp: 0,
        focusLerp: 0,
        tiltX: 0,
        tiltY: 0,
        flipAngle: 0,
        waveDelay: (i / Math.max(count, 1)) * 0.14,
      });
    }

    state.carouselIndex = 0;
    state.currentCarousel = 0;
    state.focusedCardIndex = -1;
    state.flippedCardIndex = -1;
    updateGalleryCounter();
  }

  function updateSingleCard(idx, item) {
    const p = polaroids[idx];
    if (!p) return;

    p.caption = item.caption || 'Memory #' + (idx + 1);

    // Update postcard back immediately
    const oldBack = p.backMat.map;
    p.backMat.map = createChristmasPostcardBack(item.caption, item.wish, idx);
    p.backMat.needsUpdate = true;
    if (oldBack) oldBack.dispose();

    // Update front (load image if src provided, otherwise procedural fallback)
    if (item.src) {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        if (polaroids[idx] !== p) return;
        const oldFront = p.frontMat.map;
        p.frontMat.map = createLuxuryPolaroidFront({ img, art: item.art, caption: item.caption, idx });
        p.frontMat.needsUpdate = true;
        if (oldFront) oldFront.dispose();
      };
      img.src = item.src;
    } else {
      const oldFront = p.frontMat.map;
      p.frontMat.map = createLuxuryPolaroidFront({ img: null, art: item.art, caption: item.caption, idx });
      p.frontMat.needsUpdate = true;
      if (oldFront) oldFront.dispose();
    }

    updateGalleryCounter();
  }

  const themeAuraColors = {
    classic: 0xfde68a,
    aurora: 0x7dd3fc,
    candy: 0xf9a8d4,
    cyber: 0x22d3ee,
  };

  function updatePolaroids(dt, elapsed, ef) {
    const rv = Math.max(0, Math.min(1, state.revealProgress));
    const isRevealing = rv < 0.999;
    const revealWave = rv * 1.14 - 0.08;
    const hasFocused = state.focusedCardIndex >= 0;
    const auraHex = themeAuraColors[state.theme] || 0xfde68a;

    // Responsive 3D viewport adaptation (portrait mobile vs landscape desktop)
    const aspect = window.innerWidth / Math.max(window.innerHeight, 1);
    const mobileBlend = Math.max(0, Math.min(1, (1.1 - aspect) / 0.6)); // 0 on desktop, 1 on narrow mobile
    const spreadX = 1.32 - mobileBlend * 0.84; // desktop: 1.32, mobile: ~0.48
    const spreadZ = 0.92 - mobileBlend * 0.34; // desktop: 0.92, mobile: ~0.58
    const spreadY = 1.0 + mobileBlend * 0.14;  // slightly taller vertical distribution on portrait screens
    const floatBaseScale = 0.92 - mobileBlend * 0.26; // desktop: 0.92, mobile: ~0.66
    const focusBaseScale = 1.94 - mobileBlend * 0.52; // desktop: 1.94, mobile: ~1.42

    // Smooth non-bouncy exponential damping factors
    const focusAlpha = 1 - Math.exp(-8.5 * dt);
    const flipAlpha = 1 - Math.exp(-9.5 * dt);
    const hoverAlpha = 1 - Math.exp(-10.0 * dt);
    const tiltAlpha = 1 - Math.exp(-9.0 * dt);

    const n = polaroids.length;
    for (let i = 0; i < n; i++) {
      const p = polaroids[i];
      const normH = Math.max(0, Math.min(1, (p.treeY + TREE_HEIGHT * 0.5) / TREE_HEIGHT));
      const cardRev = isRevealing ? Math.max(0, Math.min(1, (revealWave - normH) / 0.18)) : 1;
      if (cardRev <= 0.001) {
        p.holder.visible = false;
        continue;
      }
      p.holder.visible = true;
      const smoothRev = cardRev * cardRev * (3 - 2 * cardRev);

      const isFocused = state.focusedCardIndex === i;
      if (isFocused && !p.backReady) {
        p.backReady = true;
        const oldBack = p.backMat.map;
        p.backMat.map = createChristmasPostcardBack(p.caption, p.wish, i);
        p.backMat.needsUpdate = true;
        if (oldBack && oldBack !== placeholderTex) oldBack.dispose();
      }
      const isHovered = state.hoverCardIndex === i && (!hasFocused || isFocused);
      p.hoverLerp += ((isHovered ? 1 : 0) - p.hoverLerp) * hoverAlpha;
      p.focusLerp += ((isFocused ? 1 : 0) - p.focusLerp) * focusAlpha;

      const targetFlip = isFocused && state.flippedCardIndex === i ? Math.PI : 0;
      p.flipAngle += (targetFlip - p.flipAngle) * flipAlpha;

      const rawCardEf = Math.max(0, Math.min(1, (ef - p.waveDelay * 0.45) / (1 - p.waveDelay * 0.45)));
      const cef = rawCardEf * rawCardEf * (3 - 2 * rawCardEf);

      // 1. Tree-mounted position (matches Three.js right-handed rotation.y = +treeRotY)
      const ang = p.treeAngle - state.treeRotY;
      const treeX = Math.cos(ang) * (p.treeR + p.hoverLerp * 0.36);
      const treeZ = Math.sin(ang) * (p.treeR + p.hoverLerp * 0.36);
      const treeY = p.treeY + Math.sin(elapsed * 1.4 + p.swayPhase) * 0.06;

      // 2. Responsive 3D zero-gravity nebula position (syncs rotation direction with tree & particles)
      const fAng = p.floatAngle - state.treeRotY + elapsed * p.floatOrbitSpeed * cef;
      const driftR = p.floatRadius + Math.sin(elapsed * 0.55 + p.swayPhase) * 0.65;
      const floatX = Math.cos(fAng) * driftR * spreadX;
      const floatZ = Math.sin(fAng) * driftR * spreadZ - 2.4;
      const floatY = p.floatY * spreadY + Math.sin(elapsed * 0.72 + p.swayPhase) * 0.55;

      // Smooth tangential swirl during scatter/gather transition (no spring overshoot)
      const transArc = Math.sin(cef * Math.PI);
      const swirlTwist = transArc * 0.55;
      let baseX = treeX + (floatX - treeX) * cef;
      let baseY = treeY + (floatY - treeY) * cef;
      let baseZ = treeZ + (floatZ - treeZ) * cef;
      if (swirlTwist > 0.001) {
        const cSw = Math.cos(swirlTwist);
        const sSw = Math.sin(swirlTwist);
        const rx = baseX * cSw - baseZ * sSw;
        baseZ = baseX * sSw + baseZ * cSw;
        baseX = rx;
      }

      // 3. Focused closeup position (centered comfortably in front of camera)
      const focusX = 0;
      const focusY = -0.15;
      const focusZ = Math.max(6.5, state.cameraZ - 11.2);
      const fl = p.focusLerp;

      p.holder.position.set(
        baseX + (focusX - baseX) * fl,
        baseY + (focusY - baseY) * fl,
        baseZ + (focusZ - baseZ) * fl
      );

      // Scales (compact on tree; responsive floating & closeup scale for mobile and desktop)
      const treeScale = 0.38 + p.hoverLerp * 0.1;
      const floatScale = floatBaseScale + p.hoverLerp * 0.16;
      const baseScale = treeScale + (floatScale - treeScale) * cef;
      const focusScale = focusBaseScale;
      p.holder.scale.setScalar((baseScale + (focusScale - baseScale) * fl) * smoothRev);

      // Rotations with graceful zero-gravity sway
      const treeRotYCard = -ang + Math.PI / 2;
      const floatRotYCard =
        Math.atan2(-floatX, Math.max(4, state.cameraZ - floatZ)) * 0.68 +
        Math.sin(elapsed * 0.5 + p.swayPhase) * 0.14;
      let diffFloatY = ((floatRotYCard - treeRotYCard + Math.PI) % (Math.PI * 2)) - Math.PI;
      if (diffFloatY < -Math.PI) diffFloatY += Math.PI * 2;
      const unfocusRotY = treeRotYCard + diffFloatY * cef;

      let diffFocusY = ((0 - unfocusRotY + Math.PI) % (Math.PI * 2)) - Math.PI;
      if (diffFocusY < -Math.PI) diffFocusY += Math.PI * 2;

      const targetTiltY = isHovered ? state.hoverNormX * 0.18 : 0;
      const targetTiltX = isHovered ? -state.hoverNormY * 0.12 : 0;
      p.tiltY += (targetTiltY - p.tiltY) * tiltAlpha;
      p.tiltX += (targetTiltX - p.tiltX) * tiltAlpha;

      const floatSwayX = Math.sin(elapsed * 0.65 + p.swayPhase * 1.3) * 0.08;
      const floatSwayZ = Math.cos(elapsed * 0.52 + p.swayPhase) * 0.07;
      const baseRotX = (p.floatTiltX + floatSwayX) * cef * (1 - fl);
      const baseRotZ = (p.tiltZ * (1 - cef) + (p.floatTiltZ + floatSwayZ) * cef) * (1 - fl);

      p.holder.rotation.y = unfocusRotY + diffFocusY * fl + p.flipAngle + p.tiltY;
      p.holder.rotation.x = baseRotX + p.tiltX;
      p.holder.rotation.z = baseRotZ;

      // Ambient shimmering sheen sweep across floating & focused cards
      const shimmerCycle = (elapsed * 0.36 + i * 0.45) % 4.2;
      const autoSheen = (cef > 0.65 || fl > 0.5) && shimmerCycle < 1.15;
      const sheenOffset = isHovered
        ? state.hoverNormX * 0.42
        : autoSheen
          ? (shimmerCycle / 1.15) * 1.4 - 0.7
          : -0.8;
      p.sheenMat.map.offset.set(sheenOffset, sheenOffset * 0.5);
      const sheenAlpha = isHovered
        ? 0.48 * p.hoverLerp
        : autoSheen
          ? Math.sin((shimmerCycle / 1.15) * Math.PI) * (fl > 0.5 ? 0.32 : 0.24)
          : 0;
      p.sheenMat.opacity = Math.max(0, sheenAlpha * (Math.cos(p.flipAngle) > 0 ? 1 : 0));

      // Theme-tinted breathing magic aura behind floating & focused polaroids
      p.auraMat.color.setHex(auraHex);
      const floatGlow = cef * (0.14 + 0.09 * Math.sin(elapsed * 1.8 + p.swayPhase)) * (hasFocused && !isFocused ? 0.2 : 1);
      const auraTarget = Math.max(floatGlow, p.hoverLerp * 0.42, fl * 0.34);
      p.auraMat.opacity += (auraTarget - p.auraMat.opacity) * hoverAlpha;
      p.clipMesh.visible = cef < 0.55 && fl < 0.25;

      // Dim non-focused cards slightly when viewing a single photo closeup
      const targetOpacity = hasFocused && !isFocused ? 0.26 : 1;
      p.frontMat.transparent = targetOpacity < 0.99;
      p.frontMat.opacity += (targetOpacity - p.frontMat.opacity) * focusAlpha;
      p.backMat.transparent = targetOpacity < 0.99;
      p.backMat.opacity += (targetOpacity - p.backMat.opacity) * focusAlpha;
    }
  }

  window.addEventListener('beforeunload', clearUploadedBlobUrls);

  return {
    polaroids,
    buildPolaroidCards,
    updateSingleCard,
    updateGalleryCounter,
    updatePolaroids,
  };
}
