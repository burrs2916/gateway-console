/**
 * Settings模块导出文件
 * 
 * 统一导出Settings模块的所有公共API，包括：
 * - 页面：配置信息页面
 * - 组件：配置相关的UI组件
 * - 模型：配置数据模型
 * - 服务：配置业务逻辑服务
 * - 路由：Settings模块路由配置
 */

// 页面导出
export * from './pages';

// 组件导出
export { ConfigExportComponent } from './components/config-export.component';

// 模型导出
export type { AppConfig, ConfigSection, ConfigInfoData, ConfigInfoResponse } from './models/config.model';

// 服务导出
export { ConfigService } from './services/config.service';
export { ConfigInfoService } from './services/config-info.service';

// 路由导出
export * from './routes';