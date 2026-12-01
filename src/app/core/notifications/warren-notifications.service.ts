import { HttpClient } from '@angular/common/http';
import { Service, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';

import { environment } from '@env/environment';

export interface WorkItemFieldChange {
  field: string;
  from: string;
  to: string;
}

export interface WorkItemChangeNotification {
  id: string;
  providerId: string;
  projectId: string;
  externalId: string;
  displayId: string;
  title: string;
  changes: WorkItemFieldChange[];
  detectedAt: string;
  readAt: string | null;
}

export interface WorkItemNotificationList {
  items: WorkItemChangeNotification[];
  unreadCount: number;
}

const EMPTY_NOTIFICATIONS: WorkItemNotificationList = { items: [], unreadCount: 0 };
const POLL_INTERVAL_MS = 30_000;

@Service()
export class WarrenNotificationsService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = `${environment.warrenApiUrl}/api/notifications/work-items`;
  private pollId: number | undefined;
  private refreshInFlight = false;

  readonly notifications = signal(EMPTY_NOTIFICATIONS);
  readonly loading = signal(false);
  readonly unavailable = signal(false);

  startPolling() {
    if (this.pollId !== undefined) return;

    void this.refresh();
    this.pollId = window.setInterval(() => void this.refresh(), POLL_INTERVAL_MS);
  }

  stopPolling() {
    if (this.pollId === undefined) return;

    window.clearInterval(this.pollId);
    this.pollId = undefined;
  }

  async refresh() {
    if (this.refreshInFlight) return;
    this.refreshInFlight = true;
    this.loading.set(true);

    try {
      const result = await firstValueFrom(
        this.http.get<WorkItemNotificationList>(this.apiUrl, { params: { limit: 50 } })
      );
      this.notifications.set(result);
      this.unavailable.set(false);
    } catch {
      this.unavailable.set(true);
    } finally {
      this.loading.set(false);
      this.refreshInFlight = false;
    }
  }

  async markRead(notification: WorkItemChangeNotification) {
    if (notification.readAt) return;

    try {
      await firstValueFrom(
        this.http.patch<void>(`${this.apiUrl}/${encodeURIComponent(notification.id)}/read`, null)
      );
      this.notifications.update(current => ({
        ...current,
        unreadCount: Math.max(0, current.unreadCount - 1),
        items: current.items.map(item =>
          item.id === notification.id ? { ...item, readAt: new Date().toISOString() } : item
        ),
      }));
    } catch {
      this.unavailable.set(true);
    }
  }
}
