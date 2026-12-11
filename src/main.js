import { DEFAULT_PHOTOS, HOLIDAY_YEAR, THEMES } from './config.js';
import { state } from './state.js';
import { createAudioEngine } from './audio.js';
import { createStardustOverlay } from './stardust.js';
import { createTreeScene, SPIRAL_TURNS, TREE_BASE_RADIUS, TREE_HEIGHT } from './scene.js';
import { createPolaroidManager } from './polaroids.js';
import { createGestureController } from './gestures.js';

const THREE = window.THREE;

// DOM References
const container = document.getElementById('scene-container');
const bgWarmEl = document.getElementById('bg-warm');
const bgAuroraEl = document.getElementById('bg-aurora');
const stardustCanvas = document.getElementById('stardust-canvas');
const entryKicker = document.getElementById('entry-kicker');
const entryDesc = document.getElementById('entry-desc');
const entryScreen = document.getElementById('entry-screen');
const btnEnterMagic = document.getElementById('btn-enter-magic');
const titleText = document.getElementById('title-text');
const themeBar = document.getElementById('theme-bar');
const marqueeTrack = document.getElementById('marquee-track');
const camBox = document.getElementById('cam-box');
const camToggleBtn = document.getElementById('cam-toggle-btn');
const camVideo = document.getElementById('cam-video');
const camOverlay = document.getElementById('cam-overlay');
const snowflakeIcon = document.getElementById('snowflake-icon');
const galleryPill = document.getElementById('gallery-pill');
const galleryCounter = document.getElementById('gallery-counter');
const btnFlipCard = document.getElementById('btn-flip-card');
const btnMode = document.getElementById('btn-mode');
const btnPrev = document.getElementById('btn-prev');
const btnNext = document.getElementById('btn-next');
const btnFirework = document.getElementById('btn-firework');
const btnSfx = document.getElementById('btn-sfx');
const btnMusic = document.getElementById('btn-music');
const btnReset = document.getElementById('btn-reset');
const btnGuide = document.getElementById('btn-guide');
const btnTrackNext = document.getElementById('btn-track-next');
const btnUploadAudio = document.getElementById('btn-upload-audio');
const audioInput = document.getElementById('audio-input');
const musicTrackNameEl = document.getElementById('music-track-name');
const guideModal = document.getElementById('guide-modal');
const guideClose = document.getElementById('guide-close');
const toastEl = document.getElementById('toast');

if (entryKicker) {
  entryKicker.textContent = `✦ ${HOLIDAY_YEAR} WINTER WONDERLAND ✦`;
}
if (entryDesc) {
  entryDesc.innerHTML =
    `雪夜松枝、温暖木屋与 ${DEFAULT_PHOTOS.length} 张冬日拍立得明信片已就绪<br />` +
    '轻点下方，点亮四款 3D 魔法圣诞树';
}

let toastTimer = null;
function showToast(msg, duration = 2600) {
  toastEl.textContent = msg;
  toastEl.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.remove('show'), duration);
}

function updateStatus() {
  // Status HUD removed for a cleaner stage
}

// Core Modules
const audio = createAudioEngine({
  btnMusic,
  btnSfx,
  btnTrackNext,
  btnUploadAudio,
  audioInput,
  musicTrackNameEl,
  showToast,
});

const stardust = createStardustOverlay(stardustCanvas);
const treeScene = createTreeScene(container);
const polaroidMgr = createPolaroidManager({
  photoGroup: treeScene.photoGroup,
  renderer: treeScene.renderer,
  TREE_HEIGHT,
  TREE_BASE_RADIUS,
  SPIRAL_TURNS,
  galleryCounter,
});

function triggerCelebrationFireworks() {
  audio.playSfx('firework');
  treeScene.spawnFirework((Math.random() - 0.5) * 11, 3.6 + Math.random() * 4.4, (Math.random() - 0.5) * 5 - 2);
  setTimeout(() => {
    treeScene.spawnFirework((Math.random() - 0.5) * 12, 2.6 + Math.random() * 4.8, (Math.random() - 0.5) * 5 - 3);
  }, 230);
}

