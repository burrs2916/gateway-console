import { logger } from '../../../core/services/logger.service';
import { Component, Input, OnInit, OnChanges, SimpleChanges } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { CardModule } from 'primeng/card';
import { TagModule } from 'primeng/tag';
import { PanelModule } from 'primeng/panel';
import { TabsModule } from 'primeng/tabs';
import { BadgeModule } from 'primeng/badge';
import { MonacoEditorModule } from 'ngx-monaco-editor-v2';
import { Protocol } from '../models/protocol.model';

@Component({
  selector: 'app-protocol-detail',
  standalone: true,
  imports: [CommonModule, FormsModule, CardModule, TagModule, PanelModule, TabsModule, BadgeModule, MonacoEditorModule],
  templateUrl: './protocol-detail.component.html',
  styleUrls: ['./protocol-detail.component.scss']
})
export class ProtocolDetailComponent implements OnInit, OnChanges {
  @Input() protocol: Protocol | null = null;

  private static readonly LINE_HEIGHT = 20;
  private static readonly MIN_HEIGHT = 150;
  private static readonly MAX_HEIGHT = 600;
  private static readonly PADDING = 20;

  editorOptions = {
    theme: 'vs',
    language: 'json',
    readOnly: true,
    minimap: { enabled: false },
    scrollBeyondLastLine: false,
    fontSize: 13,
    lineNumbers: 'on' as const,
    folding: true,
    automaticLayout: true,
    wordWrap: 'on' as const,
    glyphMargin: false,
    lineDecorationsWidth: 10,
    lineNumbersMinChars: 3,
    renderLineHighlight: 'none' as const,
    scrollbar: {
      vertical: 'auto' as const,
      horizontal: 'auto' as const,
      verticalScrollbarSize: 10,
      horizontalScrollbarSize: 10,
      alwaysConsumeMouseWheel: false
    }
  };

  formattedConfig: string = '{}';
  editorHeight: string = '200px';

  ngOnInit(): void {
    this.updateFormattedConfig();
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['protocol'] && changes['protocol'].currentValue) {
      this.updateFormattedConfig();
    }
  }

  private updateFormattedConfig(): void {
    if (this.protocol?.config) {
      try {
        const configObj = typeof this.protocol.config === 'string' 
          ? JSON.parse(this.protocol.config) 
          : this.protocol.config;
        this.formattedConfig = JSON.stringify(configObj, null, 2);
      } catch (e) {
        logger.error('Failed to parse config:', e);
        this.formattedConfig = String(this.protocol.config);
      }
    } else {
      this.formattedConfig = '{\n  "message": "暂无配置信息"\n}';
    }
    this.calculateEditorHeight();
  }

  private calculateEditorHeight(): void {
    const lineCount = this.formattedConfig.split('\n').length;
    const calculatedHeight = lineCount * ProtocolDetailComponent.LINE_HEIGHT + ProtocolDetailComponent.PADDING;
    const clampedHeight = Math.max(
      ProtocolDetailComponent.MIN_HEIGHT,
      Math.min(calculatedHeight, ProtocolDetailComponent.MAX_HEIGHT)
    );
    this.editorHeight = `${clampedHeight}px`;
  }

  onEditorInit(editor: any): void {
    logger.info('Monaco Editor initialized', editor);
  }

  getRuntimeStateSeverity(): string {
    if (!this.protocol) return 'info';
    switch (this.protocol.runtimeState) {
      case 'RUNNING':
        return 'success';
      case 'STOPPED':
        return 'secondary';
      case 'ERROR':
        return 'danger';
      case 'STARTING':
        return 'warning';
      default:
        return 'info';
    }
  }

  getRuntimeStateText(): string {
    if (!this.protocol) return '';
    switch (this.protocol.runtimeState) {
      case 'RUNNING':
        return '运行中';
      case 'STOPPED':
        return '已停止';
      case 'ERROR':
        return '错误';
      case 'STARTING':
        return '启动中';
      default:
        return this.protocol.runtimeState;
    }
  }

  getDesiredStateText(): string {
    if (!this.protocol) return '';
    switch (this.protocol.desiredState) {
      case 'STARTED':
        return '启动';
      case 'STOPPED':
        return '停止';
      default:
        return this.protocol.desiredState;
    }
  }

  formatTimestamp(timestamp: number | null): string {
    if (!timestamp) return '-';
    return new Date(timestamp).toLocaleString('zh-CN');
  }
}