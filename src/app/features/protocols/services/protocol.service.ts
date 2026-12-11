import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { AppConfigService } from '@core/config/app-config.service';
import { Protocol, ProtocolListData, ProtocolResponse } from '../models/protocol.model';

@Injectable({
  providedIn: 'root'
})
export class ProtocolService {
  constructor(
    private http: HttpClient,
    private configService: AppConfigService
  ) {}

  /**
   * 获取API基础URL
   */
  private get apiUrl(): string {
    return this.configService.getApiBaseUrl();
  }

  /**
   * 获取网关URL
   * @returns 网关URL
   */
  private get gatewayUrl(): string {
    return this.configService.getGatewayUrl();
  }

  /**
   * 获取协议列表
   * 注意：由于响应拦截器会提取data部分，现在后台返回的是直接数组格式
   */
  getProtocols(): Observable<Protocol[]> {
    return this.http.get<Protocol[]>(`${this.apiUrl}/admin-api/iot/protocol-instance/list`);
  }

  /**
   * 获取协议详情
   */
  getProtocolById(id: number): Observable<ProtocolResponse> {
    return this.http.get<ProtocolResponse>(`${this.apiUrl}/admin-api/protocols/${id}`);
  }

  /**
   * 创建协议
   */
  createProtocol(data: Protocol): Observable<ProtocolResponse> {
    return this.http.post<ProtocolResponse>(`${this.apiUrl}/admin-api/protocols`, data);
  }

  /**
   * 更新协议
   */
  updateProtocol(id: number, data: Protocol): Observable<ProtocolResponse> {
    return this.http.put<ProtocolResponse>(`${this.apiUrl}/admin-api/protocols/${id}`, data);
  }

  /**
   * 删除协议
   */
  deleteProtocol(id: number): Observable<ProtocolResponse> {
    return this.http.delete<ProtocolResponse>(`${this.apiUrl}/admin-api/protocols/${id}`);
  }

  /**
   * 启动协议
   * @param instanceCode 协议实例编码
   */
  startProtocol(instanceCode: string): Observable<any> {
    return this.http.post(`${this.gatewayUrl}/api/protocols/${instanceCode}/start`, {});
  }

  /**
   * 停止协议
   * @param instanceCode 协议实例编码
   */
  stopProtocol(instanceCode: string): Observable<any> {
    return this.http.post(`${this.gatewayUrl}/api/protocols/${instanceCode}/stop`, {});
  }
}
