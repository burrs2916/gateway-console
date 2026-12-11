/**
 * 历史日志数据模型
 *
 * 对应后端 /api/history/* 接口的请求/响应 DTO。
 */

// ── 传感器历史 ──

export interface SensorHistoryRequest {
  device_id?: string;
  type?: string;
  from: string;
  to: string;
  agg?: string;
  step?: string;
  limit?: number;
}

export interface SensorPoint {
  ts: string;
  device_id: string;
  sensor_type: string;
  value: number;
  unit: string;
  /** 状态码（0=正常, 8=故障），仅布尔传感器返回 */
  status_code?: number;
}

export interface SensorHistoryResponse {
  points: SensorPoint[];
}

// ── 操作日志历史 ──

export interface OperationHistoryRequest {
  device_id?: string;
  action?: string;
  result?: string;
  from: string;
  to: string;
  limit?: number;
}

export interface OperationLogItem {
  ts: string;
  request_id: string;
  command_code: string;
  action: string;
  device_id: string;
  result: string;
  result_code: number | null;
  result_msg: string | null;
  duration_ms: number | null;
  operator: string;
}

export interface OperationHistoryResponse {
  logs: OperationLogItem[];
}

// ── 设备事件历史 ──

export interface EventHistoryRequest {
  device_id?: string;
  type?: string;
  level?: string;
  from: string;
  to: string;
  limit?: number;
}

export interface EventItem {
  ts: string;
  device_id: string;
  event_type: string;
  event_level: string;
  old_value: string | null;
  new_value: string | null;
  reason: string | null;
  details: unknown;
}

export interface EventHistoryResponse {
  events: EventItem[];
  total?: number;
}

// ── 系统事件历史 ──

export interface SystemHistoryRequest {
  device_id?: string;
  level?: string;
  from: string;
  to: string;
  limit?: number;
}

export interface SystemEventItem {
  ts: string;
  event_type: string;
  event_level: string;
  module: string;
  message: string;
  details: unknown;
}

export interface SystemHistoryResponse {
  events: SystemEventItem[];
  total?: number;
}

// ── CSV 导出 ──

export interface ExportRequest {
  table: string;
  device_id?: string;
  type?: string;
  from: string;
  to: string;
  agg?: string;
  step?: string;
}

// ── 错误响应 ──

export interface HistoryErrorResponse {
  code: number;
  msg: string;
}
