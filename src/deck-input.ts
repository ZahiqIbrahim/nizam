export function deckIndex(current: number, count: number, direction: number) {
  return Math.max(0, Math.min(count - 1, current + direction));
}

export function swipeDirection(distance: number) {
  return Math.abs(distance) > 25 ? Math.sign(distance) : 0;
}

function wheelDelta(event: WheelEvent) {
  if (event.ctrlKey || !event.deltaY) return 0;
  event.preventDefault();
  return event.deltaY * (event.deltaMode === 0 ? 1 : 32);
}

export function deckWheel(step: (direction: number) => void) {
  let last = -Infinity;
  let accumulated = 0;
  return (event: WheelEvent, now = performance.now()) => {
    const delta = wheelDelta(event);
    if (!delta || now - last < 580) return;
    accumulated += delta;
    if (Math.abs(accumulated) < 24) return;
    step(Math.sign(accumulated));
    accumulated = 0;
    last = now;
  };
}

// Wheel events have no stroke identifier. A pause, reversal, or renewed
// acceleration after a decaying tail can signal the next gesture.
export function galleryWheel(step: (direction: number) => void) {
  let lastEvent = -Infinity;
  let lastStep = -Infinity;
  let previous = 0;
  let peak = 0;
  let accumulated = 0;
  let consumed = false;
  return (event: WheelEvent, now = performance.now()) => {
    const delta = wheelDelta(event);
    if (!delta) return;
    const gap = now - lastEvent;
    const speed = Math.abs(delta);
    const priorSpeed = Math.abs(previous);
    const paused = gap >= 180 || (gap >= 110 && speed >= priorSpeed * 0.8);
    const renewed = now - lastStep >= 150 && priorSpeed < peak * 0.5 &&
      speed >= Math.max(6, priorSpeed * 1.8);
    if (paused || delta * previous < 0 || (consumed && renewed)) {
      accumulated = 0;
      peak = 0;
      consumed = false;
    }
    previous = delta;
    lastEvent = now;
    peak = Math.max(peak, speed);
    if (consumed) return;
    accumulated += delta;
    if (Math.abs(accumulated) < 24) return;
    consumed = true;
    lastStep = now;
    step(Math.sign(accumulated));
  };
}
