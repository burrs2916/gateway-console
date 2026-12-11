# 前端 WebSocket 实施文档

## 📋 概述

本文档详细说明了前端 WebSocket 功能的实施步骤，包括优先级、目录结构和具体文件操作。

---

## 🎯 实施优先级

### **优先级 1：核心基础设施（必须）**
1. 创建 Provisioning 特定模型
2. 扩展 ProvisionService
3. 更新 Provision 组件

### **优先级 2：优化和增强（可选）**
1. 添加错误处理
2. 添加重连逻辑优化
3. 添加单元测试

---

## 📁 目录结构

```
gateway-console/src/app/
├── core/
│   └── websocket/                    # ✅ 已完成
│       ├── websocket.service.ts
│       └── models/
│           ├── websocket-state.enum.ts
│           └── websocket-message.model.ts
└── features/
    └── provision/                  # 📝 待实施
        ├── models/
        │   ├── provision-step.enum.ts      # 新建
        │   ├── provision-status.enum.ts    # 新建
        │   ├── provision-event.model.ts    # 新建
        │   └── index.ts                  # 修改
        └── services/
            └── provision.service.ts        # 修改
```

---

## 🚀 实施步骤

### **步骤 1：创建 Provisioning 特定模型**

#### 1.1 创建 ProvisionStep 枚举
**文件**: `features/provision/models/provision-step.enum.ts`

```typescript
export enum ProvisionStep {
  CHECK_GREPTIMEDB = 'check_greptimedb',
  CHECK_SQLITE = 'check_sqlite',
  CHECK_MQTT = 'check_mqtt',
  CHECK_COMPONENTS = 'check_components',
  INIT_GREPTIMEDB = 'init_greptimedb',
  INIT_SQLITE = 'init_sqlite',
  INIT_MQTT = 'init_mqtt',
  INIT_COMPONENTS = 'init_components',
  DONE = 'done'
}
```

#### 1.2 创建 ProvisionStatus 枚举
**文件**: `features/provision/models/provision-status.enum.ts`

```typescript
export enum ProvisionStatus {
  NOT_STARTED = 'not_started',
  IN_PROGRESS = 'in_progress',
  SUCCESS = 'success',
  FAILED = 'failed',
  CANCELLED = 'cancelled'
}
```

#### 1.3 创建 ProvisionEvent 模型
**文件**: `features/provision/models/provision-event.model.ts`

```typescript
import { ProvisionStep } from './provision-step.enum';

export interface ProvisionEvent {
  event_type: string;
  timestamp?: string;
}

export interface StepStartedEvent extends ProvisionEvent {
  event_type: 'step_started';
  step: ProvisionStep;
}

export interface StepSuccessEvent extends ProvisionEvent {
  event_type: 'step_success';
  step: ProvisionStep;
  message?: string;
}

export interface StepFailedEvent extends ProvisionEvent {
  event_type: 'step_failed';
  step: ProvisionStep;
  error: string;
}

export interface ProgressEvent extends ProvisionEvent {
  event_type: 'progress';
  current_step: ProvisionStep;
  total_steps: number;
  progress: number;
}

export interface CompletedEvent extends ProvisionEvent {
  event_type: 'completed';
  duration_ms: number;
}

export interface FailedEvent extends ProvisionEvent {
  event_type: 'failed';
  error: string;
  failed_step?: ProvisionStep;
}

export type ProvisionEventType = 
  | StepStartedEvent 
  | StepSuccessEvent 
  | StepFailedEvent 
  | ProgressEvent 
  | CompletedEvent 
  | FailedEvent;
```

#### 1.4 更新 models/index.ts
**文件**: `features/provision/models/index.ts`

```typescript
export * from './provision.model';
export * from './provision-step.enum';
export * from './provision-status.enum';
export * from './provision-event.model';
```

---

### **步骤 2：扩展 ProvisionService**

#### 2.1 添加 WebSocket 相关方法
**文件**: `features/provision/services/provision.service.ts`

**需要添加的导入**:
```typescript
import { WebSocketService } from '@core/websocket';
import { Observable, Subject } from 'rxjs';
import { ProvisionEventType, ProvisionStep, ProvisionStatus } from '../models';
```

**需要添加的属性**:
```typescript
private wsService: WebSocketService;
private provisionEvents$ = new Subject<ProvisionEventType>();
private currentProvisionId: string | null = null;
```

**需要添加的方法**:

