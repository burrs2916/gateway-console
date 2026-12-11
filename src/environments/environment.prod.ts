// 生产环境配置
export const environment = {
  production: true,
  name: 'Gateway Console',
  version: '1.0.0',

  // API配置
  // 三个基址留空 = 运行时同源推断（AppConfigService）：
  // 控制台由 edge-conductor HTTP 服务托管在 http://127.0.0.1:8084/console/，
  // HTTP API 跟随页面来源（同源 8084，免 CORS），WebSocket 默认 ws://127.0.0.1:8085。
  // edge-conductor 端口调整后无需重新构建前端。
  api: {
    baseUrl: '',
    gatewayUrl: '',
    websocketUrl: '',
    timeout: 30000
  },

  // 功能开关
  features: {
    enableMonitoring: true,
    enableDashboard: true,
    enableDeviceManagement: true,
    enableProtocolManagement: true,
    enableSettings: true,
    enableDebugMode: false,
    enableLogs: false
  },

  // UI配置
  ui: {
    theme: 'aura',
    primaryColor: '#1e3f66',
    language: 'zh-CN',
    timezone: 'Asia/Shanghai',
    dateFormat: 'YYYY-MM-DD HH:mm:ss'
  },

  // 监控配置
  monitoring: {
    refreshInterval: 10000,
    maxDataPoints: 100,
    chartType: 'line',
    enableRealTime: true
  },

  // 日志配置
  logging: {
    level: 'error',
    enableConsole: false,
    maxLogEntries: 100
  },

  // 缓存配置
  cache: {
    enabled: true,
    ttl: 600000 // 10分钟
  }
};
