import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';

import { environment } from '@env/environment';
import { WarrenReminderCommand, WarrenRemindersService } from './warren-reminders.service';

describe('WarrenRemindersService', () => {
  let service: WarrenRemindersService;
  let httpMock: HttpTestingController;
  const remindersUrl = `${environment.warrenApiUrl}/api/personal-planning/reminders`;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(WarrenRemindersService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpMock.verify());

  it('lists reminders from Warren', async () => {
    const reminders = [{ id: 'reminder-1', title: 'Take a break' }];
    const result = service.list();
    const request = httpMock.expectOne(remindersUrl);
    expect(request.request.method).toBe('GET');
    request.flush(reminders);
    const loaded = await result;
    expect(loaded.length).toBe(1);
    expect(loaded[0].id).toBe('reminder-1');
  });

  it('creates recurrence and dialog settings in Warren', async () => {
    const command: WarrenReminderCommand = {
      title: 'Water plants',
      message: 'Check the soil',
      deliveryMode: 'DIALOG',
      recurrenceType: 'WEEKLY',
      timezone: 'Europe/Madrid',
      daysOfWeek: ['MONDAY', 'FRIDAY'],
      buttons: [{ label: 'Later', action: 'SNOOZE', snoozeMinutes: 10, url: null }],
    };
    const result = service.create(command);
    const request = httpMock.expectOne(remindersUrl);
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual(command);
    request.flush({ id: 'reminder-1', ...command, status: 'SCHEDULED' });
    const saved = await result;
    expect(saved.id).toBe('reminder-1');
    expect(saved.status).toBe('SCHEDULED');
  });

  it('updates and cancels encoded reminder identifiers', async () => {
    const command: WarrenReminderCommand = {
      title: 'Updated title',
      message: '',
      deliveryMode: 'NOTIFICATION',
      recurrenceType: 'ONCE',
      timezone: 'UTC',
      scheduledLocalAt: '2026-12-01T09:30',
      buttons: [],
    };

    const update = service.update('reminder/1', command);
    const updateRequest = httpMock.expectOne(`${remindersUrl}/reminder%2F1`);
    expect(updateRequest.request.method).toBe('PUT');
    updateRequest.flush({ id: 'reminder/1', ...command, status: 'SCHEDULED' });
    expect((await update).title).toBe(command.title);

    const cancel = service.cancel('reminder/1');
    const cancelRequest = httpMock.expectOne(`${remindersUrl}/reminder%2F1`);
    expect(cancelRequest.request.method).toBe('DELETE');
    cancelRequest.flush({ id: 'reminder/1', status: 'CANCELLED' });
    expect((await cancel).status).toBe('CANCELLED');
  });
});
