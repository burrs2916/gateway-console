/**
 * 错误响应模型
 * 用于统一错误信息的响应格式
 */

/**
 * 错误响应模型接口
 */
export interface ErrorResponseModel {
  /** 错误码 */
  code: number | string;
  /** 错误消息 */
  message: string;
  /** 错误详情 */
  details?: any;
  /** 时间戳 */
  timestamp?: string;
}

/**
 * 验证错误接口
 */
export interface ValidationError {
  /** 字段名 */
  field: string;
  /** 错误消息 */
  message: string;
}

/**
 * 验证错误响应接口
 */
export interface ValidationErrorResponse {
  /** 错误码 */
  code: number | string;
  /** 错误消息 */
  message: string;
  /** 验证错误列表 */
  errors: ValidationError[];
}
