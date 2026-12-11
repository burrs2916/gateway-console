/**
 * 协议数据模型
 */
export interface Protocol {
  id?: number;
  protocolCode: string;
  instanceCode: string;
  instanceName: string;
  desiredState: string;
  runtimeState: string;
  controlVersion: number;
  host: string;
  port: number;
  config: any;
  runtimeId: string | null;
  lastHeartbeat: number | null;
  lastError: string | null;
  errorCount: number;
  nodeId: string;
  enabled: boolean;
  visible: boolean;
  createTime: number;
  role: string;
}

/**
 * 协议列表数据
 */
export interface ProtocolListData {
  list: Protocol[];
  total: number;
}

/**
 * 协议列表响应
 */
export interface ProtocolListResponse {
  code: number;
  data: ProtocolListData;
  msg: string;
}

/**
 * 协议详情响应
 */
export interface ProtocolResponse {
  code: number;
  data: Protocol;
  msg: string;
}
