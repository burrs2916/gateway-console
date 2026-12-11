import { Component, OnInit, OnDestroy, ChangeDetectionStrategy, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ButtonModule } from 'primeng/button';
import { ProgressSpinnerModule } from 'primeng/progressspinner';
import { Subject, interval, of } from 'rxjs';
import { takeUntil, switchMap, catchError } from 'rxjs/operators';
import { MessageHandlerService } from '@core/handlers/message-handler.service';
import { DeviceService } from '@features/devices/services/device.service';
import { Device } from '@features/devices/models/device.model';
import { DashboardService, DashboardStatsResponse, DashboardSummary } from './services/dashboard.service';
import { EChartComponent } from './components/echart/echart.component';
import type { EChartsOption } from 'echarts';

/** 事件类型中文名 */
const EVENT_TYPE_LABELS: Record<string, string> = {
  online: '上线', reconnect: '重连', offline: '离线', status_change: '状态变化',
  alarm_trigger: '报警触发', alarm_clear: '报警清除', config_change: '配置变更', fault: '故障',
};

const EVENT_TYPE_COLORS: Record<string, string> = {
  online: '#10b981', reconnect: '#34d399', offline: '#f59e0b', status_change: '#3b82f6',
  alarm_trigger: '#ef4444', alarm_clear: '#22c55e', config_change: '#8b5cf6', fault: '#dc2626',
};

