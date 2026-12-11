import { Injectable } from '@angular/core';
import {
  HttpRequest,
  HttpHandler,
  HttpEvent,
  HttpInterceptor,
  HttpInterceptorFn
} from '@angular/common/http';
import { Observable, catchError, throwError } from 'rxjs';
import { ErrorHandlerService } from '../handlers/error-handler.service';
import { API_CONFIG } from '../constants';

/**
 * 错误拦截器
 * 统一错误提示
 */
@Injectable({
  providedIn: 'root'
})
export class ErrorInterceptor implements HttpInterceptor {
  constructor(private errorHandler: ErrorHandlerService) {}

  intercept(
    req: HttpRequest<any>,
    next: HttpHandler
  ): Observable<HttpEvent<any>> {
    // 检查是否需要跳过错误处理
    const shouldSkipError = API_CONFIG.SKIP_ERROR_URLS.some((url: string) =>
      req.url.includes(url)
    );

    return next.handle(req).pipe(
      catchError((error: any) => {
        if (!shouldSkipError) {
          this.errorHandler.handleError(error);
        }
        return throwError(() => error);
      })
    );
  }
}

/**
 * 函数式拦截器包装器
 * 用于在 app.config.ts 中注册
 */
export const errorInterceptor: HttpInterceptorFn = (req, next) => {
  // 由于函数式拦截器无法注入服务，这里暂时不做处理
  // 错误处理由 ErrorHandlerService 在组件层完成
  return next(req);
};