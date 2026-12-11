import { logger } from '../../../../core/services/logger.service';
import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ButtonModule } from 'primeng/button';
import { CardModule } from 'primeng/card';
import { ProgressSpinnerModule } from 'primeng/progressspinner';
import { MessagesModule } from 'primeng/messages';
import { ToastModule } from 'primeng/toast';
import { ProgressBarModule } from 'primeng/progressbar';
import { PaginatorModule } from 'primeng/paginator';
import { MessageService } from 'primeng/api';
import { ConfigService } from '@features/settings/services/config.service';
import { ConfigSection } from '@features/settings/models/config.model';
import { ConfigInfoResponse } from '@features/settings/models/config.model';
import { ConfigExportComponent } from '@features/settings/components/config-export.component';

/**
 * 配置信息展示组件
 * 
 * 用于只读展示系统配置信息，按照配置文件中的@section标记分组显示
 */
@Component({
  selector: 'app-config-info',
  standalone: true,
  imports: [
    CommonModule,
    ButtonModule,
    CardModule,
    ProgressSpinnerModule,
    MessagesModule,
    ToastModule,
    ConfigExportComponent,
    ProgressBarModule,
    PaginatorModule
  ],
  templateUrl: './config-info.component.html',
  styleUrls: ['./config-info.component.scss']
})
export class ConfigInfoComponent implements OnInit {
  configSections: ConfigSection[] = [];
  loading = false;
  messages: any[] = [];
  sectionStates: { [key: string]: boolean } = {};
  
  // 分页相关属性
  first: number = 0;
  rows: number = 6;
  totalRecords: number = 0;

  constructor(
    private configService: ConfigService,
    private messageService: MessageService
  ) {}

  // 获取当前页的配置节
  get paginatedSections(): ConfigSection[] {
    return this.configSections.slice(this.first, this.first + this.rows);
  }

  ngOnInit(): void {
    logger.info('ConfigInfoComponent initialized');
    this.loadConfigInfo();
  }

  loadConfigInfo(): void {
    logger.info('Loading config info...');
    this.loading = true;
    this.messages = [];

    this.configService.getConfigInfo().subscribe({
      next: (response: ConfigInfoResponse) => {
        logger.info('Config info loaded:', response);
        this.loading = false;
        
        if (response.success && response.data) {
          this.configSections = response.data;
          this.totalRecords = response.data.length;
          logger.info('Config sections loaded:', this.configSections);
          
          // 初始化所有配置节的展开状态
          this.sectionStates = {};
          this.configSections.forEach(section => {
            this.sectionStates[section.title] = false;
          });
        } else {
          this.messages = [{
            severity: 'error',
            summary: '加载失败',
            detail: response.message || '获取配置信息失败'
          }];
        }
      },
      error: (error) => {
        logger.error('Error loading config info:', error);
        this.loading = false;
        this.messages = [{
          severity: 'error',
          summary: '系统错误',
          detail: '获取配置信息时发生错误，请稍后重试'
        }];
      }
    });
  }

  refreshConfigInfo(): void {
    this.loadConfigInfo();
  }

  onExport(event: { format: string }): void {
    this.exportConfig(event.format);
  }

  private exportConfig(format: string): void {
    let content = '';
    let filename = `config.${format}`;
    let mimeType = 'text/plain';

    if (format === 'toml') {
      // 使用清理后的content，但添加格式化符号
      content = this.buildFullConfig(this.configSections);
      filename = `config.toml`;
      mimeType = 'text/plain';
    } else if (format === 'json') {
      const configData = this.convertToJson(this.configSections);
      content = JSON.stringify(configData, null, 2);
      filename = `config.json`;
      mimeType = 'application/json';
    } else if (format === 'yaml') {
      content = this.convertToYaml(this.configSections);
      filename = `config.yaml`;
      mimeType = 'text/yaml';
    }

    this.downloadFile(content, filename, mimeType);
  }

  private buildFullConfig(sections: ConfigSection[]): string {
    return sections.map(section => {
      // 为每个节添加格式化符号
      return `# ========================================\n# ${section.title}\n# ========================================\n\n${section.content}`;
    }).join('\n\n');
  }

  private convertToJson(sections: ConfigSection[]): any {
    const result: any = {};
    sections.forEach(section => {
      result[section.title] = section.content;
    });
    return result;
  }

  private convertToYaml(sections: ConfigSection[]): string {
    return sections.map(section => {
      return `# ${section.title}\n${section.title}: |\n${section.content.split('\n').map(line => `  ${line}`).join('\n')}`;
    }).join('\n\n');
  }

  private downloadFile(content: string, filename: string, mimeType: string): void {
    const blob = new Blob([content], { type: mimeType });
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.URL.revokeObjectURL(url);
  }

  onSectionToggle(sectionTitle: string, expanded: boolean): void {
    this.sectionStates[sectionTitle] = expanded;
  }

  toggleSection(sectionTitle: string): void {
    this.sectionStates[sectionTitle] = !this.sectionStates[sectionTitle];
  }

  copySectionContent(content: string): void {
    this.copyToClipboard(content);
  }

  getCategoryClass(title: string): string {
    if (title.toLowerCase().includes('network') || title.toLowerCase().includes('网络')) {
      return 'network';
    } else if (title.toLowerCase().includes('database') || title.toLowerCase().includes('数据库')) {
      return 'database';
    } else if (title.toLowerCase().includes('security') || title.toLowerCase().includes('安全')) {
      return 'security';
    } else {
      return 'system';
    }
  }

  // 分页事件处理
  onPageChange(event: any): void {
    this.first = event.first;
    this.rows = event.rows;
  }

  onCopyContent(content: string): void {
    this.copyToClipboard(content);
  }

  private copyToClipboard(text: string): void {
    navigator.clipboard.writeText(text).then(() => {
      this.messageService.add({
        severity: 'success',
        summary: '复制成功',
        detail: '内容已复制到剪贴板'
      });
    }).catch(() => {
      this.messageService.add({
        severity: 'error',
        summary: '复制失败',
        detail: '无法复制内容到剪贴板'
      });
    });
  }

  trackByTitle(index: number, section: ConfigSection): string {
    return section.title;
  }
}