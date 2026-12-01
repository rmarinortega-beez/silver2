import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideTranslateService } from '@ngx-translate/core';
import { vi } from 'vitest';

import { PersonalTaskProposals } from './personal-task-proposals';
import {
  PersonalTaskProposal,
  WarrenPersonalPlanningService,
} from './warren-personal-planning.service';

describe('PersonalTaskProposals', () => {
  let component: PersonalTaskProposals;
  let fixture: ComponentFixture<PersonalTaskProposals>;
  let api: {
    listPendingProposals: ReturnType<typeof vi.fn>;
    approveProposal: ReturnType<typeof vi.fn>;
    rejectProposal: ReturnType<typeof vi.fn>;
  };

  const proposal: PersonalTaskProposal = {
    id: 'proposal-1',
    action: 'CREATE',
    taskId: null,
    expectedUpdatedAt: null,
    input: {
      title: 'Prepare release notes',
      description: 'Summarize changes',
      state: 'TODO',
      priority: 'HIGH',
      order: null,
      projectLabel: 'Silver2',
      repositoryLabel: null,
      plannedAt: null,
      plannedEndAt: null,
      dueAt: null,
      estimatedHours: 1,
      labels: ['release'],
      dependsOnIds: [],
    },
    before: null,
    status: 'PENDING',
    createdAt: '2026-11-26T10:00:00Z',
    reviewedAt: null,
    resultTaskId: null,
  };

  beforeEach(() => {
    api = {
      listPendingProposals: vi.fn().mockResolvedValue([proposal]),
      approveProposal: vi.fn().mockResolvedValue({ ...proposal, status: 'APPROVED' }),
      rejectProposal: vi.fn().mockResolvedValue({ ...proposal, status: 'REJECTED' }),
    };
    TestBed.configureTestingModule({
      imports: [PersonalTaskProposals],
      providers: [
        { provide: WarrenPersonalPlanningService, useValue: api },
        provideTranslateService(),
      ],
    });
    fixture = TestBed.createComponent(PersonalTaskProposals);
    component = fixture.componentInstance;
  });

  it('loads pending proposals for separate human review', async () => {
    await component.refresh();

    expect(api.listPendingProposals.mock.calls.length).toBe(1);
    expect(component.proposals()).toEqual([proposal]);
    expect(component.loading()).toBe(false);
  });

  it('does not approve or reject until the matching decision is confirmed', async () => {
    const dialog = document.createElement('dialog');
    vi.spyOn(dialog, 'showModal').mockImplementation(() => undefined);
    component.proposals.set([proposal]);

    component.requestDecision(proposal, 'approve', dialog);
    expect(dialog.showModal).toHaveBeenCalled();
    expect(component.pendingDecision()).toBe('approve');
    closeDialog(component, dialog, '');
    expect(api.approveProposal).not.toHaveBeenCalled();

    component.requestDecision(proposal, 'approve', dialog);
    closeDialog(component, dialog, 'confirm');
    expect(api.approveProposal).toHaveBeenCalledWith(proposal.id);
    await fixture.whenStable();

    component.requestDecision(proposal, 'reject', dialog);
    closeDialog(component, dialog, 'confirm');
    expect(api.rejectProposal).toHaveBeenCalledWith(proposal.id);
    await fixture.whenStable();
  });
});

function closeDialog(
  component: PersonalTaskProposals,
  dialog: HTMLDialogElement,
  returnValue: string
): void {
  dialog.returnValue = returnValue;
  const event = new Event('close');
  Object.defineProperty(event, 'currentTarget', { value: dialog });
  component.onDecisionDialogClose(event);
}
