import { Component, Input, Output, EventEmitter, OnChanges, SimpleChanges } from '@angular/core';
import { CommonModule } from '@angular/common';
import { CardModule } from 'primeng/card';
import { ButtonModule } from 'primeng/button';
import { TooltipModule } from 'primeng/tooltip';
import { TagModule } from 'primeng/tag';
import { ConfigSection } from '@features/settings/models/config.model';

/**
 * 配置卡片组件
 * 
 * 用于以卡片形式展示单个配置节，支持展开/折叠、复制等功能
 */
@Component({
  selector: 'app-config-card',
  standalone: true,
  imports: [
    CommonModule,
    CardModule,
    ButtonModule,
    TooltipModule,
    TagModule
  ],
  template: `
    <div class="config-card" [class.expanded]="isExpanded">
      <p-card [styleClass]="'config-card-inner'">
        <ng-template pTemplate="header">
          <div class="card-header">
            <div class="card-title">
              <h3>{{ section?.title || '' }}</h3>
              <p-tag 
                *ngIf="section && getCategoryIcon(section.title)" 
                [icon]="getCategoryIcon(section.title)" 
                [value]="getCategoryName(section.title)"
                [styleClass]="'category-tag ' + getCategoryClass(section.title)">
              </p-tag>
            </div>
            <div class="card-actions">
              <p-button 
                icon="pi pi-copy" 
                class="p-button-text p-button-sm" 
                (click)="copySectionContent()"
                pTooltip="复制配置内容"
                tooltipPosition="left">
              </p-button>
              <p-button 
                [icon]="isExpanded ? 'pi pi-chevron-up' : 'pi pi-chevron-down'" 
                class="p-button-text p-button-sm expand-button" 
                (click)="toggleExpanded()"
                pTooltip="{{ isExpanded ? '收起内容' : '展开内容' }}"
                tooltipPosition="left">
              </p-button>
            </div>
          </div>
        </ng-template>
        
        <ng-template pTemplate="content">
          <div class="card-content" [class.expanded]="isExpanded">
            <div class="content-preview" *ngIf="!isExpanded">
              <pre class="config-toml-preview">{{ getPreviewContent() }}</pre>
            </div>
            <div class="content-full" *ngIf="isExpanded">
              <pre class="config-toml" [innerHTML]="highlightedContent"></pre>
            </div>
          </div>
        </ng-template>
      </p-card>
    </div>
  `,
  styles: [`
    .config-card {
      margin-bottom: 1.5rem;
      height: 100%;
      min-height: 300px;
      display: flex;
      flex-direction: column;
      transition: all 0.3s ease;
      border-radius: 12px;
    }

    .config-card.expanded {
      z-index: 10;
    }

    .config-card:hover {
      transform: translateY(-2px);
      box-shadow: 0 8px 16px rgba(0,0,0,0.1);
    }

    .config-card-inner {
      height: 100%;
      border-radius: 8px;
      overflow: hidden;
    }

    .card-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 0.5rem 0;
    }

    .card-title {
      display: flex;
      align-items: center;
      gap: 0.5rem;
    }

    .card-title h3 {
      margin: 0;
      font-size: 1.1rem;
      font-weight: 600;
      color: #333;
    }

    .card-actions {
      display: flex;
      gap: 0.5rem;
    }

    .expand-button {
      transition: transform 0.2s ease;
    }

    .expand-button:hover {
      transform: scale(1.1);
    }

    .card-content {
      flex: 1;
      display: flex;
      flex-direction: column;
      position: relative;
      min-height: 0;
    }

    .content-preview {
      flex: 1;
      padding: 1rem;
      background-color: #f8f9fa;
      border-radius: 0 0 8px 8px;
      font-family: 'Courier New', monospace;
      font-size: 0.9rem;
      line-height: 1.5;
      overflow: hidden;
      position: relative;
      height: 180px;
      transition: height 0.3s ease;
    }

    .content-preview::after {
      content: '';
      position: absolute;
      bottom: 0;
      left: 0;
      right: 0;
      height: 30px;
      background: linear-gradient(transparent, #f8f9fa);
    }

    .content-full {
      flex: 1;
      padding: 1rem;
      background-color: #f8f9fa;
      border-radius: 0 0 8px 8px;
      font-family: 'Courier New', monospace;
      font-size: 0.9rem;
      line-height: 1.5;
      height: 220px;
      overflow-y: auto;
      transition: height 0.3s ease;
    }

    .config-toml-preview {
      font-family: 'Courier New', monospace;
      font-size: 0.85rem;
      line-height: 1.4;
      white-space: pre-wrap;
      word-wrap: break-word;
      margin: 0;
      color: #555;
      padding: 1rem;
      background-color: #f8f9fa;
      border-radius: 4px;
    }

    .config-toml {
      font-family: 'Courier New', monospace;
      font-size: 0.9rem;
      line-height: 1.4;
      white-space: pre-wrap;
      word-wrap: break-word;
      margin: 0;
      color: #333;
      background-color: #f8f9fa;
      border-radius: 4px;
      padding: 1rem;
    }

    .highlight {
      background-color: #fff3cd;
      padding: 2px 4px;
      border-radius: 3px;
    }

    .category-tag {
      font-size: 0.75rem;
      padding: 0.25rem 0.5rem;
      border-radius: 12px;
    }

    .category-network {
      background-color: #e3f2fd;
      color: #1976d2;
    }

    .category-database {
      background-color: #f3e5f5;
      color: #7b1fa2;
    }

    .category-security {
      background-color: #e8f5e8;
      color: #2e7d32;
    }

    .category-system {
      background-color: #fff3e0;
      color: #f57c00;
    }



    :host ::ng-deep .p-card {
      height: 100%;
      min-height: 300px;
      display: flex;
      flex-direction: column;
      border: 1px solid #e0e0e0;
      box-shadow: 0 2px 4px rgba(0,0,0,0.05);
    }

    :host ::ng-deep .p-card-header {
      padding: 1rem;
      border-bottom: 1px solid #f0f0f0;
      flex-shrink: 0;
    }

    :host ::ng-deep .p-card-content {
      padding: 0;
      flex: 1;
      display: flex;
      flex-direction: column;
    }
  `]
})
export class ConfigCardComponent implements OnChanges {
  @Input() section: ConfigSection | null = null;
  @Input() expanded: boolean = false;
  
