import { logger } from '../../../../core/services/logger.service';
import { Component, OnInit, OnDestroy, AfterViewInit } from '@angular/core';
import { FormBuilder, FormGroup, Validators, AbstractControl, ReactiveFormsModule, FormsModule } from '@angular/forms';
import { ConfirmationService, MessageService } from 'primeng/api';
import { Subject, takeUntil } from 'rxjs';

// 导入PrimeNG组件
import { TabsModule } from 'primeng/tabs';
import { InputTextModule } from 'primeng/inputtext';
import { InputNumberModule } from 'primeng/inputnumber';
import { ButtonModule } from 'primeng/button';
import { TableModule } from 'primeng/table';
import { CheckboxModule } from 'primeng/checkbox';
import { TagModule } from 'primeng/tag';
import { ToolbarModule } from 'primeng/toolbar';
import { IconFieldModule } from 'primeng/iconfield';
import { InputIconModule } from 'primeng/inputicon';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { DialogModule } from 'primeng/dialog';
import { ToastModule } from 'primeng/toast';
import { ProgressBarModule } from 'primeng/progressbar';
import { DropdownModule } from 'primeng/dropdown';
import { SelectModule } from 'primeng/select';
import { PasswordModule } from 'primeng/password';
import { ToggleSwitchModule } from 'primeng/toggleswitch';
import { CardModule } from 'primeng/card';
import { CommonModule } from '@angular/common';
import { TooltipModule } from 'primeng/tooltip';
import { FieldsetModule } from 'primeng/fieldset';
import { DrawerModule } from 'primeng/drawer';

// 导入MQTT相关模型和服务
import { 
  MqttConfigResponse, 
  MqttConfigUpdateRequest,
  PublicationResponse, 
  PublicationCreateRequest, 
  PublicationUpdateRequest,
  SubscriptionResponse, 
  SubscriptionCreateRequest, 
  SubscriptionUpdateRequest,
  PublisherType,
  HandlerType,
  QoSLevel,
  PaginationRequest,
  StatusFilterRequest
} from '@features/settings/models';
import { MqttService } from '@features/settings/services';

// 导入对话框组件
import { PublicationDialogComponent } from '@features/settings/components';
import { SubscriptionDialogComponent } from '@features/settings/components';

@Component({
  selector: 'app-mqtt-management',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    FormsModule,
    CommonModule,
    TabsModule,
    InputTextModule,
    InputNumberModule,
    ButtonModule,
    TableModule,
    CheckboxModule,
    TagModule,
    ToolbarModule,
    IconFieldModule,
    InputIconModule,
    ConfirmDialogModule,
    DialogModule,
    ToastModule,
    ProgressBarModule,
    DropdownModule,
    SelectModule,
    PasswordModule,
    ToggleSwitchModule,
    CardModule,
    TooltipModule,
    FieldsetModule,
    DrawerModule,
    PublicationDialogComponent,
    SubscriptionDialogComponent
  ],
  providers: [
    ConfirmationService,
    MessageService
  ],
  templateUrl: './mqtt-management.component.html',
  styleUrls: ['./mqtt-management.component.scss']
})
export class MqttManagementComponent implements OnInit, OnDestroy, AfterViewInit {
  // 组件销毁时用于取消订阅
  private destroy$ = new Subject<void>();
  
  // DOM观察器
  private navButtonObserver: MutationObserver | null = null;
  
  // 当前活动的Tab
  activeTab: string = 'config';
  
  // 连接配置表单
  connectionForm: FormGroup;
  connectionConfig: MqttConfigResponse | null = null;
  showConnectionForm: boolean = false;
  
  // 详情对话框相关
  publicationDetailDialogVisible: boolean = false;
  subscriptionDetailDialogVisible: boolean = false;
  protocolRunningDialogVisible: boolean = false;
  protocolRunningErrorMessage: string = '';
  selectedPublicationDetail: PublicationResponse | null = null;
  selectedSubscriptionDetail: SubscriptionResponse | null = null;
  
  clonedConfigs: { [s: string]: MqttConfigResponse } = {};
  
