import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideTranslateService } from '@ngx-translate/core';
import { vi } from 'vitest';

import { Milestones } from './milestones';
import { WarrenRallyService } from '../rally/warren-rally.service';

describe('Milestones', () => {
  let fixture: ComponentFixture<Milestones>;
  let component: Milestones;
  let api: {
    listProjects: ReturnType<typeof vi.fn>;
    searchMilestones: ReturnType<typeof vi.fn>;
    getMilestoneStories: ReturnType<typeof vi.fn>;
    searchProjectStories: ReturnType<typeof vi.fn>;
    getStoryMilestones: ReturnType<typeof vi.fn>;
    updateStoryMilestones: ReturnType<typeof vi.fn>;
  };

  beforeEach(() => {
    api = {
      listProjects: vi
        .fn()
        .mockResolvedValue([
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
      searchMilestones: vi
        .fn()
        .mockResolvedValue([
          { _ref: '/milestone/1', FormattedID: 'MI1', Name: 'Release 1', TargetDate: '2026-12-01' },
        ]),
      getMilestoneStories: vi
        .fn()
        .mockResolvedValue([
          {
            _ref: '/story/1',
            FormattedID: 'US1',
            Name: 'Deliver feature',
            ScheduleState: 'In-Progress',
          },
        ]),
      searchProjectStories: vi
        .fn()
        .mockResolvedValue([{ _ref: '/story/2', FormattedID: 'US2', Name: 'Add a capability' }]),
      getStoryMilestones: vi.fn().mockResolvedValue([]),
      updateStoryMilestones: vi.fn().mockResolvedValue({}),
    };

    TestBed.configureTestingModule({
      imports: [Milestones],
      providers: [provideTranslateService(), { provide: WarrenRallyService, useValue: api }],
    });
    fixture = TestBed.createComponent(Milestones);
    component = fixture.componentInstance;
  });

  it('loads projects and searches Milestones without changing Rally data', async () => {
    fixture.detectChanges();
    await fixture.whenStable();
    component.query.set('Release');
    await component.searchMilestones();

    expect(api.listProjects).toHaveBeenCalledTimes(1);
    expect(api.searchMilestones).toHaveBeenCalledWith('project-1', 'Release');
    expect(api.getMilestoneStories).not.toHaveBeenCalled();
    expect(component.milestones()[0].FormattedID).toBe('MI1');
  });

  it('loads the selected Milestone stories and renders them read-only', async () => {
    fixture.detectChanges();
    await fixture.whenStable();
    await component.searchMilestones();
    await component.selectMilestone(component.milestones()[0]);
    fixture.detectChanges();

    expect(api.getMilestoneStories).toHaveBeenCalledWith('project-1', 'MI1');
    expect(fixture.nativeElement.textContent).toContain('Deliver feature');
    expect(fixture.nativeElement.querySelector('.story-list').textContent).toContain('US1');
    expect(fixture.nativeElement.querySelectorAll('.story-list button').length).toBe(1);
  });

  it('clears stale results when the configured project changes', async () => {
    fixture.detectChanges();
    await fixture.whenStable();
    await component.searchMilestones();
    await component.selectMilestone(component.milestones()[0]);

    component.selectProject('project-2');

    expect(component.milestones()).toEqual([]);
    expect(component.selectedMilestone()).toBeNull();
    expect(component.stories()).toEqual([]);
  });

  it('ignores a Milestone search response after switching projects', async () => {
    let resolveOldSearch!: (milestones: { FormattedID: string; Name: string }[]) => void;
    api.searchMilestones.mockImplementationOnce(
      () =>
        new Promise(resolve => {
          resolveOldSearch = resolve;
        })
    );
    fixture.detectChanges();
    await fixture.whenStable();

    const oldSearch = component.searchMilestones();
    component.selectProject('project-2');
    await component.searchMilestones();
    resolveOldSearch([{ FormattedID: 'MI-OLD', Name: 'Old project milestone' }]);
    await oldSearch;

    expect(component.milestones()[0].FormattedID).toBe('MI1');
  });

  it('exposes an actionable error when Milestone search fails', async () => {
    api.searchMilestones.mockRejectedValue(new Error('Warren is unavailable'));
    fixture.detectChanges();
    await fixture.whenStable();

    await component.searchMilestones();

    expect(component.error()).toBe('Warren is unavailable');
  });

  it('only searches for stories that are not already linked', async () => {
    fixture.detectChanges();
    await fixture.whenStable();
    await component.searchMilestones();
    await component.selectMilestone(component.milestones()[0]);
    component.storyQuery.set('capability');

    await component.searchStories();

    expect(api.searchProjectStories).toHaveBeenCalledWith('project-1', 'capability');
    expect(component.storyResults().map(story => story.FormattedID)).toEqual(['US2']);
  });

  it('does not request an association write when confirmation is cancelled', async () => {
    fixture.detectChanges();
    await fixture.whenStable();
    await component.searchMilestones();
    await component.selectMilestone(component.milestones()[0]);
    const dialog = document.createElement('dialog');
    vi.spyOn(dialog, 'showModal').mockImplementation(() => undefined);

    component.requestAssociationChange(
      { FormattedID: 'US2', Name: 'Add a capability' },
      'link',
      dialog
    );
    dialog.returnValue = 'cancel';
    const closeEvent = new Event('close');
    Object.defineProperty(closeEvent, 'currentTarget', { value: dialog });
    component.onAssociationDialogClose(closeEvent);
    await fixture.whenStable();

    expect(dialog.showModal).toHaveBeenCalledTimes(1);
    expect(api.getStoryMilestones).not.toHaveBeenCalled();
    expect(api.updateStoryMilestones).not.toHaveBeenCalled();
  });

  it('preserves other Milestone links and writes only after explicit confirmation', async () => {
    api.getStoryMilestones.mockResolvedValue([{ FormattedID: 'MI2', Name: 'Another release' }]);
    fixture.detectChanges();
    await fixture.whenStable();
    await component.searchMilestones();
    await component.selectMilestone(component.milestones()[0]);
    const dialog = document.createElement('dialog');
    vi.spyOn(dialog, 'showModal').mockImplementation(() => undefined);

    component.requestAssociationChange(
      { FormattedID: 'US2', Name: 'Add a capability' },
      'link',
      dialog
    );
    expect(api.getStoryMilestones).not.toHaveBeenCalled();
    expect(api.updateStoryMilestones).not.toHaveBeenCalled();

    dialog.returnValue = 'confirm';
    const closeEvent = new Event('close');
    Object.defineProperty(closeEvent, 'currentTarget', { value: dialog });
    component.onAssociationDialogClose(closeEvent);
    await vi.waitFor(() =>
      expect(api.updateStoryMilestones).toHaveBeenCalledWith('project-1', 'US2', ['MI2', 'MI1'])
    );

    expect(api.getStoryMilestones).toHaveBeenCalledWith('project-1', 'US2');
  });

  it('unlinks only the selected Milestone after confirmation', async () => {
    api.getStoryMilestones.mockResolvedValue([
      { FormattedID: 'MI1', Name: 'Release 1' },
      { FormattedID: 'MI2', Name: 'Another release' },
    ]);
    fixture.detectChanges();
    await fixture.whenStable();
    await component.searchMilestones();
    await component.selectMilestone(component.milestones()[0]);
    const dialog = document.createElement('dialog');
    vi.spyOn(dialog, 'showModal').mockImplementation(() => undefined);

    component.requestAssociationChange(
      { FormattedID: 'US1', Name: 'Deliver feature' },
      'unlink',
      dialog
    );
    dialog.returnValue = 'confirm';
    const closeEvent = new Event('close');
    Object.defineProperty(closeEvent, 'currentTarget', { value: dialog });
    component.onAssociationDialogClose(closeEvent);

    await vi.waitFor(() =>
      expect(api.updateStoryMilestones).toHaveBeenCalledWith('project-1', 'US1', ['MI2'])
    );
  });
});
