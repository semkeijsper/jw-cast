/** Whether this is the browser of a TV */
export function isTv(userAgent: string): boolean {
  return /\btv\b|smarttv|web0s|bravia/i.test(userAgent);
}

/** Back on a remote: 461 is LG, 10009 is Samsung, and a computer has Escape */
export function isBackKey({ key, keyCode }: { key: string; keyCode: number }): boolean {
  return key === 'Escape' || keyCode === 461 || keyCode === 10_009;
}

// The same on LG and Samsung
const mediaKeys = {
  19: 'pause',
  412: 'rewind',
  413: 'stop',
  415: 'play',
  417: 'forward',
  10_252: 'toggle',
} as const;

/** What a button for a video on a remote asks for: a TV gives those no name in `key` */
export function mediaKey({ keyCode }: { keyCode: number }) {
  return (mediaKeys as Record<number, typeof mediaKeys[keyof typeof mediaKeys] | undefined>)[keyCode];
}

interface Box {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

const turned = ({ left, top, right, bottom }: Box): Box => ({ left: top, top: left, right: bottom, bottom: right });
const mirrored = ({ left, top, right, bottom }: Box): Box => ({ left, top: -bottom, right, bottom: -top });

// Each direction as if it were down
const asDown: Record<string, (box: Box) => Box> = {
  ArrowDown: box => box,
  ArrowUp: mirrored,
  ArrowRight: turned,
  ArrowLeft: box => mirrored(turned(box)),
};

/** The box that an arrow key goes to: down and up the closest one in the next row, left and right only within the row */
export function nextInDirection<T extends Box>(key: string, from: Box, boxes: T[]): T | undefined {
  const turn = asDown[key];
  if (!turn) {
    return undefined;
  }
  const start = turn(from);
  const center = (box: Box) => (box.left + box.right) / 2;
  const inRow = key === 'ArrowLeft' || key === 'ArrowRight';
  const ahead = boxes
    .map(box => ({ box, turned: turn(box) }))
    // By the middle, because a card with the focus is enlarged over its neighbours
    .filter(({ turned: { left, top, right, bottom } }) =>
      (top + bottom) / 2 > start.bottom && (!inRow || (left < start.right && right > start.left)));
  const nearest = Math.min(...ahead.map(({ turned }) => turned.bottom));
  return ahead
    .filter(({ turned }) => turned.top < nearest)
    .toSorted((a, b) => Math.abs(center(a.turned) - center(start)) - Math.abs(center(b.turned) - center(start)))[0]
    ?.box;
}

/** How far a press on left or right goes: further when the key is held, for a video of an hour */
export function seekStep(repeats: number): number {
  return Math.min(10 * (1 + Math.floor(repeats / 5)), 60);
}

const inSight = (element: HTMLElement) => element.offsetWidth > 0 && element.tabIndex >= 0;

/**
 * Gives the focus to what an arrow key points at within `scope`. Returns
 * whether the key is dealt with. An open list and a text field have a use for
 * some keys themselves.
 */
export function moveFocus(event: Pick<KeyboardEvent, 'key' | 'target'>, scope: Element): boolean {
  const from = event.target as HTMLElement;
  const sideways = event.key === 'ArrowLeft' || event.key === 'ArrowRight';
  if (
    from.closest('.v-list, [role="combobox"][aria-expanded="true"]')
    || (sideways && from.matches('input[type="text"]'))
  ) {
    return false;
  }
  const boxes = [...scope.querySelectorAll<HTMLElement>('a[href], button:not(:disabled), input:not(:disabled), [role="slider"]')]
    .filter(element => element !== from && inSight(element))
    .map(element => {
      const { left, top, right, bottom } = element.getBoundingClientRect();
      return { element, left, top, right, bottom };
    });
  const next = scope.contains(from) && from !== scope
    ? nextInDirection(event.key, from.getBoundingClientRect(), boxes)
    : (event.key.startsWith('Arrow') ? boxes[0] : undefined);
  next?.element.focus();
  return !!next;
}
