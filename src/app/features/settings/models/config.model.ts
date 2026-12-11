/**
 * 主配置数据模型
 * 
 * 定义系统完整配置的数据结构，对应后端API返回的配置数据
 */

/**
 * 系统主配置接口
 */
export interface AppConfig {
  /** VerneMQ配置 */
  VerneMQ: VerneMQConfig;
  /** 认证配置 */
  auth: AuthConfig;
  /** CORS配置 */
  cors: CorsConfig;
  /** GreptimeDB配置 */
  greptimedb: GreptimeDBConfig;
  /** HTTP服务配置 */
  http: HttpConfig;
  /** 配置管理 */
  provisioning: ProvisioningConfig;
  /** SQLite配置 */
  sqlite: SQLiteConfig;
  /** 上游服务配置 */
  upstream: UpstreamConfig;
  /** WebSocket配置 */
  websocket: WebSocketConfig;
}

/**
 * VerneMQ配置
 */
export interface VerneMQConfig {
  broker_port: number;
  broker_url: string;
  client_id: string;
  default_password: string;
  default_username: string;
  keep_alive: number;
  max_reconnect_attempts: number;
  qos: number;
  reconnect_interval: number;
}

/**
 * 认证配置
 */
export interface AuthConfig {
  allowed_roles: string[];
  provision_keys: string[];
}

/**
 * CORS配置
 */
export interface CorsConfig {
  allow_credentials: boolean;
  allowed_headers: string[];
  allowed_methods: string[];
  allowed_origins: string[];
  max_age: number;
}

/**
 * GreptimeDB配置
 */
export interface GreptimeDBConfig {
  addr: string;
  config_file: string;
  database: string;
  executable_path: string;
  password: null;
  pool_acquire_timeout_secs: null;
  pool_idle_timeout_secs: null;
  pool_max_connections: null;
  pool_min_connections: null;
  required_tables: string[];
  username: null;
}

/**
 * HTTP服务配置
 */
export interface HttpConfig {
  bind: string;
  port: number;
}

/**
 * 配置管理
 */
export interface ProvisioningConfig {
  allow_reinit: boolean;
  heartbeat_secs: number;
  init_timeout_secs: number;
}

/**
 * SQLite配置
 */
export interface SQLiteConfig {
  cache: SQLiteDBConfig;
  system_mqtt_client: SQLiteDBConfig;
  system_session: SQLiteDBConfig;
}

/**
 * SQLite数据库配置
 */
export interface SQLiteDBConfig {
  connect_timeout_secs: number;
  db_path: string;
  enable_foreign_keys: boolean;
  enable_wal: boolean;
  max_connections: number;
}

/**
 * 上游服务配置
 */
export interface UpstreamConfig {
  external: ExternalConfig;
}

/**
 * 外部服务配置
 */
export interface ExternalConfig {
  api_prefix: string;
  max_retries: number;
  retry_interval: number;
  upstream_server_url: string;
}

/**
 * WebSocket配置
 */
export interface WebSocketConfig {
  auto_close_after_provision: boolean;
  bind: string;
  connection_timeout: number;
  max_connections: number;
  port: number;
}

/**
 * 配置节信息
 */
export interface ConfigSection {
  /** 节标题 */
  title: string;
  /** 节内容（TOML格式，已清理） */
  content: string;
}

/**
 * 配置信息数据
 */
export interface ConfigInfoData {
  /** 配置节列表 */
  sections: ConfigSection[];
}

/**
 * 配置信息响应
 */
export interface ConfigInfoResponse {
  /** 是否成功 */
  success: boolean;
  /** 消息 */
  message: string;
  /** 配置节信息 - 直接是数组形式 */
  data?: ConfigSection[];
}