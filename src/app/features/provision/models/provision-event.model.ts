import { ProvisionStep } from './provision-step.enum';

/**
 * 初始化事件基础接口
 * 
 * 所有初始化事件的基类，定义了事件的通用属性。
 * 所有具体事件类型都继承此接口。
 */
export interface ProvisionEvent {
  /**
   * 事件类型
   * 
   * 标识事件的具体类型，用于区分不同的事件。
   * 可能的值：
   * - 'step_started': 步骤开始
   * - 'step_success': 步骤成功
   * - 'step_failed': 步骤失败
   * - 'progress': 进度更新
   * - 'completed': 初始化完成
   * - 'failed': 初始化失败
   */
  event_type: string;

  /**
   * 事件时间戳
   * 
   * 事件发生的时间，ISO 8601 格式字符串。
   * 示例：'2026-01-19T10:30:00Z'
   * 
   * 可选字段，某些事件可能不包含时间戳。
   */
  timestamp?: string;
}

/**
 * 步骤开始事件
 * 
 * 当某个初始化步骤开始执行时，后端会推送此事件。
 * 
 * 使用场景：
 * - 后端开始执行某个检查或初始化操作
 * - 通知前端当前正在执行哪个步骤
 * - 更新 UI 显示当前步骤状态
 * 
 * 前端处理：
 * - 更新 currentStep 为 event.step
 * - 将状态设置为 IN_PROGRESS
 * - 在步骤列表中标记该步骤为"进行中"
 * 
 * 示例数据：
 * {
 *   "event_type": "step_started",
 *   "step": "check_greptimedb",
 *   "timestamp": "2026-01-19T10:30:00Z"
 * }
 */
export interface StepStartedEvent extends ProvisionEvent {
  /**
   * 事件类型标识
   */
  event_type: 'step_started';

  /**
   * 开始执行的步骤
   * 
   * 使用 ProvisionStep 枚举值，标识具体是哪个步骤。
   * 例如：ProvisionStep.CHECK_GREPTIMEDB
   */
  step: ProvisionStep;
}

/**
 * 步骤成功事件
 * 
 * 当某个初始化步骤成功完成时，后端会推送此事件。
 * 
 * 使用场景：
 * - 某个检查操作成功
 * - 某个初始化操作成功
 * - 通知前端该步骤已完成
 * 
 * 前端处理：
 * - 将 event.step 添加到 completedSteps 数组
 * - 更新进度条
 * - 在步骤列表中标记该步骤为"已完成"
 * - 显示成功消息（如果有）
 * 
 * 示例数据：
 * {
 *   "event_type": "step_success",
 *   "step": "check_greptimedb",
 *   "message": "GreptimeDB 检查成功",
 *   "timestamp": "2026-01-19T10:30:05Z"
 * }
 */
export interface StepSuccessEvent extends ProvisionEvent {
  /**
   * 事件类型标识
   */
  event_type: 'step_success';

  /**
   * 成功完成的步骤
   * 
   * 使用 ProvisionStep 枚举值，标识具体是哪个步骤。
   */
  step: ProvisionStep;

  /**
   * 成功消息
   * 
   * 可选的成功描述信息。
   * 例如："GreptimeDB 检查成功"、"SQLite 初始化完成"
   * 
   * 可选字段，某些步骤可能不提供详细消息。
   */
  message?: string;
}

/**
 * 步骤失败事件
 * 
 * 当某个初始化步骤执行失败时，后端会推送此事件。
 * 
 * 使用场景：
 * - 某个检查操作失败
 * - 某个初始化操作失败
 * - 通知前端该步骤执行出错
 * 
 * 前端处理：
 * - 将 event.step 添加到 failedSteps 数组
 * - 将状态设置为 FAILED
 * - 显示错误信息
 * - 断开 WebSocket 连接
 * - 提供重试或取消选项
 * 
 * 示例数据：
 * {
 *   "event_type": "step_failed",
 *   "step": "check_greptimedb",
 *   "error": "无法连接到 GreptimeDB",
 *   "timestamp": "2026-01-19T10:30:10Z"
 * }
 */
export interface StepFailedEvent extends ProvisionEvent {
  /**
   * 事件类型标识
   */
  event_type: 'step_failed';

  /**
   * 失败的步骤
   * 
   * 使用 ProvisionStep 枚举值，标识具体是哪个步骤。
   */
  step: ProvisionStep;

  /**
   * 错误消息
   * 
   * 详细的错误描述信息。
   * 例如："无法连接到 GreptimeDB"、"数据库初始化失败"
   * 
   * 必填字段，用于向用户显示错误原因。
   */
  error: string;
}

