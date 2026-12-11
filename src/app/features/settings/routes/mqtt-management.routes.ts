import { NgModule } from '@angular/core';
import { RouterModule } from '@angular/router';
import { MqttManagementComponent } from '../pages/mqtt-management/mqtt-management.component';

const routes = [
  {
    path: '',
    component: MqttManagementComponent
  }
];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule]
})
export class MqttManagementRoutingModule { }

// 导出路由配置供懒加载使用
export const mqttManagementRoutes = routes;