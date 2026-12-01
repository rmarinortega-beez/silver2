import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideTranslateService } from '@ngx-translate/core';
import { vi } from 'vitest';

import { WarrenRallyService } from '../rally/warren-rally.service';
import { ReleasePlanning } from './release-planning';

describe('ReleasePlanning', () => {
  let fixture: ComponentFixture<ReleasePlanning>;
  let component: ReleasePlanning;
  let api: {
    listProjects: ReturnType<typeof vi.fn>;
    getReleasePlanningStories: ReturnType<typeof vi.fn>;
    getReleasePackages: ReturnType<typeof vi.fn>;
    createReleasePackage: ReturnType<typeof vi.fn>;
    updateReleasePackageStories: ReturnType<typeof vi.fn>;
    transferReleasePackageStory: ReturnType<typeof vi.fn>;
    deployReleasePackage: ReturnType<typeof vi.fn>;
    deleteReleasePackage: ReturnType<typeof vi.fn>;
    updateStory: ReturnType<typeof vi.fn>;
  };

  beforeEach(() => {
    const releasePackage = {
      id: 'package-1',
      name: 'Release 1',
      environment: 'TST' as const,
      plannedAt: null,
      status: 'PLANNED' as const,
      createdAt: '2026-01-01',
      deployedAt: null,
      stories: [],
    };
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
      getReleasePlanningStories: vi.fn().mockResolvedValue([
        {
          feature: { FormattedID: 'F1', Name: 'Feature' },
          stories: [
            {
              ObjectID: 123,
              FormattedID: 'US123',
              Name: 'Deliver release',
              ScheduleState: 'Completed',
              c_APPGAR: 'SRV.DS.PDHINF',
              c_Assignee: { _refObjectName: 'Ada' },
            },
          ],
        },
      ]),
      getReleasePackages: vi.fn().mockResolvedValue([releasePackage]),
      createReleasePackage: vi.fn().mockResolvedValue(releasePackage),
      updateReleasePackageStories: vi.fn().mockResolvedValue({
        ...releasePackage,
        stories: [{ storyId: '123', formattedId: 'US123', component: 'DS' }],
      }),
      transferReleasePackageStory: vi.fn(),
      deployReleasePackage: vi.fn(),
      deleteReleasePackage: vi.fn(),
      updateStory: vi.fn().mockResolvedValue({ ScheduleState: 'Accepted' }),
    };
    TestBed.configureTestingModule({
      imports: [ReleasePlanning],
      providers: [provideTranslateService(), { provide: WarrenRallyService, useValue: api }],
    });
    fixture = TestBed.createComponent(ReleasePlanning);
    component = fixture.componentInstance;
  });

  it('loads project planning and adds an eligible story through the package API', async () => {
    fixture.detectChanges();
    await fixture.whenStable();
    await component.loadProjects();

    expect(api.getReleasePlanningStories).toHaveBeenCalledWith('project-1');
    expect(component.candidateStories().map(entry => entry.story.FormattedID)).toEqual(['US123']);
    await component.addStory(component.candidateStories()[0].story);

    expect(api.updateReleasePackageStories).toHaveBeenCalledTimes(1);
    expect(api.updateReleasePackageStories.mock.calls[0][0]).toBe('project-1');
    expect(api.updateReleasePackageStories.mock.calls[0][1]).toBe('package-1');
    const packageStory = api.updateReleasePackageStories.mock.calls[0][2][0];
    expect(packageStory.storyId).toBe('123');
    expect(packageStory.formattedId).toBe('US123');
    expect(packageStory.component).toBe('DS');
    expect(packageStory.assigneeName).toBe('Ada');
    expect(component.packages()[0].stories[0].storyId).toBe('123');
  });

  it('does not mark deployment until the user confirms the Warren tracking action', async () => {
    fixture.detectChanges();
    await component.loadProjects();
    const releasePackage = component.packages()[0];

    component.requestConfirmation('deploy', releasePackage);
    await Promise.resolve();
    expect(api.deployReleasePackage).not.toHaveBeenCalled();

    const deployed = { ...releasePackage, status: 'DEPLOYED' as const };
    api.deployReleasePackage.mockResolvedValue(deployed);
    await component.confirmAction();

    expect(api.deployReleasePackage).toHaveBeenCalledWith('project-1', 'package-1');
  });

  it('requires a second confirmation before updating Rally Stories after a PRO deployment', async () => {
    fixture.detectChanges();
    await component.loadProjects();
    const releasePackage = {
      ...component.packages()[0],
      environment: 'PRO' as const,
      stories: [{ storyId: '123', formattedId: 'US123', component: 'DS' as const }],
    };
    component.packages.set([releasePackage]);
    api.getReleasePackages.mockResolvedValue([releasePackage]);
    api.deployReleasePackage.mockResolvedValue({
      ...releasePackage,
      status: 'DEPLOYED',
      deployedAt: '2026-12-01T10:00:00Z',
    });

    component.requestConfirmation('deploy', releasePackage);
    await component.confirmAction();

    expect(api.deployReleasePackage).toHaveBeenCalledWith('project-1', 'package-1');
    expect(component.confirmation()?.action).toBe('accept-stories');
    expect(api.updateStory).not.toHaveBeenCalled();

    await component.confirmAction();

    expect(api.updateStory).toHaveBeenCalledTimes(1);
    expect(api.updateStory.mock.calls[0][0]).toBe('project-1');
    expect(api.updateStory.mock.calls[0][1].FormattedID).toBe('US123');
    expect(api.updateStory.mock.calls[0][2]).toEqual({ ScheduleState: 'Accepted' });
  });
});
