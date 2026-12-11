/**
 * API配置常量
 * 统一管理API相关配置
 */
export const API_CONFIG = {
  /**
   * 需要跳过响应处理的URL列表
   * 这些URL的响应不会被responseInterceptor处理
   */
  SKIP_RESPONSE_URLS: [
    '/admin-api/system/tenant/get-id-by-name',
    '/admin-api/system/auth/login',
    '/api/auth/login',
    '/admin-api/system/auth/refresh-token',
    '/api/auth/refresh-token',
    '/assets'
  ],

  /**
   * 需要跳过错误处理的URL列表
   * 这些URL的错误不会被errorInterceptor处理
   */
  SKIP_ERROR_URLS: [
    '/admin-api/system/auth/refresh-token',
    '/api/auth/refresh-token',
    '/assets'
  ]
} as const;
