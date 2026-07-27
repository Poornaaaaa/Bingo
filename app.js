// Game State
let state = {
  numbers: [],
  struck: Array(25).fill(false),
  completedLines: [], // Array of line IDs, e.g., 'row-0', 'col-3', 'diag-0'
  isMuted: false,
  hasWon: false,
  theme: 'dark'
};

// Web Audio API Context
let audioCtx = null;

// Confetti Particle System
let confettiActive = false;
let confettiParticles = [];
const confettiColors = ['#06b6d4', '#8b5cf6', '#ec4899', '#10b981', '#f59e0b', '#3b82f6'];

// Line Definitions for 5x5 board
// Index layout:
//  0  1  2  3  4
//  5  6  7  8  9
// 10 11 12 13 14
// 15 16 17 18 19
// 20 21 22 23 24
const LINES = [
  // Rows
  { id: 'row-0', indices: [0, 1, 2, 3, 4], type: 'row', index: 0 },
  { id: 'row-1', indices: [5, 6, 7, 8, 9], type: 'row', index: 1 },
  { id: 'row-2', indices: [10, 11, 12, 13, 14], type: 'row', index: 2 },
  { id: 'row-3', indices: [15, 16, 17, 18, 19], type: 'row', index: 3 },
  { id: 'row-4', indices: [20, 21, 22, 23, 24], type: 'row', index: 4 },
  // Columns
  { id: 'col-0', indices: [0, 5, 10, 15, 20], type: 'col', index: 0 },
  { id: 'col-1', indices: [1, 6, 11, 16, 21], type: 'col', index: 1 },
  { id: 'col-2', indices: [2, 7, 12, 17, 22], type: 'col', index: 2 },
  { id: 'col-3', indices: [3, 8, 13, 18, 23], type: 'col', index: 3 },
  { id: 'col-4', indices: [4, 9, 14, 19, 24], type: 'col', index: 4 },
  // Diagonals
  { id: 'diag-0', indices: [0, 6, 12, 18, 24], type: 'diag', index: 0 }, // Top-Left to Bottom-Right
  { id: 'diag-1', indices: [4, 8, 12, 16, 20], type: 'diag', index: 1 }  // Top-Right to Bottom-Left
];

// Elements
const boardEl = document.getElementById('bingo-board');
const strikeSvgEl = document.getElementById('strike-lines-svg');
const btnShuffle = document.getElementById('btn-shuffle');
const btnReset = document.getElementById('btn-reset');
const btnTheme = document.getElementById('btn-theme');
const themeIconSun = document.getElementById('theme-icon-sun');
const themeIconMoon = document.getElementById('theme-icon-moon');
const btnAudio = document.getElementById('btn-audio');
const soundIconOn = document.getElementById('sound-icon-on');
const soundIconOff = document.getElementById('sound-icon-off');
const strikeCounterEl = document.getElementById('strike-counter');
const roomDisplayEl = document.getElementById('room-display');
let socket = null;
let roomCode = '';
const victoryModalEl = document.getElementById('victory-modal');
const victoryLinesEl = document.getElementById('victory-lines');
const btnVictoryVerify = document.getElementById('btn-victory-verify');
const btnVictoryRestart = document.getElementById('btn-victory-restart');
const canvasConfetti = document.getElementById('confetti-canvas');
const ctxConfetti = canvasConfetti.getContext('2d');
const canvasBg = document.getElementById('bg-canvas');
const ctxBg = canvasBg.getContext('2d');
let bgParticles = [];

const bgParticleColorsDark = ['rgba(6, 182, 212, 0.08)', 'rgba(139, 92, 246, 0.08)', 'rgba(236, 72, 153, 0.08)'];
const bgParticleColorsLight = ['rgba(8, 145, 178, 0.12)', 'rgba(109, 40, 217, 0.12)', 'rgba(219, 39, 119, 0.12)'];

