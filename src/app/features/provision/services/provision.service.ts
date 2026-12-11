import { logger } from '../../../core/services/logger.service';
import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, firstValueFrom } from 'rxjs';
import { AppConfigService } from '@core/config/app-config.service';
import { ErrorHandlerService } from '@core/handlers/error-handler.service';
import { WebSocketService, WebSocketState } from '@core/websocket';
import { ProvisionAuthRequest, ProvisionAuthResponse } from '../models';

@Injectable({
  providedIn: 'root'
})
export class ProvisionService {
  private provisionId: string = '';

  constructor(
    private http: HttpClient,
    private configService: AppConfigService,
    private errorHandler: ErrorHandlerService,
    private wsService: WebSocketService  // 注入 WebSocket 服务
  ) {}

  /**
   * 设置 provision_id
   */
  setProvisionId(provisionId: string): void {
    this.provisionId = provisionId;
  }

  /**
   * 获取 HTTP 请求头
   */
  private getHttpHeaders(): { [header: string]: string } {
    const headers: { [header: string]: string } = {};
    if (this.provisionId) {
      headers['x-provision-id'] = this.provisionId;
    }
    return headers;
  }

  /**
   * 验证口令
   */
  async verify(provisionKey: string): Promise<ProvisionAuthResponse> {
    const gatewayUrl = this.configService.getGatewayUrl();
    const request: ProvisionAuthRequest = {
      provision_key: provisionKey
    };
    
    const response = await firstValueFrom(
      this.http.post<ProvisionAuthResponse>(
        `${gatewayUrl}/api/system/provision/auth`,
        request
      )
    );
    
    if (response.success) {
      this.setProvisionVerified();
    }
    
    return response;
  }

  /**
   * 检查是否已通过口令验证
   */
  isProvisionVerified(): boolean {
    return localStorage.getItem('provision_verified') === 'true';
  }

  /**
   * 设置口令验证标志
   */
  private setProvisionVerified(): void {
    localStorage.setItem('provision_verified', 'true');
  }

  /**
   * 清除口令验证标志
   */
  clearProvisionVerified(): void {
    localStorage.removeItem('provision_verified');
  }

  /**
   * 建立通用 Provisioning WebSocket 连接
   * 
   * 在口令验证成功后调用，建立整个初始化生命周期的 WebSocket 连接
   * 
   * @param provisionId Provisioning 会话 ID
   */
  async startProvisionSession(provisionId: string): Promise<void> {
    const wsPath = `/ws/provision/${provisionId}`;
    return new Promise((resolve, reject) => {
      this.wsService.connect(wsPath).subscribe({
        next: (state) => {
          if (state === WebSocketState.CONNECTED) {
            resolve();
          }
        },
        error: (error) => {
          reject(error);
        }
      });
    });
  }

  /**
   * 发送 Provisioning 消息
   * 
   * 通过 WebSocket 发送检查或初始化请求
   * 
   * @param service 服务名称（greptimedb、sqlite、mqtt、protocol）
   * @param operation 操作类型（check、init）
   */
  sendProvisionMessage(service: string, operation: 'check' | 'init'): void {
    const message = {
      type: operation === 'check' ? 'check_service' : 'init_service',
      timestamp: new Date().toISOString(),
      data: {
        service: service,
        operation: operation
      }
    };
    this.wsService.send(message);
  }

  /**
   * 检查 GreptimeDB
   * 
   * 调用后端 API 检查 GreptimeDB 服务是否可用。
   * WebSocket 连接由 startProvisionSession() 统一管理。
   * 
   * @returns Promise<CheckResponse> 检查结果，包含 success、message 和 version
   * 
   * @throws Error 当 HTTP 请求失败时抛出异常
   */
  async checkGreptimeDB(): Promise<any> {
    const gatewayUrl = this.configService.getGatewayUrl();
    
    try {
      const response = await firstValueFrom(
        this.http.post(`${gatewayUrl}/api/system/greptimedb/check`, {}, {
          headers: this.getHttpHeaders()
        })
      );
      return response;
    } catch (error) {
      this.errorHandler.handleError(error);
      throw error;
    }
  }

  /**
   * 初始化 GreptimeDB
   * 
   * 调用后端 API 初始化 GreptimeDB 服务。
   * WebSocket 连接由 startProvisionSession() 统一管理。
   * 
   * @returns Promise<InitResponse> 初始化结果，包含 success、message 和 provision_id
   * 
   * @throws Error 当 HTTP 请求失败时抛出异常
   */
  async initGreptimeDB(): Promise<any> {
    const gatewayUrl = this.configService.getGatewayUrl();
    try {
      const response = await firstValueFrom(
        this.http.post(`${gatewayUrl}/api/system/greptimedb/init`, {}, {
          headers: this.getHttpHeaders()
        })
      );
      return response;
    } catch (error) {
      this.errorHandler.handleError(error);
      throw error;
    }
  }

