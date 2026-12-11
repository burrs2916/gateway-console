import { Component, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterModule } from '@angular/router';
import { CardModule } from 'primeng/card';
import { ButtonModule } from 'primeng/button';
import { DialogModule } from 'primeng/dialog';
import { MessageModule } from 'primeng/message';
import { ProtocolService } from '../services/protocol.service';
import { Protocol, ProtocolListResponse } from '../models/protocol.model';
import { MessageHandlerService } from '@core/handlers/message-handler.service';
import { ProtocolDetailComponent } from '../components/protocol-detail.component';
import { ReauthSuccessService } from '@core/auth/reauth-success.service';
import { MqttService } from '@features/settings/services/mqtt.service';
import { Subject } from 'rxjs';
import { takeUntil } from 'rxjs/operators';

@Component({
  selector: 'app-protocols',
  standalone: true,
  imports: [CommonModule, CardModule, ButtonModule, DialogModule, MessageModule, ProtocolDetailComponent],
  templateUrl: './protocols.component.html',
  styleUrls: ['./protocols.component.scss']
})
export class ProtocolsComponent implements OnInit, OnDestroy {
  protocols: Protocol[] = [];
  loading: boolean = true;
  error: string | null = null;
  detailVisible: boolean = false;
  selectedProtocol: Protocol | null = null;
  mqttNotConnectedDialogVisible: boolean = false;
  private destroy$ = new Subject<void>();

  constructor(
    private protocolService: ProtocolService,
    private messageHandler: MessageHandlerService,
    private reauthSuccessService: ReauthSuccessService,
    private mqttService: MqttService,
    private router: Router
  ) {}

