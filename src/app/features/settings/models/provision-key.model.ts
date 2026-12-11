/**
 * 初始化口令数据模型
 */

/**
 * 初始化口令
 */
export interface ProvisionKey {
  /** ID */
  id: number;
  /** 初始化口令 */
  provision_key: string;
  /** 是否启用 */
  is_active: number;
  /** 描述 */
  description: string | null;
  /** 创建时间 */
  created_at: number;
  /** 更新时间 */
  updated_at: number;
}

/**
 * 修改初始化口令请求
 */
export interface ChangeProvisionKeyRequest {
  /** 当前初始化口令 */
  current_provision_key: string;
  /** 新初始化口令 */
  new_provision_key: string;
}
