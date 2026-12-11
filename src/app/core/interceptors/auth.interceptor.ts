import { logger } from '../services/logger.service';
import { HttpRequest, HttpHandlerFn, HttpEvent } from '@angular/common/http';
import { Observable } from 'rxjs';
import { inject } from '@angular/core';
import { AuthService } from '../../features/auth/services';

/**
 * 认证拦截器
 * 为所有需要认证的请求添加 Authorization: Bearer ${token} 头
 */
export function authInterceptor(
  req: HttpRequest<any>,
  next: HttpHandlerFn
): Observable<HttpEvent<any>> {
  // 定义需要跳过认证的URL列表
  const SKIP_AUTH_URLS = [
    '/admin-api/system/auth/login',
    '/admin-api/system/auth/refresh-token',
    '/api/auth/refresh-token',
    '/admin-api/system/auth/verify',
    '/admin-api/system/tenant/get-id-by-name',
    '/api/auth/verify',
    '/assets/config'
  ];

  // 检查请求URL是否在跳过列表中
  const shouldSkipAuth = SKIP_AUTH_URLS.some(url => req.url.includes(url));

  if (shouldSkipAuth) {
    // 跳过认证，直接传递请求
    return next(req);
  }

  // 检查请求头中是否已经存在 Authorization
  if (req.headers.has('Authorization')) {
    return next(req);
  }

  // 注入 AuthService
  const authService = inject(AuthService);

  // 获取 access_token
  const token = authService.getAccessToken();

  if (!token) {
    // 没有token，直接传递请求
    logger.warn('[AuthInterceptor] 警告: token不存在，请求可能失败');
    return next(req);
  }

  // 克隆请求并添加Authorization头
  const newReq = req.clone({
    setHeaders: {
      Authorization: `Bearer ${token}`
    }
  });

  // 传递克隆后的请求
  return next(newReq);
}
