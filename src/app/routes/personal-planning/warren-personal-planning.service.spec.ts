import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';

import { environment } from '@env/environment';
import { WarrenPersonalPlanningService } from './warren-personal-planning.service';

describe('WarrenPersonalPlanningService', () => {
  let service: WarrenPersonalPlanningService;
  let httpMock: HttpTestingController;
  const planningUrl = `${environment.warrenApiUrl}/api/personal-planning/items`;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(WarrenPersonalPlanningService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpMock.verify());

  it('loads tasks, archived tasks, personal states and captures using read-only requests', async () => {
    const tasksPromise = service.listTasks();
    const archivedPromise = service.listArchivedTasks();
    const statesPromise = service.listStates();
    const capturesPromise = service.listCaptures();

    const tasksRequest = httpMock.expectOne(planningUrl);
    const archivedRequest = httpMock.expectOne(`${planningUrl}?archived=true`);
    const statesRequest = httpMock.expectOne(`${planningUrl}/workflow/states`);
    const capturesRequest = httpMock.expectOne(`${planningUrl}/captures`);
    for (const request of [tasksRequest, archivedRequest, statesRequest, capturesRequest]) {
      expect(request.request.method).toBe('GET');
    }

    tasksRequest.flush([{ id: 'task-1', title: 'Review notes' }]);
    archivedRequest.flush([{ id: 'task-2', title: 'Old task' }]);
    statesRequest.flush([{ id: 'TODO', name: 'To do', behavior: 'ACTIVE', position: 0 }]);
    capturesRequest.flush([{ id: 'capture-1', content: 'Idea', type: 'IDEA' }]);

    expect((await tasksPromise)[0].id).toBe('task-1');
    expect((await archivedPromise)[0].id).toBe('task-2');
    expect((await statesPromise)[0].behavior).toBe('ACTIVE');
    expect((await capturesPromise)[0].type).toBe('IDEA');
  });

  it('sends personal task, capture, comment and preference mutations to their Warren endpoints', async () => {
    const taskInput = {
      title: 'Draft proposal',
      description: 'Personal notes',
      state: 'TODO',
      priority: 'HIGH' as const,
      order: 2,
      projectLabel: 'Silver2',
      repositoryLabel: null,
      plannedAt: '2026-11-26',
      plannedEndAt: null,
      dueAt: '2026-11-30',
      estimatedHours: 1.5,
      labels: ['planning'],
      dependsOnIds: [],
    };
    const states = [{ id: 'TODO', name: 'To do', behavior: 'ACTIVE' as const, position: 0 }];
    const settings = { dueSoonDays: 4, inactiveDays: 9 };
    const calls = [
      service.createTask(taskInput),
      service.updateTask('task/1', taskInput),
      service.archiveTask('task/1'),
      service.restoreTask('task/1'),
      service.listPendingProposals(),
      service.approveProposal('proposal/1'),
      service.rejectProposal('proposal/1'),
      service.createCapture('An idea'),
      service.triageCapture('capture/1', { type: 'TASK', title: 'Follow up' }),
      service.dismissCapture('capture/1'),
      service.restoreCapture('capture/1'),
      service.listComments('task/1'),
      service.addComment('task/1', 'A private note'),
      service.updateComment('comment/1', 'Updated note'),
      service.deleteComment('comment/1'),
      service.saveStates(states),
      service.getSettings(),
      service.saveSettings(settings),
    ];

    const expectations = [
      { url: planningUrl, method: 'POST', body: taskInput },
      { url: `${planningUrl}/task%2F1`, method: 'PUT', body: taskInput },
      { url: `${planningUrl}/task%2F1/archive`, method: 'PUT' },
      { url: `${planningUrl}/task%2F1/restore`, method: 'PUT' },
      {
        url: `${environment.warrenApiUrl}/api/personal-planning/proposals`,
        method: 'GET',
      },
      {
        url: `${environment.warrenApiUrl}/api/personal-planning/proposals/proposal%2F1/approve`,
        method: 'PUT',
        body: {},
      },
      {
        url: `${environment.warrenApiUrl}/api/personal-planning/proposals/proposal%2F1/reject`,
        method: 'PUT',
        body: {},
      },
      { url: `${planningUrl}/captures`, method: 'POST', body: { content: 'An idea' } },
      {
        url: `${planningUrl}/captures/capture%2F1/triage`,
        method: 'POST',
        body: { type: 'TASK', title: 'Follow up' },
      },
      { url: `${planningUrl}/captures/capture%2F1/dismiss`, method: 'PUT' },
      { url: `${planningUrl}/captures/capture%2F1/restore`, method: 'PUT' },
      { url: `${planningUrl}/task%2F1/comments`, method: 'GET' },
      {
        url: `${planningUrl}/task%2F1/comments`,
        method: 'POST',
        body: { body: 'A private note' },
      },
      {
        url: `${planningUrl}/comments/comment%2F1`,
        method: 'PUT',
        body: { body: 'Updated note' },
      },
      { url: `${planningUrl}/comments/comment%2F1`, method: 'DELETE' },
      {
        url: `${planningUrl}/workflow/states`,
        method: 'PUT',
        body: [{ id: 'TODO', name: 'To do', behavior: 'ACTIVE' }],
      },
      { url: `${planningUrl}/workflow/settings`, method: 'GET' },
      { url: `${planningUrl}/workflow/settings`, method: 'PUT', body: settings },
    ];

    for (const expected of expectations) {
      const request = httpMock.expectOne(
        candidate => candidate.url === expected.url && candidate.method === expected.method
      );
      if ('body' in expected) expect(request.request.body).toEqual(expected.body);
      request.flush(expected.method === 'DELETE' ? null : {});
    }

    await Promise.all(calls);
  });
});
