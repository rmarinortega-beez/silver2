import { CommonModule } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnDestroy, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';

import {
  ReminderButton,
  ReminderButtonAction,
  ReminderDeliveryMode,
  ReminderRecurrenceType,
  ReminderStatus,
  ReminderWeekday,
  WarrenReminder,
  WarrenReminderCommand,
  WarrenRemindersService,
} from './warren-reminders.service';

type ReminderFilter = 'active' | 'recurring' | 'attention' | 'history';

interface ReminderDraft {
  title: string;
  message: string;
  deliveryMode: ReminderDeliveryMode;
  recurrenceType: ReminderRecurrenceType;
  timezone: string;
  scheduledLocalAt: string;
  localTime: string;
  daysOfWeek: ReminderWeekday[];
  monthlyPattern: 'DAY_OF_MONTH' | 'ORDINAL_WEEKDAY';
  dayOfMonth: number;
  ordinal: number;
  weekday: ReminderWeekday;
  buttons: ReminderButton[];
}

const WEEKDAYS: ReminderWeekday[] = [
  'MONDAY',
  'TUESDAY',
  'WEDNESDAY',
  'THURSDAY',
  'FRIDAY',
  'SATURDAY',
  'SUNDAY',
];
const ACTIVE_STATUSES: ReminderStatus[] = ['SCHEDULED', 'PENDING', 'ERROR'];
const POLL_INTERVAL_MS = 30_000;

function browserTimeZone(): string {
  return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
}

function emptyDraft(): ReminderDraft {
  return {
    title: '',
    message: '',
    deliveryMode: 'NOTIFICATION',
    recurrenceType: 'ONCE',
    timezone: browserTimeZone(),
    scheduledLocalAt: '',
    localTime: '09:00',
    daysOfWeek: ['MONDAY'],
    monthlyPattern: 'DAY_OF_MONTH',
    dayOfMonth: 1,
    ordinal: 1,
    weekday: 'MONDAY',
    buttons: [{ label: 'Understood', action: 'ACKNOWLEDGE', snoozeMinutes: null, url: null }],
  };
}

function dateTimeInZone(value: string | null, timezone: string): string {
  if (!value) return '';

  const date = new Date(value);
  if (Number.isNaN(date.valueOf())) return '';

  try {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: timezone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    }).formatToParts(date);
    const values = Object.fromEntries(parts.map(part => [part.type, part.value]));
    return `${values['year']}-${values['month']}-${values['day']}T${values['hour']}:${values['minute']}`;
  } catch {
    return '';
  }
}

function errorMessage(error: unknown, fallback: string): string {
  if (error instanceof HttpErrorResponse) {
    const message = error.error?.message;
    if (typeof message === 'string' && message.trim()) return message;
    return `Warren request failed (HTTP ${error.status}).`;
  }
  return error instanceof Error ? error.message : fallback;
}

@Component({
  selector: 'app-reminders',
  imports: [
    CommonModule,
    FormsModule,
    MatButtonModule,
    MatCardModule,
    MatCheckboxModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    TranslatePipe,
  ],
  templateUrl: './reminders.html',
  styleUrl: './reminders.scss',
})
export class Reminders implements OnInit, OnDestroy {
  private readonly service = inject(WarrenRemindersService);
  private readonly translate = inject(TranslateService);
  private pollId: number | undefined;
  private refreshInFlight = false;
  private editingId: string | null = null;

