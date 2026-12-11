import { logger } from '../../../../core/services/logger.service';
import { Component, AfterViewInit, ElementRef, ViewChild, ChangeDetectorRef, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterModule } from '@angular/router';
import { FormBuilder, FormGroup, Validators, ReactiveFormsModule, FormsModule } from '@angular/forms';
import { ProvisionService } from '@features/provision/services';
import { MessageService } from 'primeng/api';
import { DomSanitizer, SafeHtml } from '@angular/platform-browser';
import { ToastModule } from 'primeng/toast';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { PasswordModule } from 'primeng/password';
import { ProgressSpinnerModule } from 'primeng/progressspinner';
import { ProgressBarModule } from 'primeng/progressbar';
import { TimelineModule } from 'primeng/timeline';
import { OrganizationChartModule } from 'primeng/organizationchart';
import { CardModule } from 'primeng/card';
import { GreptimeDBProvision } from './provision.greptimedb';
import { SQLiteProvision } from './provision.sqlite';
import { SystemProvision } from './provision.system';
import { Subscription } from 'rxjs';

interface LogEntry {
  time: string;
  timestamp: number;
  type: 'info' | 'success' | 'error' | 'warning';
  message: string;
}

@Component({
  selector: 'app-provision',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    FormsModule,
    RouterModule,
    TimelineModule,
    OrganizationChartModule,
    CardModule,
    ProgressBarModule,
    ButtonModule
  ],
  templateUrl: './provision.component.html',
  styleUrls: ['./provision.component.scss']
})
export class ProvisionComponent implements AfterViewInit {
  provisionForm!: FormGroup;
  isSubmitting = false;
  errorMessage = '';
  passwordVisible = false;

  provisionState = 'input_key';
  failedStepMessage = '';
  transitioningTo: string | null = null;  // 'sqlite' | 'system' | null
  private provisionId: string = '';

  initializationSteps: any[] = [];
  systemArchitecture: any[] = [];
  osIconPath: string = '';

  initializationLogs: LogEntry[] = [];
  @ViewChild('logContent') logContent!: ElementRef<HTMLDivElement>;

  private greptimeDB: GreptimeDBProvision;
  private sqlite: SQLiteProvision;
  private system: SystemProvision;

  constructor(
    private fb: FormBuilder,
    private router: Router,
    private provisionService: ProvisionService,
    private messageService: MessageService,
    private sanitizer: DomSanitizer,
    private cdr: ChangeDetectorRef
  ) {
    this.provisionForm = this.fb.group({
      provisionKey: ['', [Validators.required]]
    });
    this.osIconPath = this.getOSIcon();
    this.initializeSteps();
    this.initializeSystemArchitecture();

    this.greptimeDB = new GreptimeDBProvision(
      this.provisionService,
      this.cdr,
      (stepId, status, color, details) => this.updateStepStatus(stepId, status, color, details),
      (name, status, version, message) => this.updateComponentStatus(name, status, version, message),
      (type, message) => this.addLogEntry(type, message),
      () => this.scrollToBottom(),
      () => this.onGreptimeDBInitComplete(),
      (message: string) => this.onInitFailed(message)
    );

    this.sqlite = new SQLiteProvision(
      this.provisionService,
      this.cdr,
      (stepId, status, color, details) => this.updateStepStatus(stepId, status, color, details),
      (name, status, version, message) => this.updateComponentStatus(name, status, version, message),
      (type, message) => this.addLogEntry(type, message),
      () => this.scrollToBottom()
    );

    this.system = new SystemProvision(
      this.provisionService,
      this.cdr,
      (stepId, status, color, details) => this.updateStepStatus(stepId, status, color, details),
      (name, status, version, message) => this.updateComponentStatus(name, status, version, message),
      (type, message) => this.addLogEntry(type, message),
      () => this.scrollToBottom(),
      () => this.onAllInitializationComplete()
    );
  }

  ngAfterViewInit(): void {
    this.scrollToBottom();
  }

