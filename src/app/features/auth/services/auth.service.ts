import { logger } from '../../../core/services/logger.service';
import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, from, BehaviorSubject, of } from 'rxjs';
import { firstValueFrom } from 'rxjs';
import { tap, catchError } from 'rxjs/operators';
import { AppConfigService } from '@core/config/app-config.service';
import { ErrorHandlerService } from '@core/handlers/error-handler.service';
import { ApiResponse } from '@core/models/api-response.model';
import { LoginRequest, LoginResponse, RefreshTokenResponse, UserInfo } from '../models';
import { Router } from '@angular/router';
import { MessageService } from 'primeng/api';
import { ProvisionService } from '@features/provision/services';
import { ReauthModalService } from '@core/auth/reauth-modal.service';

@Injectable({
  providedIn: 'root'
})
export class AuthService {
  private currentUserSubject = new BehaviorSubject<UserInfo | null>(null);
  public currentUser$ = this.currentUserSubject.asObservable();
  private refreshTimer: any = null;

  constructor(
    private http: HttpClient,
    private configService: AppConfigService,
    private errorHandler: ErrorHandlerService,
    private router: Router,
    private messageService: MessageService,
    private provisionService: ProvisionService,
    private reauthModalService: ReauthModalService
  ) {
    this.loadUserInfoFromStorage();
    if (this.isLoggedIn()) {
      this.startAutoRefresh();
    }
  }

  /**
   * 从 localStorage 加载用户信息
   */
  private loadUserInfoFromStorage(): void {
    const userStr = localStorage.getItem('user_info');
    if (userStr) {
      try {
        const user = JSON.parse(userStr);
        this.currentUserSubject.next(user);
      } catch (e) {
        logger.error('解析用户信息失败', e);
      }
    }
  }

  /**
   * 获取当前用户信息
   */
  getCurrentUser(): UserInfo | null {
    return this.currentUserSubject.value;
  }

  /**
   * 检查用户是否已登录
   */
  isLoggedIn(): boolean {
    const token = localStorage.getItem('access_token');
    return !!token;
  }

  /**
   * 获取访问令牌
   */
  getAccessToken(): string | null {
    return localStorage.getItem('access_token');
  }

  /**
   * 获取刷新令牌
   */
  getRefreshToken(): string | null {
    return localStorage.getItem('refresh_token');
  }

  /**
   * 通过租户名称获取租户ID
   * 直接调用Spring Boot后端获取真实的租户ID
   */
  async getTenantIdByName(tenantName: string): Promise<number> {
    const apiUrl = this.configService.getApiBaseUrl();
    const response = await firstValueFrom(
      this.http.get<ApiResponse<number>>(
        `${apiUrl}/admin-api/system/tenant/get-id-by-name?name=${encodeURIComponent(tenantName)}`
      )
    );
    if (response.code === 0 && response.data !== null) {
      return response.data;
    } else {
      // 直接抛出错误，由调用方（登录页面）统一处理显示
      throw new Error(response.msg || `租户"${tenantName}"不存在，请检查租户名称`);
    }
  }

  /**
   * 用户登录
   * 调用Rust网关进行认证
   */
  async login(credentials: LoginRequest): Promise<LoginResponse> {
    const gatewayUrl = this.configService.getGatewayUrl();
    
    const headers: any = {
      'Content-Type': 'application/json'
    };
    
    // 如果有租户ID，添加到请求头
    if (credentials.tenantId) {
      headers['tenant-id'] = credentials.tenantId;
    }
    
    // 调用Rust网关的登录接口，错误由 ErrorInterceptor 和 ErrorHandlerService 统一处理
    const response = await firstValueFrom(
      this.http.post<any>(`${gatewayUrl}/api/auth/login`, credentials, { headers })
    );
    
    // 后端已经直接在用户信息中包含了 roles 数组，无需合并
    const userWithRoles = response.user;
    
    this.storeTokens({
      access_token: response.access_token,
      refresh_token: response.refresh_token,
      user: userWithRoles,
      expires_in: response.expires_in
    });
    
    this.startAutoRefresh();
    
    return {
      access_token: response.access_token,
      refresh_token: response.refresh_token,
      user: userWithRoles,
      expires_in: response.expires_in
    };
  }

  /**
   * 刷新访问令牌
   * 通过网关调用刷新令牌接口
   */
  async refreshToken(): Promise<LoginResponse> {
    const refreshToken = this.getRefreshToken();
    const tenantId = localStorage.getItem('tenant_id');
    
    if (!refreshToken) {
      throw new Error('刷新令牌不存在，请重新登录');
    }

    // 获取当前用户信息（从本地存储）
    const userStr = localStorage.getItem('user_info');
    let user: UserInfo | null = null;
    if (userStr) {
      try {
        user = JSON.parse(userStr);
      } catch (e) {
        logger.error('解析用户信息失败', e);
      }
    }

    // 构建请求体
    const requestBody: any = {
      refresh_token: refreshToken
    };
    
    // 如果有租户 ID，添加到请求体
    if (tenantId) {
      requestBody.tenant_id = tenantId;
    }
    
    // 如果有用户信息，添加 username 到请求体
    if (user) {
      requestBody.username = user.username;
    }
    
    // 通过网关调用刷新令牌接口
    const gatewayUrl = this.configService.getGatewayUrl();
    const response = await firstValueFrom(
      this.http.post<RefreshTokenResponse>(
        `${gatewayUrl}/api/auth/refresh-token`,
        requestBody
      )
    );
    
    const accessToken = response.access_token;
    const newRefreshToken = response.refresh_token;
    
    // 如果本地没有用户信息，抛出错误
    if (!user) {
      throw new Error('用户信息不存在，请重新登录');
    }
    
    const loginResponse: LoginResponse = {
      access_token: accessToken,
      refresh_token: newRefreshToken,
      user: user,
      expires_in: response.expires_in
    };
    
    this.storeTokens({
      access_token: accessToken,
      refresh_token: newRefreshToken,
      user: user,
      expires_in: response.expires_in
    });
    
    this.startAutoRefresh();
    
    return loginResponse;
  }