  // 加载状态
  testingConnection: boolean = false;
  togglingConnection: boolean = false;
  savingConfig: boolean = false;
  loadingPublications: boolean = false;
  loadingSubscriptions: boolean = false;
  
  // MQTT连接状态
  mqttConnected: boolean = false;
  
  // 发布配置相关
  publications: PublicationResponse[] = [];
  filteredPublications: PublicationResponse[] = [];
  selectedPublications: PublicationResponse[] = [];
  publicationTotal: number = 0;
  publicationFirst: number = 0;
  publicationFilter: string = '';
  publicationEnabledFilter: boolean | undefined = undefined;
  publicationDialogVisible: boolean = false;
  selectedPublication: PublicationResponse | null = null;
  clonedPublications: { [s: string]: PublicationResponse } = {};
  
  // 订阅配置相关
  subscriptions: SubscriptionResponse[] = [];
  filteredSubscriptions: SubscriptionResponse[] = [];
  selectedSubscriptions: SubscriptionResponse[] = [];
  subscriptionTotal: number = 0;
  subscriptionFirst: number = 0;
  subscriptionFilter: string = '';
  subscriptionEnabledFilter: boolean | undefined = undefined;
  subscriptionDialogVisible: boolean = false;
  selectedSubscription: SubscriptionResponse | null = null;
  clonedSubscriptions: { [s: string]: SubscriptionResponse } = {};
  

  
  // 状态选项
  statusOptions = [
    { label: '全部', value: undefined },
    { label: '启用', value: true },
    { label: '禁用', value: false }
  ];
  
  // QoS选项
  qosOptions = [
    { label: '0 - 最多一次', value: QoSLevel.AT_MOST_ONCE },
    { label: '1 - 至少一次', value: QoSLevel.AT_LEAST_ONCE },
    { label: '2 - 恰好一次', value: QoSLevel.EXACTLY_ONCE }
  ];
  
  // 发布器类型选项
  publisherTypeOptions = [
    { label: '心跳发布器', value: PublisherType.HEARTBEAT },
    { label: '系统状态发布器', value: PublisherType.SYSTEM_STATUS },
    { label: '告警发布器', value: PublisherType.ALERT },
    { label: '日志发布器', value: PublisherType.LOG },
    { label: '自定义发布器', value: PublisherType.CUSTOM }
  ];
  
  // 处理器类型选项
  subscriberTypeOptions = [
    { label: '心跳命令处理器', value: HandlerType.HEARTBEAT_COMMAND },
    { label: '系统命令处理器', value: HandlerType.SYSTEM_COMMAND },
    { label: '配置更新处理器', value: HandlerType.CONFIG_UPDATE },
    { label: '健康检查处理器', value: HandlerType.HEALTH_CHECK },
    { label: '自定义处理器', value: HandlerType.CUSTOM }
  ];

  constructor(
    private fb: FormBuilder,
    private mqttService: MqttService,
    private messageService: MessageService,
    private confirmationService: ConfirmationService
  ) {
    // 初始化连接配置表单
    this.connectionForm = this.fb.group({
      brokerUrl: ['', [Validators.required, Validators.pattern(/^(https?:\/\/)?([\w-]+\.)*[\w-]+[\w-](\:\d+)?(\/\w+\.?(\w+)*)*\/?$/)]],
      brokerPort: [1883, [Validators.required, Validators.min(1), Validators.max(65535)]],
      clientId: ['', [Validators.required, Validators.maxLength(64)]],
      username: [''],
      password: [''],
      keepAlive: [60, [Validators.required, Validators.min(10), Validators.max(3600)]]
    });
  }

  ngOnInit(): void {
    this.loadMqttConfig();
    this.loadMqttConnectionStatus();
    this.loadPublications();
    this.loadSubscriptions();
  }

  ngAfterViewInit(): void {
    setTimeout(() => {
      this.activeTab = 'config';
    });

    this.navButtonObserver = new MutationObserver(() => {
      const navButtons = document.querySelectorAll('.p-tablist-nav-button');
      navButtons.forEach(button => button.remove());
    });

    this.navButtonObserver.observe(document.body, {
      childList: true,
      subtree: true
    });
  }

