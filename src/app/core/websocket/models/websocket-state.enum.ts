/**
 * WebSocket 连接状态
 */
export enum WebSocketState {
  /** 未连接 */
  DISCONNECTED = 'DISCONNECTED',
  /** 连接中 */
  CONNECTING = 'CONNECTING',
  /** 已连接 */
  CONNECTED = 'CONNECTED',
  /** 连接错误 */
  ERROR = 'ERROR',
  /** 连接关闭 */
  CLOSED = 'CLOSED'
}
