import { Routes } from '@angular/router';
import { DevicesListComponent } from '../pages/devices-list/devices-list.component';

export const devicesRoutes: Routes = [
  {
    path: '',
    component: DevicesListComponent,
    title: '设备管理'
  }
];
