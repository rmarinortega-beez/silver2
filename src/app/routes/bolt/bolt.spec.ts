import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideTranslateService } from '@ngx-translate/core';
import { provideRouter } from '@angular/router';
import { vi } from 'vitest';

import { BoltApiService, BoltJob } from './bolt-api.service';
import { Bolt } from './bolt';

describe('Bolt', () => {
  let fixture: ComponentFixture<Bolt>;
  let component: Bolt;
  let api: {
    listJobs: ReturnType<typeof vi.fn>;
    getWorkspaceSettings: ReturnType<typeof vi.fn>;
    createJob: ReturnType<typeof vi.fn>;
    confirmAction: ReturnType<typeof vi.fn>;
    cancelJob: ReturnType<typeof vi.fn>;
    saveWorkspaceSettings: ReturnType<typeof vi.fn>;
  };

  const job: BoltJob = {
    id: 'job-1',
    manifestPath: '/work/manifest.json',
    plan: {
      developmentId: 'DEV-1',
      host: 'github.com',
      ownerRepo: 'org/repo',
      checkout: '/work/repo',
      branchConvention: 'feature/{id}',
      issueNumber: null,
      issueApprovalLabel: null,
      pullRequestLabel: null,
      verificationProfiles: ['unit'],
      maxImplementationAttempts: 2,
      storyCount: 1,
      planHash: '0123456789abcdef',
      steps: [],
      copilotReview: false,
      merge: false,
      deployment: false,
    },
    planHash: '0123456789abcdef',
    scheduledAt: '2026-12-02T03:00:00Z',
    status: 'WAITING_APPROVAL',
    waitingFor: 'IMPLEMENTATION',
    waitingForConfirmations: 0,
    lastError: null,
    createdAt: '2026-12-01T10:00:00Z',
    updatedAt: '2026-12-01T10:00:00Z',
    progress: null,
  };

  beforeEach(() => {
    api = {
      listJobs: vi.fn().mockResolvedValue([job]),
      getWorkspaceSettings: vi.fn().mockResolvedValue({
        roots: ['/work'],
        repositories: ['org/repo'],
      }),
      createJob: vi.fn(),
      confirmAction: vi.fn().mockImplementation(async (_job, actionKey) => ({
        ...job,
        waitingFor: actionKey,
        waitingForConfirmations: 1,
      })),
      cancelJob: vi.fn().mockResolvedValue({ ...job, status: 'CANCELLED' }),
      saveWorkspaceSettings: vi.fn().mockImplementation(async settings => settings),
    };
    TestBed.configureTestingModule({
      imports: [Bolt],
      providers: [
        { provide: BoltApiService, useValue: api },
        provideTranslateService(),
        provideRouter([]),
      ],
    });
    fixture = TestBed.createComponent(Bolt);
    component = fixture.componentInstance;
    vi.spyOn(component, 'ngOnInit').mockResolvedValue(undefined);
  });

  it('loads the standalone Bolt service contract and filters pending work', async () => {
    await component.refresh();

    expect(api.listJobs).toHaveBeenCalledTimes(1);
    expect(api.getWorkspaceSettings).toHaveBeenCalledTimes(1);
    expect(component.visibleJobs().map(item => item.id)).toEqual(['job-1']);
    expect(component.jobCount('finished')).toBe(0);
    component.jobs.set([
      job,
      { ...job, id: 'failed-job', status: 'FAILED' },
      { ...job, id: 'completed-job', status: 'COMPLETED' },
      { ...job, id: 'cancelled-job', status: 'CANCELLED' },
    ]);
    expect(component.jobCount('pending')).toBe(2);
    expect(component.jobCount('finished')).toBe(1);
    expect(component.jobCount('cancelled')).toBe(1);
  });

  it('requires an explicit action before recording each plan-bound confirmation', async () => {
    component.jobs.set([job]);
    component.requestConfirmation(job);
    expect(api.confirmAction).not.toHaveBeenCalled();

    await component.confirmAction(document.createElement('dialog'));

    expect(api.confirmAction).toHaveBeenCalledTimes(1);
    expect(api.confirmAction).toHaveBeenCalledWith(job, 'IMPLEMENTATION');
    expect(component.jobs()[0].waitingForConfirmations).toBe(1);
  });

  it('does not create a manifest job without submitting the form', async () => {
    component.manifestPath.set('/work/manifest.json');
    component.scheduledAt.set('2026-12-02T03:00');
    expect(api.createJob).not.toHaveBeenCalled();
  });
});
