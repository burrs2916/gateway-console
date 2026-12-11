/**
 * HTTP客户端服务
 * 封装Angular HttpClient，提供统一的HTTP请求接口
 * 支持主API和网关API两种接口
 */

import { logger } from '../services/logger.service';
import { Injectable } from '@angular/core';
import { HttpClient, HttpParams, HttpHeaders } from '@angular/common/http';
import { Observable, throwError } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { AppConfigService } from '../config/app-config.service';
import { HttpRequestOptions } from './http-request-options.interface';

/**
 * HTTP客户端服务
 */
@Injectable({
  providedIn: 'root'
})
export class HttpClientService {
  /**
   * Angular HttpClient实例
   */
  private httpClient: HttpClient;

  /**
   * 配置服务实例
   */
  private configService: AppConfigService;

  /**
   * 构造函数
   * @param httpClient Angular HttpClient
   * @param configService 配置服务
   */
  constructor(httpClient: HttpClient, configService: AppConfigService) {
    this.httpClient = httpClient;
    this.configService = configService;
  }

  /**
   * 构建完整URL
   * @param endpoint 端点路径
   * @param useGateway 是否使用网关API
   * @returns 完整URL
   */
  private buildUrl(endpoint: string, useGateway: boolean = false): string {
    if (useGateway) {
      return this.configService.getFullGatewayUrl(endpoint);
    }
    return this.configService.getFullApiUrl(endpoint);
  }

  /**
   * 构建HttpParams对象
   * @param params 查询参数
   * @returns HttpParams对象
   */
  private buildParams(params?: { [key: string]: string | number | boolean }): HttpParams {
    if (!params) {
      return new HttpParams();
    }
    return new HttpParams({ fromObject: params });
  }

  /**
   * 构建HttpHeaders对象
   * @param headers 请求头
   * @returns HttpHeaders对象
   */
  private buildHeaders(headers?: { [key: string]: string }): HttpHeaders {
    if (!headers) {
      return new HttpHeaders();
    }
    return new HttpHeaders(headers);
  }

  /**
   * GET请求
   * @param endpoint 端点路径
   * @param options 请求选项
   * @returns Observable<T>
   */
  get<T>(endpoint: string, options?: HttpRequestOptions): Observable<T> {
    const url = this.buildUrl(endpoint, options?.useGateway);
    const params = this.buildParams(options?.params);
    const headers = this.buildHeaders(options?.headers);

    return this.httpClient.get<T>(url, {
      params,
      headers,
      withCredentials: options?.withCredentials,
      reportProgress: options?.reportProgress
    }).pipe(
      catchError(error => {
        logger.error('GET请求失败:', error);
        return throwError(() => error);
      })
    );
  }

  /**
   * POST请求
   * @param endpoint 端点路径
   * @param body 请求体
   * @param options 请求选项
   * @returns Observable<T>
   */
  post<T>(endpoint: string, body: any, options?: HttpRequestOptions): Observable<T> {
    const url = this.buildUrl(endpoint, options?.useGateway);
    const headers = this.buildHeaders(options?.headers);

    return this.httpClient.post<T>(url, body, {
      headers,
      withCredentials: options?.withCredentials,
      reportProgress: options?.reportProgress
    }).pipe(
      catchError(error => {
        logger.error('POST请求失败:', error);
        return throwError(() => error);
      })
    );
  }

  /**
   * PUT请求
   * @param endpoint 端点路径
   * @param body 请求体
   * @param options 请求选项
   * @returns Observable<T>
   */
  put<T>(endpoint: string, body: any, options?: HttpRequestOptions): Observable<T> {
    const url = this.buildUrl(endpoint, options?.useGateway);
    const headers = this.buildHeaders(options?.headers);

    return this.httpClient.put<T>(url, body, {
      headers,
      withCredentials: options?.withCredentials,
      reportProgress: options?.reportProgress
    }).pipe(
      catchError(error => {
        logger.error('PUT请求失败:', error);
        return throwError(() => error);
      })
    );
  }

  /**
   * DELETE请求
   * @param endpoint 端点路径
   * @param options 请求选项
   * @returns Observable<T>
   */
  delete<T>(endpoint: string, options?: HttpRequestOptions): Observable<T> {
    const url = this.buildUrl(endpoint, options?.useGateway);
    const headers = this.buildHeaders(options?.headers);

    return this.httpClient.delete<T>(url, {
      headers,
      withCredentials: options?.withCredentials,
      reportProgress: options?.reportProgress
    }).pipe(
      catchError(error => {
        logger.error('DELETE请求失败:', error);
        return throwError(() => error);
      })
    );
  }

  /**
   * PATCH请求
   * @param endpoint 端点路径
   * @param body 请求体
   * @param options 请求选项
   * @returns Observable<T>
   */
  patch<T>(endpoint: string, body: any, options?: HttpRequestOptions): Observable<T> {
    const url = this.buildUrl(endpoint, options?.useGateway);
    const headers = this.buildHeaders(options?.headers);

    return this.httpClient.patch<T>(url, body, {
      headers,
      withCredentials: options?.withCredentials,
      reportProgress: options?.reportProgress
    }).pipe(
      catchError(error => {
        logger.error('PATCH请求失败:', error);
        return throwError(() => error);
      })
    );
  }
}
