import { Injectable } from '@angular/core';
import { CanActivate, Router } from '@angular/router';

@Injectable({
  providedIn: 'root'
})
export class InitializationGuard implements CanActivate {
  constructor(
    private router: Router
  ) {}

  canActivate(): boolean {
    // 先快速检查 localStorage（性能优化）
    const localInitialized = localStorage.getItem('systemInitialized') === 'true';
    if (!localInitialized) {
      this.router.navigate(['/provision']);
      return false;
    }
    // TODO: 后续可增加后端 API 验证（GET /api/system/initialization-status）
    return true;
  }
}
