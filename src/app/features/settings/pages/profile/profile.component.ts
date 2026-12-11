import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterOutlet, ActivatedRoute } from '@angular/router';
import { TabMenuModule } from 'primeng/tabmenu';

@Component({
  selector: 'app-profile',
  standalone: true,
  imports: [CommonModule, RouterOutlet, TabMenuModule],
  templateUrl: './profile.component.html',
  styleUrls: ['./profile.component.scss']
})
export class ProfileComponent implements OnInit {
  currentRoute: string = '';

  items = [
    {
      label: '个人资料',
      icon: 'pi pi-user',
      routerLink: 'personal-info'
    },
    {
      label: '安全设置',
      icon: 'pi pi-lock',
      routerLink: 'security'
    },
    {
      label: '修改初始化口令',
      icon: 'pi pi-key',
      routerLink: 'provision-keys'
    }
  ];

  constructor(
    private router: Router,
    private route: ActivatedRoute
  ) {}

  ngOnInit(): void {
    this.route.url.subscribe(url => {
      if (url.length > 0) {
        this.currentRoute = url[0].path;
      } else {
        this.currentRoute = 'personal-info';
        this.router.navigate(['profile/personal-info']);
      }
    });
  }

  navigateTo(route: string): void {
    this.router.navigate(['profile', route]);
  }

  isActive(route: string): boolean {
    return this.currentRoute === route;
  }

  getActiveItem(): any {
    return this.items.find(item => item.routerLink === this.currentRoute);
  }

  onTabChange(event: any): void {
    const activeItem = event.value;
    this.router.navigate(['profile', activeItem.routerLink]);
  }
}
