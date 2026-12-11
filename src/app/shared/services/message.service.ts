import { Injectable } from '@angular/core';
import { BehaviorSubject, Observable } from 'rxjs';

@Injectable({
  providedIn: 'root'
})
export class MessageService {
  private messageSubject = new BehaviorSubject<{ type: string; title: string; content: string } | null>(null);
  
  public message$: Observable<{ type: string; title: string; content: string } | null> = this.messageSubject.asObservable();
  
  constructor() { }
  
  showSuccess(title: string, content: string): void {
    this.messageSubject.next({ type: 'success', title, content });
    setTimeout(() => this.clearMessage(), 3000);
  }
  
  showError(title: string, content: string): void {
    this.messageSubject.next({ type: 'error', title, content });
    setTimeout(() => this.clearMessage(), 5000);
  }
  
  showWarning(title: string, content: string): void {
    this.messageSubject.next({ type: 'warning', title, content });
    setTimeout(() => this.clearMessage(), 4000);
  }
  
  showInfo(title: string, content: string): void {
    this.messageSubject.next({ type: 'info', title, content });
    setTimeout(() => this.clearMessage(), 3000);
  }
  
  clearMessage(): void {
    this.messageSubject.next(null);
  }
}