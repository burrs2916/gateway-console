import { Injectable } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Observable } from 'rxjs';
import { AppConfigService } from '@core/config/app-config.service';
import { AuthService } from '@features/auth/services/auth.service';
import {
  Device,
  DeviceListResponse,
  DeviceDetailResponse,
  DeviceStatsResponse,
  DeleteDeviceResponse,
  SetOfflineResponse
} from '../models/device.model';

@Injectable({
  providedIn: 'root'
})
export class DeviceService {
  constructor(
    private http: HttpClient,
    private configService: AppConfigService,
    private authService: AuthService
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

  getAllDevices(): Observable<DeviceListResponse> {
    return this.http.get<DeviceListResponse>(`${this.gatewayUrl}/api/devices`, {
      headers: this.getHeaders()
    });
  }

  getOnlineDevices(): Observable<DeviceListResponse> {
    return this.http.get<DeviceListResponse>(`${this.gatewayUrl}/api/devices/online`, {
      headers: this.getHeaders()
    });
  }

  getDeviceStats(): Observable<DeviceStatsResponse> {
    return this.http.get<DeviceStatsResponse>(`${this.gatewayUrl}/api/devices/stats`, {
      headers: this.getHeaders()
    });
  }

  getDeviceById(deviceId: string): Observable<DeviceDetailResponse> {
    return this.http.get<DeviceDetailResponse>(`${this.gatewayUrl}/api/devices/${deviceId}`, {
      headers: this.getHeaders()
    });
  }

  deleteDevice(deviceId: string): Observable<DeleteDeviceResponse> {
    return this.http.delete<DeleteDeviceResponse>(`${this.gatewayUrl}/api/devices/${deviceId}`, {
      headers: this.getHeaders()
    });
  }

  setDeviceOffline(deviceId: string): Observable<SetOfflineResponse> {
    return this.http.post<SetOfflineResponse>(`${this.gatewayUrl}/api/devices/${deviceId}/offline`, {}, {
      headers: this.getHeaders()
    });
  }

  /**
   * 2026-06-15：调用 edge-conductor 统一命令入口（/api/devices/:id/command）
   * 由后端 cmd hex 字符串（如 "060f"）与 params 对象分派到具体协议命令。
   */
  postDeviceCommand(
    deviceId: string,
    command: string,
    params: Record<string, unknown> = {}
  ): Observable<{ code: number; msg: string; data?: unknown }> {
    return this.http.post<{ code: number; msg: string; data?: unknown }>(
      `${this.gatewayUrl}/api/devices/${deviceId}/command`,
      { command, params },
      { headers: this.getHeaders() }
    );
  }

  /**
   * 拉取传感器的完整阈值设置（协议 0x060e → 后端解析后回填）
   */
  fetchSensorSettings(deviceId: string): Observable<{ code: number; msg: string; data?: unknown }> {
    return this.postDeviceCommand(deviceId, '060e');
  }

  /**
   * 添加/修改传感器（0x060f）
   */
  upsertSensor(
    deviceId: string,
    payload: {
      sensor_type: number;
      sensor_id: number;
      sensor_alias: string;
      min_range: number;
      max_range: number;
      alarm_low: number;
      alarm_high: number;
      calibration_zero: number;
    }
  ): Observable<{ code: number; msg: string; data?: unknown }> {
    return this.postDeviceCommand(deviceId, '060f', payload);
  }
}
