// Sky Courier — keyboard and mouse input.
// One job: turn keys and clicks into a stick the plane understands.

/** Create the input state; call attach() once to listen. */
export function makeInput() {
  return {
    keys: new Set(),
    pressed: new Set(), // keys pressed since the last frame was consumed
    mouseX: 0,
    mouseY: 0,
    clicked: null, // { x, y } of the last click, consumed by the game loop
    canvas: null,
  };
}

/** Listen on the window and the canvas. Returns the input object. */
export function attachInput(input, canvas) {
  input.canvas = canvas;
  window.addEventListener('keydown', (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) {
      e.preventDefault();
    }
    if (!e.repeat) input.pressed.add(e.key.toLowerCase());
    input.keys.add(e.key.toLowerCase());
  });
  window.addEventListener('keyup', (e) => {
    input.keys.delete(e.key.toLowerCase());
  });
  canvas.addEventListener('mousemove', (e) => {
    const rect = canvas.getBoundingClientRect();
    input.mouseX = ((e.clientX - rect.left) / rect.width) * canvas.width;
    input.mouseY = ((e.clientY - rect.top) / rect.height) * canvas.height;
  });
  canvas.addEventListener('click', (e) => {
    const rect = canvas.getBoundingClientRect();
    input.clicked = {
      x: ((e.clientX - rect.left) / rect.width) * canvas.width,
      y: ((e.clientY - rect.top) / rect.height) * canvas.height,
    };
  });
  window.addEventListener('blur', () => {
    input.keys.clear();
  });
  return input;
}

/** True while the key is held down. */
export function keyDown(input, key) {
  return input.keys.has(key.toLowerCase());
}

/** True once for the frame after the key was pressed; then it is forgotten. */
export function keyPressed(input, key) {
  return input.pressed.has(key.toLowerCase());
}

/** Forget this frame's presses and clicks. Call once per frame. */
export function consumeFrame(input) {
  input.pressed.clear();
  input.clicked = null;
}

/**
 * The stick: pitch and roll from the arrow keys, throttle from up/down.
 * Up arrow opens the throttle and pulls the nose up; down closes it.
 * W and S work as throttle-only levers for a finer hand.
 */
export function stickFromInput(input) {
  const up = keyDown(input, 'arrowup');
  const down = keyDown(input, 'arrowdown');
  const pitch = (up ? 1 : 0) + (down ? -0.6 : 0);
  const roll = (keyDown(input, 'arrowright') ? 1 : 0) + (keyDown(input, 'arrowleft') ? -1 : 0);
  const throttle =
    (up || keyDown(input, 'w') ? 1 : 0) + (down || keyDown(input, 's') ? -1 : 0);
  return { pitch, roll, throttle };
}

/** True when the last click landed inside a rectangle { x, y, w, h }. */
export function clickedRect(input, rect) {
  if (!input.clicked) return false;
  return (
    input.clicked.x >= rect.x &&
    input.clicked.x <= rect.x + rect.w &&
    input.clicked.y >= rect.y &&
    input.clicked.y <= rect.y + rect.h
  );
}
