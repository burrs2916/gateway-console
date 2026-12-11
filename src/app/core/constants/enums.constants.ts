/**
 * 日志级别枚举
 */
export enum LogLevel {
  DEBUG = 'debug',
  INFO = 'info',
  WARN = 'warn',
  ERROR = 'error'
}

/**
 * 设备状态枚举
 */
export enum DeviceStatus {
  ONLINE = 'online',
  OFFLINE = 'offline',
  UNKNOWN = 'unknown'
}

/**
 * 协议类型枚举
 */
export enum ProtocolType {
  MQTT = 'mqtt',
  HTTP = 'http',
  MODBUS = 'modbus',
  OPC_UA = 'opc_ua',
  COAP = 'coap'
}

/**
 * 协议类型映射（数字编码 -> 显示名称）
 */
export const PROTOCOL_TYPE_MAP: { [key: number]: string } = {
  0: '自定义',
  1: 'Modbus',
  2: 'OPC UA',
  3: 'ZigBee',
  4: 'BLE',
  5: 'TCP',
  6: 'MQTT'
};

/**
 * 获取协议类型显示名称
 */
export function getProtocolTypeName(protocolType: number | null | undefined): string {
  if (protocolType === null || protocolType === undefined) {
    return '-';
  }
  return PROTOCOL_TYPE_MAP[protocolType] || `未知协议(${protocolType})`;
}

/**
 * 消息类型枚举
 */
export enum MessageType {
  SUCCESS = 'success',
  INFO = 'info',
  WARN = 'warn',
  ERROR = 'error'
}

/**
 * 图表类型枚举
 */
export enum ChartType {
  LINE = 'line',
  BAR = 'bar',
  PIE = 'pie',
  GAUGE = 'gauge'
}
