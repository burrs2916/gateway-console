/**
 * WebSocket 服务
 * 提供通用的 WebSocket 连接管理
 */

import { logger } from '../services/logger.service';
import { Injectable } from '@angular/core';
import { Observable, Subject, BehaviorSubject } from 'rxjs';
import { AppConfigService } from '../config/app-config.service';
import { WEBSOCKET } from '../constants/websocket.constants';
import { WebSocketState } from './models/websocket-state.enum';
import { WebSocketMessage } from './models/websocket-message.model';

@Injectable({
  providedIn: 'root'
})
export class WebSocketService {
  private ws: WebSocket | null = null;
  private reconnectAttempts = 0;
  private reconnectTimer: any = null;
  private heartbeatTimer: any = null;
  private shouldReconnect = true;

  private connectionState$ = new BehaviorSubject<WebSocketState>(WebSocketState.DISCONNECTED);
  private message$ = new Subject<WebSocketMessage>();
  private error$ = new Subject<Event>();

  constructor(private configService: AppConfigService) {}

  /**
   * 连接 WebSocket
   * @param path WebSocket 路径
   * @returns Observable<WebSocketState>
   */
  connect(path: string): Observable<WebSocketState> {
    const baseUrl = this.configService.getWebSocketUrl();
    const url = `${baseUrl}${path}`;

    if (this.ws?.readyState === WebSocket.OPEN) {
      return this.connectionState$.asObservable();
    }

    this.shouldReconnect = true;
    this.connectionState$.next(WebSocketState.CONNECTING);

    try {
      this.ws = new WebSocket(url);

      this.ws.onopen = () => {
        this.connectionState$.next(WebSocketState.CONNECTED);
        this.reconnectAttempts = 0;
        this.startHeartbeat();
      };

      this.ws.onmessage = (event) => {
        try {
          const rawData = JSON.parse(event.data);
          logger.info('📨 WebSocket 原始消息:', rawData);
          
          // 如果消息没有 type 字段，添加默认类型
          const message: WebSocketMessage = rawData.type 
            ? rawData 
            : { type: 'device_status', data: rawData, timestamp: new Date().toISOString() };
          
          this.message$.next(message);
        } catch (e) {
          logger.error('解析消息失败:', e, '原始数据:', event.data);
        }
      };

      this.ws.onerror = (error) => {
        this.connectionState$.next(WebSocketState.ERROR);
        this.error$.next(error);
      };

      this.ws.onclose = () => {
        this.connectionState$.next(WebSocketState.CLOSED);
        this.stopHeartbeat();
        this.handleReconnect(url);
      };
    } catch (error) {
      this.connectionState$.next(WebSocketState.ERROR);
      logger.error('WebSocket 连接失败:', error);
    }

    return this.connectionState$.asObservable();
  }

  /**
   * 断开连接
   */
  disconnect(): void {
    this.shouldReconnect = false;
    this.stopHeartbeat();
    this.clearReconnectTimer();
    
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }

    this.connectionState$.next(WebSocketState.DISCONNECTED);
  }

  /**
   * 发送消息
   * @param message 消息
   */
  send(message: any): void {
    if (this.ws?.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(message));
    } else {
      logger.error('WebSocket 未连接，无法发送消息');
    }
  }

  /**
   * 获取连接状态
   * @returns Observable<WebSocketState>
   */
  getConnectionState(): Observable<WebSocketState> {
    return this.connectionState$.asObservable();
  }

  /**
   * 获取消息流
   * @returns Observable<WebSocketMessage>
   */
  getMessages(): Observable<WebSocketMessage> {
    return this.message$.asObservable();
  }

  /**
   * 获取错误流
   * @returns Observable<Event>
   */
  getErrors(): Observable<Event> {
    return this.error$.asObservable();
  }

  /**
   * 处理重连
   * @param url WebSocket URL
   */
  private handleReconnect(url: string): void {
    if (!this.shouldReconnect) {
      return;
    }

    if (this.reconnectAttempts >= WEBSOCKET.MAX_RECONNECT_ATTEMPTS) {
      logger.error('WebSocket 重连次数超过限制');
      return;
    }

    this.reconnectTimer = setTimeout(() => {
      this.reconnectAttempts++;
      this.connect(url.replace(this.configService.getWebSocketUrl(), ''));
    }, WEBSOCKET.DEFAULT_RECONNECT_INTERVAL);
  }

  /**
   * 清除重连定时器
   */
  private clearReconnectTimer(): void {
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
  }

  /**
   * 开始心跳
   */
  private startHeartbeat(): void {
    this.stopHeartbeat();
    this.heartbeatTimer = setInterval(() => {
      if (this.ws?.readyState === WebSocket.OPEN) {
        this.send({ type: 'ping' });
      }
    }, WEBSOCKET.HEARTBEAT_INTERVAL);
  }

  /**
   * 停止心跳
   */
  private stopHeartbeat(): void {
    if (this.heartbeatTimer) {
      clearInterval(this.heartbeatTimer);
      this.heartbeatTimer = null;
    }
  }
}
