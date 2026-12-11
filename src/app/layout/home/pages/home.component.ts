import { Component } from '@angular/core';
import { RouterOutlet, Router } from '@angular/router';
import { CommonModule } from '@angular/common';
import { HeaderComponent } from '../components/header/header.component';
import { FooterComponent } from '../components/footer/footer.component';
import { SidebarComponent } from '../components/sidebar/sidebar.component';

@Component({
  selector: 'app-home',
  standalone: true,
  imports: [
    CommonModule,
    RouterOutlet,
    HeaderComponent,
    FooterComponent,
    SidebarComponent
  ],
  templateUrl: './home.component.html',
  styleUrls: ['./home.component.scss']
})
export class HomeComponent {
  drawerVisible = false;
  currentPageTitle = '首页';
  currentPageIcon = 'home';

  constructor(private router: Router) {}

  toggleDrawer() {
    this.drawerVisible = !this.drawerVisible;
  }

  onDrawerVisibleChange(visible: boolean) {
    this.drawerVisible = visible;
  }

  onMenuSelected(menuItem: any) {
    this.currentPageTitle = menuItem.label;
    this.currentPageIcon = menuItem.icon;
    
    // 如果有路由，则进行跳转
    if (menuItem.route) {
      this.router.navigate([menuItem.route]);
    }
  }
}