/**
 * Runs `start` once what React has just drawn is on the screen: the first callback comes just before that frame, and the
 * second just after. Returns how to cancel it.
 */
export function afterDrawing(start: () => void): () => void {
  let frame = requestAnimationFrame(() => {
    frame = requestAnimationFrame(start);
  });
  return () => cancelAnimationFrame(frame);
}