  getOSIcon(): string {
    const userAgent = navigator.userAgent.toLowerCase();
    let iconPath = '/assets/linux.svg';

    // 使用 User Agent 检测操作系统，而不是废弃的 navigator.platform
    if (userAgent.includes('mac') || userAgent.includes('iphone') || userAgent.includes('ipad')) {
      iconPath = '/assets/macos.svg';
    } else if (userAgent.includes('win')) {
      iconPath = '/assets/windows.svg';
    } else if (userAgent.includes('linux')) {
      iconPath = '/assets/linux.svg';
    }

    // 基于 <base href> 解析（部署在 /console/ 子路径时根绝对路径会 404）
    const fullPath = new URL(iconPath, document.baseURI).href;

    return fullPath;
  }

  initializeSteps(): void {
    this.initializationSteps = [
      {
        id: 'verify_key',
        name: '口令验证',
        description: '验证系统初始化口令',
        status: 'pending',
        icon: 'pi pi-key',
        color: '#9ca3af',
        details: [],
        time: ''
      },
      {
        id: 'check_greptimedb',
        name: '检查 GreptimeDB',
        description: '检查 GreptimeDB 服务状态',
        status: 'pending',
        icon: 'pi pi-database',
        color: '#9ca3af',
        details: [],
        time: ''
      },
      {
        id: 'init_greptimedb',
        name: '初始化 GreptimeDB',
        description: '初始化 GreptimeDB 数据库',
        status: 'pending',
        icon: 'pi pi-cog',
        color: '#9ca3af',
        details: [],
        time: ''
      },
      {
        id: 'check_sqlite',
        name: '检查 SQLite',
        description: '检查 SQLite 数据库状态',
        status: 'pending',
        icon: 'pi pi-database',
        color: '#9ca3af',
        details: [],
        time: ''
      },
      {
        id: 'init_sqlite',
        name: '初始化 SQLite',
        description: '初始化 SQLite 数据库',
        status: 'pending',
        icon: 'pi pi-cog',
        color: '#9ca3af',
        details: [],
        time: ''
      }
    ];
  }

  initializeSystemArchitecture(): void {
    const osIconPath = this.getOSIcon();
    
    this.systemArchitecture = [
      {
        label: '系统初始化',
        icon: 'pi pi-sitemap',
        data: {
          iconPath: osIconPath
        },
        status: 'initializing',
        expanded: true,
        children: [
          {
            label: '口令验证',
            icon: 'pi pi-key',
            status: 'success',
            version: '',
            message: '验证通过',
            expanded: true,
            children: [
              {
                label: 'GreptimeDB',
                icon: 'pi pi-database',
                data: {
                  iconPath: 'assets/greptimedb.svg'
                },
                status: 'pending',
                version: '',
                expanded: true,
                children: [
                  {
                    label: '检查 GreptimeDB',
                    icon: 'pi pi-search',
                    status: 'pending',
                    version: '',
                    expanded: true
                  },
                  {
                    label: '初始化 GreptimeDB',
                    icon: 'pi pi-cog',
                    status: 'pending',
                    version: '',
                    expanded: true
                  }
                ]
              },
              {
                label: 'SQLite',
                icon: 'pi pi-database',
                data: {
                  iconPath: 'assets/sqlite.svg'
                },
                status: 'pending',
                version: '',
                expanded: true,
                children: [
                  {
                    label: '检查 SQLite',
                    icon: 'pi pi-search',
                    status: 'pending',
                    version: '',
                    expanded: true
                  },
                  {
                    label: '初始化 SQLite',
                    icon: 'pi pi-cog',
                    status: 'pending',
                    version: '',
                    expanded: true
                  }
                ]
              },
              {
                label: '系统运行',
                icon: 'pi pi-sitemap',
                status: 'pending',
                version: '',
                expanded: true,
                children: [
                  {
                    label: '控制云端',
                    icon: 'pi pi-cloud',
                    status: 'pending',
                    version: '',
                    expanded: true
                  },
                  {
                    label: '边缘网关',
                    icon: 'pi pi-globe',
                    status: 'pending',
                    version: '',
                    expanded: true
                  },
                  {
                    label: 'VerneMQ',
                    icon: 'pi pi-share-alt',
                    status: 'pending',
                    version: '',
                    expanded: true
                  }
                ]
              },
            ]
          }
        ]
      }
    ];
  }

  togglePasswordVisibility(): void {
    this.passwordVisible = !this.passwordVisible;
  }

