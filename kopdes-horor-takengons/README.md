# KOPDES HOROR TAKENGON
### Browser Horror Game — Three.js / WebGL

---

## 🕹️ Cara Bermain

1. Buka `index.html` di browser modern (Chrome, Firefox, Edge)
2. Klik **MULAI GAME** di menu utama
3. Klik layar untuk mengaktifkan kontrol mouse
4. Cari **3 kunci** tersembunyi di labirin
5. Bawa kunci ke **pintu keluar** (marker hijau di minimap)
6. Jangan biarkan hantu menangkapmu!

---

## 🗂️ Struktur File

```
kopdes-horor-takengon/
├── index.html              ← Entry point
├── css/
│   └── style.css           ← UI & glitch effects
├── js/
│   ├── main.js             ← Bootstrap
│   ├── game.js             ← Engine utama
│   ├── maze.js             ← Procedural labirin
│   ├── ghost.js            ← AI Hantu (Nextbot)
│   ├── minimap.js          ← Renderer minimap
│   └── ui.js               ← UI controller
└── assets/
    └── ghosts/
        └── ghost.png       ← Gambar hantu (ganti sesuai selera!)
```

---

## 🎃 Mengganti Gambar Hantu

Ganti file `assets/ghosts/ghost.png` dengan gambar hantumu sendiri.
- **Format**: PNG dengan background transparan
- **Ukuran ideal**: 256×400 px atau rasio 2:3
- Semakin creepy semakin bagus!

---

## 🔧 Kontrol

| Tombol | Aksi |
|--------|------|
| W A S D | Bergerak |
| Mouse | Lihat sekitar |
| Shift | Berlari (habiskan stamina) |
| E | Ambil kunci / Keluar |
| ESC | Pause |

---

## ⚙️ Teknologi

- **Three.js r128** — 3D WebGL rendering
- Procedural maze generation (Recursive Backtracker DFS)
- Billboard sprite ghost (Nextbot-style)
- Procedural textures (Backrooms aesthetic)
- Real-time minimap
- Sanity + stamina system
- Atmospheric flickering lights
- Glitch UI effects (CSS + Canvas)

---

## 📋 Requirement Browser

- Chrome 80+ / Firefox 75+ / Edge 80+
- WebGL enabled
- JavaScript enabled
- Pointer Lock API support

---

## ⚠️ Peringatan

Game ini mengandung:
- Efek visual mengejutkan (jump scare visual)
- Konten horor (hantu, suasana gelap)
- Efek glitch layar

Dimainkan dengan headphone untuk pengalaman terbaik.

---

**Dibuat di Takengon, Aceh Tengah**  
*"Tidak ada yang keluar hidup-hidup"*
