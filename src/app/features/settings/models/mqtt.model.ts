/**
 * MQTT相关数据模型和接口
 */

// API响应接口
export interface ApiResponse<T = any> {
  success: boolean;
  code?: string;
  message: string;
  data: T;
}

// 分页请求
export interface PaginationRequest {
  page: number;
  pageSize: number;
}

// 分页响应
export interface PaginationResponse {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
}

// 状态过滤请求
export interface StatusFilterRequest {
  enabled?: boolean;
}

// MQTT配置响应
export interface MqttConfigResponse {
  brokerUrl: string;
  brokerPort: number;
  clientId: string;
  username?: string;
  password?: string;
  keepAlive: number;
  connected: boolean;
  connectedAt?: Date;
  updatedAt: Date;
}

// MQTT配置更新请求
export interface MqttConfigUpdateRequest {
  brokerUrl: string;
  brokerPort: number;
  clientId: string;
  username?: string;
  password?: string;
  keepAlive: number;
}

// 发布配置响应
export interface PublicationResponse {
  id: number;
  scope: string;
  topic: string;
  qos: number;
  retained: boolean;
  enabled: boolean;
  publisherType: string;
  publisherConfig: any;
  createdAt: Date;
  updatedAt: Date;
}

// 发布配置创建请求
export interface PublicationCreateRequest {
  scope: string;
  topic: string;
  qos: number;
  retained: boolean;
  enabled: boolean;
  publisherType: string;
  publisherConfig: any;
}

// 发布配置更新请求
export interface PublicationUpdateRequest {
  topic: string;
  qos: number;
  retained: boolean;
  enabled: boolean;
  publisherType: string;
  publisherConfig: any;
}

// 发布配置列表响应
export interface PublicationListResponse {
  publications: PublicationResponse[];
  pagination: PaginationResponse;
}

// 订阅配置响应
export interface SubscriptionResponse {
  id: number;
  scope: string;
  topic: string;
  qos: number;
  enabled: boolean;
  subscriberType: string;
  subscriberConfig: any;
  createdAt: Date;
  updatedAt: Date;
}

// 订阅配置创建请求
export interface SubscriptionCreateRequest {
  scope: string;
  topic: string;
  qos: number;
  enabled: boolean;
  subscriberType: string;
  subscriberConfig: any;
}

// 订阅配置更新请求
export interface SubscriptionUpdateRequest {
  topic: string;
  qos: number;
  enabled: boolean;
  subscriberType: string;
  subscriberConfig: any;
}

// 订阅配置列表响应
export interface SubscriptionListResponse {
  subscriptions: SubscriptionResponse[];
  pagination: PaginationResponse;
}

// MQTT健康检查响应
export interface MqttHealthResponse {
  status: string;
  connected: boolean;
  lastCheck: Date;
  uptime?: number;
  messagesReceived?: number;
  messagesSent?: number;
  errors?: number;
}

// MQTT连接状态响应
export interface MqttConnectionStatusResponse {
  connected: boolean;
  config: MqttConnectionConfig | null;
}

// MQTT连接配置（用于状态响应）
export interface MqttConnectionConfig {
  broker_url: string;
  broker_port: number;
  client_id: string;
  username?: string;
  password?: string;
  keep_alive: number;
}

// 发布器类型枚举
export enum PublisherType {
  HEARTBEAT = 'heartbeat_publisher',
  SYSTEM_STATUS = 'system_status_publisher',
  ALERT = 'alert_publisher',
  LOG = 'log_publisher',
  CUSTOM = 'custom_publisher'
}

// 处理器类型枚举
export enum HandlerType {
  HEARTBEAT_COMMAND = 'heartbeat_command_handler',
  SYSTEM_COMMAND = 'system_command_handler',
  CONFIG_UPDATE = 'config_update_handler',
  HEALTH_CHECK = 'health_check_handler',
  CUSTOM = 'custom_handler'
}

// QoS级别枚举
export enum QoSLevel {
  AT_MOST_ONCE = 0,
  AT_LEAST_ONCE = 1,
  EXACTLY_ONCE = 2
}