  /// 提交初始化口令表单
  /// 
  /// 这是初始化流程的入口方法，负责：
  /// 1. 验证用户输入的初始化口令
  /// 2. 如果验证成功，启动WebSocket会话并开始系统初始化流程
  /// 3. 如果验证失败，显示错误信息
  /// 
  /// 初始化流程采用链式调用模式：
  /// 口令验证 → GreptimeDB检查 → GreptimeDB初始化 → SQLite检查 → SQLite初始化 → 系统健康检查 → 完成
  /// 
  /// 整个过程中通过WebSocket接收实时进度更新，并在UI中显示
  async onSubmit(): Promise<void> {
    this.errorMessage = '';

    
    // 验证表单有效性，如果无效则标记所有字段为已触摸状态并返回
    if (this.provisionForm.invalid) {
      this.markFormGroupTouched(this.provisionForm);
      return;
    }

    // 设置提交状态为true，防止重复提交
    this.isSubmitting = true;

    try {

      // 从表单控件中提取provisionKey字段的值，即用户输入的初始化口令
      const provisionKey = this.provisionForm.value.provisionKey;
      
      // 更新UI中的口令验证步骤状态为"检查中"，使用蓝色(#3b82f6)表示正在处理
      this.updateStepStatus('verify_key', 'checking', '#3b82f6');
      
      // 调用后端API验证初始化口令的有效性
      const response = await this.provisionService.verify(provisionKey);

      if (response.success) {

        // 更新口令验证步骤状态为成功，显示绿色并添加详细信息
        this.updateStepStatus('verify_key', 'success', '#10b981', [
          { label: '验证状态', value: '成功' },
          { label: '消息', value: response.message || '验证通过' }
        ]);

        // 更新系统架构图中口令验证组件的状态为成功
        this.updateComponentStatus('口令验证', 'success');
        
        // 切换组件状态为显示结果，展示初始化进度界面
        this.provisionState = 'show_result';
        
        // 设置provision_id并启动WebSocket会话
        if (response.provision_id) {

          // 保存后端返回的provision_id，用于后续WebSocket通信
          this.provisionId = response.provision_id;

          // 将provision_id设置到服务中，供服务内部使用
          this.provisionService.setProvisionId(this.provisionId);
          
          // 启动WebSocket会话
          await this.provisionService.startProvisionSession(this.provisionId);

          // 订阅WebSocket消息
          this.provisionService.getProvisionMessages().subscribe(message => {
            this.handleProvisionMessage(message);
          });
        }
        // 开始检查GreptimeDB
        await this.checkGreptimeDB();

      } else {
        this.updateStepStatus('verify_key', 'error', '#ef4444', [
          { label: '验证状态', value: '失败' },
          { label: '消息', value: response.message || '验证失败' }        ]);
        this.updateComponentStatus('口令验证', 'error');
        this.errorMessage = response.message || '口令验证失败';
      }
    } catch (error: any) {
      if (error.error && error.error.message) {
        this.errorMessage = error.error.message;
      } else if (error.message) {
        this.errorMessage = error.message;
      } else {
        this.errorMessage = '验证失败，请稍后重试';
      }
      
      this.updateStepStatus('verify_key', 'error', '#ef4444', [
        { label: '验证状态', value: '失败' },
        { label: '消息', value: this.errorMessage }
      ]);
    } finally {
      this.isSubmitting = false;
    }
  }


  /// 标记表单组中所有控件为已触摸状态
  /// 
  /// 这个方法用于表单验证失败时，确保所有验证错误消息都能显示
  /// Angular的表单验证只在控件被"触摸"后显示错误消息
  /// 
  /// @param formGroup 要处理的表单组
  markFormGroupTouched(formGroup: FormGroup): void {
    // 遍历表单组中的所有控件
    Object.keys(formGroup.controls).forEach(key => {
      const control = formGroup.get(key);
      // 将每个控件标记为已触摸状态，触发验证错误消息显示
      control?.markAsTouched();
    });
  }

  updateStepStatus(stepId: string, status: string, color: string, details?: any[]): void {
    const step = this.initializationSteps.find(s => s.id === stepId);    if (step) {
      step.status = status;
      step.color = color;
      if (details) {
        step.details = details;
      }
      step.time = new Date().toLocaleTimeString('zh-CN', { hour12: false });
    }
  }

