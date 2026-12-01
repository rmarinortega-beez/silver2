import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideTranslateService } from '@ngx-translate/core';
import { vi } from 'vitest';

import { Rally } from './rally';
import { WarrenRallyService } from './warren-rally.service';

describe('Rally', () => {
  let component: Rally;
  let fixture: ComponentFixture<Rally>;
  let api: {
    listProjects: ReturnType<typeof vi.fn>;
    getTeams: ReturnType<typeof vi.fn>;
    getFeatureGroups: ReturnType<typeof vi.fn>;
    getStoryMilestones: ReturnType<typeof vi.fn>;
    searchMilestones: ReturnType<typeof vi.fn>;
    updateStoryMilestones: ReturnType<typeof vi.fn>;
    updateStory: ReturnType<typeof vi.fn>;
    updateStoryDeployment: ReturnType<typeof vi.fn>;
    getStoryTasks: ReturnType<typeof vi.fn>;
    updateStoryTask: ReturnType<typeof vi.fn>;
  };

  beforeEach(() => {
    localStorage.clear();
    api = {
      listProjects: vi.fn().mockResolvedValue([
        {
          id: 'project-1',
          name: 'Silver',
          rallyProject: '123',
          initiative: '',
          track: '',
          ag: '',
          teamId: 'team-1',
        },
      ]),
      getTeams: vi.fn().mockResolvedValue({
        teams: [
          {
            id: 'team-1',
            name: 'Core',
            people: [
              { id: 'person-1', name: 'Alex', rallyUserId: '123' },
              { id: 'person-2', name: 'Morgan', rallyUserId: '456' },
            ],
          },
        ],
        people: [],
      }),
      getFeatureGroups: vi.fn().mockResolvedValue([
        {
          feature: { _ref: '/feature/1', FormattedID: 'F1', Name: 'Launch' },
          stories: [
            {
              ObjectID: 1,
              FormattedID: 'US1',
              Name: 'Prepare release',
              ScheduleState: 'Accepted',
              Blocked: false,
              Ready: true,
              PlanEstimate: 3,
              c_Assignee: { _ref: '/user/123', _refObjectName: 'Alex' },
              Description: '<img src=x onerror=alert(1)>A release description',
              AcceptanceCriteria: 'Release criteria',
              Notes: 'Release note',
              Feature: { FormattedID: 'F1', _refObjectName: 'Launch' },
              Project: { _refObjectName: 'Silver' },
              Iteration: { _refObjectName: 'Iteration 2' },
              Owner: { _refObjectName: 'Morgan' },
              Release: { _refObjectName: 'R1' },
              FlowState: { _refObjectName: 'Ready to deploy' },
              CreatedBy: { _refObjectName: 'Taylor' },
              CreationDate: 'not-a-date',
              LastUpdateDate: new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString(),
              DirectChildrenCount: 2,
              c_APPGAR: 'APP-12',
              c_Tipo: 'Enhancement',
            },
            {
              ObjectID: 2,
              FormattedID: 'US2',
              Name: 'Resolve blocker',
              ScheduleState: 'In-Progress',
              Blocked: true,
              LastUpdateDate: new Date(Date.now() - 8 * 24 * 60 * 60 * 1000).toISOString(),
              c_Assignee: { _ref: '/user/456', _refObjectName: 'Morgan' },
            },
            {
              ObjectID: 3,
              FormattedID: 'US3',
              Name: 'Accepted without assignee',
              ScheduleState: 'Accepted',
            },
            {
              ObjectID: 4,
              FormattedID: 'US4',
              Name: 'New without assignee',
            },
          ],
        },
        {
          feature: { _ref: '/feature/2', FormattedID: 'F2', Name: 'Operations' },
          stories: [
            {
              ObjectID: 5,
              FormattedID: 'US5',
              Name: 'Document operations',
              ScheduleState: 'Completed',
              c_Assignee: { _ref: '/user/999', _refObjectName: 'External contributor' },
            },
          ],
        },
        {
          feature: { _ref: '/feature/3', FormattedID: 'F3', Name: 'No Stories yet' },
          stories: [],
        },
      ]),
      getStoryMilestones: vi
        .fn()
        .mockResolvedValue([{ FormattedID: 'MI123', Name: 'Current milestone' }]),
      searchMilestones: vi
        .fn()
        .mockResolvedValue([{ FormattedID: 'MI456', Name: 'New milestone' }]),
      updateStoryMilestones: vi.fn().mockResolvedValue({}),
      updateStory: vi.fn().mockImplementation(async (_projectId, story, updates) => ({
        ...story,
        ...updates,
      })),
      updateStoryDeployment: vi
        .fn()
        .mockResolvedValue([{ environment: 'PRO', deployedAt: '2026-12-01T10:00:00Z' }]),
      getStoryTasks: vi.fn().mockResolvedValue([
        {
          ObjectID: 456,
          FormattedID: 'TA456',
          Name: 'Add release coverage',
          Description: 'Cover the release path.',
          Notes: 'Coordinate with QA.',
          State: 'Defined',
          Owner: { _ref: '/user/77', _refObjectName: 'Morgan' },
        },
      ]),
      updateStoryTask: vi.fn().mockImplementation(async (_projectId, _storyId, task, updates) => ({
        ...task,
        ...updates,
      })),
    };

    TestBed.configureTestingModule({
      imports: [Rally],
      providers: [{ provide: WarrenRallyService, useValue: api }, provideTranslateService()],
    });
    fixture = TestBed.createComponent(Rally);
    component = fixture.componentInstance;
    vi.spyOn(component, 'ngOnInit').mockImplementation(() => undefined);
  });

  it('loads the configured project, team context and Feature/Story summary', async () => {
    fixture.detectChanges();
    await component.load();

    expect(api.listProjects).toHaveBeenCalled();
    expect(api.getTeams).toHaveBeenCalled();
    expect(api.getFeatureGroups).toHaveBeenCalledWith('project-1');
    expect(component.selectedTeam()?.name).toBe('Core');
    expect(component.metrics()).toEqual({ total: 5, blocked: 1, accepted: 2, stale: 0 });
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Prepare release');
    expect(fixture.nativeElement.textContent).toContain('Launch');
  });

  it('filters Feature and Story groups without issuing any writes', async () => {
    fixture.detectChanges();
    await component.load();
    component.search.set('resolve blocker');

    expect(component.visibleGroups().length).toBe(1);
    expect(component.visibleGroups()[0].stories.map(story => story.FormattedID)).toEqual(['US2']);
    expect(Object.keys(api)).toEqual([
      'listProjects',
      'getTeams',
      'getFeatureGroups',
      'getStoryMilestones',
      'searchMilestones',
      'updateStoryMilestones',
      'updateStory',
      'updateStoryDeployment',
      'getStoryTasks',
      'updateStoryTask',
    ]);
    expect(api.getFeatureGroups).toHaveBeenCalledWith('project-1');
  });

  it('records deployment tracking and asks separately before accepting a PRO Story', async () => {
    await component.load();
    fixture.detectChanges();
    const story = component.groups()[0].stories.find(item => item.ObjectID === 2)!;
    component.selectedStoryDetail.set(story);

    await component.updateStoryDeployment(story, 'PRO', true);

    expect(api.updateStoryDeployment).toHaveBeenCalledWith('project-1', '2', 'PRO', true);
    expect(component.selectedStoryDetail()?.deployments).toEqual([
      { environment: 'PRO', deployedAt: '2026-12-01T10:00:00Z' },
    ]);
    expect(component.pendingDeploymentAcceptance()?.story.FormattedID).toBe('US2');
    await component.acceptStoryAfterProductionDeployment();

    expect(api.updateStory).toHaveBeenCalledTimes(1);
    expect(api.updateStory.mock.calls[0][0]).toBe('project-1');
    expect(api.updateStory.mock.calls[0][1].FormattedID).toBe('US2');
    expect(api.updateStory.mock.calls[0][2]).toEqual({ ScheduleState: 'Accepted' });
    expect(component.selectedStoryDetail()?.ScheduleState).toBe('Accepted');
  });

  it('loads, searches, and saves User Story Milestone associations', async () => {
    await component.load();
    fixture.detectChanges();
    const story = component.groups()[0].stories.find(item => item.ObjectID === 2)!;
    component.selectedStoryDetail.set(story);
    await component.loadStoryMilestones(story);

    expect(api.getStoryMilestones).toHaveBeenCalledWith('project-1', 'US2');
    expect(component.storyMilestoneItems(story).map(item => item.FormattedID)).toEqual(['MI123']);

    component.milestoneSearchQuery.set('new');
    await component.searchStoryMilestones();
    expect(api.searchMilestones).toHaveBeenCalledWith('project-1', 'new');
    expect(component.milestoneSearchResults().map(item => item.FormattedID)).toEqual(['MI456']);

    component.toggleStoryMilestone(story, { FormattedID: 'MI456', Name: 'New milestone' });
    await component.saveStoryMilestones(story);

    expect(api.updateStoryMilestones).toHaveBeenCalledWith('project-1', 'US2', ['MI123', 'MI456']);
    expect(component.storyMilestoneItems(story).map(item => item.FormattedID)).toEqual([
      'MI123',
      'MI456',
    ]);
  });

  it('combines text, state and assignee filters using Warren dashboard semantics', async () => {
    fixture.detectChanges();
    await component.load();
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelectorAll('mat-select').length).toBe(2);
    expect(component.stateOptions).toEqual([
      'New',
      'Defined',
      'In-Progress',
      'Completed',
      'Accepted',
    ]);
    expect(component.assigneeOptions()).toEqual([
      'Alex',
      'External contributor',
      'Morgan',
      'Unassigned',
    ]);

    component.selectedStates.set(['New', 'In-Progress']);
    component.selectedAssignees.set(['Morgan', 'Unassigned']);
    expect(component.visibleGroups()[0].stories.map(story => story.FormattedID)).toEqual([
      'US2',
      'US4',
    ]);

    component.search.set('resolve blocker');
    expect(component.visibleGroups()[0].stories.map(story => story.FormattedID)).toEqual(['US2']);

    component.selectedStates.set(['Accepted']);
    component.search.set('');
    expect(component.visibleGroups()).toEqual([]);
  });

  it('persists hidden Feature cards and their order separately for each project', async () => {
    localStorage.setItem(
      'silver2.rally-card-layout:project-1',
      JSON.stringify({
        order: ['/feature/2', '/feature/1'],
        hidden: ['/feature/1'],
      })
    );
    fixture.detectChanges();
    await component.load();
    fixture.detectChanges();

    expect(component.orderedGroups().map(group => group.feature._ref)).toEqual([
      '/feature/2',
      '/feature/1',
      '/feature/3',
    ]);
    expect(component.visibleGroups().map(group => group.feature._ref)).toEqual([
      '/feature/2',
      '/feature/3',
    ]);

    component.toggleFeatureCard('/feature/1');
    expect(component.visibleGroups().map(group => group.feature._ref)).toEqual([
      '/feature/2',
      '/feature/1',
      '/feature/3',
    ]);
    component.moveFeatureCard('/feature/1', -1);

    const saved = JSON.parse(
      localStorage.getItem('silver2.rally-card-layout:project-1') ?? '{}'
    ) as {
      order: string[];
      hidden: string[];
      memberOrder: string[];
      hiddenMembers: string[];
      assignmentCards: unknown[];
      assignmentOrder: string[];
      hiddenAssignments: string[];
      cardPreferences: Record<string, unknown>;
      unassignedHidden: boolean;
      overviewHidden: boolean;
      stateSummaryHidden: boolean;
      staleHidden: boolean;
      staleStates: string[];
      staleAssignees: string[];
    };
    expect(saved).toEqual({
      order: ['/feature/1', '/feature/2', '/feature/3'],
      hidden: [],
      memberOrder: ['123', '456'],
      hiddenMembers: [],
      assignmentCards: [],
      assignmentOrder: [],
      hiddenAssignments: [],
      cardPreferences: {},
      unassignedHidden: false,
      overviewHidden: true,
      stateSummaryHidden: true,
      staleHidden: true,
      staleStates: [],
      staleAssignees: [],
    });

    fixture.nativeElement.querySelector('[aria-controls="rally-card-editor"]').click();
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('rally.dashboard.editorTitle');
    expect(
      fixture.nativeElement
        .querySelector('[aria-controls="rally-card-editor"]')
        .getAttribute('aria-expanded')
    ).toBe('true');
    expect(fixture.nativeElement.querySelector('[role="status"]')).toBeTruthy();

    const visibilityButton = fixture.nativeElement.querySelector(
      '.dashboard-editor-row [aria-pressed]'
    ) as HTMLButtonElement;
    expect(visibilityButton.getAttribute('aria-pressed')).toBe('false');
    visibilityButton.click();
    fixture.detectChanges();
    expect(visibilityButton.getAttribute('aria-pressed')).toBe('true');
  });

  it('shows workload cards for configured team members and saves their visibility and order', async () => {
    fixture.detectChanges();
    await component.load();
    fixture.detectChanges();

    expect(
      component.visibleTeamMemberCards().map(member => ({
        id: member.id,
        name: member.name,
        storyIds: member.stories.map(({ story }) => story.FormattedID),
      }))
    ).toEqual([
      { id: '123', name: 'Alex', storyIds: ['US1'] },
      { id: '456', name: 'Morgan', storyIds: ['US2'] },
    ]);
    expect(fixture.nativeElement.textContent).toContain('rally.dashboard.teamWorkloadTitle');

    component.selectedAssignees.set(['Morgan']);
    expect(
      component.visibleTeamMemberCards().map(member => ({
        name: member.name,
        storyIds: member.stories.map(({ story }) => story.FormattedID),
      }))
    ).toEqual([
      { name: 'Alex', storyIds: [] },
      { name: 'Morgan', storyIds: ['US2'] },
    ]);
    component.selectedAssignees.set([]);

    fixture.nativeElement.querySelector('[aria-controls="rally-card-editor"]').click();
    fixture.detectChanges();
    const memberVisibilityButton = fixture.nativeElement.querySelector(
      '.member-card-editor [aria-pressed]'
    ) as HTMLButtonElement;
    memberVisibilityButton.click();
    fixture.detectChanges();
    expect(memberVisibilityButton.getAttribute('aria-pressed')).toBe('true');
    component.moveMemberCard('456', -1);
    expect(component.visibleTeamMemberCards().map(member => member.id)).toEqual(['456']);

    const saved = JSON.parse(
      localStorage.getItem('silver2.rally-card-layout:project-1') ?? '{}'
    ) as {
      order: string[];
      hidden: string[];
      memberOrder: string[];
      hiddenMembers: string[];
      assignmentCards: unknown[];
      assignmentOrder: string[];
      hiddenAssignments: string[];
      cardPreferences: Record<string, unknown>;
      unassignedHidden: boolean;
      overviewHidden: boolean;
      stateSummaryHidden: boolean;
      staleHidden: boolean;
      staleStates: string[];
      staleAssignees: string[];
    };
    expect(saved).toEqual({
      order: ['/feature/1', '/feature/2', '/feature/3'],
      hidden: [],
      memberOrder: ['456', '123'],
      hiddenMembers: ['123'],
      assignmentCards: [],
      assignmentOrder: [],
      hiddenAssignments: [],
      cardPreferences: {},
      unassignedHidden: false,
      overviewHidden: true,
      stateSummaryHidden: true,
      staleHidden: true,
      staleStates: [],
      staleAssignees: [],
    });
  });

  it('creates configurable assignment cards and persists their layout per project', async () => {
    fixture.detectChanges();
    await component.load();

    expect(component.assignmentAssigneeOptions()).toEqual([
      { id: '123', name: 'Alex' },
      { id: '999', name: 'External contributor' },
      { id: '456', name: 'Morgan' },
    ]);
    component.assignmentAssigneeId.set('999');
    component.addAssignmentCard();
    const [card] = component.allAssignmentCards();
    expect(card.assigneeName).toBe('External contributor');
    expect(component.countStories(card.groups)).toBe(1);
    expect(component.countUniqueFeatures(card.groups)).toBe(1);

    component.setCardSize(component.assignmentCardPreferenceKey(card.id), 'wide');
    component.updateCardPreference(component.assignmentCardPreferenceKey(card.id), {
      showStoryCount: false,
    });
    component.toggleAssignmentCard(card.id);

    const saved = JSON.parse(
      localStorage.getItem('silver2.rally-card-layout:project-1') ?? '{}'
    ) as {
      assignmentCards: { id: string; assigneeId: string; assigneeName: string }[];
      assignmentOrder: string[];
      hiddenAssignments: string[];
      cardPreferences: Record<
        string,
        {
          size: 'compact' | 'wide' | 'full';
          showFeatureCount: boolean;
          showStoryCount: boolean;
          showFeatureList: boolean;
        }
      >;
    };
    expect(saved.assignmentCards).toEqual([
      { id: card.id, assigneeId: '999', assigneeName: 'External contributor' },
    ]);
    expect(saved.assignmentOrder).toEqual([card.id]);
    expect(saved.hiddenAssignments).toEqual([card.id]);
    expect(saved.cardPreferences[card.id]).toEqual({
      size: 'wide',
      showFeatureCount: true,
      showStoryCount: false,
      showFeatureList: true,
    });

    await component.load();
    expect(component.allAssignmentCards().map(item => item.id)).toEqual([card.id]);
    expect(component.hiddenAssignmentCardIds()).toEqual([card.id]);
    expect(component.cardPreference(card.id)).toEqual(saved.cardPreferences[card.id]);

    component.removeAssignmentCard(card.id);
    expect(component.allAssignmentCards()).toEqual([]);
    expect(
      JSON.parse(localStorage.getItem('silver2.rally-card-layout:project-1') ?? '{}')
        .assignmentCards
    ).toEqual([]);
    expect(component.cardPreferences()[card.id]).toBeUndefined();
  });

  it('groups unassigned Stories and empty Features using Warren semantics and active filters', async () => {
    fixture.detectChanges();
    await component.load();

    expect(
      component.unassignedGroups().map(group => ({
        feature: group.feature.FormattedID,
        storyIds: group.stories.map(story => story.FormattedID),
      }))
    ).toEqual([
      { feature: 'F1', storyIds: ['US4'] },
      { feature: 'F2', storyIds: ['US5'] },
      { feature: 'F3', storyIds: [] },
    ]);
    expect(component.unassignedStoryCount()).toBe(2);

    component.selectedStates.set(['New']);
    expect(
      component.unassignedGroups().map(group => ({
        feature: group.feature.FormattedID,
        storyIds: group.stories.map(story => story.FormattedID),
      }))
    ).toEqual([{ feature: 'F1', storyIds: ['US4'] }]);

    component.selectedStates.set([]);
    component.selectedAssignees.set(['Unassigned']);
    expect(
      component.unassignedGroups().flatMap(group => group.stories.map(story => story.FormattedID))
    ).toEqual(['US4', 'US5']);

    component.selectedAssignees.set([]);
    component.search.set('no stories yet');
    expect(component.unassignedGroups().map(group => group.feature.FormattedID)).toEqual(['F3']);

    component.search.set('');
    fixture.detectChanges();
    fixture.nativeElement.querySelector('[aria-controls="rally-card-editor"]').click();
    fixture.detectChanges();
    const visibilityButton = fixture.nativeElement.querySelector(
      '[aria-labelledby="rally-unassigned-card-title"] [aria-pressed]'
    ) as HTMLButtonElement;
    visibilityButton.click();
    fixture.detectChanges();

    expect(component.unassignedCardHidden()).toBe(true);
    expect(fixture.nativeElement.textContent).not.toContain('rally.dashboard.unassignedEyebrow');
    const saved = JSON.parse(
      localStorage.getItem('silver2.rally-card-layout:project-1') ?? '{}'
    ) as { unassignedHidden: boolean };
    expect(saved.unassignedHidden).toBe(true);
  });

  it('shows a filter-aware optional project overview card with Warren workload metrics', async () => {
    fixture.detectChanges();
    await component.load();
    fixture.detectChanges();

    expect(component.overviewCardHidden()).toBe(true);
    expect(fixture.nativeElement.textContent).not.toContain('rally.dashboard.projectPulseEyebrow');
    expect(component.overviewMetrics()).toEqual({
      open: 3,
      inProgress: 1,
      blocked: 1,
      stale: 1,
      accepted: 2,
    });

    component.selectedAssignees.set(['Morgan']);
    expect(component.overviewMetrics()).toEqual({
      open: 1,
      inProgress: 1,
      blocked: 1,
      stale: 1,
      accepted: 0,
    });

    component.selectedAssignees.set([]);
    const groupLoadCount = api.getFeatureGroups.mock.calls.length;
    fixture.nativeElement.querySelector('[aria-controls="rally-card-editor"]').click();
    fixture.detectChanges();
    const overviewVisibilityButton = fixture.nativeElement.querySelector(
      '[aria-labelledby="rally-project-overview-title"] [aria-pressed]'
    ) as HTMLButtonElement;
    expect(overviewVisibilityButton.getAttribute('aria-pressed')).toBe('true');
    overviewVisibilityButton.click();
    fixture.detectChanges();

    expect(component.overviewCardHidden()).toBe(false);
    expect(fixture.nativeElement.textContent).toContain('rally.dashboard.projectPulseEyebrow');
    expect(fixture.nativeElement.textContent).toContain('rally.dashboard.openStories');
    const saved = JSON.parse(
      localStorage.getItem('silver2.rally-card-layout:project-1') ?? '{}'
    ) as { overviewHidden: boolean };
    expect(saved.overviewHidden).toBe(false);
    expect(api.getFeatureGroups).toHaveBeenCalledTimes(groupLoadCount);
  });

  it('shows per-state Story totals using the current filters and persists card visibility', async () => {
    fixture.detectChanges();
    await component.load();
    fixture.detectChanges();

    expect(component.stateSummaryCardHidden()).toBe(true);
    expect(component.stateSummary()).toEqual([
      { state: 'New', count: 1 },
      { state: 'Defined', count: 0 },
      { state: 'In-Progress', count: 1 },
      { state: 'Completed', count: 1 },
      { state: 'Accepted', count: 2 },
    ]);

    component.selectedStates.set(['In-Progress', 'Accepted']);
    expect(component.stateSummary()).toEqual([
      { state: 'New', count: 0 },
      { state: 'Defined', count: 0 },
      { state: 'In-Progress', count: 1 },
      { state: 'Completed', count: 0 },
      { state: 'Accepted', count: 2 },
    ]);
    component.selectedStates.set([]);
    component.search.set('resolve blocker');
    expect(component.stateSummary().map(({ count }) => count)).toEqual([0, 0, 1, 0, 0]);
    component.search.set('');

    fixture.nativeElement.querySelector('[aria-controls="rally-card-editor"]').click();
    fixture.detectChanges();
    const visibilityButton = fixture.nativeElement.querySelector(
      '[aria-labelledby="rally-state-summary-title"] [aria-pressed]'
    ) as HTMLButtonElement;
    expect(visibilityButton.getAttribute('aria-pressed')).toBe('true');
    visibilityButton.click();
    fixture.detectChanges();

    expect(component.stateSummaryCardHidden()).toBe(false);
    expect(fixture.nativeElement.textContent).toContain('rally.dashboard.stateSummaryEyebrow');
    expect(fixture.nativeElement.querySelectorAll('.state-summary-list dt').length).toBe(5);
    const saved = JSON.parse(
      localStorage.getItem('silver2.rally-card-layout:project-1') ?? '{}'
    ) as { stateSummaryHidden: boolean };
    expect(saved.stateSummaryHidden).toBe(false);
  });

  it('lists stale Stories using Warren date rules, local filters, ordering and project preferences', async () => {
    fixture.detectChanges();
    await component.load();
    const now = Date.now();
    const week = 7 * 24 * 60 * 60 * 1000;
    component.groups.set([
      {
        feature: { _ref: '/feature/stale', FormattedID: 'F-stale', Name: 'Stale work' },
        stories: [
          {
            ObjectID: 10,
            FormattedID: 'US10',
            Name: 'Exactly one week',
            LastUpdateDate: new Date(now - week + 5_000).toISOString(),
            ScheduleState: 'Defined',
            c_Assignee: { _refObjectName: 'Alex' },
          },
          {
            ObjectID: 11,
            FormattedID: 'US11',
            Name: 'Just stale',
            LastUpdateDate: new Date(now - week - 1).toISOString(),
            ScheduleState: 'In-Progress',
            c_Assignee: { _refObjectName: 'Morgan' },
          },
          {
            ObjectID: 12,
            FormattedID: 'US12',
            Name: 'Creation date fallback',
            CreationDate: new Date(now - 10 * 24 * 60 * 60 * 1000).toISOString(),
            ScheduleState: 'New',
            c_Assignee: { _refObjectName: 'Alex' },
          },
          {
            ObjectID: 13,
            FormattedID: 'US13',
            Name: 'Invalid update date',
            LastUpdateDate: 'not-a-date',
            CreationDate: new Date(now - 20 * 24 * 60 * 60 * 1000).toISOString(),
          },
          {
            ObjectID: 14,
            FormattedID: 'US14',
            Name: 'Missing dates',
          },
        ],
      },
    ]);

    expect(component.staleStoryEntries().map(({ story }) => story.FormattedID)).toEqual([
      'US12',
      'US11',
    ]);
    expect(component.staleStoryEntries().map(({ ageDays }) => ageDays)).toEqual([10, 7]);

    component.staleSelectedStates.set(['In-Progress']);
    expect(component.filteredStaleStories().map(({ story }) => story.FormattedID)).toEqual([
      'US11',
    ]);
    component.staleSelectedStates.set([]);
    component.staleSelectedAssignees.set(['Alex']);
    expect(component.filteredStaleStories().map(({ story }) => story.FormattedID)).toEqual([
      'US12',
    ]);

    component.toggleStaleCard();
    component.persistStaleFilters();
    const saved = JSON.parse(
      localStorage.getItem('silver2.rally-card-layout:project-1') ?? '{}'
    ) as {
      staleHidden: boolean;
      staleStates: string[];
      staleAssignees: string[];
    };
    expect(saved.staleHidden).toBe(false);
    expect(saved.staleStates).toEqual([]);
    expect(saved.staleAssignees).toEqual(['Alex']);

    component.staleSelectedAssignees.set([]);
    await component.load();
    expect(component.staleCardHidden()).toBe(false);
    expect(component.staleSelectedAssignees()).toEqual(['Alex']);
  });

  it('opens read-only Story details without writing and renders Rally text as text', async () => {
    fixture.detectChanges();
    await component.load();
    fixture.detectChanges();

    const detailsButton = [...fixture.nativeElement.querySelectorAll('button')].find(button =>
      button.textContent.includes('rally.storyDetails.open')
    ) as HTMLButtonElement;
    detailsButton.click();
    fixture.detectChanges();

    const dialog = fixture.nativeElement.querySelector('.story-detail-dialog') as HTMLDialogElement;
    expect(dialog.open).toBe(true);
    expect(dialog.textContent).toContain('rally.storyDetails.feature');
    expect(dialog.textContent).toContain('APP-12');
    expect(dialog.textContent).toContain('Release criteria');
    expect(dialog.textContent).toContain('<img src=x onerror=alert(1)>A release description');
    expect(dialog.querySelector('img')).toBeNull();
    expect(api.updateStory).not.toHaveBeenCalled();
    expect(api.updateStoryTask).not.toHaveBeenCalled();

    (dialog.querySelector('button[type="submit"]') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(dialog.open).toBe(false);
    await vi.waitFor(() => expect(component.selectedStoryDetail()).toBeNull());
  });

  it('requires confirmation before sending only the changed story fields to Warren', async () => {
    fixture.detectChanges();
    await component.load();
    const story = component.groups()[0].stories[0];
    const dialog = document.createElement('dialog');
    vi.spyOn(dialog, 'showModal').mockImplementation(() => undefined);

    component.startEditing(story);
    component.updateDraft({ Name: 'Prepare the release', ScheduleState: 'Completed' });
    component.requestStorySave(story, dialog);

    expect(dialog.showModal).toHaveBeenCalled();
    expect(api.updateStory).not.toHaveBeenCalled();

    closeSaveDialog(component, dialog, '');
    expect(api.updateStory).not.toHaveBeenCalled();

    component.startEditing(story);
    component.updateDraft({ Name: 'Prepare the release', ScheduleState: 'Completed' });
    component.requestStorySave(story, dialog);
    closeSaveDialog(component, dialog, 'confirm');
    await vi.waitFor(() =>
      expect(api.updateStory).toHaveBeenCalledWith('project-1', story, {
        Name: 'Prepare the release',
        ScheduleState: 'Completed',
      })
    );
    await vi.waitFor(() => expect(component.busyStoryId()).toBe(null));

    expect(component.groups()[0].stories[0].Name).toBe('Prepare the release');
    expect(component.groups()[0].stories[0].ScheduleState).toBe('Completed');
    expect(component.notice()).toBeTruthy();
  });

  it('loads Tasks for a User Story and requires confirmation before a minimal Task PATCH', async () => {
    fixture.detectChanges();
    await component.load();
    const story = component.groups()[0].stories[0];
    const dialog = document.createElement('dialog');
    vi.spyOn(dialog, 'showModal').mockImplementation(() => undefined);

    await component.toggleStoryTasks(story);
    expect(api.getStoryTasks).toHaveBeenCalledWith('project-1', 'US1');
    expect(component.storyTasks()['US1'][0].FormattedID).toBe('TA456');

    const task = component.storyTasks()['US1'][0];
    component.openTask('US1', task);
    component.startEditingTask(task);
    component.updateTaskDraft({ Name: 'Add expanded release coverage' });
    component.requestTaskSave(dialog);

    expect(dialog.showModal).toHaveBeenCalled();
    expect(api.updateStoryTask).not.toHaveBeenCalled();
    closeSaveDialog(component, dialog, '');
    expect(api.updateStoryTask).not.toHaveBeenCalled();

    component.startEditingTask(task);
    component.updateTaskDraft({ Name: 'Add expanded release coverage' });
    component.requestTaskSave(dialog);
    closeSaveDialog(component, dialog, 'confirm');
    await vi.waitFor(() =>
      expect(api.updateStoryTask).toHaveBeenCalledWith('project-1', 'US1', task, {
        Name: 'Add expanded release coverage',
      })
    );
    await vi.waitFor(() => expect(component.busyTaskId()).toBe(null));

    expect(component.storyTasks()['US1'][0].Name).toBe('Add expanded release coverage');
    expect(component.notice()).toBeTruthy();
  });
});

function closeSaveDialog(component: Rally, dialog: HTMLDialogElement, returnValue: string): void {
  dialog.returnValue = returnValue;
  const event = new Event('close');
  Object.defineProperty(event, 'currentTarget', { value: dialog });
  component.onSaveDialogClose(event);
}
