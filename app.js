const GRID_SIZE = 120;
const INITIAL_SCALE = 8;
const MIN_SCALE = 3;
const MAX_SCALE = 30;
const STORAGE_KEY = "mini-wplace-grid";

const canvas = document.getElementById("worldCanvas");
const ctx = canvas.getContext("2d");
const colorPicker = document.getElementById("colorPicker");
const eraserBtn = document.getElementById("eraserBtn");
const clearBtn = document.getElementById("clearBtn");

const world = loadWorld();

let activeColor = colorPicker.value;
let eraseMode = false;
let scale = INITIAL_SCALE;
let offsetX = 0;
let offsetY = 0;
let isPanning = false;
let panStart = { x: 0, y: 0 };

resizeCanvas();
centerWorld();
render();

window.addEventListener("resize", () => {
  resizeCanvas();
  render();
});

colorPicker.addEventListener("input", (event) => {
  activeColor = event.target.value;
  eraseMode = false;
  eraserBtn.textContent = "Borrador";
});

eraserBtn.addEventListener("click", () => {
  eraseMode = !eraseMode;
  eraserBtn.textContent = eraseMode ? "Pintar" : "Borrador";
});

clearBtn.addEventListener("click", () => {
  if (!confirm("¿Seguro que quieres limpiar todo el mundo?")) {
    return;
  }

  for (let y = 0; y < GRID_SIZE; y += 1) {
    world[y].fill(null);
  }
  persistWorld();
  render();
});

canvas.addEventListener("pointerdown", (event) => {
  if (event.button === 1 || event.shiftKey) {
    startPan(event);
    return;
  }

  if (event.button !== 0) return;

  paintAt(event);
  canvas.setPointerCapture(event.pointerId);

  const moveHandler = (moveEvent) => paintAt(moveEvent);
  const upHandler = () => {
    canvas.removeEventListener("pointermove", moveHandler);
    canvas.removeEventListener("pointerup", upHandler);
    canvas.removeEventListener("pointercancel", upHandler);
  };

  canvas.addEventListener("pointermove", moveHandler);
  canvas.addEventListener("pointerup", upHandler);
  canvas.addEventListener("pointercancel", upHandler);
});

canvas.addEventListener("contextmenu", (event) => {
  event.preventDefault();
});

canvas.addEventListener("wheel", (event) => {
  event.preventDefault();

  const zoomDirection = event.deltaY > 0 ? -1 : 1;
  const nextScale = clamp(scale + zoomDirection, MIN_SCALE, MAX_SCALE);
  if (nextScale === scale) return;

  const pointerX = event.offsetX;
  const pointerY = event.offsetY;

  const worldX = (pointerX - offsetX) / scale;
  const worldY = (pointerY - offsetY) / scale;

  scale = nextScale;

  offsetX = pointerX - worldX * scale;
  offsetY = pointerY - worldY * scale;

  render();
}, { passive: false });

function startPan(event) {
  isPanning = true;
  canvas.classList.add("panning");
  panStart = { x: event.clientX, y: event.clientY };
  canvas.setPointerCapture(event.pointerId);

  const moveHandler = (moveEvent) => {
    if (!isPanning) return;
    const dx = moveEvent.clientX - panStart.x;
    const dy = moveEvent.clientY - panStart.y;
    panStart = { x: moveEvent.clientX, y: moveEvent.clientY };
    offsetX += dx;
    offsetY += dy;
    render();
  };

  const upHandler = () => {
    isPanning = false;
    canvas.classList.remove("panning");
    canvas.removeEventListener("pointermove", moveHandler);
    canvas.removeEventListener("pointerup", upHandler);
    canvas.removeEventListener("pointercancel", upHandler);
  };

  canvas.addEventListener("pointermove", moveHandler);
  canvas.addEventListener("pointerup", upHandler);
  canvas.addEventListener("pointercancel", upHandler);
}

function paintAt(event) {
  const { x, y } = screenToCell(event.offsetX, event.offsetY);
  if (x < 0 || y < 0 || x >= GRID_SIZE || y >= GRID_SIZE) return;

  world[y][x] = eraseMode ? null : activeColor;
  persistWorld();
  render();
}

function render() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.save();
  ctx.translate(offsetX, offsetY);

  drawCells();
  drawGrid();

  ctx.restore();
}

function drawCells() {
  for (let y = 0; y < GRID_SIZE; y += 1) {
    for (let x = 0; x < GRID_SIZE; x += 1) {
      const color = world[y][x];
      if (!color) continue;
      ctx.fillStyle = color;
      ctx.fillRect(x * scale, y * scale, scale, scale);
    }
  }
}

function drawGrid() {
  ctx.strokeStyle = "rgba(255, 255, 255, 0.1)";
  ctx.lineWidth = 1;

  ctx.beginPath();
  for (let i = 0; i <= GRID_SIZE; i += 1) {
    const pos = i * scale;
    ctx.moveTo(pos + 0.5, 0);
    ctx.lineTo(pos + 0.5, GRID_SIZE * scale);
    ctx.moveTo(0, pos + 0.5);
    ctx.lineTo(GRID_SIZE * scale, pos + 0.5);
  }
  ctx.stroke();
}

function loadWorld() {
  const empty = createEmptyWorld();
  const raw = localStorage.getItem(STORAGE_KEY);
  if (!raw) return empty;

  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.length !== GRID_SIZE) return empty;
    return parsed.map((row) =>
      Array.isArray(row) && row.length === GRID_SIZE ? row : Array(GRID_SIZE).fill(null)
    );
  } catch {
    return empty;
  }
}

function persistWorld() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(world));
}

function createEmptyWorld() {
  return Array.from({ length: GRID_SIZE }, () => Array(GRID_SIZE).fill(null));
}

function screenToCell(screenX, screenY) {
  return {
    x: Math.floor((screenX - offsetX) / scale),
    y: Math.floor((screenY - offsetY) / scale),
  };
}

function resizeCanvas() {
  canvas.width = canvas.clientWidth;
  canvas.height = canvas.clientHeight;
}

function centerWorld() {
  offsetX = (canvas.width - GRID_SIZE * scale) / 2;
  offsetY = (canvas.height - GRID_SIZE * scale) / 2;
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}
