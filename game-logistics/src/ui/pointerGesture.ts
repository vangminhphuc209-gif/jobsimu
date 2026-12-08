/** One active pointer per control. Extra fingers and their release events are ignored. */
export function bindPointerGesture(
  target: HTMLElement,
  start: (event: PointerEvent) => boolean,
  move: (event: PointerEvent) => void,
  end: () => void,
): () => void {
  let pointer: number | null = null;
  const reset = () => {
    const previous = pointer;
    pointer = null;
    if (previous !== null && target.hasPointerCapture(previous)) target.releasePointerCapture(previous);
    end();
  };
  target.addEventListener('pointerdown', event => {
    if (pointer !== null || event.button !== 0 || !start(event)) return;
    pointer = event.pointerId;
    target.setPointerCapture(pointer);
  });
  target.addEventListener('pointermove', event => {
    if (event.pointerId === pointer) move(event);
  });
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) {
    target.addEventListener(type, event => {
      if (event.pointerId === pointer) reset();
    });
  }
  return reset;
}
