/**
 * 租户ID响应数据模型
 */
export interface TenantIdResponse {
  code: number;
  data: number;
  msg: string;
}

/**
 * 登录请求数据模型
 */
export interface LoginRequest {
  tenantId: string;
  username: string;
  password: string;
  captchaVerification?: string;
}

/**
 * 登录响应数据模型
 */
export interface LoginResponse {
  access_token: string;
  refresh_token: string;
  user: UserInfo;
  expires_in?: number;
}

/**
 * 刷新令牌响应数据模型
 */
export interface RefreshTokenResponse {
  access_token: string;
  token_type?: string;
  expires_in?: number;
  refresh_token: string;
  user?: UserInfo;
}

/**
 * 用户信息数据模型
 */
export interface UserInfo {
  id: number;
  username: string;
  nickname?: string;
  email?: string;
  mobile?: string;
  avatar?: string;
  status?: number;
  tenant_id?: number;
  roles?: string[];
  permissions?: string[];
}