// Theme Switcher
function applyTheme(themeKey, silent) {
  if (!THEMES[themeKey]) return;
  state.theme = themeKey;
  const cfg = THEMES[themeKey];

  document.body.setAttribute('data-theme', themeKey);
  titleText.textContent = cfg.title;
  marqueeTrack.textContent = cfg.marquee;

  treeScene.applyThemeToScene(themeKey);

  themeBar.querySelectorAll('.theme-pill').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.theme === themeKey);
  });

  if (!silent) {
    audio.playSfx('theme');
    showToast('已切换主题：' + cfg.name + ' ✨');
    treeScene.spawnFirework((Math.random() - 0.5) * 6, 5.0, -1);
  }
}

themeBar.addEventListener('click', (e) => {
  const btn = e.target.closest('.theme-pill');
  if (!btn) return;
  applyTheme(btn.dataset.theme, false);
});

applyTheme('classic', true);

polaroidMgr.buildPolaroidCards(DEFAULT_PHOTOS);

// Mode & Floating Photo Focus Controls
function focusCard(idx) {
  const n = polaroidMgr.polaroids.length;
  if (!n) return;
  const normalized = ((idx % n) + n) % n;
  state.focusedCardIndex = normalized;
  state.carouselIndex = normalized;
  state.flippedCardIndex = -1;
  galleryPill.classList.add('visible');
  polaroidMgr.updateGalleryCounter();
  stardust.spawn(window.innerWidth * 0.5, window.innerHeight * 0.5, 22);
  audio.playSfx('flip');
}

function unfocusCard() {
  if (state.focusedCardIndex === -1) return;
  state.focusedCardIndex = -1;
  state.flippedCardIndex = -1;
  galleryPill.classList.remove('visible');
  audio.playSfx('gather');
}

function setMode(newMode) {
  const changed = state.mode !== newMode;
  state.mode = newMode;
  if (newMode === 'exploded') {
    state.targetExplode = 1;
    btnMode.textContent = '✊ 握拳收起';
    btnMode.classList.add('active');
    if (changed) {
      state.focusedCardIndex = -1;
      state.flippedCardIndex = -1;
      galleryPill.classList.remove('visible');
      audio.playSfx('explode');
      treeScene.spawnShockwave();
      stardust.spawn(window.innerWidth * 0.5, window.innerHeight * 0.5, 36);
    }
  } else {
    state.targetExplode = 0;
    state.focusedCardIndex = -1;
    state.flippedCardIndex = -1;
    btnMode.textContent = '✨ 五指炸裂';
    btnMode.classList.remove('active');
    galleryPill.classList.remove('visible');
    if (changed) audio.playSfx('gather');
  }
}

function stepCarousel(delta) {
  const n = polaroidMgr.polaroids.length;
  if (!n) return;
  if (state.mode !== 'exploded') {
    setMode('exploded');
  }
  const nextIdx =
    state.focusedCardIndex >= 0
      ? state.focusedCardIndex + delta
      : delta > 0
        ? 0
        : n - 1;
  focusCard(nextIdx);
}

function flipFocusedCard() {
  if (state.focusedCardIndex < 0 || !polaroidMgr.polaroids.length) return;
  const idx = state.focusedCardIndex;
  state.flippedCardIndex = state.flippedCardIndex === idx ? -1 : idx;
  stardust.spawn(window.innerWidth * 0.5, window.innerHeight * 0.5, 16);
  audio.playSfx('flip');
}

btnFlipCard.addEventListener('click', flipFocusedCard);

// Webcam Hand Gestures (on-demand)
createGestureController({
  camBox,
  camToggleBtn,
  camVideo,
  camOverlay,
  snowflakeIcon,
  setMode,
  updateGalleryCounter: polaroidMgr.updateGalleryCounter,
  updateStatus,
  showToast,
});

// Pointer, Raycasting, Hover & Touch
const raycaster = new THREE.Raycaster();
const pointerNDC = new THREE.Vector2();
let parallaxX = 0;
let parallaxY = 0;
let targetParallaxX = 0;
let targetParallaxY = 0;

