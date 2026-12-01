import { HttpClient } from '@angular/common/http';
import { Service, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';

import { environment } from '@env/environment';

export type ReminderDeliveryMode = 'NOTIFICATION' | 'DIALOG';
export type ReminderRecurrenceType = 'ONCE' | 'DAILY' | 'WEEKLY' | 'MONTHLY';
export type ReminderWeekday =
  'MONDAY' | 'TUESDAY' | 'WEDNESDAY' | 'THURSDAY' | 'FRIDAY' | 'SATURDAY' | 'SUNDAY';
export type ReminderButtonAction = 'ACKNOWLEDGE' | 'SNOOZE' | 'CANCEL_REMINDER' | 'OPEN_URL';
export type ReminderStatus = 'SCHEDULED' | 'PENDING' | 'ERROR' | 'DELIVERED' | 'CANCELLED';

export interface ReminderRecurrenceRule {
  daysOfWeek?: ReminderWeekday[];
  monthlyPattern?: 'DAY_OF_MONTH' | 'ORDINAL_WEEKDAY';
  dayOfMonth?: number | null;
  ordinal?: number | null;
  weekday?: ReminderWeekday | null;
}

export interface ReminderButton {
  label: string;
  action: ReminderButtonAction;
  snoozeMinutes: number | null;
  url: string | null;
}

export interface WarrenReminder {
  id: string;
  title: string;
  message: string;
  deliveryMode: ReminderDeliveryMode;
  recurrenceType: ReminderRecurrenceType;
  recurrenceRule: ReminderRecurrenceRule;
  timezone: string | null;
  localTime: string | null;
  nextAt: string | null;
  status: ReminderStatus;
  buttons: ReminderButton[];
  lastError: string | null;
  createdAt: string;
  updatedAt: string;
  deliveredAt: string | null;
}

export interface WarrenReminderCommand {
  title: string;
  message: string;
  deliveryMode: ReminderDeliveryMode;
  recurrenceType: ReminderRecurrenceType;
  scheduledLocalAt?: string;
  localTime?: string;
  timezone: string;
  daysOfWeek?: ReminderWeekday[];
  monthlyPattern?: 'DAY_OF_MONTH' | 'ORDINAL_WEEKDAY';
  dayOfMonth?: number | null;
  ordinal?: number | null;
  weekday?: ReminderWeekday | null;
  buttons: ReminderButton[];
}

const REMINDERS_URL = `${environment.warrenApiUrl}/api/personal-planning/reminders`;

@Service()
export class WarrenRemindersService {
  private readonly http = inject(HttpClient);

  list(): Promise<WarrenReminder[]> {
    return firstValueFrom(this.http.get<WarrenReminder[]>(REMINDERS_URL));
  }

  create(command: WarrenReminderCommand): Promise<WarrenReminder> {
    return firstValueFrom(this.http.post<WarrenReminder>(REMINDERS_URL, command));
  }

  update(id: string, command: WarrenReminderCommand): Promise<WarrenReminder> {
    return firstValueFrom(
      this.http.put<WarrenReminder>(`${REMINDERS_URL}/${encodeURIComponent(id)}`, command)
    );
  }

  cancel(id: string): Promise<WarrenReminder> {
    return firstValueFrom(
      this.http.delete<WarrenReminder>(`${REMINDERS_URL}/${encodeURIComponent(id)}`)
    );
  }
}
