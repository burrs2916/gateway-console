/**
 * 错误码定义
 * 统一管理所有业务错误码
 */
export const ERROR_CODES = {
  // 成功
  SUCCESS: 0,
  SUCCESS_200: 200,

  // HTTP错误码
  BAD_REQUEST: 400,
  UNAUTHORIZED: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  SERVER_ERROR: 500,

  // 业务错误码
  TENANT_NOT_FOUND: 1001,
  INVALID_CREDENTIALS: 1002,
  USER_NOT_FOUND: 1003,
  TOKEN_EXPIRED: 1004,
  TOKEN_INVALID: 1005,
} as const;

/**
 * 错误消息映射
 * 根据错误码返回对应的错误消息
 */
export const ERROR_MESSAGES: Record<number, string> = {
  // HTTP错误消息
  [ERROR_CODES.BAD_REQUEST]: '请求参数错误',
  [ERROR_CODES.UNAUTHORIZED]: '未授权，请重新登录',
  [ERROR_CODES.FORBIDDEN]: '权限不足',
  [ERROR_CODES.NOT_FOUND]: '请求的资源不存在',
  [ERROR_CODES.SERVER_ERROR]: '服务器内部错误',

  // 业务错误消息
  [ERROR_CODES.TENANT_NOT_FOUND]: '租户不存在',
  [ERROR_CODES.INVALID_CREDENTIALS]: '用户名或密码错误',
  [ERROR_CODES.USER_NOT_FOUND]: '用户不存在',
  [ERROR_CODES.TOKEN_EXPIRED]: '令牌已过期',
  [ERROR_CODES.TOKEN_INVALID]: '令牌无效',
};

/**
 * 获取错误消息
 * @param code 错误码
 * @param defaultMessage 默认错误消息
 */
export function getErrorMessage(code: number, defaultMessage: string = '操作失败'): string {
  return ERROR_MESSAGES[code] || defaultMessage;
}