  /**
   * 存储令牌和用户信息
   */
  private storeTokens(response: LoginResponse): void {
    if (!response.expires_in) {
      throw new Error('后端未返回令牌过期时间');
    }

    localStorage.setItem('access_token', response.access_token);
    
    if (response.refresh_token) {
      localStorage.setItem('refresh_token', response.refresh_token);
    }
    
    if (response.user) {
      localStorage.setItem('user_info', JSON.stringify(response.user));
      this.currentUserSubject.next(response.user);
    }
    
    if (response.user && response.user.tenant_id) {
      localStorage.setItem('tenant_id', response.user.tenant_id.toString());
    }
    
    const expiresTime = Date.now() + response.expires_in * 1000;
    localStorage.setItem('token_expires_time', expiresTime.toString());
  }

  /**
   * 清除令牌和用户信息
   */
  clearTokens(): void {
    this.stopAutoRefresh();
    localStorage.removeItem('access_token');
    localStorage.removeItem('refresh_token');
    localStorage.removeItem('user_info');
    localStorage.removeItem('tenant_id');
    localStorage.removeItem('token_expires_time');
    this.currentUserSubject.next(null);
  }

  private startAutoRefresh(): void {
    this.stopAutoRefresh();
    
    const expiresTime = localStorage.getItem('token_expires_time');
    if (!expiresTime) {
      return;
    }
    
    const expiresTimeNum = parseInt(expiresTime, 10);
    const now = Date.now();
    const timeUntilExpiry = expiresTimeNum - now;
    
    if (timeUntilExpiry <= 0) {
      this.refreshToken().catch(error => {
        logger.error('自动刷新令牌失败:', error);
        this.handleRefreshError(error);
      });
      return;
    }
    
    const refreshDelay = Math.max(0, timeUntilExpiry - 30000);
    
    this.refreshTimer = setTimeout(async () => {
      try {
        await this.refreshToken();
        this.startAutoRefresh();
      } catch (error) {
        logger.error('自动刷新令牌失败:', error);
        this.handleRefreshError(error);
      }
    }, refreshDelay);
  }

  private handleRefreshError(error: any): void {
    if (error.status === 500 && error.error?.code === 'UPSTREAM_AUTH_FAILED') {
      this.clearTokens();
      this.showReauthModal();
    } else {
      this.showReauthModal();
    }
  }

  private stopAutoRefresh(): void {
    if (this.refreshTimer) {
      clearTimeout(this.refreshTimer);
      this.refreshTimer = null;
    }
  }

  showReauthModal(): void {
    this.reauthModalService.show();
  }

  hideReauthModal(): void {
    this.reauthModalService.hide();
  }

  /**
   * 重新认证
   * 使用当前用户名和输入的密码重新登录
   */
  async reauth(password: string): Promise<LoginResponse> {
    const user = this.getCurrentUser();
    if (!user) {
      throw new Error('用户信息不存在');
    }

    const tenantId = localStorage.getItem('tenant_id');
    const credentials: LoginRequest = {
      tenantId: tenantId || '',
      username: user.username,
      password: password
    };

    const response = await this.login(credentials);
    return response;
  }

  /**
   * 用户登出
   */
  logout(): Observable<any> {
    const accessToken = this.getAccessToken();
    const refreshToken = this.getRefreshToken();
    const tenantId = localStorage.getItem('tenant_id');
    const user = this.getCurrentUser();
    
    if (accessToken) {
      // 调用后端登出API
      const gatewayUrl = this.configService.getGatewayUrl();
      const requestBody: any = {
        access_token: accessToken,
        tenant_id: tenantId,
        username: user?.username || ''
      };
      
      // 如果有刷新令牌，也包含在请求体中
      if (refreshToken) {
        requestBody.refresh_token = refreshToken;
      }
      
      return this.http.post(`${gatewayUrl}/api/auth/logout`, requestBody).pipe(
        tap((response: any) => {
          // 处理后端响应
          if (response && response.message) {
            this.messageService.add({
              severity: 'success',
              summary: '退出成功',
              detail: response.message,
              key: 'global-toast'
            });
          } else {
            this.messageService.add({
              severity: 'success',
              summary: '退出成功',
              detail: '您已成功退出系统',
              key: 'global-toast'
            });
          }
          // 执行清理操作（包括口令）
          this.clearTokens();
          this.provisionService.clearProvisionVerified();
          this.router.navigate(['/provision']);
        }),
        catchError(error => {
          // 服务端处理异常，但退出依然成功，用info提示而不是error
          this.messageService.add({
            severity: 'info',
            summary: '退出成功',
            detail: '服务端处理异常，但退出操作已成功完成！',
            key: 'global-toast'
          });
          this.clearTokens();
          this.provisionService.clearProvisionVerified();
          this.router.navigate(['/provision']);
          return of(null);
        })
      );
    }
    
    this.clearTokens();
    this.provisionService.clearProvisionVerified();
    this.router.navigate(['/provision']);
    return of(null);
  }
}
