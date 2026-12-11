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
  PublicationResponse, 
  PublicationCreateRequest, 
  PublicationUpdateRequest,
  PublisherType,
  QoSLevel
} from '@features/settings/models';

@Component({
  selector: 'app-publication-dialog',
  templateUrl: './publication-dialog.component.html',
  styleUrls: ['./publication-dialog.component.scss'],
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
export class PublicationDialogComponent implements OnInit {
  // 对话框可见性
  @Input() visible: boolean = false;
  
  // 要编辑的发布配置
  @Input() publication: PublicationResponse | null = null;
  
  // 保存事件
  @Output() visibleChange = new EventEmitter<boolean>();
  @Output() save = new EventEmitter<PublicationCreateRequest | PublicationUpdateRequest>();
  
  // 发布配置表单
  publicationForm: FormGroup;
  
  // 对话框标题
  dialogTitle: string = '新增发布配置';
  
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

  constructor(private fb: FormBuilder) {
    // 初始化发布配置表单
    this.publicationForm = this.fb.group({
      scope: ['default', Validators.required],
      topic: ['', [Validators.required]],
      qos: [QoSLevel.AT_LEAST_ONCE, Validators.required],
      retained: [false],
      enabled: [true],
      publisherType: [PublisherType.CUSTOM, Validators.required],
      publisherConfig: ['']
    });
  }

  ngOnInit(): void {
    if (this.publication) {
      this.dialogTitle = '编辑发布配置';
      
      // 编辑模式下禁用scope字段
      this.publicationForm.get('scope')?.disable();
      
      this.publicationForm.patchValue({
        scope: this.publication.scope,
        topic: this.publication.topic,
        qos: this.publication.qos,
        retained: this.publication.retained,
        enabled: this.publication.enabled,
        publisherType: this.publication.publisherType,
        publisherConfig: this.publication.publisherConfig
      });
    } else {
      this.dialogTitle = '新增发布配置';
      // 新增模式下确保scope字段可用
      this.publicationForm.get('scope')?.enable();
    }
  }

  /**
   * 保存发布配置
   */
  onSave(): void {
    if (this.publicationForm.invalid) {
      // 标记所有表单控件为已触摸，以显示验证错误
      this.markFormGroupTouched(this.publicationForm);
      return;
    }

    const formValue = this.publicationForm.value;
    
    if (this.publication) {
      // 更新现有配置
      const updateRequest: PublicationUpdateRequest = {
        topic: formValue.topic,
        qos: formValue.qos,
        retained: formValue.retained,
        enabled: formValue.enabled,
        publisherType: formValue.publisherType,
        publisherConfig: formValue.publisherConfig
      };
      this.save.emit(updateRequest);
    } else {
      // 创建新配置
      const createRequest: PublicationCreateRequest = {
        scope: formValue.scope,
        topic: formValue.topic,
        qos: formValue.qos,
        retained: formValue.retained,
        enabled: formValue.enabled,
        publisherType: formValue.publisherType,
        publisherConfig: formValue.publisherConfig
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
      retained: '保留消息',
      enabled: '启用状态',
      publisherType: '发布器类型',
      publisherConfig: '发布器配置'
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