  ngOnDestroy(): void {
    if (this.navButtonObserver) {
      this.navButtonObserver.disconnect();
    }
    this.destroy$.next();
    this.destroy$.complete();
  }

  // ==================== 连接配置相关方法 ====================

  /**
   * 加载MQTT连接配置
   */
  loadMqttConfig(): void {
    this.mqttService.getMqttConfig()
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (config) => {
          this.connectionConfig = config;
          this.connectionForm.patchValue({
            brokerUrl: config.brokerUrl,
            brokerPort: config.brokerPort,
            clientId: config.clientId,
            username: config.username || '',
            password: config.password || '',
            keepAlive: config.keepAlive
          });
        },
        error: (error) => {
          this.messageService.add({
            severity: 'error',
            summary: '加载失败',
            detail: '无法加载MQTT连接配置'
          });
        }
      });
  }

  /**
   * 切换MQTT连接状态
   */
  toggleConnection(): void {
    if (this.mqttConnected) {
      this.disconnectMqtt();
    } else {
      this.connectMqtt();
    }
  }

  /**
   * 连接MQTT
   */
  connectMqtt(): void {
    this.togglingConnection = true;
    this.mqttService.connectMqtt()
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: () => {
          this.mqttConnected = true;
          this.togglingConnection = false;
          this.messageService.add({
            severity: 'success',
            summary: '连接成功',
            detail: 'MQTT连接已建立'
          });
        },
        error: (error) => {
          this.togglingConnection = false;
          this.messageService.add({
            severity: 'error',
            summary: '连接失败',
            detail: error.message || '无法建立MQTT连接'
          });
        }
      });
  }

  /**
   * 断开MQTT连接
   */
  disconnectMqtt(): void {
    this.togglingConnection = true;
    this.mqttService.disconnectMqtt()
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: () => {
          this.mqttConnected = false;
          this.togglingConnection = false;
          this.messageService.add({
            severity: 'success',
            summary: '断开成功',
            detail: 'MQTT连接已断开'
          });
        },
        error: (error) => {
          this.togglingConnection = false;
          
          if (error.code === 'PROTOCOL_RUNNING') {
            this.protocolRunningErrorMessage = error.message || '有协议正在运行，请先停止协议后再断开MQTT连接';
            this.protocolRunningDialogVisible = true;
          } else {
            this.messageService.add({
              severity: 'error',
              summary: '断开失败',
              detail: error.message || '无法断开MQTT连接'
            });
          }
        }
      });
  }

  /**
   * 加载MQTT连接状态
   */
  loadMqttConnectionStatus(): void {
    this.mqttService.getMqttConnectionStatus()
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (status) => {
          this.mqttConnected = status.connected;
        },
        error: () => {
          this.mqttConnected = false;
        }
      });
  }

  /**
   * 测试MQTT连接
   */
  testConnection(): void {
    this.messageService.add({
      severity: 'info',
      summary: '功能暂时不可用',
      detail: 'MQTT连接测试功能暂时禁用，请先完成配置获取功能的测试'
    });
    return;
    
    // 以下代码暂时禁用
    if (this.connectionForm.invalid) {
      this.messageService.add({
        severity: 'warn',
        summary: '表单验证失败',
        detail: '请检查输入的配置信息'
      });
      return;
    }

    this.testingConnection = true;
    const config = this.connectionForm.value as MqttConfigUpdateRequest;
    
    this.mqttService.testMqttConnection(config)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (isConnected) => {
          this.testingConnection = false;
          this.messageService.add({
            severity: isConnected ? 'success' : 'error',
            summary: '连接测试',
            detail: isConnected ? 'MQTT连接测试成功' : 'MQTT连接测试失败'
          });
        },
        error: (error) => {
          this.testingConnection = false;
          this.messageService.add({
            severity: 'error',
            summary: '连接测试失败',
            detail: error.message || 'MQTT连接测试失败'
          });
        }
      });
  }

  /**
   * 显示编辑连接配置对话框
   */
  showEditConnectionDialog(): void {
    this.showConnectionForm = true;
  }

  /**
   * 保存MQTT连接配置
   */
  saveConnectionConfig(): void {
    this.messageService.add({
      severity: 'info',
      summary: '功能暂时不可用',
      detail: 'MQTT配置保存功能暂时禁用，请先完成配置获取功能的测试'
    });
    return;
    
    // 以下代码暂时禁用
    if (this.connectionForm.invalid) {
      this.messageService.add({
        severity: 'warn',
        summary: '表单验证失败',
        detail: '请检查输入的配置信息'
      });
      return;
    }

    this.savingConfig = true;
    const config = this.connectionForm.value as MqttConfigUpdateRequest;
    
    this.mqttService.updateMqttConfig(config)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: () => {
          this.savingConfig = false;
          this.messageService.add({
            severity: 'success',
            summary: '保存成功',
            detail: 'MQTT连接配置已保存'
          });
        },
        error: (error) => {
          this.savingConfig = false;
          this.messageService.add({
            severity: 'error',
            summary: '保存失败',
            detail: error.message || 'MQTT连接配置保存失败'
          });
        }
      });
  }

  // ==================== 连接配置编辑相关方法 ====================

  /**
   * 初始化连接配置编辑
   */
  onConfigEditInit(config: MqttConfigResponse): void {
    this.clonedConfigs[config.clientId] = { ...config };
  }

  /**
   * 保存连接配置编辑
   */
  onConfigEditSave(config: MqttConfigResponse): void {
    this.messageService.add({
      severity: 'info',
      summary: '功能暂时不可用',
      detail: 'MQTT配置编辑保存功能暂时禁用，请先完成配置获取功能的测试'
    });
    return;
    
    // 以下代码暂时禁用
    if (config.brokerUrl && config.clientId && config.keepAlive > 0) {
      const updateRequest: MqttConfigUpdateRequest = {
        brokerUrl: config.brokerUrl,
        brokerPort: config.brokerPort,
        clientId: config.clientId,
        username: config.username,
        password: config.password,
        keepAlive: config.keepAlive
      };

      this.mqttService.updateMqttConfig(updateRequest)
        .pipe(takeUntil(this.destroy$))
        .subscribe({
          next: () => {
            delete this.clonedConfigs[config.clientId];
            this.messageService.add({
              severity: 'success',
              summary: '保存成功',
              detail: 'MQTT连接配置已更新'
            });
            this.loadMqttConfig();
          },
          error: (error) => {
            this.messageService.add({
              severity: 'error',
              summary: '保存失败',
              detail: error.message || 'MQTT连接配置更新失败'
            });
          }
        });
    } else {
      this.messageService.add({
        severity: 'error',
        summary: '验证失败',
        detail: '请检查输入的配置信息'
      });
    }
  }

  /**
   * 取消连接配置编辑
   */
  onConfigEditCancel(config: MqttConfigResponse, index: number): void {
    if (this.connectionConfig) {
      this.connectionConfig = this.clonedConfigs[config.clientId];
      delete this.clonedConfigs[config.clientId];
    }
  }

  // ==================== 发布配置相关方法 ====================

  /**
   * 加载发布配置列表
   */
  loadPublications(): void {
    this.loadingPublications = true;
    const pagination: PaginationRequest = {
      page: Math.floor(this.publicationFirst / 10) + 1,
      pageSize: 10
    };
    const filter: StatusFilterRequest = {
      enabled: this.publicationEnabledFilter
    };
    
    this.mqttService.getPublications(pagination, filter)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (response) => {
          this.publications = response.publications;
          this.publicationTotal = response.pagination.total;
          this.filterPublications();
          this.loadingPublications = false;
        },
        error: (error) => {
          this.loadingPublications = false;
          this.messageService.add({
            severity: 'error',
            summary: '加载失败',
            detail: error.message || '无法加载发布配置列表'
          });
        }
      });
  }

  /**
   * 发布配置分页变化
   */
  onPublicationPageChange(event: any): void {
    this.publicationFirst = event.first;
    this.loadPublications();
  }

  /**
   * 过滤发布配置
   */
  filterPublications(): void {
    this.filteredPublications = this.publications.filter(pub => {
      const matchesTopic = !this.publicationFilter || 
        pub.topic.toLowerCase().includes(this.publicationFilter.toLowerCase());
      const matchesStatus = this.publicationEnabledFilter === undefined || 
        pub.enabled === this.publicationEnabledFilter;
      
      return matchesTopic && matchesStatus;
    });
  }

  /**
   * 切换发布配置状态
   */
  togglePublicationStatus(publication: PublicationResponse): void {
    const updateRequest: PublicationUpdateRequest = {
      topic: publication.topic,
      qos: publication.qos,
      retained: publication.retained,
      enabled: publication.enabled,
      publisherType: publication.publisherType,
      publisherConfig: publication.publisherConfig
    };
    
    this.mqttService.updatePublication(publication.id, updateRequest)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: () => {
          this.messageService.add({
            severity: 'success',
            summary: '状态更新',
            detail: `发布配置 ${publication.topic} 状态已更新`
          });
        },
        error: (error) => {
          // 恢复原状态
          publication.enabled = !publication.enabled;
          this.messageService.add({
            severity: 'error',
            summary: '状态更新失败',
            detail: error.message || '无法更新发布配置状态'
          });
        }
      });
  }

  // ==================== 发布配置编辑相关方法 ====================

  /**
   * 初始化发布配置编辑
   */
  onPublicationEditInit(publication: PublicationResponse): void {
    this.clonedPublications[publication.id] = { ...publication };
  }

  /**
   * 保存发布配置编辑
   */
  onPublicationEditSave(publication: PublicationResponse): void {
    if (publication.topic) {
      const updateRequest: PublicationUpdateRequest = {
        topic: publication.topic,
        qos: publication.qos,
        retained: publication.retained,
        enabled: publication.enabled,
        publisherType: publication.publisherType,
        publisherConfig: publication.publisherConfig
      };

      this.mqttService.updatePublication(publication.id, updateRequest)
        .pipe(takeUntil(this.destroy$))
        .subscribe({
          next: () => {
            delete this.clonedPublications[publication.id];
            this.messageService.add({
              severity: 'success',
              summary: '保存成功',
              detail: '发布配置已更新'
            });
            this.loadPublications();
          },
          error: (error) => {
            this.messageService.add({
              severity: 'error',
              summary: '保存失败',
              detail: error.message || '发布配置更新失败'
            });
          }
        });
    } else {
      this.messageService.add({
        severity: 'error',
        summary: '验证失败',
        detail: '请检查输入的配置信息'
      });
    }
  }

  /**
   * 取消发布配置编辑
   */
  onPublicationEditCancel(publication: PublicationResponse, index: number): void {
    this.publications[index] = this.clonedPublications[publication.id];
    delete this.clonedPublications[publication.id];
  }

  /**
   * 显示创建发布配置对话框
   */
  showCreatePublicationDialog(): void {
    this.selectedPublication = null;
    this.publicationDialogVisible = true;
  }

  /**
   * 编辑发布配置
   */
  editPublication(publication: PublicationResponse): void {
    this.selectedPublication = { ...publication };
    this.publicationDialogVisible = true;
  }

  /**
   * 确认删除发布配置
   */
  confirmDeletePublication(publication: PublicationResponse): void {
    this.confirmationService.confirm({
      message: `确定要删除发布配置 "${publication.topic}" 吗？`,
      header: '确认删除',
      icon: 'pi pi-exclamation-triangle',
      accept: () => {
        this.deletePublication(publication.id);
      }
    });
  }

  /**
   * 删除发布配置
   */
  deletePublication(id: number): void {
    this.mqttService.deletePublication(id)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: () => {
          this.messageService.add({
            severity: 'success',
            summary: '删除成功',
            detail: '发布配置已删除'
          });
          this.loadPublications();
        },
        error: (error) => {
          this.messageService.add({
            severity: 'error',
            summary: '删除失败',
            detail: error.message || '无法删除发布配置'
          });
        }
      });
  }

  /**
   * 发布配置保存回调
   */
  onPublicationSave(publication: PublicationCreateRequest | PublicationUpdateRequest): void {
    this.publicationDialogVisible = false;
    
    if (this.selectedPublication) {
      // 更新现有配置
      const updateRequest = publication as PublicationUpdateRequest;
      this.mqttService.updatePublication(this.selectedPublication.id, updateRequest)
        .pipe(takeUntil(this.destroy$))
        .subscribe({
          next: () => {
            this.messageService.add({
              severity: 'success',
              summary: '更新成功',
              detail: '发布配置已更新'
            });
            this.loadPublications();
          },
          error: (error) => {
            this.messageService.add({
              severity: 'error',
              summary: '更新失败',
              detail: error.message || '无法更新发布配置'
            });
          }
        });
    } else {
      // 创建新配置
      this.mqttService.createPublication(publication as PublicationCreateRequest)
        .pipe(takeUntil(this.destroy$))
        .subscribe({
          next: () => {
            this.messageService.add({
              severity: 'success',
              summary: '创建成功',
              detail: '发布配置已创建'
            });
            this.loadPublications();
          },
          error: (error) => {
            this.messageService.add({
              severity: 'error',
              summary: '创建失败',
              detail: error.message || '无法创建发布配置'
            });
          }
        });
    }
  }

  // ==================== 订阅配置相关方法 ====================

  /**
   * 加载订阅配置列表
   */
  loadSubscriptions(): void {
    this.loadingSubscriptions = true;
    const pagination: PaginationRequest = {
      page: Math.floor(this.subscriptionFirst / 10) + 1,
      pageSize: 10
    };
    const filter: StatusFilterRequest = {
      enabled: this.subscriptionEnabledFilter
    };
    
    this.mqttService.getSubscriptions(pagination, filter)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (response) => {
          this.subscriptions = response.subscriptions;
          this.subscriptionTotal = response.pagination.total;
          this.filterSubscriptions();
          this.loadingSubscriptions = false;
        },
        error: (error) => {
          this.loadingSubscriptions = false;
          this.messageService.add({
            severity: 'error',
            summary: '加载失败',
            detail: error.message || '无法加载订阅配置列表'
          });
        }
      });
  }

  /**
   * 订阅配置分页变化
   */
  onSubscriptionPageChange(event: any): void {
    this.subscriptionFirst = event.first;
    this.loadSubscriptions();
  }

  /**
   * 过滤订阅配置
   */
  filterSubscriptions(): void {
    this.filteredSubscriptions = this.subscriptions.filter(sub => {
      const matchesTopic = !this.subscriptionFilter || 
        sub.topic.toLowerCase().includes(this.subscriptionFilter.toLowerCase());
      const matchesStatus = this.subscriptionEnabledFilter === undefined || 
        sub.enabled === this.subscriptionEnabledFilter;
      
      return matchesTopic && matchesStatus;
    });
  }

  /**
   * 切换订阅配置状态
   */
  toggleSubscriptionStatus(subscription: SubscriptionResponse): void {
    const updateRequest: SubscriptionUpdateRequest = {
      topic: subscription.topic,
      qos: subscription.qos,
      enabled: subscription.enabled,
      subscriberType: subscription.subscriberType,
      subscriberConfig: subscription.subscriberConfig
    };
    
    this.mqttService.updateSubscription(subscription.id, updateRequest)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: () => {
          this.messageService.add({
            severity: 'success',
            summary: '状态更新',
            detail: `订阅配置 ${subscription.topic} 状态已更新`
          });
        },
        error: (error) => {
          // 恢复原状态
          subscription.enabled = !subscription.enabled;
          this.messageService.add({
            severity: 'error',
            summary: '状态更新失败',
            detail: error.message || '无法更新订阅配置状态'
          });
        }
      });
  }

  // ==================== 订阅配置编辑相关方法 ====================

  /**
   * 初始化订阅配置编辑
   */
  onSubscriptionEditInit(subscription: SubscriptionResponse): void {
    this.clonedSubscriptions[subscription.id] = { ...subscription };
  }

  /**
   * 保存订阅配置编辑
   */
  onSubscriptionEditSave(subscription: SubscriptionResponse): void {
    if (subscription.topic) {
      const updateRequest: SubscriptionUpdateRequest = {
        topic: subscription.topic,
        qos: subscription.qos,
        enabled: subscription.enabled,
        subscriberType: subscription.subscriberType,
        subscriberConfig: subscription.subscriberConfig
      };

      this.mqttService.updateSubscription(subscription.id, updateRequest)
        .pipe(takeUntil(this.destroy$))
        .subscribe({
          next: () => {
            delete this.clonedSubscriptions[subscription.id];
            this.messageService.add({
              severity: 'success',
              summary: '保存成功',
              detail: '订阅配置已更新'
            });
            this.loadSubscriptions();
          },
          error: (error) => {
            this.messageService.add({
              severity: 'error',
              summary: '保存失败',
              detail: error.message || '订阅配置更新失败'
            });
          }
        });
    } else {
      this.messageService.add({
        severity: 'error',
        summary: '验证失败',
        detail: '请检查输入的配置信息'
      });
    }
  }

  /**
   * 取消订阅配置编辑
   */
  onSubscriptionEditCancel(subscription: SubscriptionResponse, index: number): void {
    this.subscriptions[index] = this.clonedSubscriptions[subscription.id];
    delete this.clonedSubscriptions[subscription.id];
  }

  /**
   * 显示创建订阅配置对话框
   */
  showCreateSubscriptionDialog(): void {
    this.selectedSubscription = null;
    this.subscriptionDialogVisible = true;
  }

  /**
   * 编辑订阅配置
   */
  editSubscription(subscription: SubscriptionResponse): void {
    this.selectedSubscription = { ...subscription };
    this.subscriptionDialogVisible = true;
  }

  /**
   * 确认删除订阅配置
   */
  confirmDeleteSubscription(subscription: SubscriptionResponse): void {
    this.confirmationService.confirm({
      message: `确定要删除订阅配置 "${subscription.topic}" 吗？`,
      header: '确认删除',
      icon: 'pi pi-exclamation-triangle',
      accept: () => {
        this.deleteSubscription(subscription.id);
      }
    });
  }

  /**
   * 删除订阅配置
   */
  deleteSubscription(id: number): void {
    this.mqttService.deleteSubscription(id)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: () => {
          this.messageService.add({
            severity: 'success',
            summary: '删除成功',
            detail: '订阅配置已删除'
          });
          this.loadSubscriptions();
        },
        error: (error) => {
          this.messageService.add({
            severity: 'error',
            summary: '删除失败',
            detail: error.message || '无法删除订阅配置'
          });
        }
      });
  }

  /**
   * 订阅配置保存回调
   */
  onSubscriptionSave(subscription: SubscriptionCreateRequest | SubscriptionUpdateRequest): void {
    this.subscriptionDialogVisible = false;
    
    if (this.selectedSubscription) {
      // 更新现有配置
      const updateRequest = subscription as SubscriptionUpdateRequest;
      this.mqttService.updateSubscription(this.selectedSubscription.id, updateRequest)
        .pipe(takeUntil(this.destroy$))
        .subscribe({
          next: () => {
            this.messageService.add({
              severity: 'success',
              summary: '更新成功',
              detail: '订阅配置已更新'
            });
            this.loadSubscriptions();
          },
          error: (error) => {
            this.messageService.add({
              severity: 'error',
              summary: '更新失败',
              detail: error.message || '无法更新订阅配置'
            });
          }
        });
    } else {
      // 创建新配置
      this.mqttService.createSubscription(subscription as SubscriptionCreateRequest)
        .pipe(takeUntil(this.destroy$))
        .subscribe({
          next: () => {
            this.messageService.add({
              severity: 'success',
              summary: '创建成功',
              detail: '订阅配置已创建'
            });
            this.loadSubscriptions();
          },
          error: (error) => {
            this.messageService.add({
              severity: 'error',
              summary: '创建失败',
              detail: error.message || '无法创建订阅配置'
            });
          }
        });
    }
  }

  // ==================== 辅助方法 ====================

  /**
   * 获取表单验证错误消息
   */
  getErrorMessage(control: AbstractControl | null, fieldName: string): string {
    if (!control || !control.errors) return '';
    
    const errors = control.errors;
    
    if (errors['required']) {
      return `${this.getFieldLabel(fieldName)}是必填项`;
    }
    
    if (errors['pattern']) {
      if (fieldName === 'brokerUrl') {
        return '请输入有效的URL地址';
      }
      return `${this.getFieldLabel(fieldName)}格式不正确`;
    }
    
    if (errors['min']) {
      return `${this.getFieldLabel(fieldName)}不能小于${errors['min'].min}`;
    }
    
    if (errors['max']) {
      return `${this.getFieldLabel(fieldName)}不能大于${errors['max'].max}`;
    }
    
    if (errors['maxlength']) {
      return `${this.getFieldLabel(fieldName)}长度不能超过${errors['maxlength'].requiredLength}个字符`;
    }
    
    return '输入不正确';
  }

  /**
   * 获取字段标签
   */
  private getFieldLabel(fieldName: string): string {
    const labels: { [key: string]: string } = {
      brokerUrl: 'Broker地址',
      brokerPort: '端口',
      clientId: '客户端ID',
      username: '用户名',
      password: '密码',
      keepAlive: '心跳间隔'
    };
    
    return labels[fieldName] || fieldName;
  }

  /**
   * 获取发布器名称（从publisherConfig中获取description）
   * publisherConfig可能是JSON字符串或对象，需要兼容处理
   */
  getPublisherName(publication: PublicationResponse): string {
    try {
      const config = publication.publisherConfig;
      if (config) {
        if (typeof config === 'string') {
          const parsed = JSON.parse(config);
          if (parsed.description) {
            return parsed.description;
          }
        } else if (typeof config === 'object' && config.description) {
          return config.description;
        }
      }
    } catch (e) {
      logger.warn('解析publisherConfig失败:', e);
    }
    return this.getPublisherTypeLabel(publication.publisherType);
  }

  /**
   * 获取订阅器名称（从subscriberConfig中获取description）
   * subscriberConfig可能是JSON字符串或对象，需要兼容处理
   */
  getSubscriptionName(subscription: SubscriptionResponse): string {
    try {
      const config = subscription.subscriberConfig;
      if (config) {
        if (typeof config === 'string') {
          const parsed = JSON.parse(config);
          if (parsed.description) {
            return parsed.description;
          }
        } else if (typeof config === 'object' && config.description) {
          return config.description;
        }
      }
    } catch (e) {
      logger.warn('解析subscriberConfig失败:', e);
    }
    return this.getHandlerTypeLabel(subscription.subscriberType);
  }

  /**
   * 获取发布器类型标签
   */
  getPublisherTypeLabel(type: string): string {
    const option = this.publisherTypeOptions.find(opt => opt.value === type);
    return option ? option.label : type;
  }

  /**
   * 获取处理器类型标签
   */
  getHandlerTypeLabel(type: string): string {
    const option = this.subscriberTypeOptions.find(opt => opt.value === type);
    return option ? option.label : type;
  }

  /**
   * 获取QoS等级的中文描述
   */
  getQosTooltip(qos: number): string {
    const option = this.qosOptions.find(opt => opt.value === qos);
    return option ? option.label : `QoS ${qos}`;
  }

  /**
   * 格式化配置为JSON字符串（美化显示）
   */
  formatConfig(config: any): string {
    if (!config) return '';
    let parsed = config;
    if (typeof config === 'string') {
      try {
        parsed = JSON.parse(config);
      } catch {
        return config;
      }
    }
    if (typeof parsed === 'object' && parsed !== null) {
      for (const key of Object.keys(parsed)) {
        if (typeof parsed[key] === 'string') {
          try {
            parsed[key] = JSON.parse(parsed[key]);
          } catch {
          }
        }
      }
    }
    return JSON.stringify(parsed, null, 2);
  }

  /**
   * 显示发布详情对话框
   */
  showPublicationDetails(publication: PublicationResponse): void {
    this.selectedPublicationDetail = publication;
    this.publicationDetailDialogVisible = true;
  }

  /**
   * 显示订阅详情对话框
   */
  showSubscriptionDetails(subscription: SubscriptionResponse): void {
    this.selectedSubscriptionDetail = subscription;
    this.subscriptionDetailDialogVisible = true;
  }
}