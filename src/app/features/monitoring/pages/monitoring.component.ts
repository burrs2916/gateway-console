import { logger } from '../../../core/services/logger.service';
import { Component, OnInit, OnDestroy, ChangeDetectionStrategy, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { CardModule } from 'primeng/card';
import { ButtonModule } from 'primeng/button';
import { TabViewModule } from 'primeng/tabview';
import { TableModule } from 'primeng/table';
import { TagModule } from 'primeng/tag';
import { DatePickerModule } from 'primeng/datepicker';
import { InputTextModule } from 'primeng/inputtext';
import { SelectModule } from 'primeng/select';
import { DialogModule } from 'primeng/dialog';
import { DrawerModule } from 'primeng/drawer';
import { ToggleSwitchModule } from 'primeng/toggleswitch';
import { InputNumberModule } from 'primeng/inputnumber';
import { TooltipModule } from 'primeng/tooltip';
import { Subject } from 'rxjs';
import { takeUntil } from 'rxjs/operators';
import { MessageHandlerService } from '@core/handlers/message-handler.service';
import { HistoryService } from '../services/history.service';
import { SensorSparklineComponent } from '../components/sensor-sparkline';
import {
  SensorPoint,
  EventItem,
  SystemEventItem,
  SensorHistoryResponse,
  EventHistoryResponse,
  SystemHistoryResponse,
} from '../models/history.model';
import {
  DeviceStatusWebSocketService,
  DeviceStatusWebSocketState,
} from '../../devices/services/device-status-websocket.service';
import { DeviceService } from '../../devices/services/device.service';
import { Device } from '../../devices/models/device.model';
import { ProtocolService } from '../../protocols/services/protocol.service';
import { Protocol } from '../../protocols/models/protocol.model';
import { ProductMetadataService } from '../services/product-metadata.service';

/** 历史趋势层级导航节点：集控器 → 分控器 → 传感器 */
interface HierarchyNode {
  mainId: string;
  mainName: string;
  mainDevice: Device | null;
  subs: {
    subId: string;
    subName: string;
    subDevice: Device | null;
    sensorIds: string[];
  }[];
}

@Component({
  selector: 'app-monitoring',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    CardModule,
    ButtonModule,
    TabViewModule,
    TableModule,
    TagModule,
    DatePickerModule,
    InputTextModule,
    SelectModule,
    DialogModule,
    DrawerModule,
    ToggleSwitchModule,
    InputNumberModule,
    TooltipModule,
    SensorSparklineComponent,
  ],
  templateUrl: './monitoring.component.html',
  styleUrls: ['./monitoring.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MonitoringComponent implements OnInit, OnDestroy {
  private destroy$ = new Subject<void>();

  // ── 当前激活的 Tab 索引 ──
  // Tab 0: 采集配置（pi-sliders-h）- 配置管理
  // Tab 1: 实时监控（pi-bolt）- 传感器卡片网格 + WebSocket实时数据
  // Tab 2: 历史趋势（pi-chart-line）- 传感器历史查询 + 图表
  // Tab 3: 设备事件（pi-bell）- 事件列表
  // Tab 4: 系统事件（pi-server）- 系统事件列表
  activeTabIndex = 0;

  // 实时走秒时钟（参照用）
  liveClock: string = '';
  private clockTimer: any = null;

  // ── 状态处理（三态互斥）──
  loading = false;
  error: string | null = null;

  latestLoading = false;

  // ── 统计卡片数据（按传感器类型动态分组）──
  sensorTypeStats: { type: string; label: string; total: number; online: number; offline: number }[] = [];

  // ── 实时概览 ──
  sensorLatest: any[] = [];

  // ── WebSocket 实时推送 ──
  wsConnected = false;
  // sensorLatest 改为 WebSocket 推送的实时数据
  // 保留 sensorLatest 数组，但数据来源改为 WebSocket 推送
  private sensorMap = new Map<string, any>(); // device_id -> 传感器数据
  // 每个传感器的最近30个数值（用于迷你趋势图）
  // 存储 {value, ts} 数组，sparkline 同时拿到值和时间用于 x 轴标签
  private sensorTrendMap = new Map<string, { value: number; ts: string }[]>();
  // 已加载过历史趋势的设备集合（避免重复请求）
  private trendLoadedSet = new Set<string>();
  // 迷你图最大数据点数量
  private readonly TREND_MAX_POINTS = 30;

  // ── 设备信息缓存（用于显示设备层级关系）──
  // device_id -> Device（包含 product_name、device_category、parent_device_id 等）
  private deviceInfoMap = new Map<string, Device>();
  /** GreptimeDB 最新值缓存：设备注册表未加载完时暂存，待 reconcile 后处理 */
  private pendingLatestRaw: any[] | null = null;
  // 集控器列表（main_controller，用于显示层级关系）
  private mainControllers: Device[] = [];

  // ── 时间范围（默认最近 24 小时）──
  dateRange: Date[] = [];

  // ── 传感器历史 ──
  sensorLoading = false;
  sensorPoints: SensorPoint[] = [];
  sensorDeviceId: string | null = null;
  sensorType: string | null = null;
  sensorDeviceOptions: { label: string; value: string }[] = [];
  sensorDeviceLabelMap: Record<string, string> = {};
  /** 预计算的传感器层级映射（deviceId → 分控器/集控器名称），避免表格每行重复查找 */
  sensorHierarchyMap: Record<string, { sub: string; main: string }> = {};

  // ── 历史趋势层级导航（集控器 tabs → 分控器 buttons → 传感器数据） ──
  historyHierarchy: HierarchyNode[] = [];
  selectedMainControllerId: string | null = null;
  selectedSubControllerId: string | null = null;

  // ── 自定义悬浮详情面板 ──
  hoverTooltipVisible = false;
  hoverTooltipX = 0;
  hoverTooltipY = 0;
  hoverMainNode: HierarchyNode | null = null;
  hoverSubNode: HierarchyNode['subs'][0] | null = null;
  private hoverTimer: any = null;

  // ── 历史趋势卡片数据（平铺：每张卡 = 一个传感器） ──
  historyCards: {
    deviceId: string;
    sensorType: string;
    typeName: string;
    icon: string;
    color: string;
    unit: string;
    values: number[];
    timestamps: string[];
    /** 每个采样点的状态码（8=故障），仅布尔传感器有值 */
    statusCodes: (number | undefined)[];
    min: number;
    max: number;
    avg: number;
    latest: number;
    total: number;
  }[] = [];

  sensorTypeOptions = [
    { label: '全部', value: null },
    { label: '粉尘', value: 'dust' },
    { label: '风速', value: 'windSpeed' },
    { label: '风压', value: 'windPressure' },
    { label: 'CH4', value: 'ch4' },
    { label: 'CO', value: 'co' },
    { label: '温度', value: 'temperature' },
    { label: '流量计', value: 'flowMeter' },
    { label: '压力泵', value: 'pump' },
    { label: '皮带', value: 'belt' },
    // 报警传感器类型
    { label: '红外', value: 'infrared' },
    { label: '触控', value: 'touch' },
    { label: '烟雾', value: 'smoke' },
    { label: '振动', value: 'vibration' },
    { label: '火焰', value: 'flame' },
    { label: '割煤机位置', value: 'shearerPosition' },
    { label: '移架', value: 'shieldAdvance' },
    { label: '落架', value: 'shieldLower' },
    { label: '放顶煤', value: 'topCoalCaving' },
    { label: '煤机运行方向', value: 'coalMachine.motionDirection' },
    { label: '清洗', value: 'coalMachine.clean' },
  ];

  /** 传感器类型按钮组数据（动态：只展示已连接设备的传感器类型） */
  sensorTypeButtonOptions: { label: string; value: string; icon: string; color: string }[] = [];

  // ── 快捷时间区间 ──
  quickRanges = [
    { key: '10m', label: '10分钟', minutes: 10 },
    { key: '30m', label: '30分钟', minutes: 30 },
    { key: '1h',  label: '1小时',  minutes: 60 },
    { key: '6h',  label: '6小时',  minutes: 360 },
    { key: '12h', label: '12小时', minutes: 720 },
    { key: '1d',  label: '1天',    minutes: 1440 },
  ];
  activeRange: string = '30m';

  // ── 设备事件 ──
  eventLoading = false;
  eventError: string | null = null;
  eventTotal = 0;
  events: EventItem[] = [];
  eventDeviceId: string | null = null;
  eventType: string | null = null;
  eventLevel: string | null = null;
  eventDeviceOptions: { label: string; items: { label: string; value: string }[] }[] = [];

  eventTypeOptions = [
    { label: '全部', value: null },
    { label: '上线', value: 'online' },
    { label: '重连', value: 'reconnect' },
    { label: '离线', value: 'offline' },
    { label: '状态变化', value: 'status_change' },
    { label: '报警触发', value: 'alarm_trigger' },
    { label: '报警清除', value: 'alarm_clear' },
    { label: '配置变更', value: 'config_change' },
    { label: '故障', value: 'fault' },
  ];

  eventLevelOptions = [
    { label: '全部', value: null },
    { label: '信息', value: 'info' },
    { label: '警告', value: 'warn' },
    { label: '错误', value: 'error' },
  ];

  // ── 系统事件 ──
  systemLoading = false;
  systemEventError: string | null = null;
  systemEventTotal = 0;
  systemEvents: SystemEventItem[] = [];
  systemDeviceId = '';
  systemLevel: string | null = null;

  systemLevelOptions = [
    { label: '全部', value: null },
    { label: '信息', value: 'info' },
    { label: '警告', value: 'warn' },
    { label: '错误', value: 'error' },
  ];

  // ── 采集配置 ──
  configLoading = false;
  collectionConfigs: any[] = [];
  showCollectionConfigDialog = false;
  editingConfig: any = null;
  configSaving = false;
  // 设备列表加载状态（用于判断下拉选项是否已就绪）
  deviceListLoading = false;

  configSensorTypeOptions = [
    { label: '所有类型', value: null },
    { label: '粉尘', value: 'dust' },
    { label: '风速', value: 'windSpeed' },
    { label: '风压', value: 'windPressure' },
    { label: 'CH4', value: 'ch4' },
    { label: 'CO', value: 'co' },
    { label: '温度', value: 'temperature' },
    { label: '流量计', value: 'flowMeter' },
    { label: '压力泵', value: 'pump' },
    { label: '皮带', value: 'belt' },
    // 报警传感器类型
    { label: '红外', value: 'infrared' },
    { label: '触控', value: 'touch' },
    { label: '烟雾', value: 'smoke' },
    { label: '振动', value: 'vibration' },
    { label: '火焰', value: 'flame' },
    { label: '割煤机位置', value: 'shearerPosition' },
    { label: '移架', value: 'shieldAdvance' },
    { label: '落架', value: 'shieldLower' },
    { label: '放顶煤', value: 'topCoalCaving' },
    { label: '煤机运行方向', value: 'coalMachine.motionDirection' },
    { label: '清洗', value: 'coalMachine.clean' },
  ];

  // ── 协议实例映射（instance_code -> instance_name）──
  private protocolNameMap = new Map<string, string>();

  // ── 报警传感器类型映射 ──
  // product_code → { key: 英文标识, label: 中文标签 }
  // 与后端 data_processor.rs alarm_name_to_code 保持一致
  static readonly ALARM_PRODUCT_CODE_MAP: Record<number, { key: string; label: string }> = {
    18020: { key: 'shearerPosition', label: '割煤机位置' },
    18021: { key: 'shieldAdvance',   label: '移架' },
    18022: { key: 'shieldLower',     label: '落架' },
    18023: { key: 'topCoalCaving',   label: '放顶煤' },
    18024: { key: 'smoke',           label: '烟雾' },
    18026: { key: 'infrared',        label: '红外' },
    18027: { key: 'touch',           label: '触控' },
    18028: { key: 'vibration',       label: '振动' },
    18031: { key: 'flame',           label: '火焰' },
  };

  // 中文传感器类型名 → 英文 key（用于 API 返回的 sensor_type 字段归一化）
  static readonly ALARM_SENSOR_TYPE_MAP: Record<string, string> = {
    '割煤机位置': 'shearerPosition',
    '移架': 'shieldAdvance',
    '落架': 'shieldLower',
    '放顶煤': 'topCoalCaving',
    '烟雾': 'smoke',
    '红外': 'infrared',
    '触控': 'touch',
    '振动': 'vibration',
    '火焰': 'flame',
  };

  /** 根据 product_code 获取报警传感器英文 key，未知返回 null */
  private getAlarmKeyByProductCode(productCode: number): string | null {
    return MonitoringComponent.ALARM_PRODUCT_CODE_MAP[productCode]?.key ?? null;
  }

  /** 根据中文传感器类型名获取报警传感器英文 key，未知返回 null */
  private getAlarmKeyByTypeName(typeName: string): string | null {
    if (!typeName) return null;
    // 先精确匹配
    if (MonitoringComponent.ALARM_SENSOR_TYPE_MAP[typeName]) {
      return MonitoringComponent.ALARM_SENSOR_TYPE_MAP[typeName];
    }
    // 模糊匹配：去掉数字后缀
    const base = typeName.replace(/\d+$/, '');
    return MonitoringComponent.ALARM_SENSOR_TYPE_MAP[base] ?? null;
  }

  /** 判断一个 item 是否为报警传感器（通过 sensor_type 或 product_code 判断） */
  isAlarmSensor(item: any): boolean {
    if (!item) return false;
    // 1. 检查 sensor_type 是否是已知的报警类型
    const st = item.sensor_type || '';
    if (MonitoringComponent.ALARM_SENSOR_TYPE_MAP[st] || MonitoringComponent.ALARM_SENSOR_TYPE_MAP[st.replace(/\d+$/, '')]) {
      return true;
    }
    // 2. 检查 product_code 是否是已知的报警产品
    const pc = Number(item.product_code);
    if (pc && MonitoringComponent.ALARM_PRODUCT_CODE_MAP[pc]) {
      return true;
    }
    // 3. 检查 device_id 是否含 _a 段（报警传感器 device_id 格式: {main}_{sub}_a{bit}）
    if (/_a\d+$/.test(item.device_id || '')) {
      return true;
    }
    return false;
  }

  /** 获取报警传感器的报警状态标签 */
  getAlarmStatusLabel(item: any): string {
    if (item.alarm_state === true || item.final_value === 1 || item.final_value === 1.0) return '触发';
    if (item.sensor_status_code && item.sensor_status_code !== 0) return '故障';
    return '正常';
  }

  /** 获取报警传感器状态的 Tag severity */
  getAlarmStatusSeverity(item: any): 'success' | 'danger' | 'warn' {
    if (item.alarm_state === true || item.final_value === 1 || item.final_value === 1.0) return 'danger';
    if (item.sensor_status_code && item.sensor_status_code !== 0) return 'warn';
    return 'success';
  }

  /** 获取报警传感器状态的 CSS class */
  getAlarmStatusClass(item: any): string {
    if (item.alarm_state === true || item.final_value === 1 || item.final_value === 1.0) return 'triggered';
    if (item.sensor_status_code && item.sensor_status_code !== 0) return 'fault';
    return 'normal';
  }

  /** 获取报警传感器的 sensorStatusCode 描述 */
  getAlarmStatusCodeDesc(item: any): string {
    const code = item.sensor_status_code;
    if (code == null || code === 0) return '';
    if (code === 0x08) return '父设备通讯故障';
    return `状态码: 0x${code.toString(16).toUpperCase().padStart(2, '0')}`;
  }

  constructor(
    private historyService: HistoryService,
    private deviceStatusWsService: DeviceStatusWebSocketService,
    private deviceService: DeviceService,
    private protocolService: ProtocolService,
    private messageHandler: MessageHandlerService,
    private productMetadata: ProductMetadataService,
    private cdr: ChangeDetectorRef,
  ) {}

  ngOnInit(): void {
    const now = new Date();
    const yesterday = new Date(now.getTime() - 24 * 60 * 60 * 1000);
    this.dateRange = [yesterday, now];
    // 启动实时走秒时钟
    this.startLiveClock();
    // 先加载协议列表（建立 instance_code -> instance_name 映射）
    this.loadProtocolList();
    // 加载产品元数据（product_code -> 产品中文名；用于卡片层级显示）
    this.loadProductMetadata();
    // 再加载设备列表（用于补充传感器卡片的设备层级信息 + 构建下拉选项）
    this.loadDeviceList();
    // 初始化加载实时概览（API 获取历史最新值作为初始展示）
    this.loadSensorLatest();
    // 建立 WebSocket 连接，后续实时更新
    this.connectWebSocket();
    // 默认 Tab 是采集配置，需要加载配置列表
    this.loadCollectionConfigs();
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
    if (this.clockTimer) {
      clearInterval(this.clockTimer);
      this.clockTimer = null;
    }
    this.deviceStatusWsService.disconnect(); // 引用计数减1
  }

  /** 启动实时走秒时钟 */
  private startLiveClock(): void {
    const update = () => {
      const d = new Date();
      const pad = (n: number) => String(n).padStart(2, '0');
      this.liveClock = `${pad(d.getFullYear())}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
      this.cdr.markForCheck();
    };
    update();
    this.clockTimer = setInterval(update, 1000);
  }

  private get fromIso(): string {
    return this.dateRange[0]?.toISOString() || '';
  }

  private get toIso(): string {
    return this.dateRange[1]?.toISOString() || '';
  }

  /** 根据当前 Tab 执行对应刷新 */
  refreshActiveTab(): void {
    switch (this.activeTabIndex) {
      case 0:
        // 采集配置 - 重新加载配置列表
        this.loadCollectionConfigs();
        break;
      case 1:
        // 实时监控 - 刷新传感器最新值
        this.refreshLatest();
        break;
      case 2:
        // 历史趋势 - 重新查询传感器历史
        this.querySensors();
        break;
      case 3:
        // 设备事件 - 重新查询事件
        this.queryEvents();
        break;
      case 4:
        // 系统事件 - 重新查询系统事件
        this.querySystemHistory();
        break;
    }
  }

  /** Tab 切换回调 */
  onTabChange(event: any): void {
    this.activeTabIndex = event.index;
    this.error = null;
    switch (this.activeTabIndex) {
      case 0:
        // 采集配置 Tab - 加载配置列表
        if (this.collectionConfigs.length === 0) {
          this.loadCollectionConfigs();
        }
        break;
      case 1:
        // 实时监控 Tab - 加载传感器最新值
        if (this.sensorLatest.length === 0) {
          this.loadSensorLatest();
        }
        break;
      case 2:
        // 历史趋势 Tab - 用户手动查询
        break;
      case 3:
        // 设备事件 Tab - 首次进入自动查询
        if (this.events.length === 0) {
          this.queryEvents();
        }
        break;
      case 4:
        // 系统事件 Tab - 首次进入自动查询
        if (this.systemEvents.length === 0) {
          this.querySystemHistory();
        }
        break;
    }
    this.cdr.markForCheck();
  }

  // ════════════════════════════════════════════
  //  实时概览（Tab 0: 实时监控）
  // ════════════════════════════════════════════

  // ── 设备信息加载（用于补充传感器卡片的设备层级信息）──

  /**
   * 加载设备列表，构建 device_id -> Device 缓存。
   * 与设备管理模块一致，通过 DeviceService 获取完整设备信息。
   */
  // 协议实例和设备ID下拉选项（从设备列表动态生成）
  protocolInstanceOptions: { label: string; value: string }[] = [{ label: 'default（全局默认）', value: 'default' }];
  deviceIdOptions: { label: string; value: string }[] = [];
  // 所有传感器设备（用于传感器卡片展示）
  private allSensorDevices: Device[] = [];
  // 所有集控器设备（用于采集配置的设备选择，采集命令发给集控器）
  private allCollectorDevices: Device[] = [];

  /** 协议实例选择变更处理 */
  onProtocolInstanceChange(event: any): void {
    const protocolCode = event?.value;
    logger.info('[DEBUG] onProtocolInstanceChange 触发:', {
      protocolCode,
      editingConfigBefore: this.editingConfig ? { ...this.editingConfig } : null,
    });
    // 清空当前选择的设备
    if (this.editingConfig) {
      this.editingConfig.device_id = null;
    }

    // 如果设备列表还没加载完，先记录待处理的协议编码，
    // 等待 loadDeviceList() 完成后通过 pendingProtocolFilter 重新触发过滤
    if (this.deviceListLoading || this.allCollectorDevices.length === 0) {
      logger.info('[DEBUG] 集控器列表未就绪，记录待处理协议编码:', protocolCode);
      this.pendingProtocolFilter = { code: protocolCode };
      // 如果设备列表为空但没在加载，主动触发一次加载
      if (this.allCollectorDevices.length === 0 && !this.deviceListLoading) {
        this.loadDeviceList();
      }
      return;
    }

    // 执行过滤
    this.filterCollectorIdsByProtocol(protocolCode);
  }

  /** 待处理的协议过滤（设备列表加载完成后会重新触发） */
  private pendingProtocolFilter: { code: string } | null = null;

  /**
   * 处理待执行的协议过滤（设备列表加载完成后调用）
   */
  private flushPendingProtocolFilter(): void {
    if (!this.pendingProtocolFilter) return;
    const { code } = this.pendingProtocolFilter;
    this.pendingProtocolFilter = null;
    logger.info('[DEBUG] flushPendingProtocolFilter 执行:', { code });
    this.filterCollectorIdsByProtocol(code);
  }

  /** 根据协议实例过滤集控器ID选项（采集配置的设备是集控器） */
  filterCollectorIdsByProtocol(protocolCode: string): void {
    logger.info('[DEBUG] filterCollectorIdsByProtocol 被调用，参数:', {
      protocolCode,
      allCollectorDevicesCount: this.allCollectorDevices.length,
      deviceListLoading: this.deviceListLoading
    });

    // 如果集控器列表还没加载，不执行过滤，但记录待处理项
    if (this.allCollectorDevices.length === 0) {
      logger.info('[DEBUG] 集控器列表为空，记录待处理并返回');
      this.pendingProtocolFilter = { code: protocolCode };
      return;
    }

    let filtered: Device[];
    if (!protocolCode || protocolCode === 'default' || protocolCode === '') {
      // default/空值 显示所有集控器
      filtered = this.allCollectorDevices;
      logger.info('[DEBUG] default/空值分支，显示所有集控器:', filtered.length);
    } else {
      // 集控器自身直接有 protocol_instance_code，不需要向上追溯
      filtered = this.allCollectorDevices.filter(d => d.protocol_instance_code === protocolCode);
      logger.info('[DEBUG] 协议精确匹配集控器数量:', filtered.length);
    }

    this.deviceIdOptions = filtered.map(d => {
      const protocolName = this.getProtocolName(d.protocol_instance_code || '');
      const collectorName = d.product_name || '集控器';
      return {
        label: `${collectorName} (${d.device_id}) - ${protocolName}`,
        value: d.device_id,
      };
    });

    logger.info('[DEBUG] 生成的集控器选项数量:', this.deviceIdOptions.length);
    this.cdr.markForCheck();
  }

  /**
   * 向上追溯设备有效的 protocol_instance_code。
   * 传感器/分控器自身可能没有该字段（数据库中只有 main_controller 层级有值），
   * 需要沿 parent_device_id 链路向上找到 main_controller 的 protocol_instance_code。
   */
  private resolveEffectiveProtocolCode(device: Device, visited: Set<string> = new Set()): string {
    if (!device) return '';
    if (visited.has(device.device_id)) return ''; // 防止循环引用
    visited.add(device.device_id);
    if (device.protocol_instance_code) {
      return device.protocol_instance_code;
    }
    if (device.parent_device_id) {
      const parent = this.deviceInfoMap.get(device.parent_device_id);
      if (parent) {
        return this.resolveEffectiveProtocolCode(parent, visited);
      }
    }
    return '';
  }

  /** 加载协议列表，建立 instance_code -> instance_name 映射 */
  private loadProtocolList(): void {
    this.protocolService.getProtocols().pipe(takeUntil(this.destroy$)).subscribe({
      next: (protocols) => {
        logger.info('[DEBUG] 协议列表API返回:', protocols.length, '个协议');

        // 建立 instance_code -> instance_name 映射
        this.protocolNameMap.clear();
        for (const p of protocols || []) {
          if (p.instanceCode && p.instanceName) {
            this.protocolNameMap.set(p.instanceCode, p.instanceName);
            logger.info(`[DEBUG] 协议映射: "${p.instanceCode}" -> "${p.instanceName}"`);
          }
        }

        // 🔥 直接从协议列表构建下拉选项，不再从设备数据中提取
        this.protocolInstanceOptions = [
          { label: 'default（全局默认）', value: 'default' },
          ...(protocols || [])
            .filter(p => p.instanceCode) // 过滤掉没有instanceCode的
            .sort((a, b) => (a.instanceName || a.instanceCode || '').localeCompare(b.instanceName || b.instanceCode || ''))
            .map(p => ({
              label: p.instanceName || p.instanceCode,
              value: p.instanceCode,
            })),
        ];

        logger.info('[DEBUG] 协议实例下拉选项:', this.protocolInstanceOptions);

        this.cdr.markForCheck();
      },
      error: (err) => {
        logger.error('[DEBUG] 协议列表加载失败:', err);
        // 协议列表加载失败不影响监控功能，使用编码作为标签
      },
    });
  }

  /**
   * 加载产品元数据
   * 用于在卡片层级显示时把 product_code 解析为产品中文名
   * （后端 /api/devices/metadata/products 返回结构化产品列表，失败时使用本地兜底映射）
   */
  private loadProductMetadata(): void {
    this.productMetadata.loadAll().pipe(takeUntil(this.destroy$)).subscribe({
      next: (map) => {
        logger.info('[DEBUG] 产品元数据加载完成:', map.size, '个产品');
        // 如果已有传感器数据，重新补一次层级信息
        if (this.sensorLatest.length > 0) {
          this.enrichSensorLatest();
        }
        this.cdr.markForCheck();
      },
      error: (err) => {
        logger.warn('[DEBUG] 产品元数据加载失败, 使用本地兜底:', err);
      },
    });
  }

  /** 更新协议实例下拉选项，使用名称而非编码 */
  private updateProtocolInstanceOptions(): void {
    const protocolSet = new Set<string>();
    for (const d of Array.from(this.deviceInfoMap.values())) {
      if (d.protocol_instance_code) {
        protocolSet.add(d.protocol_instance_code);
      }
    }
    
    logger.info('[DEBUG] 设备中的协议编码列表:', Array.from(protocolSet));
    logger.info('[DEBUG] 协议名称映射表:', Array.from(this.protocolNameMap.entries()));
    
    this.protocolInstanceOptions = [
      { label: 'default（全局默认）', value: 'default' },
      ...Array.from(protocolSet).sort().map((code) => {
        const label = this.protocolNameMap.get(code) || code;
        logger.info(`[DEBUG] 协议选项: label="${label}", value="${code}"`);
        return { label, value: code };
      }),
    ];
    this.cdr.markForCheck();
  }

  private loadDeviceList(): void {
    this.deviceListLoading = true;
    this.deviceService.getAllDevices().pipe(takeUntil(this.destroy$)).subscribe({
      next: (response) => {
        const devices = response?.devices || [];
        logger.info('[DEBUG] 设备列表API返回:', devices.length, '个设备');
        
        // 构建设备信息缓存
        this.deviceInfoMap.clear();
        for (const device of devices) {
          this.deviceInfoMap.set(device.device_id, device);
        }
        // 缓存集控器列表
        this.mainControllers = devices.filter(
          (d: Device) => d.device_category === 'main_controller',
        );
        // 采集配置用的集控器列表（设备下拉选择）
        this.allCollectorDevices = [...this.mainControllers];
        
        // 传感器设备列表（用于实时监控卡片）
        this.allSensorDevices = devices.filter(
          (d: Device) => d.device_category === 'sensor',
        );
        
        logger.info('[DEBUG] 集控器数量:', this.allCollectorDevices.length, '传感器数量:', this.allSensorDevices.length);

        // 设备注册表是传感器列表的权威来源：重建基础列表，保留已有实时数据
        this.reconcileSensorMap();
        
        // 构建历史趋势的设备下拉选项
        this.buildSensorDeviceOptions();

        // 构建历史趋势层级导航（集控器→分控器→传感器）
        this.buildHierarchy();

        // 构建设备事件下拉选项
        this.buildEventDeviceOptions();

        // 构建集控器下拉选项（采集配置的设备选择）
        this.deviceIdOptions = this.allCollectorDevices.map((d: Device) => {
          const protocolName = this.getProtocolName(d.protocol_instance_code || '');
          const collectorName = d.product_name || '集控器';
          return {
            label: `${collectorName} (${d.device_id}) - ${protocolName}`,
            value: d.device_id,
          };
        });
        // 如果 sensorLatest 已有数据，重新补充设备层级信息
        if (this.sensorLatest.length > 0) {
          this.enrichSensorLatest();
        }

        // 设备列表加载完成，先处理可能存在的待过滤请求
        this.flushPendingProtocolFilter();

        // 如果编辑配置弹窗已打开且有选中的协议实例，重新过滤集控器列表
        if (this.showCollectionConfigDialog && this.editingConfig?.protocol_instance_code) {
          const protocolCode = this.editingConfig.protocol_instance_code;
          // 使用 setTimeout 确保 Angular 完成变更检测后再过滤
          setTimeout(() => {
            this.filterCollectorIdsByProtocol(protocolCode);
          }, 0);
        }

        this.deviceListLoading = false;
        this.cdr.markForCheck();
      },
      error: (err) => {
        // 设备列表加载失败不影响监控功能
        this.deviceListLoading = false;
        this.cdr.markForCheck();
      },
    });
  }

  /**
   * 给 sensorLatest 中每条数据补充设备层级信息（集控器 -> 分控器 -> 传感器）。
   * 通过 deviceInfoMap 查找设备及其父设备，补充 product_name、层级名称等。
   * 内部会调用 loadStats 并触发变更检测。
   */
  private enrichSensorLatest(): void {
    for (const item of this.sensorLatest) {
      const device = this.deviceInfoMap.get(item.device_id);
      if (device) {
        // 补充设备信息（product_name 优先用后端返回的，兜底用产品元数据服务按 product_code 查中文名）
        item.product_name =
          device.product_name ||
          this.productMetadata.getProductName(device.product_code, item.sensor_type);
        item.product_code = device.product_code;
        item.device_category = device.device_category;
        item.protocol_instance_code = device.protocol_instance_code;

        // 查找父设备（分控器）
        if (device.parent_device_id) {
          const subController = this.deviceInfoMap.get(device.parent_device_id);
          if (subController) {
            item.sub_controller_name =
              subController.product_name ||
              this.productMetadata.getProductName(subController.product_code, '分控器');
            item.sub_controller_id = subController.device_id;
            item.sub_controller_code = subController.product_code;

            // 查找集控器
            if (subController.parent_device_id) {
              const mainController = this.deviceInfoMap.get(
                subController.parent_device_id,
              );
              if (mainController) {
                item.main_controller_name =
                  mainController.product_name ||
                  this.productMetadata.getProductName(mainController.product_code, '集控器');
                item.main_controller_id = mainController.device_id;
                item.main_controller_code = mainController.product_code;
              }
            }
          }
        }
      }
    }
    this.loadStats();
    this.buildDynamicTypeButtons();
    this.cdr.markForCheck();
  }

  /**
   * 判断传感器是否在在线的集控器下。
   * 传感器自身无法独立通讯，必须依赖完整的控制器链路才能上报数据。
   */
  private isSensorUnderOnlineController(sensorDevice: Device): boolean {
    let currentId: string | null = sensorDevice.parent_device_id;
    while (currentId) {
      const parent = this.deviceInfoMap.get(currentId);
      if (!parent) return false;
      const status = parent.status || '';
      if (status !== 'online' && status !== 'fault') return false;
      currentId = parent.parent_device_id;
    }
    return true;
  }

  /**
   * 从设备注册表构建 sensorMap（基础传感器列表）。
   * 只包含集控器链路在线的传感器，确保监控页面不渲染离线集控器下的设备。
   * 传感器初始无实时数据（final_value = null），等待 GreptimeDB 或 WebSocket 补充。
   */
  private buildSensorMapFromRegistry(): Map<string, any> {
    const map = new Map<string, any>();
    for (const sensor of this.allSensorDevices) {
      if (!this.isSensorUnderOnlineController(sensor)) continue;

      map.set(sensor.device_id, {
        device_id: sensor.device_id,
        sensor_type: 'unknown',
        sensor_type_name: sensor.product_name || '',
        final_value: null,
        raw_value: null,
        unit: '',
        online: false,
        alarm: false,
        product_code: sensor.product_code,
        product_name: sensor.product_name,
        device_category: sensor.device_category,
        protocol_instance_code: sensor.protocol_instance_code,
        status: 'offline',
        ts: null,
        // 预填充设备层级信息
        main_controller_id: null,
        main_controller_name: null,
        main_controller_code: null,
        sub_controller_id: null,
        sub_controller_name: null,
        sub_controller_code: null,
      });

      // 追溯并填充父设备信息（分控器 → 集控器）
      if (sensor.parent_device_id) {
        const subController = this.deviceInfoMap.get(sensor.parent_device_id);
        if (subController) {
          map.get(sensor.device_id)!.sub_controller_id = subController.device_id;
          map.get(sensor.device_id)!.sub_controller_name =
            subController.product_name || this.productMetadata.getProductName(subController.product_code, '分控器');
          map.get(sensor.device_id)!.sub_controller_code = subController.product_code;

          if (subController.parent_device_id) {
            const mainController = this.deviceInfoMap.get(subController.parent_device_id);
            if (mainController) {
              map.get(sensor.device_id)!.main_controller_id = mainController.device_id;
              map.get(sensor.device_id)!.main_controller_name =
                mainController.product_name || this.productMetadata.getProductName(mainController.product_code, '集控器');
              map.get(sensor.device_id)!.main_controller_code = mainController.product_code;
            }
          }
        }
      }
    }
    return map;
  }

  /**
   * 构建历史趋势筛选用的设备下拉选项 + 设备显示名映射。
   * 包含所有传感器（不限于在线），按 集控器→分控器→传感器 层级组织 label。
   */
  private buildSensorDeviceOptions(): void {
    const labels: Record<string, string> = {};
    const hierarchy: Record<string, { sub: string; main: string }> = {};

    // 按 集控器 → 分控器 分组
    const mainGroups = new Map<string, {
      mainName: string;
      subGroups: Map<string, { subName: string; sensors: Device[] }>;
    }>();

    for (const sensor of this.allSensorDevices) {
      let mainId = '__none__';
      let mainName = '未分组';
      let subId = '__none__';
      let subName = '未分组';

      if (sensor.parent_device_id) {
        const sub = this.deviceInfoMap.get(sensor.parent_device_id);
        if (sub) {
          subName = sub.product_name || this.productMetadata.getProductName(sub.product_code, '分控器');
          subId = sub.device_id;
          if (sub.parent_device_id) {
            const main = this.deviceInfoMap.get(sub.parent_device_id);
            if (main) {
              mainName = main.product_name || this.productMetadata.getProductName(main.product_code, '集控器');
              mainId = main.device_id;
            }
          }
        }
      }

      if (!mainGroups.has(mainId)) {
        mainGroups.set(mainId, { mainName, subGroups: new Map() });
      }
      const mg = mainGroups.get(mainId)!;
      if (!mg.subGroups.has(subId)) {
        mg.subGroups.set(subId, { subName, sensors: [] });
      }
      mg.subGroups.get(subId)!.sensors.push(sensor);
    }

    // 构建 PrimeNG Select 分组选项
    const groupedOpts: { label: string; value: string; items: { label: string; value: string }[] }[] = [];

    const sortedMainIds = Array.from(mainGroups.keys()).sort((a, b) => {
      return mainGroups.get(a)!.mainName.localeCompare(mainGroups.get(b)!.mainName, 'zh-CN');
    });

    for (const mainId of sortedMainIds) {
      const mg = mainGroups.get(mainId)!;
      const items: { label: string; value: string }[] = [];

      const sortedSubIds = Array.from(mg.subGroups.keys()).sort((a, b) => {
        return mg.subGroups.get(a)!.subName.localeCompare(mg.subGroups.get(b)!.subName, 'zh-CN');
      });

      for (const subId of sortedSubIds) {
        const sg = mg.subGroups.get(subId)!;
        sg.sensors.sort((a, b) => (a.product_name || a.device_id).localeCompare(b.product_name || b.device_id, 'zh-CN'));
        for (const sensor of sg.sensors) {
          const sensorName = sensor.product_name || sensor.device_id;
          const label = `${sg.subName} › ${sensorName}`;
          items.push({ label, value: sensor.device_id });
          labels[sensor.device_id] = sensorName;
          hierarchy[sensor.device_id] = { sub: sg.subName, main: mg.mainName };
        }
      }

      groupedOpts.push({ label: mg.mainName, value: `__group_${mainId}`, items });
    }

    this.sensorDeviceOptions = groupedOpts;
    this.sensorDeviceLabelMap = labels;
    this.sensorHierarchyMap = hierarchy;
  }

  /**
   * 构建历史趋势层级导航数据（集控器 → 分控器 → 传感器ID列表）。
   * 以 mainControllers（所有集控器）为基准，确保每台集控器都出现在 tabs 中，
   * 即使它下面暂时没有传感器。
   */
  private buildHierarchy(): void {
    // ── 第一步：以 mainControllers 为基准注册所有集控器 ──
    const mainGroups = new Map<string, {
      mainName: string;
      mainDevice: Device;
      subGroups: Map<string, { subName: string; subDevice: Device | null; sensorIds: string[] }>;
    }>();

    for (const main of this.mainControllers) {
      const mainName = main.product_name || this.productMetadata.getProductName(main.product_code, '集控器');
      mainGroups.set(main.device_id, { mainName, mainDevice: main, subGroups: new Map() });
    }

    // ── 第二步：遍历所有传感器，挂到对应的 集控器→分控器 下 ──
    for (const sensor of this.allSensorDevices) {
      if (!sensor.parent_device_id) continue;

      const sub = this.deviceInfoMap.get(sensor.parent_device_id);
      if (!sub) continue;

      // 查找该分控器所属的集控器
      let mainId: string | null = null;
      if (sub.parent_device_id && mainGroups.has(sub.parent_device_id)) {
        mainId = sub.parent_device_id;
      }

      if (!mainId) continue; // 该传感器不属于任何已知集控器

      const mg = mainGroups.get(mainId)!;
      const subName = sub.product_name || this.productMetadata.getProductName(sub.product_code, '分控器');
      const subId = sub.device_id;

      if (!mg.subGroups.has(subId)) {
        mg.subGroups.set(subId, { subName, subDevice: sub, sensorIds: [] });
      }
      mg.subGroups.get(subId)!.sensorIds.push(sensor.device_id);
    }

    // ── 第三步：也扫描分控器（sub_controller），确保没有传感器的分控器也出现 ──
    for (const device of this.deviceInfoMap.values()) {
      if (device.device_category !== 'sub_controller') continue;
      if (!device.parent_device_id) continue;
      if (!mainGroups.has(device.parent_device_id)) continue;

      const mg = mainGroups.get(device.parent_device_id)!;
      if (mg.subGroups.has(device.device_id)) continue; // 已有（从传感器链路发现的）

      const subName = device.product_name || this.productMetadata.getProductName(device.product_code, '分控器');
      mg.subGroups.set(device.device_id, { subName, subDevice: device, sensorIds: [] });
    }

    // ── 第四步：转为 HierarchyNode[]，按中文名排序 ──
    const nodes: HierarchyNode[] = [];
    const sortedMainIds = Array.from(mainGroups.keys()).sort((a, b) => {
      return mainGroups.get(a)!.mainName.localeCompare(mainGroups.get(b)!.mainName, 'zh-CN');
    });

    for (const mainId of sortedMainIds) {
      const mg = mainGroups.get(mainId)!;
      const subs: HierarchyNode['subs'] = [];

      const sortedSubIds = Array.from(mg.subGroups.keys()).sort((a, b) => {
        return mg.subGroups.get(a)!.subName.localeCompare(mg.subGroups.get(b)!.subName, 'zh-CN');
      });

      for (const subId of sortedSubIds) {
        const sg = mg.subGroups.get(subId)!;
        subs.push({ subId, subName: sg.subName, subDevice: sg.subDevice, sensorIds: sg.sensorIds });
      }

      nodes.push({ mainId, mainName: mg.mainName, mainDevice: mg.mainDevice, subs });
    }

    this.historyHierarchy = nodes;

    // 自动选中第一个集控器
    if (nodes.length > 0 && !this.selectedMainControllerId) {
      this.selectedMainControllerId = nodes[0].mainId;
      // 自动选中该集控器下的第一个分控器
      if (nodes[0].subs.length > 0) {
        this.selectedSubControllerId = nodes[0].subs[0].subId;
      }
    }
  }

  /** 构建设备事件 Tab 的设备下拉选项（集控器/分控器/传感器分组） */
  private buildEventDeviceOptions(): void {
    const mainItems: { label: string; value: string }[] = [];
    const subItems: { label: string; value: string }[] = [];
    const sensorItems: { label: string; value: string }[] = [];

    for (const main of this.historyHierarchy) {
      mainItems.push({ label: `${main.mainName} (${main.mainId})`, value: main.mainId });
      for (const sub of main.subs) {
        subItems.push({ label: `${sub.subName} (${sub.subId})`, value: sub.subId });
        for (const sensorId of sub.sensorIds) {
          const sensorDevice = this.deviceInfoMap.get(sensorId);
          const sensorName = sensorDevice?.product_name
            || this.productMetadata.getProductName(sensorDevice?.product_code, '')
            || sensorId;
          sensorItems.push({ label: `${sensorName} (${sensorId})`, value: sensorId });
        }
      }
    }

    this.eventDeviceOptions = [
      { label: '集控器', items: mainItems },
      { label: '分控器', items: subItems },
      { label: '传感器', items: sensorItems },
    ].filter(g => g.items.length > 0);
  }

  /** 将 device_id 解析为 "设备名 (编号)" 格式 */
  getDeviceHierarchyLabel(deviceId: string): string {
    if (!deviceId) return '-';
    const decode = (s: string) => {
      try { return decodeURIComponent(s); } catch { return s; }
    };
    // 在层级中查找设备自身的名称
    for (const main of this.historyHierarchy) {
      if (main.mainId === deviceId) {
        return `${decode(main.mainName)} (${deviceId})`;
      }
      for (const sub of main.subs) {
        if (sub.subId === deviceId) {
          return `${decode(sub.subName)} (${deviceId})`;
        }
        for (const sensorId of sub.sensorIds) {
          if (sensorId === deviceId) {
            const sensorDevice = this.deviceInfoMap.get(sensorId);
            const rawName = sensorDevice?.product_name
              || this.productMetadata.getProductName(sensorDevice?.product_code, '')
              || deviceId;
            return `${decode(rawName)} (${deviceId})`;
          }
        }
      }
    }
    return deviceId;
  }

  /** 获取当前选中的集控器节点 */
  get selectedMainNode(): HierarchyNode | null {
    return this.historyHierarchy.find(n => n.mainId === this.selectedMainControllerId) ?? null;
  }

  /** 集控器 tab 点击 */
  onMainControllerSelect(mainId: string): void {
    this.selectedMainControllerId = mainId;
    const node = this.selectedMainNode;
    if (node && node.subs.length > 0) {
      // 自动选中第一个分控器并触发查询
      this.onSubControllerSelect(node.subs[0].subId);
    } else {
      this.selectedSubControllerId = null;
      this.historyCards = [];
      this.cdr.markForCheck();
    }
  }

  /** 分控器按钮点击 → 自动查询最近 24 小时 */
  onSubControllerSelect(subId: string): void {
    this.selectedSubControllerId = subId;
    // 默认查最近 24 小时
    const now = new Date();
    const from = new Date(now.getTime() - 24 * 60 * 60 * 1000);
    this.dateRange = [from, now];
    this.activeRange = '1d';
    this.cdr.markForCheck();
    this.querySensors();
  }

  // ── 自定义悬浮详情面板 ──

  /** 集控器 tab 悬浮 → 显示详情面板 */
  showMainTooltip(node: HierarchyNode, event: MouseEvent): void {
    clearTimeout(this.hoverTimer);
    this.hoverMainNode = node;
    this.hoverSubNode = null;
    this.positionPanel(event);
    this.hoverTooltipVisible = true;
    this.cdr.markForCheck();
  }

  /** 分控器按钮悬浮 → 显示详情面板 */
  showSubTooltip(sub: HierarchyNode['subs'][0], event: MouseEvent): void {
    clearTimeout(this.hoverTimer);
    this.hoverSubNode = sub;
    this.hoverMainNode = null;
    this.positionPanel(event);
    this.hoverTooltipVisible = true;
    this.cdr.markForCheck();
  }

  /** 鼠标离开 → 延迟隐藏（防闪烁） */
  hideTooltip(): void {
    this.hoverTimer = setTimeout(() => {
      this.hoverTooltipVisible = false;
      this.hoverMainNode = null;
      this.hoverSubNode = null;
      this.cdr.markForCheck();
    }, 100);
  }

  /** 视口感知定位：面板显示在按钮下方，自动避免超出右边界 */
  private positionPanel(event: MouseEvent): void {
    const btn = (event.target as HTMLElement).closest('button');
    if (!btn) return;
    const rect = btn.getBoundingClientRect();
    const panelWidth = 320;
    const panelHeight = 220; // 估算最大高度
    const gap = 8;

    // 水平：默认左对齐按钮，右侧超视口则右对齐按钮
    let x = rect.left;
    if (x + panelWidth > window.innerWidth - 16) {
      x = rect.right - panelWidth;
    }
    x = Math.max(8, x);

    // 垂直：优先显示在按钮下方，下方空间不足则显示在上方
    let y = rect.bottom + gap;
    if (y + panelHeight > window.innerHeight - 16) {
      y = rect.top - gap - panelHeight;
    }
    y = Math.max(8, y);

    this.hoverTooltipX = x;
    this.hoverTooltipY = y;
  }

  /** 获取当前选中分控器下的所有传感器 device_id */
  getSelectedSubSensorIds(): string[] {
    const node = this.selectedMainNode;
    if (!node || !this.selectedSubControllerId) return [];
    const sub = node.subs.find(s => s.subId === this.selectedSubControllerId);
    return sub?.sensorIds ?? [];
  }

  /** 获取集控器 tab 显示名：名称 + 设备编号 */
  getMainControllerTabLabel(node: HierarchyNode): string {
    const name = node.mainName;
    const shortName = name.length > 10 ? name.slice(-8) : name;
    return `${shortName}#${node.mainId}`;
  }

  /** 获取分控器按钮显示名：名称 + 设备编号 */
  getSubControllerTabLabel(sub: HierarchyNode['subs'][0]): string {
    const name = sub.subName;
    const shortName = name.length > 10 ? name.slice(-8) : name;
    return `${shortName}#${sub.subId}`;
  }

  /** 获取集控器总传感器数（所有分控器下传感器之和） */
  getMainControllerSensorCount(node: HierarchyNode): number {
    return node.subs.reduce((sum, s) => sum + s.sensorIds.length, 0);
  }

  /** 获取设备在线状态文本 */
  getDeviceStatusText(device: Device | null): string {
    if (!device) return '未知';
    if (device.fault) return '故障';
    return device.online ? '在线' : '离线';
  }

  /** 获取设备在线状态 CSS class */
  getDeviceStatusClass(device: Device | null): string {
    if (!device) return 'status-unknown';
    if (device.fault) return 'status-fault';
    return device.online ? 'status-online' : 'status-offline';
  }

  /** 获取集控器协议名称 */
  getMainControllerProtocol(node: HierarchyNode): string {
    const dev = node.mainDevice;
    if (!dev) return '-';
    return this.getProtocolName(dev.protocol_instance_code || '');
  }

  /** 获取分控器协议名称 */
  getSubControllerProtocol(sub: HierarchyNode['subs'][0]): string {
    const dev = sub.subDevice;
    if (!dev) return '-';
    return this.getProtocolName(dev.protocol_instance_code || '');
  }

  /** 获取传感器所属分控器名称（用于历史表格显示） */
  getSubControllerName(sensorDeviceId: string): string {
    const sensor = this.deviceInfoMap.get(sensorDeviceId);
    if (!sensor?.parent_device_id) return '-';
    const sub = this.deviceInfoMap.get(sensor.parent_device_id);
    if (!sub) return '-';
    return sub.product_name || this.productMetadata.getProductName(sub.product_code, '分控器');
  }

  /** 获取传感器所属集控器名称（用于历史表格显示） */
  getMainControllerName(sensorDeviceId: string): string {
    const sensor = this.deviceInfoMap.get(sensorDeviceId);
    if (!sensor?.parent_device_id) return '-';
    const sub = this.deviceInfoMap.get(sensor.parent_device_id);
    if (!sub?.parent_device_id) return '-';
    const main = this.deviceInfoMap.get(sub.parent_device_id);
    if (!main) return '-';
    return main.product_name || this.productMetadata.getProductName(main.product_code, '集控器');
  }

  /**
   * 以设备注册表为权威来源重建 sensorMap，同时保留已有的实时数据。
   * 调用时机：设备列表加载完成后。确保无论 GreptimeDB 和设备列表谁先返回，
   * 最终的 sensorLatest 都只包含集控器在线的传感器。
   */
  private reconcileSensorMap(): void {
    const registryMap = this.buildSensorMapFromRegistry();
    // 保留 sensorMap 中已有的实时数据（来自 GreptimeDB 或 WebSocket）
    for (const [deviceId, existingData] of this.sensorMap.entries()) {
      if (registryMap.has(deviceId)) {
        // 注册表中的传感器用实时数据覆盖
        registryMap.set(deviceId, existingData);
      }
      // 不在注册表中的传感器被丢弃（不再显示）
    }
    this.sensorMap = registryMap;
    this.sensorLatest = this.buildSensorLatest();

    // 竞态保护：设备列表加载完成后，处理先前暂存的 GreptimeDB 最新值
    if (this.pendingLatestRaw && this.pendingLatestRaw.length > 0) {
      const rawList = this.pendingLatestRaw;
      this.pendingLatestRaw = null;
      for (const raw of rawList) {
        const normalized = this.normalizeSensorData(raw);
        const device = this.deviceInfoMap.get(normalized.device_id);
        if (!device) continue; // 幽灵传感器：注册表中不存在，跳过
        if (device.device_category === 'sensor' && !this.isSensorUnderOnlineController(device)) {
          continue;
        }
        this.sensorMap.set(normalized.device_id, normalized);
      }
      this.sensorLatest = this.buildSensorLatest();
    }

    this.loadStats();
    this.cdr.markForCheck();
  }

  // ── WebSocket 实时推送连接 ──

  private connectWebSocket(): void {
    this.deviceStatusWsService.connect().subscribe();

    this.deviceStatusWsService
      .getConnectionState()
      .pipe(takeUntil(this.destroy$))
      .subscribe((state) => {
        this.wsConnected = state === DeviceStatusWebSocketState.CONNECTED;
        this.cdr.markForCheck();
      });

    this.deviceStatusWsService
      .getMessages()
      .pipe(takeUntil(this.destroy$))
      .subscribe((message) => {
        if (message.type === 'device_status' && message.data) {
          this.handleSensorMessage(message.data);
        }
        this.cdr.markForCheck();
      });
  }

  /**
   * 处理 WebSocket 推送的消息，提取传感器数据并更新 sensorLatest。
   * 支持两种传感器类型：
   * 1. 频率传感器：tag_values 包含 finalValue 或 sensorValue
   * 2. 报警传感器：tag_values 包含 alarm（布尔值），无 finalValue/sensorValue
   */
  private handleSensorMessage(data: any): void {
    const deviceId = data.device_id;
    if (!deviceId) return;

    // 检查是否有 tag_values（传感器数据）
    const tagValues = data.tag_values;
    if (!tagValues) return;

    // 过滤：只接受设备注册表中且集控器在线的传感器；
    // GreptimeDB/WS 推送的历史幽灵设备(注册表中不存在)直接拒绝
    const registryDevice = this.deviceInfoMap.get(deviceId);
    if (!registryDevice) {
      return;
    }
    if (registryDevice.device_category === 'sensor' && !this.isSensorUnderOnlineController(registryDevice)) {
      return;
    }

    // ── 频率传感器：tag_values 中包含 finalValue 或 sensorValue ──
    if (tagValues.finalValue !== undefined || tagValues.sensorValue !== undefined) {
      // 构造成与API一致的格式，然后用normalizeSensorData统一处理
      const rawSensorData = {
        device_id: deviceId,
        sensor_type: tagValues.sensorType,
        sensor_type_name: tagValues.sensorTypeName,
        final_value: tagValues.finalValue ?? tagValues.sensorValue ?? null,
        raw_value: tagValues.sensorValue ?? null,
        unit: tagValues.unit || '',
        online: data.online !== false,
        alarm: data.alarm === true,
        ts: data.last_heartbeat || new Date().toISOString(),
      };
      const sensorData = this.normalizeSensorData(rawSensorData);

      // 更新 Map
      this.sensorMap.set(deviceId, sensorData);

      // 追加到趋势数据队列（环形缓冲，最多TREND_MAX_POINTS个点）
      const currentTrend = this.sensorTrendMap.get(deviceId) || [];
      if (sensorData.final_value != null) {
        currentTrend.push({ value: Number(sensorData.final_value), ts: sensorData.ts || new Date().toISOString() });
        if (currentTrend.length > this.TREND_MAX_POINTS) {
          currentTrend.shift();
        }
        this.sensorTrendMap.set(deviceId, currentTrend);
      }

      // 更新数组（触发变更检测），并补充设备层级信息
      this.sensorLatest = this.buildSensorLatest();
      this.enrichSensorLatest();

      // 如果这是新设备（首次通过WS出现），为它加载历史趋势
      if (!this.trendLoadedSet.has(deviceId)) {
        this.trendLoadedSet.add(deviceId);
        const now = new Date();
        const from = new Date(now.getTime() - 30 * 60 * 1000);
        this.historyService
          .querySensorHistory({
            device_id: deviceId,
            from: from.toISOString(),
            to: now.toISOString(),
            limit: this.TREND_MAX_POINTS,
          })
          .pipe(takeUntil(this.destroy$))
          .subscribe({
            next: (res: SensorHistoryResponse) => {
              const points = res.points || [];
              const sorted = points
                .sort((a, b) => new Date(a.ts).getTime() - new Date(b.ts).getTime())
                .filter(p => p.value != null && !isNaN(Number(p.value)))
                .map(p => ({ value: Number(p.value), ts: p.ts }));
              // 合并历史+当前最新值
              const existing = this.sensorTrendMap.get(deviceId) || [];
              const merged = [...sorted, ...existing].slice(-this.TREND_MAX_POINTS);
              this.sensorTrendMap.set(deviceId, merged);
              this.cdr.markForCheck();
            },
            error: () => { /* 忽略 */ },
          });
      }
    }
    // ── 报警传感器：tag_values 中包含 alarm 字段（布尔值） ──
    else if (tagValues.alarm !== undefined) {
      // 从 product_code 推导传感器类型英文 key
      const productCode = Number(data.product_code);
      const alarmKey = this.getAlarmKeyByProductCode(productCode);
      if (!alarmKey) {
        // 未知 product_code，用 alarm_{code} 兜底
        logger.warn('[WS] 未知报警传感器 product_code:', productCode, 'device_id:', deviceId);
      }
      const sensorType = alarmKey || `alarm_${productCode}`;
      // 中文标签：优先从映射表取，兜底用 sensorTypeName 或 product_code
      const alarmLabel = MonitoringComponent.ALARM_PRODUCT_CODE_MAP[productCode]?.label
        || tagValues.sensorTypeName
        || `报警_${productCode}`;

      const sensorData = {
        device_id: deviceId,
        sensor_type: sensorType,
        sensor_type_name: alarmLabel,
        final_value: tagValues.alarm === true ? 1 : 0,
        raw_value: tagValues.alarm === true ? 1 : 0,
        unit: '',
        online: data.online !== false,
        alarm: data.alarm === true,
        alarm_state: tagValues.alarm === true,
        battery_warning: tagValues.batteryWarning === true,
        sensor_status_code: Number(tagValues.sensorStatusCode) || 0,
        product_code: productCode,
        ts: data.last_heartbeat || new Date().toISOString(),
        status: data.online !== false ? 'online' : 'offline',
      };

      // 更新 Map
      this.sensorMap.set(deviceId, sensorData);

      // 报警传感器也记录趋势（0/1 阶跃值，用于状态历史展示）
      const currentTrend = this.sensorTrendMap.get(deviceId) || [];
      currentTrend.push({ value: tagValues.alarm === true ? 1 : 0, ts: sensorData.ts });
      if (currentTrend.length > this.TREND_MAX_POINTS) {
        currentTrend.shift();
      }
      this.sensorTrendMap.set(deviceId, currentTrend);

      // 更新数组
      this.sensorLatest = this.buildSensorLatest();
      this.enrichSensorLatest();
    }
  }

  loadSensorLatest(): void {
    this.latestLoading = true;
    this.loading = true;
    this.error = null;

    // 第一步：从设备注册表构建基础传感器列表（只包含集控器在线的传感器）
    this.sensorMap = this.buildSensorMapFromRegistry();

    // 第二步：用 GreptimeDB 最新值覆盖/补充实时数据
    this.historyService
      .getSensorLatest()
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (res: any) => {
          const rawList = Array.isArray(res) ? res : (res?.data ?? []);
          // 竞态保护：设备注册表还没加载完时暂存，等 reconcileSensorMap 后处理
          if (this.deviceInfoMap.size === 0) {
            this.pendingLatestRaw = rawList;
            this.latestLoading = false;
            this.loading = false;
            this.cdr.markForCheck();
            return;
          }
          for (const raw of rawList) {
            const normalized = this.normalizeSensorData(raw);
            // 只保留注册表(SQLite)中存在的传感器；GreptimeDB 里历史残留的幽灵传感器直接跳过
            const device = this.deviceInfoMap.get(normalized.device_id);
            if (!device) {
              // 幽灵传感器：SQLite 设备注册表中不存在（已被删除/从未注册），跳过
              continue;
            }
            if (device.device_category === 'sensor' && !this.isSensorUnderOnlineController(device)) {
              continue;
            }
            this.sensorMap.set(normalized.device_id, normalized);
          }
          this.sensorLatest = this.buildSensorLatest();
          this.latestLoading = false;
          this.loading = false;
          this.enrichSensorLatest();
          // 为每个传感器加载最近30条历史数据用于趋势图
          this.loadTrendsForAllSensors();
        },
        error: () => {
          // GreptimeDB 加载失败，仍保留注册表中的传感器（无实时数值）
          this.sensorLatest = this.buildSensorLatest();
          this.latestLoading = false;
          this.loading = false;
          this.enrichSensorLatest();
        },
      });
  }

  /**
   * 规范化传感器数据字段，确保 final_value/unit/ts/sensor_type 等字段存在。
   * 兼容API返回（可能是 value/final_value）和WebSocket推送（finalValue/sensorValue）两种格式。
   * 同时处理报警传感器的中文类型名归一化（如 "红外" → "infrared"）。
   */
  private normalizeSensorData(raw: any): any {
    const deviceId = raw.device_id;
    const finalValue = raw.final_value ?? raw.value ?? raw.finalValue ?? null;
    let sensorType = raw.sensor_type ?? raw.sensorType ?? 'unknown';
    let sensorTypeName = raw.sensor_type_name ?? raw.sensorTypeName ?? '';

    // 报警传感器类型归一化：如果 sensor_type 是中文名，映射为英文 key
    if (typeof sensorType === 'string') {
      const alarmKey = this.getAlarmKeyByTypeName(sensorType);
      if (alarmKey) {
        sensorType = alarmKey;
        // 如果 sensor_type_name 为空或是中文原名，保留中文作为显示名
        if (!sensorTypeName) {
          sensorTypeName = raw.sensor_type ?? raw.sensorType ?? '';
        }
      }
      // 去掉数字后缀（兼容旧数据如 "dust0614" -> "dust"）
      // 但对报警类型不做此处理（报警类型名没有数字后缀）
      if (!alarmKey) {
        sensorType = sensorType.replace(/\d+$/, '');
      }
    }

    // raw_value (即设备原始 sensorValue)：可能是 number 也可能是 string，统一转 number
    const rawSensorVal = raw.raw_value ?? raw.sensorValue ?? finalValue;
    const rawValue = rawSensorVal != null ? Number(rawSensorVal) : null;

    // 检测是否报警传感器（通过 product_code 或归一化后的 sensor_type）
    const productCode = Number(raw.product_code);
    const isAlarm = productCode && MonitoringComponent.ALARM_PRODUCT_CODE_MAP[productCode];
    const isAlarmByType = MonitoringComponent.ALARM_SENSOR_TYPE_MAP[sensorType] != null;

    return {
      device_id: deviceId,
      sensor_type: sensorType,
      sensor_type_name: sensorTypeName,
      final_value: finalValue,
      raw_value: rawValue,
      unit: raw.unit ?? '',
      online: raw.online !== false && raw.status !== 'offline',
      alarm: raw.alarm === true,
      // 报警传感器特有字段（API 返回时可能没有，保持 undefined）
      alarm_state: raw.alarm_state ?? (finalValue === 1 || finalValue === 1.0 ? true : undefined),
      battery_warning: raw.battery_warning,
      sensor_status_code: raw.sensor_status_code,
      product_code: productCode || raw.product_code,
      ts: raw.ts ?? raw.last_heartbeat ?? raw.timestamp ?? new Date().toISOString(),
      status: raw.status,
    };
  }

  /**
   * 为当前所有传感器批量加载最近历史数据，填充 sparkline 趋势。
   * 使用最近30分钟的时间窗口，每个传感器取最近30个点。
   */
  private loadTrendsForAllSensors(): void {
    const now = new Date();
    const from = new Date(now.getTime() - 30 * 60 * 1000); // 最近30分钟
    const devices = Array.from(this.sensorMap.keys());

    for (const deviceId of devices) {
      if (this.trendLoadedSet.has(deviceId)) continue;
      this.trendLoadedSet.add(deviceId);

      this.historyService
        .querySensorHistory({
          device_id: deviceId,
          from: from.toISOString(),
          to: now.toISOString(),
          limit: this.TREND_MAX_POINTS,
        })
        .pipe(takeUntil(this.destroy$))
        .subscribe({
          next: (res: SensorHistoryResponse) => {
            const points = res.points || [];
            // 按时间升序排列，取最后TREND_MAX_POINTS个数值
            const items = points
              .sort((a, b) => new Date(a.ts).getTime() - new Date(b.ts).getTime())
              .filter(p => p.value != null && !isNaN(Number(p.value)))
              .map(p => ({ value: Number(p.value), ts: p.ts }))
              .slice(-this.TREND_MAX_POINTS);

            // 如果当前已有最新值，追加到末尾
            const sensor = this.sensorMap.get(deviceId);
            if (sensor?.final_value != null) {
              items.push({ value: Number(sensor.final_value), ts: sensor.ts || new Date().toISOString() });
            }
            this.sensorTrendMap.set(deviceId, items.slice(-this.TREND_MAX_POINTS));
            this.cdr.markForCheck();
          },
          error: () => {
            // 历史加载失败不阻塞，趋势图留空即可
          },
        });
    }
  }

  /** 从 sensorLatest 按传感器类型动态分组统计 */
  loadStats(): void {
    const grouped = new Map<string, { total: number; online: number; offline: number }>();

    for (const item of this.sensorLatest) {
      // 归一化类型：去掉数字后缀（兼容旧数据如 "dust0614" -> "dust"）
      const rawType = item.sensor_type || 'unknown';
      const type = rawType.replace(/\d+$/, '');
      if (!grouped.has(type)) {
        grouped.set(type, { total: 0, online: 0, offline: 0 });
      }
      const g = grouped.get(type)!;
      g.total++;
      if (this.getSensorStatus(item) === 'online') {
        g.online++;
      } else {
        g.offline++;
      }
    }

    this.sensorTypeStats = Array.from(grouped.entries()).map(([type, stats]) => ({
      type,
      label: this.getSensorTypeLabel(type),
      ...stats,
    }));
  }

  /** 根据当前已连接设备动态构建传感器类型按钮组（只展示有设备的类型） */
  private buildDynamicTypeButtons(): void {
    // 用 Map 去重：normalizedType → 第一个出现的原始 rawType
    const normalizedToRaw = new Map<string, string>();
    for (const item of this.sensorLatest) {
      const rawType = item.sensor_type || 'unknown';
      if (rawType === 'unknown') continue;
      const normalized = rawType.replace(/\d+$/, '');
      if (!normalizedToRaw.has(normalized)) {
        normalizedToRaw.set(normalized, rawType);
      }
    }

    // 按钮 value 使用原始类型值（与后端 sensor_type 一致），确保查询能精确匹配
    const types = Array.from(normalizedToRaw.entries());

    // 按 SENSOR_META 中定义的顺序排序（用 normalized key 排序）
    const metaOrder = Object.keys(MonitoringComponent.SENSOR_META);
    types.sort((a, b) => {
      const ia = metaOrder.indexOf(a[0]);
      const ib = metaOrder.indexOf(b[0]);
      return (ia === -1 ? 999 : ia) - (ib === -1 ? 999 : ib);
    });

    this.sensorTypeButtonOptions = types.map(([normalized, raw]) => {
      const meta = this.getSensorMeta(raw);
      return {
        label: this.getSensorTypeLabel(raw),
        value: raw,
        icon: meta.icon,
        color: meta.color,
      };
    });

    // 如果当前选中的类型已不存在，重置筛选
    const currentRawValues = new Set(types.map(([, raw]) => raw));
    if (this.sensorType && !currentRawValues.has(this.sensorType)) {
      this.sensorType = null;
    }
  }

  /** 手动刷新实时概览 */
  refreshLatest(): void {
    this.trendLoadedSet.clear();
    this.sensorTrendMap.clear();
    this.loadSensorLatest();
  }

  /**
   * 获取传感器最新值的状态
   * 根据时间戳和 online 字段判断在线/离线
   * - 若返回数据带 status 字段，则按字段判断
   * - 若带 online 字段，则按字段判断
   * - 否则按时间戳判断（5 分钟内有数据视为在线）
   * 注意：纯函数，每次返回新值才能在 OnPush 下触发模板重渲染
   */
  getSensorStatus(item: any): 'online' | 'offline' {
    if (!item) return 'offline';
    if (item.status) {
      return item.status === 'online' || item.status === 'normal' ? 'online' : 'offline';
    }
    if (item.online === false) {
      return 'offline';
    }
    if (item.online === true) {
      return 'online';
    }
    if (item.ts) {
      const ts = new Date(item.ts).getTime();
      const diff = Date.now() - ts;
      return diff <= 5 * 60 * 1000 ? 'online' : 'offline';
    }
    return 'offline';
  }

  getSensorStatusLabel(item: any): string {
    return this.getSensorStatus(item) === 'online' ? '在线' : '离线';
  }

  /** 获取传感器状态的严重程度（用于 Tag 颜色） */
  getSensorStatusSeverity(item: any): 'success' | 'danger' {
    return this.getSensorStatus(item) === 'online' ? 'success' : 'danger';
  }

  /** 获取传感器迷你趋势数据（返回新数组，强制触发 OnPush 变更检测） */
  getSensorTrend(deviceId: string): { value: number; ts: string }[] {
    const arr = this.sensorTrendMap.get(deviceId);
    return arr ? arr.slice() : [];
  }

  /** 只取数值（给 sparkline [data]） */
  getSensorTrendValues(deviceId: string): number[] {
    const arr = this.sensorTrendMap.get(deviceId);
    return arr ? arr.map(p => p.value) : [];
  }

  /** 只取时间戳（给 sparkline [timestamps]） */
  getSensorTrendTimes(deviceId: string): string[] {
    const arr = this.sensorTrendMap.get(deviceId);
    return arr ? arr.map(p => p.ts) : [];
  }

  /** 传感器类型元数据（动态映射：图标+主题色） */
  private static readonly SENSOR_META: Record<string, { icon: string; color: string; defaultUnit: string }> = {
    dust:          { icon: 'pi-cloud',          color: '#1e3f66', defaultUnit: 'mg/m³' },
    windSpeed:     { icon: 'pi-flag',           color: '#06b6d4', defaultUnit: 'm/s'   },
    windPressure:  { icon: 'pi-compass',        color: '#3b82f6', defaultUnit: 'Pa'    },
    ch4:           { icon: 'pi-sparkles',       color: '#f59e0b', defaultUnit: '%LEL'  },
    co:            { icon: 'pi-heart',          color: '#ef4444', defaultUnit: 'ppm'   },
    temperature:   { icon: 'pi-sun',            color: '#f97316', defaultUnit: '°C'    },
    humidity:      { icon: 'pi-wave-pulse',     color: '#0ea5e9', defaultUnit: '%RH'   },
    flowMeter:     { icon: 'pi-arrow-right-arrow-left', color: '#8b5cf6', defaultUnit: 'm³/h' },
    pump:          { icon: 'pi-cog',            color: '#64748b', defaultUnit: ''       },
    belt:          { icon: 'pi-arrows-h',       color: '#78716c', defaultUnit: ''       },
    // 报警传感器
    infrared:      { icon: 'pi-eye',            color: '#ef4444', defaultUnit: ''       },
    touch:         { icon: 'pi-bullseye',       color: '#8b5cf6', defaultUnit: ''       },
    smoke:         { icon: 'pi-cloud',          color: '#64748b', defaultUnit: ''       },
    vibration:     { icon: 'pi-chart-bar',      color: '#f59e0b', defaultUnit: ''       },
    flame:         { icon: 'pi-bell',           color: '#f97316', defaultUnit: ''       },
    shearerPosition: { icon: 'pi-map-marker',   color: '#3b82f6', defaultUnit: ''       },
    shieldAdvance: { icon: 'pi-arrow-up',       color: '#06b6d4', defaultUnit: ''       },
    shieldLower:   { icon: 'pi-arrow-down',     color: '#0ea5e9', defaultUnit: ''       },
    topCoalCaving:  { icon: 'pi-download',      color: '#78716c', defaultUnit: ''       },
    // coalMachine.* 后端直发键（edge-conductor W6 推送只发 coalMachine.* 且不带 sensorTypeName）
    'coalMachine.motionDirection': { icon: 'pi-arrow-right', color: '#8b5cf6', defaultUnit: '' },
    'coalMachine.clean':           { icon: 'pi-star',        color: '#64748b', defaultUnit: '' },
    unknown:       { icon: 'pi-bolt',           color: '#1e3f66', defaultUnit: ''       },
  };

  /** 后端 coalMachine.* 键 → 前端 canonical 键（复用现有 SENSOR_META / configSensorTypeOptions 表项） */
  private static readonly COAL_MACHINE_ALIASES: Record<string, string> = {
    'coalMachine.coalPosition': 'shearerPosition',
    'coalMachine.coalPositionDisplay': 'shearerPosition',
    'coalMachine.moveSupport': 'shieldAdvance',
    'coalMachine.dropSupport': 'shieldLower',
    'coalMachine.topCoal': 'topCoalCaving',
  };

  /**
   * 非传感器类型前缀：这些 key 来自集控器状态位/报警位（如 coalMachine.*）或
   * 控制器喷雾状态位（spray.*），协议上不是物理采集传感器，且当前无对应业务，
   * 故在实时监控中隐藏、不计入传感器统计。
   * 注：spray.* 仍会落库 GreptimeDB（sensor_samples），供降尘效果分析使用，仅前端隐藏。
   */
  private static readonly NON_SENSOR_PREFIXES: string[] = ['coalMachine.', 'spray.'];

  /** 从 sensorMap 取值并排除非传感器类型，作为实时监控展示数据源 */
  private buildSensorLatest(): any[] {
    return Array.from(this.sensorMap.values()).filter(
      (s) => !MonitoringComponent.NON_SENSOR_PREFIXES.some((p) => (s?.sensor_type || '').startsWith(p)),
    );
  }

  /** 判断是否为布尔型传感器（值为 0/1） */
  isBooleanSensor(sensorType: string): boolean {
    const t = (sensorType || '').toLowerCase();
    return t === 'infrared' || t === 'touch' || t === '红外' || t === '触控';
  }

  /** 布尔值格式化：0→待机，1→触发 */
  formatBoolValue(val: number): string {
    return val >= 1 ? '触发' : '待机';
  }

  /** 布尔传感器触发次数（开启的采样点数，由 avg * total 估算） */
  getBoolTriggerCount(card: any): number {
    return Math.round((card.avg || 0) * (card.total || 0));
  }

  /**
   * 传感器阈值参考线（行业通用值）
   * - dust（粉尘 mg/m³）：4 警告 / 10 报警（GBZ 2.1 短时间接触限值）
   * - temperature（温度 °C）：35 高温警告 / 45 高温报警
   * - humidity（湿度 %RH）：30 干燥警告 / 80 潮湿警告
   * - ch4（甲烷 %LEL）：25 警告 / 50 报警
   * - co（一氧化碳 ppm）：50 警告 / 200 报警
   * 实际阈值应从设备配置/管理后台读取；此处先按行业通用值给默认值
   */
  private static readonly SENSOR_THRESHOLDS: Record<string, { value: number; color: string; label?: string }[]> = {
    dust: [
      { value: 4, color: '#f59e0b', label: '警告' },
      { value: 10, color: '#ef4444', label: '报警' },
    ],
    temperature: [
      { value: 35, color: '#f59e0b', label: '高温' },
      { value: 45, color: '#ef4444', label: '危险' },
    ],
    humidity: [
      { value: 30, color: '#f59e0b', label: '干燥' },
      { value: 80, color: '#0ea5e9', label: '潮湿' },
    ],
    ch4: [
      { value: 25, color: '#f59e0b', label: '警告' },
      { value: 50, color: '#ef4444', label: '报警' },
    ],
    co: [
      { value: 50, color: '#f59e0b', label: '警告' },
      { value: 200, color: '#ef4444', label: '报警' },
    ],
  };

  /** 将后端 sensor_type 归一化为前端 canonical 键：去数字后缀 + coalMachine.* 别名映射 */
  private canonicalSensorKey(type: string): string {
    const base = (type || 'unknown').replace(/\d+$/, '');
    return MonitoringComponent.COAL_MACHINE_ALIASES[base] || base;
  }

  /** 获取传感器元数据（图标/颜色/默认单位），未知类型返回默认值 */
  getSensorMeta(type: string): { icon: string; color: string; defaultUnit: string } {
    const key = this.canonicalSensorKey(type);
    return MonitoringComponent.SENSOR_META[key] || MonitoringComponent.SENSOR_META['unknown'];
  }

  /**
   * 获取传感器阈值参考线
   * - 粉尘浓度（dust）：根据国家职业卫生标准 GBZ 2.1
   *   - 警告线 4 mg/m³（短时间接触容许浓度）
   *   - 报警线 10 mg/m³
   * - 温度（temperature）：高温警告
   * - 湿度（humidity）：过低/过高警告
   * - 气体（co/ch4/h2s）：安全阈值
   * 实际阈值应从设备配置/管理后台读取；此处先按行业通用值给默认值
   */
  getSensorThresholds(type: string): { value: number; color: string; label?: string }[] {
    const baseType = (type || 'unknown').replace(/\d+$/, '');
    const t = MonitoringComponent.SENSOR_THRESHOLDS[baseType];
    return t || [];
  }

  /** 计算趋势变化：返回最近两个点的差值和方向 */
  getTrendDelta(deviceId: string): { direction: 'up' | 'down' | 'flat'; delta: number } {
    const trend = this.sensorTrendMap.get(deviceId) || [];
    if (trend.length < 2) return { direction: 'flat', delta: 0 };
    const last = trend[trend.length - 1].value;
    const prev = trend[trend.length - 2].value;
    const delta = last - prev;
    const threshold = Math.abs(last * 0.005); // 0.5% 以内视为平稳
    if (delta > threshold) return { direction: 'up', delta };
    if (delta < -threshold) return { direction: 'down', delta };
    return { direction: 'flat', delta: 0 };
  }

  /** 相对时间格式化："X秒前"/"X分钟前"/"X小时前" */
  formatRelativeTime(ts: string): string {
    if (!ts) return '-';
    const diff = Date.now() - new Date(ts).getTime();
    if (diff < 0) return '刚刚';
    const sec = Math.floor(diff / 1000);
    if (sec < 60) return `${sec}秒前`;
    const min = Math.floor(sec / 60);
    if (min < 60) return `${min}分钟前`;
    const hr = Math.floor(min / 60);
    if (hr < 24) return `${hr}小时前`;
    const day = Math.floor(hr / 24);
    return `${day}天前`;
  }

  /** ngFor trackBy 优化：按 device_id 跟踪，避免全量重绘 */
  trackByDeviceId(_index: number, item: any): string {
    return item.device_id;
  }

  /** 历史卡片 trackBy */
  trackByHistoryCard(_index: number, card: { deviceId: string }): string {
    return card.deviceId;
  }

  // ════════════════════════════════════════════
  //  历史趋势（Tab 1）
  // ════════════════════════════════════════════

  /** 传感器类型按钮点击 → 切换类型并自动查询 */
  onSensorTypeSelect(type: string | null): void {
    this.sensorType = type;
    this.querySensors();
  }

  /**
   * 处理快捷时间区间按钮点击
   * - 设置 dateRange
   * - 自动触发查询
   * - 优化 limit：时间越长越多的点
   */
  onQuickRange(key: string): void {
    this.activeRange = key;
    const range = this.quickRanges.find(r => r.key === key);
    if (!range) return;
    const now = new Date();
    const from = new Date(now.getTime() - range.minutes * 60 * 1000);
    this.dateRange = [from, now];
    this.querySensors();
  }

  /** 查询传感器历史数据 */
  querySensors(): void {
    if (!this.fromIso || !this.toIso) {
      this.messageHandler.showError('请选择时间范围');
      return;
    }
    // 如果有层级导航选中，检查是否有选中的分控器
    const subSensorIds = this.getSelectedSubSensorIds();
    if (this.historyHierarchy.length > 0 && subSensorIds.length === 0) {
      this.messageHandler.showError('请选择一个分控器');
      return;
    }

    this.sensorLoading = true;
    this.loading = true;
    this.error = null;

    // 根据时间区间动态调整聚合步长
    const fromMs = new Date(this.fromIso).getTime();
    const toMs = new Date(this.toIso).getTime();
    const spanSec = Math.max(1, (toMs - fromMs) / 1000);
    const spanMin = spanSec / 60;

    // 动态 step：< 1小时用1分钟，1-6小时用5分钟，6-24小时用15分钟，> 24小时用30分钟
    let step: string;
    if (spanMin <= 60) {
      step = '1m';
    } else if (spanMin <= 360) {
      step = '5m';
    } else if (spanMin <= 1440) {
      step = '15m';
    } else {
      step = '30m';
    }

    // 层级导航模式：不传 device_id，查询后按分控器传感器列表客户端过滤
    const useHierarchy = subSensorIds.length > 0;
    const subSensorIdSet = useHierarchy ? new Set(subSensorIds) : null;

    this.historyService
      .querySensorHistory({
        device_id: useHierarchy ? undefined : (this.sensorDeviceId || undefined),
        type: this.sensorType || undefined,
        from: this.fromIso,
        to: this.toIso,
        agg: 'avg',
        step,
        limit: 10000,
      })
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (res: SensorHistoryResponse) => {
          let points = res.points || [];
          // 客户端过滤：只保留选中分控器下的传感器数据
          if (subSensorIdSet) {
            points = points.filter(p => subSensorIdSet!.has(p.device_id));
          }
          this.sensorPoints = points;
          this.buildHistoryCards();
          this.sensorLoading = false;
          this.loading = false;
          this.cdr.markForCheck();
        },
        error: () => {
          this.messageHandler.showError('查询传感器历史失败');
          this.sensorLoading = false;
          this.loading = false;
          this.error = '查询传感器历史失败，请重试';
          this.sensorPoints = [];
          this.cdr.markForCheck();
        },
      });
  }

  /** 将查询结果构建为平铺传感器卡片数组 */
  private buildHistoryCards(): void {
    if (!this.sensorPoints.length) {
      this.historyCards = [];
      return;
    }

    // 按 device_id 分组
    const deviceMap = new Map<string, SensorPoint[]>();
    for (const p of this.sensorPoints) {
      const arr = deviceMap.get(p.device_id) || [];
      arr.push(p);
      deviceMap.set(p.device_id, arr);
    }

    const cards: typeof this.historyCards = [];

    deviceMap.forEach((points, deviceId) => {
      points.sort((a, b) => new Date(a.ts).getTime() - new Date(b.ts).getTime());
      const values = points.map(p => p.value);
      const timestamps = points.map(p => p.ts);
      const statusCodes = points.map(p => p.status_code);
      const min = Math.min(...values);
      const max = Math.max(...values);
      const avg = values.reduce((s, v) => s + v, 0) / values.length;
      const latest = values[values.length - 1];
      const sensorType = points[0].sensor_type || 'unknown';
      const meta = this.getSensorMeta(sensorType);
      const unit = points[0].unit || meta.defaultUnit;

      cards.push({
        deviceId,
        sensorType,
        typeName: this.getSensorTypeLabel(sensorType),
        icon: meta.icon,
        color: meta.color,
        unit,
        values,
        timestamps,
        statusCodes,
        min,
        max,
        avg: Math.round(avg * 100) / 100,
        latest,
        total: values.length,
      });
    });

    // 按类型名 + 设备 ID 排序，同类型的传感器聚在一起
    cards.sort((a, b) => {
      const t = a.typeName.localeCompare(b.typeName, 'zh');
      return t !== 0 ? t : a.deviceId.localeCompare(b.deviceId);
    });

    this.historyCards = cards;
  }

  // ════════════════════════════════════════════
  //  事件时间分布（前端分箱）
  // ════════════════════════════════════════════

  /** 将事件时间戳数组分箱为 {label, count} 用于 CSS 柱状图 */
  buildTimeBuckets(timestamps: string[]): { label: string; count: number }[] {
    if (!timestamps.length || !this.fromIso || !this.toIso) return [];
    const from = new Date(this.fromIso).getTime();
    const to = new Date(this.toIso).getTime();
    const rangeMs = to - from;
    // 自动选分箱粒度
    let bucketMs: number, fmt: (d: Date) => string;
    if (rangeMs <= 3 * 86400000) {
      bucketMs = 3600000; // 1h
      fmt = d => `${d.getMonth() + 1}/${d.getDate()} ${String(d.getHours()).padStart(2, '0')}时`;
    } else if (rangeMs <= 30 * 86400000) {
      bucketMs = 86400000; // 1d
      fmt = d => `${d.getMonth() + 1}/${d.getDate()}`;
    } else {
      bucketMs = 7 * 86400000; // 1w
      fmt = d => `${d.getMonth() + 1}/${d.getDate()}周`;
    }
    const buckets = new Map<number, number>();
    for (const ts of timestamps) {
      const t = new Date(ts).getTime();
      const key = Math.floor((t - from) / bucketMs);
      buckets.set(key, (buckets.get(key) || 0) + 1);
    }
    const totalBuckets = Math.ceil(rangeMs / bucketMs);
    const result: { label: string; count: number }[] = [];
    for (let i = 0; i < totalBuckets; i++) {
      const d = new Date(from + i * bucketMs);
      result.push({ label: fmt(d), count: buckets.get(i) || 0 });
    }
    return result;
  }

  get eventTimeBuckets(): { label: string; count: number }[] {
    return this.buildTimeBuckets(this.events.map(e => e.ts));
  }

  get systemEventTimeBuckets(): { label: string; count: number }[] {
    return this.buildTimeBuckets(this.systemEvents.map(e => e.ts));
  }

  get eventChartMax(): number {
    return Math.max(1, ...this.eventTimeBuckets.map(b => b.count));
  }

  get systemEventChartMax(): number {
    return Math.max(1, ...this.systemEventTimeBuckets.map(b => b.count));
  }

  // ════════════════════════════════════════════
  //  设备事件（Tab 3）
  // ════════════════════════════════════════════

  /** 查询设备事件历史 */
  queryEvents(): void {
    if (!this.fromIso || !this.toIso) {
      this.messageHandler.showError('请选择时间范围');
      return;
    }
    this.eventLoading = true;
    this.eventError = null;
    this.historyService
      .queryEventHistory({
        device_id: this.eventDeviceId || undefined,
        type: this.eventType || undefined,
        level: this.eventLevel || undefined,
        from: this.fromIso,
        to: this.toIso,
        limit: 200,
      })
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (res: EventHistoryResponse) => {
          this.events = res.events || [];
          this.eventTotal = res.total ?? this.events.length;
          this.eventLoading = false;
          this.cdr.markForCheck();
        },
        error: () => {
          this.eventLoading = false;
          this.eventError = '查询设备事件失败，请重试';
          this.cdr.markForCheck();
        },
      });
  }

  // ════════════════════════════════════════════
  //  系统事件（Tab 4）
  // ════════════════════════════════════════════

  /** 查询系统事件历史 */
  querySystemHistory(): void {
    if (!this.fromIso || !this.toIso) {
      this.messageHandler.showError('请选择时间范围');
      return;
    }
    this.systemLoading = true;
    this.systemEventError = null;
    this.historyService
      .getSystemHistory({
        device_id: this.systemDeviceId || undefined,
        level: this.systemLevel || undefined,
        from: this.fromIso,
        to: this.toIso,
        limit: 200,
      })
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (res: SystemHistoryResponse) => {
          this.systemEvents = res?.events || [];
          this.systemEventTotal = res?.total ?? this.systemEvents.length;
          this.systemLoading = false;
          this.cdr.markForCheck();
        },
        error: () => {
          this.systemLoading = false;
          this.systemEventError = '查询系统事件失败，请重试';
          this.cdr.markForCheck();
        },
      });
  }

  // ════════════════════════════════════════════
  //  采集配置管理（Tab 3）
  // ════════════════════════════════════════════

  /** 加载采集配置列表 */
  loadCollectionConfigs(): void {
    this.configLoading = true;
    this.loading = true;
    this.error = null;
    this.historyService
      .getCollectionConfigs()
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (res: any) => {
          this.collectionConfigs = Array.isArray(res) ? res : (res?.data ?? []);
          this.configLoading = false;
          this.loading = false;
          this.cdr.markForCheck();
        },
        error: () => {
          this.messageHandler.showError('加载采集配置失败');
          this.configLoading = false;
          this.loading = false;
          this.error = '加载采集配置失败，请重试';
          this.collectionConfigs = [];
          this.cdr.markForCheck();
        },
      });
  }

  /** 打开新增配置弹窗 */
  openCreateConfigDialog(): void {
    // 如果集控器列表为空，尝试重新加载（不阻塞 Drawer 打开）
    if (!this.deviceListLoading && this.allCollectorDevices.length === 0) {
      this.loadDeviceList();
    }

    this.editingConfig = {
      protocol_instance_code: 'default',
      device_id: null,
      sensor_type: null,
      check_interval_seconds: 90,
      enabled: true,
      extra_config: null,
    };
    this.showCollectionConfigDialog = true;

    // 立即初始化集控器下拉：使用 default（即显示所有集控器）
    // 如果集控器列表还未加载完，filterCollectorIdsByProtocol 会把请求挂起到 pendingProtocolFilter
    this.filterCollectorIdsByProtocol('default');

    this.cdr.markForCheck();
  }

  /** 打开编辑配置弹窗 */
  openEditConfigDialog(config: any): void {
    const cloned = { ...config };
    // 解析 extra_config，如果是 JSON 则提取 description 字段
    if (cloned.extra_config) {
      try {
        const parsed = JSON.parse(cloned.extra_config);
        if (parsed && typeof parsed === 'object' && parsed.description) {
          cloned.extra_config = parsed.description;
        }
      } catch {
        // 不是 JSON，保持原值
      }
    }
    this.editingConfig = cloned;
    this.showCollectionConfigDialog = true;

    // 根据已有协议实例立即过滤集控器下拉
    // 如果集控器列表未就绪，filterCollectorIdsByProtocol 会把请求挂起到 pendingProtocolFilter
    const protocolCode = cloned.protocol_instance_code || 'default';
    this.filterCollectorIdsByProtocol(protocolCode);

    this.cdr.markForCheck();
  }

  /** 关闭配置弹窗 */
  closeConfigDialog(): void {
    this.showCollectionConfigDialog = false;
    this.editingConfig = null;
    this.cdr.markForCheck();
  }

  /** 保存采集配置（新增或更新） */
  saveCollectionConfig(): void {
    if (!this.editingConfig) {
      return;
    }
    if (!this.editingConfig.protocol_instance_code) {
      this.messageHandler.showError('请填写协议实例编码');
      return;
    }
    this.configSaving = true;
    // 处理备注：纯文本转 JSON 格式存储
    let extraConfig: string | null = null;
    if (this.editingConfig.extra_config) {
      const raw = this.editingConfig.extra_config.trim();
      // 如果已经是 JSON 格式则直接用，否则包装为 {description: "..."}
      try {
        JSON.parse(raw);
        extraConfig = raw;
      } catch {
        extraConfig = JSON.stringify({ description: raw });
      }
    }

    const payload = {
      protocol_instance_code: this.editingConfig.protocol_instance_code,
      device_id: this.editingConfig.device_id || null,
      sensor_type: this.editingConfig.sensor_type || null,
      check_interval_seconds: this.editingConfig.check_interval_seconds,
      enabled: this.editingConfig.enabled,
      extra_config: extraConfig,
    };
    const id = this.editingConfig.id;
    const req$ = id
      ? this.historyService.updateCollectionConfig(id, payload)
      : this.historyService.createCollectionConfig(payload);
    req$.pipe(takeUntil(this.destroy$)).subscribe({
      next: () => {
        this.messageHandler.showSuccess(id ? '更新采集配置成功' : '新增采集配置成功');
        this.configSaving = false;
        this.closeConfigDialog();
        this.loadCollectionConfigs();
      },
      error: () => {
        this.messageHandler.showError('保存采集配置失败');
        this.configSaving = false;
        this.cdr.markForCheck();
      },
    });
  }

  /** 删除采集配置 */
  deleteCollectionConfig(id: number): void {
    if (!confirm('确认删除该采集配置？此操作不可撤销。')) {
      return;
    }
    this.historyService
      .deleteCollectionConfig(id)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: () => {
          this.messageHandler.showSuccess('删除采集配置成功');
          this.loadCollectionConfigs();
        },
        error: () => {
          this.messageHandler.showError('删除采集配置失败');
        },
      });
  }

  // ════════════════════════════════════════════
  //  导出 CSV（前端生成，确保与当前展示数据一致）
  // ════════════════════════════════════════════

  exportData(table: string): void {
    let csvContent = '';
    let filename = '';

    switch (table) {
      case 'sensor_samples':
        if (!this.sensorPoints.length) {
          this.messageHandler.showError('无数据可导出');
          return;
        }
        // 按卡片分组导出，包含统计信息
        csvContent = this.buildSensorCsv();
        filename = `传感器历史数据_${this.formatFilenameTime()}.csv`;
        break;

      case 'device_events':
        if (!this.events.length) {
          this.messageHandler.showError('无数据可导出');
          return;
        }
        csvContent = this.buildEventsCsv();
        filename = `设备事件历史_${this.formatFilenameTime()}.csv`;
        break;

      case 'system_events':
        if (!this.systemEvents.length) {
          this.messageHandler.showError('无数据可导出');
          return;
        }
        csvContent = this.buildSystemEventsCsv();
        filename = `系统事件历史_${this.formatFilenameTime()}.csv`;
        break;

      default:
        this.messageHandler.showError('未知的导出类型');
        return;
    }

    // 添加 BOM 头确保 Excel 正确识别 UTF-8
    const bom = '\uFEFF';
    const blob = new Blob([bom + csvContent], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
    this.messageHandler.showSuccess(`导出成功，共 ${this.getExportRowCount(table)} 行`);
  }

  /** 构建传感器数据 CSV：按卡片分组，包含统计摘要 */
  private buildSensorCsv(): string {
    const lines: string[] = [];

    // 表头
    lines.push('设备ID,传感器类型,时间戳,数值,单位');

    // 按卡片顺序输出（已排序）
    for (const card of this.historyCards) {
      // 获取该设备的所有数据点
      const devicePoints = this.sensorPoints.filter(p => p.device_id === card.deviceId);
      devicePoints.sort((a, b) => new Date(a.ts).getTime() - new Date(b.ts).getTime());

      for (const p of devicePoints) {
        const ts = this.formatCsvTime(p.ts);
        const typeName = this.escapeCsvField(card.typeName);
        const deviceId = this.escapeCsvField(p.device_id);
        const unit = this.escapeCsvField(p.unit || card.unit);
        lines.push(`${deviceId},${typeName},${ts},${p.value},${unit}`);
      }
    }

    // 添加统计摘要（空行后）
    lines.push('');
    lines.push('统计摘要');
    lines.push('设备ID,传感器类型,数据点数,最小值,最大值,平均值,最新值');
    for (const card of this.historyCards) {
      const deviceId = this.escapeCsvField(card.deviceId);
      const typeName = this.escapeCsvField(card.typeName);
      lines.push(`${deviceId},${typeName},${card.total},${card.min},${card.max},${card.avg},${card.latest}`);
    }

    return lines.join('\n');
  }

  /** 构建设备事件 CSV */
  private buildEventsCsv(): string {
    const lines: string[] = [];
    lines.push('时间,设备ID,事件类型,级别,原因');

    for (const e of this.events) {
      const ts = this.formatCsvTime(e.ts);
      const deviceId = this.escapeCsvField(e.device_id);
      const eventType = this.escapeCsvField(this.getEventTypeName(e.event_type));
      const level = this.escapeCsvField(e.event_level || '');
      const reason = this.escapeCsvField(e.reason || '');
      lines.push(`${ts},${deviceId},${eventType},${level},${reason}`);
    }

    return lines.join('\n');
  }

  /** 构建系统事件 CSV */
  private buildSystemEventsCsv(): string {
    const lines: string[] = [];
    lines.push('时间,模块,事件类型,级别,消息');

    for (const e of this.systemEvents) {
      const ts = this.formatCsvTime(e.ts);
      const module = this.escapeCsvField(e.module || '');
      const eventType = this.escapeCsvField(this.getEventTypeName(e.event_type));
      const level = this.escapeCsvField(e.event_level || '');
      const message = this.escapeCsvField(e.message || '');
      lines.push(`${ts},${module},${eventType},${level},${message}`);
    }

    return lines.join('\n');
  }

  /** CSV 字段转义：包含逗号、引号、换行的字段用双引号包裹 */
  private escapeCsvField(field: string): string {
    if (!field) return '';
    if (field.includes(',') || field.includes('"') || field.includes('\n')) {
      return `"${field.replace(/"/g, '""')}"`;
    }
    return field;
  }

  /** 格式化时间戳为 CSV 友好的本地时间 */
  private formatCsvTime(ts: string): string {
    const d = new Date(ts);
    const pad = (n: number) => n.toString().padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
  }

  /** 文件名中的时间戳 */
  private formatFilenameTime(): string {
    const d = new Date();
    const pad = (n: number) => n.toString().padStart(2, '0');
    return `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}_${pad(d.getHours())}${pad(d.getMinutes())}`;
  }

  /** 获取导出行数（用于成功提示） */
  private getExportRowCount(table: string): number {
    switch (table) {
      case 'sensor_samples': return this.sensorPoints.length;
      case 'device_events': return this.events.length;
      case 'system_events': return this.systemEvents.length;
      default: return 0;
    }
  }

  /** 事件类型中文映射 */
  private getEventTypeName(type: string): string {
    const map: Record<string, string> = {
      online: '上线',
      reconnect: '重连',
      offline: '离线',
      status_change: '状态变化',
      alarm_trigger: '报警触发',
      alarm_clear: '报警清除',
      config_change: '配置变更',
      fault: '故障',
    };
    return map[type] || type;
  }

  // ════════════════════════════════════════════
  //  错误重试
  // ════════════════════════════════════════════

  /** 重试当前 Tab 的最后一次操作 */
  retry(): void {
    this.error = null;
    this.refreshActiveTab();
  }

  // ════════════════════════════════════════════
  //  辅助方法
  // ════════════════════════════════════════════

  /** 获取匹配来源的中文描述 */
  getMatchedByText(matchedBy: string): string {
    const map: { [key: string]: string } = {
      sensor: '精确匹配（集控器+传感器类型）',
      device: '集控器匹配',
      sensor_type: '传感器类型匹配',
      protocol: '协议实例匹配',
      global: '全局默认',
      fallback: '硬编码兜底（90秒）',
    };
    return map[matchedBy] || matchedBy;
  }

  /** 获取传感器类型的中文标签 */
  getSensorTypeLabel(type: string | null): string {
    if (!type) return '所有类型';
    const key = this.canonicalSensorKey(type);
    // 先精确匹配
    const exact = this.configSensorTypeOptions.find((o) => o.value === key);
    if (exact) return exact.label;
    // 模糊匹配：去掉数字后缀再查（兼容旧数据如 "dust0614" -> "dust"）
    const baseType = key.replace(/\d+$/, '');
    if (baseType !== key) {
      const fuzzy = this.configSensorTypeOptions.find((o) => o.value === baseType);
      if (fuzzy) return fuzzy.label;
    }
    // 都匹配不上，显示归一化后的值
    return key;
  }

  /** 获取协议实例的名称（优先显示名称，找不到则显示编码） */
  getProtocolName(code: string): string {
    if (!code) return '';
    if (code === 'default') return 'default（全局默认）';
    return this.protocolNameMap.get(code) || code;
  }

  /** 获取设备的显示名称（产品名称 + ID） */
  getDeviceDisplayName(deviceId: string | null): string {
    if (!deviceId) return '所有集控器';
    const device = this.deviceInfoMap.get(deviceId);
    if (!device) return deviceId;
    const productName = device.product_name
      || this.productMetadata.getProductName(device.product_code,
           device.device_category === 'main_controller' ? '集控器' : '传感器');
    return `${productName} (${deviceId})`;
  }

  /**
   * 获取传感器卡片的层级显示：集控器 › 分控器
   * 优先显示"产品类型#设备短ID"，让用户一眼能看出"哪个分站/分控器"
   * - 集控器: "喷雾降尘分站#1234567891" （device_id 本身就是短号）
   * - 分控器: "喷雾分控器#1" （从 device_id 截取 _N 后缀作为编号）
   * 鼠标悬停时显示完整 device_id
   */
  getHierarchyDisplay(item: any, level: 'main' | 'sub'): { text: string; title: string } {
    if (level === 'main') {
      const productCode = item?.main_controller_code;
      const productName = item?.main_controller_name
        || this.productMetadata.getProductName(productCode, '集控器');
      const id = item?.main_controller_id || '';
      // 集控器 device_id 短号（如 "1234567891"）通常就是 MAC 末段，直接显示
      return { text: `${productName}#${id}`, title: `集控器 ${id}` };
    } else {
      const productCode = item?.sub_controller_code;
      const productName = item?.sub_controller_name
        || this.productMetadata.getProductName(productCode, '分控器');
      const id = item?.sub_controller_id || '';
      // 从 device_id 提取编号：1234567891_1 -> 1；1234567891_2 -> 2
      const shortNo = this.extractSubControllerNumber(id);
      return { text: `${productName}#${shortNo}`, title: `分控器 ${id}` };
    }
  }

  /**
   * 从分控器 device_id 提取简短编号
   * 1234567891_1        -> 1
   * 1234567891_2        -> 2
   * 1234567891-C1       -> 1
   * 1234567891-S4-1     -> 1 (频率传感器)
   * 其它                -> 完整 id
   */
  extractSubControllerNumber(deviceId: string): string {
    if (!deviceId) return '-';
    // 优先匹配 _N 结尾
    const m = deviceId.match(/[_-](\d+)$/);
    if (m) return m[1];
    // 匹配 -CN
    const cn = deviceId.match(/[_-]C(\d+)$/i);
    if (cn) return cn[1];
    return deviceId;
  }

  /**
   * 集控器短号：取 device_id 的尾段（MAC 末段通常是 7-10 位数字）
   * 1234567891              -> 1234567891
   * 1234567891-mc-001       -> 001
   * 默认直接显示完整 ID，因为集控器 ID 通常就是短 MAC
   */
  getShortMainId(deviceId: string): string {
    if (!deviceId) return '-';
    // 如果是 MAC 形态的全数字，直接用
    if (/^\d{6,}$/.test(deviceId)) return deviceId;
    // 否则取最后一段（去掉前缀）
    const parts = deviceId.split(/[-_]/);
    return parts[parts.length - 1] || deviceId;
  }

  /**
   * 传感器短号：去掉集控器前缀，只显示分控器后段
   * 1234567891_1_f1        -> 1_f1
   * 1234567891_1_a6        -> 1_a6
   * 1234567891_1           -> 1
   */
  getSensorShortId(deviceId: string): string {
    if (!deviceId) return '-';
    // 去掉第一段（下划线/横线分隔的最左段）
    const idx = deviceId.search(/[-_]/);
    if (idx > 0) return deviceId.substring(idx + 1);
    return deviceId;
  }

  /**
   * 完整层级提示（用于 hover device-hierarchy 整体时）
   */
  getFullHierarchyTip(item: any): string {
    const parts: string[] = [];
    if (item.main_controller_id) {
      parts.push(`分站: ${item.main_controller_name || '集控器'} (${item.main_controller_id})`);
    }
    if (item.sub_controller_id) {
      parts.push(`分控器: ${item.sub_controller_name || '分控器'} (${item.sub_controller_id})`);
    }
    if (item.device_id) {
      parts.push(`传感器: ${item.sensor_type_name || item.product_name || '传感器'} (${item.device_id})`);
    }
    return parts.join('\n');
  }

  /** 获取事件级别的严重程度（用于 Tag 颜色） */
  getEventLevelSeverity(level: string): 'success' | 'warn' | 'danger' | 'info' {
    switch (level) {
      case 'info':
        return 'info';
      case 'warn':
        return 'warn';
      case 'error':
        return 'danger';
      default:
        return 'info';
    }
  }

  /** 获取事件类型的中文标签 */
  getEventLabel(eventType: string): string {
    const labels: Record<string, string> = {
      online: '上线',
      reconnect: '重连',
      offline: '离线',
      status_change: '状态变化',
      alarm_trigger: '报警触发',
      alarm_clear: '报警清除',
      config_change: '配置变更',
      fault: '故障',
    };
    return labels[eventType] || eventType;
  }

  /** 获取事件类型的 Tag 颜色（精细化） */
  getEventTypeSeverity(eventType: string): 'success' | 'warn' | 'danger' | 'info' {
    switch (eventType) {
      case 'online':
      case 'reconnect':
        return 'success';
      case 'offline':
        return 'warn';
      case 'fault':
      case 'alarm_trigger':
        return 'danger';
      case 'alarm_clear':
        return 'success';
      case 'status_change':
      case 'config_change':
        return 'info';
      default:
        return 'info';
    }
  }

  /** 事件统计摘要 */
  get eventStats(): { total: number; alarm: number; offline: number; fault: number; online: number } {
    const total = this.events.length;
    let alarm = 0, offline = 0, fault = 0, online = 0;
    for (const e of this.events) {
      if (e.event_type === 'alarm_trigger') alarm++;
      else if (e.event_type === 'offline') offline++;
      else if (e.event_type === 'fault') fault++;
      else if (e.event_type === 'online' || e.event_type === 'reconnect') online++;
    }
    return { total, alarm, offline, fault, online };
  }

  /** 时间格式化 */
  formatTime(ts: string): string {
    if (!ts) return '-';
    return new Date(ts).toLocaleString('zh-CN', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
  }
}
