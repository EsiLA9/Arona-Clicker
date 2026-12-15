// SessionService schedules frames. Formal save recovery, not a paused timer, consumes elapsed time.
import type { DevLog } from '../core/dev-log';
import { TICK_INTERVAL_MS } from '../system/tick-system';

type ScheduledFrame = { status: 'committed' } | { status: 'rejected' | 'indeterminate'; reason: string };

export interface SessionServiceOptions {
  doTick: () => ScheduledFrame;
  canStart: () => boolean;
  devLog: DevLog;
}

export class SessionService {
  private tickInterval: ReturnType<typeof setInterval> | null = null;
  private epoch = 0;

  constructor(private readonly opts: SessionServiceOptions) {}

  get running(): boolean { return this.tickInterval !== null; }

  /** Invalidate queued callbacks whenever the host re-binds or parks the world. */
  invalidateTimerLease(): void {
    if (this.running) this.stop();
    else this.epoch += 1;
  }

  start(): void {
    if (this.running || !this.opts.canStart()) return;
    const epoch = ++this.epoch;
    this.tickInterval = setInterval(() => {
      if (!this.running || epoch !== this.epoch) return;
      const outcome = this.opts.doTick();
      if (outcome.status === 'committed') return;
      this.stop();
      this.opts.devLog.record('自动生产中止', { source: 'runtime', level: 'error', details: outcome.reason });
    }, TICK_INTERVAL_MS);
    this.opts.devLog.record('自动生产循环已启动', { source: 'runtime', level: 'success' });
  }

  stop(): void {
    this.epoch += 1;
    if (this.tickInterval === null) return;
    clearInterval(this.tickInterval);
    this.tickInterval = null;
    this.opts.devLog.record('自动生产循环已暂停', { source: 'runtime', level: 'warning' });
  }
}
