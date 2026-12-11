/**
 * 应用配置接口定义
 * 基于 environments 配置文件
 */

/**
 * API配置接口
 */
export interface ApiConfig {
  /** API基础URL */
  baseUrl: string;
  /** 网关URL */
  gatewayUrl: string;
  /** WebSocket URL */
  websocketUrl: string;
  /** 请求超时时间（毫秒） */
  timeout: number;
}

/**
 * 功能开关配置接口
 */
export interface FeaturesConfig {
  /** 启用监控 */
  enableMonitoring: boolean;
  /** 启用仪表盘 */
  enableDashboard: boolean;
  /** 启用设备管理 */
  enableDeviceManagement: boolean;
  /** 启用协议管理 */
  enableProtocolManagement: boolean;
  /** 启用设置 */
  enableSettings: boolean;
  /** 启用调试模式 */
  enableDebugMode: boolean;
  /** 启用日志 */
  enableLogs: boolean;
}

/**
 * UI配置接口
 */
export interface UiConfig {
  /** 主题 */
  theme: string;
  /** 主色调 */
  primaryColor: string;
  /** 语言 */
  language: string;
  /** 时区 */
  timezone: string;
  /** 日期格式 */
  dateFormat: string;
}

/**
 * 监控配置接口
 */
export interface MonitoringConfig {
  /** 刷新间隔（毫秒） */
  refreshInterval: number;
  /** 最大数据点数 */
  maxDataPoints: number;
  /** 图表类型 */
  chartType: string;
  /** 启用实时更新 */
  enableRealTime: boolean;
}

/**
 * 日志配置接口
 */
export interface LoggingConfig {
  /** 日志级别 */
  level: string;
  /** 启用控制台输出 */
  enableConsole: boolean;
  /** 最大日志条数 */
  maxLogEntries: number;
}

/**
 * 缓存配置接口
 */
export interface CacheConfig {
  /** 启用缓存 */
  enabled: boolean;
  /** 缓存过期时间（毫秒） */
  ttl: number;
}

/**
 * 应用配置接口
 */
export interface AppConfig {
  /** 是否生产环境 */
  production: boolean;
  /** 应用名称 */
  name: string;
  /** 应用版本 */
  version: string;
  /** API配置 */
  api: ApiConfig;
  /** 功能开关配置 */
  features: FeaturesConfig;
  /** UI配置 */
  ui: UiConfig;
  /** 监控配置 */
  monitoring: MonitoringConfig;
  /** 日志配置 */
  logging: LoggingConfig;
  /** 缓存配置 */
  cache: CacheConfig;
}
