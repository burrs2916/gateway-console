import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { AuthService } from '@features/auth/services/auth.service';
import { UserInfo } from '@features/auth/models';
import { ProgressSpinnerModule } from 'primeng/progressspinner';

@Component({
  selector: 'app-personal-info',
  standalone: true,
  imports: [CommonModule, ProgressSpinnerModule],
  templateUrl: './personal-info.component.html',
  styleUrls: ['./personal-info.component.scss']
})
export class PersonalInfoComponent implements OnInit {
  userInfo: UserInfo | null = null;
  loading = false;

  constructor(
    private authService: AuthService
  ) {}

  ngOnInit(): void {
    this.loadUserInfo();
  }

  loadUserInfo(): void {
    this.loading = true;
    this.authService.currentUser$.subscribe({
      next: (user) => {
        this.userInfo = user;
        this.loading = false;
      },
      error: () => {
        this.loading = false;
      }
    });
  }

  onAvatarError(event: Event): void {
    event.preventDefault();
    event.stopPropagation();
  }

  formatDate(timestamp?: number): string {
    if (timestamp === undefined || timestamp === null) return '-';
    const date = new Date(timestamp * 1000);
    return date.toLocaleDateString('zh-CN', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit'
    });
  }

  getAvatarLabel(): string {
    if (this.userInfo?.nickname && this.userInfo.nickname.length > 0) {
      return this.userInfo.nickname.charAt(0).toUpperCase();
    }
    return '未';
  }
}
