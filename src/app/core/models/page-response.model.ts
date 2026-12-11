/**
 * 分页响应模型
 * 用于统一分页数据的响应格式
 */

/**
 * 分页信息接口
 */
export interface PageInfo {
  /** 总记录数 */
  total: number;
  /** 当前页码 */
  page: number;
  /** 每页大小 */
  pageSize: number;
  /** 总页数 */
  totalPages: number;
}

/**
 * 分页响应接口
 * @template T - 数据项的类型
 */
export interface PageResponse<T> {
  /** 数据列表 */
  items: T[];
  /** 分页信息 */
  pageInfo: PageInfo;
}
