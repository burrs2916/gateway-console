import { ApplicationConfig, provideZoneChangeDetection } from '@angular/core';
import { provideRouter } from '@angular/router';
import { provideAnimationsAsync } from '@angular/platform-browser/animations/async';
import { providePrimeNG } from 'primeng/config';
import { provideHttpClient, withFetch, withInterceptors, HTTP_INTERCEPTORS } from '@angular/common/http';
import { MessageService } from 'primeng/api';
import Aura from '@primeuix/themes/aura';
import { FormsModule } from '@angular/forms';
import { MonacoEditorModule, NgxMonacoEditorConfig } from 'ngx-monaco-editor-v2';

import { routes } from './app.routes';

// 导入函数式拦截器
import { authInterceptor } from './core/interceptors/auth.interceptor';
import { tenantInterceptor } from './core/interceptors/tenant.interceptor';
import { responseInterceptor } from './core/interceptors/response.interceptor';

// 导入类式拦截器
import { ErrorInterceptor } from './core/interceptors/error.interceptor';

const monacoConfig: NgxMonacoEditorConfig = {
  // 基于 <base href> 解析（部署在 /console/ 子路径时根绝对路径会 404）
  baseUrl: new URL('assets/monaco/min/vs', document.baseURI).toString(),
  defaultOptions: {
    scrollBeyondLastLine: false,
    minimap: { enabled: false }
  }
};

/**
 * Angular独立应用程序配置
 * 
 * 在Angular 17+中，独立应用程序使用此配置替代传统的NgModule系统
 * 这个配置对象定义了整个应用程序所需的服务和功能提供者
 */
export const appConfig: ApplicationConfig = {
  providers: [
    // 注册 MessageService 用于 PrimeNG Toast
    MessageService,
    
    // 路由服务提供者 - 配置应用程序的路由系统
    provideRouter(routes),

    // 区域变化检测优化 - 提高应用性能
    provideZoneChangeDetection({ eventCoalescing: true }),

    // 异步动画支持提供者 - 启用Angular的动画功能
    provideAnimationsAsync(),

    // PrimeNG UI组件库配置 - 提供丰富的预制UI组件
    // ripple: false 禁用Material Design风格的涟漪效果
    // theme: Aura 使用PrimeNG 19.0.0的新主题系统
    providePrimeNG({
      ripple: false,
      theme: {
        preset: Aura,
        options: {
          darkModeSelector: '.dark-mode',
          cssLayer: false,
          primary: '#1e3f66'
        }
      },
      translation: {
        dayNames: ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六'],
        dayNamesShort: ['日', '一', '二', '三', '四', '五', '六'],
        dayNamesMin: ['日', '一', '二', '三', '四', '五', '六'],
        monthNames: ['一月', '二月', '三月', '四月', '五月', '六月', '七月', '八月', '九月', '十月', '十一月', '十二月'],
        monthNamesShort: ['1月', '2月', '3月', '4月', '5月', '6月', '7月', '8月', '9月', '10月', '11月', '12月'],
        today: '今天',
        clear: '清除',
        chooseDate: '选择日期',
        chooseMonth: '选择月份',
        chooseYear: '选择年份',
        prevMonth: '上个月',
        nextMonth: '下个月',
        prevYear: '上一年',
        nextYear: '下一年',
        prevDecade: '上十年',
        nextDecade: '下十年',
        dateFormat: 'yy-mm-dd',
        firstDayOfWeek: 1,
        am: '上午',
        pm: '下午',
        weekHeader: '周',
      }
    }),

    // Monaco Editor 配置
    ...MonacoEditorModule.forRoot(monacoConfig).providers!,

    // HTTP客户端服务提供者 - 处理所有HTTP请求
    // withFetch(): 使用现代的Fetch API替代传统的XMLHttpRequest，性能更好
    // withInterceptors(): 注册HTTP拦截器，按顺序执行
    provideHttpClient(
      withFetch(),
      withInterceptors([
        authInterceptor,      // 1. 认证拦截器 - 添加Authorization令牌
        tenantInterceptor,    // 2. 租户拦截器 - 添加租户ID
        responseInterceptor    // 3. 响应拦截器 - 处理业务响应码和令牌刷新
      ])
    ),

    // 注册类式错误拦截器
    {
      provide: HTTP_INTERCEPTORS,
      useClass: ErrorInterceptor,
      multi: true
    }
  ]
};
