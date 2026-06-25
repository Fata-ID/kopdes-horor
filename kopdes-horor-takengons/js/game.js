/* game.js — Core Game Engine (FIXED) */
'use strict';

const GameEngine = (() => {
  // THREE.js objects
  let renderer, scene, camera;
  let clock, animId;

  // State
  let running = false;
  let paused = false;
  let gameOver = false;

  // Player
  const player = {
    pos: new THREE.Vector3(),
    vel: new THREE.Vector3(),
    yaw: 0,
    pitch: 0,
    speed: 5,
    runSpeed: 9,
    stamina: 1,
    sanity: 1,
    height: 1.7,
    isRunning: false,
    onGround: true,
  };

  // Controls
  const keys = {};
  let mouseDX = 0;
  let mouseDY = 0;
  let isPointerLocked = false;

  // Game objects
  let keyPositions = [];
  let keyMeshes = [];
  let collectedKeys = [false, false, false];
  let exitPos = new THREE.Vector3();
  let exitMesh = null;
  let exitUnlocked = false;
  let doorMesh = null;
  let doorBlocking = true; // tracks if door is still a collider

  // Particles / effects
  let breathTimer = 0;
  let sanityFlickerTimer = 0;

  // Horror ambient
  let ambienceTimer = 0;

  // ── AUDIO SYSTEM ──────────────────────────────────────────
  let audioCtx = null;

  function getAudioCtx() {
    if (!audioCtx) {
      try {
        audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      } catch(e) {
        console.warn('Web Audio API not available');
      }
    }
    // Resume if suspended (browser autoplay policy)
    if (audioCtx && audioCtx.state === 'suspended') {
      audioCtx.resume().catch(() => {});
    }
    return audioCtx;
  }

  function playTone(freq, type, duration, vol, delay) {
    const ctx = getAudioCtx();
    if (!ctx) return;
    delay = delay || 0;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, ctx.currentTime + delay);
    gain.gain.setValueAtTime(0, ctx.currentTime + delay);
    gain.gain.linearRampToValueAtTime(vol || 0.3, ctx.currentTime + delay + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + delay + duration);
    osc.start(ctx.currentTime + delay);
    osc.stop(ctx.currentTime + delay + duration + 0.05);
  }

  function playNoise(duration, vol, freq_low, freq_high) {
    const ctx = getAudioCtx();
    if (!ctx) return;
    const bufSize = ctx.sampleRate * duration;
    const buf = ctx.createBuffer(1, bufSize, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < bufSize; i++) data[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = (freq_low + freq_high) / 2;
    filter.Q.value = 0.5;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(vol || 0.2, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start();
    src.stop(ctx.currentTime + duration);
  }

  // Sound effects
  let lastFootstepTime = 0;
  function playFootstep(isRunning) {
    const ctx = getAudioCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const interval = isRunning ? 0.28 : 0.45;
    if (now - lastFootstepTime < interval) return;
    lastFootstepTime = now;
    // Low thud
    playTone(60 + Math.random() * 20, 'sine', 0.08, 0.18);
    playNoise(0.06, 0.05, 100, 400);
  }

  function playSoundKeyPickup() {
    // Ascending chime
    playTone(440, 'sine', 0.2, 0.25);
    playTone(554, 'sine', 0.2, 0.2, 0.1);
    playTone(659, 'sine', 0.3, 0.3, 0.2);
  }

  function playSoundAllKeysCollected() {
    // Dramatic unlocking chord
    playTone(220, 'sawtooth', 0.5, 0.15);
    playTone(277, 'sawtooth', 0.5, 0.12, 0.05);
    playTone(330, 'sawtooth', 0.5, 0.1, 0.1);
    playNoise(0.4, 0.1, 200, 800);
  }

  function playSoundGhostNear() {
    // Low rumble
    playTone(40 + Math.random() * 20, 'sawtooth', 0.3, 0.08);
    playNoise(0.2, 0.04, 50, 200);
  }

  function playSoundCaught() {
    // Harsh screech
    playNoise(0.6, 0.4, 800, 3000);
    playTone(120, 'sawtooth', 0.8, 0.3);
    playTone(60,  'square',   0.8, 0.4, 0.1);
  }

  function playSoundWin() {
    // Eerie ascent
    for (let i = 0; i < 5; i++) {
      playTone(200 + i * 80, 'sine', 0.4, 0.2, i * 0.15);
    }
  }

  function playSoundAmbient() {
    // Creepy background droning
    const freq = 55 + Math.random() * 30;
    playTone(freq, 'sawtooth', 2.0, 0.04);
    playTone(freq * 1.5, 'sine', 1.5, 0.02, 0.3);
  }

  // ── INIT ─────────────────────────────────────────────────
  function init() {
    const canvas = document.getElementById('game-canvas');

    renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: false,
      powerPreference: 'high-performance',
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.shadowMap.enabled = false;

    scene = new THREE.Scene();
    scene.background = new THREE.Color(0x050500);
    scene.fog = new THREE.FogExp2(0x050500, 0.06);

    camera = new THREE.PerspectiveCamera(80, window.innerWidth / window.innerHeight, 0.1, 80);

    clock = new THREE.Clock();

    setupInput(canvas);
    window.addEventListener('resize', onResize);

    Minimap.init();
  }

  // ── START / RESTART ───────────────────────────────────────
  function start() {
    if (!renderer) init();
    buildWorld();
    setupPointerLock();
    running = true;
    paused = false;
    gameOver = false;
    clock.getDelta();
    clock.start();
    if (animId) cancelAnimationFrame(animId);
    loop();
  }

  function restart() {
    running = false;
    if (animId) cancelAnimationFrame(animId);
    while (scene.children.length > 0) scene.remove(scene.children[0]);
    keyMeshes = [];
    collectedKeys = [false, false, false];
    exitUnlocked = false;
    doorBlocking = true;
    UI.resetKeys();
    start();
  }

  function stop() {
    running = false;
    paused = false;
    gameOver = false;
    if (animId) cancelAnimationFrame(animId);
    Ghost.dispose();
    teardownPointerLock();
    releasePointerLock();
  }

  // ── BUILD WORLD ───────────────────────────────────────────
  function buildWorld() {
    while (scene.children.length > 0) scene.remove(scene.children[0]);

    MazeGen.build(scene);

    const start = MazeGen.getPlayerStart();
    player.pos.set(start.x, player.height, start.z);
    player.vel.set(0, 0, 0);
    player.yaw = 0;
    player.pitch = 0;
    player.stamina = 1;
    player.sanity = 1;

    keyPositions = MazeGen.getKeyPositions();
    collectedKeys = [false, false, false];
    keyMeshes = [];
    for (let i = 0; i < keyPositions.length; i++) {
      const kp = keyPositions[i];
      const kmesh = createKeyMesh(i);
      kmesh.position.set(kp.x, 0.9, kp.z);
      scene.add(kmesh);
      keyMeshes.push(kmesh);
    }

    const ep = MazeGen.getExitPosition();
    exitPos.set(ep.x, 0, ep.z);
    exitMesh = createExitMarker();
    exitMesh.position.set(ep.x, 0, ep.z);
    scene.add(exitMesh);

    // Door blocking exit — positioned to actually block the corridor
    doorMesh = createDoor();
    doorMesh.position.set(ep.x, MazeGen.WALL_H / 2, ep.z - MazeGen.CELL * 0.5);
    scene.add(doorMesh);
    doorBlocking = true;

    Ghost.init(scene, null);
    Ghost.loadGhostImage('assets/ghosts/ghost.png');

    camera.position.copy(player.pos);

    // Start ambient sound after short delay
    setTimeout(() => {
      if (running) playSoundAmbient();
    }, 1000);
  }

  // ── LOOP ─────────────────────────────────────────────────
  function loop() {
    animId = requestAnimationFrame(loop);
    if (!running || paused || gameOver) return;

    const dt = Math.min(clock.getDelta(), 0.05);
    const time = clock.elapsedTime;

    update(dt, time);
    render(time);
  }

  function update(dt, time) {
    updatePlayer(dt, time);
    updateGhost(dt, time);
    updateKeys(dt, time);
    updateExit(time);
    updateHorrorFX(dt, time);
    updateHUD(dt);
    MazeGen.updateLights(time);

    // Ambient sound timer
    ambienceTimer -= dt;
    if (ambienceTimer <= 0) {
      ambienceTimer = 8 + Math.random() * 12;
      if (Math.random() < 0.6) playSoundAmbient();
    }

    Minimap.render(
      player.pos,
      Ghost.getPosition(),
      keyPositions,
      collectedKeys,
      { x: exitPos.x, z: exitPos.z }
    );
  }

  // ── PLAYER ───────────────────────────────────────────────
  function updatePlayer(dt, time) {
    // ── FIX 1: Mouse look — accumulate then apply cleanly ──
    // mouseDX/DY are raw pixel deltas from mousemove events.
    // Negative sign on yaw = turning right when moving mouse right (correct).
    // Positive sign on pitch = looking down when moving mouse down (correct).
    if (isPointerLocked) {
      player.yaw   -= mouseDX * 0.0018;
      player.pitch -= mouseDY * 0.0018;
      // Clamp vertical look (no gimbal flip)
      player.pitch = Math.max(-Math.PI / 2.5, Math.min(Math.PI / 2.5, player.pitch));
      mouseDX = 0;
      mouseDY = 0;
    }

    // ── FIX 2: Apply rotation via Euler only (no post-quaternion z-rotation) ──
    // Using 'YXZ' order: yaw first, then pitch, prevents gimbal issues.
    const euler = new THREE.Euler(player.pitch, player.yaw, 0, 'YXZ');
    camera.quaternion.setFromEuler(euler);

    // ── FIX 3: Running camera roll — apply as additional euler BEFORE setting quaternion ──
    // Instead of overriding camera.rotation.z after quaternion is set,
    // we bake the roll into the euler before converting.
    breathTimer += dt * (player.isRunning ? 12 : 4);
    if (player.isRunning) {
      const roll = Math.sin(breathTimer) * 0.018;
      const eulerWithRoll = new THREE.Euler(player.pitch, player.yaw, roll, 'YXZ');
      camera.quaternion.setFromEuler(eulerWithRoll);
    }

    // Camera position + breathing bob (Y only, no X to avoid drift)
    camera.position.copy(player.pos);
    const bobY = Math.sin(breathTimer) * (player.isRunning ? 0.06 : 0.025);
    camera.position.y += bobY;

    // ── FIX 4: Movement vectors — correct right-strafe calculation ──
    // forward: -sin(yaw) X, -cos(yaw) Z  ← correct for YXZ
    // right:    cos(yaw) X, -sin(yaw) Z  ← was wrong, fixed here:
    const sinY = Math.sin(player.yaw);
    const cosY = Math.cos(player.yaw);
    const forward = new THREE.Vector3(-sinY, 0, -cosY);
    const right   = new THREE.Vector3( cosY,  0, -sinY);

    let moveVec = new THREE.Vector3();
    if (keys['w'] || keys['arrowup'])    moveVec.add(forward);
    if (keys['s'] || keys['arrowdown'])  moveVec.sub(forward);
    if (keys['a'] || keys['arrowleft'])  moveVec.sub(right);
    if (keys['d'] || keys['arrowright']) moveVec.add(right);

    const isMoving = moveVec.lengthSq() > 0;

    // ── FIX 5: Shift/stamina — reset isRunning properly each frame ──
    player.isRunning = !!(keys['shift'] && player.stamina > 0.05 && isMoving);
    if (player.isRunning) {
      player.stamina = Math.max(0, player.stamina - dt * 0.25);
      if (player.stamina <= 0) player.isRunning = false;
    } else {
      player.stamina = Math.min(1, player.stamina + dt * 0.15);
    }

    const spd = player.isRunning ? player.runSpeed : player.speed;
    if (isMoving) {
      moveVec.normalize().multiplyScalar(spd * dt);
      // Footstep sounds
      playFootstep(player.isRunning);
    }

    // Collision — slide on walls
    const margin = 0.4;
    const nx = player.pos.x + moveVec.x;
    const nz = player.pos.z + moveVec.z;

    if (!MazeGen.isWall(nx, player.pos.z, margin)) {
      player.pos.x = nx;
    }
    if (!MazeGen.isWall(player.pos.x, nz, margin)) {
      player.pos.z = nz;
    }

    // ── FIX 6: Door collision — block player from exiting without keys ──
    if (doorBlocking && doorMesh) {
      const doorDist = player.pos.distanceTo(doorMesh.position);
      if (doorDist < 1.8) {
        // Push player back away from door
        const pushDir = player.pos.clone().sub(doorMesh.position);
        pushDir.y = 0;
        if (pushDir.lengthSq() > 0) {
          pushDir.normalize().multiplyScalar(1.8 - doorDist + 0.05);
          player.pos.x += pushDir.x;
          player.pos.z += pushDir.z;
        }
      }
    }

    player.pos.y = player.height;

    // Interact
    if (keys['e']) {
      checkKeyPickup();
      checkExitInteract();
      keys['e'] = false;
    }

    // Prompts
    let nearKey = false;
    for (let i = 0; i < keyPositions.length; i++) {
      if (collectedKeys[i]) continue;
      const d = player.pos.distanceTo(
        new THREE.Vector3(keyPositions[i].x, player.pos.y, keyPositions[i].z)
      );
      if (d < 2.5) {
        UI.showInteractPrompt('[E] Ambil Kunci ' + (i + 1));
        nearKey = true;
        break;
      }
    }

    if (!nearKey) {
      const exitDist = player.pos.distanceTo(
        new THREE.Vector3(exitPos.x, player.pos.y, exitPos.z)
      );
      if (exitDist < 3.0) {
        if (exitUnlocked) {
          UI.showInteractPrompt('[E] KELUAR — SELAMAT!');
          nearKey = true;
        } else {
          const needed = collectedKeys.filter(Boolean).length;
          UI.showInteractPrompt(`Kunci: ${needed}/3 — Pintu Terkunci`);
          nearKey = true;
        }
      }
    }

    if (!nearKey) UI.hideInteractPrompt();
  }

  // ── FIX 7: Separate exit interact check ──────────────────
  function checkExitInteract() {
    if (!exitUnlocked) return;
    const exitDist = player.pos.distanceTo(
      new THREE.Vector3(exitPos.x, player.pos.y, exitPos.z)
    );
    if (exitDist < 3.0) {
      triggerWin();
    }
  }

  function checkKeyPickup() {
    for (let i = 0; i < keyPositions.length; i++) {
      if (collectedKeys[i]) continue;
      const d = player.pos.distanceTo(
        new THREE.Vector3(keyPositions[i].x, player.pos.y, keyPositions[i].z)
      );
      if (d < 2.5) {
        collectedKeys[i] = true;
        scene.remove(keyMeshes[i]);
        UI.showKeyCollected(i);
        playSoundKeyPickup();

        if (collectedKeys.every(Boolean)) {
          exitUnlocked = true;
          doorBlocking = false;
          if (doorMesh) {
            scene.remove(doorMesh);
            doorMesh = null;
          }
          UI.showFlash('green');
          playSoundAllKeysCollected();
          // Brief text notification
          UI.showInteractPrompt('SEMUA KUNCI TERKUMPUL — CARI PINTU KELUAR!');
          setTimeout(() => UI.hideInteractPrompt(), 3000);
        }
        break;
      }
    }
  }

  // ── GHOST ─────────────────────────────────────────────────
  let ghostNearSoundTimer = 0;

  function updateGhost(dt, time) {
    const gpos = Ghost.getPosition();
    const toGhost = gpos.clone().sub(player.pos);
    const sinY = Math.sin(player.yaw);
    const cosY = Math.cos(player.yaw);
    const forward = new THREE.Vector3(-sinY, 0, -cosY);
    const dot = toGhost.clone().normalize().dot(forward);
    const playerVisible = dot > 0.3;

    const info = Ghost.update(dt, player.pos, playerVisible);
    if (!info) return;

    if (info.isCaught && !gameOver) {
      playSoundCaught();
      triggerDeath();
      return;
    }

    ghostNearSoundTimer -= dt;

    if (info.isClose) {
      UI.showGhostWarning(true);
      UI.showFlash('red');
      if (Math.random() < 0.02) UI.screenShake();
      player.sanity = Math.max(0, player.sanity - dt * 0.4);
      if (ghostNearSoundTimer <= 0) {
        playSoundGhostNear();
        ghostNearSoundTimer = 0.5;
      }
    } else if (info.distToPlayer < 10) {
      UI.showGhostWarning(true);
      player.sanity = Math.max(0, player.sanity - dt * 0.08);
      if (ghostNearSoundTimer <= 0) {
        playSoundGhostNear();
        ghostNearSoundTimer = 2.0;
      }
    } else {
      UI.showGhostWarning(false);
      player.sanity = Math.min(1, player.sanity + dt * 0.03);
    }
  }

  // ── KEYS & EXIT ───────────────────────────────────────────
  function updateKeys(dt, time) {
    for (let i = 0; i < keyMeshes.length; i++) {
      if (collectedKeys[i] || !keyMeshes[i]) continue;
      keyMeshes[i].rotation.y += dt * 2;
      keyMeshes[i].position.y = 0.9 + Math.sin(time * 3 + i * 2) * 0.15;
    }
  }

  function updateExit(time) {
    if (!exitMesh) return;
    exitMesh.rotation.y += 0.01;
    // Pulse opacity when unlocked
    if (exitUnlocked && exitMesh.children[0]) {
      exitMesh.children[0].material.opacity = 0.3 + Math.sin(time * 4) * 0.15;
      exitMesh.children[1].intensity = 0.8 + Math.sin(time * 4) * 0.4;
    }
  }

  // ── HORROR FX ─────────────────────────────────────────────
  function updateHorrorFX(dt, time) {
    const insanity = 1 - player.sanity;

    UI.setVignetteIntensity(insanity * 0.7 + Ghost.getAlertLevel() * 0.3);

    if (insanity > 0.5) {
      const tiltAmt = (insanity - 0.5) * 0.06;
      // Apply tilt via separate euler to avoid overriding look rotation
      // We achieve this by adding to the existing z of the current quaternion-derived euler
      const curEuler = new THREE.Euler().setFromQuaternion(camera.quaternion, 'YXZ');
      curEuler.z += Math.sin(time * 3) * tiltAmt * dt;
      camera.quaternion.setFromEuler(curEuler);
    }

    sanityFlickerTimer -= dt;
    if (player.sanity < 0.3 && sanityFlickerTimer <= 0) {
      sanityFlickerTimer = Math.random() * 2 + 0.5;
      UI.showFlash(Math.random() < 0.5 ? 'white' : 'red');
    }
  }

  function updateHUD(dt) {
    UI.setStamina(player.stamina);
    UI.setSanity(player.sanity);
  }

  // ── RENDER ────────────────────────────────────────────────
  function render(time) {
    renderer.render(scene, camera);
  }

  // ── OBJECT CREATORS ───────────────────────────────────────
  function createKeyMesh(index) {
    const colors = [0xffcc00, 0xff6600, 0xff0066];
    const group = new THREE.Group();

    const bodyGeo = new THREE.TorusGeometry(0.18, 0.04, 8, 16);
    const stemGeo = new THREE.CylinderGeometry(0.03, 0.03, 0.4, 8);
    const mat = new THREE.MeshLambertMaterial({
      color: colors[index],
      emissive: colors[index],
      emissiveIntensity: 0.4,
    });

    const body = new THREE.Mesh(bodyGeo, mat);
    body.rotation.x = Math.PI / 2;
    group.add(body);

    const stem = new THREE.Mesh(stemGeo, mat);
    stem.position.set(0, -0.25, 0);
    group.add(stem);

    const light = new THREE.PointLight(colors[index], 0.5, 3);
    group.add(light);

    return group;
  }

  function createExitMarker() {
    const group = new THREE.Group();

    const geo = new THREE.PlaneGeometry(2.5, MazeGen.WALL_H);
    const mat = new THREE.MeshBasicMaterial({
      color: 0x00ff55,
      transparent: true,
      opacity: 0.25,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const plane = new THREE.Mesh(geo, mat);
    plane.position.y = MazeGen.WALL_H / 2;
    group.add(plane);

    const light = new THREE.PointLight(0x00ff55, 0.8, 8);
    light.position.y = 1.5;
    group.add(light);

    // Glow ring on floor
    const ringGeo = new THREE.RingGeometry(0.5, 1.5, 24);
    ringGeo.rotateX(-Math.PI / 2);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0x00ff55,
      transparent: true,
      opacity: 0.3,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.position.y = 0.02;
    group.add(ring);

    return group;
  }

  function createDoor() {
    const geo = new THREE.BoxGeometry(MazeGen.CELL, MazeGen.WALL_H, 0.25);
    const mat = new THREE.MeshLambertMaterial({ color: 0x3a2010 });
    const mesh = new THREE.Mesh(geo, mat);
    return mesh;
  }

  // ── WIN / DEATH ───────────────────────────────────────────
  function triggerDeath() {
    if (gameOver) return;
    gameOver = true;
    running = false;
    releasePointerLock();
    UI.screenShake();
    UI.showFlash('red');
    setTimeout(() => UI.showCaught(), 400);
  }

  function triggerWin() {
    if (gameOver) return;
    gameOver = true;
    running = false;
    releasePointerLock();
    playSoundWin();
    setTimeout(() => UI.showWin(), 600);
  }

  // ── PAUSE ─────────────────────────────────────────────────
  function pause() {
    if (!running || gameOver) return;
    paused = true;
    releasePointerLock();
    UI.showPause();
  }

  function resume() {
    if (!paused) return;
    paused = false;
    UI.hidePause();
    setupPointerLock();
  }

  // ── INPUT ─────────────────────────────────────────────────
  function setupInput(canvas) {
    document.addEventListener('keydown', e => {
      const k = e.key.toLowerCase();
      keys[k] = true;
      if (k === 'escape') {
        if (paused) resume();
        else pause();
      }
      // Prevent browser scroll on arrow/space
      if (['arrowup','arrowdown','arrowleft','arrowright',' '].includes(k)) {
        e.preventDefault();
      }
    });

    document.addEventListener('keyup', e => {
      keys[e.key.toLowerCase()] = false;
    });

    // ── FIX 8: Mouse — use raw movementX/Y only, no accumulation across frames ──
    // Accumulation caused jitter when mouse decelerated; we now apply directly each frame.
    document.addEventListener('mousemove', e => {
      if (isPointerLocked) {
        mouseDX += e.movementX || 0;
        mouseDY += e.movementY || 0;
      }
    });

    // Unlock audio on first user interaction
    canvas.addEventListener('click', () => {
      getAudioCtx();
    }, { once: true });
  }

  function setupPointerLock() {
    teardownPointerLock();
    const overlay = document.getElementById('pointer-lock-overlay');
    const canvas = document.getElementById('game-canvas');
    overlay.addEventListener('click', requestPointerLock);
    canvas.addEventListener('click', requestPointerLock);
    document.addEventListener('pointerlockchange', onPointerLockChange);
    document.addEventListener('mozpointerlockchange', onPointerLockChange);
    UI.showPointerLock();
  }

  function teardownPointerLock() {
    const overlay = document.getElementById('pointer-lock-overlay');
    const canvas = document.getElementById('game-canvas');
    if (overlay) overlay.removeEventListener('click', requestPointerLock);
    if (canvas) canvas.removeEventListener('click', requestPointerLock);
    document.removeEventListener('pointerlockchange', onPointerLockChange);
    document.removeEventListener('mozpointerlockchange', onPointerLockChange);
    const gs = document.getElementById('game-screen');
    if (gs) gs.classList.remove('pointer-locked');
  }

  function requestPointerLock() {
    if (!running || gameOver) return;
    const canvas = document.getElementById('game-canvas');
    const p = canvas.requestPointerLock();
    if (p && p.catch) p.catch(() => {});
    // Wake up audio context on pointer lock
    getAudioCtx();
  }

  function releasePointerLock() {
    try { document.exitPointerLock(); } catch(e) {}
    isPointerLocked = false;
    mouseDX = 0; mouseDY = 0;
    const gs = document.getElementById('game-screen');
    if (gs) gs.classList.remove('pointer-locked');
  }

  function onPointerLockChange() {
    const canvas = document.getElementById('game-canvas');
    const gs = document.getElementById('game-screen');
    isPointerLocked = (
      document.pointerLockElement === canvas ||
      document.mozPointerLockElement === canvas
    );
    if (isPointerLocked) {
      UI.hidePointerLock();
      if (gs) gs.classList.add('pointer-locked');
      // Reset deltas on lock to prevent sudden camera jump
      mouseDX = 0; mouseDY = 0;
    } else {
      if (gs) gs.classList.remove('pointer-locked');
      if (running && !paused && !gameOver) UI.showPointerLock();
    }
  }

  function onResize() {
    if (!renderer || !camera) return;
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  }

  return {
    start, restart, stop,
    pause, resume,
  };
})();
