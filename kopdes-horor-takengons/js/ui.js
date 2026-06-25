/* ui.js — Screen transitions and UI state */
'use strict';

const UI = (() => {
  // Corrupted text strings for atmosphere
  const CORRUPTED_STRINGS = [
    'ERROR_404_SOUL_NOT_FOUND',
    'SYS_PANIC: CANNOT_EXIT',
    '01001000 01000101 01001100 01010000',
    'KAMU_TIDAK_SEHARUSNYA_DI_SINI',
    'DIA_SUDAH_MELIHATMU',
    'JANGAN_LIHAT_KE_BELAKANG',
    'MEMORY_CORRUPTION_AT_0xDEAD',
    'FATAL: SANITY_CHECK_FAILED',
    'WARNING: ENTITY_DETECTED_PROXIMITY_0M',
    'LOG: KORBAN_KE_23_MASUK_LABIRIN',
    '[ SIGNAL LOST ]',
    'TICK_TOCK_TICK_TOCK_TICK',
    '̷̡̛̗̹͚͙̘̫̊̒̿͗̈̒k̷͔̹͍̦̺̳̓̐̓̔å̷̙̞̹̼̤m̸̛͉u̴̢̘̅̚ ̸͍͆s̷͖͂u̴̢̘̅̚d̸͉͆å̷̙̞̹̼̤h̷̓̈ ̸͍͆m̸̛͉å̷̙̞̹̼̤t̷͔̹͍̦̺̳̓i̷͔̹͍̦̺̳̓',
  ];

  const LOADING_MESSAGES = [
    'MEMUAT MIMPI BURUK...',
    'MENGINISIALISASI LABIRIN...',
    'MEMBANGUNKAN ENTITAS...',
    'MEMUAT KENANGAN TERAKHIR...',
    'KONFIGURASI KENGERIAN...',
    'HAMPIR SIAP... ATAU TIDAK',
  ];

  let corruptInterval = null;
  let activeScreen = null;

  function init() {
    // Button handlers
    document.getElementById('btn-play').addEventListener('click', startGame);
    document.getElementById('btn-howto').addEventListener('click', () => showScreen('howto-screen'));
    document.getElementById('btn-credits').addEventListener('click', () => showScreen('credits-screen'));
    document.getElementById('btn-back-howto').addEventListener('click', () => showScreen('home-screen'));
    document.getElementById('btn-back-credits').addEventListener('click', () => showScreen('home-screen'));

    // Game buttons
    document.getElementById('btn-resume').addEventListener('click', GameEngine.resume);
    document.getElementById('btn-quit').addEventListener('click', quitToMenu);
    document.getElementById('btn-retry').addEventListener('click', retryGame);
    document.getElementById('btn-quit-death').addEventListener('click', quitToMenu);
    document.getElementById('btn-retry-win').addEventListener('click', retryGame);
    document.getElementById('btn-quit-win').addEventListener('click', quitToMenu);

    // Start corrupted text
    startCorruptedText('corrupted-text');
    startCorruptedText('corrupted-text-home');
  }

  function startLoading(onComplete) {
    const bar = document.getElementById('loading-bar');
    const pct = document.getElementById('loading-percent');
    const txt = document.getElementById('loading-text');
    let progress = 0;
    let msgIdx = 0;

    const interval = setInterval(() => {
      progress += Math.random() * 8 + 2;
      if (progress > 100) progress = 100;

      bar.style.width = progress + '%';
      pct.textContent = Math.floor(progress) + '%';

      if (progress > (msgIdx+1) * (100/LOADING_MESSAGES.length)) {
        msgIdx = Math.min(msgIdx+1, LOADING_MESSAGES.length-1);
        txt.textContent = LOADING_MESSAGES[msgIdx];
      }

      // Random glitch during loading
      if (Math.random() < 0.1) {
        bar.style.width = (progress - Math.random()*15) + '%';
        setTimeout(() => { bar.style.width = progress + '%'; }, 80);
      }

      if (progress >= 100) {
        clearInterval(interval);
        pct.textContent = '100%';
        txt.textContent = 'SELAMAT DATANG DI NERAKA.';
        setTimeout(() => {
          showScreen('home-screen');
          if (onComplete) onComplete();
        }, 900);
      }
    }, 60);
  }

  function showScreen(id) {
    // Hide all
    document.querySelectorAll('.screen').forEach(s => {
      s.classList.remove('active');
      s.style.display = 'none';
    });
    activeScreen = id;
    const el = document.getElementById(id);
    el.style.display = 'flex';
    // Force reflow
    void el.offsetWidth;
    el.classList.add('active');
  }

  function startGame() {
    showScreen('game-screen');
    GameEngine.start();
  }

  function retryGame() {
    document.getElementById('caught-screen').classList.add('hidden');
    document.getElementById('win-screen').classList.add('hidden');
    GameEngine.restart();
  }

  function quitToMenu() {
    document.getElementById('caught-screen').classList.add('hidden');
    document.getElementById('win-screen').classList.add('hidden');
    document.getElementById('pause-menu').classList.add('hidden');
    GameEngine.stop();
    showScreen('home-screen');
  }

  function startCorruptedText(id) {
    const el = document.getElementById(id);
    if (!el) return;
    setInterval(() => {
      const str = CORRUPTED_STRINGS[Math.floor(Math.random() * CORRUPTED_STRINGS.length)];
      el.innerHTML = str.split('').map(c =>
        Math.random() < 0.05 ?
        `<span style="color:rgba(255,0,34,0.6)">${c}</span>` : c
      ).join('');
    }, 2000 + Math.random() * 3000);
  }

  function showKeyCollected(index) {
    const slot = document.getElementById('key' + index);
    if (slot) slot.classList.add('collected');
    showFlash('green');
  }

  function showCaught() {
    document.getElementById('caught-screen').classList.remove('hidden');
  }

  function showWin() {
    document.getElementById('win-screen').classList.remove('hidden');
  }

  function showPause() {
    document.getElementById('pause-menu').classList.remove('hidden');
  }

  function hidePause() {
    document.getElementById('pause-menu').classList.add('hidden');
  }

  function showInteractPrompt(text) {
    const el = document.getElementById('interact-prompt');
    el.textContent = text;
    el.classList.remove('hidden');
  }

  function hideInteractPrompt() {
    document.getElementById('interact-prompt').classList.add('hidden');
  }

  function setStamina(pct) {
    const fill = document.getElementById('stamina-fill');
    if (fill) fill.style.width = (pct * 100) + '%';
  }

  function setSanity(pct) {
    const fill = document.getElementById('sanity-fill');
    if (fill) fill.style.width = (pct * 100) + '%';
  }

  function showGhostWarning(show) {
    const el = document.getElementById('ghost-warning');
    if (show) el.classList.remove('hidden');
    else el.classList.add('hidden');
  }

  function showFlash(type) {
    const el = document.getElementById('red-flash');
    if (!el) return;
    if (type === 'red') {
      el.style.background = 'rgba(255,0,0,0.35)';
    } else if (type === 'white') {
      el.style.background = 'rgba(255,255,255,0.5)';
    } else if (type === 'green') {
      el.style.background = 'rgba(0,255,100,0.15)';
    }
    el.classList.remove('hidden');
    setTimeout(() => el.classList.add('hidden'), 150);
  }

  function setVignetteIntensity(intensity) {
    const v = document.getElementById('vignette');
    if (!v) return;
    const inner = 50 - intensity * 30;
    v.style.background = `radial-gradient(ellipse at center, transparent ${inner}%, rgba(0,0,0,${0.6 + intensity * 0.4}) 100%)`;
  }

  function screenShake() {
    const canvas = document.getElementById('game-canvas');
    if (!canvas) return;
    canvas.classList.add('shaking');
    setTimeout(() => canvas.classList.remove('shaking'), 350);
  }

  function showPointerLock() {
    document.getElementById('pointer-lock-overlay').classList.remove('hidden');
  }

  function hidePointerLock() {
    document.getElementById('pointer-lock-overlay').classList.add('hidden');
  }

  function resetKeys() {
    for (let i = 0; i < 3; i++) {
      const slot = document.getElementById('key' + i);
      if (slot) slot.classList.remove('collected');
    }
  }

  return {
    init, startLoading, showScreen,
    showKeyCollected, showCaught, showWin,
    showPause, hidePause,
    showInteractPrompt, hideInteractPrompt,
    setStamina, setSanity,
    showGhostWarning, showFlash,
    setVignetteIntensity, screenShake,
    showPointerLock, hidePointerLock,
    resetKeys,
  };
})();
