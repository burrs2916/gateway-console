// 预发布环境配置
export const environment = {
  production: false,
  name: 'Gateway Console (Staging)',
  version: '1.0.0',

  // API配置
  api: {
    baseUrl: 'http://staging-api.gateway.example.com',
    gatewayUrl: 'http://staging-gateway.example.com',
    websocketUrl: 'ws://staging-gateway.example.com:8085',
    timeout: 30000
  },

  // 功能开关
  features: {
    enableMonitoring: true,
    enableDashboard: true,
    enableDeviceManagement: true,
    enableProtocolManagement: true,
    enableSettings: true,
    enableDebugMode: true,
    enableLogs: true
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
    refreshInterval: 5000,
    maxDataPoints: 100,
    chartType: 'line',
    enableRealTime: true
  },

  // 日志配置
  logging: {
    level: 'info',
    enableConsole: true,
    maxLogEntries: 500
  },

  // 缓存配置
  cache: {
    enabled: true,
    ttl: 300000 // 5分钟
  }
};
