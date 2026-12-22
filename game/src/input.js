// Sawah Sprint: keyboard and mouse. Arrows/WASD drive, Shift drifts, Space
// uses the held item, P pauses, R restarts from the results screen, M mutes.
// Mouse clicks the on-screen buttons (Start, Jeda, Suara, Balapan Lagi).

const KEYMAP = {
  ArrowUp: 'up',
  KeyW: 'up',
  ArrowDown: 'down',
  KeyS: 'down',
  ArrowLeft: 'left',
  KeyA: 'left',
  ArrowRight: 'right',
  KeyD: 'right',
  ShiftLeft: 'drift',
  ShiftRight: 'drift',
  Space: 'useItem',
};

export function makeInput() {
  return {
    up: false,
    down: false,
    left: false,
    right: false,
    drift: false,
    useItem: false,
    pressed: new Set(),
  };
}

export function bindInput(input, canvas, onKey, onClick) {
  window.addEventListener('keydown', (event) => {
    const name = KEYMAP[event.code];
    if (name) {
      input[name] = true;
      if (name === 'useItem' && !input.pressed.has('useItem')) input.useItem = true;
      input.pressed.add(name);
      event.preventDefault();
    }
    onKey(event.code);
  });
  window.addEventListener('keyup', (event) => {
    const name = KEYMAP[event.code];
    if (name) {
      input[name] = false;
      input.pressed.delete(name);
    }
  });
  window.addEventListener('blur', () => {
    input.up = false;
    input.down = false;
    input.left = false;
    input.right = false;
    input.drift = false;
    input.pressed.clear();
  });
  canvas.addEventListener('click', (event) => {
    const rect = canvas.getBoundingClientRect();
    onClick(event.clientX - rect.left, event.clientY - rect.top);
  });
}

/** Which button (from render's race.buttons) holds point (x, y), if any. */
export function buttonAt(buttons, x, y) {
  for (const b of buttons ?? []) {
    if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) return b.id;
  }
  return null;
}
