import { Component } from '@angular/core';
import { ButtonDirective } from 'primeng/button';
import { Card } from 'primeng/card';
import { InputText } from 'primeng/inputtext';
import { FormsModule } from '@angular/forms';

@Component({
  selector: 'app-prime-test',
  standalone: true,
  imports: [ButtonDirective, Card, InputText, FormsModule],
  templateUrl: './prime-test.component.html',
  styleUrl: './prime-test.component.scss'
})
export class PrimeTestComponent {
  inputValue: string = '';
  
  showMessage() {
    alert('PrimeNG is working! Theme: Aura');
  }
}
