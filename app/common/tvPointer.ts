/** Which way a pointer at `at` scrolls something from `start` to `end`: only close to one of its ends */
export function edgeDirection(at: number, start: number, end: number, zone: number): -1 | 0 | 1 {
  if (at >= end - zone) {
    return 1;
  }
  return at <= start + zone ? -1 : 0;
}

/** Pixels per second: slow enough to stop at the right card, and faster for a long list */
export function edgeSpeed(size: number, seconds: number): number {
  return size * Math.min(0.4 + seconds * 0.3, 2.5);
}

interface Edge {
  element: Element;
  x: number;
  y: number;
}

/** What can scroll under the pointer, and has the pointer at its edge */
function edgesAt(x: number, y: number): Edge[] {
  const edges: Edge[] = [];
  for (let element = document.elementFromPoint(x, y); element; element = element.parentElement) {
    const { overflowX, overflowY } = getComputedStyle(element);
    const { left, right, top, bottom } = element.getBoundingClientRect();
    const isScroller = (overflow: string) => overflow === 'auto' || overflow === 'scroll';
    const edge = {
      element,
      x: isScroller(overflowX) && element.scrollWidth > element.clientWidth ? edgeDirection(x, left, right, innerWidth * 0.04) : 0,
      y: isScroller(overflowY) && element.scrollHeight > element.clientHeight ? edgeDirection(y, top, bottom, innerHeight * 0.06) : 0,
    };
    if (edge.x || edge.y) {
      edges.push(edge);
    }
  }
  return edges;
}

let pointing = false;
/** Whether the focus moves because of the pointer, under which nothing may scroll away then */
export const isPointing = () => pointing;

/**
 * For a remote that moves a pointer. What it points at gets the focus, and at
 * an edge things scroll by themselves, because the pointer cannot go further
 * and a remote has no wheel.
 */
export function useTvPointer() {
  let at = { x: -1, y: -1 };
  let onScreen = { x: -1, y: -1 };
  let edges: Edge[] = [];
  let frame = 0;

  function point() {
    const element = document.elementFromPoint(at.x, at.y)?.closest<HTMLElement>('a[href], button:not(:disabled):not([tabindex="-1"]), [role="slider"]');
    // The keyboard of a TV closes when a text field loses the focus
    if (element && element !== document.activeElement && !document.activeElement?.matches('input')) {
      pointing = true;
      element.focus({ preventScroll: true });
      pointing = false;
    }
  }

  function stop() {
    cancelAnimationFrame(frame);
    frame = 0;
    edges = [];
  }
  function start() {
    const began = performance.now();
    let last = began;
    const scroll = (now: number) => {
      const seconds = (now - began) / 1000 - 0.25;
      // Not for a pointer that only passes
      if (seconds > 0) {
        for (const { element, x, y } of edges) {
          element.scrollLeft += Math.round(x * edgeSpeed(element.clientWidth, seconds) * (now - last) / 1000);
          element.scrollTop += Math.round(y * edgeSpeed(element.clientHeight, seconds) * (now - last) / 1000);
        }
        point();
      }
      last = now;
      frame = requestAnimationFrame(scroll);
    };
    frame = requestAnimationFrame(scroll);
  }

  function onMove({ clientX: x, clientY: y, screenX, screenY }: MouseEvent) {
    // The browser also reports a move when something scrolls under a pointer that stands still
    if (screenX === onScreen.x && screenY === onScreen.y) {
      return;
    }
    onScreen = { x: screenX, y: screenY };
    at = { x, y };
    point();
    edges = edgesAt(x, y);
    if (edges.length === 0) {
      stop();
    }
    else if (!frame) {
      start();
    }
  }

  // Something else can have the focus by now, and a browser gives it only after this
  function onPress({ clientX: x, clientY: y }: MouseEvent) {
    at = { x, y };
    point();
  }

  onMounted(() => {
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mousedown', onPress, { capture: true });
    window.addEventListener('keydown', stop, { capture: true });
    window.addEventListener('click', stop, { capture: true });
    document.documentElement.addEventListener('mouseleave', stop);
  });
  onBeforeUnmount(() => {
    stop();
    window.removeEventListener('mousemove', onMove);
    window.removeEventListener('mousedown', onPress, { capture: true });
    window.removeEventListener('keydown', stop, { capture: true });
    window.removeEventListener('click', stop, { capture: true });
    document.documentElement.removeEventListener('mouseleave', stop);
  });
}
