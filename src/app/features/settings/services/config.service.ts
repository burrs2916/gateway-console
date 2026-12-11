/**
 * 配置服务
 * 
 * 提供配置管理的业务逻辑，包括：
 * - 配置的获取、更新、保存
 * - 配置验证
 * - 配置变更通知
 */

import { Injectable } from '@angular/core';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Observable, BehaviorSubject, throwError } from 'rxjs';
import { catchError, map, tap } from 'rxjs/operators';
import { AppConfigService } from '@core/config/app-config.service';

import { AppConfig, ConfigInfoResponse } from '../models/config.model';
import { MessageHandlerService } from '@core/handlers/message-handler.service';

/**
 * API响应接口
 */
interface ApiResponse<T = any> {
  success: boolean;
  message: string;
  data: T;
}

/**
 * 配置更新请求
 */
interface ConfigUpdateRequest {
  path: string;
  value: any;
}

/**
 * 批量配置更新请求
 */
interface BatchConfigUpdateRequest {
  updates: ConfigUpdateRequest[];
}

/**
 * 配置保存结果
 */
export interface ConfigSaveResult {
  /** 是否成功 */
  success: boolean;
  /** 结果消息 */
  message: string;
  /** 保存的配置项 */
  savedItems?: string[];
  /** 失败的配置项 */
  failedItems?: string[];
  /** 错误详情 */
  errors?: string[];
}

/**
 * 配置变更事件
 */
interface ConfigChangeEvent {
  /** 变更时间戳 */
  timestamp: Date;
  /** 变更路径 */
  path: string;
  /** 旧值 */
  oldValue?: any;
  /** 新值 */
  newValue?: any;
  /** 变更来源 */
  source: string;
}

@Injectable({
  providedIn: 'root'
})
export class ConfigService {
  /** 配置数据缓存 */
  private configCache: AppConfig | null = null;
  /** 配置变更通知 */
  private configChangeSubject = new BehaviorSubject<ConfigChangeEvent[]>([]);
  /** 配置加载状态 */
  private loadingSubject = new BehaviorSubject<boolean>(false);
  /** 错误状态 */
  private errorSubject = new BehaviorSubject<string | null>(null);

  /** 配置变更通知Observable */
  configChanges$ = this.configChangeSubject.asObservable();
  /** 加载状态Observable */
  loading$ = this.loadingSubject.asObservable();
  /** 错误状态Observable */
  error$ = this.errorSubject.asObservable();

  constructor(
    private http: HttpClient,
    private configService: AppConfigService,
    private messageHandler: MessageHandlerService
  ) {}

  /**
   * 获取完整配置
   * @returns 配置数据Observable
   */
  getConfig(): Observable<AppConfig> {
    this.setLoading(true);
    this.setError(null);

    const url = `${this.configService.getGatewayUrl()}/api/config`;
    
    return this.http.get<ApiResponse<AppConfig>>(url).pipe(
      map(response => {
        if (response.success) {
          this.configCache = response.data;
          return response.data;
        } else {
          throw new Error(response.message);
        }
      }),
      catchError(error => this.handleError(error, '获取配置失败')),
      tap(() => this.setLoading(false))
    );
  }

  /**
   * 获取配置节点
   * @param path 配置节点路径
   * @returns 配置节点值Observable
   */
  getConfigNode(path: string): Observable<any> {
    this.setLoading(true);
    this.setError(null);

    const url = `${this.configService.getGatewayUrl()}/api/config/${path}`;
    
    return this.http.get<ApiResponse<any>>(url).pipe(
      map(response => {
        if (response.success) {
          return response.data;
        } else {
          throw new Error(response.message);
        }
      }),
      catchError(error => this.handleError(error, '获取配置节点失败')),
      tap(() => this.setLoading(false))
    );
  }

  /**
   * 更新配置节点
   * @param path 配置节点路径
   * @param value 新的配置值
   * @returns 更新结果Observable
   */
  updateConfigNode(path: string, value: any): Observable<ConfigSaveResult> {
    this.setLoading(true);
    this.setError(null);

    const url = `${this.configService.getGatewayUrl()}/api/config/${path}`;
    const request = { path, value };
    
    return this.http.put<ApiResponse<ConfigSaveResult>>(url, request).pipe(
      map(response => {
        if (response.success) {
          // 记录配置变更
          this.recordConfigChange(path, this.getNestedValue(this.configCache, path), value);
          // 更新缓存
          this.setNestedValue(this.configCache, path, value);
          return response.data;
        } else {
          throw new Error(response.message);
        }
      }),
      catchError(error => this.handleError(error, '更新配置失败')),
      tap(() => this.setLoading(false))
    );
  }

