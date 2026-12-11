// 开发环境配置
export const environment = {
  production: false,
  name: 'Gateway Console',
  version: '1.0.0',

  // API配置
  // dev 环境留空 = 同源走 ng serve 代理（proxy.conf.json）：
  //   /api → 127.0.0.1:8084（edge-conductor）、/admin-api → 127.0.0.1:48085（云端后端）。
  // 直连 8084 会被浏览器 CORS preflight 拦截（页面源是 localhost:随机端口），
  // 生产构建本就同源托管，不存在此问题；dev 与生产行为统一为「全部同源相对路径」。
  // WebSocket 不受 CORS preflight 限制，保留 8085 直连。
  api: {
    baseUrl: '',
    gatewayUrl: '',
    websocketUrl: 'ws://127.0.0.1:8085',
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
    level: 'debug',
    enableConsole: true,
    maxLogEntries: 1000
  },

  // 缓存配置
  cache: {
    enabled: true,
    ttl: 300000 // 5分钟
  }
};
