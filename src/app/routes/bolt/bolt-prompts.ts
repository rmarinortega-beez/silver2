import { Component, ElementRef, OnDestroy, OnInit, inject, signal, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { RouterLink } from '@angular/router';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';

import {
  BoltApiService,
  BoltPrompt,
  BoltPromptJob,
  ScheduleBoltPromptInput,
} from './bolt-api.service';

type PromptJobTab = 'scheduled' | 'running' | 'failed' | 'finished' | 'cancelled';
type PromptAction =
  { kind: 'run'; job: BoltPromptJob; name: string } | { kind: 'cancel'; job: BoltPromptJob };

const weekdays = [
  { value: 'MONDAY', short: 'Mon' },
  { value: 'TUESDAY', short: 'Tue' },
  { value: 'WEDNESDAY', short: 'Wed' },
  { value: 'THURSDAY', short: 'Thu' },
  { value: 'FRIDAY', short: 'Fri' },
  { value: 'SATURDAY', short: 'Sat' },
  { value: 'SUNDAY', short: 'Sun' },
];

const terminal = new Set<BoltPromptJob['status']>(['COMPLETED', 'FAILED', 'CANCELLED']);

function initialSchedule(): string {
  const date = new Date(Date.now() + 60 * 60 * 1000);
  date.setSeconds(0, 0);
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
  return local.toISOString().slice(0, 16);
}

@Component({
  selector: 'app-bolt-prompts',
  imports: [FormsModule, MatButtonModule, MatCardModule, RouterLink, TranslatePipe],
  templateUrl: './bolt-prompts.html',
  styleUrl: './bolt-prompts.scss',
})
export class BoltPrompts implements OnInit, OnDestroy {
  private readonly api = inject(BoltApiService);
  private readonly translate = inject(TranslateService);
  private readonly actionDialog = viewChild<ElementRef<HTMLDialogElement>>('actionDialog');
  private timer: number | null = null;
  private readonly manualRunIds = new Set<string>();

  readonly prompts = signal<BoltPrompt[]>([]);
  readonly jobs = signal<BoltPromptJob[]>([]);
  readonly selectedTab = signal<PromptJobTab>('scheduled');
  readonly name = signal('');
  readonly promptText = signal('');
  readonly editingId = signal<string | null>(null);
  readonly selectedPromptId = signal('');
  readonly scheduledAt = signal(initialSchedule());
  readonly recurrenceType = signal<BoltPromptJob['recurrenceType']>('ONCE');
  readonly timezone = signal(Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC');
  readonly localTime = signal(initialSchedule().slice(11, 16));
  readonly daysOfWeek = signal<string[]>(['MONDAY']);
  readonly monthlyPattern = signal<'DAY_OF_MONTH' | 'ORDINAL_WEEKDAY'>('DAY_OF_MONTH');
  readonly dayOfMonth = signal(1);
  readonly ordinal = signal(1);
  readonly weekday = signal('MONDAY');
  readonly loading = signal(true);
  readonly busy = signal(false);
  readonly error = signal('');
  readonly notice = signal('');
  readonly pendingAction = signal<PromptAction | null>(null);

  readonly promptTabs: PromptJobTab[] = ['scheduled', 'running', 'failed', 'finished', 'cancelled'];
  private initialManualHistoryHandled = false;

  visibleJobs(): BoltPromptJob[] {
    return this.jobsForTab(this.selectedTab());
  }

  private jobsForTab(tab: PromptJobTab): BoltPromptJob[] {
    const jobs = this.jobs();
    switch (tab) {
      case 'scheduled':
        return jobs.filter(job => job.status === 'SCHEDULED');
      case 'running':
        return jobs.filter(job => job.status === 'RUNNING');
      case 'failed':
        return jobs.filter(job => job.status === 'FAILED');
      case 'finished':
        return jobs.filter(job => job.status === 'COMPLETED');
      case 'cancelled':
        return jobs.filter(job => job.status === 'CANCELLED');
    }
  }

  async ngOnInit(): Promise<void> {
    await this.refresh();
    this.timer = window.setInterval(() => void this.poll(), 15_000);
  }

  ngOnDestroy(): void {
    if (this.timer !== null) window.clearInterval(this.timer);
  }

  async refresh(): Promise<void> {
    this.loading.set(true);
    this.error.set('');
    try {
      await this.load();
    } catch (error) {
      this.error.set(this.errorMessage(error));
    } finally {
      this.loading.set(false);
    }
  }

  private async poll(): Promise<void> {
    try {
      const [prompts, jobs] = await Promise.all([this.api.getPrompts(), this.api.getPromptJobs()]);
      this.prompts.set(prompts);
      this.jobs.set(jobs);
      this.selectValidPrompt(prompts);
      this.selectRecentManualResult(jobs);
      const completedManual = jobs.find(
        job => this.manualRunIds.has(job.id) && terminal.has(job.status)
      );
      if (completedManual) {
        this.manualRunIds.delete(completedManual.id);
        this.selectedTab.set(completedManual.status === 'FAILED' ? 'failed' : 'finished');
        this.notice.set(
          this.translate.instant(
            completedManual.status === 'FAILED'
              ? 'boltPrompts.manualFailed'
              : 'boltPrompts.manualCompleted'
          )
        );
      }
    } catch {
      // Keep the last known state during a transient polling failure.
    }
  }

  private async load(): Promise<void> {
    const [prompts, jobs] = await Promise.all([this.api.getPrompts(), this.api.getPromptJobs()]);
    this.prompts.set(prompts);
    this.jobs.set(jobs);
    this.selectValidPrompt(prompts);
    this.selectRecentManualResult(jobs);
  }

  private selectRecentManualResult(jobs: BoltPromptJob[]): void {
    if (this.initialManualHistoryHandled) return;
    this.initialManualHistoryHandled = true;
    const cutoff = Date.now() - 24 * 60 * 60 * 1000;
    const recent = jobs
      .filter(
        job =>
          this.isManualRun(job) &&
          ['COMPLETED', 'FAILED'].includes(job.status) &&
          Date.parse(job.createdAt) >= cutoff
      )
      .sort((left, right) => right.createdAt.localeCompare(left.createdAt))[0];
    if (recent) this.selectedTab.set(recent.status === 'FAILED' ? 'failed' : 'finished');
  }

  private selectValidPrompt(prompts: BoltPrompt[]): void {
    if (!prompts.some(prompt => prompt.id === this.selectedPromptId())) {
      this.selectedPromptId.set(prompts[0]?.id ?? '');
    }
  }

  resetEditor(): void {
    this.editingId.set(null);
    this.name.set('');
    this.promptText.set('');
    this.notice.set('');
  }

  editPrompt(prompt: BoltPrompt): void {
    this.editingId.set(prompt.id);
    this.name.set(prompt.name);
    this.promptText.set(prompt.prompt);
    this.error.set('');
    this.notice.set('');
  }

  async savePrompt(event: Event): Promise<void> {
    event.preventDefault();
    if (this.busy()) return;
    this.busy.set(true);
    this.error.set('');
    this.notice.set('');
    try {
      const saved = await this.api.savePrompt({
        ...(this.editingId() ? { id: this.editingId()! } : {}),
        name: this.name().trim(),
        prompt: this.promptText(),
      });
      this.prompts.update(prompts =>
        [...prompts.filter(item => item.id !== saved.id), saved].sort((a, b) =>
          a.name.localeCompare(b.name)
        )
      );
      this.selectedPromptId.set(saved.id);
      this.editingId.set(saved.id);
      this.name.set(saved.name);
      this.promptText.set(saved.prompt);
      this.notice.set(
        this.translate.instant('boltPrompts.promptSaved', {
          name: saved.name,
          version: saved.version,
        })
      );
    } catch (error) {
      this.error.set(this.errorMessage(error));
    } finally {
      this.busy.set(false);
    }
  }

  toggleWeekday(value: string): void {
    this.daysOfWeek.update(days =>
      days.includes(value) ? days.filter(day => day !== value) : [...days, value]
    );
  }

  async schedulePrompt(event: Event): Promise<void> {
    event.preventDefault();
    if (!this.selectedPromptId() || this.busy()) return;
    if (this.recurrenceType() === 'WEEKLY' && this.daysOfWeek().length === 0) {
      this.error.set(this.translate.instant('boltPrompts.chooseWeekday'));
      return;
    }
    this.busy.set(true);
    this.error.set('');
    this.notice.set('');
    try {
      const input: ScheduleBoltPromptInput =
        this.recurrenceType() === 'ONCE'
          ? {
              promptId: this.selectedPromptId(),
              recurrenceType: 'ONCE',
              scheduledAt: new Date(this.scheduledAt()).toISOString(),
            }
          : {
              promptId: this.selectedPromptId(),
              recurrenceType: this.recurrenceType(),
              timezone: this.timezone(),
              localTime: this.localTime(),
              ...(this.recurrenceType() === 'WEEKLY' ? { daysOfWeek: this.daysOfWeek() } : {}),
              ...(this.recurrenceType() === 'MONTHLY'
                ? {
                    monthlyPattern: this.monthlyPattern(),
                    ...(this.monthlyPattern() === 'DAY_OF_MONTH'
                      ? { dayOfMonth: this.dayOfMonth() }
                      : { ordinal: this.ordinal(), weekday: this.weekday() }),
                  }
                : {}),
            };
      const job = await this.api.schedulePrompt(input);
      this.jobs.update(jobs => [job, ...jobs.filter(item => item.id !== job.id)]);
      this.selectedTab.set('scheduled');
      this.notice.set(
        this.translate.instant('boltPrompts.promptScheduled', {
          name: this.promptName(job.promptId),
        })
      );
    } catch (error) {
      this.error.set(this.errorMessage(error));
    } finally {
      this.busy.set(false);
    }
  }

  requestRunNow(job: BoltPromptJob): void {
    this.pendingAction.set({
      kind: 'run',
      job,
      name: this.promptName(job.promptId),
    });
    this.openActionDialog();
  }

  requestCancel(job: BoltPromptJob): void {
    this.pendingAction.set({ kind: 'cancel', job });
    this.openActionDialog();
  }

  cancelAction(): void {
    const dialog = this.actionDialog()?.nativeElement;
    if (dialog?.open) dialog.close();
    this.pendingAction.set(null);
  }

  private openActionDialog(): void {
    const dialog = this.actionDialog()?.nativeElement;
    if (dialog && !dialog.open) dialog.showModal();
  }

  async confirmAction(): Promise<void> {
    const action = this.pendingAction();
    if (!action || this.busy()) return;
    this.busy.set(true);
    this.error.set('');
    this.notice.set('');
    try {
      const job =
        action.kind === 'run'
          ? await this.api.runPromptNow(action.job.id)
          : await this.api.cancelPromptJob(action.job.id);
      if (action.kind === 'run') this.manualRunIds.add(job.id);
      this.jobs.update(jobs => [job, ...jobs.filter(item => item.id !== job.id)]);
      this.selectedTab.set(action.kind === 'run' ? 'running' : 'cancelled');
      this.notice.set(
        this.translate.instant(
          action.kind === 'run' ? 'boltPrompts.manualStarted' : 'boltPrompts.promptCancelled',
          { name: action.kind === 'run' ? action.name : this.promptName(job.promptId) }
        )
      );
      this.cancelAction();
    } catch (error) {
      this.error.set(this.errorMessage(error));
    } finally {
      this.busy.set(false);
    }
  }

  promptName(id: string): string {
    return this.prompts().find(prompt => prompt.id === id)?.name ?? id;
  }

  tabCount(tab: PromptJobTab): number {
    return this.jobsForTab(tab).length;
  }

  statusLabel(status: BoltPromptJob['status']): string {
    return this.translate.instant(`boltPrompts.status.${status}`);
  }

  isManualRun(job: BoltPromptJob): boolean {
    return job.recurrenceType === 'ONCE' && job.scheduledAt === job.createdAt;
  }

  recurrenceLabel(job: BoltPromptJob): string {
    const time = job.localTime?.slice(0, 5) ?? '';
    if (job.recurrenceType === 'ONCE') return this.translate.instant('boltPrompts.once');
    if (job.recurrenceType === 'DAILY') {
      return this.translate.instant('boltPrompts.dailyAt', {
        time,
        timezone: job.timezone ?? '',
      });
    }
    if (job.recurrenceType === 'WEEKLY') {
      const days = (job.recurrenceRule.daysOfWeek ?? [])
        .map(value => weekdays.find(day => day.value === value)?.short ?? value)
        .join(', ');
      return this.translate.instant('boltPrompts.weeklyAt', {
        days,
        time,
        timezone: job.timezone ?? '',
      });
    }
    if (job.recurrenceRule.monthlyPattern === 'ORDINAL_WEEKDAY') {
      const ordinal =
        job.recurrenceRule.ordinal === -1
          ? this.translate.instant('boltPrompts.last')
          : this.translate.instant('boltPrompts.ordinal', {
              ordinal: job.recurrenceRule.ordinal ?? 1,
            });
      return this.translate.instant('boltPrompts.monthlyOrdinalAt', {
        ordinal,
        weekday: job.recurrenceRule.weekday ?? '',
        time,
        timezone: job.timezone ?? '',
      });
    }
    return this.translate.instant('boltPrompts.monthlyDayAt', {
      day: job.recurrenceRule.dayOfMonth ?? '',
      time,
      timezone: job.timezone ?? '',
    });
  }

  formatDate(date: string): string {
    return new Intl.DateTimeFormat(undefined, {
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(new Date(date));
  }

  private errorMessage(error: unknown): string {
    return error instanceof Error
      ? error.message
      : this.translate.instant('boltPrompts.errors.request');
  }
}