##### 2.1.1 检查组件方法
```typescript
async checkGreptimeDB(): Promise<any> {
  const gatewayUrl = environment.api.gatewayUrl;
  return firstValueFrom(
    this.http.post(`${gatewayUrl}/api/system/greptimedb/check`, {})
  );
}

async initGreptimeDB(): Promise<any> {
  const gatewayUrl = environment.api.gatewayUrl;
  return firstValueFrom(
    this.http.post(`${gatewayUrl}/api/system/greptimedb/init`, {})
  );
}

async checkSQLite(): Promise<any> {
  const gatewayUrl = environment.api.gatewayUrl;
  return firstValueFrom(
    this.http.post(`${gatewayUrl}/api/system/sqlite/check`, {})
  );
}

async initSQLite(): Promise<any> {
  const gatewayUrl = environment.api.gatewayUrl;
  return firstValueFrom(
    this.http.post(`${gatewayUrl}/api/system/sqlite/init`, {})
  );
}

async checkMQTT(): Promise<any> {
  const gatewayUrl = environment.api.gatewayUrl;
  return firstValueFrom(
    this.http.post(`${gatewayUrl}/api/system/mqtt/check`, {})
  );
}

async initMQTT(): Promise<any> {
  const gatewayUrl = environment.api.gatewayUrl;
  return firstValueFrom(
    this.http.post(`${gatewayUrl}/api/system/mqtt/init`, {})
  );
}

async checkComponents(): Promise<any> {
  const gatewayUrl = environment.api.gatewayUrl;
  return firstValueFrom(
    this.http.post(`${gatewayUrl}/api/system/components/check`, {})
  );
}

async initComponents(): Promise<any> {
  const gatewayUrl = environment.api.gatewayUrl;
  return firstValueFrom(
    this.http.post(`${gatewayUrl}/api/system/components/init`, {})
  );
}
```

##### 2.1.2 WebSocket 连接方法
```typescript
connectWebSocket(provisionId: string): void {
  this.currentProvisionId = provisionId;
  const path = `/ws/provision/${provisionId}`;
  
  this.wsService.connect(path).subscribe(state => {
    console.log('WebSocket 连接状态:', state);
  });
  
  this.wsService.getMessages().subscribe(message => {
    try {
      const event = message.data as ProvisionEventType;
      this.provisionEvents$.next(event);
    } catch (e) {
      console.error('解析事件失败:', e);
    }
  });
}

disconnectWebSocket(): void {
  this.wsService.disconnect();
  this.currentProvisionId = null;
}

getProvisionEvents(): Observable<ProvisionEventType> {
  return this.provisionEvents$.asObservable();
}
```

---

### **步骤 3：更新 Provision 组件**

#### 3.1 更新组件逻辑
**文件**: `features/provision/pages/provision/provision.component.ts`

**需要添加的导入**:
```typescript
import { ProvisionEventType, ProvisionStep, ProvisionStatus } from '../../models';
import { WebSocketState } from '@core/websocket';
```

**需要添加的属性**:
```typescript
currentStep: ProvisionStep | null = null;
progress: number = 0;
totalSteps: number = 8;
completedSteps: ProvisionStep[] = [];
failedSteps: ProvisionStep[] = [];
status: ProvisionStatus = ProvisionStatus.NOT_STARTED;
errorMessage: string | null = null;
```

**需要添加的方法**:

##### 3.1.1 初始化流程
```typescript
async startProvisioning(): Promise<void> {
  try {
    // 1. 检查 GreptimeDB
    const checkResult = await this.provisionService.checkGreptimeDB();
    if (!checkResult.success) {
      this.errorMessage = 'GreptimeDB 检查失败';
      return;
    }
    
    // 2. 初始化 GreptimeDB
    const initResult = await this.provisionService.initGreptimeDB();
    if (!initResult.success) {
      this.errorMessage = 'GreptimeDB 初始化失败';
      return;
    }
    
    // 3. 连接 WebSocket
    this.provisionService.connectWebSocket(initResult.provision_id);
    
    // 4. 监听事件
    this.provisionService.getProvisionEvents().subscribe(event => {
      this.handleProvisionEvent(event);
    });
    
    // 5. 继续下一个组件...
  } catch (error) {
    console.error('初始化失败:', error);
    this.errorMessage = '初始化过程中发生错误';
  }
}
```

