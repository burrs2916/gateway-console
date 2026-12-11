import { Component, OnInit, HostListener, ElementRef, Output, EventEmitter, Input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { AuthService } from '@features/auth/services/auth.service';
import { UserInfo } from '@features/auth/models';
import { MessageService } from 'primeng/api';
import { ToastModule } from 'primeng/toast';
import { DialogModule } from 'primeng/dialog';
import { ButtonModule } from 'primeng/button';

@Component({
  selector: 'app-header',
  standalone: true,
  imports: [CommonModule, ToastModule, DialogModule, ButtonModule],
  templateUrl: './header.component.html',
  styleUrls: ['./header.component.scss'],
  providers: [MessageService]
})
export class HeaderComponent implements OnInit {
  @Output() drawerToggle = new EventEmitter<void>();
  @Input() pageTitle: string = '仪表盘';
  @Input() pageIcon: string = 'pi pi-home';
  
  currentUser: UserInfo | null = null;
  isDropdownOpen = false;
  showLogoutDialog = false;
  avatarLoadError = false;

  getUserAvatarLabel(): string {
    if (this.currentUser?.nickname && this.currentUser.nickname.length > 0) {
      return this.currentUser.nickname.charAt(0).toUpperCase();
    }
    return '未';
  }

  constructor(
    private authService: AuthService,
    private elementRef: ElementRef,
    private messageService: MessageService,
    private router: Router
  ) { }

  ngOnInit(): void {
    this.authService.currentUser$.subscribe(user => {
      this.currentUser = user;
      this.avatarLoadError = false;
      
      if (user?.avatar) {
        this.preloadAvatar(user.avatar);
      }
    });
  }

  private preloadAvatar(avatarUrl: string): void {
    const img = new Image();
    img.onload = () => {
    };
    img.onerror = () => {
      this.avatarLoadError = true;
    };
    img.src = avatarUrl;
  }

  @HostListener('document:click', ['$event'])
  onDocumentClick(event: Event): void {
    if (!this.elementRef.nativeElement.contains(event.target)) {
      this.isDropdownOpen = false;
    }
  }

  toggleDropdown(): void {
    this.isDropdownOpen = !this.isDropdownOpen;
  }

  closeDropdown(): void {
    this.isDropdownOpen = false;
  }

  onAvatarError(event?: Event): void {
    this.avatarLoadError = true;
    if (event) {
      event.preventDefault();
      event.stopPropagation();
    }
    
    setTimeout(() => {
      const avatarElement = document.querySelector('.user-avatar-custom');
      if (avatarElement && !avatarElement.classList.contains('avatar-error')) {
        avatarElement.classList.add('avatar-error');
      }
    }, 0);
  }

  onPersonalCenter(): void {
    this.closeDropdown();
    this.router.navigate(['/settings/profile/personal-info']);
  }

  onProjectDocumentation(): void {
    this.closeDropdown();
    this.messageService.add({
      severity: 'info',
      summary: '提示',
      detail: '项目文档功能即将推出',
      life: 3000,
      key: 'header-toast'
    });
  }

  onAccordionToggle(): void {
    this.drawerToggle.emit();
  }

  onLogout(): void {
    this.closeDropdown();
    this.showLogoutDialog = true;
  }

  confirmLogout(): void {
    this.showLogoutDialog = false;
    this.authService.logout().subscribe();
  }

  cancelLogout(): void {
    this.showLogoutDialog = false;
  }
}
