/**
 * Reads the arrow keys back from a pointer that they move. The moves of one
 * press follow each other closely, and those of a key that is held go on.
 */
export function pointerKeys() {
  let from = { x: 0, y: 0 };
  let last: { x: number; y: number; time: number } | undefined;
  let lastKey = -Infinity;

  return (x: number, y: number, time: number): string | undefined => {
    const isNewPress = !last || time - last.time > 120;
    if (isNewPress) {
      from = last ?? { x, y };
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
    from = { x, y };
    lastKey = time;
    if (Math.abs(dx) > Math.abs(dy)) {
      return dx > 0 ? 'ArrowRight' : 'ArrowLeft';
    }
    return dy > 0 ? 'ArrowDown' : 'ArrowUp';
  };
}

function press(key: string) {
  const element = document.activeElement as HTMLElement;
  const isUnused = element.dispatchEvent(new KeyboardEvent('keydown', { key, code: key, bubbles: true, cancelable: true }));
  if (isUnused && key === 'Enter') {
    element.click();
  }
}

/**
 * Samsung's browser moves a pointer with the arrow keys and clicks with OK, and
 * a page gets no keys and cannot change that. So the pointer is hidden, and its
 * moves and clicks become the keys that they were.
 */
export function useSamsungRemote() {
  const read = pointerKeys();
  const listeners: Record<string, (event: MouseEvent) => void> = {
    mousemove: event => {
      event.stopPropagation();
      const key = read(event.screenX, event.screenY, event.timeStamp);
      if (key) {
        press(key);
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

  function each(method: 'addEventListener' | 'removeEventListener') {
    for (const [type, listener] of Object.entries(listeners)) {
      window[method](type, listener as EventListener, { capture: true });
    }
  }
  onMounted(() => each('addEventListener'));
  onBeforeUnmount(() => each('removeEventListener'));
}