function updateHoverCard(clientX, clientY) {
  const rect = treeScene.renderer.domElement.getBoundingClientRect();
  pointerNDC.x = ((clientX - rect.left) / rect.width) * 2 - 1;
  pointerNDC.y = -((clientY - rect.top) / rect.height) * 2 + 1;
  raycaster.setFromCamera(pointerNDC, treeScene.camera);
  const meshes = polaroidMgr.polaroids.map((p) => p.frontMesh);
  const hits = raycaster.intersectObjects(meshes, false);
  if (hits.length > 0) {
    state.hoverCardIndex = hits[0].object.userData.polaroidIndex;
    if (hits[0].uv) {
      state.hoverNormX = (hits[0].uv.x - 0.5) * 2;
      state.hoverNormY = (hits[0].uv.y - 0.5) * 2;
    }
    container.classList.add('card-hover');
  } else {
    state.hoverCardIndex = -1;
    container.classList.remove('card-hover');
  }
}

function handleTapPolaroid(clientX, clientY) {
  const rect = treeScene.renderer.domElement.getBoundingClientRect();
  pointerNDC.x = ((clientX - rect.left) / rect.width) * 2 - 1;
  pointerNDC.y = -((clientY - rect.top) / rect.height) * 2 + 1;
  raycaster.setFromCamera(pointerNDC, treeScene.camera);
  const meshes = polaroidMgr.polaroids.map((p) => p.frontMesh);
  const hits = raycaster.intersectObjects(meshes, false);
  if (state.focusedCardIndex !== -1) {
    const hitFocused = hits.length > 0 && hits[0].object.userData.polaroidIndex === state.focusedCardIndex;
    if (hitFocused) {
      // Tap the focused photo again to flip between front & back
      flipFocusedCard();
    } else {
      // Tap anywhere outside the focused photo to retract it back into mid-air
      unfocusCard();
    }
    return;
  }

  if (hits.length > 0) {
    const idx = hits[0].object.userData.polaroidIndex;
    if (state.mode === 'tree') {
      setMode('exploded');
    }
    focusCard(idx);
  }
}

container.addEventListener('pointerdown', (e) => {
  state.isDragging = true;
  state.dragMoved = false;
  state.pointerStartX = e.clientX;
  state.pointerStartY = e.clientY;
  state.lastPointerX = e.clientX;
  state.lastPointerY = e.clientY;
  stardust.spawn(e.clientX, e.clientY, 5);
});

window.addEventListener('pointermove', (e) => {
  if (Math.random() < 0.45) stardust.spawn(e.clientX, e.clientY, state.isDragging ? 2 : 1);
  targetParallaxX = (e.clientX / window.innerWidth - 0.5) * -28;
  targetParallaxY = (e.clientY / window.innerHeight - 0.5) * -18;

  if (!state.isDragging) {
    updateHoverCard(e.clientX, e.clientY);
    return;
  }
  const dx = e.clientX - state.lastPointerX;
  const dy = e.clientY - state.lastPointerY;
  if (Math.hypot(e.clientX - state.pointerStartX, e.clientY - state.pointerStartY) > 6) {
    state.dragMoved = true;
  }
  state.lastPointerX = e.clientX;
  state.lastPointerY = e.clientY;

  if (state.focusedCardIndex === -1) {
    state.targetRotY += dx * 0.008;
    state.targetRotX = Math.max(-0.42, Math.min(0.52, state.targetRotX + dy * 0.0045));
  }
});

window.addEventListener('pointerup', (e) => {
  if (!state.isDragging) return;
  state.isDragging = false;
  if (!state.dragMoved) {
    handleTapPolaroid(e.clientX, e.clientY);
  }
});

container.addEventListener('dblclick', triggerCelebrationFireworks);

container.addEventListener(
  'wheel',
  (e) => {
    e.preventDefault();
    state.targetCameraZ = Math.max(12.0, Math.min(35, state.targetCameraZ + e.deltaY * 0.015));
  },
  { passive: false }
);

container.addEventListener(
  'touchstart',
  (e) => {
    if (e.touches.length === 2) {
      state.pinchDist = Math.hypot(
        e.touches[0].clientX - e.touches[1].clientX,
        e.touches[0].clientY - e.touches[1].clientY
      );
    }
  },
  { passive: true }
);

