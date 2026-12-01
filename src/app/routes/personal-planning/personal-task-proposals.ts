import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnInit, inject, output, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';

import {
  PersonalTaskProposal,
  WarrenPersonalPlanningService,
} from './warren-personal-planning.service';

type ProposalDecision = 'approve' | 'reject';

@Component({
  selector: 'app-personal-task-proposals',
  imports: [MatButtonModule, MatCardModule, TranslatePipe],
  templateUrl: './personal-task-proposals.html',
  styleUrl: './personal-task-proposals.scss',
})
export class PersonalTaskProposals implements OnInit {
  private readonly service = inject(WarrenPersonalPlanningService);
  private readonly translate = inject(TranslateService);

  readonly taskChanged = output<void>();
  readonly proposals = signal<PersonalTaskProposal[]>([]);
  readonly loading = signal(true);
  readonly busy = signal(false);
  readonly error = signal('');
  readonly pendingDecision = signal<ProposalDecision | null>(null);
  readonly pendingProposal = signal<PersonalTaskProposal | null>(null);

  ngOnInit(): void {
    void this.refresh();
  }

  async refresh(): Promise<void> {
    this.loading.set(true);
    this.error.set('');
    try {
      this.proposals.set(await this.service.listPendingProposals());
    } catch (error) {
      this.error.set(this.getErrorMessage(error));
    } finally {
      this.loading.set(false);
    }
  }

  requestDecision(
    proposal: PersonalTaskProposal,
    decision: ProposalDecision,
    dialog: HTMLDialogElement
  ): void {
    this.pendingProposal.set(proposal);
    this.pendingDecision.set(decision);
    dialog.showModal();
  }

  onDecisionDialogClose(event: Event): void {
    const dialog = event.currentTarget;
    if (!(dialog instanceof HTMLDialogElement)) return;
    const confirmed = dialog.returnValue === 'confirm';
    dialog.returnValue = '';

    const proposal = this.pendingProposal();
    const decision = this.pendingDecision();
    this.pendingProposal.set(null);
    this.pendingDecision.set(null);

    if (confirmed && proposal && decision) void this.review(proposal, decision);
  }

  priorityLabel(priority: PersonalTaskProposal['input']['priority']): string {
    return this.translate.instant(`personalPlanning.priority.${priority}`);
  }

  formatDate(value: string): string {
    const date = new Date(value);
    if (Number.isNaN(date.valueOf())) return value;
    return new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(
      date
    );
  }

  trackProposal(_index: number, proposal: PersonalTaskProposal): string {
    return proposal.id;
  }

  private async review(proposal: PersonalTaskProposal, decision: ProposalDecision): Promise<void> {
    if (this.busy()) return;
    this.busy.set(true);
    this.error.set('');
    try {
      if (decision === 'approve') await this.service.approveProposal(proposal.id);
      else await this.service.rejectProposal(proposal.id);
      await this.refresh();
      if (decision === 'approve') this.taskChanged.emit();
    } catch (error) {
      this.error.set(this.getErrorMessage(error));
    } finally {
      this.busy.set(false);
    }
  }

  private getErrorMessage(error: unknown): string {
    if (error instanceof HttpErrorResponse) {
      const body = error.error as { message?: unknown } | null;
      if (typeof body?.message === 'string') return body.message;
      return this.translate.instant('personalPlanning.errors.request', { status: error.status });
    }
    return error instanceof Error
      ? error.message
      : this.translate.instant('personalPlanning.errors.load');
  }
}
