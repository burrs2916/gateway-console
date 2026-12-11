import { ChangeDetectorRef, ElementRef } from '@angular/core';
import { ProvisionService } from '../../services';

export class SystemProvision {
  constructor(
    private provisionService: ProvisionService,
    private cdr: ChangeDetectorRef,
    private updateStepStatus: (stepId: string, status: string, color: string, details?: any[]) => void,
    private updateComponentStatus: (name: string, status: string, version?: string, message?: string) => void,
    private addLogEntry: (type: 'info' | 'success' | 'error' | 'warning', message: string) => void,
    private scrollToBottom: () => void,
    private onAllInitializationComplete: () => Promise<void>
  ) {}

  async checkControlCloud(): Promise<void> {
    try {
      this.addLogEntry('info', '正在检查控制云端状态...');
      const response = await this.provisionService.checkControlCloudHealth();
      if (response.status === 'UP') {
        this.updateComponentStatus('控制云端', 'success', undefined, '运行正常');
        this.addLogEntry('success', '控制云端运行正常');
        await this.checkEdgeGateway();
      } else {
        this.updateComponentStatus('控制云端', 'error', undefined, '运行异常');
        this.addLogEntry('error', '控制云端运行异常');
      }
    } catch (error) {
      this.updateComponentStatus('控制云端', 'error', undefined, '连接失败');
      this.addLogEntry('error', '连接控制云端失败');
    }
  }

  async checkVerneMQ(): Promise<void> {
    try {
      this.addLogEntry('info', '正在检查 VerneMQ 状态...');
      const response = await this.provisionService.checkVerneMQHealth();
      
      if (response.status === 'UP') {
        this.updateComponentStatus('VerneMQ', 'success', undefined, '运行正常');
        this.addLogEntry('success', 'VerneMQ 运行正常');
        this.updateComponentStatus('系统运行', 'success', undefined, '运行正常');
        await this.onAllInitializationComplete();
      } else {
        this.updateComponentStatus('VerneMQ', 'error', undefined, '运行异常');
        this.addLogEntry('error', 'VerneMQ 运行异常');
      }
    } catch (error) {
      this.updateComponentStatus('VerneMQ', 'error', undefined, '连接失败');
      this.addLogEntry('error', '连接 VerneMQ 失败');
    }
  }

  async checkEdgeGateway(): Promise<void> {
    try {
      this.addLogEntry('info', '正在检查边缘网关状态...');
      const response = await this.provisionService.checkEdgeGatewayHealth();
      
      if (response.status === 'UP') {
        this.updateComponentStatus('边缘网关', 'success', undefined, '运行正常');
        this.addLogEntry('success', '边缘网关运行正常');
        await this.checkVerneMQ();
      } else {
        this.updateComponentStatus('边缘网关', 'error', undefined, '运行异常');
        this.addLogEntry('error', '边缘网关运行异常');
      }
    } catch (error) {
      this.updateComponentStatus('边缘网关', 'error', undefined, '连接失败');
      this.addLogEntry('error', '连接边缘网关失败');
    }
  }
}
