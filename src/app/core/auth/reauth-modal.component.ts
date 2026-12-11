import { Component, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, Validators, ReactiveFormsModule } from '@angular/forms';
import { AuthService } from '../../features/auth/services';
import { ReauthModalService } from './reauth-modal.service';
import { ReauthSuccessService } from './reauth-success.service';
import { MessageService } from 'primeng/api';
import { firstValueFrom, Subject } from 'rxjs';
import { takeUntil } from 'rxjs/operators';

@Component({
  selector: 'app-reauth-modal',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule
  ],
  template: `
    <div class="reauth-overlay" *ngIf="isVisible">
      <div class="reauth-modal">
        <div class="reauth-header">
          <div class="reauth-logo">
            <i class="pi pi-server"></i>
          </div>
          <div class="reauth-title">
            <h2>会话已过期</h2>
            <p class="reauth-subtitle">请输入密码以继续</p>
          </div>
        </div>
        
        <div class="error-box" *ngIf="errorMessage">
          <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <circle cx="12" cy="12" r="10"></circle>
            <line x1="12" y1="8" x2="12" y2="12"></line>
            <line x1="12" y1="16" x2="12.01" y2="16"></line>
          </svg>
          <span>{{ errorMessage }}</span>
        </div>
        
        <form [formGroup]="passwordForm" (ngSubmit)="onSubmit()">
          <div class="form-group">
            <label for="password">登录密码</label>
            <div class="password-input-wrapper">
              <input
                [type]="passwordVisible ? 'text' : 'password'"
                id="password"
                formControlName="password"
                placeholder="请输入密码"
                [disabled]="isSubmitting"
                (keyup.enter)="onSubmit()"
              />
              <span class="password-toggle-icon" (click)="togglePasswordVisibility()">
                <svg *ngIf="!passwordVisible" xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                  <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"></path>
                  <line x1="1" y1="1" x2="23" y2="23"></line>
                </svg>
                <svg *ngIf="passwordVisible" xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                  <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path>
                  <circle cx="12" cy="12" r="3"></circle>
                </svg>
              </span>
            </div>
            <small class="error-message" *ngIf="passwordForm.get('password')?.invalid && passwordForm.get('password')?.touched">
              登录密码不能为空
            </small>
          </div>
          
          <div class="form-actions">
            <button type="button" class="btn-cancel" (click)="onCancel()" [disabled]="isSubmitting">
              取消
            </button>
            <button type="submit" class="btn-confirm" [disabled]="isSubmitting || passwordForm.invalid">
              <span *ngIf="!isSubmitting">确认</span>
              <span *ngIf="isSubmitting">验证中...</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  `,
  styles: [`
    .reauth-overlay {
      position: fixed;
      top: 0;
      left: 0;
      right: 0;
      bottom: 0;
      background: rgba(0, 0, 0, 0.1);
      z-index: 9999;
      display: flex;
      align-items: center;
      justify-content: center;
      backdrop-filter: blur(2px);
    }

    .reauth-modal {
      background: rgba(255, 255, 255, 0.1);
      backdrop-filter: blur(20px);
      padding: 3rem 2.5rem;
      border-radius: 24px;
      box-shadow: 
        0 25px 80px rgba(0, 0, 0, 0.15),
        0 15px 30px rgba(0, 0, 0, 0.1),
        inset 0 2px 0 rgba(255, 255, 255, 0.8),
        0 0 0 1px rgba(255, 255, 255, 0.1);
      width: 100%;
      max-width: 420px;
      animation: fadeInUp 0.6s ease-out;
    }

    @keyframes fadeInUp {
      from {
        opacity: 0;
        transform: translateY(-20px);
      }
      to {
        opacity: 1;
        transform: translateY(0);
      }
    }

    .reauth-header {
      display: flex;
      align-items: center;
      gap: 1rem;
      margin-bottom: 1.5rem;
      margin-left: -2.5rem;
      margin-right: -2.5rem;
      margin-top: -3rem;
      padding: 1.5rem;
      background: linear-gradient(135deg, #1e3f66 0%, #2a5688 50%, #4a6fa5 100%);
      border-radius: 24px 24px 0 0;
    }

    .reauth-logo {
      width: 60px;
      height: 60px;
      background: white;
      border-radius: 12px;
      display: flex;
      align-items: center;
      justify-content: center;
      box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);

      i.pi-server {
        font-size: 32px;
        color: #1e3f66;
      }
    }

    .reauth-title {
      flex: 1;

      h2 {
        margin: 0 0 0.25rem 0;
        color: white;
        font-size: 1.5rem;
        font-weight: 700;
        letter-spacing: 0.5px;
      }

      .reauth-subtitle {
        margin: 0;
        color: rgba(255, 255, 255, 0.85);
        font-size: 0.85rem;
        font-weight: 500;
        letter-spacing: 1px;
        text-transform: uppercase;
      }
    }

    .error-box {
      display: flex;
      align-items: center;
      gap: 0.75rem;
      padding: 1rem;
      background: linear-gradient(135deg, #fef2f2 0%, #fee2e2 100%);
      border: 1px solid #fecaca;
      border-radius: 12px;
      margin-bottom: 1.5rem;
      animation: slideDown 0.3s ease-out;

      svg {
        color: #ef4444;
        flex-shrink: 0;
      }

      span {
        color: #dc2626;
        font-size: 0.9rem;
        font-weight: 500;
        line-height: 1.4;
      }
    }

    @keyframes slideDown {
      from {
        opacity: 0;
        transform: translateY(-10px);
      }
      to {
        opacity: 1;
        transform: translateY(0);
      }
    }

    .form-group {
      margin-bottom: 1.75rem;

      label {
        display: block;
        margin-bottom: 0.6rem;
        color: #374151;
        font-weight: 600;
        font-size: 0.9rem;
        letter-spacing: 0.3px;
      }

      .password-input-wrapper {
        position: relative;
        display: flex;
        align-items: center;

        input {
          width: 100%;
          padding: 0.875rem 3rem 0.875rem 1rem;
          border: 2px solid #e5e7eb;
          border-radius: 12px;
          font-size: 1rem;
          box-sizing: border-box;
          transition: all 0.3s ease;
          background: #f9fafb;

          &:focus {
            outline: none;
            border-color: #1e3f66;
            background: white;
            box-shadow: 0 0 0 4px rgba(30, 63, 102, 0.1);
          }

          &::placeholder {
            color: #9ca3af;
          }

          &.ng-invalid.ng-touched {
            border-color: #ef4444;
            background: #fef2f2;

            &:focus {
              box-shadow: 0 0 0 4px rgba(239, 68, 68, 0.1);
            }
          }
        }

        .password-toggle-icon {
          position: absolute;
          right: 1rem;
          cursor: pointer;
          color: #9ca3af;
          transition: all 0.2s ease;
          display: flex;
          align-items: center;
          justify-content: center;

          &:hover {
            color: #1e3f66;
            transform: scale(1.1);
          }

          &:active {
            transform: scale(0.95);
          }

          svg {
            display: block;
          }
        }
      }

      input {
        width: 100%;
        padding: 0.875rem 1rem;
        border: 2px solid #e5e7eb;
        border-radius: 12px;
        font-size: 1rem;
        box-sizing: border-box;
        transition: all 0.3s ease;
        background: #f9fafb;

        &:focus {
          outline: none;
          border-color: #1e3f66;
          background: white;
          box-shadow: 0 0 0 4px rgba(30, 63, 102, 0.1);
        }

        &::placeholder {
          color: #9ca3af;
        }

        &.ng-invalid.ng-touched {
          border-color: #ef4444;
          background: #fef2f2;

          &:focus {
            box-shadow: 0 0 0 4px rgba(239, 68, 68, 0.1);
          }
        }
      }

      .error-message {
        display: block;
        color: #ef4444;
        font-size: 0.85rem;
        margin-top: 0.5rem;
        font-weight: 500;
        animation: slideDown 0.3s ease-out;
      }
    }

    .form-actions {
      display: flex;
      gap: 10px;
      margin-top: 20px;
    }

    .form-actions button {
      flex: 1;
      padding: 1rem;
      border: none;
      border-radius: 12px;
      font-size: 1.05rem;
      font-weight: 600;
      cursor: pointer;
      transition: all 0.3s ease;
      letter-spacing: 0.5px;
    }

    .form-actions button:disabled {
      opacity: 0.6;
      cursor: not-allowed;
    }

    .btn-cancel {
      background: #f5f5f5;
      color: #666;

      &:hover:not(:disabled) {
        background: #e5e5e5;
      }
    }

    .btn-confirm {
      background: linear-gradient(135deg, #1e3f66 0%, #2a5688 50%, #4a6fa5 100%);
      color: white;
      box-shadow: 0 4px 15px rgba(30, 63, 102, 0.4);

      &:hover:not(:disabled) {
        transform: translateY(-2px);
        box-shadow: 0 6px 20px rgba(30, 63, 102, 0.5);
      }

      &:active:not(:disabled) {
        transform: translateY(0);
      }

      &:disabled {
        background: linear-gradient(135deg, #9ca3af 0%, #6b7280 100%);
        cursor: not-allowed;
        opacity: 0.7;
        box-shadow: none;
      }
    }
  `]
})
export class ReauthModalComponent implements OnInit, OnDestroy {
  isVisible = false;
  isSubmitting = false;
  errorMessage = '';
  passwordForm!: FormGroup;
  passwordVisible = false;
  private destroy$ = new Subject<void>();

