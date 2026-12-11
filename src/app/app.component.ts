import { Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { ToastModule } from 'primeng/toast';
import { ReauthModalComponent } from '@core/auth/reauth-modal.component';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, ToastModule, ReauthModalComponent],
  templateUrl: './app.component.html',
  styleUrl: './app.component.scss'
})
export class AppComponent {
  title = 'gateway-console';
}
