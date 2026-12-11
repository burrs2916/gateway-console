/**
 * Layout 模块统一导出文件
 * 
 * 提供布局组件的统一导出入口，简化导入路径
 * 
 * 导出说明：
 * - HomeComponent: 主页面布局组件，包含 Header、Sidebar、Content 和 Footer
 * - 未来可以在此添加其他布局组件（如 AdminLayoutComponent 等）
 */

// 导出主页面布局组件
export { HomeComponent } from './home/pages/home.component';

// 如果需要导出其他布局相关组件，可以在这里添加
// export { AdminLayoutComponent } from './admin/pages/admin-layout.component';
