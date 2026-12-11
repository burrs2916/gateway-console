import { environment } from '../../../environments/environment';

/** 日志级别（debug 最详细，error 最严肃） */
type LogLevel = 'debug' | 'info' | 'warn' | 'error';

const LEVEL_WEIGHT: Record<LogLevel, number> = { debug: 0, info: 1, warn: 2, error: 3 };
const LEVEL_PREFIX: Record<LogLevel, string> = {
  debug: '[DEBUG]',
  info: '[INFO]',
  warn: '[WARN]',
  error: '[ERROR]'
};

/**
 * 极简单例日志，读取 environment.logging：
 * - enableConsole=false 一律不输出
 * - level 做阈值过滤（低于阈值静默）
 * - 超过 maxLogEntries 后丢弃，并只提示一次上限告警
 *
 * 非 Angular DI：model 等不可注入的类里也可直接引用导出的 logger。
 */
export class Logger {
  private readonly enabled: boolean = environment.logging.enableConsole;
  private readonly threshold: number =
    LEVEL_WEIGHT[environment.logging.level as LogLevel] ?? LEVEL_WEIGHT.debug;
  private readonly maxEntries: number = environment.logging.maxLogEntries;
  private count = 0;
  private limitNotified = false;

  debug(...args: unknown[]): void {
    this.output('debug', args);
  }

  info(...args: unknown[]): void {
    this.output('info', args);
  }

  warn(...args: unknown[]): void {
    this.output('warn', args);
  }

  error(...args: unknown[]): void {
    this.output('error', args);
  }

  private output(level: LogLevel, args: unknown[]): void {
    if (!this.enabled || LEVEL_WEIGHT[level] < this.threshold) {
      return;
    }
    if (this.count >= this.maxEntries) {
      if (!this.limitNotified) {
        this.limitNotified = true;
        console.warn('日志已达上限，后续输出已静默');
      }
      return;
    }
    this.count++;
    const prefix = LEVEL_PREFIX[level];
    if (level === 'debug') {
      console.debug(prefix, ...args);
    } else if (level === 'warn') {
      console.warn(prefix, ...args);
    } else if (level === 'error') {
      console.error(prefix, ...args);
    } else {
      console.log(prefix, ...args);
    }
  }
}

export const logger = new Logger();
