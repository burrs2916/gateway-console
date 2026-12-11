import { Component, EventEmitter, Output, Input, OnChanges, SimpleChanges } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ButtonModule } from 'primeng/button';
import { SplitButtonModule } from 'primeng/splitbutton';
import { MenuItem } from 'primeng/api';
import { ConfigSection } from '@features/settings/models/config.model';

/**
 * 配置导出组件
 * 
 * 支持导出全部配置为不同格式（TOML、JSON、YAML）
 */
@Component({
  selector: 'app-config-export',
  standalone: true,
  imports: [
    CommonModule,
    ButtonModule,
    SplitButtonModule
  ],
  template: `
    <div class="config-export">
      <p-splitbutton 
        label="导出配置" 
        icon="pi pi-download" 
        [disabled]="!hasConfigData"
        (onClick)="exportAll('toml')"
        [model]="exportMenuItems"
        [styleClass]="'export-split-button'">
      </p-splitbutton>
    </div>
  `,
  styles: [`
    .config-export {
      display: inline-block;
    }
    
    :host ::ng-deep .export-split-button {
      background-color: var(--primary-color);
      border-color: var(--primary-color);
    }
    
    :host ::ng-deep .export-split-button:hover {
      background-color: var(--primary-hover-color);
      border-color: var(--primary-hover-color);
    }
    
    :host ::ng-deep .export-split-button:disabled {
      background-color: var(--secondary-color);
      border-color: var(--secondary-color);
    }
    
    :host ::ng-deep .p-splitbutton {
      border-radius: 6px;
      box-shadow: 0 2px 4px rgba(0, 0, 0, 0.1);
    }
    
    :host ::ng-deep .p-splitbutton .p-menu {
      border: 1px solid var(--border-color);
      border-radius: 6px;
      box-shadow: 0 4px 6px rgba(0, 0, 0, 0.1);
    }
    
    :host ::ng-deep .p-menuitem {
      color: var(--text-color);
      border-radius: 4px;
      margin: 2px 4px;
    }
    
    :host ::ng-deep .p-menuitem:hover {
      background-color: var(--primary-light-color);
      color: var(--primary-color);
    }
    
    :host ::ng-deep .p-menuitem .p-menuitem-icon {
      color: var(--primary-color);
      margin-right: 8px;
    }
  `]
})
export class ConfigExportComponent implements OnChanges {
  @Output() export = new EventEmitter<{ format: string; sections?: string[] }>();

  @Input() configSections: ConfigSection[] = [];

  get hasConfigData(): boolean {
    return this.configSections && this.configSections.length > 0;
  }

  exportMenuItems: MenuItem[] = [];

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['configSections']) {
      this.updateExportMenuItems();
    }
  }

  private updateExportMenuItems(): void {
    if (!this.hasConfigData) {
      this.exportMenuItems = [];
      return;
    }

    this.exportMenuItems = [
      {
        label: 'JSON格式',
        icon: 'pi pi-file',
        command: () => this.exportAll('json')
      },
      {
        label: 'YAML格式',
        icon: 'pi pi-file',
        command: () => this.exportAll('yaml')
      }
    ];
  }

  exportAll(format: string): void {
    this.export.emit({
      format,
      sections: this.configSections.map(s => s.title)
    });
  }
}