// Initialize App
function init() {
  loadState();
  applyTheme();

  // Resolve room code from URL hash
  if (window.location.hash) {
    roomCode = window.location.hash.substring(1).toUpperCase();
  } else {
    roomCode = generateRoomCode();
    window.location.hash = roomCode;
  }
  if (roomDisplayEl) {
    roomDisplayEl.textContent = roomCode;
  }

  // Connect WebSocket
  connectWebSocket();

  if (state.numbers.length === 0) {
    shuffleBoard();
  } else {
    renderBoard();
    updateLines(false); // don't play sound on load
  }
  setupAudioToggle();
  setupEventListeners();
  initBgCanvas();
  setupSplash();
  resizeConfettiCanvas();
  window.addEventListener('resize', resizeConfettiCanvas);
}

// Load state from LocalStorage
function loadState() {
  try {
    const saved = localStorage.getItem('hyperbingo_state');
    if (saved) {
      const parsed = JSON.parse(saved);
      if (parsed.numbers && parsed.numbers.length === 25) {
        state.numbers = parsed.numbers;
        state.struck = parsed.struck;
        state.isMuted = !!parsed.isMuted;
        state.hasWon = !!parsed.hasWon;
        state.theme = parsed.theme || 'dark';
      }
    }
  } catch (e) {
    console.error('Failed to load state from localStorage', e);
  }
}

// Save state to LocalStorage
function saveState() {
  try {
    localStorage.setItem('hyperbingo_state', JSON.stringify({
      numbers: state.numbers,
      struck: state.struck,
      isMuted: state.isMuted,
      hasWon: state.hasWon,
      theme: state.theme
    }));
  } catch (e) {
    console.error('Failed to save state to localStorage', e);
  }
}

// Setup Event Listeners
function setupEventListeners() {
  btnShuffle.addEventListener('click', () => {
    initAudio();
    playSynthSound('shuffle');
    shuffleBoard();
    sendWSMessage({ type: 'reset', room: roomCode });
  });

  btnReset.addEventListener('click', () => {
    initAudio();
    playSynthSound('reset');
    resetBoard();
    sendWSMessage({ type: 'reset', room: roomCode });
  });

  btnVictoryVerify.addEventListener('click', () => {
    initAudio();
    playSynthSound('click');
    victoryModalEl.classList.add('hidden');
    boardEl.classList.add('verifying');
  });

  btnVictoryRestart.addEventListener('click', () => {
    initAudio();
    playSynthSound('shuffle');
    closeVictoryModal();
    shuffleBoard();
    sendWSMessage({ type: 'reset', room: roomCode });
  });

  btnTheme.addEventListener('click', () => {
    initAudio();
    playSynthSound('click');
    state.theme = state.theme === 'dark' ? 'light' : 'dark';
    applyTheme();
    saveState();
  });

  btnAudio.addEventListener('click', toggleAudio);
}

// Audio System using Web Audio API
function initAudio() {
  if (!audioCtx) {
    audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume();
  }
}

function setupAudioToggle() {
  if (state.isMuted) {
    soundIconOn.classList.add('hidden');
    soundIconOff.classList.remove('hidden');
  } else {
    soundIconOn.classList.remove('hidden');
    soundIconOff.classList.add('hidden');
  }
}

function applyTheme() {
  if (state.theme === 'light') {
    document.body.classList.add('light-theme');
    themeIconSun.classList.add('hidden');
    themeIconMoon.classList.remove('hidden');
  } else {
    document.body.classList.remove('light-theme');
    themeIconSun.classList.remove('hidden');
    themeIconMoon.classList.add('hidden');
  }
}

function toggleAudio() {
  state.isMuted = !state.isMuted;
  setupAudioToggle();
  saveState();

  if (!state.isMuted) {
    initAudio();
    playSynthSound('click');
  }
}

