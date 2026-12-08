import { expect, it, vi } from 'vitest';
import { bindPointerGesture } from '../../src/ui/pointerGesture';

it('releases a held touch control only for its own pointer or a pause reset', () => {
  const handlers = new Map<string, (event: PointerEvent) => void>();
  let capture: number | null = null;
  const target = {
    addEventListener: (name: string, handler: (event: PointerEvent) => void) => handlers.set(name, handler),
    setPointerCapture: (id: number) => { capture = id; },
    hasPointerCapture: (id: number) => capture === id,
    releasePointerCapture: () => { capture = null; },
  };
  const start = vi.fn(() => true);
  const move = vi.fn();
  const end = vi.fn();
  const reset = bindPointerGesture(target as unknown as HTMLElement, start, move, end);
  const send = (type: string, pointerId: number) => handlers.get(type)?.({ pointerId, button: 0 } as PointerEvent);

  send('pointerdown', 1);
  send('pointerdown', 2);
  send('pointermove', 2);
  send('pointerup', 2);
  expect(capture).toBe(1);
  expect(start).toHaveBeenCalledTimes(1);
  expect(move).not.toHaveBeenCalled();
  expect(end).not.toHaveBeenCalled();

  send('pointermove', 1);
  send('pointercancel', 1);
  expect(move).toHaveBeenCalledTimes(1);
  expect(end).toHaveBeenCalledTimes(1);
  expect(capture).toBeNull();

  send('pointerdown', 3);
  reset();
  send('lostpointercapture', 3);
  expect(end).toHaveBeenCalledTimes(2);
  expect(capture).toBeNull();
});