container.addEventListener(
  'touchmove',
  (e) => {
    if (e.touches.length === 2 && state.pinchDist > 0) {
      const dist = Math.hypot(
        e.touches[0].clientX - e.touches[1].clientX,
        e.touches[0].clientY - e.touches[1].clientY
      );
      state.targetCameraZ = Math.max(12.0, Math.min(35, state.targetCameraZ + (state.pinchDist - dist) * 0.04));
      state.pinchDist = dist;
    }
  },
  { passive: true }
);

// Dock & Modal Button Handlers
btnMode.addEventListener('click', () => setMode(state.mode === 'tree' ? 'exploded' : 'tree'));
btnPrev.addEventListener('click', () => stepCarousel(-1));
btnNext.addEventListener('click', () => stepCarousel(1));
btnFirework.addEventListener('click', triggerCelebrationFireworks);

btnReset.addEventListener('click', () => {
  state.targetRotX = 0.05;
  state.targetCameraZ = 24.5;
  state.pokeVelocity = 0;
  setMode('tree', '状态: 圣诞魔法已就绪', '视角已复位 · 悬停卡片微倾');
});

if (btnEnterMagic && entryScreen) {
  btnEnterMagic.addEventListener('click', () => {
    entryScreen.classList.add('hidden');
    state.revealStarted = true;
    state.revealProgress = 0;
    state.revealFireworkDone = false;
    audio.ensureAudio();
    audio.startMusicPlayback();
    audio.playSfx('theme');
    updateStatus('状态: ✨ 圣诞魔法点亮中...', '星光螺旋编织中 · 敬请期待', true);
    setTimeout(() => {
      entryScreen.style.display = 'none';
    }, 900);
  });
}

btnGuide.addEventListener('click', () => guideModal.classList.add('open'));
guideClose.addEventListener('click', () => guideModal.classList.remove('open'));
guideModal.addEventListener('click', (e) => {
  if (e.target === guideModal) guideModal.classList.remove('open');
});

window.addEventListener('keydown', (e) => {
  const tag = (document.activeElement && document.activeElement.tagName) || '';
  const isTyping = tag === 'INPUT' || tag === 'TEXTAREA';
  if (e.key === 'Escape') {
    guideModal.classList.remove('open');
    unfocusCard();
    return;
  }
  if (isTyping) return;
  if (e.key === ' ') {
    e.preventDefault();
    setMode(state.mode === 'tree' ? 'exploded' : 'tree');
  } else if (e.key === 'ArrowLeft') stepCarousel(-1);
  else if (e.key === 'ArrowRight') stepCarousel(1);
  else if (e.key === 'Enter' && state.focusedCardIndex >= 0) flipFocusedCard();
});

// Main Spring-Physics Animation Loop (starts immediately without waiting on window.load)
const clock = new THREE.Clock();

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);
  const elapsed = clock.getElapsedTime();

  if (state.revealStarted && state.revealProgress < 1) {
    state.revealProgress = Math.min(1, state.revealProgress + dt / 4.2);
    if (state.revealProgress >= 0.9 && !state.revealFireworkDone) {
      state.revealFireworkDone = true;
      triggerCelebrationFireworks();
      updateStatus('状态: 圣诞魔法已就绪', '悬停卡片微倾 · 点击展开拍立得', false);
    }
  }

  // Smooth non-bouncy explosion transition (no jelly spring overshoot)
  const expAlpha = 1 - Math.exp(-5.0 * dt);
  state.explodeFactor += (state.targetExplode - state.explodeFactor) * expAlpha;
  const ef = Math.min(1, Math.max(0, state.explodeFactor));

  parallaxX += (targetParallaxX - parallaxX) * 0.06;
  parallaxY += (targetParallaxY - parallaxY) * 0.06;
  const pTransform = 'translate3d(' + parallaxX.toFixed(1) + 'px,' + parallaxY.toFixed(1) + 'px,0)';
  bgWarmEl.style.transform = pTransform;
  bgAuroraEl.style.transform = pTransform;

  treeScene.updateScene(dt, elapsed, ef);
  polaroidMgr.updatePolaroids(dt, elapsed, ef);
  stardust.render();
  treeScene.render();
}

window.addEventListener('resize', () => {
  treeScene.resize();
  stardust.resize();
});

animate();
