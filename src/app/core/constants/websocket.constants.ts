/**
 * WebSocket相关常量
 */
export const WEBSOCKET = {
  DEFAULT_RECONNECT_INTERVAL: 5000,  // 5秒
  MAX_RECONNECT_ATTEMPTS: 5,
  HEARTBEAT_INTERVAL: 30000,         // 30秒
  TIMEOUT: 30000                      // 30秒
} as const;
