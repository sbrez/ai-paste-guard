export interface Debounced {
  (): void;
  /** Runs now if a call is pending. */
  flush(): void;
  cancel(): void;
}

/** Trailing-edge debounce for argument-less callbacks. */
export function debounce(fn: () => void, waitMs: number): Debounced {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const cancel = (): void => {
    if (timer !== undefined) clearTimeout(timer);
    timer = undefined;
  };
  const debounced = (): void => {
    cancel();
    timer = setTimeout(() => {
      timer = undefined;
      fn();
    }, waitMs);
  };
  debounced.flush = (): void => {
    if (timer === undefined) return;
    cancel();
    fn();
  };
  debounced.cancel = cancel;
  return debounced;
}
