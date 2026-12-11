import { ChangeDetectorRef, ElementRef } from '@angular/core';
import { ProvisionService } from '../../services';

export class SQLiteProvision {
  private isInitialized: boolean = false;

  constructor(
    private provisionService: ProvisionService,
    private cdr: ChangeDetectorRef,
    private updateStepStatus: (stepId: string, status: string, color: string, details?: any[]) => void,
    private updateComponentStatus: (name: string, status: string, version?: string, message?: string) => void,
    private addLogEntry: (type: 'info' | 'success' | 'error' | 'warning', message: string) => void,
    private scrollToBottom: () => void
  ) {}

  async checkSQLite(): Promise<boolean> {
    this.updateStepStatus('check_sqlite', 'checking', '#3b82f6');
    this.updateComponentStatus('检查 SQLite', 'checking', undefined, '正在检查');
    this.updateComponentStatus('SQLite', 'checking', undefined, '正在检查');
    
    try {
      const result = await this.provisionService.checkSQLite();
      if (result.success) {
        this.handleCheckSuccess(result);
        return this.isInitialized;
      } else {
        this.handleCheckFailed(result);
        return false;
      }
    } catch (error: any) {
      this.handleCheckError(error);
      return false;
    }
  }

  async initSQLite(): Promise<void> {
    try {
      this.updateComponentStatus('初始化 SQLite', 'checking', undefined, '正在初始化');
      this.updateComponentStatus('SQLite', 'initializing', undefined, '正在初始化');
      const result = await this.provisionService.initSQLite();
      if (!result.success) {
        this.addLogEntry('error', result.message || '初始化失败');
        this.updateStepStatus('init_sqlite', 'error', '#ef4444', [
          { label: '初始化状态', value: '失败' },
          { label: '消息', value: result.message || '初始化失败' }
        ]);
        this.updateComponentStatus('初始化 SQLite', 'error', undefined, '初始化失败');
        this.updateComponentStatus('SQLite', 'error', undefined, result.message || '初始化失败');
        throw new Error(result.message || 'SQLite初始化失败');
      } else {
        this.addLogEntry('success', result.message || '初始化成功');
        this.updateStepStatus('init_sqlite', 'success', '#10b981', [
          { label: '初始化状态', value: '成功' },
          { label: '消息', value: result.message || '初始化成功' }
        ]);
        this.updateComponentStatus('初始化 SQLite', 'success', undefined, '初始化成功');
        this.updateComponentStatus('检查 SQLite', 'success', undefined, '数据库已就绪');
        this.updateComponentStatus('SQLite', 'running', undefined, '运行正常');
      }
    } catch (error: any) {
      let errorMessage = '初始化失败';
      if (error.error && error.error.message) {
        errorMessage = error.error.message;
      } else if (error.message) {
        errorMessage = error.message;
      }
      this.addLogEntry('error', errorMessage);
      this.updateStepStatus('init_sqlite', 'error', '#ef4444', [
        { label: '初始化状态', value: '失败' },
        { label: '消息', value: errorMessage }
      ]);
      this.updateComponentStatus('初始化 SQLite', 'error', undefined, '初始化失败');
      this.updateComponentStatus('SQLite', 'error', undefined, errorMessage);
      throw error;
    }
  }

  private handleCheckSuccess(result: any): void {
    // 检查是否已初始化
    this.isInitialized = result.is_initialized === true;
    
    if (this.isInitialized) {
      // 已初始化，设置为成功状态
      this.updateStepStatus('check_sqlite', 'success', '#10b981', [
        { label: '运行状态', value: '正常' },
        { label: '消息', value: result.message || '服务正常' }
      ]);
      this.updateComponentStatus('检查 SQLite', 'success', undefined, result.message || '服务正常');
      this.updateComponentStatus('初始化 SQLite', 'success', undefined, '初始化成功');
      this.updateComponentStatus('SQLite', 'running', undefined, result.message || '服务正常');
    } else {
      // 未初始化，设置为警告状态（橙色）
      this.updateStepStatus('check_sqlite', 'warning', '#f59e0b', [
        { label: '运行状态', value: '需要初始化' },
        { label: '消息', value: result.message || '需要初始化' }
      ]);
      this.updateComponentStatus('检查 SQLite', 'warning', undefined, result.message || '需要初始化');
      this.updateComponentStatus('初始化 SQLite', 'pending', undefined, '待初始化');
      this.updateComponentStatus('SQLite', 'warning', undefined, result.message || '需要初始化');
      // 不在这里自动调用初始化，由调用方决定是否初始化
    }
  }

  private handleCheckFailed(result: any): void {
    this.updateStepStatus('check_sqlite', 'error', '#ef4444', [
      { label: '运行状态', value: '检查失败' },
      { label: '消息', value: result.message || '检查失败' }
    ]);
    this.updateComponentStatus('检查 SQLite', 'error', undefined, result.message || '检查失败');
    
    if (result.is_initialized) {
      this.updateComponentStatus('初始化 SQLite', 'pending', undefined, '需要重新初始化');
      this.updateComponentStatus('SQLite', 'warning', undefined, result.message || '服务需要重新初始化');
    } else {
      this.updateComponentStatus('初始化 SQLite', 'pending', undefined, '需要初始化');
      this.updateComponentStatus('SQLite', 'stopped', undefined, '服务未初始化');
    }
  }

  private handleCheckError(error: any): void {
    this.updateStepStatus('check_sqlite', 'error', '#ef4444', [
      { label: '运行状态', value: '检查失败' },
      { label: '消息', value: error.message || '检查失败' }
    ]);
    this.updateComponentStatus('检查 SQLite', 'error', undefined, error.message || '检查失败');
    this.updateComponentStatus('初始化 SQLite', 'pending');
    this.updateComponentStatus('SQLite', 'stopped', undefined, '服务未运行');
  }
}
