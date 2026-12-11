import { Injectable } from '@angular/core';
import { CanActivate, Router } from '@angular/router';
import { Observable } from 'rxjs';
import { ProvisionService } from '@features/provision/services';

@Injectable({
  providedIn: 'root'
})
export class ProvisionGuard implements CanActivate {
  constructor(
    private provisionService: ProvisionService,
    private router: Router
  ) {}

  canActivate(): Observable<boolean> | Promise<boolean> | boolean {
    const isVerified = this.provisionService.isProvisionVerified();
    if (isVerified) {
      return true;
    } else {
      this.router.navigate(['/provision']);
      return false;
    }
  }
}