// Simple Web Audio Synthesizer
function playSynthSound(type) {
  if (state.isMuted) return;
  initAudio();

  const now = audioCtx.currentTime;

  switch (type) {
    case 'click': {
      // Crisp click note
      const osc = audioCtx.createOscillator();
      const gainNode = audioCtx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(440, now); // A4
      osc.frequency.exponentialRampToValueAtTime(880, now + 0.05); // quick slide up

      gainNode.gain.setValueAtTime(0.15, now);
      gainNode.gain.exponentialRampToValueAtTime(0.01, now + 0.08);

      osc.connect(gainNode);
      gainNode.connect(audioCtx.destination);
      osc.start(now);
      osc.stop(now + 0.09);
      break;
    }
    case 'unstrike': {
      // Slidewdown note
      const osc = audioCtx.createOscillator();
      const gainNode = audioCtx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(330, now);
      osc.frequency.exponentialRampToValueAtTime(165, now + 0.12);

      gainNode.gain.setValueAtTime(0.15, now);
      gainNode.gain.exponentialRampToValueAtTime(0.01, now + 0.15);

      osc.connect(gainNode);
      gainNode.connect(audioCtx.destination);
      osc.start(now);
      osc.stop(now + 0.16);
      break;
    }
    case 'line': {
      // Harmonious chime (ascending triad chord)
      const notes = [523.25, 659.25, 783.99, 1046.50]; // C5, E5, G5, C6
      notes.forEach((freq, index) => {
        const osc = audioCtx.createOscillator();
        const gainNode = audioCtx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now + index * 0.08);

        gainNode.gain.setValueAtTime(0, now);
        gainNode.gain.linearRampToValueAtTime(0.12, now + index * 0.08 + 0.02);
        gainNode.gain.exponentialRampToValueAtTime(0.001, now + index * 0.08 + 0.4);

        osc.connect(gainNode);
        gainNode.connect(audioCtx.destination);
        osc.start(now + index * 0.08);
        osc.stop(now + index * 0.08 + 0.55);
      });
      break;
    }
    case 'win': {
      // Victory Fanfare
      const melody = [
        { f: 523.25, d: 0.1 },  // C5
        { f: 659.25, d: 0.1 },  // E5
        { f: 783.99, d: 0.1 },  // G5
        { f: 1046.50, d: 0.2 }, // C6
        { f: 880.00, d: 0.15 }, // A5
        { f: 1046.50, d: 0.4 }  // C6
      ];
      let timeOffset = 0;
      melody.forEach((note) => {
        const osc = audioCtx.createOscillator();
        const gainNode = audioCtx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(note.f, now + timeOffset);

        gainNode.gain.setValueAtTime(0, now + timeOffset);
        gainNode.gain.linearRampToValueAtTime(0.08, now + timeOffset + 0.02);
        gainNode.gain.exponentialRampToValueAtTime(0.001, now + timeOffset + note.d);

        // Add a lowpass filter to make the sawtooth sound retro/mellow
        const filter = audioCtx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(2000, now);

        osc.connect(filter);
        filter.connect(gainNode);
        gainNode.connect(audioCtx.destination);

        osc.start(now + timeOffset);
        osc.stop(now + timeOffset + note.d + 0.1);
        timeOffset += note.d * 0.9;
      });
      break;
    }
    case 'shuffle': {
      // Fast sweeping pitch
      const osc = audioCtx.createOscillator();
      const gainNode = audioCtx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(220, now);
      osc.frequency.exponentialRampToValueAtTime(1760, now + 0.18);

      gainNode.gain.setValueAtTime(0.12, now);
      gainNode.gain.exponentialRampToValueAtTime(0.01, now + 0.2);

      osc.connect(gainNode);
      gainNode.connect(audioCtx.destination);
      osc.start(now);
      osc.stop(now + 0.22);
      break;
    }
    case 'reset': {
      // Fast descending sweeping pitch
      const osc = audioCtx.createOscillator();
      const gainNode = audioCtx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(880, now);
      osc.frequency.exponentialRampToValueAtTime(110, now + 0.15);

      gainNode.gain.setValueAtTime(0.12, now);
      gainNode.gain.exponentialRampToValueAtTime(0.01, now + 0.18);

      osc.connect(gainNode);
      gainNode.connect(audioCtx.destination);
      osc.start(now);
      osc.stop(now + 0.2);
      break;
    }
  }
}

// Fisher-Yates Shuffle algorithm
function shuffle(array) {
  let currentIndex = array.length, randomIndex;
  while (currentIndex !== 0) {
    randomIndex = Math.floor(Math.random() * currentIndex);
    currentIndex--;
    [array[currentIndex], array[randomIndex]] = [
      array[randomIndex], array[currentIndex]];
  }
  return array;
}

