/**
 * MQTT服务
 * 
 * 提供MQTT配置管理的业务逻辑，包括：
 * - MQTT连接配置的获取、更新、测试
 * - 发布配置的CRUD操作
 * - 订阅配置的CRUD操作
 * - MQTT健康检查
 */

import { logger } from '../../../core/services/logger.service';
import { Injectable } from '@angular/core';
import { HttpClient, HttpErrorResponse, HttpHeaders } from '@angular/common/http';
import { Observable, BehaviorSubject, throwError } from 'rxjs';
import { catchError, map, tap, retry } from 'rxjs/operators';
import { AppConfigService } from '@core/config/app-config.service';

import { MessageHandlerService } from '@core/handlers/message-handler.service';

// 导入MQTT相关模型
import {
  ApiResponse,
  MqttConfigResponse,
  MqttConfigUpdateRequest,
  PublicationResponse,
  PublicationCreateRequest,
  PublicationUpdateRequest,
  PublicationListResponse,
  SubscriptionResponse,
  SubscriptionCreateRequest,
  SubscriptionUpdateRequest,
  SubscriptionListResponse,
  MqttHealthResponse,
  MqttConnectionStatusResponse,
  PaginationRequest,
  StatusFilterRequest
} from '../models/mqtt.model';

@Injectable({
  providedIn: 'root'
})
export class MqttService {
  /** API基础路径（getter：运行时同源推断，部署在 /console/ 子路径下也能取对） */
  private get apiBaseUrl(): string {
    return this.configService.getGatewayUrl();
  }
  /** MQTT API路径 */
  private readonly mqttApiPath = '/api/mqtt/v1';
  
  /** 加载状态 */
  private loadingSubject = new BehaviorSubject<boolean>(false);
  /** 错误状态 */
  private errorSubject = new BehaviorSubject<string | null>(null);
  
  /** 加载状态Observable */
  loading$ = this.loadingSubject.asObservable();
  /** 错误状态Observable */
  error$ = this.errorSubject.asObservable();

  constructor(
    private http: HttpClient,
    private configService: AppConfigService,
    private messageHandler: MessageHandlerService
  ) {}

  // ==================== MQTT配置管理 ====================

  /**
   * 获取MQTT连接配置
   * @returns MQTT配置Observable
   */
  getMqttConfig(): Observable<MqttConfigResponse> {
    this.setLoading(true);
    this.setError(null);

    const url = `${this.apiBaseUrl}${this.mqttApiPath}/config/get`;
    
    return this.http.get<ApiResponse<MqttConfigResponse>>(url).pipe(
      map(response => {
        if (response.success) {
          return response.data;
        } else {
          throw new Error(response.message);
        }
      }),
      catchError(error => {
        // 调试日志：打印错误信息
        logger.error('MQTT配置API错误:', error);
        return this.handleError(error, '获取MQTT配置失败');
      }),
      tap(() => this.setLoading(false))
    );
  }

  /**
   * 更新MQTT连接配置
   * @param config MQTT配置更新请求
   * @returns 更新结果Observable
   */
  updateMqttConfig(config: MqttConfigUpdateRequest): Observable<any> {
    this.setLoading(true);
    this.setError(null);

    const url = `${this.apiBaseUrl}${this.mqttApiPath}/config/update`;
    
    return this.http.post<ApiResponse<any>>(url, config).pipe(
      map(response => {
        if (response.success) {
          return response.data;
        } else {
          throw new Error(response.message);
        }
      }),
      catchError(error => this.handleError(error, '更新MQTT配置失败')),
      tap(() => this.setLoading(false))
    );
  }

  /**
   * 测试MQTT连接
   * @param config MQTT配置
   * @returns 连接测试结果Observable
   */
  testMqttConnection(config: MqttConfigUpdateRequest): Observable<boolean> {
    this.setLoading(true);
    this.setError(null);

    const url = `${this.apiBaseUrl}${this.mqttApiPath}/config/test`;
    
    return this.http.post<ApiResponse<boolean>>(url, config).pipe(
      map(response => {
        if (response.success) {
          return response.data;
        } else {
          throw new Error(response.message);
        }
      }),
      catchError(error => this.handleError(error, 'MQTT连接测试失败')),
      tap(() => this.setLoading(false))
    );
  }

