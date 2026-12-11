import { Routes } from '@angular/router';
import { ProtocolsComponent } from '../pages/protocols.component';

export const protocolsRoutes: Routes = [
  {
    path: '',
    component: ProtocolsComponent,
    title: '协议管理'
  }
];