// Generate new grid (1 to 25 shuffled)
function shuffleBoard() {
  stopConfetti();
  if (boardEl) boardEl.classList.remove('verifying');
  const arr = Array.from({ length: 25 }, (_, i) => i + 1);
  state.numbers = shuffle(arr);
  state.struck = Array(25).fill(false);
  state.completedLines = [];
  state.hasWon = false;

  saveState();
  renderBoard();
  updateLines(false);
}

// Clear strikes but keep current numbers
function resetBoard() {
  stopConfetti();
  if (boardEl) boardEl.classList.remove('verifying');
  state.struck = Array(25).fill(false);
  state.completedLines = [];
  state.hasWon = false;

  saveState();
  renderBoard();
  updateLines(false);
}

// Render dynamic cells in grid
function renderBoard() {
  boardEl.innerHTML = '';

  state.numbers.forEach((num, index) => {
    const cell = document.createElement('button');
    cell.className = 'bingo-cell';
    cell.id = `cell-${index}`;
    cell.textContent = num;
    cell.setAttribute('aria-pressed', state.struck[index]);

    if (state.struck[index]) {
      cell.classList.add('struck');
    }

    cell.addEventListener('click', () => toggleCell(index));
    boardEl.appendChild(cell);
  });
}

// Toggle strike cell state
function toggleCell(index) {
  initAudio();

  const isCurrentlyStruck = state.struck[index];
  state.struck[index] = !isCurrentlyStruck;

  const cell = document.getElementById(`cell-${index}`);
  if (state.struck[index]) {
    cell.classList.add('struck');
    cell.setAttribute('aria-pressed', 'true');
    playSynthSound('click');

    // Broadcast the strike of this number to other clients in the room
    const number = state.numbers[index];
    sendWSMessage({ type: 'strike', room: roomCode, number: number });
  } else {
    cell.classList.remove('struck');
    cell.setAttribute('aria-pressed', 'false');
    playSynthSound('unstrike');
  }

  saveState();
  updateLines(true); // play sounds for newly completed lines
}

// Check lines and update visual strikes & B-I-N-G-O letters
function updateLines(shouldPlaySound) {
  const newlyCompleted = [];

  LINES.forEach(line => {
    const isComplete = line.indices.every(idx => state.struck[idx]);
    if (isComplete) {
      newlyCompleted.push(line.id);
    }
  });

  // Detect if any new lines were completed this turn to play completion sound
  const addedLines = newlyCompleted.filter(id => !state.completedLines.includes(id));
  const removedLines = state.completedLines.filter(id => !newlyCompleted.includes(id));

  state.completedLines = newlyCompleted;

  // Draw svg strike lines
  drawStrikeLines();

  // Update BINGO Letters Progress (5 completed lines is BINGO)
  const lineCount = state.completedLines.length;
  strikeCounterEl.textContent = `${lineCount} / 5`;

  const letters = ['B', 'I', 'N', 'G', 'O'];
  letters.forEach((letter, i) => {
    const letterEl = document.getElementById(`letter-${letter}`);
    if (i < lineCount) {
      if (!letterEl.classList.contains('active')) {
        letterEl.classList.add('active');
      }
    } else {
      letterEl.classList.remove('active');
    }
  });

  // Sound triggering logic
  if (shouldPlaySound) {
    if (lineCount >= 5 && !state.hasWon) {
      // User just won!
      state.hasWon = true;
      saveState();
      playSynthSound('win');
      setTimeout(showVictoryModal, 600);
    } else if (addedLines.length > 0) {
      // Completed a line (but didn't reach 5 or already passed 5)
      playSynthSound('line');
    }
  } else {
    // If loaded from cache and already has 5 lines, but didn't open victory modal
    if (lineCount >= 5 && !state.hasWon) {
      state.hasWon = true;
      saveState();
      showVictoryModal();
    }
  }
}