  // ==================== 发布配置管理 ====================

  /**
   * 获取发布配置列表
   * @param pagination 分页参数
   * @param filter 状态过滤参数
   * @returns 发布配置列表Observable
   */
  getPublications(pagination: PaginationRequest, filter?: StatusFilterRequest): Observable<PublicationListResponse> {
    this.setLoading(true);
    this.setError(null);

    const params = new URLSearchParams();
    params.append('page', pagination.page.toString());
    params.append('pageSize', pagination.pageSize.toString());
    if (filter?.enabled !== undefined) {
      params.append('enabled', filter.enabled.toString());
    }

    const url = `${this.apiBaseUrl}${this.mqttApiPath}/publication/list?${params.toString()}`;
    
    return this.http.get<ApiResponse<PublicationListResponse>>(url).pipe(
      map(response => {
        if (response.success) {
          return response.data;
        } else {
          throw new Error(response.message);
        }
      }),
      catchError(error => this.handleError(error, '获取发布配置列表失败')),
      tap(() => this.setLoading(false))
    );
  }

  /**
   * 获取单个发布配置
   * @param id 发布配置ID
   * @returns 发布配置Observable
   */
  getPublication(id: number): Observable<PublicationResponse> {
    this.setLoading(true);
    this.setError(null);

    const url = `${this.apiBaseUrl}${this.mqttApiPath}/publication/get/${id}`;
    
    return this.http.get<ApiResponse<PublicationResponse>>(url).pipe(
      map(response => {
        if (response.success) {
          return response.data;
        } else {
          throw new Error(response.message);
        }
      }),
      catchError(error => this.handleError(error, '获取发布配置失败')),
      tap(() => this.setLoading(false))
    );
  }

  /**
   * 创建发布配置
   * @param publication 发布配置创建请求
   * @returns 创建的发布配置Observable
   */
  createPublication(publication: PublicationCreateRequest): Observable<PublicationResponse> {
    this.setLoading(true);
    this.setError(null);

    const url = `${this.apiBaseUrl}${this.mqttApiPath}/publication/create`;
    
    return this.http.post<ApiResponse<PublicationResponse>>(url, publication).pipe(
      map(response => {
        if (response.success) {
          return response.data;
        } else {
          throw new Error(response.message);
        }
      }),
      catchError(error => this.handleError(error, '创建发布配置失败')),
      tap(() => this.setLoading(false))
    );
  }

  /**
   * 更新发布配置
   * @param id 发布配置ID
   * @param publication 发布配置更新请求
   * @returns 更新后的发布配置Observable
   */
  updatePublication(id: number, publication: PublicationUpdateRequest): Observable<PublicationResponse> {
    this.setLoading(true);
    this.setError(null);

    const url = `${this.apiBaseUrl}${this.mqttApiPath}/publication/update/${id}`;
    
    return this.http.put<ApiResponse<PublicationResponse>>(url, publication).pipe(
      map(response => {
        if (response.success) {
          return response.data;
        } else {
          throw new Error(response.message);
        }
      }),
      catchError(error => this.handleError(error, '更新发布配置失败')),
      tap(() => this.setLoading(false))
    );
  }

  /**
   * 删除发布配置
   * @param id 发布配置ID
   * @returns 删除结果Observable
   */
  deletePublication(id: number): Observable<any> {
    this.setLoading(true);
    this.setError(null);

    const url = `${this.apiBaseUrl}${this.mqttApiPath}/publication/delete/${id}`;
    
    return this.http.delete<ApiResponse<any>>(url).pipe(
      map(response => {
        if (response.success) {
          return response.data;
        } else {
          throw new Error(response.message);
        }
      }),
      catchError(error => this.handleError(error, '删除发布配置失败')),
      tap(() => this.setLoading(false))
    );
  }

  // ==================== 订阅配置管理 ====================

