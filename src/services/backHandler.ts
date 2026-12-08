type BackHandler = () => boolean;

const handlers: BackHandler[] = [];

/**
 * Registers a hardware back-button handler on a LIFO stack.
 * The handler should return `true` if it consumed the back press.
 * Returns an unsubscribe function.
 */
export function pushBackHandler(handler: BackHandler): () => void {
  handlers.push(handler);
  return () => {
    const idx = handlers.lastIndexOf(handler);
    if (idx >= 0) handlers.splice(idx, 1);
  };
}

/**
 * Invokes registered handlers from top of stack (most recently opened) down.
 * Returns `true` if any handler consumed the back press.
 */
export function handleHardwareBack(): boolean {
  for (let i = handlers.length - 1; i >= 0; i--) {
    if (handlers[i]()) return true;
  }
  return false;
}
