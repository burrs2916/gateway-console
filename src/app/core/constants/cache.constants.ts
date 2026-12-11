/**
 * 缓存相关常量
 */
export const CACHE = {
  DEFAULT_TTL: 300000,      // 5分钟
  SHORT_TTL: 60000,         // 1分钟
  LONG_TTL: 3600000,        // 1小时
  MAX_CACHE_SIZE: 1000
} as const;
