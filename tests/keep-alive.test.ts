import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  createKeepAlive,
  KEEP_ALIVE_IDLE_MS,
  KEEP_ALIVE_TICK_MS,
  type KeepAlive,
} from '../src/sidepanel/keep-alive';

describe('createKeepAlive', () => {
  let keepAlive: KeepAlive | undefined;

  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    keepAlive?.stop();
    keepAlive = undefined;
    vi.useRealTimers();
  });

  it('stays well inside Chrome 5 min idle time', () => {
    expect(KEEP_ALIVE_IDLE_MS + KEEP_ALIVE_TICK_MS).toBeLessThan(5 * 60_000);
  });

  it('uses the model only after it was idle, then again after each idle time', async () => {
    const probe = vi.fn<() => Promise<void>>(() => Promise.resolve());
    keepAlive = createKeepAlive(probe, { idleMs: 1_000, tickMs: 100 });
    await vi.advanceTimersByTimeAsync(900);
    expect(probe).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(200);
    expect(probe).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(1_000);
    expect(probe).toHaveBeenCalledTimes(2);
  });

  it('starts the idle time again whenever the model was used', async () => {
    const probe = vi.fn<() => Promise<void>>(() => Promise.resolve());
    keepAlive = createKeepAlive(probe, { idleMs: 1_000, tickMs: 100 });
    await vi.advanceTimersByTimeAsync(800);
    keepAlive.used();
    await vi.advanceTimersByTimeAsync(800);
    expect(probe).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(300);
    expect(probe).toHaveBeenCalledTimes(1);
  });

  it('never runs a second probe while one waits (a model load can take minutes)', async () => {
    let finish: (() => void) | undefined;
    const probe = vi.fn<() => Promise<void>>(
      () =>
        new Promise<void>((resolve) => {
          finish = resolve;
        }),
    );
    keepAlive = createKeepAlive(probe, { idleMs: 1_000, tickMs: 100 });
    await vi.advanceTimersByTimeAsync(10_000);
    expect(probe).toHaveBeenCalledTimes(1);
    finish?.();
    // The idle time counts from the end of the load, not from its start.
    await vi.advanceTimersByTimeAsync(900);
    expect(probe).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(200);
    expect(probe).toHaveBeenCalledTimes(2);
  });

  it('counts a running check as use, so no probe waits behind it', async () => {
    const probe = vi.fn<() => Promise<void>>(() => Promise.resolve());
    let checking = true;
    keepAlive = createKeepAlive(probe, { busy: () => checking, idleMs: 1_000, tickMs: 100 });
    await vi.advanceTimersByTimeAsync(5_000);
    expect(probe).not.toHaveBeenCalled();
    checking = false;
    await vi.advanceTimersByTimeAsync(900);
    expect(probe).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(200);
    expect(probe).toHaveBeenCalledTimes(1);
  });

  it('looks at once when asked, but only after the idle time', async () => {
    const probe = vi.fn<() => Promise<void>>(() => Promise.resolve());
    keepAlive = createKeepAlive(probe, { idleMs: 1_000, tickMs: 60_000 });
    await vi.advanceTimersByTimeAsync(500);
    keepAlive.now();
    expect(probe).not.toHaveBeenCalled();
    // No tick ran (the next is 60 s away, as if Chrome had frozen the page), but the idle time
    // has passed.
    await vi.advanceTimersByTimeAsync(600);
    keepAlive.now();
    expect(probe).toHaveBeenCalledTimes(1);
    keepAlive.now();
    expect(probe).toHaveBeenCalledTimes(1);
  });

  it('goes on after a probe failed', async () => {
    const probe = vi.fn<() => Promise<void>>(() => Promise.reject(new Error('Session crashed')));
    keepAlive = createKeepAlive(probe, { idleMs: 1_000, tickMs: 100 });
    await vi.advanceTimersByTimeAsync(2_200);
    expect(probe).toHaveBeenCalledTimes(2);
  });

  it('leaves no timer behind once stopped', () => {
    keepAlive = createKeepAlive(() => Promise.resolve(), { idleMs: 1_000, tickMs: 100 });
    expect(vi.getTimerCount()).toBe(1);
    keepAlive.stop();
    expect(vi.getTimerCount()).toBe(0);
  });
});
