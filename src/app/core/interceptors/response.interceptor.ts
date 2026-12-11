import { HttpRequest, HttpHandlerFn, HttpEvent, HttpResponse, HttpErrorResponse } from '@angular/common/http';
import { Observable, throwError, from, Subject } from 'rxjs';
import { tap, catchError, switchMap, map } from 'rxjs/operators';
import { inject } from '@angular/core';
import { AuthService } from '../../features/auth/services';
import { Router } from '@angular/router';
import { MessageHandlerService } from '../handlers/message-handler.service';
import { API_CONFIG, ERROR_CODES } from '../constants';

let isRefreshing = false;
const pendingRequests: Subject<void>[] = [];

/**
 * 响应拦截器
 * 处理后端业务响应码，实现令牌自动刷新
 */
export function responseInterceptor(
  req: HttpRequest<any>,
  next: HttpHandlerFn
): Observable<HttpEvent<any>> {
  const shouldSkipResponse = API_CONFIG.SKIP_RESPONSE_URLS.some(url => req.url.includes(url));

  if (shouldSkipResponse) {
    return next(req);
  }

  const router = inject(Router);
  const messageHandler = inject(MessageHandlerService);
  const authService = inject(AuthService) as AuthService;

  return next(req).pipe(
    map((event: HttpEvent<any>) => {
      // 只处理 HttpResponse
      if (event instanceof HttpResponse) {
        const body = event.body as any;
        
        // 刷新令牌接口返回完整响应，不提取 data
        if (req.url.includes('/refresh-token')) {
          return event;
        }

        // 检查是否有 code 字段（统一响应格式）
        if (body && body.hasOwnProperty('code')) {
          const code = body.code;
          const msg = body.msg || '请求失败';
          const data = body.data;

          // 如果 code 是 0 或 200，表示成功，返回 data
          if (code === 0 || code === '0' || code === 200 || code === '200') {
            return event.clone({ body: data });
          }

          // 如果 code 是 401，表示未授权，转换为 HTTP 错误
          if (code === 401) {
            const httpError = new HttpErrorResponse({
              status: 401,
              statusText: msg,
              error: body,
              url: event.url || undefined
            });
            throw httpError;
          }

          // 其他业务错误，转换为 HTTP 错误
          const httpError = new HttpErrorResponse({
            status: mapCodeToHttpStatus(code),
            statusText: msg,
            error: body,
            url: event.url || undefined
          });
          throw httpError;
        }
      }

      // 不是统一响应格式，直接返回
      return event;
    }),
    catchError((error: HttpErrorResponse) => {
      // 处理401错误，尝试刷新令牌
      if (error.status === 401) {
        // 如果正在刷新令牌，将请求加入队列
        if (isRefreshing) {
          return new Observable<HttpEvent<any>>(observer => {
            const subject = new Subject<void>();
            pendingRequests.push(subject);
            subject.subscribe({
              next: () => {
                // 使用新的令牌重试请求
                const newReq = req.clone({
                  setHeaders: {
                    Authorization: `Bearer ${authService.getAccessToken()}`
                  }
                });
                next(newReq).pipe(
                  map((event: HttpEvent<any>) => {
                    if (event instanceof HttpResponse) {
                      const body = event.body as any;
                      if (body && body.hasOwnProperty('code')) {
                        const code = body.code;
                        const msg = body.msg || '请求失败';
                        const data = body.data;
                        if (code === 0 || code === '0' || code === 200 || code === '200') {
                          return event.clone({ body: data });
                        }
                        const httpError = new HttpErrorResponse({
                          status: mapCodeToHttpStatus(code),
                          statusText: msg,
                          error: body,
                          url: event.url || undefined
                        });
                        throw httpError;
                      }
                    }
                    return event;
                  })
                ).subscribe({
                  next: (event) => observer.next(event),
                  error: (err) => observer.error(err),
                  complete: () => observer.complete()
                });
              },
              error: (err) => observer.error(err)
            });
          });
        }

        // 开始刷新令牌
        isRefreshing = true;
        return from(authService.refreshToken()).pipe(
          switchMap(() => {
            // 通知队列中的所有请求重试
            pendingRequests.forEach(subject => subject.next());
            pendingRequests.length = 0;

            // 重试当前请求
            const newReq = req.clone({
              setHeaders: {
                Authorization: `Bearer ${authService.getAccessToken()}`
              }
            });
            return next(newReq).pipe(
              map((event: HttpEvent<any>) => {
                if (event instanceof HttpResponse) {
                  const body = event.body as any;
                  if (body && body.hasOwnProperty('code')) {
                    const code = body.code;
                    const msg = body.msg || '请求失败';
                    const data = body.data;
                    if (code === 0 || code === '0' || code === 200 || code === '200') {
                      return event.clone({ body: data });
                    }
                    const httpError = new HttpErrorResponse({
                      status: mapCodeToHttpStatus(code),
                      statusText: msg,
                      error: body,
                      url: event.url || undefined
                    });
                    throw httpError;
                  }
                }
                return event;
              })
            );
          }),
          catchError((refreshError) => {
            pendingRequests.forEach(subject => subject.error(refreshError));
            pendingRequests.length = 0;
            
            if (isInvalidTokenError(refreshError)) {
              authService.showReauthModal();
              return throwError(() => refreshError);
            } else if (isNetworkError(refreshError)) {
              authService.showReauthModal();
              return throwError(() => refreshError);
            } else {
              authService.showReauthModal();
              return throwError(() => refreshError);
            }
          }),
          tap({
            finalize: () => {
              isRefreshing = false;
            }
          })
        );
      }

      // 其他错误，直接抛出
      return throwError(() => error);
    })
  );
}

/**
 * 判断是否是无效的 refresh_token 错误
 */
function isInvalidTokenError(error: any): boolean {
  return error.status === 401 || 
         error.status === 403 ||
         error.message?.includes('无效的刷新令牌') ||
         error.message?.includes('刷新令牌已过期');
}

/**
 * 判断是否是网络错误
 */
function isNetworkError(error: any): boolean {
  return error instanceof TypeError || 
         error.message?.includes('Network Error') ||
         error.message?.includes('timeout') ||
         error.code === 'ECONNABORTED' ||
         error.code === 'ETIMEDOUT';
}

/**
 * 将业务状态码映射到HTTP状态码
 */
function mapCodeToHttpStatus(code: number): number {
  switch (code) {
    case 400:
      return 400;
    case 401:
      return 401;
    case 403:
      return 403;
    case 404:
      return 404;
    case 500:
      return 500;
    default:
      return 500;
  }
}