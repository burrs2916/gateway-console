import { logger } from '../../../core/services/logger.service';
import { Injectable, OnDestroy } from '@angular/core';
import { Observable, Subject, BehaviorSubject } from 'rxjs';
import { AppConfigService } from '@core/config/app-config.service';

export enum DeviceStatusWebSocketState {
  DISCONNECTED = 'DISCONNECTED',
  CONNECTING = 'CONNECTING',
  CONNECTED = 'CONNECTED',
  ERROR = 'ERROR',
  CLOSED = 'CLOSED'
}

export interface DeviceStatusMessage {
  type: string;
  data: {
    device_id: string;
    online: boolean;
    last_heartbeat: string;
    alarm?: boolean;
    fault?: boolean;
    fault_reason?: string;
    data_state?: string;
    product_code?: number;
    tag_values?: Record<string, unknown>;
  };
  timestamp?: string;
}

const HEARTBEAT_INTERVAL = 30000;
const RECONNECT_INTERVAL = 5000;
const MAX_RECONNECT_ATTEMPTS = 5;

@Injectable({
  providedIn: 'root'
})
export class DeviceStatusWebSocketService implements OnDestroy {
  private ws: WebSocket | null = null;
  private reconnectAttempts = 0;
  private reconnectTimer: any = null;
  private heartbeatTimer: any = null;
  private shouldReconnect = true;
  private connectionCount = 0;

  private connectionState$ = new BehaviorSubject<DeviceStatusWebSocketState>(DeviceStatusWebSocketState.DISCONNECTED);
  private message$ = new Subject<DeviceStatusMessage>();
  private error$ = new Subject<Event>();

  constructor(private configService: AppConfigService) {}

  connect(): Observable<DeviceStatusWebSocketState> {
    const baseUrl = this.configService.getWebSocketUrl();
    const url = `${baseUrl}/ws/device/status`;

    if (this.ws?.readyState === WebSocket.OPEN) {
      this.connectionCount++;
      return this.connectionState$.asObservable();
    }

    this.cleanup();
    this.shouldReconnect = true;
    this.reconnectAttempts = 0;
    this.connectionCount = 1;
    this.connectionState$.next(DeviceStatusWebSocketState.CONNECTING);

    try {
      this.ws = new WebSocket(url);

      this.ws.onopen = () => {
        logger.info('🔌 设备状态 WebSocket 连接成功');
        this.connectionState$.next(DeviceStatusWebSocketState.CONNECTED);
        this.reconnectAttempts = 0;
        this.startHeartbeat();
      };

      this.ws.onmessage = (event) => {
        try {
          const rawData = JSON.parse(event.data);
          logger.info('📨 设备状态 WebSocket 原始消息:', rawData);
          
          const message: DeviceStatusMessage = rawData.type 
            ? rawData 
            : { type: 'device_status', data: rawData, timestamp: new Date().toISOString() };
          
          this.message$.next(message);
        } catch (e) {
          logger.error('解析设备状态消息失败:', e, '原始数据:', event.data);
        }
      };

      this.ws.onerror = (error) => {
        logger.error('设备状态 WebSocket 错误:', error);
        this.connectionState$.next(DeviceStatusWebSocketState.ERROR);
        this.error$.next(error);
      };

      this.ws.onclose = (event) => {
        logger.info('🔌 设备状态 WebSocket 连接关闭:', event.code, event.reason);
        this.connectionState$.next(DeviceStatusWebSocketState.CLOSED);
        this.stopHeartbeat();
        this.handleReconnect();
      };
    } catch (error) {
      logger.error('设备状态 WebSocket 连接失败:', error);
      this.connectionState$.next(DeviceStatusWebSocketState.ERROR);
    }

    return this.connectionState$.asObservable();
  }

  disconnect(): void {
    logger.info('🔌 设备状态 WebSocket 断开连接');
    this.connectionCount--;
    
    if (this.connectionCount <= 0) {
      this.shouldReconnect = false;
      this.cleanup();
      this.connectionState$.next(DeviceStatusWebSocketState.DISCONNECTED);
      this.connectionCount = 0;
    } else {
      logger.info(`📊 还有 ${this.connectionCount} 个组件在使用 WebSocket`);
    }
  }

  private cleanup(): void {
    this.stopHeartbeat();
    this.clearReconnectTimer();
    
    if (this.ws) {
      this.ws.onopen = null;
      this.ws.onmessage = null;
      this.ws.onerror = null;
      this.ws.onclose = null;
      this.ws.close();
      this.ws = null;
    }
  }

  private send(message: any): void {
    if (this.ws?.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(message));
    }
  }

  getConnectionState(): Observable<DeviceStatusWebSocketState> {
    return this.connectionState$.asObservable();
  }

  getMessages(): Observable<DeviceStatusMessage> {
    return this.message$.asObservable();
  }

  getErrors(): Observable<Event> {
    return this.error$.asObservable();
  }

  isConnected(): boolean {
    return this.ws?.readyState === WebSocket.OPEN;
  }

  private handleReconnect(): void {
    if (!this.shouldReconnect) {
      return;
    }

    if (this.reconnectAttempts >= MAX_RECONNECT_ATTEMPTS) {
      logger.error('设备状态 WebSocket 重连次数超过限制');
      return;
    }

    this.reconnectTimer = setTimeout(() => {
      this.reconnectAttempts++;
      logger.info(`🔄 设备状态 WebSocket 尝试重连 (${this.reconnectAttempts}/${MAX_RECONNECT_ATTEMPTS})`);
      this.connect();
    }, RECONNECT_INTERVAL);
  }

  private clearReconnectTimer(): void {
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
  }

  private startHeartbeat(): void {
    this.stopHeartbeat();
    this.heartbeatTimer = setInterval(() => {
      if (this.ws?.readyState === WebSocket.OPEN) {
        this.send({ type: 'ping' });
      }
    }, HEARTBEAT_INTERVAL);
  }

  private stopHeartbeat(): void {
    if (this.heartbeatTimer) {
      clearInterval(this.heartbeatTimer);
      this.heartbeatTimer = null;
    }
  }

  ngOnDestroy(): void {
    this.disconnect();
  }
}