  ngOnInit(): void {
    this.loadProtocols();
    this.reauthSuccessService.reauthSuccess$.pipe(takeUntil(this.destroy$)).subscribe(() => {
      this.loadProtocols();
    });
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  /**
   * 加载协议实例列表
   * 调用流程：
   * 1. 先检查 MQTT 连接状态
   * 2. 如果未连接，显示提示对话框
   * 3. 如果已连接，调用 protocolService.getProtocols() 发送 HTTP 请求
   * 4. 请求地址：GET /admin-api/iot/protocol-instance/list
   * 5. 后端返回协议实例数组，前端绑定到 protocols 变量显示
   */
  loadProtocols(): void {
    this.loading = true;
    this.error = null;
    
    // 先检查 MQTT 连接状态
    this.mqttService.getMqttConnectionStatus().subscribe({
      next: (status) => {
        if (!status.connected) {
          // MQTT 未连接，显示提示对话框
          this.mqttNotConnectedDialogVisible = true;
          this.loading = false;
          return;
        }
        
        // MQTT 已连接，加载协议列表
        this.loadProtocolList();
      },
      error: (_err: any) => {
        // 获取 MQTT 状态失败，也显示提示
        this.mqttNotConnectedDialogVisible = true;
        this.loading = false;
      }
    });
  }
  
  /**
   * 加载协议列表（MQTT 已确认连接）
   */
  private loadProtocolList(): void {
    // 发送 HTTP GET 请求到 Spring Boot 后端获取协议列表
    // 后端接口：/admin-api/iot/protocol-instance/list
    this.protocolService.getProtocols().subscribe({
      // 请求成功回调
      next: (response) => {
        // 判断返回值是否为数组（因为响应拦截器会提取 data 部分）
        if (Array.isArray(response)) {
          this.protocols = response;
        } else {
          // 数据格式错误
          this.error = '加载协议列表失败：数据格式错误';
        }
        this.loading = false;
      },
      // 请求失败回调
      error: (_err: any) => {
        this.error = '加载协议列表失败，请稍后重试';
        this.loading = false;
      }
    });
  }

  /**
   * 根据运行状态获取状态文本
   */
  getStatusText(state: string): string {
    switch (state) {
      case 'STOPPED':
        return '已停止';
      case 'RUNNING':
        return '运行中';
      case 'STARTING':
        return '启动中';
      case 'STOPPING':
        return '停止中';
      case 'ERROR':
        return '异常';
      default:
        return state;
    }
  }

  /**
   * 根据期望状态获取状态文本
   */
  getDesiredStateText(state: string): string {
    switch (state) {
      case 'STOPPED':
        return '停止';
      case 'RUNNING':
        return '启动';
      default:
        return state;
    }
  }

  /**
   * 根据运行状态获取样式类
   */
  getStatusClass(state: string): string {
    switch (state) {
      case 'STOPPED':
        return 'status-stopped';
      case 'RUNNING':
        return 'status-running';
      case 'STARTING':
        return 'status-starting';
      case 'STOPPING':
        return 'status-stopping';
      case 'ERROR':
        return 'status-error';
      default:
        return '';
    }
  }

  /**
   * 根据运行状态获取按钮标签
   */
  getButtonLabel(state: string): string {
    switch (state) {
      case 'STOPPED':
        return '启动';
      case 'RUNNING':
        return '停止';
      case 'STARTING':
        return '启动中';
      case 'STOPPING':
        return '停止中';
      case 'ERROR':
        return '异常';
      default:
        return '未知';
    }
  }

  /**
   * 判断按钮是否可用
   */
  isButtonEnabled(state: string): boolean {
    // 只有 STOPPED 和 RUNNING 状态时按钮才可用
    return state === 'STOPPED' || state === 'RUNNING';
  }

  /**
   * 处理启动/停止操作
   */
  handleStartStop(protocol: Protocol): void {
    if (protocol.runtimeState === 'STOPPED') {
      this.startProtocol(protocol);
    } else if (protocol.runtimeState === 'RUNNING') {
      this.stopProtocol(protocol);
    }
  }

  /**
   * 启动协议
   */
  startProtocol(protocol: Protocol): void {
    this.protocolService.startProtocol(protocol.instanceCode).subscribe({
      next: (response) => {
        this.messageHandler.showSuccess(`协议 ${protocol.instanceName} 启动成功`);
        this.updateProtocolState(protocol.instanceCode, {
          runtimeState: 'RUNNING',
          runtimeId: response.runtime_id || null,
          lastError: null
        });
      },
      error: (err) => {
        this.messageHandler.showError(`协议 ${protocol.instanceName} 启动失败`);
        this.updateProtocolState(protocol.instanceCode, {
          runtimeState: 'ERROR',
          lastError: err.error?.msg || '启动失败'
        });
      }
    });
  }

  /**
   * 停止协议
   */
  stopProtocol(protocol: Protocol): void {
    this.protocolService.stopProtocol(protocol.instanceCode).subscribe({
      next: (response) => {
        this.messageHandler.showSuccess(`协议 ${protocol.instanceName} 停止成功`);
        this.updateProtocolState(protocol.instanceCode, {
          runtimeState: 'STOPPED',
          runtimeId: null,
          lastError: null
        });
      },
      error: (err) => {
        this.messageHandler.showError(`协议 ${protocol.instanceName} 停止失败`);
        this.updateProtocolState(protocol.instanceCode, {
          runtimeState: 'ERROR',
          lastError: err.error?.msg || '停止失败'
        });
      }
    });
  }

  /**
   * 更新单个协议的状态（不刷新整个页面）
   */
  private updateProtocolState(instanceCode: string, updates: Partial<Protocol>): void {
    const protocol = this.protocols.find(p => p.instanceCode === instanceCode);
    if (protocol) {
      Object.assign(protocol, updates);
      // 如果详情对话框正在显示且显示的是当前协议，也需要更新详情数据
      if (this.selectedProtocol && this.selectedProtocol.instanceCode === instanceCode) {
        Object.assign(this.selectedProtocol, updates);
      }
    }
  }

  /**
   * 打开协议详情对话框
   */
  openDetail(protocol: Protocol): void {
    this.selectedProtocol = protocol;
    this.detailVisible = true;
  }

  /**
   * 关闭协议详情对话框
   */
  closeDetail(): void {
    this.detailVisible = false;
    this.selectedProtocol = null;
  }

  /**
   * 跳转到 MQTT 管理页面
   */
  goToMqttPage(): void {
    this.mqttNotConnectedDialogVisible = false;
    this.router.navigate(['/settings/mqtt-management']);
  }
}