  /**
   * 监听 Provisioning WebSocket 消息
   * 
   * @returns Observable<WebSocketMessage> 消息流
   */
  getProvisionMessages(): Observable<any> {
    return this.wsService.getMessages();
  }

  /**
   * 断开 Provisioning WebSocket 连接
   */
  disconnectProvisionWebSocket(): void {
    this.wsService.disconnect();
  }

  /**
   * 检查 MQTT
   */
  async checkMQTT(): Promise<any> {
    const gatewayUrl = this.configService.getGatewayUrl();
    
    try {
      const response = await firstValueFrom(
        this.http.post(`${gatewayUrl}/api/system/mqtt/check`, {})
      );
      
      return response;
    } catch (error) {
      this.errorHandler.handleError(error);
      throw error;
    }
  }

  /**
   * 初始化 MQTT
   */
  async initMQTT(): Promise<any> {
    const gatewayUrl = this.configService.getGatewayUrl();
    
    try {
      const response = await firstValueFrom(
        this.http.post(`${gatewayUrl}/api/system/mqtt/init`, {})
      ) as any;
      
      if (response.provision_id) {
        const wsPath = `/ws/provision/${response.provision_id}`;
        this.wsService.connect(wsPath).subscribe({
          next: (state) => {
          },
          error: (error) => {
            logger.error('WebSocket 连接失败:', error);
          }
        });
      }
      
      return response;
    } catch (error) {
      this.errorHandler.handleError(error);
      throw error;
    }
  }

  /**
   * 检查 Protocol
   */
  async checkProtocol(): Promise<any> {
    const gatewayUrl = this.configService.getGatewayUrl();
    
    try {
      const response = await firstValueFrom(
        this.http.post(`${gatewayUrl}/api/system/protocol/check`, {})
      );
      
      return response;
    } catch (error) {
      this.errorHandler.handleError(error);
      throw error;
    }
  }

  /**
   * 初始化 Protocol
   */
  async initProtocol(): Promise<any> {
    const gatewayUrl = this.configService.getGatewayUrl();
    
    try {
      const response = await firstValueFrom(
        this.http.post(`${gatewayUrl}/api/system/protocol/init`, {})
      ) as any;
      
      if (response.provision_id) {
        const wsPath = `/ws/provision/${response.provision_id}`;
        this.wsService.connect(wsPath).subscribe({
          next: (state) => {
          },
          error: (error) => {
            logger.error('WebSocket 连接失败:', error);
          }
        });
      }
      
      return response;
    } catch (error) {
      this.errorHandler.handleError(error);
      throw error;
    }
  }

  /**
   * 检查 SQLite
   */
  async checkSQLite(): Promise<any> {
    const gatewayUrl = this.configService.getGatewayUrl();
    try {
      const response = await firstValueFrom(
        this.http.post(`${gatewayUrl}/api/system/sqlite/check`, {}, {
          headers: this.getHttpHeaders()
        })
      );
      return response;
    } catch (error) {
      this.errorHandler.handleError(error);
      throw error;
    }
  }

  /**
   * 初始化 SQLite
   * 
   * 调用后端 API 初始化 SQLite 服务。
   * WebSocket 连接由 startProvisionSession() 统一管理。
   * 
   * @returns Promise<InitResponse> 初始化结果，包含 success、message 和 provision_id
   * 
   * @throws Error 当 HTTP 请求失败时抛出异常
   */
  async initSQLite(): Promise<any> {
    const gatewayUrl = this.configService.getGatewayUrl();
    try {
      const response = await firstValueFrom(
        this.http.post(`${gatewayUrl}/api/system/sqlite/init`, {}, {
          headers: this.getHttpHeaders()
        })
      );
      return response;
    } catch (error) {
      this.errorHandler.handleError(error);
      throw error;
    }
  }

  /**
   * 检查控制云端健康状态
   */
  async checkControlCloudHealth(): Promise<any> {
    const baseUrl = this.configService.getApiBaseUrl();
    try {
      const response = await firstValueFrom(
        this.http.get(`${baseUrl}/admin-api/system/health/check`)
      );
      // logger.info("response:", response);
      return response;
    } catch (error) {
      this.errorHandler.handleError(error);
      throw error;
    }
  }

  /**
   * 检查边缘网关健康状态
   */
  async checkEdgeGatewayHealth(): Promise<any> {
    const gatewayUrl = this.configService.getGatewayUrl();
    
    try {
      const response = await firstValueFrom(
        this.http.post(`${gatewayUrl}/api/system/health-check`, {})
      );
      
      return response;
    } catch (error) {
      this.errorHandler.handleError(error);
      throw error;
    }
  }

  /**
   * 检查 VerneMQ 健康状态
   */
  async checkVerneMQHealth(): Promise<any> {
    const gatewayUrl = this.configService.getGatewayUrl();
    
    try {
      const response = await firstValueFrom(
        this.http.post(`${gatewayUrl}/api/system/verne-mq/health-check`, {})
      );
      
      return response;
    } catch (error) {
      this.errorHandler.handleError(error);
      throw error;
    }
  }
}
