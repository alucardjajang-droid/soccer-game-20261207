// Derby Senja — one clear job: keyboard and mouse into one plain input object.
// The world only ever sees that object, never the DOM.

const KEYS = {
  up: ['ArrowUp', 'KeyW'],
  down: ['ArrowDown', 'KeyS'],
  left: ['ArrowLeft', 'KeyA'],
  right: ['ArrowRight', 'KeyD'],
  kick: ['Space'],
  sprint: ['ShiftLeft', 'ShiftRight'],
  switch: ['KeyQ', 'Tab'],
  restart: ['KeyR', 'Enter'],
};

export function createInput(canvas) {
  const held = new Set();
  const pressed = new Set(); // edge-triggered: cleared once per frame
  let mouseX = null;
  let mouseY = null;
  let mouseDown = false;

  function codeOf(e) {
    return e.code;
  }

  window.addEventListener('keydown', (e) => {
    if (KEYS.kick.includes(e.code) || KEYS.switch.includes(e.code)) e.preventDefault();
    if (!held.has(e.code)) pressed.add(e.code);
    held.add(e.code);
  });
  window.addEventListener('keyup', (e) => held.delete(e.code));
  window.addEventListener('blur', () => { held.clear(); mouseDown = false; });

  canvas.addEventListener('mousemove', (e) => {
    const r = canvas.getBoundingClientRect();
    mouseX = ((e.clientX - r.left) / r.width) * canvas.width;
    mouseY = ((e.clientY - r.top) / r.height) * canvas.height;
  });
  canvas.addEventListener('mousedown', (e) => {
    const r = canvas.getBoundingClientRect();
    mouseX = ((e.clientX - r.left) / r.width) * canvas.width;
    mouseY = ((e.clientY - r.top) / r.height) * canvas.height;
    mouseDown = true;
  });
  window.addEventListener('mouseup', () => { mouseDown = false; });

  function has(list) {
    return list.some((c) => held.has(c));
  }
  function hit(list) {
    return list.some((c) => pressed.has(c));
  }

  // Read the input for this frame. Edge flags (kick, switch, restart)
  // fire once, then clear, so one key press is one kick.
  return {
    read() {
      const input = {
        up: has(KEYS.up),
        down: has(KEYS.down),
        left: has(KEYS.left),
        right: has(KEYS.right),
        kick: hit(KEYS.kick),
        sprint: has(KEYS.sprint),
        switch: hit(KEYS.switch),
        restart: hit(KEYS.restart),
        mouseX,
        mouseY,
        mouseDown,
      };
      pressed.clear();
      return input;
    },
  };
}
