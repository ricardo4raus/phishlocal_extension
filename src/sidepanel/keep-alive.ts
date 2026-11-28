/**
 * Keeps Gemini Nano loaded while the side panel is open, and finds out when it is not.
 *
 * Chrome ends the on-device model's service process after idle time, also while the panel keeps
 * a session open (5 min without activity; 1 min without an open session; Chrome defaults, see
 * docs/model-load-debugging.md). The next check then waits for a full load, which can take
 * minutes, and until then nothing tells the panel that the model is gone. So the panel uses the
 * model on its own when it was not used for `idleMs`: opening a session takes 0.0 s while the
 * model is loaded, and loads it again when Chrome had unloaded it or it crashed. The probe is the
 * caller's (in the panel: the same wait for the model as a check, which keeps the pill true).
 */

/** Use the model when it was idle this long: well inside Chrome's 5 min. */
export const KEEP_ALIVE_IDLE_MS = 120_000;

/** How often to look whether the model has been idle long enough. */
export const KEEP_ALIVE_TICK_MS = 30_000;

export interface KeepAlive {
  /** The model was just used (a check, a name search, a probe): the idle time starts again. */
  used(): void;
  /**
   * Looks at once instead of at the next tick, e.g. when the panel is shown again: while Chrome's
   * window was in the background, Chrome froze the panel's timers (measured 28 Nov 2026: no probe
   * for 21 min) and unloaded the model meanwhile.
   */
  now(): void;
  /** Stops the timer (for tests; the panel's page ends with the panel). */
  stop(): void;
}

export interface KeepAliveOptions {
  /**
   * The model is working (a check runs): that is use, so no probe. A probe meanwhile would wait
   * behind the run and look like a model load.
   */
  busy?: () => boolean;
  idleMs?: number;
  tickMs?: number;
}

/**
 * Starts the keep-alive. `probe` runs when the model has been idle for `idleMs`; it decides
 * itself whether there is a model to keep (e.g. not before the download), and never runs twice at
 * once.
 */
export function createKeepAlive(
  probe: () => Promise<unknown>,
  {
    busy = () => false,
    idleMs = KEEP_ALIVE_IDLE_MS,
    tickMs = KEEP_ALIVE_TICK_MS,
  }: KeepAliveOptions = {},
): KeepAlive {
  let lastUse = performance.now();
  let probing = false;
  const tick = (): void => {
    if (busy()) lastUse = performance.now();
    if (probing || performance.now() - lastUse < idleMs) return;
    probing = true;
    lastUse = performance.now();
    void probe()
      .catch(() => undefined)
      .finally(() => {
        probing = false;
        lastUse = performance.now();
      });
  };
  const timer = setInterval(tick, tickMs);
  return {
    used: () => {
      lastUse = performance.now();
    },
    now: tick,
    stop: () => clearInterval(timer),
  };
}
