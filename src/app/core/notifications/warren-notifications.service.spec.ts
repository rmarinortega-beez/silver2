import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';

import { environment } from '@env/environment';
import { WarrenNotificationsService } from './warren-notifications.service';

describe('WarrenNotificationsService', () => {
  let service: WarrenNotificationsService;
  let httpMock: HttpTestingController;
  const apiUrl = `${environment.warrenApiUrl}/api/notifications/work-items`;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(WarrenNotificationsService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpMock.verify());

  it('loads Warren work-item notifications and unread count', async () => {
    const response = {
      items: [
        {
          id: 'notification-1',
          providerId: 'provider-1',
          projectId: 'project-1',
          externalId: 'story-1',
          displayId: 'US-1',
          title: 'Story title',
          changes: [],
          detectedAt: '2026-11-26T10:00:00Z',
          readAt: null,
        },
      ],
      unreadCount: 1,
    };

    const refresh = service.refresh();
    const request = httpMock.expectOne(`${apiUrl}?limit=50`);
    expect(request.request.method).toBe('GET');
    request.flush(response);
    await refresh;

    expect(service.notifications()).toEqual(response);
    expect(service.unavailable()).toBe(false);
  });

  it('marks a notification read in Warren before updating the local unread count', async () => {
    const notification = {
      id: 'notification/1',
      providerId: 'provider-1',
      projectId: 'project-1',
      externalId: 'story-1',
      displayId: 'US-1',
      title: 'Story title',
      changes: [],
      detectedAt: '2026-11-26T10:00:00Z',
      readAt: null,
    };
    service.notifications.set({ items: [notification], unreadCount: 1 });

    const markRead = service.markRead(notification);
    const request = httpMock.expectOne(`${apiUrl}/notification%2F1/read`);
    expect(request.request.method).toBe('PATCH');
    request.flush(null);
    await markRead;

    expect(service.notifications().unreadCount).toBe(0);
    expect(service.notifications().items[0].readAt).not.toBeNull();
  });
});