  @Output() toggle = new EventEmitter<boolean>();
  @Output() copyContent = new EventEmitter<string>();

  isExpanded: boolean = false;
  highlightedContent: string = '';

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['expanded']) {
      this.isExpanded = this.expanded;
    }
    if (changes['section']) {
      this.updateHighlightedContent();
    }
  }

  toggleExpanded(): void {
    this.isExpanded = !this.isExpanded;
    this.toggle.emit(this.isExpanded);
  }

  copySectionContent(): void {
    if (this.section && this.section.content) {
      this.copyContent.emit(this.section.content);
    }
  }

  getPreviewContent(): string {
    if (!this.section || !this.section.content) return '';
    
    // 获取前几行作为预览
    const content = this.section.content || '';
    const lines = content.split('\n').slice(0, 6);
    let preview = lines.join('\n');
    
    // 如果内容被截断，添加省略号
    if (content.split('\n').length > 6) {
      preview += '\n...';
    }
    
    return preview;
  }

  getCategoryIcon(title: string): string {
    if (!title) return '';
    
    const lowerTitle = title.toLowerCase();
    if (lowerTitle.includes('http') || lowerTitle.includes('websocket') || lowerTitle.includes('cors')) {
      return 'pi pi-globe';
    } else if (lowerTitle.includes('数据库') || lowerTitle.includes('sqlite') || lowerTitle.includes('greptimedb')) {
      return 'pi pi-database';
    } else if (lowerTitle.includes('认证') || lowerTitle.includes('安全')) {
      return 'pi pi-shield';
    } else if (lowerTitle.includes('初始化') || lowerTitle.includes('系统')) {
      return 'pi pi-cog';
    } else {
      return 'pi pi-file';
    }
  }

  getCategoryName(title: string): string {
    if (!title) return '';
    
    const lowerTitle = title.toLowerCase();
    if (lowerTitle.includes('http') || lowerTitle.includes('websocket') || lowerTitle.includes('cors')) {
      return '网络配置';
    } else if (lowerTitle.includes('数据库') || lowerTitle.includes('sqlite') || lowerTitle.includes('greptimedb')) {
      return '数据库配置';
    } else if (lowerTitle.includes('认证') || lowerTitle.includes('安全')) {
      return '安全配置';
    } else if (lowerTitle.includes('初始化') || lowerTitle.includes('系统')) {
      return '系统配置';
    } else {
      return '其他配置';
    }
  }

  getCategoryClass(title: string): string {
    if (!title) return '';
    
    const lowerTitle = title.toLowerCase();
    if (lowerTitle.includes('http') || lowerTitle.includes('websocket') || lowerTitle.includes('cors')) {
      return 'category-network';
    } else if (lowerTitle.includes('数据库') || lowerTitle.includes('sqlite') || lowerTitle.includes('greptimedb')) {
      return 'category-database';
    } else if (lowerTitle.includes('认证') || lowerTitle.includes('安全')) {
      return 'category-security';
    } else if (lowerTitle.includes('初始化') || lowerTitle.includes('系统')) {
      return 'category-system';
    } else {
      return '';
    }
  }

  private updateHighlightedContent(): void {
    if (!this.section || !this.section.content) {
      this.highlightedContent = '';
      return;
    }

    this.highlightedContent = this.section.content;
  }
}