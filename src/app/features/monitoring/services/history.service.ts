/**
 * 历史日志查询服务
 *
 * 封装 /api/history/* 接口调用，供 monitoring 页面组件使用。
 * 复用 DeviceService 的鉴权 header 模式。
 */

import { Injectable } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Observable } from 'rxjs';
import { AppConfigService } from '@core/config/app-config.service';
import { AuthService } from '@features/auth/services/auth.service';
import {
  SensorHistoryRequest,
  SensorHistoryResponse,
  OperationHistoryRequest,
  OperationHistoryResponse,
  EventHistoryRequest,
  EventHistoryResponse,
  SystemHistoryRequest,
  SystemHistoryResponse,
  ExportRequest,
} from '../models/history.model';

@Injectable({
  providedIn: 'root',
})
export class HistoryService {
  constructor(
    private http: HttpClient,
    private configService: AppConfigService,
    private authService: AuthService,
  ) {}

  private get gatewayUrl(): string {
    return this.configService.getGatewayUrl();
  }

  private getHeaders(): HttpHeaders {
    const tenantId = localStorage.getItem('tenant_id') || '';
    const accessToken = this.authService.getAccessToken() || '';
    return new HttpHeaders()
      .set('tenant-id', tenantId)
      .set('Authorization', `Bearer ${accessToken}`);
  }

  /** 查询传感器历史数据 */
  querySensorHistory(req: SensorHistoryRequest): Observable<SensorHistoryResponse> {
    return this.http.post<SensorHistoryResponse>(
      `${this.gatewayUrl}/api/history/sensors`,
      req,
      { headers: this.getHeaders() },
    );
  }

  /** 查询操作日志历史 */
  queryOperationHistory(req: OperationHistoryRequest): Observable<OperationHistoryResponse> {
    return this.http.post<OperationHistoryResponse>(
      `${this.gatewayUrl}/api/history/operations`,
      req,
      { headers: this.getHeaders() },
    );
  }

  /** 查询设备事件历史 */
  queryEventHistory(req: EventHistoryRequest): Observable<EventHistoryResponse> {
    return this.http.post<EventHistoryResponse>(
      `${this.gatewayUrl}/api/history/events`,
      req,
      { headers: this.getHeaders() },
    );
  }

  /** 导出 CSV（返回 Blob） */
  exportCsv(req: ExportRequest): Observable<Blob> {
    return this.http.post(`${this.gatewayUrl}/api/history/export`, req, {
      headers: this.getHeaders(),
      responseType: 'blob',
    });
  }

  /** 查询所有传感器最新值（实时概览） */
  getSensorLatest(): Observable<any> {
    return this.http.get(`${this.gatewayUrl}/api/history/sensors/latest`, {
      headers: this.getHeaders(),
    });
  }

  /** 查询系统事件历史 */
  getSystemHistory(req: SystemHistoryRequest): Observable<SystemHistoryResponse> {
    return this.http.post<SystemHistoryResponse>(
      `${this.gatewayUrl}/api/history/system`,
      req,
      { headers: this.getHeaders() },
    );
  }

  // ── 采集配置 CRUD ──

  /** 查询采集配置列表 */
  getCollectionConfigs(): Observable<any> {
    return this.http.get(`${this.gatewayUrl}/api/collection-config`, {
      headers: this.getHeaders(),
    });
  }

  /** 新增采集配置 */
  createCollectionConfig(config: any): Observable<any> {
    return this.http.post(`${this.gatewayUrl}/api/collection-config`, config, {
      headers: this.getHeaders(),
    });
  }

  /** 更新采集配置 */
  updateCollectionConfig(id: number, config: any): Observable<any> {
    return this.http.put(`${this.gatewayUrl}/api/collection-config/${id}`, config, {
      headers: this.getHeaders(),
    });
  }

  /** 删除采集配置 */
  deleteCollectionConfig(id: number): Observable<any> {
    return this.http.delete(`${this.gatewayUrl}/api/collection-config/${id}`, {
      headers: this.getHeaders(),
    });
  }

  /** 解析当前生效的采集配置 */
  resolveCollectionConfig(protocolCode: string, deviceId: string | null, sensorType: string | null): Observable<any> {
    let url = `${this.gatewayUrl}/api/collection-config/resolve?protocol_code=${encodeURIComponent(protocolCode)}`;
    if (deviceId) url += `&device_id=${encodeURIComponent(deviceId)}`;
    if (sensorType) url += `&sensor_type=${encodeURIComponent(sensorType)}`;
    return this.http.get<any>(url, { headers: this.getHeaders() });
  }
}
