import { Component, ElementRef, Input, OnChanges, OnDestroy, OnInit, SimpleChanges, ViewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import * as echarts from 'echarts/core';
import { LineChart, BarChart } from 'echarts/charts';
import {
  GridComponent,
  TooltipComponent,
  LegendComponent,
  DataZoomComponent,
  MarkLineComponent,
  MarkAreaComponent,
  TitleComponent,
} from 'echarts/components';
import { CanvasRenderer } from 'echarts/renderers';
import type { EChartsOption } from 'echarts';
import { SensorPoint } from '../../models/history.model';

echarts.use([
  LineChart, BarChart,
  GridComponent, TooltipComponent, LegendComponent,
  DataZoomComponent, MarkLineComponent, MarkAreaComponent, TitleComponent,
  CanvasRenderer,
]);

interface DeviceStat {
  deviceId: string;
  sensorType: string;
  color: string;
  unit: string;
  latest: number | null;
  min: number | null;
  max: number | null;
  avg: number | null;
  total: number;
  latestTime: string;
  earliestTime: string;
}

/** 多设备系列颜色调色板（工业风格高对比度） */
const PALETTE = [
  '#1e3f66', '#f59e0b', '#10b981', '#ef4444', '#3b82f6',
  '#8b5cf6', '#ec4899', '#14b8a6', '#f97316', '#06b6d4',
  '#84cc16', '#e11d48', '#0ea5e9', '#d946ef', '#22c55e',
];

/**
 * 传感器历史趋势多系列图表组件
 * - 按 device_id 自动分组，每设备一条线、独立颜色
 * - 图例可交互（点击切换显隐）
 * - 悬浮提示显示设备ID + 传感器类型 + 数值
 * - 顶部统计卡片：多设备时显示每设备摘要；单设备时显示详细统计
 * - 数据缩放、警戒线、LTTB 降采样
 */
@Component({
  selector: 'app-sensor-chart',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="chart-wrapper">
      <!-- 多设备摘要统计 -->
      <div class="device-stats" *ngIf="deviceStats.length > 1">
        <div class="device-stat-header">
          <span class="device-stat-title">设备概览</span>
          <span class="device-stat-count">{{ deviceStats.length }} 台设备 · {{ totalPoints }} 个数据点</span>
        </div>
        <div class="device-stat-grid">
          <div class="device-stat-card" *ngFor="let ds of deviceStats"
               [style.border-left-color]="ds.color">
            <div class="dsc-header">
              <span class="dsc-dot" [style.background]="ds.color"></span>
              <span class="dsc-id" [title]="ds.deviceId">{{ shortenId(ds.deviceId) }}</span>
              <span class="dsc-type" *ngIf="ds.sensorType">{{ ds.sensorType }}</span>
            </div>
            <div class="dsc-values">
              <span class="dsc-val" [title]="'最新'">{{ formatVal(ds.latest) }}<i class="u">{{ ds.unit }}</i></span>
              <span class="dsc-range">
                {{ formatVal(ds.min) }} ~ {{ formatVal(ds.max) }}
              </span>
            </div>
            <div class="dsc-meta">{{ ds.total }} 点 · avg {{ formatVal(ds.avg) }}</div>
          </div>
        </div>
      </div>

      <!-- 单设备详细统计 -->
      <div class="stat-cards" *ngIf="deviceStats.length === 1 && deviceStats[0].total > 0">
        <div class="stat-card latest" [style.border-left-color]="deviceStats[0].color">
          <span class="stat-label">最新</span>
          <span class="stat-value" [style.color]="deviceStats[0].color">
            {{ formatVal(deviceStats[0].latest) }}<i class="unit">{{ unit }}</i>
          </span>
          <span class="stat-time">{{ deviceStats[0].latestTime }}</span>
        </div>
        <div class="stat-card">
          <span class="stat-label">最大</span>
          <span class="stat-value">{{ formatVal(deviceStats[0].max) }}<i class="unit">{{ unit }}</i></span>
          <span class="stat-time">{{ deviceStats[0].earliestTime }} ~ {{ deviceStats[0].latestTime }}</span>
        </div>
        <div class="stat-card">
          <span class="stat-label">最小</span>
          <span class="stat-value">{{ formatVal(deviceStats[0].min) }}<i class="unit">{{ unit }}</i></span>
        </div>
        <div class="stat-card">
          <span class="stat-label">平均</span>
          <span class="stat-value">{{ formatVal(deviceStats[0].avg) }}<i class="unit">{{ unit }}</i></span>
        </div>
        <div class="stat-card">
          <span class="stat-label">样本数</span>
          <span class="stat-value">{{ deviceStats[0].total }}</span>
        </div>
      </div>

      <!-- ECharts 图表 -->
      <div #chartEl class="echarts-container" *ngIf="points && points.length > 0"></div>

      <!-- 无数据 -->
      <div class="no-data" *ngIf="!points || points.length === 0">
        <i class="pi pi-chart-line" style="font-size: 2rem; color: #ccc;"></i>
        <p>请选择条件后点击「查询」查看趋势图</p>
      </div>

      <!-- 全零值时的提示 -->
      <div class="zero-warning" *ngIf="allZero">
        <i class="pi pi-info-circle"></i>
        <span>所有数据均为 0 — 设备长时间未采集到有效信号或现场无读数</span>
      </div>
    </div>
  `,
  styles: [`
    .chart-wrapper {
      width: 100%;
      background: var(--surface-card, #fff);
      border-radius: var(--border-radius-xl, 12px);
      padding: var(--spacing-md, 16px);
    }

    /* ── 多设备摘要 ── */
    .device-stats { margin-bottom: 16px; }
    .device-stat-header {
      display: flex; justify-content: space-between; align-items: center;
      margin-bottom: 10px;
    }
    .device-stat-title { font-size: 13px; font-weight: 600; color: #475569; }
    .device-stat-count { font-size: 11px; color: #94a3b8; }
    .device-stat-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(200px, 1fr));
      gap: 10px;
    }
    .device-stat-card {
      display: flex; flex-direction: column; gap: 4px;
      padding: 10px 12px;
      background: var(--surface-hover, #f8fafc);
      border-radius: 8px;
      border-left: 3px solid #cbd5e1;
    }
    .dsc-header { display: flex; align-items: center; gap: 6px; }
    .dsc-dot { width: 8px; height: 8px; border-radius: 50%; flex-shrink: 0; }
    .dsc-id { font-size: 12px; font-weight: 600; color: #1e293b; font-family: monospace;
              overflow: hidden; text-overflow: ellipsis; white-space: nowrap; max-width: 140px; }
    .dsc-type { font-size: 10px; color: #64748b; background: #e2e8f0; padding: 1px 6px;
                border-radius: 4px; white-space: nowrap; }
    .dsc-values { display: flex; align-items: baseline; gap: 8px; }
    .dsc-val { font-size: 16px; font-weight: 600; color: #1e293b; font-family: monospace; }
    .dsc-val .u { font-size: 10px; color: #94a3b8; font-weight: 400; margin-left: 2px; font-style: normal; }
    .dsc-range { font-size: 11px; color: #64748b; font-family: monospace; }
    .dsc-meta { font-size: 10px; color: #94a3b8; }

    /* ── 单设备统计卡片 ── */
    .stat-cards {
      display: grid;
      grid-template-columns: repeat(5, 1fr);
      gap: 12px;
      margin-bottom: 16px;
    }
    .stat-card {
      display: flex; flex-direction: column; gap: 4px;
      padding: 10px 14px;
      background: var(--surface-hover, #f8fafc);
      border-radius: 8px;
      border-left: 3px solid #cbd5e1;
    }
    .stat-card.latest { border-left-color: var(--primary-color); }
    .stat-label { font-size: 11px; color: #94a3b8; font-weight: 500; }
    .stat-value { font-size: 18px; font-weight: 600; color: #1e293b; font-family: monospace; }
    .stat-value .unit { font-size: 11px; color: #94a3b8; font-weight: 400; margin-left: 3px; font-style: normal; }
    .stat-time { font-size: 10px; color: #94a3b8; }

    .echarts-container { width: 100%; height: 420px; }
    .no-data { text-align: center; padding: 3rem 0; color: #aaa; }
    .no-data p { margin-top: 0.5rem; }
    .zero-warning {
      display: flex; align-items: center; gap: 8px;
      margin-top: 12px; padding: 10px 14px;
      background: #fef3c7; border: 1px solid #fbbf24;
      border-radius: 6px; color: #92400e; font-size: 13px;
    }
  `],
})
export class SensorChartComponent implements OnInit, OnChanges, OnDestroy {
  @ViewChild('chartEl', { static: true }) chartEl!: ElementRef<HTMLDivElement>;

  @Input() points: SensorPoint[] = [];
  /** 可选：设备显示名映射（deviceId → 友好名称），不传则显示 deviceId */
  @Input() deviceLabels: Record<string, string> = {};

  unit = '';
  deviceStats: DeviceStat[] = [];
  totalPoints = 0;
  allZero = false;

  private chart: echarts.ECharts | null = null;
  private resizeObserver: ResizeObserver | null = null;

  ngOnInit(): void {
    this.initChart();
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['points'] || changes['deviceLabels']) {
      this.updateMeta();
      this.updateChart();
    }
  }

  ngOnDestroy(): void {
    if (this.resizeObserver) this.resizeObserver.disconnect();
    if (this.chart) { this.chart.dispose(); this.chart = null; }
  }

  /** 按 device_id 获取显示名称 */
  getDeviceLabel(deviceId: string): string {
    return this.deviceLabels?.[deviceId] || deviceId;
  }

  shortenId(id: string): string {
    return id.length > 16 ? id.slice(0, 14) + '...' : id;
  }

  formatVal(v: number | null): string {
    if (v == null || isNaN(v)) return '--';
    const abs = Math.abs(v);
    if (abs >= 1000) return v.toFixed(0);
    if (abs >= 100) return v.toFixed(1);
    if (abs >= 10) return v.toFixed(2);
    return v.toFixed(2);
  }

  private formatTimeShort(t: string): string {
    if (!t) return '--';
    const d = new Date(t);
    if (isNaN(d.getTime())) return '--';
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
  }

  /** 将 SensorPoint[] 按 device_id 分组 */
  private groupByDevice(): Map<string, SensorPoint[]> {
    const map = new Map<string, SensorPoint[]>();
    for (const p of (this.points || [])) {
      const did = p.device_id || 'unknown';
      if (!map.has(did)) map.set(did, []);
      map.get(did)!.push(p);
    }
    return map;
  }

  private updateMeta(): void {
    const pts = this.points || [];
    if (pts.length === 0) {
      this.deviceStats = []; this.unit = ''; this.allZero = false; this.totalPoints = 0; return;
    }

    const grouped = this.groupByDevice();
    const stats: DeviceStat[] = [];
    let idx = 0;
    let allValues: number[] = [];
    const unitSet = new Set<string>();

    for (const [deviceId, devPts] of grouped) {
      // 先按时间排序，确保 latest/earliest 取值可靠
      const sorted = [...devPts].sort((a, b) => new Date(a.ts).getTime() - new Date(b.ts).getTime());
      const values = sorted
        .filter(p => p.value != null && !isNaN(Number(p.value)))
        .map(p => Number(p.value));
      if (values.length === 0) continue;

      const devUnit = sorted[0]?.unit || '';
      if (devUnit) unitSet.add(devUnit);
      const sum = values.reduce((a, b) => a + b, 0);
      const sensorType = sorted[0]?.sensor_type || '';

      stats.push({
        deviceId,
        sensorType,
        color: PALETTE[idx % PALETTE.length],
        unit: devUnit,
        latest: values[values.length - 1],  // sorted by time, last = latest
        min: Math.min(...values),
        max: Math.max(...values),
        avg: sum / values.length,
        total: values.length,
        latestTime: this.formatTimeShort(sorted[sorted.length - 1].ts),
        earliestTime: this.formatTimeShort(sorted[0].ts),
      });
      allValues = allValues.concat(values);
      idx++;
    }

    // 全局 unit：所有设备单位相同时取统一值，否则用逗号拼接（用于 Y 轴标签）
    if (unitSet.size === 1) {
      this.unit = [...unitSet][0];
    } else if (unitSet.size > 1) {
      this.unit = [...unitSet].join('/');
    } else {
      this.unit = '';
    }

    this.deviceStats = stats;
    this.totalPoints = allValues.length;
    this.allZero = allValues.length > 0 && allValues.every(v => v === 0);
  }

  private initChart(): void {
    const el = this.chartEl?.nativeElement;
    if (!el) return;
    this.chart = echarts.init(el);
    this.resizeObserver = new ResizeObserver(() => this.chart?.resize());
    this.resizeObserver.observe(el);
  }

  private updateChart(): void {
    if (!this.chart) return;
    const pts = this.points || [];
    if (pts.length === 0) { this.chart.clear(); return; }

    const grouped = this.groupByDevice();
    if (grouped.size === 0) { this.chart.clear(); return; }

    // 计算全局 Y 轴范围
    const allValues: number[] = [];
    for (const [, devPts] of grouped) {
      for (const p of devPts) {
        if (p.value != null && !isNaN(Number(p.value))) allValues.push(Number(p.value));
      }
    }
    if (allValues.length === 0) { this.chart.clear(); return; }

    const minV = Math.min(...allValues);
    const maxV = Math.max(...allValues);
    const range = maxV - minV;
    const yMin = Math.max(0, minV - Math.max(range * 0.15, 0.5));
    const yMax = maxV + Math.max(range * 0.15, 0.5);

    const multiSeries = grouped.size > 1;
    const totalDataPoints = allValues.length;

    // 构建多系列
    const seriesArr: any[] = [];
    let colorIdx = 0;
    for (const [deviceId, devPts] of grouped) {
      const data: [number, number][] = devPts
        .filter(p => p.ts && p.value != null && !isNaN(Number(p.value)))
        .map(p => [new Date(p.ts).getTime(), Number(p.value)] as [number, number])
        .sort((a, b) => a[0] - b[0]);
      if (data.length === 0) continue;

      const color = PALETTE[colorIdx % PALETTE.length];
      const sensorType = devPts[0]?.sensor_type || '';
      const label = this.getDeviceLabel(deviceId);
      const seriesName = multiSeries
        ? `${label}${sensorType ? ' (' + sensorType + ')' : ''}`
        : (sensorType || label);

      seriesArr.push({
        name: seriesName,
        type: 'line',
        data,
        smooth: false,
        symbol: data.length <= 50 ? 'circle' : 'none',
        symbolSize: 4,
        showSymbol: data.length <= 50,
        sampling: 'lttb',
        lineStyle: { color, width: 2 },
        itemStyle: { color },
        areaStyle: multiSeries ? undefined : {
          color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
            { offset: 0, color: color + '40' },
            { offset: 1, color: color + '05' },
          ]),
        },
        emphasis: {
          focus: 'series', scale: 1.5,
          itemStyle: { borderWidth: 2, borderColor: '#fff', shadowBlur: 6, shadowColor: color },
        },
        // 警戒线只在单系列时加到第一条线上
        markLine: !multiSeries && this.unit?.includes('mg') && maxV < 50
          ? {
              data: [{
                yAxis: 10,
                lineStyle: { color: '#f59e0b', type: 'dashed', width: 1 },
                label: { formatter: '警戒 10 mg/m\u00B3', color: '#f59e0b', fontSize: 10 },
              }],
              symbol: 'none',
            }
          : undefined,
      });
      colorIdx++;
    }

    // tooltip 格式化：多系列时显示所有设备在该时刻的值
    const self = this;
    // 构建 seriesName → unit 的映射，用于 tooltip 中显示每设备自己的单位
    const seriesUnitMap: Record<string, string> = {};
    for (const ds of this.deviceStats) {
      const label = this.getDeviceLabel(ds.deviceId);
      const sName = multiSeries
        ? `${label}${ds.sensorType ? ' (' + ds.sensorType + ')' : ''}`
        : (ds.sensorType || label);
      seriesUnitMap[sName] = ds.unit;
    }
    const tooltipFormatter = (params: any) => {
      if (!params || params.length === 0) return '';
      const ts = new Date(params[0].value[0]);
      const timeStr = ts.toLocaleString('zh-CN', {
        year: 'numeric', month: '2-digit', day: '2-digit',
        hour: '2-digit', minute: '2-digit', second: '2-digit',
      });
      let html = `<div style="font-size:12px">
        <div style="color:#94a3b8;margin-bottom:6px">${timeStr}</div>`;
      for (const p of params) {
        if (!p.value) continue;
        const val = typeof p.value[1] === 'number' ? p.value[1].toFixed(2) : p.value[1];
        const marker = `<span style="display:inline-block;width:8px;height:8px;border-radius:50%;background:${p.color};margin-right:6px;"></span>`;
        const u = seriesUnitMap[p.seriesName] || self.unit;
        html += `<div style="display:flex;align-items:center;gap:4px;margin:2px 0">
          ${marker}
          <span style="color:#e2e8f0;flex:1">${p.seriesName}</span>
          <span style="font-weight:600;color:#fff">${val}</span>
          <span style="color:#94a3b8;font-size:10px">${u}</span>
        </div>`;
      }
      html += '</div>';
      return html;
    };

    const option: EChartsOption = {
      animation: totalDataPoints < 200,
      animationDuration: 400,
      grid: {
        top: multiSeries ? 50 : 30,
        right: 30,
        bottom: 80,
        left: 70,
        containLabel: true,
      },
      legend: multiSeries ? {
        show: true,
        top: 4,
        left: 'center',
        type: 'scroll',
        textStyle: { color: '#64748b', fontSize: 11 },
        icon: 'roundRect',
        itemWidth: 14,
        itemHeight: 8,
      } : { show: false },
      tooltip: {
        trigger: 'axis',
        backgroundColor: 'rgba(30,30,46,0.95)',
        borderWidth: 0,
        textStyle: { color: '#fff', fontSize: 12 },
        padding: [10, 14],
        formatter: tooltipFormatter,
      },
      xAxis: {
        name: '时间',
        nameLocation: 'middle',
        nameGap: 36,
        nameTextStyle: { color: '#475569', fontSize: 12, fontWeight: 600 },
        type: 'time',
        axisLine: { lineStyle: { color: '#cbd5e1' } },
        axisLabel: {
          color: '#64748b',
          fontSize: 11,
          formatter: (val: number) => {
            const d = new Date(val);
            const pad = (n: number) => String(n).padStart(2, '0');
            return `${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
          },
        },
        splitLine: { show: true, lineStyle: { color: '#f1f5f9', type: 'dashed' } },
      },
      yAxis: {
        name: this.unit ? `数值 (${this.unit})` : '数值',
        nameLocation: 'middle',
        nameGap: 52,
        nameTextStyle: { color: '#475569', fontSize: 12, fontWeight: 600 },
        type: 'value',
        min: yMin,
        max: yMax,
        axisLine: { show: false },
        axisTick: { show: false },
        axisLabel: {
          color: '#64748b', fontSize: 11,
          formatter: (val: number) => val.toFixed(1),
        },
        splitLine: { show: true, lineStyle: { color: '#f1f5f9', type: 'dashed' } },
      },
      dataZoom: [
        { type: 'inside', start: 0, end: 100 },
        {
          type: 'slider', height: 24, bottom: 18, start: 0, end: 100,
          borderColor: 'transparent', backgroundColor: '#f8fafc',
          fillerColor: 'rgba(30, 63, 102, 0.15)',
          handleStyle: { color: '#1e3f66' },
          moveHandleStyle: { color: '#1e3f66' },
          textStyle: { color: '#94a3b8', fontSize: 10 },
        },
      ],
      series: seriesArr,
    };

    this.chart.setOption(option, true);
  }
}
