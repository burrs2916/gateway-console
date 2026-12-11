/**
 * 产品元数据服务
 *
 * 加载并缓存后端 /api/devices/metadata/products 接口返回的产品列表。
 * 用于将 product_code 解析为产品中文名（前端兜底，避免后端没接产品库时显示原始数字）。
 */

import { logger } from '../../../core/services/logger.service';
import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Observable, of, shareReplay, tap, map, catchError } from 'rxjs';
import { AppConfigService } from '@core/config/app-config.service';
import { AuthService } from '@features/auth/services/auth.service';

export interface ProductMeta {
  productCode: number;
  name: string;
  kind: string;
  unit: string | null;
  defaultMin: number | null;
  defaultMax: number | null;
  alarmBits: number;
  pulseOnAlarm: boolean;
}

export interface ProductMetadataResponse {
  code: number;
  data: ProductMeta[] | null;
  msg: string;
}

@Injectable({
  providedIn: 'root',
})
export class ProductMetadataService {
  private http = inject(HttpClient);
  private configService = inject(AppConfigService);
  private authService = inject(AuthService);

  private cache$: Observable<Map<number, ProductMeta>> | null = null;

  /**
   * 加载产品元数据（带缓存）
   * 返回 Map<productCode, ProductMeta>
   */
  loadAll(): Observable<Map<number, ProductMeta>> {
    if (this.cache$) {
      return this.cache$;
    }

    const url = `${this.configService.getGatewayUrl()}/api/devices/metadata/products`;

    this.cache$ = this.http
      .get<ProductMetadataResponse>(url, { headers: this.buildHeaders() })
      .pipe(
        map((resp) => {
          const map = new Map<number, ProductMeta>();
          if (resp?.code === 0 && Array.isArray(resp.data)) {
            for (const raw of resp.data) {
              if (!raw) continue;
              // 后端字段为 snake_case（product_code），与前端 camelCase ProductMeta 不一致
              // 这里做一次字段归一化，避免依赖全局 camelCase 转换配置
              const p: ProductMeta = {
                productCode: (raw as any).productCode ?? (raw as any).product_code,
                name: (raw as any).name,
                kind: (raw as any).kind,
                unit: (raw as any).unit ?? null,
                defaultMin: (raw as any).defaultMin ?? (raw as any).default_min ?? null,
                defaultMax: (raw as any).defaultMax ?? (raw as any).default_max ?? null,
                alarmBits: (raw as any).alarmBits ?? (raw as any).alarm_bits ?? 0,
                pulseOnAlarm: (raw as any).pulseOnAlarm ?? (raw as any).pulse_on_alarm ?? false,
              };
              if (typeof p.productCode === 'number') {
                map.set(p.productCode, p);
              }
            }
          }
          return map;
        }),
        catchError((err) => {
          logger.warn('[ProductMetadata] 加载失败, 使用本地兜底映射:', err);
          return of(this.getFallbackMap());
        }),
        shareReplay({ bufferSize: 1, refCount: false }),
      );

    return this.cache$;
  }

  /**
   * 强制刷新缓存
   */
  refresh(): Observable<Map<number, ProductMeta>> {
    this.cache$ = null;
    return this.loadAll();
  }

  /**
   * 获取产品名（兜底映射）
   */
  getProductName(code: number | null | undefined, fallback?: string): string {
    if (code == null) return fallback || '-';
    const local = this.getFallbackMap().get(code);
    if (local) return local.name;
    return fallback || `未知产品(${code})`;
  }

  /**
   * 获取分类中文名（main_controller / sub_controller / sensor）
   */
  getCategoryName(category: string | null | undefined, productCode?: number): string {
    if (productCode != null) {
      const local = this.getFallbackMap().get(productCode);
      if (local) return local.name;
    }
    switch (category) {
      case 'main_controller': return '集控器';
      case 'sub_controller': return '分控器';
      case 'sensor':         return '传感器';
      case 'collector':      return '采集器';
      default:                return category || '设备';
    }
  }

  /**
   * 同步从缓存取（不发起网络请求）。如果还没加载过返回 null。
   */
  getCachedMap(): Map<number, ProductMeta> | null {
    // shareReplay + refCount:false 可以让多个订阅者共用，但需通过订阅获取值
    // 这里简单返回 null，让调用方走异步路径
    return null;
  }

  private buildHeaders(): HttpHeaders {
    const token = this.authService.getAccessToken() || '';
    const tenantId = (typeof localStorage !== 'undefined' && localStorage.getItem('tenant_id')) || '';
    let headers = new HttpHeaders({ 'Content-Type': 'application/json' });
    if (token) headers = headers.set('Authorization', `Bearer ${token}`);
    if (tenantId) headers = headers.set('tenant-id', tenantId);
    return headers;
  }