// Draw line paths onto SVG overlay based on percentage grid offsets
function drawStrikeLines() {
  strikeSvgEl.innerHTML = '';

  state.completedLines.forEach(lineId => {
    const lineDef = LINES.find(l => l.id === lineId);
    if (!lineDef) return;

    const lineSvg = document.createElementNS('http://www.w3.org/2000/svg', 'line');
    let x1, y1, x2, y2;

    if (lineDef.type === 'row') {
      const y = lineDef.index * 100 + 50; // center of row
      x1 = 15;
      y1 = y;
      x2 = 485;
      y2 = y;
    } else if (lineDef.type === 'col') {
      const x = lineDef.index * 100 + 50; // center of col
      x1 = x;
      y1 = 15;
      x2 = x;
      y2 = 485;
    } else if (lineDef.type === 'diag') {
      if (lineDef.index === 0) {
        // Top-left to bottom-right
        x1 = 18;
        y1 = 18;
        x2 = 482;
        y2 = 482;
      } else {
        // Top-right to bottom-left
        x1 = 482;
        y1 = 18;
        x2 = 18;
        y2 = 482;
      }
    }

    lineSvg.setAttribute('x1', x1);
    lineSvg.setAttribute('y1', y1);
    lineSvg.setAttribute('x2', x2);
    lineSvg.setAttribute('y2', y2);

    strikeSvgEl.appendChild(lineSvg);
  });
}

// Victory Modal Show/Hide
function showVictoryModal() {
  victoryLinesEl.textContent = state.completedLines.length;
  victoryModalEl.classList.remove('hidden');
  startConfetti();
}

function closeVictoryModal() {
  victoryModalEl.classList.add('hidden');
  stopConfetti();
}

// Confetti Celebration Particle Code
function resizeConfettiCanvas() {
  canvasConfetti.width = window.innerWidth;
  canvasConfetti.height = window.innerHeight;
}

class ConfettiParticle {
  constructor() {
    this.x = Math.random() * canvasConfetti.width;
    this.y = Math.random() * canvasConfetti.height - canvasConfetti.height;
    this.size = Math.random() * 8 + 6;
    this.color = confettiColors[Math.floor(Math.random() * confettiColors.length)];
    this.speedX = Math.random() * 4 - 2;
    this.speedY = Math.random() * 5 + 4;
    this.rotation = Math.random() * 360;
    this.rotationSpeed = Math.random() * 4 - 2;
  }

  update() {
    this.x += this.speedX;
    this.y += this.speedY;
    this.rotation += this.rotationSpeed;

    // Recycle particle at the top if it goes off bottom
    if (this.y > canvasConfetti.height) {
      this.y = -20;
      this.x = Math.random() * canvasConfetti.width;
      this.speedY = Math.random() * 5 + 4;
    }
    // Loop edges horizontally
    if (this.x > canvasConfetti.width) this.x = 0;
    else if (this.x < 0) this.x = canvasConfetti.width;
  }

  draw() {
    ctxConfetti.save();
    ctxConfetti.translate(this.x, this.y);
    ctxConfetti.rotate((this.rotation * Math.PI) / 180);
    ctxConfetti.fillStyle = this.color;
    ctxConfetti.fillRect(-this.size / 2, -this.size / 2, this.size, this.size);
    ctxConfetti.restore();
  }
}

function startConfetti() {
  confettiActive = true;
  confettiParticles = [];
  // Populate particles
  const count = Math.min(150, Math.floor(window.innerWidth / 6));
  for (let i = 0; i < count; i++) {
    confettiParticles.push(new ConfettiParticle());
  }
  animateConfetti();
}

function stopConfetti() {
  confettiActive = false;
  ctxConfetti.clearRect(0, 0, canvasConfetti.width, canvasConfetti.height);
}

function animateConfetti() {
  if (!confettiActive) return;
  ctxConfetti.clearRect(0, 0, canvasConfetti.width, canvasConfetti.height);

  confettiParticles.forEach(p => {
    p.update();
    p.draw();
  });

  requestAnimationFrame(animateConfetti);
}

function setupSplash() {
  const splashScreen = document.getElementById('splash-screen');
  splashScreen.classList.remove('hidden-splash');

  const btnPlayNow = document.getElementById('btn-play-now');
  if (btnPlayNow) {
    btnPlayNow.addEventListener('click', () => {
      initAudio();
      playSynthSound('click');
      playSynthSound('shuffle'); // play startup sweep

      splashScreen.classList.add('hidden-splash');
    });
  }
}

