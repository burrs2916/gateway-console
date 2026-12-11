import { Injectable } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Observable } from 'rxjs';
import { AppConfigService } from '@core/config/app-config.service';
import { AuthService } from '@features/auth/services/auth.service';

export interface DashboardTrendPoint {
  ts: string;
  key: string;
  count: number;
}

export interface DashboardCountItem {
  key: string;
  count: number;
}

export interface DashboardOnlineRate {
  device_id: string;
  total: number;
  online: number;
  rate: number;
}

export interface DashboardSensorVolume {
  device_id: string;
  sensor_type: string;
  count: number;
}

export interface DashboardSummary {
  total_events: number;
  fault_events: number;
  total_sensors: number;
  avg_online_rate: number;
}

export interface DashboardStatsResponse {
  summary: DashboardSummary;
  trend: DashboardTrendPoint[];
  breakdown: DashboardCountItem[];
  fault_top: DashboardCountItem[];
  online_rate: DashboardOnlineRate[];
  sensor_volume: DashboardSensorVolume[];
}

export interface DashboardStatsRequest {
  from: string;
  to: string;
  step?: string;
  fault_limit?: number;
}

@Injectable({ providedIn: 'root' })
export class DashboardService {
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

  /** 查询仪表盘统计（日志聚合分析） */
  getDashboardStats(req: DashboardStatsRequest): Observable<DashboardStatsResponse> {
    return this.http.post<DashboardStatsResponse>(
      `${this.gatewayUrl}/api/history/dashboard/stats`,
      req,
      { headers: this.getHeaders() },
    );
  }
}