  updateComponentStatus(componentName: string, status: string, version?: string, message?: string): void {
    const root = this.systemArchitecture[0];
    if (root && root.children) {
      for (const child of root.children) {
        if (child.children) {
          for (const grandChild of child.children) {
            if (grandChild.label === componentName) {
              // 父节点使用简化的消息
              grandChild.message = status === 'error' ? '初始化失败' : '初始化成功';
              grandChild.status = status;
              return;
            }
            // 更新子节点的状态
            if (grandChild.children) {
              for (const greatGrandChild of grandChild.children) {
                if (greatGrandChild.label === componentName) {
                  greatGrandChild.status = status;
                  if (message) {
                    greatGrandChild.message = message;
                  }
                  return;
                }
              }
            }
          }
        }
      }
    }
  }

  private updateNodeStatus(node: any, name: string, status: string, version?: string, message?: string): boolean {
    if (node.label === name) {
      node.status = status;
      if (version) {
        node.version = version;
      }
      if (message) {
        node.message = message;
      }
      
      if (name === 'GreptimeDB' && (status === 'running' || status === 'error' || status === 'initializing' || status === 'warning')) {
        node.icon = '/assets/greptimedb.svg';
        node.data = { iconPath: new URL('/assets/greptimedb.svg', document.baseURI).href };
      }
      
      return true;
    }
    
    if (node.children) {
      for (const child of node.children) {
        if (this.updateNodeStatus(child, name, status, version, message)) {
          return true;
        }
      }
    }
    
    return false;
  }

  getNodeClass(node: any): string {
    const classes = [`status-${node.status}`];
    
    // 判断是否为子节点（没有 children 属性或 children 为空）
    if (!node.children || node.children.length === 0) {
      classes.push('node-leaf');
    }
    
    return classes.join(' ');
  }

  getOrgStatusIcon(status: string): string {
    switch (status) {
      case 'success':
        return 'pi pi-check-circle';
      case 'running':
        return 'pi pi-check-circle';
      case 'initializing':
        return 'pi pi-spin pi-spinner';
      case 'checking':
        return 'pi pi-spin pi-spinner';
      case 'pending':
        return 'pi pi-clock';
      case 'warning':
        return 'pi pi-exclamation-triangle';
      case 'error':
        return 'pi pi-times-circle';
      default:
        return 'pi pi-question-circle';
    }
  }

  getOrgStatusText(status: string, nodeLabel?: string): string {
    // 根据节点类型和状态返回不同的文本
    if (nodeLabel) {
      // 检查节点
      if (nodeLabel.includes('检查')) {
        if (status === 'pending') return '待检查';
        if (status === 'checking') return '检查中';
        if (status === 'success') return '检查完成';
        if (status === 'error') return '检查失败';
      }
      // 初始化节点
      else if (nodeLabel.includes('初始化')) {
        if (status === 'pending') return '待初始化';
        if (status === 'initializing') return '初始化中';
        if (status === 'success') return '初始化完成';
        if (status === 'error') return '初始化失败';
      }
      // SQLite 父节点
      else if (nodeLabel === 'SQLite') {
        if (status === 'pending') return '待初始化';
        if (status === 'initializing') return '初始化中';
        if (status === 'success') return '初始化完成';
        if (status === 'error') return '初始化失败';
      }
      // GreptimeDB 父节点
      else if (nodeLabel === 'GreptimeDB') {
        if (status === 'pending') return '待初始化';
        if (status === 'initializing') return '初始化中';
        if (status === 'success') return '初始化完成';
        if (status === 'error') return '初始化失败';
      }
      // MQTT 父节点
      else if (nodeLabel === 'MQTT') {
        if (status === 'pending') return '待初始化';
        if (status === 'initializing') return '初始化中';
        if (status === 'success') return '初始化完成';
        if (status === 'error') return '初始化失败';
      }
      // Protocol 父节点
      else if (nodeLabel === 'Protocol') {
        if (status === 'pending') return '待初始化';
        if (status === 'initializing') return '初始化中';
        if (status === 'success') return '初始化完成';
        if (status === 'error') return '初始化失败';
      }
    }
    
    // 默认状态文本
    switch (status) {
      case 'success':
        return '成功';
      case 'running':
        return '运行中';
      case 'initializing':
        return '初始化中';
      case 'checking':
        return '检查中';
      case 'pending':
        return '待检查';
      case 'warning':
        return '警告';
      case 'error':
        return '失败';
      default:
        return '未知';
    }
  }