  /**
   * 获取订阅配置列表
   * @param pagination 分页参数
   * @param filter 状态过滤参数
   * @returns 订阅配置列表Observable
   */
  getSubscriptions(pagination: PaginationRequest, filter?: StatusFilterRequest): Observable<SubscriptionListResponse> {
    this.setLoading(true);
    this.setError(null);

    const params = new URLSearchParams();
    params.append('page', pagination.page.toString());
    params.append('pageSize', pagination.pageSize.toString());
    if (filter?.enabled !== undefined) {
      params.append('enabled', filter.enabled.toString());
    }

    const url = `${this.apiBaseUrl}${this.mqttApiPath}/subscription/list?${params.toString()}`;
    
    return this.http.get<ApiResponse<SubscriptionListResponse>>(url).pipe(
      map(response => {
        if (response.success) {
          return response.data;
        } else {
          throw new Error(response.message);
        }
      }),
      catchError(error => this.handleError(error, '获取订阅配置列表失败')),
      tap(() => this.setLoading(false))
    );
  }

  /**
   * 获取单个订阅配置
   * @param id 订阅配置ID
   * @returns 订阅配置Observable
   */
  getSubscription(id: number): Observable<SubscriptionResponse> {
    this.setLoading(true);
    this.setError(null);

    const url = `${this.apiBaseUrl}${this.mqttApiPath}/subscription/get/${id}`;
    
    return this.http.get<ApiResponse<SubscriptionResponse>>(url).pipe(
      map(response => {
        if (response.success) {
          return response.data;
        } else {
          throw new Error(response.message);
        }
      }),
      catchError(error => this.handleError(error, '获取订阅配置失败')),
      tap(() => this.setLoading(false))
    );
  }

  /**
   * 创建订阅配置
   * @param subscription 订阅配置创建请求
   * @returns 创建的订阅配置Observable
   */
  createSubscription(subscription: SubscriptionCreateRequest): Observable<SubscriptionResponse> {
    this.setLoading(true);
    this.setError(null);

    const url = `${this.apiBaseUrl}${this.mqttApiPath}/subscription/create`;
    
    return this.http.post<ApiResponse<SubscriptionResponse>>(url, subscription).pipe(
      map(response => {
        if (response.success) {
          return response.data;
        } else {
          throw new Error(response.message);
        }
      }),
      catchError(error => this.handleError(error, '创建订阅配置失败')),
      tap(() => this.setLoading(false))
    );
  }

  /**
   * 更新订阅配置
   * @param id 订阅配置ID
   * @param subscription 订阅配置更新请求
   * @returns 更新后的订阅配置Observable
   */
  updateSubscription(id: number, subscription: SubscriptionUpdateRequest): Observable<SubscriptionResponse> {
    this.setLoading(true);
    this.setError(null);

    const url = `${this.apiBaseUrl}${this.mqttApiPath}/subscription/update/${id}`;
    
    return this.http.put<ApiResponse<SubscriptionResponse>>(url, subscription).pipe(
      map(response => {
        if (response.success) {
          return response.data;
        } else {
          throw new Error(response.message);
        }
      }),
      catchError(error => this.handleError(error, '更新订阅配置失败')),
      tap(() => this.setLoading(false))
    );
  }

  /**
   * 删除订阅配置
   * @param id 订阅配置ID
   * @returns 删除结果Observable
   */
  deleteSubscription(id: number): Observable<any> {
    this.setLoading(true);
    this.setError(null);

    const url = `${this.apiBaseUrl}${this.mqttApiPath}/subscription/delete/${id}`;
    
    return this.http.delete<ApiResponse<any>>(url).pipe(
      map(response => {
        if (response.success) {
          return response.data;
        } else {
          throw new Error(response.message);
        }
      }),
      catchError(error => this.handleError(error, '删除订阅配置失败')),
      tap(() => this.setLoading(false))
    );
  }

  // ==================== MQTT健康检查 ====================