/** 概览卡片配置 */
interface SummaryCard {
  label: string;
  value: string;
  icon: string;
  color: string;
}

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [CommonModule, ButtonModule, ProgressSpinnerModule, EChartComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="dashboard-page">
      <!-- 顶部：时间范围 + 刷新 -->
      <div class="page-header">
        <div class="header-left">
          <h2><i class="pi pi-th-large"></i> 仪表盘</h2>
          <p class="header-sub">设备运行状态与日志数据分析</p>
        </div>
        <div class="header-right">
          <div class="range-group">
            <button type="button" class="range-btn"
                    *ngFor="let r of ranges"
                    [class.active]="activeRange === r.key"
                    (click)="selectRange(r.key)">{{ r.label }}</button>
          </div>
          <span class="update-time" *ngIf="lastUpdated">
            更新于 {{ lastUpdated | date:'yyyy/MM/dd HH:mm:ss' }}
          </span>
          <span class="auto-refresh-badge" *ngIf="autoRefreshEnabled">
            <i class="pi pi-sync" [class.spinning]="loading"></i> 自动刷新
          </span>
          <p-button label="刷新" icon="pi pi-refresh" [loading]="loading"
                    (onClick)="loadAll()" />
        </div>
      </div>

      <!-- 加载中 -->
      <div class="loading-box" *ngIf="loading && !stats">
        <p-progressSpinner styleClass="w-4rem h-4rem" strokeWidth="3" />
        <p>正在加载仪表盘数据...</p>
      </div>

      <!-- 错误 -->
      <div class="error-box" *ngIf="error">
        <i class="pi pi-exclamation-triangle"></i>
        <span>{{ error }}</span>
        <p-button label="重试" icon="pi pi-refresh" severity="danger" size="small"
                  (onClick)="loadAll()" />
      </div>

      <!-- 内容 -->
      <ng-container *ngIf="stats">
        <!-- 概览指标卡片 -->
        <div class="summary-grid">
          <div class="summary-card" *ngFor="let card of summaryCards">
            <div class="summary-icon" [style.background]="card.color + '15'" [style.color]="card.color">
              <i class="pi" [class]="card.icon"></i>
            </div>
            <div class="summary-body">
              <span class="summary-value">{{ card.value }}</span>
              <span class="summary-label">{{ card.label }}</span>
            </div>
          </div>
        </div>

        <div class="section-title"><i class="pi pi-chart-line"></i> 日志数据分析（{{ rangeLabel }}）</div>

        <div class="chart-grid">
          <!-- 事件趋势 -->
          <div class="chart-card chart-wide">
            <div class="chart-card-title">事件趋势（按 {{ stepLabel }} 统计）</div>
            <app-echart [option]="trendOption" height="260px"></app-echart>
          </div>

          <!-- 事件类型分布 -->
          <div class="chart-card">
            <div class="chart-card-title">事件类型分布</div>
            <app-echart [option]="breakdownOption" height="260px"></app-echart>
          </div>

          <!-- 故障 Top 设备 -->
          <div class="chart-card">
            <div class="chart-card-title">故障 Top 设备</div>
            <app-echart [option]="faultTopOption" height="260px"></app-echart>
          </div>

          <!-- 设备在线率 -->
          <div class="chart-card chart-wide">
            <div class="chart-card-title">设备在线率（采样占比）</div>
            <app-echart [option]="onlineRateOption" height="260px"></app-echart>
          </div>

          <!-- 采样量统计 -->
          <div class="chart-card chart-wide">
            <div class="chart-card-title">传感器采样量 Top</div>
            <app-echart [option]="volumeOption" height="260px"></app-echart>
          </div>
        </div>
      </ng-container>
    </div>
  `,
  styles: [`
    .dashboard-page { padding: 1.5rem; }

    .page-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 1.5rem; flex-wrap: wrap; gap: 0.75rem; }
    .header-left h2 { margin: 0 0 0.25rem 0; font-size: 1.5rem; color: var(--primary-color, #1e3f66); display: flex; align-items: center; gap: 0.5rem; }
    .header-sub { margin: 0; font-size: 0.875rem; color: var(--text-secondary-color, #6b7280); }
    .header-right { display: flex; align-items: center; gap: 0.75rem; flex-wrap: wrap; }
    .update-time { font-size: 0.8rem; color: var(--text-muted-color, #9ca3af); }
    .auto-refresh-badge { display: inline-flex; align-items: center; gap: 0.3rem; font-size: 0.8rem; color: var(--primary-color, #1e3f66); background: var(--primary-color, #1e3f66)11; padding: 0.2rem 0.5rem; border-radius: 0.3rem; }
    .auto-refresh-badge .spinning { animation: spin 1s linear infinite; }
    @keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }

    .range-group { display: flex; gap: 0.25rem; background: var(--surface-hover, #f3f4f6); border-radius: 0.5rem; padding: 0.2rem; }
    .range-btn { border: none; background: transparent; padding: 0.4rem 0.9rem; border-radius: 0.4rem; font-size: 0.85rem; color: var(--text-secondary-color, #6b7280); cursor: pointer; transition: all 0.15s; }
    .range-btn.active { background: var(--primary-color, #1e3f66); color: #fff; font-weight: 600; }

    .loading-box, .error-box { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 0.75rem; padding: 3rem; color: var(--text-secondary-color, #6b7280); }
    .error-box { color: var(--danger-color, #ef4444); }

    /* ── 概览指标卡片 ── */
    .summary-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 1rem; margin-bottom: 1.5rem; }
    .summary-card { display: flex; align-items: center; gap: 0.875rem; background: var(--surface-card, #fff); border: 1px solid var(--border-color, #e5e7eb); border-radius: 0.75rem; padding: 1rem 1.25rem; }
    .summary-icon { display: flex; align-items: center; justify-content: center; width: 2.75rem; height: 2.75rem; border-radius: 0.625rem; font-size: 1.25rem; flex-shrink: 0; }
    .summary-body { display: flex; flex-direction: column; gap: 0.15rem; min-width: 0; }
    .summary-value { font-size: 1.5rem; font-weight: 700; color: var(--text-color, #1f2937); line-height: 1.2; }
    .summary-label { font-size: 0.8rem; color: var(--text-secondary-color, #6b7280); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }

    .section-title { display: flex; align-items: center; gap: 0.5rem; font-size: 1rem; font-weight: 600; color: var(--text-color, #1f2937); margin-bottom: 1rem; }

    .chart-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 1rem; }
    .chart-card { background: var(--surface-card, #fff); border: 1px solid var(--border-color, #e5e7eb); border-radius: 0.75rem; padding: 1rem; }
    .chart-wide { grid-column: 1 / -1; }
    .chart-card-title { font-size: 0.9rem; font-weight: 600; color: var(--text-color, #1f2937); margin-bottom: 0.75rem; }

    @media (max-width: 1100px) {
      .summary-grid { grid-template-columns: repeat(2, 1fr); }
    }
    @media (max-width: 900px) {
      .chart-grid { grid-template-columns: 1fr; }
      .summary-grid { grid-template-columns: repeat(2, 1fr); }
    }
    @media (max-width: 500px) {
      .summary-grid { grid-template-columns: 1fr; }
    }
  `]
})
export class DashboardComponent implements OnInit, OnDestroy {
  private destroy$ = new Subject<void>();

  /** 设备注册表：device_id -> Device（用于图表中显示设备名称和层级） */
  private deviceInfoMap = new Map<string, Device>();
  private devicesLoaded = false;

  loading = false;
  error: string | null = null;
  stats: DashboardStatsResponse | null = null;
  lastUpdated: Date | null = null;
  autoRefreshEnabled = true;

  /** 概览卡片数据 */
  summaryCards: SummaryCard[] = [];

  ranges = [
    { key: '24h', label: '24小时' },
    { key: '7d', label: '7天' },
    { key: '30d', label: '30天' },
  ];
  activeRange = '24h';
  rangeLabel = '近24小时';
  stepLabel = '小时';

  trendOption: EChartsOption | null = null;
  breakdownOption: EChartsOption | null = null;
  faultTopOption: EChartsOption | null = null;
  onlineRateOption: EChartsOption | null = null;
  volumeOption: EChartsOption | null = null;

  constructor(
    private dashboardService: DashboardService,
    private deviceService: DeviceService,
    private messageHandler: MessageHandlerService,
    private cdr: ChangeDetectorRef,
  ) {}

  ngOnInit(): void {
    this.loadDevices();
    this.loadAll();
    // 启动自动轮询（30 秒间隔）
    interval(30000).pipe(
      takeUntil(this.destroy$),
      switchMap(() => {
        if (!this.autoRefreshEnabled) return of(null);
        // 静默刷新：不显示 loading 状态，保留上次数据直到新数据到达
        return this.fetchStats().pipe(
          catchError(() => of(null))
        );
      }),
    ).subscribe(res => {
      if (res) {
        this.stats = res;
        this.lastUpdated = new Date();
        this.buildSummaryCards(res.summary);
        const step = this.activeRange === '24h' ? '1h' : '1d';
        this.buildCharts(res, step);
        this.cdr.markForCheck();
      }
    });

    // 每 5 分钟静默刷新设备信息
    interval(300000).pipe(
      takeUntil(this.destroy$),
      switchMap(() => this.deviceService.getAllDevices().pipe(catchError(() => of(null)))),
    ).subscribe(response => {
      if (response?.devices) {
        this.deviceInfoMap.clear();
        for (const d of response.devices) {
          this.deviceInfoMap.set(d.device_id, d);
        }
        this.devicesLoaded = true;
        // 设备信息更新后重建图表（如果已有数据）
        if (this.stats) {
          const step = this.activeRange === '24h' ? '1h' : '1d';
          this.buildCharts(this.stats, step);
          this.cdr.markForCheck();
        }
      }
    });
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  selectRange(key: string): void {
    this.activeRange = key;
    this.rangeLabel = key === '24h' ? '近24小时' : key === '7d' ? '近7天' : '近30天';
    this.stepLabel = key === '24h' ? '小时' : '天';
    this.loadAll();
  }

  loadAll(): void {
    this.loading = true;
    this.error = null;
    this.fetchStats().subscribe({
      next: (res) => {
        this.stats = res;
        this.lastUpdated = new Date();
        this.buildSummaryCards(res.summary);
        const step = this.activeRange === '24h' ? '1h' : '1d';
        this.buildCharts(res, step);
        this.loading = false;
        this.cdr.markForCheck();
      },
      error: () => {
        this.loading = false;
        this.error = '加载日志分析数据失败，请检查后端服务';
        this.messageHandler.showError('加载仪表盘数据失败');
        this.cdr.markForCheck();
      },
    });
  }

  private fetchStats() {
    const now = new Date();
    const from = new Date(now.getTime() - this.rangeMs());
    const step = this.activeRange === '24h' ? '1h' : '1d';
    const faultLimit = this.activeRange === '24h' ? 10 : 15;

    return this.dashboardService.getDashboardStats({
      from: from.toISOString(),
      to: now.toISOString(),
      step,
      fault_limit: faultLimit,
    });
  }

  private loadDevices(): void {
    this.deviceService.getAllDevices().pipe(takeUntil(this.destroy$)).subscribe({
      next: (response) => {
        const devices = response?.devices || [];
        this.deviceInfoMap.clear();
        for (const d of devices) {
          this.deviceInfoMap.set(d.device_id, d);
        }
        this.devicesLoaded = true;
        if (this.stats) {
          const step = this.activeRange === '24h' ? '1h' : '1d';
          this.buildCharts(this.stats, step);
          this.cdr.markForCheck();
        }
      },
      error: () => { /* 设备信息加载失败不影响统计图表，仅显示原始ID */ },
    });
  }

  /** 设备自身名称（含类型回退） */
  private deviceName(device: Device | undefined): string {
    if (!device) return '';
    return device.product_name || device.category_name || device.device_type?.toString() || '';
  }

  /**
   * 解析设备完整层级信息：
   * - 传感器: "传感器名(编号) ← 分控器名 ← 集控器名"
   * - 分控器: "分控器名(编号) ← 集控器名"
   * - 集控器: "集控器名(编号)"
   * 找不到时回退为原始 device_id
   */
  resolveDeviceLabel(deviceId: string): string {
    if (!deviceId) return '-';
    const device = this.deviceInfoMap.get(deviceId);
    if (!device) return deviceId;
    const self = `${this.deviceName(device) || '未知设备'}(${deviceId})`;
    const parent = device.parent_device_id ? this.deviceInfoMap.get(device.parent_device_id) : undefined;
    if (!parent) return self;
    const parentLabel = `${this.deviceName(parent) || '未知分控器'}(${parent.device_id})`;
    const grand = parent.parent_device_id ? this.deviceInfoMap.get(parent.parent_device_id) : undefined;
    if (!grand) return `${self} ← ${parentLabel}`;
    const grandLabel = `${this.deviceName(grand) || '未知集控器'}(${grand.device_id})`;
    return `${self} ← ${parentLabel} ← ${grandLabel}`;
  }

  /** 构建概览指标卡片 */
  private buildSummaryCards(summary: DashboardSummary): void {
    this.summaryCards = [
      {
        label: '事件总数',
        value: summary.total_events.toLocaleString(),
        icon: 'pi-chart-bar',
        color: '#3b82f6',
      },
      {
        label: '故障事件',
        value: summary.fault_events.toLocaleString(),
        icon: 'pi-exclamation-triangle',
        color: '#ef4444',
      },
      {
        label: '活跃传感器',
        value: summary.total_sensors.toLocaleString(),
        icon: 'pi-microchip',
        color: '#10b981',
      },
      {
        label: '平均在线率',
        value: `${(summary.avg_online_rate * 100).toFixed(1)}%`,
        icon: 'pi-signal',
        color: '#8b5cf6',
      },
    ];
  }

  private rangeMs(): number {
    switch (this.activeRange) {
      case '7d': return 7 * 86400000;
      case '30d': return 30 * 86400000;
      default: return 24 * 3600000;
    }
  }

  private fmtTime(ts: string): string {
    const d = new Date(ts);
    const pad = (n: number) => String(n).padStart(2, '0');
    return this.activeRange === '24h'
      ? `${pad(d.getHours())}:${pad(d.getMinutes())}`
      : `${d.getMonth() + 1}/${d.getDate()}`;
  }

  private buildCharts(res: DashboardStatsResponse, step: string): void {
    // ── 事件趋势（按事件类型分组的堆叠柱状图）──
    const trendMap = new Map<string, Map<string, number>>();
    const typeSet = new Set<string>();
    for (const p of res.trend) {
      if (!trendMap.has(p.ts)) trendMap.set(p.ts, new Map());
      trendMap.get(p.ts)!.set(p.key, p.count);
      typeSet.add(p.key);
    }
    const times = Array.from(trendMap.keys()).sort();
    const typeOrder = ['alarm_trigger', 'fault', 'offline', 'online', 'status_change', 'alarm_clear', 'config_change'];
    const types = typeOrder.filter(t => typeSet.has(t));
    const series = types.map(t => ({
      name: EVENT_TYPE_LABELS[t] || t,
      type: 'bar' as const,
      stack: 'total',
      barMaxWidth: 28,
      itemStyle: { color: EVENT_TYPE_COLORS[t] || '#64748b' },
      data: times.map(ts => trendMap.get(ts)?.get(t) ?? 0),
    }));
    this.trendOption = {
      tooltip: { trigger: 'axis', confine: true },
      legend: { bottom: 0, textStyle: { fontSize: 11 } },
      grid: { left: 40, right: 16, top: 20, bottom: 40 },
      xAxis: { type: 'category', data: times.map(t => this.fmtTime(t)), axisLabel: { fontSize: 10 } },
      yAxis: { type: 'value', minInterval: 1, axisLabel: { fontSize: 10 } },
      series,
    };

    // ── 事件类型分布（环形图）──
    const order = ['alarm_trigger', 'fault', 'offline', 'online', 'status_change', 'alarm_clear', 'config_change'];
    const sorted = [...res.breakdown].sort((a, b) => {
      const ia = order.indexOf(a.key), ib = order.indexOf(b.key);
      return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
    });
    this.breakdownOption = {
      tooltip: { trigger: 'item', confine: true },
      legend: { bottom: 0, type: 'scroll', textStyle: { fontSize: 11 } },
      series: [{
        type: 'pie',
        radius: ['42%', '68%'],
        center: ['50%', '45%'],
        avoidLabelOverlap: true,
        itemStyle: { borderRadius: 4, borderColor: '#fff', borderWidth: 1 },
        label: { show: true, formatter: '{b}\n{c}', fontSize: 10 },
        data: sorted.map(i => ({
          name: EVENT_TYPE_LABELS[i.key] || i.key,
          value: i.count,
          itemStyle: { color: EVENT_TYPE_COLORS[i.key] || '#64748b' },
        })),
      }],
    };

    // ── 故障 Top 设备（横向条形图，使用接口返回的 fault_limit）──
    const faultTop = [...res.fault_top].reverse();
    const faultLabels = faultTop.map(i => this.resolveDeviceLabel(i.key));
    this.faultTopOption = {
      tooltip: {
        trigger: 'axis', confine: true, axisPointer: { type: 'shadow' },
        formatter: (params: any) => {
          const p = params?.[0];
          if (!p) return '';
          const item = faultTop[p.dataIndex];
          return `${this.resolveDeviceLabel(item.key)}<br/>故障次数: ${item.count}`;
        },
      },
      grid: { left: 200, right: 40, top: 10, bottom: 24 },
      xAxis: { type: 'value', minInterval: 1, axisLabel: { fontSize: 10 } },
      yAxis: {
        type: 'category',
        data: faultLabels.map(l => this.shorten(l)),
        axisLabel: { fontSize: 10, width: 190, overflow: 'truncate' },
      },
      series: [{
        type: 'bar',
        data: faultTop.map(i => i.count),
        barMaxWidth: 18,
        itemStyle: { color: '#ef4444', borderRadius: [0, 4, 4, 0] },
        label: { show: true, position: 'right', fontSize: 10 },
      }],
    };

    // ── 设备在线率（条形图）──
    const rates = [...res.online_rate].sort((a, b) => a.rate - b.rate).slice(0, 12).reverse();
    const rateLabels = rates.map(i => this.resolveDeviceLabel(i.device_id));
    this.onlineRateOption = {
      tooltip: {
        trigger: 'axis', confine: true, axisPointer: { type: 'shadow' },
        formatter: (params: any) => {
          const p = params?.[0];
          if (!p) return '';
          const item = rates[p.dataIndex];
          return `${this.resolveDeviceLabel(item.device_id)}<br/>在线率: ${(item.rate * 100).toFixed(1)}%<br/>在线时长: ${this.formatDuration(item.online)} / ${this.formatDuration(item.total)}`;
        },
      },
      grid: { left: 200, right: 50, top: 10, bottom: 24 },
      xAxis: { type: 'value', min: 0, max: 100, axisLabel: { fontSize: 10, formatter: '{value}%' } },
      yAxis: {
        type: 'category',
        data: rateLabels.map(l => this.shorten(l)),
        axisLabel: { fontSize: 10, width: 190, overflow: 'truncate' },
      },
      series: [{
        type: 'bar',
        data: rates.map(i => +(i.rate * 100).toFixed(1)),
        barMaxWidth: 16,
        itemStyle: {
          color: (params: any) => {
            const v = params.value;
            if (v >= 90) return '#10b981';
            if (v >= 60) return '#f59e0b';
            return '#ef4444';
          },
          borderRadius: [0, 4, 4, 0],
        },
        label: { show: true, position: 'right', fontSize: 10, formatter: '{c}%' },
      }],
    };

    // ── 传感器采样量 Top（横向条形图）──
    const volumes = [...res.sensor_volume].slice(0, 12).reverse();
    const volumeLabels = volumes.map(i => this.resolveDeviceLabel(i.device_id));
    this.volumeOption = {
      tooltip: {
        trigger: 'axis', confine: true, axisPointer: { type: 'shadow' },
        formatter: (params: any) => {
          const p = params?.[0];
          if (!p) return '';
          const item = volumes[p.dataIndex];
          return `${this.resolveDeviceLabel(item.device_id)}<br/>类型: ${item.sensor_type}<br/>采样数: ${item.count}`;
        },
      },
      grid: { left: 200, right: 40, top: 10, bottom: 24 },
      xAxis: { type: 'value', minInterval: 1, axisLabel: { fontSize: 10 } },
      yAxis: {
        type: 'category',
        data: volumeLabels.map(l => this.shorten(l)),
        axisLabel: { fontSize: 10, width: 190, overflow: 'truncate' },
      },
      series: [{
        type: 'bar',
        data: volumes.map(i => i.count),
        barMaxWidth: 16,
        itemStyle: { color: '#3b82f6', borderRadius: [0, 4, 4, 0] },
        label: { show: true, position: 'right', fontSize: 10 },
      }],
    };
  }

  /** 截断过长的标签 */
  private shorten(label: string): string {
    if (label.length <= 26) return label;
    return label.slice(0, 23) + '…';
  }

  /** 秒数格式化为可读时长（在线率 total/online 字段语义为窗口秒数/在线秒数） */
  private formatDuration(secs: number): string {
    if (secs >= 3600) return `${(secs / 3600).toFixed(1)}h`;
    if (secs >= 60) return `${Math.round(secs / 60)}m`;
    return `${Math.round(secs)}s`;
  }

}