/**
 * Reads the arrow keys back from a pointer that they move. The moves of one
 * press follow each other closely, and those of a key that is held go on.
 */
export function pointerKeys() {
  let from = { x: 0, y: 0 };
  let last: { x: number; y: number; time: number } | undefined;
  let pressed = 0;
  let lastKey = -Infinity;

  return (x: number, y: number, time: number): { key: string; repeat: boolean } | undefined => {
    const isNewPress = !last || time - last.time > 120;
    if (isNewPress) {
      from = last ?? { x, y };
      pressed = time;
    }
    last = { x, y, time };
    const dx = x - from.x;
    const dy = y - from.y;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 4) {
      return undefined;
    }
    if (!isNewPress && time - lastKey < 300) {
      return undefined;
    }
    const repeat = !isNewPress && lastKey >= pressed;
    from = { x, y };
    lastKey = time;
    const key = Math.abs(dx) > Math.abs(dy)
      ? (dx > 0 ? 'ArrowRight' : 'ArrowLeft')
      : (dy > 0 ? 'ArrowDown' : 'ArrowUp');
    return { key, repeat };
  };
}

function press(key: string, repeat = false) {
  const element = document.activeElement as HTMLElement;
  const isUnused = element.dispatchEvent(new KeyboardEvent('keydown', { key, code: key, repeat, bubbles: true, cancelable: true }));
  if (isUnused && key === 'Enter') {
    element.click();
  }
}

/**
 * Samsung's browser moves a pointer with the arrow keys and clicks with OK, and
 * a page gets no keys and cannot change that. So the pointer is hidden, and its
 * moves and clicks become the keys that they were, except while `isOff`.
 */
export function useSamsungRemote(isOff: () => boolean) {
  const read = pointerKeys();
  const actions: Record<string, (event: MouseEvent) => void> = {
    mousemove: event => {
      // A pointer at the edge of the screen has no room for another press, so
      // there it shows that it has to come back
      const { clientX: x, clientY: y } = event;
      const isAtEdge = x < 3 || y < 3 || x > innerWidth - 4 || y > innerHeight - 4;
      document.documentElement.classList.toggle('tv--edge', isAtEdge);
      event.stopPropagation();
      const pressed = read(event.screenX, event.screenY, event.timeStamp);
      if (pressed) {
        press(pressed.key, pressed.repeat);
      }
    },
    // It would take the focus to where the pointer happens to be
    mousedown: event => {
      event.preventDefault();
      event.stopPropagation();
    },
    click: event => {
      if (event.isTrusted) {
        event.preventDefault();
        event.stopPropagation();
        press('Enter');
      }
    },
  };

  const listeners = Object.entries(actions).map(([type, action]) => [type, (event: Event) => {
    if (!isOff()) {
      action(event as MouseEvent);
    }
  }] as const);

  function each(method: 'addEventListener' | 'removeEventListener') {
    for (const [type, listener] of listeners) {
      window[method](type, listener, { capture: true });
    }
  }
  onMounted(() => each('addEventListener'));
  onBeforeUnmount(() => each('removeEventListener'));
}
