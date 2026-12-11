/**
 * 日期格式常量
 */
export const DATE_FORMAT = {
  DEFAULT: 'YYYY-MM-DD HH:mm:ss',
  DATE: 'YYYY-MM-DD',
  TIME: 'HH:mm:ss',
  DATE_TIME: 'YYYY-MM-DD HH:mm:ss'
} as const;

/**
 * 正则表达式常量
 */
export const REGEX = {
  EMAIL: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
  PHONE: /^1[3-9]\d{9}$/,
  IP_ADDRESS: /^(\d{1,3}\.){3}\d{1,3}$/,
  URL: /^https?:\/\/.+/
} as const;