  constructor(
    private fb: FormBuilder,
    private authService: AuthService,
    private reauthModalService: ReauthModalService,
    private messageService: MessageService,
    private reauthSuccessService: ReauthSuccessService
  ) {
    this.passwordForm = this.fb.group({
      password: ['', [Validators.required]]
    });
  }

  ngOnInit(): void {
    this.reauthModalService.show$.pipe(takeUntil(this.destroy$)).subscribe(() => {
      this.show();
    });

    this.reauthModalService.hide$.pipe(takeUntil(this.destroy$)).subscribe(() => {
      this.hide();
    });
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  show(): void {
    this.isVisible = true;
    this.passwordForm.reset();
    this.errorMessage = '';
    this.passwordVisible = false;
    setTimeout(() => {
      const input = document.getElementById('password') as HTMLInputElement;
      if (input) {
        input.focus();
      }
    }, 100);
  }

  hide(): void {
    this.isVisible = false;
    this.passwordForm.reset();
    this.errorMessage = '';
    this.passwordVisible = false;
  }

  togglePasswordVisibility(): void {
    this.passwordVisible = !this.passwordVisible;
  }

  async onSubmit(): Promise<void> {
    if (this.passwordForm.invalid || this.isSubmitting) {
      return;
    }

    this.isSubmitting = true;
    this.errorMessage = '';

    const password = this.passwordForm.value.password;

    try {
      await this.authService.reauth(password);
      this.messageService.add({
        severity: 'success',
        summary: '验证成功',
        detail: '您的会话已更新',
        key: 'global-toast'
      });
      this.hide();
      this.reauthSuccessService.notifyReauthSuccess();
    } catch (error: any) {
      this.isSubmitting = false;
      
      // 尝试从错误中提取更详细的信息
      let errorMsg = '验证失败，请重试';
      
      if (error.error) {
        // 如果有统一格式的错误信息
        const errorData = error.error;
        if (errorData && errorData.msg) {
          errorMsg = errorData.msg;
        } else if (errorData && errorData.message) {
          errorMsg = errorData.message;
        }
      } else if (error.message) {
        errorMsg = error.message;
      }
      
      // 特殊处理验证错误
      if (errorMsg.includes('Validation error')) {
        // 提取验证错误中的实际错误信息
        const validationMatch = errorMsg.match(/Validation error: (.+)/);
        if (validationMatch && validationMatch[1]) {
          try {
            const validationErrors = JSON.parse(validationMatch[1]);
            if (validationErrors.password && validationErrors.password.length > 0) {
              const passwordError = validationErrors.password[0];
              if (passwordError.message) {
                errorMsg = passwordError.message;
              } else if (passwordError.code === 'min') {
                errorMsg = '密码长度不能少于' + passwordError.params.min + '位';
              } else if (passwordError.code === 'max') {
                errorMsg = '密码长度不能超过' + passwordError.params.max + '位';
              }
            }
          } catch (e) {
            // 如果解析失败，使用通用错误
            errorMsg = '密码格式不正确，请重新输入';
          }
        }
      }
      
      this.errorMessage = errorMsg;
    }
  }

  onCancel(): void {
    this.hide();
    this.authService.logout().subscribe();
  }
}
