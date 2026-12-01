import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideTranslateService } from '@ngx-translate/core';
import { vi } from 'vitest';

import { WarrenRallyService } from '../rally/warren-rally.service';
import { Features } from './features';

describe('Features', () => {
  let fixture: ComponentFixture<Features>;
  let component: Features;
  let api: {
    listProjects: ReturnType<typeof vi.fn>;
    getFeatureGroups: ReturnType<typeof vi.fn>;
    searchMilestones: ReturnType<typeof vi.fn>;
    getMilestoneStories: ReturnType<typeof vi.fn>;
    updateStory: ReturnType<typeof vi.fn>;
  };
  const story = {
    ObjectID: 11,
    FormattedID: 'US11',
    Name: 'Add card',
    ScheduleState: 'New',
    c_Assignee: { _refObjectName: 'Alex' },
  };

  beforeEach(() => {
    api = {
      listProjects: vi.fn().mockResolvedValue([
        {
          id: 'project-1',
          name: 'Silver',
          rallyProject: '123',
          initiative: '',
          track: '',
          ag: '',
          teamId: null,
        },
      ]),
      getFeatureGroups: vi.fn().mockResolvedValue([
        {
          feature: { _ref: '/feature/1', FormattedID: 'F1', Name: 'Payments' },
          stories: [story],
        },
      ]),
      searchMilestones: vi.fn().mockResolvedValue([]),
      getMilestoneStories: vi.fn().mockResolvedValue([]),
      updateStory: vi.fn().mockImplementation(async (_projectId, item, updates) => ({
        ...item,
        ...updates,
      })),
    };
    TestBed.configureTestingModule({
      imports: [Features],
      providers: [{ provide: WarrenRallyService, useValue: api }, provideTranslateService()],
    });
    fixture = TestBed.createComponent(Features);
    component = fixture.componentInstance;
    vi.spyOn(component, 'ngOnInit').mockResolvedValue(undefined);
  });

  it('loads project Features and supports live search filtering', async () => {
    fixture.detectChanges();
    await component.loadProjects();

    expect(api.getFeatureGroups).toHaveBeenCalledWith('project-1');
    expect(component.filteredGroups().length).toBe(1);
    component.search.set('no match');
    expect(component.filteredGroups()).toEqual([]);
  });

  it('writes a Story state only after the explicit confirmation action', async () => {
    fixture.detectChanges();
    await component.loadProjects();
    component.pendingStateChange.set({ story, state: 'In-Progress' });

    expect(api.updateStory).not.toHaveBeenCalled();
    await component.confirmStateChange();

    expect(api.updateStory).toHaveBeenCalledTimes(1);
    expect(api.updateStory.mock.calls[0][0]).toBe('project-1');
    expect(api.updateStory.mock.calls[0][2]).toEqual({ ScheduleState: 'In-Progress' });
    expect(component.groups()[0].stories[0].ScheduleState).toBe('In-Progress');
  });

  it('routes board drag-and-drop through the same explicit state confirmation', async () => {
    fixture.detectChanges();
    await component.loadProjects();
    const dataTransfer = {
      effectAllowed: '',
      dropEffect: '',
      setData: vi.fn(),
    };
    const preventDefault = vi.fn();

    component.startStoryDrag({ dataTransfer, preventDefault } as unknown as DragEvent, story);
    component.dropStory({ preventDefault } as unknown as DragEvent, 'In-Progress');

    expect(dataTransfer.setData).toHaveBeenCalledWith('text/plain', '11');
    expect(component.pendingStateChange()).toEqual({ story, state: 'In-Progress' });
    expect(api.updateStory).not.toHaveBeenCalled();

    await component.confirmStateChange();

    expect(api.updateStory.mock.calls[0][2]).toEqual({ ScheduleState: 'In-Progress' });
  });
});
