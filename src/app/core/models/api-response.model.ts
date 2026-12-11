/**
 * API响应模型
 * 用于统一后端API的响应格式
 */

/**
 * 通用API响应接口
 * @template T - 响应数据的类型
 */
export interface ApiResponse<T> {
  /** 响应码 */
  code: number | string;
  /** 响应数据 */
  data: T;
  /** 响应消息 */
  msg: string;
}

/**
 * 成功响应类型别名
 * @template T - 响应数据的类型
 */
export type SuccessResponse<T> = ApiResponse<T> & {
  code: 200 | '200' | 0 | '0';
};

/**
 * 错误响应接口
 */
export interface ErrorResponse {
  /** 错误码 */
  code: number | string;
  /** 错误数据为null */
  data: null;
  /** 错误消息 */
  msg: string;
}