/**
 * 进度更新事件
 * 
 * 后端定期推送此事件，用于实时更新整体进度。
 * 
 * 使用场景：
 * - 显示整体进度百分比
 * - 显示当前执行的步骤
 * - 更新进度条动画
 * 
 * 前端处理：
 * - 更新 progress 为 event.progress
 * - 更新 currentStep 为 event.current_step
 * - 更新 totalSteps 为 event.total_steps
 * - 刷新进度条显示
 * 
 * 示例数据：
 * {
 *   "event_type": "progress",
 *   "current_step": "init_greptimedb",
 *   "total_steps": 8,
 *   "progress": 37,
 *   "timestamp": "2026-01-19T10:30:15Z"
 * }
 */
export interface ProgressEvent extends ProvisionEvent {
  /**
   * 事件类型标识
   */
  event_type: 'progress';

  /**
   * 当前正在执行的步骤
   * 
   * 使用 ProvisionStep 枚举值，标识当前步骤。
   */
  current_step: ProvisionStep;

  /**
   * 总步骤数
   * 
   * 完整初始化流程的总步骤数。
   * 例如：8（4 个检查 + 4 个初始化）
   */
  total_steps: number;

  /**
   * 当前进度
   * 
   * 整体进度百分比，范围 0-100。
   * 用于显示进度条和进度文本。
   */
  progress: number;
}

/**
 * 完成事件
 * 
 * 当所有初始化步骤成功完成时，后端会推送此事件。
 * 
 * 使用场景：
 * - 所有检查和初始化操作都成功
 * - 系统可以正常使用
 * - 通知用户初始化完成
 * 
 * 前端处理：
 * - 将 progress 设置为 100
 * - 将状态设置为 SUCCESS
 * - 显示成功提示
 * - 断开 WebSocket 连接
 * - 提供进入系统的按钮
 * 
 * 示例数据：
 * {
 *   "event_type": "completed",
 *   "duration_ms": 15000,
 *   "timestamp": "2026-01-19T10:30:15Z"
 * }
 */
export interface CompletedEvent extends ProvisionEvent {
  /**
   * 事件类型标识
   */
  event_type: 'completed';

  /**
   * 总耗时
   * 
   * 完整初始化流程的总耗时，单位：毫秒。
   * 例如：15000 表示 15 秒
   * 
   * 用于统计和显示初始化耗时信息。
   */
  duration_ms: number;
}

/**
 * 失败事件
 * 
 * 当整个初始化流程失败时，后端会推送此事件。
 * 
 * 使用场景：
 * - 某个关键步骤失败
 * - 初始化过程中发生严重错误
 * - 无法继续执行后续步骤
 * 
 * 前端处理：
 * - 将状态设置为 FAILED
 * - 显示错误信息
 * - 断开 WebSocket 连接
 * - 显示失败步骤（如果有）
 * - 提供重试或取消选项
 * 
 * 示例数据：
 * {
 *   "event_type": "failed",
 *   "error": "初始化失败：MQTT 连接超时",
 *   "failed_step": "init_mqtt",
 *   "timestamp": "2026-01-19T10:30:20Z"
 * }
 */
export interface FailedEvent extends ProvisionEvent {
  /**
   * 事件类型标识
   */
  event_type: 'failed';

  /**
   * 错误消息
   * 
   * 详细的错误描述信息。
   * 例如："初始化失败：MQTT 连接超时"
   * 
   * 必填字段，用于向用户显示错误原因。
   */
  error: string;

  /**
   * 失败的步骤
   * 
   * 导致失败的步骤，使用 ProvisionStep 枚举值。
   * 
   * 可选字段，某些情况下可能无法确定具体失败的步骤。
   * 例如：网络错误导致整个流程失败。
   */
  failed_step?: ProvisionStep;
}

/**
 * 初始化事件类型联合
 * 
 * 定义所有可能的初始化事件类型。
 * 用于类型安全的事件处理。
 * 
 * 使用场景：
 * - WebSocket 消息的类型定义
 * - 事件处理函数的参数类型
 * - TypeScript 类型推断
 * 
 * 示例：
 * function handleProvisionEvent(event: ProvisionEventType) {
 *   switch (event.event_type) {
 *     case 'step_started':
 *       // TypeScript 知道 event 是 StepStartedEvent 类型
 *       logger.info(event.step);
 *       break;
 *     case 'step_success':
 *       // TypeScript 知道 event 是 StepSuccessEvent 类型
 *       logger.info(event.message);
 *       break;
 *   }
 * }
 */
export type ProvisionEventType = 
  | StepStartedEvent 
  | StepSuccessEvent 
  | StepFailedEvent 
  | ProgressEvent 
  | CompletedEvent 
  | FailedEvent;
