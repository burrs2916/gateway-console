import { Component, EventEmitter, Input, Output, OnInit, OnChanges, SimpleChanges, ChangeDetectionStrategy, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ButtonModule } from 'primeng/button';
import { InputNumberModule } from 'primeng/inputnumber';
import { InputTextModule } from 'primeng/inputtext';
import { TagModule } from 'primeng/tag';
import { Device } from '../../models/device.model';
import { DeviceService } from '../../services/device.service';
import { MessageHandlerService } from '@core/handlers/message-handler.service';

@Component({
  selector: 'app-sensor-threshold-editor',
  standalone: true,
  imports: [CommonModule, FormsModule, ButtonModule, InputNumberModule, InputTextModule, TagModule],
  templateUrl: './sensor-threshold-editor.component.html',
  styleUrls: ['./sensor-threshold-editor.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class SensorThresholdEditorComponent implements OnInit, OnChanges {
  @Input() device!: Device;
  @Output() saved = new EventEmitter<Device>();

  minRange: number | null = null;
  maxRange: number | null = null;
  alarmLow: number | null = null;
  alarmHigh: number | null = null;
  calibrationZero: number | null = null;
  sensorAlias: string = '';

  // 0x060f payload fields
  sensorType: number = 0;
  sensorId: number = 0;

  loading: boolean = false;
  saving: boolean = false;
  fetching: boolean = false;

  constructor(
    private deviceService: DeviceService,
    private messageHandler: MessageHandlerService,
    private cdr: ChangeDetectorRef
  ) {}

  ngOnInit(): void {
    this.hydrateFromDevice();
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['device'] && this.device) {
      this.hydrateFromDevice();
    }
  }

  private hydrateFromDevice(): void {
    if (!this.device) {
      return;
    }
    this.minRange = this.device.min_range ?? null;
    this.maxRange = this.device.max_range ?? null;
    this.alarmLow = this.device.alarm_low ?? null;
    this.alarmHigh = this.device.alarm_high ?? null;
    this.calibrationZero = this.device.calibration_zero ?? null;
    // 尝试用 device_type_raw 推导 sensor_type
    this.sensorType = this.device.device_type ?? 0;
    // 设备 id 最后两位 hex 截取作 sensorId 兜底
    const idStr = this.device.device_id || '';
    const tail = idStr.split('-').pop() || '0';
    const parsed = parseInt(tail, 16);
    this.sensorId = Number.isFinite(parsed) ? parsed : 0;
    this.sensorAlias = this.device.product_name || this.device.device_type?.toString() || 'sensor';
  }

  /** 0x060e：主动拉取传感器设置 */
  fetchSettings(): void {
    if (!this.device) {
      return;
    }
    this.fetching = true;
    this.deviceService.fetchSensorSettings(this.device.device_id).subscribe({
      next: (res) => {
        this.fetching = false;
        if (res.code === 0) {
          this.messageHandler.showSuccess('已发送获取传感器设置命令（0x060e）');
        } else {
          this.messageHandler.showError(`命令发送失败: ${res.msg}`);
        }
        this.cdr.markForCheck();
      },
      error: (err) => {
        this.fetching = false;
        this.messageHandler.showError(`网络错误: ${err?.message || err}`);
        this.cdr.markForCheck();
      }
    });
  }

  /** 0x060f：保存当前阈值到设备 */
  save(): void {
    if (!this.device) {
      return;
    }
    if (
      this.minRange === null || this.maxRange === null ||
      this.alarmLow === null || this.alarmHigh === null ||
      this.calibrationZero === null
    ) {
      this.messageHandler.showError('请填写完整阈值信息（量程下/上、报警下/上、校零）');
      return;
    }
    if (this.minRange >= this.maxRange) {
      this.messageHandler.showError('量程下界必须小于量程上界');
      return;
    }
    if (this.alarmLow >= this.alarmHigh) {
      this.messageHandler.showError('报警下界必须小于报警上界');
      return;
    }
    this.saving = true;
    this.deviceService
      .upsertSensor(this.device.device_id, {
        sensor_type: this.sensorType,
        sensor_id: this.sensorId,
        sensor_alias: this.sensorAlias || 'sensor',
        min_range: this.minRange,
        max_range: this.maxRange,
        alarm_low: this.alarmLow,
        alarm_high: this.alarmHigh,
        calibration_zero: this.calibrationZero
      })
      .subscribe({
        next: (res) => {
          this.saving = false;
          if (res.code === 0) {
            this.messageHandler.showSuccess('传感器阈值已下发（0x060f）');
            // 同步更新入参对象，避免父组件需要重拉
            this.device.min_range = this.minRange;
            this.device.max_range = this.maxRange;
            this.device.alarm_low = this.alarmLow;
            this.device.alarm_high = this.alarmHigh;
            this.device.calibration_zero = this.calibrationZero;
            this.saved.emit(this.device);
          } else {
            this.messageHandler.showError(`下发失败: ${res.msg}`);
          }
          this.cdr.markForCheck();
        },
        error: (err) => {
          this.saving = false;
          this.messageHandler.showError(`网络错误: ${err?.message || err}`);
          this.cdr.markForCheck();
        }
      });
  }

  reset(): void {
    this.hydrateFromDevice();
    this.cdr.markForCheck();
  }
}