  /**
   * 本地兜底映射（与 edge-conductor/core/src/protocol/device/metadata.rs 中的 PRODUCT_METADATA 保持一致）
   * 即使后端 metadata 接口不可用，前端也能正确显示产品名
   */
  private getFallbackMap(): Map<number, ProductMeta> {
    return new Map<number, ProductMeta>([
      [18,    { productCode: 18,    name: '喷雾降尘分站',     kind: 'MainController', unit: null,   defaultMin: null, defaultMax: null, alarmBits: 0, pulseOnAlarm: false }],
      [18001, { productCode: 18001, name: '喷雾分控器',       kind: 'SubController',  unit: null,   defaultMin: null, defaultMax: null, alarmBits: 0, pulseOnAlarm: false }],
      [18002, { productCode: 18002, name: '无线信号采集器',   kind: 'SubController',  unit: null,   defaultMin: null, defaultMax: null, alarmBits: 0, pulseOnAlarm: false }],
      [18003, { productCode: 18003, name: '有线信号采集器',   kind: 'SubController',  unit: null,   defaultMin: null, defaultMax: null, alarmBits: 0, pulseOnAlarm: false }],
      [18010, { productCode: 18010, name: '风速传感器',       kind: 'NumericSensor',  unit: 'm/s',  defaultMin: 0,    defaultMax: 30,   alarmBits: 0, pulseOnAlarm: false }],
      [18011, { productCode: 18011, name: '风压传感器',       kind: 'NumericSensor',  unit: 'Pa',   defaultMin: 0,    defaultMax: 5000, alarmBits: 0, pulseOnAlarm: false }],
      [18012, { productCode: 18012, name: 'CH4传感器',        kind: 'NumericSensor',  unit: '%',    defaultMin: 0,    defaultMax: 5,    alarmBits: 0, pulseOnAlarm: false }],
      [18013, { productCode: 18013, name: 'CO传感器',         kind: 'NumericSensor',  unit: 'ppm',  defaultMin: 0,    defaultMax: 500,  alarmBits: 0, pulseOnAlarm: false }],
      [18014, { productCode: 18014, name: '温度传感器',       kind: 'NumericSensor',  unit: '℃',   defaultMin: -20,  defaultMax: 80,   alarmBits: 0, pulseOnAlarm: false }],
      [18015, { productCode: 18015, name: '粉尘传感器',       kind: 'NumericSensor',  unit: 'mg/m³',defaultMin: 0,    defaultMax: 1000, alarmBits: 0, pulseOnAlarm: false }],
      [18020, { productCode: 18020, name: '割煤机位置传感器', kind: 'AlarmSensor',    unit: null,   defaultMin: null, defaultMax: null, alarmBits: 1, pulseOnAlarm: true  }],
      [18021, { productCode: 18021, name: '移架传感器',       kind: 'AlarmSensor',    unit: null,   defaultMin: null, defaultMax: null, alarmBits: 1, pulseOnAlarm: true  }],
      [18022, { productCode: 18022, name: '落架传感器',       kind: 'AlarmSensor',    unit: null,   defaultMin: null, defaultMax: null, alarmBits: 1, pulseOnAlarm: true  }],
      [18023, { productCode: 18023, name: '放顶煤传感器',     kind: 'AlarmSensor',    unit: null,   defaultMin: null, defaultMax: null, alarmBits: 1, pulseOnAlarm: true  }],
      [18024, { productCode: 18024, name: '烟雾传感器',       kind: 'AlarmSensor',    unit: null,   defaultMin: null, defaultMax: null, alarmBits: 1, pulseOnAlarm: true  }],
      [18025, { productCode: 18025, name: '温度报警传感器',   kind: 'AlarmSensor',    unit: null,   defaultMin: null, defaultMax: null, alarmBits: 3, pulseOnAlarm: true  }],
      [18026, { productCode: 18026, name: '红外传感器',       kind: 'InfraredSensor', unit: null,   defaultMin: null, defaultMax: null, alarmBits: 3, pulseOnAlarm: false }],
      [18027, { productCode: 18027, name: '触控传感器',       kind: 'TouchSensor',    unit: null,   defaultMin: null, defaultMax: null, alarmBits: 3, pulseOnAlarm: true  }],
      [18028, { productCode: 18028, name: '振动传感器',       kind: 'AlarmSensor',    unit: null,   defaultMin: null, defaultMax: null, alarmBits: 1, pulseOnAlarm: true  }],
      [18029, { productCode: 18029, name: '粉尘报警传感器',   kind: 'AlarmSensor',    unit: null,   defaultMin: null, defaultMax: null, alarmBits: 1, pulseOnAlarm: true  }],
      [18030, { productCode: 18030, name: 'CO报警传感器',     kind: 'AlarmSensor',    unit: null,   defaultMin: null, defaultMax: null, alarmBits: 1, pulseOnAlarm: true  }],
      [18031, { productCode: 18031, name: '火焰传感器',       kind: 'AlarmSensor',    unit: null,   defaultMin: null, defaultMax: null, alarmBits: 1, pulseOnAlarm: true  }],
      [18040, { productCode: 18040, name: '流量计',           kind: 'FlowMeter',      unit: 'L/min',defaultMin: 0,    defaultMax: 200,  alarmBits: 0, pulseOnAlarm: false }],
      [18041, { productCode: 18041, name: '压力泵',           kind: 'Pump',           unit: null,   defaultMin: null, defaultMax: null, alarmBits: 0, pulseOnAlarm: false }],
    ]);
  }
}
