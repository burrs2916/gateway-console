/**
 * Home布局路由配置文件
 * 
 * 此文件定义了Home布局下的所有子路由，包括：
 * - 仪表盘 (dashboard)
 * - 设备管理 (devices)
 * - 监控中心 (monitoring)
 * - 协议管理 (protocols)
 * - 系统设置 (settings)
 * 
 * 路由设计原则：
 * 1. 使用懒加载 (loadChildren) 实现代码分割，提升应用性能
 * 2. 每个功能模块有独立的路由配置，便于维护
 * 3. 使用路径别名 (@features) 替代相对路径，提高代码可读性
 * 4. 默认重定向到仪表盘页面
 */

// 从@angular/router导入Routes类型接口
import { Routes } from '@angular/router';

/**
 * Home布局路由配置
 * 
 * 定义了Home布局下的所有子路由映射关系
 * 这些路由对应sidebar菜单项，实现导航功能
 * 
 * 使用 @features 路径别名，路径更清晰、更易维护
 */
export const homeRoutes: Routes = [
  {
    path: '',
    redirectTo: 'dashboard',
    pathMatch: 'full'
  },
  {
    path: 'dashboard',
    loadChildren: () => import('@features/dashboard').then(m => m.dashboardRoutes)
  },
  {
    path: 'devices',
    loadChildren: () => import('@features/devices').then(m => m.devicesRoutes)
  },
  {
    path: 'monitoring',
    loadChildren: () => import('@features/monitoring').then(m => m.monitoringRoutes)
  },
  {
    path: 'protocols',
    loadChildren: () => import('@features/protocols').then(m => m.protocolsRoutes)
  },
  {
    path: 'settings',
    loadChildren: () => import('@features/settings').then(m => m.settingsRoutes)
  }
];
