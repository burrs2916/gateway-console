import { Component, OnInit, Input, Output, EventEmitter } from '@angular/core';
import { FormBuilder, FormGroup, Validators, AbstractControl, ReactiveFormsModule } from '@angular/forms';
import { CommonModule } from '@angular/common';

// 导入PrimeNG组件
import { DialogModule } from 'primeng/dialog';
import { InputTextModule } from 'primeng/inputtext';
import { DropdownModule } from 'primeng/dropdown';
import { SelectModule } from 'primeng/select';
import { CheckboxModule } from 'primeng/checkbox';
import { TextareaModule } from 'primeng/textarea';
import { ButtonModule } from 'primeng/button';
import { FloatLabelModule } from 'primeng/floatlabel';
import { ToggleSwitchModule } from 'primeng/toggleswitch';
import { IconFieldModule } from 'primeng/iconfield';
import { InputIconModule } from 'primeng/inputicon';

// 导入MQTT相关模型
import { 
  SubscriptionResponse, 
  SubscriptionCreateRequest, 
  SubscriptionUpdateRequest,
  HandlerType,
  QoSLevel
} from '@features/settings/models';

@Component({
  selector: 'app-subscription-dialog',
  templateUrl: './subscription-dialog.component.html',
  styleUrls: ['./subscription-dialog.component.scss'],
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    DialogModule,
    InputTextModule,
    DropdownModule,
    SelectModule,
    CheckboxModule,
    TextareaModule,
    ButtonModule,
    FloatLabelModule,
    ToggleSwitchModule,
    IconFieldModule,
    InputIconModule
  ]
})
export class SubscriptionDialogComponent implements OnInit {
  // 对话框可见性
  @Input() visible: boolean = false;
  
  // 要编辑的订阅配置
  @Input() subscription: SubscriptionResponse | null = null;
  
  // 保存事件
  @Output() visibleChange = new EventEmitter<boolean>();
  @Output() save = new EventEmitter<SubscriptionCreateRequest | SubscriptionUpdateRequest>();
  
  // 订阅配置表单
  subscriptionForm: FormGroup;
  
  // 对话框标题
  dialogTitle: string = '新增订阅配置';
  
  // QoS选项
  qosOptions = [
    { label: '0 - 最多一次', value: QoSLevel.AT_MOST_ONCE },
    { label: '1 - 至少一次', value: QoSLevel.AT_LEAST_ONCE },
    { label: '2 - 恰好一次', value: QoSLevel.EXACTLY_ONCE }
  ];
  
  // 订阅者类型选项
  subscriberTypeOptions = [
    { label: '心跳命令处理器', value: HandlerType.HEARTBEAT_COMMAND },
    { label: '系统命令处理器', value: HandlerType.SYSTEM_COMMAND },
    { label: '配置更新处理器', value: HandlerType.CONFIG_UPDATE },
    { label: '健康检查处理器', value: HandlerType.HEALTH_CHECK },
    { label: '自定义处理器', value: HandlerType.CUSTOM }
  ];

  constructor(private fb: FormBuilder) {
    // 初始化订阅配置表单
    this.subscriptionForm = this.fb.group({
      scope: ['default', Validators.required],
      topic: ['', [Validators.required]],
      qos: [QoSLevel.AT_LEAST_ONCE, Validators.required],
      enabled: [true],
      subscriberType: [HandlerType.CUSTOM, Validators.required],
      subscriberConfig: ['']
    });
  }

  ngOnInit(): void {
    if (this.subscription) {
      this.dialogTitle = '编辑订阅配置';
      
      // 编辑模式下禁用scope字段
      this.subscriptionForm.get('scope')?.disable();
      
      this.subscriptionForm.patchValue({
        scope: this.subscription.scope,
        topic: this.subscription.topic,
        qos: this.subscription.qos,
        enabled: this.subscription.enabled,
        subscriberType: this.subscription.subscriberType,
        subscriberConfig: this.subscription.subscriberConfig
      });
    } else {
      this.dialogTitle = '新增订阅配置';
      // 新增模式下确保scope字段可用
      this.subscriptionForm.get('scope')?.enable();
    }
  }

  /**
   * 保存订阅配置
   */
  onSave(): void {
    if (this.subscriptionForm.invalid) {
      // 标记所有表单控件为已触摸，以显示验证错误
      this.markFormGroupTouched(this.subscriptionForm);
      return;
    }

    const formValue = this.subscriptionForm.value;
    
    if (this.subscription) {
      // 更新现有配置
      const updateRequest: SubscriptionUpdateRequest = {
        topic: formValue.topic,
        qos: formValue.qos,
        enabled: formValue.enabled,
        subscriberType: formValue.subscriberType,
        subscriberConfig: formValue.subscriberConfig
      };
      this.save.emit(updateRequest);
    } else {
      // 创建新配置
      const createRequest: SubscriptionCreateRequest = {
        scope: formValue.scope,
        topic: formValue.topic,
        qos: formValue.qos,
        enabled: formValue.enabled,
        subscriberType: formValue.subscriberType,
        subscriberConfig: formValue.subscriberConfig
      };
      this.save.emit(createRequest);
    }
  }

  /**
   * 取消操作
   */
  onCancel(): void {
    this.visibleChange.emit(false);
  }

  /**
   * 获取表单验证错误消息
   */
  getErrorMessage(control: AbstractControl | null, fieldName: string): string {
    if (!control || !control.errors) return '';
    
    const errors = control.errors;
    
    if (errors['required']) {
      return `${this.getFieldLabel(fieldName)}是必填项`;
    }
    
    return '输入不正确';
  }

  /**
   * 获取字段标签
   */
  private getFieldLabel(fieldName: string): string {
    const labels: { [key: string]: string } = {
      scope: '作用域',
      topic: '主题',
      qos: 'QoS级别',
      enabled: '启用状态',
      subscriberType: '订阅者类型',
      subscriberConfig: '订阅者配置'
    };
    
    return labels[fieldName] || fieldName;
  }

  /**
   * 标记表单组中的所有控件为已触摸
   */
  private markFormGroupTouched(formGroup: FormGroup): void {
    Object.keys(formGroup.controls).forEach(key => {
      formGroup.controls[key].markAsTouched();
    });
  }
}