##### 3.1.2 事件处理
```typescript
handleProvisionEvent(event: ProvisionEventType): void {
  switch (event.event_type) {
    case 'step_started':
      this.currentStep = event.step;
      this.status = ProvisionStatus.IN_PROGRESS;
      break;
      
    case 'step_success':
      if (!this.completedSteps.includes(event.step)) {
        this.completedSteps.push(event.step);
      }
      this.updateProgress();
      break;
      
    case 'step_failed':
      if (!this.failedSteps.includes(event.step)) {
        this.failedSteps.push(event.step);
      }
      this.errorMessage = event.error;
      this.status = ProvisionStatus.FAILED;
      break;
      
    case 'progress':
      this.progress = event.progress;
      this.currentStep = event.current_step;
      this.totalSteps = event.total_steps;
      break;
      
    case 'completed':
      this.progress = 100;
      this.status = ProvisionStatus.SUCCESS;
      this.provisionService.disconnectWebSocket();
      break;
      
    case 'failed':
      this.errorMessage = event.error;
      this.status = ProvisionStatus.FAILED;
      this.provisionService.disconnectWebSocket();
      break;
  }
}

updateProgress(): void {
  this.progress = Math.round((this.completedSteps.length / this.totalSteps) * 100);
}
```

#### 3.2 更新组件模板
**文件**: `features/provision/pages/provision/provision.component.html`

```html
<div class="provision-container">
  <div class="progress-section">
    <h2>系统初始化</h2>
    
    <div class="progress-bar">
      <div class="progress-fill" [style.width.%]="progress"></div>
    </div>
    <div class="progress-text">{{ progress }}%</div>
  </div>
  
  <div class="steps-section">
    <div class="step-item" 
         *ngFor="let step of allSteps"
         [class.completed]="completedSteps.includes(step)"
         [class.failed]="failedSteps.includes(step)"
         [class.active]="currentStep === step">
      <div class="step-icon">
        <i *ngIf="completedSteps.includes(step)" class="pi pi-check"></i>
        <i *ngIf="failedSteps.includes(step)" class="pi pi-times"></i>
        <i *ngIf="!completedSteps.includes(step) && !failedSteps.includes(step)" 
           class="pi pi-spinner pi-spin" 
           *ngIf="currentStep === step"></i>
      </div>
      <div class="step-label">{{ getStepLabel(step) }}</div>
    </div>
  </div>
  
  <div class="error-message" *ngIf="errorMessage">
    <i class="pi pi-exclamation-triangle"></i>
    <span>{{ errorMessage }}</span>
  </div>
  
  <div class="status-message" *ngIf="status === ProvisionStatus.SUCCESS">
    <i class="pi pi-check-circle"></i>
    <span>系统初始化完成！</span>
  </div>
</div>
```

---

## 📊 实施检查清单

### **优先级 1：核心基础设施**
- [ ] 创建 `provision-step.enum.ts`
- [ ] 创建 `provision-status.enum.ts`
- [ ] 创建 `provision-event.model.ts`
- [ ] 更新 `models/index.ts`
- [ ] 扩展 `provision.service.ts`
  - [ ] 添加检查方法（checkGreptimeDB, initGreptimeDB 等）
  - [ ] 添加 WebSocket 连接方法
  - [ ] 添加事件监听方法
- [ ] 更新 `provision.component.ts`
  - [ ] 添加初始化流程
  - [ ] 添加事件处理逻辑
- [ ] 更新 `provision.component.html`

### **优先级 2：优化和增强**
- [ ] 添加错误处理和重试逻辑
- [ ] 添加 WebSocket 重连优化
- [ ] 添加单元测试
- [ ] 添加端到端测试

---

## 🔗 相关文件

### **后端 API 文档**
- API 路由: `/Users/liwenchao/rustpro/edge-conductor/api/src/routes/http/system/mod.rs`
- Handler 文件:
  - `greptimedb.rs`
  - `sqlite.rs`
  - `mqtt.rs`
  - `components.rs`

### **前端 WebSocket 基础设施**
- WebSocket 服务: `/Users/liwenchao/rustpro/gateway-console/src/app/core/websocket/websocket.service.ts`
- WebSocket 模型: `/Users/liwenchao/rustpro/gateway-console/src/app/core/websocket/models/`

### **前端 Provision 功能**
- Provision 服务: `/Users/liwenchao/rustpro/gateway-console/src/app/features/provision/services/provision.service.ts`
- Provision 组件: `/Users/liwenchao/rustpro/gateway-console/src/app/features/provision/pages/provision/`

---

## 📝 注意事项

1. **依赖注入**: 确保在 `provision.service.ts` 的构造函数中注入 `WebSocketService`
2. **错误处理**: 所有 HTTP 请求都应该有适当的错误处理
3. **资源清理**: 组件销毁时应该断开 WebSocket 连接
4. **状态管理**: 确保正确处理连接状态和错误状态
5. **用户体验**: 提供清晰的进度反馈和错误提示

---

## 🎯 下一步

完成优先级 1 的所有任务后，系统将具备基本的 WebSocket 功能。可以根据实际使用情况，选择性地实施优先级 2 的优化项。
