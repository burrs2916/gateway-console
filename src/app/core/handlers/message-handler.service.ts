import { Injectable } from '@angular/core';
import { MessageService } from 'primeng/api';

/**
 * 消息提示选项
 */
export interface MessageOptions {
  key?: string;
  life?: number;
  sticky?: boolean;
}

/**
 * 统一消息提示服务
 * 封装所有消息提示逻辑
 */
@Injectable({
  providedIn: 'root'
})
export class MessageHandlerService {
  constructor(private messageService: MessageService) {}

  /**
   * 显示成功消息
   * @param message 消息内容
   * @param options 选项
   */
  showSuccess(message: string, options: MessageOptions = {}): void {
    this.messageService.add({
      severity: 'success',
      summary: '操作成功',
      detail: message,
      key: options.key || 'global-toast',
      life: options.life || 3000,
      sticky: options.sticky || false
    });
  }

  /**
   * 显示错误消息
   * @param message 消息内容
   * @param options 选项
   */
  showError(message: string, options: MessageOptions = {}): void {
    this.messageService.add({
      severity: 'error',
      summary: '操作失败',
      detail: message,
      key: options.key || 'global-toast',
      life: options.life || 5000,
      sticky: options.sticky || false
    });
  }

  /**
   * 显示警告消息
   * @param message 消息内容
   * @param options 选项
   */
  showWarning(message: string, options: MessageOptions = {}): void {
    this.messageService.add({
      severity: 'warn',
      summary: '提示',
      detail: message,
      key: options.key || 'global-toast',
      life: options.life || 5000,
      sticky: options.sticky || false
    });
  }

  /**
   * 显示信息消息
   * @param message 消息内容
   * @param options 选项
   */
  showInfo(message: string, options: MessageOptions = {}): void {
    this.messageService.add({
      severity: 'info',
      summary: '信息',
      detail: message,
      key: options.key || 'global-toast',
      life: options.life || 3000,
      sticky: options.sticky || false
    });
  }

  /**
   * 清除所有消息
   */
  clear(): void {
    this.messageService.clear();
  }

  /**
   * 清除指定key的消息
   * @param key 消息key
   */
  clearKey(key: string): void {
    this.messageService.clear(key);
  }
}
