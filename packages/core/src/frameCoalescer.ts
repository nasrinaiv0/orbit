/** Demand-driven latest-sample scheduler: at most one pending display-frame callback. */
export interface FrameScheduler {
  request(callback: () => void): number;
  cancel(id: number): void;
}
export function createFrameCoalescer<T>(apply: (value: T) => void, scheduler: FrameScheduler) {
  let queued: { value: T } | undefined;
  let pending: number | undefined;
  function consume(): void {
    pending = undefined;
    const sample = queued;
    queued = undefined;
    if (sample) apply(sample.value);
  }
  return {
    push(value: T): void {
      queued = {value};
      if (pending === undefined) pending = scheduler.request(consume);
    },
    flush(): void {
      if (pending !== undefined) scheduler.cancel(pending);
      consume();
    },
    discard(): void {
      if (pending !== undefined) scheduler.cancel(pending);
      pending = undefined;
      queued = undefined;
    }
  };
}
