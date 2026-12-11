import { logger } from '../../../../core/services/logger.service';
import { Component, OnInit, OnDestroy, ChangeDetectionStrategy, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { CardModule } from 'primeng/card';
import { ButtonModule } from 'primeng/button';
import { TagModule } from 'primeng/tag';
import { DialogModule } from 'primeng/dialog';
import { DrawerModule } from 'primeng/drawer';
import { TreeModule } from 'primeng/tree';
import { TabViewModule } from 'primeng/tabview';
import { AccordionModule } from 'primeng/accordion';
import { DeviceService } from '../../services/device.service';
import { ProtocolService } from '../../../protocols/services/protocol.service';
import { Device, DeviceStatsResponse, DeviceListResponse, SetOfflineResponse, DeleteDeviceResponse, DeviceStatusData } from '../../models/device.model';
import { Protocol } from '../../../protocols/models/protocol.model';
import { MessageHandlerService } from '@core/handlers/message-handler.service';
import { DeviceStatusWebSocketService, DeviceStatusWebSocketState } from '../../services/device-status-websocket.service';
import { SensorThresholdEditorComponent } from '../../components/sensor-threshold-editor/sensor-threshold-editor.component';
import { Subject } from 'rxjs';
import { takeUntil } from 'rxjs/operators';
import { getProtocolTypeName } from '@core/constants/enums.constants';
import { TreeNode } from 'primeng/api';

interface DeviceHierarchy {
  mainController: Device;
  subControllers: Device[];
  sensors: Device[];
}

@Component({
  selector: 'app-devices-list',
  standalone: true,
  imports: [CommonModule, CardModule, ButtonModule, TagModule, DialogModule, DrawerModule, TreeModule, TabViewModule, AccordionModule, SensorThresholdEditorComponent],
  templateUrl: './devices-list.component.html',
  styleUrls: ['./devices-list.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class DevicesListComponent implements OnInit, OnDestroy {
  devices: Device[] = [];
  protocolInstances: Protocol[] = [];
  selectedTabIndex: number = 0;
  stats: DeviceStatsResponse | null = null;
  loading: boolean = true;
  detailVisible: boolean = false;
  deleteDialogVisible: boolean = false;
  selectedDevice: Device | null = null;
  wsConnected: boolean = false;
  deviceTreeNodes: TreeNode[] = [];
  private destroy$ = new Subject<void>();
  private pendingRefresh: boolean = false;
  private previousDeviceCount: number = 0;
  private refreshTimer: any = null;
  private devicesByInstanceCache = new Map<string, Device[]>();
  deviceHierarchies = new Map<string, DeviceHierarchy>();

  constructor(
    private deviceService: DeviceService,
    private protocolService: ProtocolService,
    private messageHandler: MessageHandlerService,
    private deviceStatusWsService: DeviceStatusWebSocketService,
    private cdr: ChangeDetectorRef
  ) {}

  ngOnInit(): void {
    this.loadProtocolInstances();
  }

  private loadProtocolInstances(): void {
    this.protocolService.getProtocols()
      .pipe(takeUntil(this.destroy$))
      .subscribe({
      next: (instances: Protocol[]) => {
        this.protocolInstances = instances || [];
        this.loadDevicesAndStats();
      },
      error: (err: any) => {
        this.messageHandler.showError('加载协议实例列表失败');
        this.loading = false;
        this.cdr.markForCheck();
      }
    });
  }

  private loadDevicesAndStats(): void {
    this.loading = true;
    this.deviceService.getAllDevices()
      .pipe(takeUntil(this.destroy$))
      .subscribe({
      next: (response: DeviceListResponse) => {
        this.devices = response.devices || [];
        // 🔗 级联补判：加载后立即纠正子设备在线状态
        // 协议规则：父设备离线 → 子设备 effectiveOnline = false
        this.applyCascadeOffline();
        this.buildDevicesByInstanceCache();
        this.buildDeviceHierarchies();
        this.loading = false;
        this.loadStats();
        this.connectWebSocket();
        this.cdr.markForCheck();
      },
      error: (err: any) => {
        this.messageHandler.showError('加载设备列表失败');
        this.loading = false;
        this.cdr.markForCheck();
      }
    });
  }

  /**
   * 🔗 级联补判：遍历设备列表，如果父设备离线，强制子设备也离线
   * 与 edge-conductor /api/devices 的 parent_online_map 和前端 deviceStore 的 reload 级联对齐
   */
  private applyCascadeOffline(): void {
    // 构建在线 map
    const onlineMap = new Map<string, boolean>();
    for (const d of this.devices) {
      const isOnline = d.online || d.status === 'fault';
      onlineMap.set(d.device_id, isOnline);
    }
    // 级联补判
    for (const d of this.devices) {
      if (d.parent_device_id && d.online) {
        let parentId: string | null = d.parent_device_id;
        let parentOnline = true;
        const visited = new Set<string>();
        while (parentId && !visited.has(parentId)) {
          visited.add(parentId);
          const pOnline = onlineMap.get(parentId);
          if (pOnline === undefined || !pOnline) {
            parentOnline = false;
            break;
          }
          const parent = this.devices.find(dev => dev.device_id === parentId);
          parentId = parent?.parent_device_id || null;
        }
        if (!parentOnline) {
          d.online = false;
          d.status = 'offline';
        }
      }
    }
  }

  private buildDevicesByInstanceCache(): void {
    this.devicesByInstanceCache.clear();
    this.protocolInstances.forEach(instance => {
      const instanceDevices = this.devices.filter(
        d => d.protocol_instance_code === instance.instanceCode
      );
      this.devicesByInstanceCache.set(instance.instanceCode, instanceDevices);
    });
    const unassignedDevices = this.devices.filter(
      d => !d.protocol_instance_code
    );
    this.devicesByInstanceCache.set('', unassignedDevices);
  }

  private buildDeviceHierarchies(): void {
    this.deviceHierarchies.clear();
    
    this.devices.forEach(device => {
      if (device.device_category === 'main_controller' || !device.parent_device_id) {
        this.deviceHierarchies.set(device.device_id, {
          mainController: device,
          subControllers: [],
          sensors: []
        });
      }
    });

    this.devices.forEach(device => {
      if (device.device_category === 'sub_controller' && device.parent_device_id) {
        const hierarchy = this.deviceHierarchies.get(device.parent_device_id);
        if (hierarchy) {
          hierarchy.subControllers.push(device);
        }
      }
    });

    this.devices.forEach(device => {
      if (device.device_category === 'sensor' && device.parent_device_id) {
        let hierarchy = this.deviceHierarchies.get(device.parent_device_id);
        if (hierarchy) {
          hierarchy.sensors.push(device);
        } else {
          for (const h of this.deviceHierarchies.values()) {
            const parentSubController = h.subControllers.find(
              sub => sub.device_id === device.parent_device_id
            );
            if (parentSubController) {
              h.sensors.push(device);
              break;
            }
          }
        }
      }
    });
  }

  getMainControllers(instanceCode: string): Device[] {
    const instanceDevices = this.devicesByInstanceCache.get(instanceCode) || [];
    return instanceDevices.filter(d => 
      d.device_category === 'main_controller' || !d.parent_device_id
    );
  }

  getSubControllers(mainControllerId: string): Device[] {
    return this.devices.filter(d => 
      d.parent_device_id === mainControllerId && d.device_category === 'sub_controller'
    );
  }

  getSensors(parentDeviceId: string): Device[] {
    return this.devices.filter(d => 
      d.parent_device_id === parentDeviceId && d.device_category === 'sensor'
    );
  }

  getDeviceHierarchy(mainControllerId: string): DeviceHierarchy | undefined {
    return this.deviceHierarchies.get(mainControllerId);
  }

  getOnlineCount(devices: Device[]): number {
    // 2026-07-08: "在线"不包含故障设备，故障设备单独显示
    // 🔗 级联判定：使用 effectiveOnline 确保父设备离线时子设备不计入在线
    return devices.filter(d => this.getEffectiveOnline(d) && !d.fault).length;
  }

  getFaultCount(devices: Device[]): number {
    return devices.filter(d => d.fault).length;
  }

  /**
   * 🔗 级联在线判定（与 edge-conductor is_device_online() 对齐）
   *
   * 协议层级：服务器(2) → 喷雾集控器(18) → 分控器(18001) → 传感器(18010-18031)
   * 规则：父设备离线 → 子设备 effectiveOnline = false
   * fault 状态视为在线（通讯故障但物理连接仍在，与 edge-conductor 一致）
   */
  getEffectiveOnline(device: Device): boolean {
    // 递归检查父设备链
    let current: Device | null = device;
    const visited = new Set<string>(); // 防环
    while (current) {
      if (visited.has(current.device_id)) break;
      visited.add(current.device_id);

      // fault 视为在线（与 edge-conductor is_device_online 一致）
      const isConsideredOnline = current.online || current.status === 'fault';

      if (!isConsideredOnline) return false; // 某级祖先离线 → 子设备强制离线

      // 无父设备（集控器/根设备）→ 在线性已确认
      if (!current.parent_device_id) break;
      current = this.devices.find(d => d.device_id === current!.parent_device_id) || null;
    }
    return true;
  }

  getCategoryLabel(category: string): string {
    const labels: Record<string, string> = {
      'main_controller': '集控器',
      'sub_controller': '分控器',
      'sensor': '传感器',
      'MainController': '集控器',
      'SubController': '分控器',
      'Sensor': '传感器'
    };
    return labels[category] || category;
  }

  /**
   * 设备状态三态标签（不再把"值不变"误报为红色"故障"）：
   *  - fault=true            → 故障（硬件/协议故障，红色）
   *  - data_state=data_stale → 数据异常（值死锁，疑似异常但非硬件故障，琥珀）
   *  - data_state=data_stable→ 数据稳定（环境稳定型，值不变属正常，蓝色）
   *  - online                → 在线
   *  - else                  → 离线
   */
  getNodeStatusLabel(node: any): string {
    const d = node?.data;
    if (!d) { return ''; }
    if (d.fault) { return '故障'; }
    if (d.data_state === 'data_stale') { return '数据异常'; }
    if (d.data_state === 'data_stable') { return '数据稳定'; }
    return d.online ? '在线' : '离线';
  }

  getNodeStatusClass(node: any): string {
    const d = node?.data;
    if (!d) { return 'offline'; }
    if (d.fault) { return 'fault'; }
    if (d.data_state === 'data_stale') { return 'data-stale'; }
    if (d.data_state === 'data_stable') { return 'data-stable'; }
    return d.online ? 'online' : 'offline';
  }

  getNodeStatusTooltip(node: any): string {
    const d = node?.data;
    if (!d) { return ''; }
    if (d.fault) { return d.fault_reason ? `故障原因: ${d.fault_reason}` : '设备存在故障'; }
    if (d.data_state === 'data_stale') { return '数值长时间无变化，疑似数据死锁（非硬件故障，请关注）'; }
    if (d.data_state === 'data_stable') { return '环境稳定型传感器，数值不变属正常'; }
    return d.online ? '设备在线' : '设备离线';
  }

  getCategoryIcon(category: string): string {
    const icons: Record<string, string> = {
      'main_controller': 'pi-server',
      'sub_controller': 'pi-sitemap',
      'sensor': 'pi-chart-line',
      'MainController': 'pi-server',
      'SubController': 'pi-sitemap',
      'Sensor': 'pi-chart-line'
    };
    return icons[category] || 'pi-microchip';
  }

  hasProductIcon(device: Device): boolean {
    return !!device.product_icon && device.product_icon.trim().length > 0;
  }

  ngOnDestroy(): void {
    if (this.refreshTimer) {
      clearTimeout(this.refreshTimer);
      this.refreshTimer = null;
    }
    this.destroy$.next();
    this.destroy$.complete();
    this.deviceStatusWsService.disconnect();
  }

  private connectWebSocket(): void {
    this.deviceStatusWsService.connect().subscribe();

    this.deviceStatusWsService.getConnectionState()
      .pipe(takeUntil(this.destroy$))
      .subscribe(state => {
        this.wsConnected = state === DeviceStatusWebSocketState.CONNECTED;
        this.cdr.markForCheck();
      });

    this.deviceStatusWsService.getMessages()
      .pipe(takeUntil(this.destroy$))
      .subscribe(message => {
        logger.info('🔔 WebSocket 收到消息:', message);
        logger.info('🔔 消息类型:', message.type);

        if (message.type === 'device_status' && message.data) {
          this.handleDeviceStatusMessage(message.data);
        }
        this.cdr.markForCheck();
      });
  }

  private handleDeviceStatusMessage(message: DeviceStatusData): void {
    logger.info('📋 处理设备状态消息:', {
      device_id: message.device_id,
      online: message.online,
      last_heartbeat: message.last_heartbeat,
      fault: message.fault,
      fault_reason: message.fault_reason
    });

    const deviceIndex = this.devices.findIndex(d => d.device_id === message.device_id);
    logger.info('🔍 设备索引:', deviceIndex, '当前设备列表长度:', this.devices.length);

    if (deviceIndex !== -1) {
      const device = this.devices[deviceIndex];
      const wasOnline = device.online;
      const wasFault = device.fault;
      const wasDataState = device.data_state;

      // 🔗 级联补判：如果父设备离线，但后端推 online=true（残留数据），强制纠正
      // 协议规则：父设备离线 → 子设备必离线（集控器是子设备的通信网关）
      let effectiveOnline = message.online;
      if (effectiveOnline && device.parent_device_id) {
        const parent = this.devices.find(d => d.device_id === device.parent_device_id);
        if (parent) {
          const parentIsOnline = parent.online || parent.status === 'fault';
          if (!parentIsOnline) {
            effectiveOnline = false;
          }
        }
      }

      device.online = effectiveOnline;
      device.last_heartbeat = message.last_heartbeat;
      if (message.connection_id !== undefined) {
        device.connection_id = message.connection_id;
      }
      // 离线广播也触发一次列表刷新（防抖），
      // 让后端已删除的设备（如幽灵分控器）从界面消失，而不是残留为离线项
      if (!effectiveOnline && !this.pendingRefresh) {
        this.pendingRefresh = true;
        this.refreshTimer = setTimeout(() => {
          this.loadDevices();
          this.pendingRefresh = false;
          this.refreshTimer = null;
        }, 100);
      }
      // 更新 fault/status 字段（仅在消息明确携带 fault 信息时更新，避免 tag_values 消息覆盖）
      if (message.fault !== undefined && message.fault !== null) {
        device.fault = message.fault;
      }
      if (message.fault_reason !== undefined && message.fault_reason !== null) {
        device.fault_reason = message.fault_reason;
      }
      // 数据态：仅在消息明确携带时更新（避免 tag_values 类消息覆盖已有状态）
      if (message.data_state !== undefined) {
        device.data_state = message.data_state ?? null;
      }
      // 2026-07-08: 更新 status 字段，确保与 fault 状态一致
      if (device.fault) {
        device.status = 'fault';
      } else if (device.online) {
        device.status = 'online';
      } else {
        device.status = 'offline';
      }

      this.updateDeviceInCache(device);

      logger.info('✅ 更新设备状态:', {
        device_id: device.device_id,
        wasOnline,
        wasFault,
        nowOnline: device.online,
        nowFault: device.fault,
        status: device.status
      });

      // 🔗 级联联动：如果该设备是集控器且刚离线，级联将所有子设备也标记离线
      // 协议：集控器离线 → 分控器、传感器全部离线
      if (!effectiveOnline && !device.parent_device_id) {
        const childIds = this.devices
          .filter(d => d.parent_device_id === message.device_id && d.online)
          .map(d => d.device_id);
        if (childIds.length > 0) {
          for (const childId of childIds) {
            const child = this.devices.find(d => d.device_id === childId);
            if (child) {
              child.online = false;
              child.status = 'offline';
            }
          }
          this.buildDeviceHierarchies();
          logger.info(`🔗 级联联动：集控器 ${message.device_id} 离线，${childIds.length} 个子设备同步离线`);
        }
      }

      // 仅在真正离线时触发统计更新和提示（故障设备 online=true，不算离线）
      if (wasOnline !== effectiveOnline) {
        this.updateStats(effectiveOnline ? 1 : -1, effectiveOnline ? -1 : 1);

        this.messageHandler.showInfo(
          `设备 ${message.device_id} ${effectiveOnline ? '上线' : '离线'}`
        );
      } else if (wasFault !== device.fault && device.fault) {
        // 从正常变为故障
        this.messageHandler.showInfo(
          `设备 ${message.device_id} 故障: ${device.fault_reason || '未知原因'}`
        );
        this.loadStats();
      } else if (wasDataState !== device.data_state && device.data_state === 'data_stale') {
        // 数据态变化：非稳定型传感器值死锁（疑似异常但非硬件故障），仅提示不计入故障
        this.messageHandler.showInfo(
          `设备 ${message.device_id} 数据异常: 数值长时间无变化（疑似数据死锁，非硬件故障）`
        );
      }
    } else if (message.online && !this.pendingRefresh) {
      logger.info('🆕 新设备上线，刷新列表');
      this.pendingRefresh = true;
      this.refreshTimer = setTimeout(() => {
        this.loadDevices();
        this.pendingRefresh = false;
        this.refreshTimer = null;
      }, 100);
    } else {
      logger.info('⚠️ 设备不在列表中且离线，忽略');
    }

    const currentDeviceCount = this.devices.length;
    if (currentDeviceCount !== this.previousDeviceCount) {
      logger.info(`📊 设备数量变化: ${this.previousDeviceCount} -> ${currentDeviceCount}`);
      this.loadStats();
    }
    this.previousDeviceCount = currentDeviceCount;
  }

  private updateDeviceInCache(device: Device): void {
    const instanceCode = device.protocol_instance_code || '';
    const cachedDevices = this.devicesByInstanceCache.get(instanceCode);
    if (cachedDevices) {
      const idx = cachedDevices.findIndex(d => d.device_id === device.device_id);
      if (idx !== -1) {
        cachedDevices[idx] = device;
      }
    }
  }

  private updateStats(onlineDelta: number, offlineDelta: number): void {
    this.loadStats();
  }

  loadDevices(): void {
    this.loading = true;
    this.deviceService.getAllDevices()
      .pipe(takeUntil(this.destroy$))
      .subscribe({
      next: (response: DeviceListResponse) => {
        this.devices = response.devices || [];
        this.buildDevicesByInstanceCache();
        this.buildDeviceHierarchies();
        this.loading = false;

        const currentDeviceCount = this.devices.length;
        if (currentDeviceCount !== this.previousDeviceCount) {
          logger.info(`📊 设备数量变化: ${this.previousDeviceCount} -> ${currentDeviceCount}`);
          this.loadStats();
        }
        this.previousDeviceCount = currentDeviceCount;
        this.cdr.markForCheck();
      },
      error: (err: any) => {
        this.messageHandler.showError('加载设备列表失败');
        this.loading = false;
        this.cdr.markForCheck();
      }
    });
  }

  loadStats(): void {
    this.deviceService.getDeviceStats()
      .pipe(takeUntil(this.destroy$))
      .subscribe({
      next: (response: DeviceStatsResponse) => {
        logger.info('📊 [Stats诊断] stats响应:', JSON.stringify(response, null, 2));
        logger.info('📊 [Stats诊断] 设备列表状态对比:');
        this.devices.forEach(d => {
          logger.info(`  device_id=${d.device_id}, category=${d.device_category}, online=${d.online}, status=${d.status}, fault=${d.fault}`);
        });
        this.stats = response;
        this.cdr.markForCheck();
      },
      error: (err: any) => {
        logger.error('加载设备统计失败', err);
        this.cdr.markForCheck();
      }
    });
  }

  viewDevice(device: Device): void {
    this.selectedDevice = device;
    this.buildDeviceTreeNodes(device);
    this.detailVisible = true;
  }

  buildDeviceTreeNodes(device: Device): void {
    this.deviceTreeNodes = [];
    
    const hierarchy = this.deviceHierarchies.get(device.device_id);
    
    if (hierarchy) {
      hierarchy.subControllers.forEach(sub => {
        const subSensors = this.devices.filter(d => 
          d.parent_device_id === sub.device_id && d.device_category === 'sensor'
        );
        
        const subNode: TreeNode = {
          label: sub.product_name || sub.device_id,
          data: sub,
          icon: 'pi pi-sitemap',
          expanded: true,
          children: subSensors.map(sensor => ({
            label: sensor.product_name || sensor.device_id,
            data: sensor,
            icon: 'pi pi-chart-line',
            children: []
          }))
        };
        this.deviceTreeNodes.push(subNode);
      });

      const directSensors = hierarchy.sensors.filter(s => 
        !hierarchy.subControllers.some(sub => sub.device_id === s.parent_device_id)
      );
      
      directSensors.forEach(sensor => {
        this.deviceTreeNodes.push({
          label: sensor.product_name || sensor.device_id,
          data: sensor,
          icon: 'pi pi-chart-line',
          children: []
        });
      });
    }
  }

  setOffline(device: Device): void {
    this.deviceService.setDeviceOffline(device.device_id)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
      next: (response: SetOfflineResponse) => {
        if (response.success) {
          this.messageHandler.showSuccess(`设备 ${device.device_id} 已设置为离线`);
          device.online = false;
          this.loadStats();
        } else {
          this.messageHandler.showError(response.message);
        }
        this.cdr.markForCheck();
      },
      error: (err: any) => {
        this.messageHandler.showError(`设置设备离线失败: ${err.message}`);
        this.cdr.markForCheck();
      }
    });
  }

  confirmDelete(device: Device): void {
    this.selectedDevice = device;
    this.deleteDialogVisible = true;
  }

  deleteDevice(): void {
    if (!this.selectedDevice) return;

    this.deviceService.deleteDevice(this.selectedDevice.device_id)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
      next: (response: DeleteDeviceResponse) => {
        if (response.success) {
          this.messageHandler.showSuccess(`设备 ${this.selectedDevice?.device_id} 已删除`);
          this.devices = this.devices.filter(d => d.device_id !== this.selectedDevice?.device_id);
          this.buildDevicesByInstanceCache();
          this.buildDeviceHierarchies();
          this.loadStats();
        } else {
          this.messageHandler.showError(response.message);
        }
        this.deleteDialogVisible = false;
        this.selectedDevice = null;
        this.cdr.markForCheck();
      },
      error: (err: any) => {
        this.messageHandler.showError(`删除设备失败: ${err.message}`);
        this.deleteDialogVisible = false;
        this.cdr.markForCheck();
      }
    });
  }

  getStatusText(online: boolean): string {
    return online ? '在线' : '离线';
  }

  getStatusClass(online: boolean): string {
    return online ? 'status-online' : 'status-offline';
  }

  // 2026-07-08: 区分在线/故障/离线三种状态显示
  // 🔗 级联判定：使用 effectiveOnline 确保父设备离线时子设备显示为离线
  getDeviceStatusText(device: Device): string {
    if (device.fault && this.getEffectiveOnline(device)) return '故障';
    if (this.getEffectiveOnline(device)) return '在线';
    return '离线';
  }

  getDeviceStatusClass(device: Device): string {
    if (device.fault && this.getEffectiveOnline(device)) return 'status-fault';
    if (this.getEffectiveOnline(device)) return 'status-online';
    return 'status-offline';
  }

  getProtocolTypeText(protocolType: number | null): string {
    return getProtocolTypeName(protocolType);
  }

  getDevicesByInstance(instanceCode: string): Device[] {
    return this.devicesByInstanceCache.get(instanceCode) || [];
  }

  getInstanceStats(instanceCode: string): { total: number; online: number; offline: number } {
    const instanceDevices = this.getDevicesByInstance(instanceCode);
    return {
      total: instanceDevices.length,
      online: instanceDevices.filter(d => this.getEffectiveOnline(d)).length,
      offline: instanceDevices.filter(d => !this.getEffectiveOnline(d)).length
    };
  }

  getProtocolInstanceName(instanceCode: string): string {
    const instance = this.protocolInstances.find(i => i.instanceCode === instanceCode);
    return instance ? instance.instanceName : instanceCode;
  }

  getRelativeTime(dateString: string | null): string {
    if (!dateString) return '-';
    
    const date = new Date(dateString);
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffSeconds = Math.floor(diffMs / 1000);
    const diffMinutes = Math.floor(diffSeconds / 60);
    const diffHours = Math.floor(diffMinutes / 60);
    const diffDays = Math.floor(diffHours / 24);

    if (diffSeconds < 60) {
      return '刚刚';
    } else if (diffMinutes < 60) {
      return `${diffMinutes}分钟前`;
    } else if (diffHours < 24) {
      return `${diffHours}小时前`;
    } else if (diffDays < 7) {
      return `${diffDays}天前`;
    } else {
      return date.toLocaleDateString('zh-CN', { 
        year: 'numeric', 
        month: '2-digit', 
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit'
      });
    }
  }

  copyDeviceId(deviceId: string): void {
    navigator.clipboard.writeText(deviceId).then(() => {
      this.messageHandler.showSuccess('设备ID已复制到剪贴板');
    }).catch(() => {
      this.messageHandler.showError('复制失败');
    });
  }

  /** 2026-06-15 传感器阈值保存回调：把更新同步回缓存中的 devices 数组，避免重新拉取 */
  onSensorSaved(updated: Device): void {
    const idx = this.devices.findIndex(d => d.device_id === updated.device_id);
    if (idx >= 0) {
      this.devices[idx] = { ...this.devices[idx], ...updated };
      this.buildDevicesByInstanceCache();
      this.buildDeviceHierarchies();
    }
    if (this.selectedDevice?.device_id === updated.device_id) {
      this.selectedDevice = { ...this.selectedDevice, ...updated };
    }
    this.cdr.markForCheck();
  }
}
