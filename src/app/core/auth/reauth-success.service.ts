import { Injectable } from '@angular/core';
import { Subject } from 'rxjs';

@Injectable({
  providedIn: 'root'
})
export class ReauthSuccessService {
  private reauthSuccessSubject = new Subject<void>();

  reauthSuccess$ = this.reauthSuccessSubject.asObservable();

  notifyReauthSuccess(): void {
    this.reauthSuccessSubject.next();
  }
}
