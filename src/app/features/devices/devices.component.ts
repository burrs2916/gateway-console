import { Component } from '@angular/core';

@Component({
  selector: 'app-devices',
  standalone: true,
  template: `
    <div class="devices">
      <h2>设备管理</h2>
      <p>设备管理功能开发中...</p>
    </div>
  `,
  styles: [`
    .devices h2 {
      margin-bottom: 1rem;
      color: #1e3f66;
    }
  `]
})
export class DevicesComponent {}