  readonly reminders = signal<WarrenReminder[]>([]);
  readonly filter = signal<ReminderFilter>('active');
  readonly loading = signal(true);
  readonly saving = signal(false);
  readonly busyId = signal<string | null>(null);
  readonly unavailable = signal(false);
  readonly editorOpen = signal(false);
  readonly error = signal('');
  readonly notice = signal('');
  readonly draft = signal<ReminderDraft>(emptyDraft());
  readonly weekdays = WEEKDAYS;
  readonly activeCount = computed(
    () => this.reminders().filter(reminder => ACTIVE_STATUSES.includes(reminder.status)).length
  );
  readonly recurringCount = computed(
    () =>
      this.reminders().filter(
        reminder => reminder.recurrenceType !== 'ONCE' && ACTIVE_STATUSES.includes(reminder.status)
      ).length
  );
  readonly attentionCount = computed(
    () => this.reminders().filter(reminder => reminder.status === 'ERROR').length
  );
  readonly historyCount = computed(
    () =>
      this.reminders().filter(
        reminder => reminder.status === 'DELIVERED' || reminder.status === 'CANCELLED'
      ).length
  );
  readonly visibleReminders = computed(() =>
    this.reminders().filter(reminder => {
      if (this.filter() === 'active') return ACTIVE_STATUSES.includes(reminder.status);
      if (this.filter() === 'recurring') {
        return reminder.recurrenceType !== 'ONCE' && ACTIVE_STATUSES.includes(reminder.status);
      }
      if (this.filter() === 'attention') return reminder.status === 'ERROR';
      return reminder.status === 'DELIVERED' || reminder.status === 'CANCELLED';
    })
  );

  ngOnInit(): void {
    void this.refresh();
    this.pollId = window.setInterval(() => void this.refresh(false), POLL_INTERVAL_MS);
  }

  ngOnDestroy(): void {
    if (this.pollId !== undefined) window.clearInterval(this.pollId);
  }

  async refresh(showLoading = true): Promise<void> {
    if (this.refreshInFlight) return;
    this.refreshInFlight = true;
    if (showLoading) this.loading.set(true);
    this.error.set('');

    try {
      this.reminders.set(await this.service.list());
      this.unavailable.set(false);
    } catch (error) {
      this.unavailable.set(true);
      this.error.set(errorMessage(error, this.translate.instant('reminders.errors.loadFailed')));
    } finally {
      this.loading.set(false);
      this.refreshInFlight = false;
    }
  }

  newReminder(): void {
    this.editingId = null;
    this.draft.set(emptyDraft());
    this.error.set('');
    this.notice.set('');
    this.editorOpen.set(true);
  }

  editReminder(reminder: WarrenReminder): void {
    const timezone = reminder.timezone || browserTimeZone();
    this.editingId = reminder.id;
    this.draft.set({
      title: reminder.title,
      message: reminder.message,
      deliveryMode: reminder.deliveryMode,
      recurrenceType: reminder.recurrenceType,
      timezone,
      scheduledLocalAt:
        reminder.recurrenceType === 'ONCE' ? dateTimeInZone(reminder.nextAt, timezone) : '',
      localTime: reminder.localTime?.slice(0, 5) || '09:00',
      daysOfWeek: reminder.recurrenceRule.daysOfWeek?.length
        ? [...reminder.recurrenceRule.daysOfWeek]
        : ['MONDAY'],
      monthlyPattern: reminder.recurrenceRule.monthlyPattern || 'DAY_OF_MONTH',
      dayOfMonth: reminder.recurrenceRule.dayOfMonth || 1,
      ordinal: reminder.recurrenceRule.ordinal || 1,
      weekday: reminder.recurrenceRule.weekday || 'MONDAY',
      buttons: reminder.buttons.length
        ? reminder.buttons.map(button => ({ ...button }))
        : [{ label: 'Understood', action: 'ACKNOWLEDGE', snoozeMinutes: null, url: null }],
    });
    this.error.set('');
    this.notice.set('');
    this.editorOpen.set(true);
  }

  closeEditor(): void {
    this.editorOpen.set(false);
    this.error.set('');
  }

  patchDraft(patch: Partial<ReminderDraft>): void {
    this.draft.update(current => ({ ...current, ...patch }));
  }

  toggleWeekday(day: ReminderWeekday, checked: boolean): void {
    const selected = this.draft().daysOfWeek;
    this.patchDraft({
      daysOfWeek: checked ? [...selected, day] : selected.filter(value => value !== day),
    });
  }

  patchButton(index: number, patch: Partial<ReminderButton>): void {
    this.patchDraft({
      buttons: this.draft().buttons.map((button, buttonIndex) =>
        buttonIndex === index ? { ...button, ...patch } : button
      ),
    });
  }