  filterComponentName(message: string): string {
    if (!message) return '';
    return message.replace(/greptimedb/gi, '').trim();
  }

  private addLogEntry(type: 'info' | 'success' | 'error' | 'warning', message: string): void {
    const now = new Date();
    const time = now.toLocaleTimeString('zh-CN', { hour12: false });
    const timestamp = now.getTime();
    
    // 检查是否是重复消息（最近3秒内相同类型和消息内容）
    const isDuplicate = this.initializationLogs.some(log => {
      const timeDiff = timestamp - log.timestamp;
      return log.type === type && log.message === message && timeDiff < 3000;
    });
    
    if (isDuplicate) {
      return;
    }
    
    this.initializationLogs.push({
      time,
      timestamp,
      type,
      message
    });
    
    if (this.initializationLogs.length > 100) {
      this.initializationLogs = this.initializationLogs.slice(-100);
    }
    
    this.cdr.detectChanges();
    setTimeout(() => this.scrollToBottom(), 0);
  }

  getLogIcon(type: string): string {
    switch (type) {
      case 'success': return '✅';
      case 'error': return '❌';
      case 'warning': return '⚠️';
      default: return 'ℹ️';
    }
  }

  private scrollToBottom(): void {
    if (this.logContent && this.logContent.nativeElement) {
      this.logContent.nativeElement.scrollTop = this.logContent.nativeElement.scrollHeight;
    }
  }

  private handleProvisionMessage(message: any): void {
    const messageData = typeof message === 'string' ? JSON.parse(message) : message;
    switch (messageData.type) {
      case 'progress':
        this.handleProgressMessage(messageData);
        break;
      case 'log':
        this.handleLogMessage(messageData);
        break;
      case 'complete':
        this.handleCompleteMessage(messageData);
        break;
      case 'error':
        this.handleErrorMessage(messageData);
        break;
      default:
        break;
    }
  }

  private handleProgressMessage(message: any): void {
    const { step, message: msg } = message.data;
    
    if (step === 'ping') {
      return;
    }
    
    this.addLogEntry('info', msg);
    
    if (step) {
      const stepId = this.getStepIdFromStepName(step);
      if (stepId) {
        // GreptimeDB 中间步骤（start_service/init_database/init_tables）只更新子状态，不改变步骤颜色
        const isIntermediateStep = ['start_service', 'init_database', 'init_tables'].includes(step);
        if (!isIntermediateStep) {
          // 区分检查阶段和初始化阶段的进度消息
          if (step.startsWith('check_')) {
            // 检查阶段的进度消息，更新检查节点的状态
            this.updateStepStatus(stepId, 'checking', '#3b82f6', [
              { label: '进度', value: msg }
            ]);
          } else if (step.startsWith('init_')) {
            // 初始化阶段的进度消息，更新初始化节点的状态
            this.updateStepStatus(stepId, 'checking', '#3b82f6', [
              { label: '进度', value: msg }
            ]);
          }
        }
      }

      // 更新组件状态，附带进度消息
      const componentName = this.getComponentNameFromStepName(step);
      if (componentName) {
        this.updateComponentStatus(componentName, 'pending', undefined, msg);
      }

      const stepComponentName = this.getStepComponentName(step);
      if (stepComponentName) {
        this.updateComponentStatus(stepComponentName, 'pending', undefined, msg);
      }
    }
  }

  private handleLogMessage(message: any): void {
    const { level, message: msg } = message.data;
    
    if (msg === 'pong') {
      // logger.info('忽略 ping/pong 消息');
      return;
    }
    
    this.addLogEntry(level, msg);
  }

