/**
 * 应用配置服务
 * 基于 Angular environments 配置系统
 * 负责提供应用配置的访问接口
 */

import { Injectable, signal } from '@angular/core';
import { AppConfig } from './app-config.interface';
import { environment } from '../../../environments/environment';

/**
 * 配置服务
 */
@Injectable({
  providedIn: 'root'
})
export class AppConfigService {
  /**
   * 配置状态信号
   */
  private config = signal<AppConfig>(environment);

  /**
   * 云端 DFY 后端基址覆盖（URL 参数注入，构造时读取一次）
   *
   * 双基址架构——必须区分清楚：
   * - api.baseUrl / getApiBaseUrl()：**云端 DFY 后端**（admin-api：租户、
   *   协议实例、云端健康检查，走 Bearer token 认证）——绝对不能用本地
   *   网关地址兜底，否则云端业务全挂；
   * - api.gatewayUrl / getGatewayUrl()：本地 edge-conductor（登录、
   *   provision、设备、WebSocket）——同源托管，跟随页面来源。
   *
   * 平台（dfy-ops）内嵌控制台时，iframe 地址带 ?cloudApi=<云端基址>
   * 自动注入，云端地址因部署而异、无需重新构建前端。
   */
  private cloudApiOverride: string;

  /**
   * 构造函数
   */
  constructor() {
    this.cloudApiOverride =
      new URLSearchParams(window.location.search).get('cloudApi')?.trim() || '';
  }

  /**
   * 获取完整配置
   * @returns 应用配置
   */
  getConfig(): AppConfig {
    return this.config();
  }

  /**
   * 获取云端 API 基址（注意：这是云端 DFY 后端，不是本地网关！）
   * 优先级：URL 参数 cloudApi（平台 iframe 注入）> environment 配置 >
   * 页面来源兜底（仅开发场景；生产必须由平台注入或 environment 配置）。
   * @returns 云端 API 基础URL
   */
  getApiBaseUrl(): string {
    return this.cloudApiOverride || this.config().api.baseUrl || window.location.origin;
  }

  /**
   * 获取网关URL
   * 同源推断逻辑与 getApiBaseUrl 一致：留空跟随页面来源。
   * @returns 网关URL
   */
  getGatewayUrl(): string {
    return this.config().api.gatewayUrl || window.location.origin;
  }

  /**
   * 获取WebSocket URL
   * 留空时按页面协议推断（https→wss），主机沿用页面 host，
   * 端口默认 8085（edge-conductor WebSocket 独立监听端口）。
   * @returns WebSocket URL
   */
  getWebSocketUrl(): string {
    const configured = this.config().api.websocketUrl;
    if (configured) {
      return configured;
    }
    const scheme = window.location.protocol === 'https:' ? 'wss' : 'ws';
    const host = window.location.hostname || '127.0.0.1';
    return `${scheme}://${host}:8085`;
  }

  /**
   * 获取请求超时时间
   * @returns 超时时间（毫秒）
   */
  getTimeout(): number {
    return this.config().api.timeout;
  }

  /**
   * 获取完整API URL
   * @param endpoint API端点
   * @returns 完整的API URL
   */
  getFullApiUrl(endpoint: string): string {
    const baseUrl = this.getApiBaseUrl();
    // 处理斜杠重复问题
    const cleanBaseUrl = baseUrl.endsWith('/') ? baseUrl.slice(0, -1) : baseUrl;
    const cleanEndpoint = endpoint.startsWith('/') ? endpoint : `/${endpoint}`;
    return `${cleanBaseUrl}${cleanEndpoint}`;
  }

  /**
   * 获取完整网关URL
   * @param endpoint 网关端点
   * @returns 完整的网关URL
   */
  getFullGatewayUrl(endpoint: string): string {
    const gatewayUrl = this.getGatewayUrl();
    // 处理斜杠重复问题
    const cleanGatewayUrl = gatewayUrl.endsWith('/') ? gatewayUrl.slice(0, -1) : gatewayUrl;
    const cleanEndpoint = endpoint.startsWith('/') ? endpoint : `/${endpoint}`;
    return `${cleanGatewayUrl}${cleanEndpoint}`;
  }

  /**
   * 获取应用名称
   * @returns 应用名称
   */
  getAppName(): string {
    return this.config().name;
  }

  /**
   * 获取应用版本
   * @returns 应用版本
   */
  getAppVersion(): string {
    return this.config().version;
  }

  /**
   * 是否生产环境
   * @returns 是否生产环境
   */
  isProduction(): boolean {
    return this.config().production;
  }

  /**
   * 获取功能开关配置
   * @returns 功能开关配置
   */
  getFeatures() {
    return this.config().features;
  }

  /**
   * 检查功能是否启用
   * @param feature 功能名称
   * @returns 是否启用
   */
  isFeatureEnabled(feature: keyof AppConfig['features']): boolean {
    return this.config().features[feature];
  }

  /**
   * 获取UI配置
   * @returns UI配置
   */
  getUiConfig() {
    return this.config().ui;
  }

  /**
   * 获取监控配置
   * @returns 监控配置
   */
  getMonitoringConfig() {
    return this.config().monitoring;
  }

  /**
   * 获取日志配置
   * @returns 日志配置
   */
  getLoggingConfig() {
    return this.config().logging;
  }

  /**
   * 获取缓存配置
   * @returns 缓存配置
   */
  getCacheConfig() {
    return this.config().cache;
  }
}
