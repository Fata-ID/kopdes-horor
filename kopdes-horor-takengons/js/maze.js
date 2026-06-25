/* maze.js — Procedural labyrinth generation */
'use strict';

const MazeGen = (() => {
  // ── CONFIG ──────────────────────────────────────────────
  const CELL = 4;          // world units per cell
  const WALL_H = 3.2;      // wall height
  const COLS = 21;         // must be odd
  const ROWS = 21;

  let grid = [];

  // ── MAZE DATA ────────────────────────────────────────────
  function generate() {
    // Fill everything with walls (1)
    grid = Array.from({ length: ROWS }, () => new Array(COLS).fill(1));

    // Recursive backtracker DFS
    const visited = Array.from({ length: ROWS }, () => new Array(COLS).fill(false));
    function carve(r, c) {
      visited[r][c] = true;
      grid[r][c] = 0;
      const dirs = shuffle([[0,-2],[0,2],[-2,0],[2,0]]);
      for (const [dr, dc] of dirs) {
        const nr = r + dr, nc = c + dc;
        if (nr > 0 && nr < ROWS-1 && nc > 0 && nc < COLS-1 && !visited[nr][nc]) {
          grid[r + dr/2][c + dc/2] = 0;
          carve(nr, nc);
        }
      }
    }
    carve(1, 1);

    // Force exit corridor
    grid[ROWS-2][COLS-2] = 0;
    grid[ROWS-2][COLS-3] = 0;

    return grid;
  }

  function shuffle(arr) {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  }

  // ── THREE.JS SCENE BUILD ────────────────────────────────
  function build(scene) {
    generate();

    // Materials — Backrooms aesthetic
    const wallTex = createWallTexture();
    const floorTex = createFloorTexture();
    const ceilTex  = createCeilingTexture();

    const wallMat = new THREE.MeshLambertMaterial({ map: wallTex });
    const floorMat = new THREE.MeshLambertMaterial({ map: floorTex });
    const ceilMat  = new THREE.MeshLambertMaterial({ map: ceilTex, color: 0x888866 });

    // Merge geometries for performance
    const wallGeos = [];
    const floorGeos = [];

    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        const wx = c * CELL - (COLS * CELL) / 2;
        const wz = r * CELL - (ROWS * CELL) / 2;

        if (grid[r][c] === 1) {
          // Wall block
          const geo = new THREE.BoxGeometry(CELL, WALL_H, CELL);
          geo.translate(wx + CELL/2, WALL_H/2, wz + CELL/2);
          wallGeos.push(geo);
        } else {
          // Floor tile
          const fg = new THREE.PlaneGeometry(CELL, CELL);
          fg.rotateX(-Math.PI/2);
          fg.translate(wx + CELL/2, 0, wz + CELL/2);
          floorGeos.push(fg);

          // Ceiling tile
          const cg = new THREE.PlaneGeometry(CELL, CELL);
          cg.rotateX(Math.PI/2);
          cg.translate(wx + CELL/2, WALL_H, wz + CELL/2);
          floorGeos.push(cg);
        }
      }
    }

    // Merge and add
    if (wallGeos.length) {
      const merged = mergeGeometries(wallGeos);
      if (merged) {
        const mesh = new THREE.Mesh(merged, wallMat);
        mesh.receiveShadow = true;
        scene.add(mesh);
      }
    }
    if (floorGeos.length) {
      const merged = mergeGeometries(floorGeos);
      if (merged) {
        const mesh = new THREE.Mesh(merged, [floorMat, ceilMat]);
        mesh.receiveShadow = true;
        scene.add(mesh);
      }
    }

    // Atmospheric fog tubes — flickering lights
    addLights(scene);

    return { grid, CELL, ROWS, COLS, WALL_H };
  }

  function mergeGeometries(geos) {
    if (!geos.length) return null;
    const positions = [], normals = [], uvs = [];
    for (const g of geos) {
      const pos = g.attributes.position.array;
      const nor = g.attributes.normal.array;
      const uv  = g.attributes.uv.array;
      for (let i = 0; i < pos.length; i++) positions.push(pos[i]);
      for (let i = 0; i < nor.length; i++) normals.push(nor[i]);
      for (let i = 0; i < uv.length;  i++) uvs.push(uv[i]);
    }

    const indices = [];
    let offset = 0;
    for (const g of geos) {
      const idx = g.index ? g.index.array : null;
      const vCount = g.attributes.position.count;
      if (idx) {
        for (let i = 0; i < idx.length; i++) indices.push(idx[i] + offset);
      } else {
        for (let i = 0; i < vCount; i++) indices.push(i + offset);
      }
      offset += vCount;
    }

    const merged = new THREE.BufferGeometry();
    merged.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    merged.setAttribute('normal',   new THREE.Float32BufferAttribute(normals, 3));
    merged.setAttribute('uv',       new THREE.Float32BufferAttribute(uvs, 2));
    merged.setIndex(indices);
    geos.forEach(g => g.dispose());
    return merged;
  }

  // ── PROCEDURAL TEXTURES ─────────────────────────────────
  function createWallTexture() {
    const size = 256;
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = size;
    const ctx = canvas.getContext('2d');

    // Yellow/beige Backrooms wallpaper
    ctx.fillStyle = '#c8b870';
    ctx.fillRect(0, 0, size, size);

    // Grid pattern — classic Backrooms tiles
    ctx.strokeStyle = 'rgba(160,140,80,0.7)';
    ctx.lineWidth = 2;
    for (let i = 0; i <= 8; i++) {
      const x = i * (size/8);
      ctx.beginPath(); ctx.moveTo(x,0); ctx.lineTo(x,size); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0,x); ctx.lineTo(size,x); ctx.stroke();
    }

    // Dirt/stains
    for (let i = 0; i < 20; i++) {
      const rx = Math.random()*size, ry = Math.random()*size;
      const r = Math.random()*18+4;
      ctx.beginPath();
      ctx.arc(rx, ry, r, 0, Math.PI*2);
      ctx.fillStyle = `rgba(100,80,40,${Math.random()*0.15})`;
      ctx.fill();
    }

    // Dark smudge corners
    const grad = ctx.createRadialGradient(size/2,size/2,size*0.3,size/2,size/2,size*0.8);
    grad.addColorStop(0,'transparent');
    grad.addColorStop(1,'rgba(30,20,0,0.35)');
    ctx.fillStyle = grad;
    ctx.fillRect(0,0,size,size);

    // Random scratches
    ctx.strokeStyle='rgba(80,60,20,0.3)';ctx.lineWidth=1;
    for(let i=0;i<8;i++){
      ctx.beginPath();
      ctx.moveTo(Math.random()*size,Math.random()*size);
      ctx.lineTo(Math.random()*size,Math.random()*size);
      ctx.stroke();
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(1, 0.8);
    return tex;
  }

  function createFloorTexture() {
    const size = 256;
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = size;
    const ctx = canvas.getContext('2d');

    // Dirty tile floor
    ctx.fillStyle = '#888866';
    ctx.fillRect(0, 0, size, size);

    const tSize = size/4;
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 4; c++) {
        const shade = 120 + Math.random()*20;
        ctx.fillStyle = `rgb(${shade},${shade-10},${shade-20})`;
        ctx.fillRect(c*tSize+1, r*tSize+1, tSize-2, tSize-2);
      }
    }

    // Grout lines
    ctx.strokeStyle='rgba(40,40,30,0.8)';ctx.lineWidth=2;
    for(let i=0;i<=4;i++){
      const p=i*tSize;
      ctx.beginPath();ctx.moveTo(p,0);ctx.lineTo(p,size);ctx.stroke();
      ctx.beginPath();ctx.moveTo(0,p);ctx.lineTo(size,p);ctx.stroke();
    }

    // Stains
    for(let i=0;i<10;i++){
      ctx.beginPath();
      ctx.arc(Math.random()*size,Math.random()*size,Math.random()*15+3,0,Math.PI*2);
      ctx.fillStyle=`rgba(40,30,20,${Math.random()*0.2})`;
      ctx.fill();
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(2, 2);
    return tex;
  }

  function createCeilingTexture() {
    const size = 256;
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = size;
    const ctx = canvas.getContext('2d');

    ctx.fillStyle = '#aaa88a';
    ctx.fillRect(0, 0, size, size);

    // Ceiling tiles
    const tSize = size/4;
    for(let r=0;r<4;r++) for(let c=0;c<4;c++){
      const s=140+Math.random()*15;
      ctx.fillStyle=`rgb(${s},${s-5},${s-20})`;
      ctx.fillRect(c*tSize+1,r*tSize+1,tSize-2,tSize-2);
    }

    // Water stains
    for(let i=0;i<6;i++){
      const grd=ctx.createRadialGradient(
        Math.random()*size,Math.random()*size,0,
        Math.random()*size,Math.random()*size,Math.random()*40+10
      );
      grd.addColorStop(0,'rgba(80,70,40,0.25)');
      grd.addColorStop(1,'transparent');
      ctx.fillStyle=grd;
      ctx.fillRect(0,0,size,size);
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(2, 2);
    return tex;
  }

  // ── LIGHTS ──────────────────────────────────────────────
  const flickerLights = [];

  function addLights(scene) {
    flickerLights.length = 0;

    // Ambient — dim yellowish
    const ambient = new THREE.AmbientLight(0x887755, 0.4);
    scene.add(ambient);

    // Ceiling fluorescent lights — every 4 cells
    for (let r = 1; r < ROWS; r += 4) {
      for (let c = 1; c < COLS; c += 4) {
        if (grid[r][c] === 0) {
          const wx = c * CELL - (COLS * CELL) / 2 + CELL/2;
          const wz = r * CELL - (ROWS * CELL) / 2 + CELL/2;
          const light = new THREE.PointLight(0xffffcc, 0.9, CELL * 6);
          light.position.set(wx, WALL_H - 0.2, wz);
          light.baseIntensity = 0.6 + Math.random() * 0.5;
          light.flickerSpeed = 0.5 + Math.random() * 2;
          light.flickerOffset = Math.random() * Math.PI * 2;
          scene.add(light);
          flickerLights.push(light);
        }
      }
    }
  }

  function updateLights(time) {
    for (const light of flickerLights) {
      const t = time * light.flickerSpeed + light.flickerOffset;
      // Occasional stutter flicker
      const stutter = Math.random() < 0.002 ? (Math.random() < 0.5 ? 0 : 2) : 1;
      light.intensity = light.baseIntensity * (0.85 + 0.15 * Math.sin(t)) * stutter;
    }
  }

  // ── SPAWN POINTS ────────────────────────────────────────
  function getOpenCells() {
    const cells = [];
    for (let r = 1; r < ROWS-1; r++)
      for (let c = 1; c < COLS-1; c++)
        if (grid[r][c] === 0)
          cells.push([r, c]);
    return cells;
  }

  function cellToWorld(r, c) {
    return {
      x: c * CELL - (COLS * CELL) / 2 + CELL/2,
      y: 0,
      z: r * CELL - (ROWS * CELL) / 2 + CELL/2,
    };
  }

  function worldToCell(x, z) {
    const col = Math.floor((x + (COLS * CELL) / 2) / CELL);
    const row = Math.floor((z + (ROWS * CELL) / 2) / CELL);
    return { r: row, c: col };
  }

  function isWall(x, z, margin = 0.5) {
    const { r, c } = worldToCell(x, z);
    // Check 4 corners with margin
    const offsets = [
      [margin, margin], [margin, -margin],
      [-margin, margin], [-margin, -margin]
    ];
    for (const [dx, dz] of offsets) {
      const nr = Math.floor((z + dz + (ROWS * CELL) / 2) / CELL);
      const nc = Math.floor((x + dx + (COLS * CELL) / 2) / CELL);
      if (nr < 0 || nr >= ROWS || nc < 0 || nc >= COLS) return true;
      if (grid[nr][nc] === 1) return true;
    }
    return false;
  }

  function getPlayerStart() {
    return cellToWorld(1, 1);
  }

  function getExitPosition() {
    return cellToWorld(ROWS-2, COLS-2);
  }

  function getKeyPositions() {
    const open = getOpenCells().filter(([r,c]) => {
      const dist = Math.abs(r-1) + Math.abs(c-1);
      return dist > 10; // Far from start
    });
    const picks = [];
    while (picks.length < 3 && open.length) {
      const idx = Math.floor(Math.random() * open.length);
      picks.push(cellToWorld(open[idx][0], open[idx][1]));
      open.splice(idx, 1);
    }
    return picks;
  }

  function getGhostStart() {
    // Start far from player
    const open = getOpenCells().filter(([r,c]) => {
      return r > ROWS/2 || c > COLS/2;
    });
    if (!open.length) return cellToWorld(ROWS-3, COLS-3);
    const pick = open[Math.floor(Math.random() * open.length)];
    return cellToWorld(pick[0], pick[1]);
  }

  return {
    build, generate, updateLights,
    getPlayerStart, getExitPosition, getKeyPositions, getGhostStart,
    isWall, cellToWorld, worldToCell,
    CELL, ROWS, COLS, WALL_H,
    get grid() { return grid; }
  };
})();
