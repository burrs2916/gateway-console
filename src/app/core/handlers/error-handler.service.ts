import { Injectable } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { MessageHandlerService } from './message-handler.service';
import { ERROR_CODES, getErrorMessage } from '../constants';

/**
 * 错误信息接口
 */
export interface ErrorInfo {
  code?: number;
  message: string;
  summary?: string;
  originalError?: any;
}

/**
 * 错误处理选项
 */
export interface ErrorHandlerOptions {
  showMessage?: boolean;
  logError?: boolean;
  onError?: (errorInfo: ErrorInfo) => void;
}

/**
 * 统一错误处理服务
 * 封装所有错误处理逻辑
 */
@Injectable({
  providedIn: 'root'
})
export class ErrorHandlerService {
  constructor(private messageHandler: MessageHandlerService) {}

  /**
   * 统一处理错误
   * @param error 错误对象
   * @param options 处理选项
   */
  handleError(error: any, options: ErrorHandlerOptions = {}): ErrorInfo {
    const errorInfo = this.parseError(error);

    // 显示错误消息
    if (options.showMessage !== false) {
      this.messageHandler.showError(errorInfo.message);
    }

    // 记录错误日志
    if (options.logError !== false) {
      this.logError(errorInfo);
    }

    // 执行回调
    if (options.onError) {
      options.onError(errorInfo);
    }

    return errorInfo;
  }

  /**
   * 解析错误对象
   * @param error 错误对象
   * @returns 错误信息
   */
  parseError(error: any): ErrorInfo {
    // HTTP错误
    if (error instanceof HttpErrorResponse) {
      return this.parseHttpError(error);
    }

    // 业务错误（包含code字段）
    if (error.code !== undefined) {
      return this.parseBusinessError(error);
    }

    // 默认错误
    return this.parseDefaultError(error);
  }

  /**
   * 解析HTTP错误
   * @param error HTTP错误对象
   * @returns 错误信息
   */
  private parseHttpError(error: HttpErrorResponse): ErrorInfo {
    const status = error.status;
    
    // 优先使用后端返回的业务错误消息
    let message = '网络错误，请稍后重试';
    if (error.error && error.error.message) {
      message = error.error.message;
    } else {
      message = getErrorMessage(status, '网络错误，请稍后重试');
    }

    return {
      code: status,
      message,
      summary: this.getSummary(status),
      originalError: error
    };
  }

  /**
   * 解析业务错误
   * @param error 业务错误对象
   * @returns 错误信息
   */
  private parseBusinessError(error: any): ErrorInfo {
    const code = error.code;
    const message = error.msg || getErrorMessage(code, '操作失败');

    return {
      code,
      message,
      summary: this.getSummary(code),
      originalError: error
    };
  }

  /**
   * 解析默认错误
   * @param error 错误对象
   * @returns 错误信息
   */
  private parseDefaultError(error: any): ErrorInfo {
    const message = error instanceof Error ? error.message : '未知错误';

    return {
      message,
      summary: '操作失败',
      originalError: error
    };
  }

  /**
   * 根据错误码获取摘要
   * @param code 错误码
   * @returns 摘要
   */
  private getSummary(code: number): string {
    if (code === ERROR_CODES.UNAUTHORIZED) {
      return '未授权';
    }
    if (code === ERROR_CODES.FORBIDDEN) {
      return '权限不足';
    }
    if (code === ERROR_CODES.NOT_FOUND) {
      return '未找到';
    }
    if (code >= 500) {
      return '服务器错误';
    }
    return '操作失败';
  }

  /**
   * 记录错误日志
   * @param errorInfo 错误信息
   */
  private logError(errorInfo: ErrorInfo): void {
    console.error('[ErrorHandler]', {
      code: errorInfo.code,
      message: errorInfo.message,
      originalError: errorInfo.originalError
    });
  }
}
