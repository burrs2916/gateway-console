/**
 * 注册请求数据模型
 */
export interface RegisterRequest {
  username: string;
  email: string;
  password: string;
  confirmPassword: string;
}

/**
 * 注册响应数据模型
 */
export interface RegisterResponse {
  success: boolean;
  message?: string;
  data?: {
    userId: string;
    username: string;
    email: string;
  };
}
