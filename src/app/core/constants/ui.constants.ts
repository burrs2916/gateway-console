/**
 * 主题相关常量
 */
export const THEME = {
  DEFAULT: 'aura',
  OPTIONS: ['aura', 'lara', 'nora', 'viva'] as const,
  DEFAULT_PRIMARY_COLOR: '#1e3f66'
} as const;

/**
 * 语言相关常量
 */
export const LANGUAGE = {
  DEFAULT: 'zh-CN',
  OPTIONS: ['zh-CN', 'en-US'] as const,
  TIMEZONE: 'Asia/Shanghai'
} as const;
