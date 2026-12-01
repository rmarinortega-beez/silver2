import { TestBed } from '@angular/core/testing';
import { provideTranslateService } from '@ngx-translate/core';
import { vi } from 'vitest';

import { PersonalPlanning } from './personal-planning';
import {
  PersonalTask,
  PersonalWorkState,
  WarrenPersonalPlanningService,
} from './warren-personal-planning.service';

describe('PersonalPlanning', () => {
  let page: PersonalPlanning;
  let api: Record<string, ReturnType<typeof vi.fn>>;

  const state: PersonalWorkState = {
    id: 'TODO',
    name: 'To do',
    behavior: 'ACTIVE',
    position: 0,
  };
  const completedState: PersonalWorkState = {
    id: 'DONE',
    name: 'Done',
    behavior: 'COMPLETED',
    position: 1,
  };

  const task: PersonalTask = {
    id: 'task-1',
    title: 'Review notes',
    description: 'Private details',
    state: 'TODO',
    sourceType: 'TODO',
    rallyProjectId: null,
    rallyStoryId: null,
    rallyFormattedId: null,
    rallyScheduleState: null,
    rallySnapshot: null,
    plannedAt: null,
    plannedEndAt: null,
    dueAt: null,
    completedAt: null,
    priority: 'MEDIUM',
    order: null,
    projectLabel: null,
    repositoryLabel: null,
    estimatedHours: null,
    labels: [],
    dependsOnIds: [],
    archived: false,
    createdAt: '2026-11-26T10:00:00Z',
    updatedAt: '2026-11-26T10:00:00Z',
    lastActivityAt: '2026-11-26T10:00:00Z',
    commentCount: 0,
  };

  beforeEach(() => {
    api = {
      listTasks: vi.fn().mockResolvedValue([task]),
      listArchivedTasks: vi.fn().mockResolvedValue([]),
      listStates: vi.fn().mockResolvedValue([state, completedState]),
      listCaptures: vi.fn().mockResolvedValue([]),
      getSettings: vi.fn().mockResolvedValue({ dueSoonDays: 3, inactiveDays: 7 }),
      createTask: vi.fn().mockResolvedValue(task),
      updateTask: vi.fn().mockResolvedValue(task),
      archiveTask: vi.fn().mockResolvedValue({ ...task, archived: true }),
      restoreTask: vi.fn().mockResolvedValue(task),
      listPendingProposals: vi.fn().mockResolvedValue([]),
      approveProposal: vi.fn().mockResolvedValue({}),
      rejectProposal: vi.fn().mockResolvedValue({}),
      createCapture: vi.fn().mockResolvedValue({}),
      triageCapture: vi.fn().mockResolvedValue({ capture: {}, task }),
      dismissCapture: vi.fn().mockResolvedValue({}),
      restoreCapture: vi.fn().mockResolvedValue({}),
      listComments: vi.fn().mockResolvedValue([]),
      addComment: vi.fn().mockResolvedValue({
        id: 'comment-1',
        itemId: task.id,
        body: 'Progress note',
        createdAt: '2026-11-26T10:00:00Z',
        updatedAt: '2026-11-26T10:00:00Z',
      }),
      updateComment: vi.fn(),
      deleteComment: vi.fn().mockResolvedValue(undefined),
      saveStates: vi.fn().mockResolvedValue([state, completedState]),
      saveSettings: vi.fn().mockResolvedValue({ dueSoonDays: 5, inactiveDays: 8 }),
    };

    TestBed.configureTestingModule({
      imports: [PersonalPlanning],
      providers: [
        { provide: WarrenPersonalPlanningService, useValue: api },
        provideTranslateService(),
      ],
    });
    page = TestBed.createComponent(PersonalPlanning).componentInstance;
    page.states.set([state, completedState]);
  });

  it('creates and updates personal tasks using Warren task inputs', async () => {
    page.openCreateTask();
    page.updateTaskDraft({ title: 'Write tests', plannedAt: '2026-11-27' });
    await page.saveTask();

    expect(api['createTask']).toHaveBeenCalled();
    expect(api['createTask'].mock.calls[0][0].title).toBe('Write tests');
    expect(api['createTask'].mock.calls[0][0].state).toBe('TODO');
    expect(api['createTask'].mock.calls[0][0].plannedAt).toBe('2026-11-27');
    expect(page.taskEditorOpen()).toBe(false);

    page.openEditTask(task);
    page.updateTaskDraft({ title: 'Updated title' });
    await page.saveTask();

    expect(api['updateTask'].mock.calls[0][0]).toBe(task.id);
    expect(api['updateTask'].mock.calls[0][1].title).toBe('Updated title');
  });

  it('archives and restores tasks in their respective views', async () => {
    page.tasks.set([task]);
    await page.archiveTask(task);
    expect(api['archiveTask']).toHaveBeenCalledWith(task.id);
    expect(page.tasks()).toEqual([]);
    expect(page.archivedTasks()[0].id).toBe(task.id);

    await page.restoreTask({ ...task, archived: true });
    expect(api['restoreTask']).toHaveBeenCalledWith(task.id);
    expect(page.archivedTasks()).toEqual([]);
    expect(page.tasks()[0].id).toBe(task.id);
  });

  it('creates a capture and converts it into a personal task or an idea', async () => {
    page.captureDraft.set('  First capture  ');
    await page.createCapture();
    expect(api['createCapture']).toHaveBeenCalledWith('First capture');
    expect(page.captureDraft()).toBe('');

    await page.classifyCapture(
      {
        id: 'capture-1',
        content: 'Convert this',
        type: 'UNCLASSIFIED',
        triageStatus: 'INBOX',
        convertedWorkItemId: null,
        createdAt: task.createdAt,
        updatedAt: task.updatedAt,
      },
      'TASK'
    );
    expect(api['triageCapture']).toHaveBeenCalledWith('capture-1', {
      type: 'TASK',
      title: 'Convert this',
    });
  });

  it('saves comments and preference updates through separate Warren operations', async () => {
    await page.openComments(task);
    page.commentDraft.set('Progress note');
    await page.saveComment();
    expect(api['addComment']).toHaveBeenCalledWith(task.id, 'Progress note');
    expect(page.comments()[0].body).toBe('Progress note');

    page.openSettings();
    page.updateSettings({ dueSoonDays: 5, inactiveDays: 8 });
    await page.savePreferences();
    expect(api['saveStates']).toHaveBeenCalledWith([state, completedState]);
    expect(api['saveSettings']).toHaveBeenCalledWith({ dueSoonDays: 5, inactiveDays: 8 });
  });
});