  /**
   * 批量更新配置
   * @param updates 配置更新请求数组
   * @returns 更新结果Observable
   */
  batchUpdateConfig(updates: ConfigUpdateRequest[]): Observable<ConfigSaveResult> {
    this.setLoading(true);
    this.setError(null);

    const url = `${this.configService.getGatewayUrl()}/api/config/batch`;
    const request = { updates };
    
    return this.http.put<ApiResponse<ConfigSaveResult>>(url, request).pipe(
      map(response => {
        if (response.success) {
          // 记录配置变更
          updates.forEach(update => {
            this.recordConfigChange(
              update.path, 
              this.getNestedValue(this.configCache, update.path), 
              update.value
            );
            // 更新缓存
            this.setNestedValue(this.configCache, update.path, update.value);
          });
          // 如果response.data为null，创建一个默认的成功响应
          return response.data || {
            success: true,
            message: response.message || '配置更新成功',
            savedItems: updates.map(u => u.path),
            failedItems: [],
            errors: []
          };
        } else {
          throw new Error(response.message);
        }
      }),
      catchError(error => this.handleError(error, '批量更新配置失败')),
      tap(() => this.setLoading(false))
    );
  }

  /**
   * 重置配置到默认值
   * @param path 配置节点路径
   * @returns 重置结果Observable
   */
  resetConfigToDefault(path: string): Observable<ConfigSaveResult> {
    this.setLoading(true);
    this.setError(null);

    const url = `${this.configService.getGatewayUrl()}/api/config/${path}/reset`;
    
    return this.http.post<ApiResponse<ConfigSaveResult>>(url, {}).pipe(
      map(response => {
        if (response.success) {
          // 记录配置变更
          this.recordConfigChange(path, this.getNestedValue(this.configCache, path), null);
          return response.data;
        } else {
          throw new Error(response.message);
        }
      }),
      catchError(error => this.handleError(error, '重置配置失败')),
      tap(() => this.setLoading(false))
    );
  }

  /**
   * 获取配置变更历史
   * @param limit 返回记录数限制
   * @param pathFilter 路径过滤器
   * @returns 变更历史Observable
   */
  getConfigChangeHistory(limit?: number, pathFilter?: string): Observable<ConfigChangeEvent[]> {
    this.setLoading(true);
    this.setError(null);

    const params = new URLSearchParams();
    if (limit) params.append('limit', limit.toString());
    if (pathFilter) params.append('path', pathFilter);

    const url = `${this.configService.getGatewayUrl()}/api/config/history?${params.toString()}`;
    
    return this.http.get<ApiResponse<ConfigChangeEvent[]>>(url).pipe(
      map(response => {
        if (response.success) {
          return response.data;
        } else {
          throw new Error(response.message);
        }
      }),
      catchError(error => this.handleError(error, '获取配置历史失败')),
      tap(() => this.setLoading(false))
    );
  }

  /**
   * 获取当前缓存的配置
   * @returns 当前配置或null
   */
  getCurrentConfig(): AppConfig | null {
    return this.configCache;
  }

  /**
   * 记录配置变更
   * @param path 变更路径
   * @param oldValue 旧值
   * @param newValue 新值
   */
  private recordConfigChange(path: string, oldValue: any, newValue: any): void {
    const change: ConfigChangeEvent = {
      timestamp: new Date(),
      path,
      oldValue,
      newValue,
      source: 'user'
    };

    const currentChanges = this.configChangeSubject.value;
    this.configChangeSubject.next([...currentChanges, change]);
  }

  /**
   * 获取嵌套对象的值
   * @param obj 源对象
   * @param path 属性路径
   * @returns 属性值
   */
  private getNestedValue(obj: any, path: string): any {
    if (!obj || !path) return undefined;
    
    return path.split('.').reduce((current, key) => {
      return current && current[key] !== undefined ? current[key] : undefined;
    }, obj);
  }

  /**
   * 设置嵌套对象的值
   * @param obj 目标对象
   * @param path 属性路径
   * @param value 要设置的值
   */
  private setNestedValue(obj: any, path: string, value: any): void {
    if (!obj || !path) return;
    
    const keys = path.split('.');
    const lastKey = keys.pop() || '';
    
    const target = keys.reduce((current, key) => {
      if (!current[key]) current[key] = {};
      return current[key];
    }, obj);
    
    target[lastKey] = value;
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
      if (error.error && error.error.message) {
        errorMessage = error.error.message;
      } else if (error.status) {
        errorMessage = `HTTP错误 ${error.status}: ${error.statusText}`;
      }
    } else if (error.message) {
      errorMessage = error.message;
    }
    
    this.setError(errorMessage);
    this.messageHandler.showError(errorMessage);
    
    return throwError(() => new Error(errorMessage));
  }

  /**
   * 设置加载状态
   * @param loading 是否加载中
   */
  private setLoading(loading: boolean): void {
    this.loadingSubject.next(loading);
  }

  /**
   * 设置错误状态
   * @param error 错误消息
   */
  private setError(error: string | null): void {
    this.errorSubject.next(error);
  }

  /**
   * 获取配置信息（只读）
   * @returns 配置信息Observable
   */
  getConfigInfo(): Observable<ConfigInfoResponse> {
    this.setLoading(true);
    this.setError(null);

    const url = `${this.configService.getGatewayUrl()}/api/config/info`;
    
    return this.http.get<ConfigInfoResponse>(url).pipe(
      map(response => {
        if (response.success) {
          return response;
        } else {
          throw new Error(response.message);
        }
      }),
      catchError(error => this.handleError(error, '获取配置信息失败')),
      tap(() => this.setLoading(false))
    );
  }
}