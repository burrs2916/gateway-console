import { Component, Input, Output, EventEmitter, ViewEncapsulation } from '@angular/core';
import { DrawerModule } from 'primeng/drawer';
import { ButtonModule } from 'primeng/button';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { trigger, state, style, transition, animate } from '@angular/animations';

export interface MenuItem {
    label: string;
    icon: string;
    route: string;
    subItems?: MenuItem[];
    expanded?: boolean; // 控制子菜单展开/收起状态
}

@Component({
    selector: 'app-sidebar',
    standalone: true,
    imports: [DrawerModule, ButtonModule, CommonModule, RouterModule],
    templateUrl: './sidebar.component.html',
    styleUrls: ['./sidebar.component.scss'],
    encapsulation: ViewEncapsulation.None,
    animations: [
        trigger('submenuAnimation', [
            state('collapsed', style({
                height: '0',
                opacity: '0',
                overflow: 'hidden'
            })),
            state('expanded', style({
                height: '*',
                opacity: '1',
                overflow: 'hidden'
            })),
            transition('collapsed <=> expanded', [
                animate('0.3s ease-in-out')
            ])
        ])
    ]
})
export class SidebarComponent {
    @Input() visible: boolean = false;
    @Output() visibleChange = new EventEmitter<boolean>();
    @Output() menuSelected = new EventEmitter<MenuItem>();

    menuItems: MenuItem[] = [
        { label: '仪表盘', icon: 'pi pi-home', route: 'dashboard' },
        { label: '协议管理', icon: 'pi pi-globe', route: 'protocols' },
        { label: '设备管理', icon: 'pi pi-box', route: 'devices' },
        { label: '数据监控', icon: 'pi pi-chart-bar', route: 'monitoring' },
        { 
            label: '系统设置', 
            icon: 'pi pi-cog', 
            route: '', // 不跳转
            subItems: [
                { label: '系统配置信息', icon: 'pi pi-info-circle', route: 'settings/config-info' },
                { label: '系统MQTT管理', icon: 'pi pi-share-alt', route: 'settings/mqtt-management' }
            ],
            expanded: false // 控制子菜单展开/收起状态
        }
    ];

    closeDrawer(): void {
        this.visibleChange.emit(false);
    }

    onMenuClick(item: MenuItem): void {
        this.menuSelected.emit(item);
        
        // 如果有子菜单，切换展开/收起状态
        if (item.subItems && item.subItems.length > 0) {
            item.expanded = !item.expanded;
        }
        // 不再自动关闭sidebar，只在点击外部区域或关闭按钮时关闭
    }
}
