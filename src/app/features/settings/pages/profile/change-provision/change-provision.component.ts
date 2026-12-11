import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormBuilder, FormGroup, Validators, AbstractControl, ValidationErrors } from '@angular/forms';
import { ProvisionKeyService } from '../../../services/provision-key.service';
import { ChangeProvisionKeyRequest } from '../../../models/provision-key.model';

@Component({
  selector: 'app-change-provision',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule
  ],
  templateUrl: './change-provision.component.html',
  styleUrls: ['./change-provision.component.scss']
})
export class ChangeProvisionComponent implements OnInit {
  changeForm: FormGroup;
  submitting = false;
  showCurrentPassword = false;
  showNewPassword = false;
  showConfirmPassword = false;
  message: { type: 'success' | 'error' | null; text: string } = { type: null, text: '' };

  constructor(
    private fb: FormBuilder,
    private provisionKeyService: ProvisionKeyService
  ) {
    this.changeForm = this.fb.group({
      currentPassword: ['', Validators.required],
      newPassword: ['', [Validators.required, Validators.minLength(6)]],
      confirmPassword: ['', [Validators.required, this.passwordMatchValidator.bind(this)]]
    });
  }

  ngOnInit(): void {
  }

  passwordMatchValidator(control: AbstractControl): ValidationErrors | null {
    const newPassword = this.changeForm?.get('newPassword')?.value;
    const confirmPassword = control.value;
    
    if (newPassword !== confirmPassword) {
      return { passwordMismatch: true };
    }
    
    return null;
  }

  toggleCurrentPasswordVisibility(): void {
    this.showCurrentPassword = !this.showCurrentPassword;
  }

  toggleNewPasswordVisibility(): void {
    this.showNewPassword = !this.showNewPassword;
  }

  toggleConfirmPasswordVisibility(): void {
    this.showConfirmPassword = !this.showConfirmPassword;
  }

  resetForm(): void {
    this.changeForm.reset();
  }

  onSubmit(): void {
    if (this.changeForm.invalid) {
      return;
    }

    this.submitting = true;
    this.message = { type: null, text: '' };

    const request: ChangeProvisionKeyRequest = {
      current_provision_key: this.changeForm.value.currentPassword,
      new_provision_key: this.changeForm.value.newPassword
    };

    this.provisionKeyService.changeProvisionKey(request).subscribe({
      next: (response) => {
        this.submitting = false;
        this.message = { type: 'success', text: '初始化口令已成功修改' };
        this.resetForm();
      },
      error: (error) => {
        this.submitting = false;
        this.message = { type: 'error', text: error.message || '修改初始化口令失败，请重试' };
      }
    });
  }
}
