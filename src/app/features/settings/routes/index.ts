/**
 * Settings模块路由配置
 */

export * from './settings.routes';
export * from './mqtt-management.routes';

// 导出具体的路由变量以便在懒加载中使用
export { settingsRoutes } from './settings.routes';
export { mqttManagementRoutes } from './mqtt-management.routes';