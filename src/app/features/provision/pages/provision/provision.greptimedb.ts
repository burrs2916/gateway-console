import { logger } from '../../../../core/services/logger.service';
import { ChangeDetectorRef, ElementRef } from '@angular/core';
import { ProvisionService } from '../../services';

export class GreptimeDBProvision {
  isInitializing = false;
  greptimedbCheckResult: any = null;
  checkError: any = null;

  constructor(
    private provisionService: ProvisionService,
    private cdr: ChangeDetectorRef,
    private updateStepStatus: (stepId: string, status: string, color: string, details?: any[]) => void,
    private updateComponentStatus: (name: string, status: string, version?: string, message?: string) => void,
    private addLogEntry: (type: 'info' | 'success' | 'error' | 'warning', message: string) => void,
    private scrollToBottom: () => void,
    private onGreptimeDBInitComplete?: () => void | Promise<void>,
    private onInitFailed?: (message: string) => void
  ) {}


  /// 检查GreptimeDB服务状态
  /// 这是GreptimeDB初始化流程的第一步，负责：
  /// 1. 更新UI状态为"检查中"
  /// 2. 调用后端API检查GreptimeDB服务状态
  /// 3. 根据检查结果处理不同情况（运行中/未运行/需要初始化等）
  /// 4. 更新UI状态和日志信息
  async checkGreptimeDB(): Promise<void> {

    // 更新UI中"检查GreptimeDB"步骤状态为检查中，显示蓝色进度
    this.updateStepStatus('check_greptimedb', 'checking', '#3b82f6');
    
    try {
      // 调用后端API检查GreptimeDB服务状态，等待检查结果
      const result = await this.provisionService.checkGreptimeDB();

      // 保存GreptimeDB检查结果，供后续方法使用
      this.greptimedbCheckResult = result;
      
      // 判断 GreptimeDB 是否正在运行
      if (result.is_running) {
        // GreptimeDB 服务正在运行，进一步判断状态
        if (result.success === false) {
          // 服务运行中但检查失败（如连接池初始化失败等内部错误）
          this.handleCheckFailed(result);
        } else if (result.missing_tables && result.missing_tables.length > 0) {
          // 服务运行中，但数据库表未初始化，需要执行初始化
          this.handleMissingTables(result);
        } else {  
          // 服务运行中且检查成功，所有表已初始化
          await this.handleCheckSuccess(result);
        }
      } else if (result.success === false) {
        // GreptimeDB 服务未运行，且检查过程失败（如可执行文件不存在等）
        this.handleCheckFailed(result);
      } else {
        // GreptimeDB 服务未运行，需要启动并初始化
        this.handleNotRunning(result);
      }
    } catch (error: any) {
      logger.error('检查 GreptimeDB 失败:', error);
      this.handleCheckError(error);
    }
  }

  /// 处理检查成功的场景
  /// 
  /// 当 GreptimeDB 服务正在运行且所有必需的数据库表都已创建时调用此方法。
  /// 表示 GreptimeDB 已经完全就绪，不需要进行任何初始化操作。
  /// 
  /// @param result - 后端返回的检查结果对象
  private async handleCheckSuccess(result: any): Promise<void> {
    // 更新步骤状态为成功（绿色），显示"正在运行"状态
    this.updateStepStatus('check_greptimedb', 'success', '#10b981', [
      { label: '运行状态', value: '正在运行' },
      { label: '消息', value: result.message || '服务正常' }
    ]);
    // 更新组件状态为成功，表示 GreptimeDB 检查通过
    this.updateComponentStatus('检查 GreptimeDB', 'success', undefined, this.filterComponentName(result.message || '服务正常'));
    // 标记 GreptimeDB 初始化为成功（因为表已存在，无需初始化）
    this.updateComponentStatus('初始化 GreptimeDB', 'success', undefined, '表已初始化');
    // 更新 GreptimeDB 组件状态为运行中
    this.updateComponentStatus('GreptimeDB', 'running', undefined, this.filterComponentName(result.message || '服务正常'));
    // 调用回调函数，继续执行下一步初始化流程（如 SQLite 检查）
    if (this.onGreptimeDBInitComplete) {
      await this.onGreptimeDBInitComplete();
    }
  }

