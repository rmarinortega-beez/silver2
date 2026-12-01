import { Component, OnDestroy, OnInit, ElementRef, inject, signal, viewChild } from '@angular/core';
import { CurrencyPipe, DecimalPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { RouterLink } from '@angular/router';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';

import { BoltApiService, BoltJob, BoltWorkspaceSettings } from './bolt-api.service';

type JobTab = 'pending' | 'finished' | 'cancelled';
type PendingAction =
  { kind: 'confirm'; job: BoltJob; actionKey: string } | { kind: 'cancel'; job: BoltJob };

function initialSchedule(): string {
  const date = new Date(Date.now() + 24 * 60 * 60 * 1000);
  date.setHours(3, 0, 0, 0);
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
  return local.toISOString().slice(0, 16);
}

@Component({
  selector: 'app-bolt',
  imports: [
    CurrencyPipe,
    DecimalPipe,
    FormsModule,
    MatButtonModule,
    MatCardModule,
    RouterLink,
    TranslatePipe,
  ],
  templateUrl: './bolt.html',
  styleUrl: './bolt.scss',
})
export class Bolt implements OnInit, OnDestroy {
  private readonly api = inject(BoltApiService);
  private readonly translate = inject(TranslateService);
  private readonly actionDialog = viewChild<ElementRef<HTMLDialogElement>>('actionDialog');
  private timer: number | null = null;

  readonly jobs = signal<BoltJob[]>([]);
  readonly selectedTab = signal<JobTab>('pending');
  readonly manifestPath = signal('');
  readonly scheduledAt = signal(initialSchedule());
  readonly settings = signal<BoltWorkspaceSettings>({ roots: [], repositories: [] });
  readonly newRoot = signal('');
  readonly newRepository = signal('');
  readonly loading = signal(true);
  readonly settingsReady = signal(false);
  readonly busy = signal(false);
  readonly error = signal('');
  readonly notice = signal('');
  readonly pendingAction = signal<PendingAction | null>(null);

  readonly visibleJobs = () => {
    return this.jobsForTab(this.selectedTab());
  };

  private jobsForTab(tab: JobTab): BoltJob[] {
    const jobs = this.jobs();
    switch (tab) {
      case 'pending':
        return jobs.filter(job => job.status !== 'COMPLETED' && job.status !== 'CANCELLED');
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
      const [jobs, settings] = await Promise.all([
        this.api.listJobs(),
        this.api.getWorkspaceSettings(),
      ]);
      this.jobs.set(jobs);
      this.settings.set(settings);
      this.settingsReady.set(true);
    } catch (error) {
      this.error.set(this.errorMessage(error));
    } finally {
      this.loading.set(false);
    }
  }

  private async poll(): Promise<void> {
    try {
      this.jobs.set(await this.api.listJobs());
    } catch {
      // Keep the last known job state; polling must not hide a prior page error or notice.
    }
  }

  async createJob(event: Event): Promise<void> {
    event.preventDefault();
    if (this.busy()) return;
    this.busy.set(true);
    this.error.set('');
    this.notice.set('');
    try {
      const job = await this.api.createJob({
        manifestPath: this.manifestPath().trim(),
        scheduledAt: new Date(this.scheduledAt()).toISOString(),
      });
      this.jobs.update(jobs => [job, ...jobs.filter(item => item.id !== job.id)]);
      this.notice.set(this.translate.instant('bolt.planValidated', { id: job.plan.developmentId }));
      this.manifestPath.set('');
    } catch (error) {
      this.error.set(this.errorMessage(error));
    } finally {
      this.busy.set(false);
    }
  }

  requestConfirmation(job: BoltJob): void {
    if (!job.waitingFor || this.busy()) return;
    this.pendingAction.set({ kind: 'confirm', job, actionKey: job.waitingFor });
    this.actionDialog()?.nativeElement.showModal();
  }

  requestCancellation(job: BoltJob): void {
    if (this.busy()) return;
    this.pendingAction.set({ kind: 'cancel', job });
    this.actionDialog()?.nativeElement.showModal();
  }

  closeActionDialog(dialog: HTMLDialogElement): void {
    this.pendingAction.set(null);
    if (dialog.open) dialog.close();
  }

  async confirmAction(dialog: HTMLDialogElement): Promise<void> {
    const pending = this.pendingAction();
    if (!pending || this.busy()) return;
    this.busy.set(true);
    this.error.set('');
    this.notice.set('');
    try {
      const updated =
        pending.kind === 'confirm'
          ? await this.api.confirmAction(pending.job, pending.actionKey)
          : await this.api.cancelJob(pending.job.id);
      this.replaceJob(updated);
      if (pending.kind === 'confirm') {
        this.notice.set(
          updated.waitingFor === pending.actionKey
            ? this.translate.instant('bolt.confirmationRecorded', {
                count: updated.waitingForConfirmations,
                action: pending.actionKey,
              })
            : this.translate.instant('bolt.actionConfirmed', {
                action: pending.actionKey,
                next: updated.waitingFor ?? '',
              })
        );
      } else {
        this.notice.set(this.translate.instant('bolt.jobCancelled'));
      }
      this.closeActionDialog(dialog);
    } catch (error) {
      this.error.set(this.errorMessage(error));
    } finally {
      this.busy.set(false);
    }
  }

  updateRootSettings(roots: string[]): void {
    this.settings.update(settings => ({ ...settings, roots }));
  }

  updateRepositorySettings(repositories: string[]): void {
    this.settings.update(settings => ({ ...settings, repositories }));
  }

  addRoot(event: Event): void {
    event.preventDefault();
    const value = this.newRoot().trim();
    if (!value) return;
    if (this.settings().roots.includes(value)) {
      this.error.set(this.translate.instant('bolt.duplicateWorkspace'));
      return;
    }
    this.updateRootSettings([...this.settings().roots, value]);
    this.newRoot.set('');
    this.error.set('');
  }

  addRepository(event: Event): void {
    event.preventDefault();
    const value = this.newRepository().trim().toLowerCase();
    if (!value) return;
    if (this.settings().repositories.includes(value)) {
      this.error.set(this.translate.instant('bolt.duplicateRepository'));
      return;
    }
    this.updateRepositorySettings([...this.settings().repositories, value]);
    this.newRepository.set('');
    this.error.set('');
  }

  async saveSettings(): Promise<void> {
    if (this.busy() || !this.settingsReady()) return;
    if (
      this.settings().repositories.length === 0 &&
      !window.confirm(this.translate.instant('bolt.confirmUnrestrictedRepositories'))
    ) {
      return;
    }
    this.busy.set(true);
    this.error.set('');
    this.notice.set('');
    try {
      this.settings.set(await this.api.saveWorkspaceSettings(this.settings()));
      this.notice.set(this.translate.instant('bolt.settingsSaved'));
    } catch (error) {
      this.error.set(this.errorMessage(error));
    } finally {
      this.busy.set(false);
    }
  }

  statusLabel(status: BoltJob['status']): string {
    return this.translate.instant(`bolt.status.${status}`);
  }

  progressLabel(stage: string): string {
    return stage.replace(/[_.]/g, ' ');
  }

  jobCount(tab: JobTab): number {
    return this.jobsForTab(tab).length;
  }

  formatDate(date: string, timeOnly = false): string {
    const options: Intl.DateTimeFormatOptions = timeOnly
      ? { timeStyle: 'medium' }
      : { dateStyle: 'medium', timeStyle: 'short' };
    return new Intl.DateTimeFormat(undefined, options).format(new Date(date));
  }

  private replaceJob(updated: BoltJob): void {
    this.jobs.update(jobs => [updated, ...jobs.filter(item => item.id !== updated.id)]);
  }

  private errorMessage(error: unknown): string {
    return error instanceof Error ? error.message : this.translate.instant('bolt.errors.request');
  }
}