  private handleCompleteMessage(message: any): void {
    const { step, message: msg, success, is_running, missing_tables } = message.data;
    
    this.addLogEntry('success', msg);
    
    if (step) {
      const stepId = this.getStepIdFromStepName(step);
      if (stepId) {
        let status = 'success';
        let color = '#10b981';
        
        // 检查消息内容，判断是否需要设置为 warning 状态
        const needsInit = msg.includes('需要初始化') || 
                         msg.includes('表未初始化') || 
                         msg.includes('部分数据库需要初始化') ||
                         (success === false);
        
        if (needsInit) {
          status = 'warning';
          color = '#f59e0b';
        }
        
        const details = [
          { label: '状态', value: status === 'success' ? '完成' : '需要初始化' },
          { label: '消息', value: msg }
        ];
        
        if (missing_tables && missing_tables.length > 0) {
          details.push({ label: '缺失的表', value: `${missing_tables.length} 个表` });
        }
        
        this.updateStepStatus(stepId, status, color, details);
      }
      
      const componentName = this.getComponentNameFromStepName(step);
      if (componentName) {
        let componentStatus = 'success';
        
        // 检查消息内容，判断是否需要设置为 warning 状态
        const needsInit = msg.includes('需要初始化') || 
                         msg.includes('表未初始化') || 
                         msg.includes('部分数据库需要初始化');
        
        if (needsInit) {
          componentStatus = 'warning';
        } else if (success === false) {
          componentStatus = 'error';
        }
        
        this.updateComponentStatus(componentName, componentStatus);
      }
      
      const stepComponentName = this.getStepComponentName(step);
      if (stepComponentName) {
        const needsInit = msg.includes('需要初始化') || 
                         msg.includes('表未初始化') || 
                         msg.includes('部分数据库需要初始化');
        
        if (needsInit && stepComponentName.includes('初始化')) {
          this.updateComponentStatus(stepComponentName, 'pending', undefined, '待初始化');
        } else {
          this.updateComponentStatus(stepComponentName, 'success', undefined, msg);
        }
      }
      
      // 根据步骤名称调用相应的回调函数
      this.triggerStepCallback(step);
    }
  }

  private triggerStepCallback(step: string): void {
    switch (step) {
      case 'init_greptimedb':
        if (this.onGreptimeDBInitComplete) {
          this.onGreptimeDBInitComplete().catch((error: any) => {
            logger.error('GreptimeDB 初始化完成回调执行失败:', error);
          });
        }
        break;
    }
  }

  private handleErrorMessage(message: any): void {
    const { step, message: msg } = message.data;
    
    this.addLogEntry('error', msg);
    
    if (step) {
      const stepId = this.getStepIdFromStepName(step);
      if (stepId) {
        this.updateStepStatus(stepId, 'error', '#ef4444', [
          { label: '状态', value: '失败' },
          { label: '消息', value: msg }
        ]);
      }
      
      const componentName = this.getComponentNameFromStepName(step);
      if (componentName) {
        this.updateComponentStatus(componentName, 'error');
      }
      
      const stepComponentName = this.getStepComponentName(step);
      if (stepComponentName) {
        this.updateComponentStatus(stepComponentName, 'error', undefined, msg);
      }
    }
  }

  private getStepIdFromStepName(stepName: string): string | null {
    const stepMap: { [key: string]: string } = {
      'check_greptimedb': 'check_greptimedb',
      'init_greptimedb': 'init_greptimedb',
      'start_service': 'init_greptimedb',    // 映射到初始化GreptimeDB步骤
      'init_database': 'init_greptimedb',    // 映射到初始化GreptimeDB步骤
      'init_tables': 'init_greptimedb',      // 映射到初始化GreptimeDB步骤
      'check_sqlite': 'check_sqlite',
      'init_sqlite': 'init_sqlite',
      'check_mqtt': 'check_mqtt',
      'init_mqtt': 'init_mqtt',
      'check_protocol': 'check_protocol',
      'init_protocol': 'init_protocol'
    };
    return stepMap[stepName] || null;
  }

  private getComponentNameFromStepName(stepName: string): string | null {
    const componentMap: { [key: string]: string } = {
      'check_greptimedb': 'GreptimeDB',
      'init_greptimedb': 'GreptimeDB',
      'check_sqlite': 'SQLite',
      'init_sqlite': 'SQLite',
      'check_mqtt': 'MQTT',
      'init_mqtt': 'MQTT',
      'check_protocol': '协议服务',
      'init_protocol': '协议服务'
    };
    return componentMap[stepName] || null;
  }

  private getStepComponentName(stepName: string): string | null {
    const stepComponentMap: { [key: string]: string } = {
      'check_greptimedb': '检查 GreptimeDB',
      'init_greptimedb': '初始化 GreptimeDB',
      'start_service': '初始化 GreptimeDB',     // 中间步骤映射
      'init_database': '初始化 GreptimeDB',     // 中间步骤映射
      'init_tables': '初始化 GreptimeDB',       // 中间步骤映射
      'check_sqlite': '检查 SQLite',
      'init_sqlite': '初始化 SQLite',
      'check_mqtt': '检查 MQTT',
      'init_mqtt': '初始化 MQTT',
      'check_protocol': '检查协议服务',
      'init_protocol': '初始化协议服务'
    };
    return stepComponentMap[stepName] || null;
  }

