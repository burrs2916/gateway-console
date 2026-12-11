/**
 * 初始化步骤枚举
 * 
 * 定义系统初始化过程中的所有步骤，包括检查和初始化各个组件。
 * 每个步骤对应一个独立的初始化任务，用于跟踪进度和状态。
 */
export enum ProvisionStep {
  /**
   * 检查 GreptimeDB
   * 
   * 验证 GreptimeDB 服务是否可用，包括：
   * - 检查连接是否正常
   * - 验证服务版本
   * - 确认数据库可访问
   */
  CHECK_GREPTIMEDB = 'check_greptimedb',

  /**
   * 检查 SQLite
   * 
   * 验证 SQLite 数据库是否可用，包括：
   * - 检查数据库文件是否存在
   * - 验证数据库结构
   * - 确认读写权限
   */
  CHECK_SQLITE = 'check_sqlite',

  /**
   * 检查 MQTT
   * 
   * 验证 MQTT 服务是否可用，包括：
   * - 检查 MQTT Broker 连接
   * - 验证认证信息
   * - 确认主题订阅权限
   */
  CHECK_MQTT = 'check_mqtt',

  /**
   * 检查组件
   * 
   * 验证系统各组件状态，包括：
   * - 检查协议服务
   * - 检查设备服务
   * - 验证其他核心组件
   */
  CHECK_COMPONENTS = 'check_components',

  /**
   * 初始化 GreptimeDB
   * 
   * 执行 GreptimeDB 的初始化操作，包括：
   * - 创建必要的数据库表
   * - 初始化数据结构
   * - 配置索引和约束
   */
  INIT_GREPTIMEDB = 'init_greptimedb',

  /**
   * 初始化 SQLite
   * 
   * 执行 SQLite 的初始化操作，包括：
   * - 创建系统配置表
   * - 初始化基础数据
   * - 设置默认配置项
   */
  INIT_SQLITE = 'init_sqlite',

  /**
   * 初始化 MQTT
   * 
   * 执行 MQTT 的初始化操作，包括：
   * - 创建必要的主题
   * - 配置订阅规则
   * - 设置消息路由
   */
  INIT_MQTT = 'init_mqtt',

  /**
   * 初始化组件
   * 
   * 执行系统组件的初始化操作，包括：
   * - 启动协议服务
   * - 启动设备服务
   * - 初始化其他核心组件
   */
  INIT_COMPONENTS = 'init_components',

  /**
   * 完成
   * 
   * 表示所有初始化步骤已完成，系统可以正常使用。
   * 这是初始化流程的最终状态。
   */
  DONE = 'done'
}
