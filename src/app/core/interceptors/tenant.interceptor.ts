import { HttpRequest, HttpHandlerFn, HttpEvent } from '@angular/common/http';
import { Observable } from 'rxjs';
import { inject } from '@angular/core';
import { AuthService } from '../../features/auth/services';
import { LOCAL_STORAGE_KEYS } from '../constants';

/**
 * 租户拦截器
 * 为所有请求添加租户ID头
 */
export function tenantInterceptor(
  req: HttpRequest<any>,
  next: HttpHandlerFn
): Observable<HttpEvent<any>> {
  // 定义需要跳过租户ID的URL列表
  const SKIP_TENANT_URLS = [
    '/admin-api/system/tenant',
    '/api/tenant',
    '/assets/config'
  ];

  // 检查请求URL是否在跳过列表中
  const shouldSkipTenant = SKIP_TENANT_URLS.some(url => req.url.includes(url));

  if (shouldSkipTenant) {
    // 跳过租户ID，直接传递请求
    return next(req);
  }

  // 从localStorage获取tenant_id
  const tenantId = localStorage.getItem(LOCAL_STORAGE_KEYS.TENANT_ID);

  if (!tenantId) {
    // 没有租户ID，直接传递请求
    return next(req);
  }

  // 克隆请求并添加Tenant-Id头
  const newReq = req.clone({
    setHeaders: {
      'Tenant-Id': tenantId
    }
  });

  // 传递克隆后的请求
  return next(newReq);
}