function generateRoomCode() {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  let code = '';
  for (let i = 0; i < 4; i++) {
    code += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return code;
}

function connectWebSocket() {
  const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  const wsUrl = window.location.protocol === 'file:' ? 'ws://localhost:8000' : `${protocol}//${window.location.host}`;

  console.log(`Connecting to WebSocket: ${wsUrl}`);
  socket = new WebSocket(wsUrl);

  socket.onopen = () => {
    console.log('Connected to multiplayer server.');
    sendWSMessage({ type: 'join', room: roomCode });
  };

  socket.onmessage = (event) => {
    try {
      const data = JSON.parse(event.data);
      switch (data.type) {
        case 'strike':
          handleRemoteStrike(data.number);
          break;
        case 'reset':
          handleRemoteReset();
          break;
      }
    } catch (e) {
      console.error('Error handling WS message:', e);
    }
  };

  socket.onclose = () => {
    console.log('Disconnected from server. Retrying connection in 3 seconds...');
    setTimeout(connectWebSocket, 3000);
  };

  socket.onerror = (err) => {
    console.error('WebSocket error:', err);
  };
}

function sendWSMessage(msg) {
  if (socket && socket.readyState === WebSocket.OPEN) {
    socket.send(JSON.stringify(msg));
  }
}

function handleRemoteStrike(number) {
  const index = state.numbers.indexOf(number);
  if (index !== -1 && !state.struck[index]) {
    state.struck[index] = true;
    const cell = document.getElementById(`cell-${index}`);
    if (cell) {
      cell.classList.add('struck');
      cell.setAttribute('aria-pressed', 'true');
    }
    initAudio();
    playSynthSound('click');
    saveState();
    updateLines(true);
  }
}

function handleRemoteReset() {
  resetBoard();
}

// Active Background Particles Canvas Loop
class BgParticle {
  constructor() {
    this.reset(true);
  }

  reset(initY = false) {
    this.x = Math.random() * canvasBg.width;
    this.y = initY ? Math.random() * canvasBg.height : canvasBg.height + 20;
    this.radius = Math.random() * 6 + 2;
    this.vx = Math.random() * 0.4 - 0.2;
    this.vy = -(Math.random() * 0.3 + 0.15); // float upwards slowly
    this.alpha = Math.random() * 0.5 + 0.1;
    this.pulseSpeed = Math.random() * 0.02 + 0.005;
    this.pulseDir = Math.random() > 0.5 ? 1 : -1;
  }

  update() {
    this.x += this.vx;
    this.y += this.vy;

    // Pulse opacity
    this.alpha += this.pulseSpeed * this.pulseDir;
    if (this.alpha > 0.7) {
      this.alpha = 0.7;
      this.pulseDir = -1;
    } else if (this.alpha < 0.05) {
      this.alpha = 0.05;
      this.pulseDir = 1;
    }

    // Recycle if off screen
    if (this.y < -20 || this.x < -20 || this.x > canvasBg.width + 20) {
      this.reset(false);
    }
  }

  draw() {
    const colors = state.theme === 'light' ? bgParticleColorsLight : bgParticleColorsDark;
    const baseColor = colors[Math.floor(this.radius % colors.length)];

    ctxBg.save();
    ctxBg.globalAlpha = this.alpha;
    ctxBg.fillStyle = baseColor;
    ctxBg.beginPath();
    ctxBg.arc(this.x, this.y, this.radius, 0, Math.PI * 2);
    ctxBg.fill();
    ctxBg.restore();
  }
}

function initBgCanvas() {
  resizeBgCanvas();
  window.addEventListener('resize', resizeBgCanvas);

  bgParticles = [];
  const particleCount = Math.min(45, Math.floor(window.innerWidth / 30));
  for (let i = 0; i < particleCount; i++) {
    bgParticles.push(new BgParticle());
  }

  animateBg();
}

function resizeBgCanvas() {
  if (canvasBg) {
    canvasBg.width = window.innerWidth;
    canvasBg.height = window.innerHeight;
  }
}

function animateBg() {
  if (!canvasBg) return;
  ctxBg.clearRect(0, 0, canvasBg.width, canvasBg.height);

  bgParticles.forEach(p => {
    p.update();
    p.draw();
  });

  requestAnimationFrame(animateBg);
}

// Run initializer on document ready
document.addEventListener('DOMContentLoaded', init);
