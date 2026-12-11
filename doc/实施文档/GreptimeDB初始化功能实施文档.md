# GreptimeDB 初始化功能实施文档

## 一、概述

本文档描述了 GreptimeDB 初始化功能的实施步骤。**核心逻辑**：检查 GreptimeDB 成功且未运行时，自动执行初始化，无需用户手动操作。

## 二、实施优先级

| 优先级 | 阶段 | 说明 |
|--------|------|------|
| P0 | 后端验证 | 确认后端 API 已正确实现 |
| P1 | 前端服务 | 添加前端 API 调用方法 |
| P2 | 组件逻辑 | 实现初始化流程和状态管理 |
| P3 | UI 更新 | 更新界面显示和交互 |

## 三、实施步骤

### 步骤 1：验证后端 API（P0）

**目标**：确认后端 GreptimeDB 初始化 API 已正确实现

**目录**：`/Users/liwenchao/rustpro/edge-conductor`

**文件**：
- `api/src/handlers/http/system/greptimedb.rs`
- `api/src/routes/http/system/mod.rs`

**验证内容**：
1. 确认 `handle_greptimedb_init` 处理函数已实现
2. 确认路由 `/greptimedb/init` 已配置
3. 确认 GreptimeDBService 的 `init()` 方法已实现

**验证方法**：
```bash
# 启动后端服务
cd /Users/liwenchao/rustpro/edge-conductor
cargo run

# 测试 API
curl -X POST http://localhost:8080/api/system/greptimedb/init
```

**预期结果**：
```json
{
  "success": true/false,
  "message": "GreptimeDB 初始化成功",
  "provision_id": "uuid-string"
}
```

---

### 步骤 2：添加前端 API 方法（P1）

**目标**：在 ProvisionService 中添加初始化 GreptimeDB 的方法

**目录**：`/Users/liwenchao/rustpro/gateway-console/src/app/features/provision/services`

**文件**：`provision.service.ts`

**实施内容**：

在 `ProvisionService` 类中添加 `initGreptimeDB()` 方法：

```typescript
/**
 * 初始化 GreptimeDB
 * 
 * 调用后端 API 初始化 GreptimeDB 服务。
 * 
 * @returns Promise<InitResponse> 初始化结果，包含 success、message 和 provision_id
 * 
 * @throws Error 当 HTTP 请求失败时抛出异常
 */
async initGreptimeDB(): Promise<any> {
  const gatewayUrl = environment.api.gatewayUrl;
  
  try {
    const response = await firstValueFrom(
      this.http.post(`${gatewayUrl}/api/system/greptimedb/init`, {})
    );
    
    return response;
  } catch (error) {
    this.errorHandler.handleError(error);
    throw error;
  }
}
```

**位置**：在 `checkGreptimeDB()` 方法之后添加

---

### 步骤 3：实现自动初始化逻辑（P2）

**目标**：在检查成功后自动执行初始化，无需用户手动操作

**目录**：`/Users/liwenchao/rustpro/gateway-console/src/app/features/provision/pages/provision`

**文件**：`provision.component.ts`

**实施内容**：

修改 `checkGreptimeDB()` 方法，在检查成功且未运行时自动执行初始化：

```typescript
async checkGreptimeDB(): Promise<void> {
  try {
    this.updateNodeStatus(this.greptimedbNode, 'checking');
    this.greptimedbNode.message = '检查中...';
    
    const result = await this.provisionService.checkGreptimeDB();
    this.greptimedbCheckResult = result;
    
    if (result.success) {
      if (result.is_running) {
        // 已运行，直接更新状态
        this.updateNodeStatus(this.greptimedbNode, 'running');
        this.greptimedbNode.message = result.message;
      } else {
        // 未运行，自动执行初始化
        this.updateNodeStatus(this.greptimedbNode, 'success');
        this.greptimedbNode.message = result.message;
        
        // 自动执行初始化
        await this.initGreptimeDB();
      }
    } else {
      // 检查失败
      this.updateNodeStatus(this.greptimedbNode, 'error');
      this.greptimedbNode.message = result.message;
    }
    
    // 更新父节点状态
    this.updateParentNodesStatus(this.greptimedbNode);
    
  } catch (error) {
    console.error('检查 GreptimeDB 失败:', error);
    this.updateNodeStatus(this.greptimedbNode, 'error');
    this.greptimedbNode.message = '检查失败，请重试';
    this.updateParentNodesStatus(this.greptimedbNode);
  }
}
```

**位置**：替换现有的 `checkGreptimeDB()` 方法

---

### 步骤 4：实现初始化逻辑（P2）

**目标**：在组件中实现初始化 GreptimeDB 的逻辑

**目录**：`/Users/liwenchao/rustpro/gateway-console/src/app/features/provision/pages/provision`

**文件**：`provision.component.ts`

**实施内容**：

1. **添加状态变量**：

```typescript
isInitializingGreptimeDB: boolean = false;
```

2. **添加初始化方法**：

```typescript
async initGreptimeDB(): Promise<void> {
  this.isInitializingGreptimeDB = true;
  
  try {
    // 更新状态为初始化中
    this.updateNodeStatus(this.greptimedbNode, 'initializing');
    this.greptimedbNode.message = '正在初始化 GreptimeDB...';
    this.updateParentNodesStatus(this.greptimedbNode);
    
    const result = await this.provisionService.initGreptimeDB();
    
    if (result.success) {
      // 初始化成功，更新状态为运行中
      this.updateNodeStatus(this.greptimedbNode, 'running');
      this.greptimedbNode.message = result.message;
    } else {
      // 初始化失败，更新状态为错误
      this.updateNodeStatus(this.greptimedbNode, 'error');
      this.greptimedbNode.message = result.message;
    }
  } catch (error) {
    console.error('初始化 GreptimeDB 失败:', error);
    this.updateNodeStatus(this.greptimedbNode, 'error');
    this.greptimedbNode.message = '初始化失败，请重试';
  } finally {
    // 更新父节点状态
    this.updateParentNodesStatus(this.greptimedbNode);
    this.isInitializingGreptimeDB = false;
  }
}
```