  setButtonAction(index: number, action: ReminderButtonAction): void {
    this.patchButton(index, {
      action,
      snoozeMinutes: action === 'SNOOZE' ? 10 : null,
      url: action === 'OPEN_URL' ? '' : null,
    });
  }

  addButton(): void {
    if (this.draft().buttons.length >= 3) return;
    this.patchDraft({
      buttons: [
        ...this.draft().buttons,
        { label: '', action: 'ACKNOWLEDGE', snoozeMinutes: null, url: null },
      ],
    });
  }

  removeButton(index: number): void {
    this.patchDraft({
      buttons: this.draft().buttons.filter((_button, buttonIndex) => buttonIndex !== index),
    });
  }

  async save(event: SubmitEvent): Promise<void> {
    event.preventDefault();
    const command = this.makeCommand();
    const validationError = this.validate(command);
    if (validationError) {
      this.error.set(validationError);
      return;
    }

    this.saving.set(true);
    this.error.set('');
    this.notice.set('');
    try {
      const saved = this.editingId
        ? await this.service.update(this.editingId, command)
        : await this.service.create(command);
      this.reminders.update(current =>
        current.some(reminder => reminder.id === saved.id)
          ? current.map(reminder => (reminder.id === saved.id ? saved : reminder))
          : [saved, ...current]
      );
      this.editorOpen.set(false);
      this.unavailable.set(false);
      this.notice.set(this.translate.instant('reminders.notice.saved'));
    } catch (error) {
      this.error.set(errorMessage(error, this.translate.instant('reminders.errors.saveFailed')));
    } finally {
      this.saving.set(false);
    }
  }

  async cancelReminder(reminder: WarrenReminder): Promise<void> {
    this.busyId.set(reminder.id);
    this.error.set('');
    this.notice.set('');
    try {
      const cancelled = await this.service.cancel(reminder.id);
      this.reminders.update(current =>
        current.map(item => (item.id === reminder.id ? cancelled : item))
      );
      if (this.editingId === reminder.id) this.closeEditor();
      this.notice.set(
        this.translate.instant('reminders.notice.cancelled', { title: reminder.title })
      );
    } catch (error) {
      this.error.set(errorMessage(error, this.translate.instant('reminders.errors.cancelFailed')));
    } finally {
      this.busyId.set(null);
    }
  }

  scheduleLabel(reminder: WarrenReminder): string {
    const time = reminder.localTime?.slice(0, 5) || '';
    if (reminder.recurrenceType === 'DAILY') {
      return this.translate.instant('reminders.schedule.daily', { time });
    }
    if (reminder.recurrenceType === 'WEEKLY') {
      const days = (reminder.recurrenceRule.daysOfWeek || [])
        .map(day => this.translate.instant(`reminders.weekdays.${day}`))
        .join(', ');
      return this.translate.instant('reminders.schedule.weekly', { days, time });
    }
    if (reminder.recurrenceType === 'MONTHLY') {
      if (reminder.recurrenceRule.monthlyPattern === 'DAY_OF_MONTH') {
        return this.translate.instant('reminders.schedule.monthlyDay', {
          day: reminder.recurrenceRule.dayOfMonth,
          time,
        });
      }
      const ordinal =
        reminder.recurrenceRule.ordinal === -1
          ? this.translate.instant('reminders.ordinal.last')
          : this.translate.instant(`reminders.ordinal.${reminder.recurrenceRule.ordinal || 1}`);
      const weekday = this.translate.instant(
        `reminders.weekdays.${reminder.recurrenceRule.weekday || 'MONDAY'}`
      );
      return this.translate.instant('reminders.schedule.monthlyOrdinal', {
        ordinal,
        weekday,
        time,
      });
    }
    return this.translate.instant('reminders.schedule.once');
  }

  deliveryLabel(mode: ReminderDeliveryMode): string {
    return this.translate.instant(
      mode === 'DIALOG' ? 'reminders.delivery.dialog' : 'reminders.delivery.notification'
    );
  }

