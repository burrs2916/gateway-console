import { logger } from '../../../../core/services/logger.service';
import { AfterViewInit, Component, ElementRef, ViewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import * as echarts from 'echarts';

/**
 * 简单的测试组件，验证 ECharts 是否能正常渲染
 */
@Component({
  selector: 'app-test-chart',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div style="padding: 20px; background: white; margin: 20px;">
      <h3>ECharts 测试</h3>
      <div #chart style="width: 100%; height: 300px; border: 1px solid #ccc;"></div>
    </div>
  `,
})
export class TestChartComponent implements AfterViewInit {
  @ViewChild('chart') chartEl!: ElementRef<HTMLDivElement>;

  ngAfterViewInit(): void {
    logger.info('[TestChart] ngAfterViewInit called');
    logger.info('[TestChart] chartEl:', this.chartEl);
    
    setTimeout(() => {
      const el = this.chartEl?.nativeElement;
      if (!el) {
        logger.error('[TestChart] Element not found');
        return;
      }

      logger.info('[TestChart] Element size:', el.clientWidth, 'x', el.clientHeight);
      logger.info('[TestChart] Creating ECharts instance...');

      try {
        const chart = echarts.init(el);
        logger.info('[TestChart] ECharts instance created:', !!chart);

        const option = {
          title: {
            text: 'ECharts 测试图表'
          },
          xAxis: {
            type: 'category',
            data: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
          },
          yAxis: {
            type: 'value'
          },
          series: [{
            data: [120, 200, 150, 80, 70, 110, 130],
            type: 'line',
            smooth: true
          }]
        };

        chart.setOption(option);
        logger.info('[TestChart] Option set successfully');
        
      } catch (error) {
        logger.error('[TestChart] Error:', error);
      }
    }, 500);
  }
}