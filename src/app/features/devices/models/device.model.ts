export interface Device {
  device_id: string;
  device_key: string | null;
  mac: string;
  product_code: number;
  protocol_instance_code: string;
  online: boolean;
  status: string | null;  // "online" | "offline" | "fault"
  fault: boolean | null;
  fault_reason: string | null;
  // 数据态（独立于 fault 的第三轴）：data_fresh / data_stable(环境稳定型,值不变属正常) / data_stale(值死锁,疑似异常但非硬件故障)
  data_state: string | null;
  // 2026-07-08: 后端新增 status/fault/fault_reason 字段（API 列表直接返回）
  // WebSocket 推送时也会更新这些字段
  ip: string | null;
  connection_id: string | null;
  last_heartbeat: string | null;
  created_at: string;
  updated_at: string;

  parent_device_id: string | null;
  parent_product_code: number | null;
  device_category: string;

  product_name: string | null;
  company_name: string | null;
  category_name: string | null;
  device_type: number | null;
  protocol_type: number | null;
  product_icon: string | null;
  product_description: string | null;

  // 2026-06-15 传感器阈值字段（来自 0x060e/060f 协议）
  min_range: number | null;
  max_range: number | null;
  alarm_low: number | null;
  alarm_high: number | null;
  calibration_zero: number | null;
}

export interface DeviceListResponse {
  devices: Device[];
  total: number;
  online_count: number;
}

export interface DeviceDetailResponse {
  success: boolean;
  data: Device | null;
  message: string;
}

export interface CategoryStats {
  total: number;
  online: number;
  offline: number;
  fault: number;
}

export interface DeviceStatsResponse {
  total_devices: number;
  online_devices: number;
  offline_devices: number;
  fault_devices: number;
  main_controllers: CategoryStats;
  sub_controllers: CategoryStats;
  sensors: CategoryStats;
}

export interface DeleteDeviceResponse {
  success: boolean;
  message: string;
}

export interface SetOfflineResponse {
  success: boolean;
  message: string;
}

export interface DeviceStatusData {
  device_id: string;
  online: boolean;
  last_heartbeat: string;
  connection_id?: string;
  alarm?: boolean;
  fault?: boolean;
  fault_reason?: string;
  data_state?: string;
  product_code?: number;
  tag_values?: Record<string, unknown>;
}

export interface DeviceStatusMessage {
  type: string;
  data: DeviceStatusData;
  timestamp?: string;
}