  statusLabel(status: ReminderStatus): string {
    return this.translate.instant(`reminders.status.${status}`);
  }

  formatNextDelivery(reminder: WarrenReminder): string {
    if (!reminder.nextAt) {
      return this.translate.instant(
        reminder.status === 'DELIVERED' ? 'reminders.date.delivered' : 'reminders.date.none'
      );
    }

    try {
      return new Intl.DateTimeFormat(undefined, {
        dateStyle: 'medium',
        timeStyle: 'short',
        ...(reminder.timezone ? { timeZone: reminder.timezone } : {}),
      }).format(new Date(reminder.nextAt));
    } catch {
      return new Date(reminder.nextAt).toLocaleString();
    }
  }

  buttonSummary(button: ReminderButton): string {
    const action = this.translate.instant(`reminders.actions.${button.action}`);
    if (button.action === 'SNOOZE') {
      return this.translate.instant('reminders.buttonSummary.snooze', {
        minutes: button.snoozeMinutes,
      });
    }
    if (button.action === 'OPEN_URL') {
      return this.translate.instant('reminders.buttonSummary.openLink');
    }
    return `${button.label} (${action})`;
  }

  buttonSummaries(reminder: WarrenReminder): string {
    return reminder.buttons.map(button => this.buttonSummary(button)).join(' · ');
  }

  private makeCommand(): WarrenReminderCommand {
    const draft = this.draft();
    const command: WarrenReminderCommand = {
      title: draft.title.trim(),
      message: draft.message,
      deliveryMode: draft.deliveryMode,
      recurrenceType: draft.recurrenceType,
      timezone: draft.timezone.trim(),
      buttons: draft.deliveryMode === 'DIALOG' ? draft.buttons : [],
    };

    if (draft.recurrenceType === 'ONCE') {
      command.scheduledLocalAt = draft.scheduledLocalAt;
    } else {
      command.localTime = draft.localTime;
    }

    if (draft.recurrenceType === 'WEEKLY') command.daysOfWeek = draft.daysOfWeek;
    if (draft.recurrenceType === 'MONTHLY') {
      command.monthlyPattern = draft.monthlyPattern;
      if (draft.monthlyPattern === 'DAY_OF_MONTH') command.dayOfMonth = draft.dayOfMonth;
      else {
        command.ordinal = draft.ordinal;
        command.weekday = draft.weekday;
      }
    }
    return command;
  }

  private validate(command: WarrenReminderCommand): string {
    if (!command.title) return this.translate.instant('reminders.errors.titleRequired');
    if (!command.timezone || !Intl.DateTimeFormat().resolvedOptions().timeZone) {
      return this.translate.instant('reminders.errors.timezoneRequired');
    }
    try {
      new Intl.DateTimeFormat('en', { timeZone: command.timezone }).format();
    } catch {
      return this.translate.instant('reminders.errors.timezoneInvalid');
    }
    if (command.recurrenceType === 'ONCE' && !command.scheduledLocalAt) {
      return this.translate.instant('reminders.errors.dateRequired');
    }
    if (command.recurrenceType === 'WEEKLY' && !command.daysOfWeek?.length) {
      return this.translate.instant('reminders.errors.weekdayRequired');
    }
    if (command.deliveryMode === 'DIALOG' && command.buttons.length === 0) {
      return this.translate.instant('reminders.errors.buttonRequired');
    }
    if (
      command.buttons.some(button => button.action === 'OPEN_URL' && !this.isHttpUrl(button.url))
    ) {
      return this.translate.instant('reminders.errors.urlInvalid');
    }
    const labels = command.buttons.map(button => button.label.trim().toLocaleLowerCase());
    if (new Set(labels).size !== labels.length) {
      return this.translate.instant('reminders.errors.buttonLabelsUnique');
    }
    return '';
  }

  private isHttpUrl(value: string | null): boolean {
    if (!value) return false;
    try {
      const protocol = new URL(value).protocol;
      return protocol === 'http:' || protocol === 'https:';
    } catch {
      return false;
    }
  }
}
