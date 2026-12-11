import { logger } from '../../../../core/services/logger.service';
import { AfterViewInit, Component, ElementRef, Input, OnChanges, OnDestroy, SimpleChanges, ViewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import * as echarts from 'echarts/core';
import { LineChart } from 'echarts/charts';
import {
  GridComponent,
  TooltipComponent,
  MarkLineComponent,
} from 'echarts/components';
import { CanvasRenderer } from 'echarts/renderers';
import type { EChartsOption } from 'echarts';

echarts.use([LineChart, GridComponent, TooltipComponent, MarkLineComponent, CanvasRenderer]);

/** 阈值参考线定义 */
export interface SparklineThreshold {
  value: number;
  color: string;
  label?: string;
}

@Component({
  selector: 'app-sensor-sparkline',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="sparkline-wrap">
      <div #chartEl class="chart-canvas"></div>
      <div class="empty-tip" *ngIf="showEmptyTip">
        <i class="pi pi-chart-line"></i>
        <span>暂无数据</span>
      </div>
    </div>
  `,
  styles: [`
    :host {
      display: block;
      width: 100%;
      height: 100%;
    }

    .sparkline-wrap {
      position: relative;
      width: 100%;
      height: 100%;
      overflow: hidden;
    }

    .chart-canvas {
      width: 100%;
      height: 100%;
    }

    .empty-tip {
      position: absolute;
      inset: 0;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 4px;
      color: #94a3b8;
      font-size: 12px;
      pointer-events: none;
      z-index: 5;
    }

    .empty-tip i {
      font-size: 1.2rem;
      color: #cbd5e1;
    }
  `],
})
export class SensorSparklineComponent implements AfterViewInit, OnChanges, OnDestroy {
  @ViewChild('chartEl', { static: true }) chartEl!: ElementRef<HTMLDivElement>;

  @Input() data: number[] = [];
  @Input() timestamps: (string | number | Date)[] = [];
  @Input() unit: string = '';
  @Input() color: string = '#1e3f66';
  @Input() thresholds: SparklineThreshold[] = [];
  @Input() sensorType: string = '';
  @Input() statusCodes: (number | undefined)[] = [];

  private chart: echarts.ECharts | null = null;
  private resizeObserver: ResizeObserver | null = null;
  private pendingUpdate = false;

  values: number[] = [];
  times: (string | number | Date)[] = [];
  hasData = false;
  allSame = false;
  isBooleanData = false;
  showEmptyTip = false;
  minV = 0;
  maxV = 0;

  private initialized = false;

  ngAfterViewInit(): void {
    this.computeState();
    this.initChart();
    this.initialized = true;
  }

  ngOnChanges(_changes: SimpleChanges): void {
    this.computeState();
    if (this.initialized && this.chart) {
      this.updateChart();
    } else {
      this.pendingUpdate = true;
    }
  }

  ngOnDestroy(): void {
    if (this.resizeObserver) {
      this.resizeObserver.disconnect();
      this.resizeObserver = null;
    }
    if (this.chart) {
      this.chart.dispose();
      this.chart = null;
    }
  }

  private computeState(): void {
    const raw = (this.data || []).filter(v => v != null && !isNaN(v));
    this.values = raw;
    this.times = (this.timestamps || []).slice(-raw.length);
    this.hasData = raw.length > 0;
    if (this.hasData) {
      this.minV = Math.min(...raw);
      this.maxV = Math.max(...raw);
      this.allSame = this.minV === this.maxV;
      this.isBooleanData = this.isBooleanSensorType();
      this.showEmptyTip = this.allSame && this.minV === 0 && !this.isBooleanData;
    } else {
      this.allSame = false;
      this.showEmptyTip = true;
      this.minV = 0;
      this.maxV = 0;
      this.isBooleanData = false;
    }
  }

  formatValue(v: number): string {
    if (v == null || isNaN(v)) return '-';
    if (this.isBooleanData) {
      if (v <= -0.5) return '故障';
      if (v >= 0.5) return '触发';
      return '待机';
    }
    const abs = Math.abs(v);
    if (abs >= 1000) return v.toFixed(0);
    if (abs >= 100) return v.toFixed(1);
    if (abs >= 10) return v.toFixed(2);
    if (abs >= 1) return v.toFixed(2);
    return v.toFixed(3);
  }

  private isBooleanSensorType(): boolean {
    const t = (this.sensorType || '').toLowerCase();
    return t === 'infrared' || t === 'touch' || t === '红外' || t === '触控';
  }

  private initChart(): void {
    const el = this.chartEl?.nativeElement;
    if (!el) return;
    if (el.clientWidth === 0 || el.clientHeight === 0) {
      setTimeout(() => this.initChart(), 50);
      return;
    }
    try {
      this.chart = echarts.init(el);
      this.resizeObserver = new ResizeObserver(() => {
        if (this.chart) this.chart.resize();
      });
      this.resizeObserver.observe(el);
      this.updateChart();
      if (this.pendingUpdate) {
        this.pendingUpdate = false;
        this.updateChart();
      }
    } catch (e) {
      logger.error('[Sparkline] init error:', e);
    }
  }

  private updateChart(): void {
    if (!this.chart) return;
    if (!this.hasData || this.showEmptyTip) {
      this.chart.clear();
      return;
    }

    const color = this.color || '#1e3f66';
    const values = this.values;
    const unit = this.unit || '';

    // 布尔传感器：三态映射
    const data: [number, number][] = values.map((v, i) => {
      const t = this.times[i];
      const ts = t ? new Date(t).getTime() : Date.now() + i * 1000;
      let snapped: number;
      if (this.isBooleanData) {
        const sc = this.statusCodes[i];
        if (sc !== undefined && sc !== 0) {
          snapped = -1;
        } else {
          snapped = v >= 0.5 ? 1 : 0;
        }
      } else {
        snapped = v;
      }
      return [ts, snapped] as [number, number];
    });

    // Y 轴范围
    const thresholdValues = (this.thresholds || []).map(t => t.value);
    const allValues = [...values, ...thresholdValues];
    let yMin: number, yMax: number;
    if (this.isBooleanData) {
      yMin = -1;
      yMax = 1;
    } else if (this.allSame) {
      const pad = Math.max(Math.abs(values[0]) * 0.2, 0.5);
      yMin = values[0] - pad;
      yMax = values[0] + pad;
    } else {
      const dataMin = Math.min(...allValues);
      const dataMax = Math.max(...allValues);
      const range = dataMax - dataMin;
      const pad = Math.max(range * 0.2, 0.5);
      yMin = Math.max(0, dataMin - pad);
      yMax = dataMax + pad;
    }

    // 阈值参考线
    const markLineData: any[] = (this.thresholds || []).map((th) => ({
      yAxis: th.value,
      name: th.label || `阈值 ${th.value}`,
      lineStyle: { color: th.color, type: 'dashed' as const, width: 1.2 },
      label: {
        show: true, position: 'insideEndTop' as const,
        formatter: th.label ? `${th.label} ${th.value}` : `${th.value}`,
        color: th.color, fontSize: 9,
        backgroundColor: 'rgba(255,255,255,0.85)',
        padding: [1, 3] as [number, number], borderRadius: 2, fontWeight: 600 as any,
      },
    }));

    const option: EChartsOption = {
      animation: false,
      grid: { top: 10, right: 12, bottom: 18, left: 36, containLabel: false },
      tooltip: {
        trigger: 'axis',
        formatter: (params: any) => {
          const p = params?.[0];
          if (!p || !p.value) return '';
          const ts = new Date(p.value[0]);
          const timeStr = ts.toLocaleString('zh-CN', {
            hour: '2-digit', minute: '2-digit', second: '2-digit',
          });
          let val: string;
          if (this.isBooleanData) {
            const sv = p.value[1];
            if (sv <= -0.5) val = '故障';
            else if (sv >= 0.5) val = '触发';
            else val = '待机';
          } else {
            val = typeof p.value[1] === 'number' ? p.value[1].toFixed(2) : p.value[1];
          }
          return `${timeStr}<br/>${val}${this.isBooleanData ? '' : ' ' + unit}`;
        },
        backgroundColor: 'rgba(30,30,46,0.92)', borderWidth: 0,
        textStyle: { color: '#fff', fontSize: 11 }, padding: [4, 8], confine: true,
      },
      xAxis: {
        type: 'time', show: true, min: 'dataMin', max: 'dataMax',
        axisLine: { show: true, lineStyle: { color: '#cbd5e1', width: 1 } },
        axisTick: { show: true, lineStyle: { color: '#cbd5e1' } },
        axisLabel: {
          show: true, fontSize: 9, color: '#64748b', hideOverlap: true,
          formatter: (val: number) => {
            const d = new Date(val);
            const pad = (n: number) => String(n).padStart(2, '0');
            return `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
          },
        },
        splitLine: { show: true, lineStyle: { color: 'rgba(100,116,139,0.12)', type: 'dashed', width: 0.5 } },
      },
      yAxis: {
        type: 'value', show: true, min: yMin, max: yMax, scale: false,
        axisLine: { show: true, lineStyle: { color: '#cbd5e1', width: 1 } },
        axisTick: { show: true, lineStyle: { color: '#cbd5e1' } },
        axisLabel: {
          show: true, fontSize: 9, color: '#64748b',
          formatter: (val: number) => {
            const abs = Math.abs(val);
            if (abs >= 1000) return val.toFixed(0);
            if (abs >= 100) return val.toFixed(1);
            if (abs >= 10) return val.toFixed(1);
            if (abs >= 1) return val.toFixed(2);
            return val.toFixed(3);
          },
        },
        splitLine: { show: true, lineStyle: { color: 'rgba(100,116,139,0.12)', type: 'dashed', width: 0.5 } },
      },
      series: [{
        type: 'line', data, smooth: false,
        step: this.isBooleanData ? 'start' : undefined,
        symbol: 'none',
        sampling: this.isBooleanData ? 'none' : 'lttb',
        lineStyle: { color, width: this.isBooleanData ? 2 : 1.5 },
        itemStyle: { color },
        areaStyle: this.isBooleanData
          ? { color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
              { offset: 0, color: color + '30' }, { offset: 1, color: color + '08' }]) }
          : { color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
              { offset: 0, color: color + '50' }, { offset: 1, color: color + '06' }]) },
        markLine: markLineData.length > 0
          ? { silent: true, symbol: ['none', 'none'], data: markLineData, animation: false }
          : undefined,
      }],
    };

    // 布尔型：Y 轴三态标签
    if (this.isBooleanData) {
      (option.grid as any).left = 48;
      (option.grid as any).bottom = 30;
      (option.yAxis as any).min = 'dataMin';
      (option.yAxis as any).max = 'dataMax';
      (option.yAxis as any).interval = 1;
      (option.yAxis as any).axisLabel = {
        show: true, fontSize: 9, color: '#64748b',
        formatter: (val: number) => {
          if (val >= 0.5) return '触发';
          if (val <= -0.5) return '故障';
          return '待机';
        },
      };
    }

    this.chart.setOption(option, true);
  }
}
