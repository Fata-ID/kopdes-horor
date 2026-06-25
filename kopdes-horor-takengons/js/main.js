/* main.js — Bootstrap & Loading Sequence */
'use strict';

window.addEventListener('DOMContentLoaded', () => {

  // Show loading screen immediately
  document.getElementById('loading-screen').style.display = 'flex';
  document.getElementById('loading-screen').classList.add('active');

  // Hide all others
  ['home-screen','howto-screen','credits-screen','game-screen'].forEach(id => {
    const el = document.getElementById(id);
    el.style.display = 'none';
    el.classList.remove('active');
  });

  // Initialize UI handlers
  UI.init();

  // Simulate preloading (Three.js + assets)
  UI.startLoading(() => {
    // Loading complete → home screen shown by startLoading
  });

  // Horror ambient: random site-wide glitch
  setInterval(() => {
    if (Math.random() < 0.05) {
      document.body.style.transform = `translate(${(Math.random()-0.5)*4}px,${(Math.random()-0.5)*2}px)`;
      setTimeout(() => { document.body.style.transform = ''; }, 80);
    }
  }, 500);

  // Randomly invert colors briefly
  setInterval(() => {
    if (Math.random() < 0.005) {
      document.body.style.filter = 'invert(1)';
      setTimeout(() => { document.body.style.filter = ''; }, 50);
    }
  }, 3000);

});