  get isInitializing(): boolean {
    return this.greptimeDB.isInitializing;
  }

  set isInitializing(value: boolean) {
    this.greptimeDB.isInitializing = value;
  }

  /// 检查GreptimeDB服务状态
  /// 这是初始化流程的第二步，负责检查GreptimeDB是否已经运行
  /// 如果检查完成，会触发onGreptimeDBInitComplete回调继续下一步
  async checkGreptimeDB(): Promise<void> {
    await this.greptimeDB.checkGreptimeDB();
  }

  async initGreptimeDB(): Promise<void> {
    try {
      await this.greptimeDB.initGreptimeDB();
    } catch (error: any) {
      this.provisionState = 'init_failed';
      this.failedStepMessage = error?.message || 'GreptimeDB 初始化失败';
      this.isInitializing = false;
    }
  }

  /// 等待最小展示时间（1.2秒），确保用户能看到每个步骤的状态变化
  private async ensureMinDisplayTime(stepStartTime: number): Promise<void> {
    const minDuration = 1200; // 1.2秒最小展示时间
    const elapsed = Date.now() - stepStartTime;
    if (elapsed < minDuration) {
      await new Promise(resolve => setTimeout(resolve, minDuration - elapsed));
    }
  }

  async onGreptimeDBInitComplete(): Promise<void> {
    // 过渡动画：显示"正在进入下一步"
    this.transitioningTo = 'sqlite';
    await new Promise(resolve => setTimeout(resolve, 400)); // 400ms过渡动画
    this.transitioningTo = null;

    const isInitialized = await this.checkSQLite();
    if (!isInitialized) {
      await this.initSQLite();
    } else {
      // SQLite 已就绪，继续检查系统健康状态
      await this.onSQLiteInitComplete();
    }
  }

  async checkSQLite(): Promise<boolean> {
    return await this.sqlite.checkSQLite();
  }

  async initSQLite(): Promise<void> {
    try {
      await this.sqlite.initSQLite();
      await this.onSQLiteInitComplete();
    } catch (error: any) {
      this.provisionState = 'init_failed';
      this.failedStepMessage = error?.message || 'SQLite 初始化失败';
      this.isInitializing = false;
    }
  }

  async onSQLiteInitComplete(): Promise<void> {
    this.transitioningTo = 'system';
    await new Promise(resolve => setTimeout(resolve, 400));
    this.transitioningTo = null;
    await this.checkSystemHealth();
  }

  async checkSystemHealth(): Promise<void> {
    await this.system.checkControlCloud();
  }

  async onAllInitializationComplete(): Promise<void> {
    this.provisionService.disconnectProvisionWebSocket();
    localStorage.setItem('systemInitialized', 'true');
    this.provisionState = 'initialization_complete';
    this.isInitializing = false;
    this.addLogEntry('success', '所有组件初始化完成！');
    this.addLogEntry('info', '系统已准备就绪，可以开始使用');
  }

  /// 初始化失败回调（由 GreptimeDBProvision 调用）
  onInitFailed(message: string): void {
    this.provisionState = 'init_failed';
    this.failedStepMessage = message;
    this.isInitializing = false;
  }

  // 从失败步骤重试
  retryFromFailedStep(): void {
    this.provisionState = 'show_result';
    this.isInitializing = true;
    this.failedStepMessage = '';
    // 从 SQLite 检查重新开始（GreptimeDB 通常已成功）
    this.onGreptimeDBInitComplete().catch((error: any) => {
      logger.error('重试失败:', error);
    });
  }

  // 重新开始整个初始化流程
  restartProvision(): void {
    this.provisionState = 'input_key';
    this.isInitializing = false;
    this.failedStepMessage = '';
    // 重置所有步骤状态
    this.resetAllSteps();
  }

  // 重置所有步骤状态
  resetAllSteps(): void {
    this.initializeSteps();
    this.initializeSystemArchitecture();
    this.initializationLogs = [];
    this.cdr.detectChanges();
  }
}

