import { Injectable } from '@angular/core';
import { Subject } from 'rxjs';

@Injectable({
  providedIn: 'root'
})
export class ReauthModalService {
  private showSubject = new Subject<void>();
  private hideSubject = new Subject<void>();

  show$ = this.showSubject.asObservable();
  hide$ = this.hideSubject.asObservable();

  show(): void {
    this.showSubject.next();
  }

  hide(): void {
    this.hideSubject.next();
  }
}