  /**
   * 获取MQTT健康状态
   * @returns MQTT健康状态Observable
   */
  getMqttHealth(): Observable<MqttHealthResponse> {
    this.setLoading(true);
    this.setError(null);

    const url = `${this.apiBaseUrl}${this.mqttApiPath}/health/`;
    
    return this.http.get<ApiResponse<MqttHealthResponse>>(url).pipe(
      map(response => {
        if (response.success) {
          return response.data;
        } else {
          throw new Error(response.message);
        }
      }),
      catchError(error => this.handleError(error, '获取MQTT健康状态失败')),
      tap(() => this.setLoading(false))
    );
  }

  // ==================== MQTT连接管理 ====================

  /**
   * 连接MQTT客户端
   * @returns 连接结果Observable
   */
  connectMqtt(): Observable<any> {
    this.setLoading(true);
    this.setError(null);

    const url = `${this.apiBaseUrl}${this.mqttApiPath}/config/connect`;
    const tenantId = localStorage.getItem('tenant_id') || '';
    const userInfo = localStorage.getItem('user_info');
    const userId = userInfo ? JSON.parse(userInfo).id : '';
    const headers = new HttpHeaders()
      .set('tenant-id', tenantId)
      .set('user-id', userId.toString());
    
    return this.http.post<ApiResponse<any>>(url, {}, { headers }).pipe(
      map(response => {
        if (response.success) {
          return response.data;
        } else {
          throw new Error(response.message);
        }
      }),
      catchError(error => this.handleError(error, 'MQTT连接失败')),
      tap(() => this.setLoading(false))
    );
  }

  /**
   * 断开MQTT客户端连接
   * @returns 断开结果Observable
   */
  disconnectMqtt(): Observable<any> {
    this.setLoading(true);
    this.setError(null);

    const url = `${this.apiBaseUrl}${this.mqttApiPath}/config/disconnect`;
    
    return this.http.post<ApiResponse<any>>(url, {}).pipe(
      tap(() => this.setLoading(false)),
      catchError(error => {
        this.setLoading(false);
        
        if (error instanceof HttpErrorResponse && error.error) {
          const errorObj = new Error(error.error.message) as any;
          errorObj.code = error.error.code;
          return throwError(() => errorObj);
        }
        
        return throwError(() => error);
      })
    );
  }

  /**
   * 获取MQTT连接状态
   * @returns 连接状态Observable
   */
  getMqttConnectionStatus(): Observable<MqttConnectionStatusResponse> {
    this.setLoading(true);
    this.setError(null);

    const url = `${this.apiBaseUrl}${this.mqttApiPath}/config/status`;
    
    return this.http.get<ApiResponse<MqttConnectionStatusResponse>>(url).pipe(
      map(response => {
        if (response.success) {
          return response.data;
        } else {
          throw new Error(response.message);
        }
      }),
      catchError(error => this.handleError(error, '获取MQTT连接状态失败')),
      tap(() => this.setLoading(false))
    );
  }

  // ==================== 辅助方法 ====================

  /**
   * 处理HTTP错误
   * @param error 错误对象
   * @param defaultMessage 默认错误消息
   * @returns 错误Observable
   */
  private handleError(error: any, defaultMessage: string): Observable<never> {
    let errorMessage = defaultMessage;
    let errorCode: string | undefined;
    
    if (error instanceof HttpErrorResponse) {
      if (error.error && error.error.message) {
        errorMessage = error.error.message;
        errorCode = error.error.code;
      } else if (error.status) {
        errorMessage = `HTTP错误 ${error.status}: ${error.statusText}`;
      }
    } else if (error.message) {
      errorMessage = error.message;
    }
    
    this.setError(errorMessage);
    
    const errorObj = new Error(errorMessage) as any;
    if (errorCode) {
      errorObj.code = errorCode;
    }
    return throwError(() => errorObj);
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
   * 带重试的API调用
   * @param operation 操作函数
   * @param maxRetries 最大重试次数
   * @returns 操作结果Observable
   */
  retryFailedRequest<T>(operation: () => Observable<T>, maxRetries = 3): Observable<T> {
    return operation().pipe(
      retry(maxRetries),
      catchError(error => this.handleError(error, '请求失败，已重试'))
    );
  }
}