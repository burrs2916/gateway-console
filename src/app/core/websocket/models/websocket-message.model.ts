/**
 * WebSocket 消息接口
 */
export interface WebSocketMessage<T = any> {
  /** 消息类型 */
  type: string;
  /** 消息数据 */
  data?: T;
  /** 时间戳 */
  timestamp?: string;
}
