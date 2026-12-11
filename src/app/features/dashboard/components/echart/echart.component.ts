import {
  AfterViewInit, Component, ElementRef, Input, OnChanges, OnDestroy, SimpleChanges, ViewChild,
} from '@angular/core';
import * as echarts from 'echarts/core';
import { LineChart, BarChart, PieChart } from 'echarts/charts';
import {
  GridComponent,
  TooltipComponent,
  LegendComponent,
  TitleComponent,
} from 'echarts/components';
import { CanvasRenderer } from 'echarts/renderers';
import type { EChartsOption } from 'echarts';

echarts.use([
  LineChart, BarChart, PieChart,
  GridComponent, TooltipComponent, LegendComponent, TitleComponent,
  CanvasRenderer,
]);

/**
 * 通用 ECharts 图表组件
 * 传入 option 即可渲染，自动处理初始化/更新/销毁/自适应
 */
@Component({
  selector: 'app-echart',
  standalone: true,
  template: `<div #chartEl class="echart-container"></div>`,
  styles: [`
    :host { display: block; width: 100%; height: 100%; }
    .echart-container { width: 100%; height: 100%; min-height: 220px; }
  `],
})
export class EChartComponent implements AfterViewInit, OnChanges, OnDestroy {
  @ViewChild('chartEl', { static: true }) chartEl!: ElementRef<HTMLDivElement>;

  @Input() option: EChartsOption | null = null;
  @Input() height = '';

  private chart: echarts.ECharts | null = null;
  private resizeObserver: ResizeObserver | null = null;

  ngAfterViewInit(): void {
    const el = this.chartEl.nativeElement;
    if (el.clientWidth === 0) {
      setTimeout(() => this.ngAfterViewInit(), 50);
      return;
    }
    if (this.height) {
      el.style.height = this.height;
    }
    this.chart = echarts.init(el);
    this.resizeObserver = new ResizeObserver(() => this.chart?.resize());
    this.resizeObserver.observe(el);
    if (this.option) {
      this.chart.setOption(this.option, true);
    }
  }

  ngOnChanges(_changes: SimpleChanges): void {
    if (this.chart && this.option) {
      this.chart.setOption(this.option, true);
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
}