  private handleCheckFailed(result: any): void {
    this.updateStepStatus('check_greptimedb', 'error', '#ef4444', [
      { label: '运行状态', value: '检查失败' },
      { label: '消息', value: result.message || '检查失败' }
    ]);
    this.updateComponentStatus('检查 GreptimeDB', 'error', undefined, this.filterComponentName(result.message || '检查失败'));
    
    if (result.is_running) {
      this.updateComponentStatus('初始化 GreptimeDB', 'pending', undefined, '需要初始化');
      this.updateComponentStatus('GreptimeDB', 'warning', undefined, this.filterComponentName(result.message || '服务运行中，但需要初始化'));
    } else {
      this.updateComponentStatus('初始化 GreptimeDB', 'pending', undefined, '需要初始化');
      this.updateComponentStatus('GreptimeDB', 'stopped', undefined, '服务未运行');
    }
  }

  private handleMissingTables(result: any): void {
    this.updateStepStatus('check_greptimedb', 'warning', '#f59e0b', [
      { label: '运行状态', value: '正在运行' },
      { label: '消息', value: result.message || '服务运行中，但缺少必要的表' },
      { label: '缺失的表', value: result.missing_tables.join(', ') }
    ]);
    this.updateComponentStatus('检查 GreptimeDB', 'warning', undefined, this.filterComponentName(result.message || '缺少必要的表'));
    this.updateComponentStatus('初始化 GreptimeDB', 'warning', undefined, '需要初始化');
    this.updateComponentStatus('GreptimeDB', 'warning', undefined, this.filterComponentName(result.message || '服务运行中，但表未初始化'));
    
    this.initGreptimeDB().catch(() => {
      // 错误已在 initGreptimeDB 中通过 onInitFailed 回调处理
    });
  }

  private handleNotRunning(result: any): void {
    this.updateStepStatus('check_greptimedb', 'success', '#10b981', [
      { label: '运行状态', value: '未启动' },
      { label: '消息', value: result.message || '服务未运行' }
    ]);
    this.updateComponentStatus('检查 GreptimeDB', 'success', undefined, this.filterComponentName(result.message || '服务未运行'));
    this.updateComponentStatus('GreptimeDB', 'stopped', undefined, '服务未运行');
    
    this.initGreptimeDB().catch(() => {
      // 错误已在 initGreptimeDB 中通过 onInitFailed 回调处理
    });
  }

  private handleCheckError(error: any): void {
    logger.error('=== GreptimeDB 检查错误 ===');
    this.checkError = error;
    this.updateStepStatus('check_greptimedb', 'error', '#ef4444', [
      { label: '运行状态', value: '检查失败' },
      { label: '消息', value: error.message || '检查失败' }
    ]);
    this.updateComponentStatus('检查 GreptimeDB', 'error', undefined, this.filterComponentName(error.message || '检查失败'));
    this.updateComponentStatus('初始化 GreptimeDB', 'pending');
    this.updateComponentStatus('GreptimeDB', 'stopped', undefined, '服务未运行');
  }

  async initGreptimeDB(): Promise<void> {
    try {
      this.isInitializing = true;
      
      this.updateComponentStatus('初始化 GreptimeDB', 'checking', undefined, '正在初始化');
      this.updateComponentStatus('GreptimeDB', 'initializing', undefined, '正在初始化');
      const result = await this.provisionService.initGreptimeDB();
      if (!result.success) {
        this.isInitializing = false;
        this.addLogEntry('error', result.message || '初始化失败');
        this.updateStepStatus('init_greptimedb', 'error', '#ef4444', [
          { label: '初始化状态', value: '失败' },
          { label: '消息', value: result.message || '初始化失败' }
        ]);
        this.updateComponentStatus('初始化 GreptimeDB', 'error', undefined, '初始化失败');
        this.updateComponentStatus('GreptimeDB', 'error', undefined, result.message || '初始化失败');
        if (this.onInitFailed) {
          this.onInitFailed(result.message || 'GreptimeDB初始化失败');
        }
        throw new Error(result.message || 'GreptimeDB初始化失败');
      }
    } catch (error: any) {
      this.isInitializing = false;
      let errorMessage = '初始化失败';
      if (error.error && error.error.message) {
        errorMessage = error.error.message;
      } else if (error.message) {
        errorMessage = error.message;
      }
      this.addLogEntry('error', errorMessage);
      this.updateStepStatus('init_greptimedb', 'error', '#ef4444', [
        { label: '初始化状态', value: '失败' },
        { label: '消息', value: errorMessage }
      ]);
      this.updateComponentStatus('初始化 GreptimeDB', 'error', undefined, '初始化失败');
      this.updateComponentStatus('GreptimeDB', 'error', undefined, errorMessage);
      if (this.onInitFailed) {
        this.onInitFailed(errorMessage);
      }
      throw error;
    }
  }

  private filterComponentName(message: string): string {
    if (!message) return '';
    return message.replace(/greptimedb/gi, '').trim();
  }
}
