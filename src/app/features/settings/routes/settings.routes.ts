/**
 * Settings模块路由配置
 */

import { Routes } from '@angular/router';
import { ConfigInfoComponent } from '@features/settings/pages/config-info/config-info.component';
import { ProfileComponent, PersonalInfoComponent, SecurityComponent, ChangeProvisionComponent } from '@features/settings/pages/profile';
import { MqttManagementComponent } from '@features/settings/pages/mqtt-management/mqtt-management.component';

export const settingsRoutes: Routes = [
  {
    path: '',
    redirectTo: 'config-info',
    pathMatch: 'full'
  },
  {
    path: 'profile',
    component: ProfileComponent,
    title: '个人中心',
    children: [
      {
        path: '',
        redirectTo: 'personal-info',
        pathMatch: 'full'
      },
      {
        path: 'personal-info',
        component: PersonalInfoComponent,
        title: '个人资料'
      },
      {
        path: 'security',
        component: SecurityComponent,
        title: '安全设置'
      },
      {
        path: 'provision-keys',
        component: ChangeProvisionComponent,
        title: '修改初始化口令'
      }
    ]
  },
  {
    path: 'config-info',
    component: ConfigInfoComponent,
    title: '系统配置信息'
  },
  {
    path: 'mqtt-management',
    component: MqttManagementComponent,
    title: 'MQTT配置'
  }
];