/**
 * 初始化口令服务
 * 
 * 提供初始化口令的修改操作
 */

import { logger } from '../../../core/services/logger.service';
import { Injectable } from '@angular/core';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Observable, throwError } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { AppConfigService } from '@core/config/app-config.service';

import {
  ProvisionKey,
  ChangeProvisionKeyRequest
} from '../models/provision-key.model';

@Injectable({
  providedIn: 'root'
})
export class ProvisionKeyService {
  constructor(
    private http: HttpClient,
    private configService: AppConfigService
  ) {}

  /**
   * 修改初始化口令
   * @param request 修改请求
   * @returns 更新的口令Observable
   */
  changeProvisionKey(request: ChangeProvisionKeyRequest): Observable<ProvisionKey> {
    const url = `${this.configService.getGatewayUrl()}/api/system/provision-keys/update`;
    
    return this.http.post<ProvisionKey>(url, request).pipe(
      catchError(error => this.handleError(error, '修改初始化口令失败'))
    );
  }

  /**
   * 处理HTTP错误
   * @param error 错误对象
   * @param defaultMessage 默认错误消息
   * @returns 错误Observable
   */
  private handleError(error: any, defaultMessage: string): Observable<never> {
    let errorMessage = defaultMessage;
    
    if (error instanceof HttpErrorResponse) {
      logger.error('HTTP Error:', error);
      logger.error('Error body:', error.error);
      
      if (error.error) {
        if (typeof error.error === 'string') {
          try {
            const errorObj = JSON.parse(error.error);
            errorMessage = errorObj.message || errorObj.msg || errorMessage;
          } catch {
            errorMessage = error.error;
          }
        } else if (error.error.message) {
          errorMessage = error.error.message;
        } else if (error.error.msg) {
          errorMessage = error.error.msg;
        }
      }
      
      if (error.status && errorMessage === defaultMessage) {
        errorMessage = `HTTP错误 ${error.status}: ${error.statusText}`;
      }
    } else if (error.message) {
      errorMessage = error.message;
    }
    
    logger.error('Final error message:', errorMessage);
    
    return throwError(() => new Error(errorMessage));
  }
}
