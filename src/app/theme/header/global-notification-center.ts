import {
  Component,
  ElementRef,
  HostListener,
  OnDestroy,
  OnInit,
  inject,
  signal,
} from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { TranslatePipe } from '@ngx-translate/core';

import {
  WarrenNotificationsService,
  WorkItemChangeNotification,
} from '@core/notifications/warren-notifications.service';

@Component({
  selector: 'app-global-notification-center',
  templateUrl: './global-notification-center.html',
  styleUrl: './global-notification-center.scss',
  imports: [MatButtonModule, MatIconModule, TranslatePipe],
})
export class GlobalNotificationCenter implements OnInit, OnDestroy {
  readonly notifications = inject(WarrenNotificationsService);
  readonly open = signal(false);
  readonly expandedId = signal<string | null>(null);
  private readonly host = inject(ElementRef<HTMLElement>);

  ngOnInit() {
    this.notifications.startPolling();
  }

  ngOnDestroy() {
    this.notifications.stopPolling();
  }

  @HostListener('document:pointerdown', ['$event'])
  closeOnOutsidePointer(event: PointerEvent) {
    if (this.open() && !this.host.nativeElement.contains(event.target as Node)) {
      this.open.set(false);
    }
  }

  @HostListener('document:keydown.escape')
  closeOnEscape() {
    if (!this.open()) return;

    this.open.set(false);
    const trigger = this.host.nativeElement.querySelector(
      '.notification-trigger'
    ) as HTMLButtonElement | null;
    trigger?.focus();
  }

  toggle() {
    this.open.update(value => !value);
    if (this.open()) void this.notifications.refresh();
  }

  async toggleNotification(notification: WorkItemChangeNotification) {
    this.expandedId.update(current => (current === notification.id ? null : notification.id));
    await this.notifications.markRead(notification);
  }

  formatDetectedAt(value: string) {
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? value : date.toLocaleString();
  }
}
