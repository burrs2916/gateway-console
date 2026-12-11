/**
 * 本地存储键名常量
 */
export const STORAGE_KEYS = {
  TOKEN: 'gateway_token',
  USER_INFO: 'gateway_user_info',
  THEME: 'gateway_theme',
  LANGUAGE: 'gateway_language',
  SETTINGS: 'gateway_settings'
} as const;

/**
 * 本地存储键名常量（用于认证）
 */
export const LOCAL_STORAGE_KEYS = {
  ACCESS_TOKEN: 'access_token',
  REFRESH_TOKEN: 'refresh_token',
  USER_INFO: 'user_info',
  TENANT_ID: 'tenant_id'
} as const;
