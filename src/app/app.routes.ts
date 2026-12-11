/**
 * Angular应用程序路由配置文件
 * 
 * 此文件定义了应用程序的所有路由规则，将URL路径映射到相应的组件
 * 路由配置是Angular单页应用(SPA)的核心，实现了页面间的无刷新导航
 * 
 * 路由匹配优先级：
 * 1. Angular会按照路由数组中的顺序从上到下进行匹配
 * 2. 第一个匹配的路由规则会被使用
 * 3. 因此，更具体的路由应该放在前面，通配符路由放在最后
 * 
 * 混合路由方案（方案三）：
 * - 使用loadChildren实现懒加载，支持代码分割
 * - 每个功能模块有独立的路由配置文件，保持良好的代码组织
 * - 结合了懒加载和路由配置文件的优点
 */

// 从@angular/router导入Routes类型接口
// Routes接口定义了路由配置对象的类型结构
import { Routes } from '@angular/router';
import { AuthGuard } from './core/guards/auth.guard';
import { ProvisionGuard } from './core/guards/provision.guard';
import { InitializationGuard } from './core/guards/initialization.guard';
import { HomeComponent } from './layout';
import { LoginComponent } from './features/auth/pages/login';
import { ProvisionComponent } from './features/provision/pages/provision';
import { homeRoutes } from './layout/home/routes';

/**
 * 应用程序路由配置
 * 
 * 定义了应用程序中所有页面的路由映射关系
 * 使用 Angular 17+ 的新路由配置格式，支持独立组件和懒加载
 * 
 * 路由结构：
 * - 口令验证页面: /provision
 * - 登录页面: /login
 * - Home布局路由（包含所有功能模块）: /dashboard, /devices, /monitoring, /protocols, /settings
 * - 通配符路由: 重定向到口令页面
 */
export const routes: Routes = [
  {
    path: 'provision',
    component: ProvisionComponent,
    title: '系统初始化'
  },
  {
    path: 'login',
    component: LoginComponent,
    canActivate: [InitializationGuard],
    title: '登录'
  },
  {
    path: '',
    component: HomeComponent,
    canActivate: [InitializationGuard, AuthGuard],
    children: homeRoutes
  },
  {
    path: '**',
    redirectTo: '/provision',
    pathMatch: 'full'
  }
];
