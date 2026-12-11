/**
 * HTTP请求选项接口
 * 用于配置HTTP请求的各种选项
 */

/**
 * HTTP请求选项接口
 */
export interface HttpRequestOptions {
  /** 请求头 */
  headers?: { [key: string]: string };
  /** 查询参数 */
  params?: { [key: string]: string | number | boolean };
  /** 是否携带凭证 */
  withCredentials?: boolean;
  /** 是否报告进度 */
  reportProgress?: boolean;
  /** 超时时间（毫秒） */
  timeout?: number;
  /** 是否使用网关API */
  useGateway?: boolean;
}