**位置**：在 `checkGreptimeDB()` 方法之后添加

---

### 步骤 5：更新状态管理逻辑（P2）

**目标**：确保初始化后正确更新节点和父节点状态

**目录**：`/Users/liwenchao/rustpro/gateway-console/src/app/features/provision/pages/provision`

**文件**：`provision.component.ts`

**实施内容**：

修改 `updateParentNodesStatus()` 方法，确保初始化成功后父节点状态正确：

```typescript
updateParentNodesStatus(node: OrganizationNode): void {
  let currentNode = node;
  
  while (currentNode.parent) {
    const parent = currentNode.parent;
    const allChildrenChecked = parent.children?.every(
      child => child.status === 'running' || child.status === 'success'
    );
    
    if (allChildrenChecked) {
      parent.status = 'running';
      parent.message = '所有组件正常运行';
    } else if (parent.children?.some(child => child.status === 'error')) {
      parent.status = 'error';
      parent.message = '部分组件存在错误';
    } else if (parent.children?.some(child => child.status === 'initializing')) {
      parent.status = 'initializing';
      parent.message = '正在初始化组件';
    }
    
    currentNode = parent;
  }
}
```

**位置**：更新现有的 `updateParentNodesStatus()` 方法

---

### 步骤 6：添加初始化状态样式（P3）

**目标**：为初始化状态添加样式

**目录**：`/Users/liwenchao/rustpro/gateway-console/src/app/features/provision/pages/provision`

**文件**：`provision.component.scss`

**实施内容**：

添加初始化状态样式：

```scss
// 初始化状态样式
.status-initializing {
  .status-bar {
    background: linear-gradient(90deg, #667eea 0%, #764ba2 100%);
    animation: pulse 2s infinite;
  }
  
  .node-content {
    border-left: 3px solid #667eea;
  }
}

@keyframes pulse {
  0%, 100% {
    opacity: 1;
  }
  50% {
    opacity: 0.6;
  }
}
```

**位置**：在文件末尾添加

---

### 步骤 7：更新节点状态枚举（P2）

**目标**：在节点类型定义中添加初始化状态

**目录**：`/Users/liwenchao/rustpro/gateway-console/src/app/features/provision/models`

**文件**：`provision.model.ts`（或相关模型文件）

**实施内容**：

在状态类型定义中添加 `initializing` 状态：

```typescript
export type NodeStatus = 'pending' | 'checking' | 'success' | 'error' | 'running' | 'initializing';
```

**位置**：更新现有的 NodeStatus 类型定义

---

### 步骤 8：测试和验证（P3）

**目标**：测试整个初始化流程

**测试场景**：

1. **正常流程（自动初始化）**：
   - 检查 GreptimeDB → 成功且未运行
   - 自动执行初始化
   - 验证初始化成功
   - 验证节点状态更新为 `running`
   - 验证父节点状态更新

2. **已运行场景**：
   - 检查 GreptimeDB → 成功且已运行
   - 验证节点状态直接更新为 `running`
   - 验证不执行初始化

3. **错误流程**：
   - 检查 GreptimeDB → 成功但初始化失败
   - 验证错误消息显示
   - 验证节点状态更新为 `error`
   - 验证父节点状态更新

4. **边界情况**：
   - 初始化过程中切换页面
   - 网络错误处理
   - 重复检查行为

**验证方法**：
```bash
# 启动前端
cd /Users/liwenchao/rustpro/gateway-console
npm start

# 打开浏览器访问
http://localhost:4200/provision
```

---

## 四、依赖关系

```
步骤 1（后端验证）
    ↓
步骤 2（前端 API 方法）
    ↓
步骤 3（添加按钮）
    ↓
步骤 4（实现逻辑）
    ↓
步骤 5（更新状态管理）
    ↓
步骤 6（添加样式）
    ↓
步骤 7（更新类型定义）
    ↓
步骤 8（测试验证）
```

## 五、注意事项

1. **错误处理**：确保所有 API 调用都有适当的错误处理
2. **状态一致性**：确保节点状态和父节点状态保持一致
3. **用户体验**：初始化过程中显示加载状态，防止重复点击
4. **日志记录**：添加适当的 console.log 用于调试
5. **类型安全**：确保所有类型定义正确

## 六、预计时间

| 步骤 | 预计时间 |
|------|----------|
| 步骤 1：验证后端 API | 15 分钟 |
| 步骤 2：添加前端 API 方法 | 10 分钟 |
| 步骤 3：实现自动初始化逻辑 | 30 分钟 |
| 步骤 4：实现初始化逻辑 | 25 分钟 |
| 步骤 5：更新状态管理 | 20 分钟 |
| 步骤 6：添加样式 | 10 分钟 |
| 步骤 7：更新类型定义 | 5 分钟 |
| 步骤 8：测试和验证 | 25 分钟 |
| **总计** | **140 分钟（约 2.5 小时）** |

## 七、完成标准

- [ ] 后端 API 返回正确的响应格式
- [ ] 前端可以成功调用初始化 API
- [ ] 检查成功且未运行时自动执行初始化
- [ ] 检查成功且已运行时不执行初始化
- [ ] 初始化成功后节点状态更新为 `running`
- [ ] 初始化失败后节点状态更新为 `error`
- [ ] 父节点状态正确反映子节点状态
- [ ] UI 显示正确的状态和消息
- [ ] 所有测试场景通过
