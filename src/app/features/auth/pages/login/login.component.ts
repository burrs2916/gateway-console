import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterModule } from '@angular/router';
import { FormBuilder, FormGroup, Validators, ReactiveFormsModule } from '@angular/forms';
import { LoginRequest } from '@features/auth/models/login.model';
import { AuthService } from '@features/auth/services';
import { LOCAL_STORAGE_KEYS } from '@core/constants';
import { FormsModule } from '@angular/forms';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    RouterModule,
    FormsModule
  ],
  templateUrl: './login.component.html',
  styleUrls: ['./login.component.scss']
})
export class LoginComponent {
  loginForm!: FormGroup;
  isSubmitting = false;
  tenantError = ''; // 租户错误消息
  loginError = ''; // 登录错误消息
  passwordVisible = false; // 控制密码显示/隐藏

  constructor(
    private fb: FormBuilder,
    private router: Router,
    private authService: AuthService
  ) {
    this.loginForm = this.fb.group({
      tenantName: ['', [Validators.required]],
      username: ['', [Validators.required]],
      password: ['', [Validators.required]]
    });
  }

  // 切换密码显示/隐藏
  togglePasswordVisibility(): void {
    this.passwordVisible = !this.passwordVisible;
  }

  async onSubmit(): Promise<void> {
    // 清空之前的错误消息
    this.tenantError = '';
    this.loginError = '';

    if (this.loginForm.invalid) {
      this.markFormGroupTouched(this.loginForm);
      return;
    }

    this.isSubmitting = true;

    const tenantName = this.loginForm.value.tenantName;
    const username = this.loginForm.value.username;

    try {
      // 调用 getTenantIdByName 获取租户ID
      const tenantId = await this.authService.getTenantIdByName(tenantName);

      // 将租户ID和租户名称存储到 localStorage
      localStorage.setItem('tenant_id', tenantId.toString());
      localStorage.setItem('tenant_name', tenantName);

      // 构建登录请求
      const loginRequest: LoginRequest = {
        tenantId: tenantId.toString(),
        username: username,
        password: this.loginForm.value.password
      };

      // 调用 Rust 网关的登录接口
      const loginResponse = await this.authService.login(loginRequest);

      this.router.navigate(['/']);
    } catch (error: any) {
      // 提取错误信息并显示在输入框下面
      if (error.error && error.error.message) {
        this.loginError = error.error.message;
      } else if (error.message) {
        this.loginError = error.message;
      } else {
        this.loginError = '登录失败，请稍后重试';
      }
      // logger.error('登录失败:', error);
    } finally {
      this.isSubmitting = false;
    }
  }

  private markFormGroupTouched(formGroup: FormGroup): void {
    Object.values(formGroup.controls).forEach(control => {
      control.markAsTouched();
      if (control instanceof FormGroup) {
        this.markFormGroupTouched(formGroup);
      }
    });
  }
}
