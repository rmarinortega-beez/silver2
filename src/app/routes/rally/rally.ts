import { HttpErrorResponse } from '@angular/common/http';
import { Component, ElementRef, OnInit, computed, inject, signal, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatSelectModule } from '@angular/material/select';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';

import {
  RallyFeatureGroup,
  RallyMilestone,
  RallyProjectConfiguration,
  RallyReference,
  RallyRoster,
  RallyStory,
  RallyStoryDeployment,
  RallyStoryUpdate,
  RallyTask,
  RallyTaskUpdate,
  WarrenRallyService,
} from './warren-rally.service';

interface StoryEditDraft {
  Name: string;
  Description: string;
  Notes: string;
  ScheduleState: string;
  PlanEstimate: string;
  Blocked: boolean;
  Ready: boolean;
  AcceptanceCriteria: string;
  OwnerId: string;
}

interface TaskEditDraft {
  Name: string;
  Description: string;
  Notes: string;
  State: string;
  OwnerId: string;
}

type DashboardCardSize = 'compact' | 'wide' | 'full';

interface DashboardCardPreferences {
  size: DashboardCardSize;
  showFeatureCount: boolean;
  showStoryCount: boolean;
  showFeatureList: boolean;
}

interface AssignmentDashboardCard {
  id: string;
  assigneeId: string;
  assigneeName: string;
}

@Component({
  selector: 'app-rally',
  imports: [
    FormsModule,
    MatButtonModule,
    MatCardModule,
    MatFormFieldModule,
    MatSelectModule,
    TranslatePipe,
  ],
  templateUrl: './rally.html',
  styleUrl: './rally.scss',
})
export class Rally implements OnInit {
  private readonly service = inject(WarrenRallyService);
  private readonly translate = inject(TranslateService);
  private readonly deploymentAcceptanceDialog = viewChild<ElementRef<HTMLDialogElement>>(
    'deploymentAcceptanceDialog'
  );

  readonly projects = signal<RallyProjectConfiguration[]>([]);
  readonly roster = signal<RallyRoster>({ teams: [], people: [] });
  readonly selectedProjectId = signal('');
  readonly groups = signal<RallyFeatureGroup[]>([]);
  readonly search = signal('');
  readonly selectedStates = signal<string[]>([]);
  readonly selectedAssignees = signal<string[]>([]);
  readonly dashboardEditorOpen = signal(false);
  readonly hiddenFeatureRefs = signal<string[]>([]);
  readonly featureCardOrder = signal<string[]>([]);
  readonly hiddenMemberIds = signal<string[]>([]);
  readonly memberCardOrder = signal<string[]>([]);
  readonly unassignedCardHidden = signal(false);
  readonly overviewCardHidden = signal(true);
  readonly stateSummaryCardHidden = signal(true);
  readonly staleCardHidden = signal(true);
  readonly staleSelectedStates = signal<string[]>([]);
  readonly staleSelectedAssignees = signal<string[]>([]);
  readonly dashboardLayoutStatus = signal('');
  readonly cardPreferences = signal<Record<string, DashboardCardPreferences>>({});
  readonly assignmentCards = signal<AssignmentDashboardCard[]>([]);
  readonly hiddenAssignmentCardIds = signal<string[]>([]);
  readonly assignmentCardOrder = signal<string[]>([]);
  readonly assignmentAssigneeId = signal('');
  readonly stateOptions = ['New', 'Defined', 'In-Progress', 'Completed', 'Accepted'];
  readonly deploymentEnvironments: RallyStoryDeployment['environment'][] = ['TST', 'PRE', 'PRO'];
  readonly assigneeOptions = computed(() => {
    const assignees = this.groups().flatMap(({ stories }) =>
      stories
        .filter(story => !this.isAcceptedUnassignedStory(story))
        .map(story => this.assigneeFilterLabel(story))
    );
    return [...new Set(assignees)].sort((left, right) => left.localeCompare(right));
  });
  readonly loading = signal(true);
  readonly loadingGroups = signal(false);
  readonly error = signal('');
  readonly writeError = signal('');
  readonly notice = signal('');
  readonly busyStoryId = signal<string | null>(null);
  readonly selectedStoryDetail = signal<RallyStory | null>(null);
  readonly editingStoryId = signal<string | null>(null);
  readonly editDraft = signal<StoryEditDraft | null>(null);
  readonly pendingSave = signal<{
    projectId: string;
    story: RallyStory;
    updates: RallyStoryUpdate;
  } | null>(null);
  readonly expandedTaskStoryId = signal<string | null>(null);
  readonly storyTasks = signal<Record<string, RallyTask[]>>({});
  readonly loadingTasksStoryId = signal<string | null>(null);
  readonly taskLoadError = signal('');
  readonly selectedTask = signal<{ storyId: string; task: RallyTask } | null>(null);
  readonly taskEditDraft = signal<TaskEditDraft | null>(null);
  readonly taskWriteError = signal('');
  readonly busyTaskId = signal<string | null>(null);
  readonly storyMilestones = signal<Record<string, RallyMilestone[]>>({});
  readonly milestoneSearchQuery = signal('');
  readonly milestoneSearchResults = signal<RallyMilestone[]>([]);
  readonly milestoneSearchBusy = signal(false);
  readonly milestoneSaveBusy = signal(false);
  readonly milestoneError = signal('');
  private milestoneLoadRequest = 0;
  private milestoneSearchRequest = 0;
  readonly pendingTaskSave = signal<{
    projectId: string;
    storyId: string;
    task: RallyTask;
    updates: RallyTaskUpdate;
  } | null>(null);
  readonly pendingDeploymentAcceptance = signal<{
    projectId: string;
    story: RallyStory;
  } | null>(null);
  readonly busyDeployment = signal('');

  readonly selectedProject = computed(
    () => this.projects().find(project => project.id === this.selectedProjectId()) ?? null
  );

  readonly selectedTeam = computed(() => {
    const teamId = this.selectedProject()?.teamId;
    return teamId ? (this.roster().teams.find(team => team.id === teamId) ?? null) : null;
  });

  readonly orderedGroups = computed(() => {
    const order = new Map(this.featureCardOrder().map((ref, index) => [ref, index]));
    return [...this.groups()].sort(
      (left, right) =>
        (order.get(left.feature._ref ?? '') ?? Number.MAX_SAFE_INTEGER) -
        (order.get(right.feature._ref ?? '') ?? Number.MAX_SAFE_INTEGER)
    );
  });

  readonly matchingGroups = computed(() => {
    const query = this.search().trim().toLocaleLowerCase();
    const states = new Set(this.selectedStates());
    const assignees = new Set(this.selectedAssignees());
    if (!query && !states.size && !assignees.size) return this.orderedGroups();

    return this.orderedGroups()
      .map(group => {
        const featureMatches = !!query && this.searchable(group.feature).includes(query);
        const stories = group.stories.filter(story => {
          const matchesState = !states.size || states.has(story.ScheduleState ?? 'New');
          const assignee = this.assigneeFilterLabel(story);
          const matchesAssignee =
            !assignees.size || (assignees.has(assignee) && !this.isAcceptedUnassignedStory(story));
          const matchesSearch = !query || featureMatches || this.searchable(story).includes(query);
          return matchesState && matchesAssignee && matchesSearch;
        });
        const keepEmptyFeature = featureMatches && !states.size && !assignees.size;
        return stories.length || keepEmptyFeature ? { ...group, stories } : null;
      })
      .filter((group): group is RallyFeatureGroup => group !== null);
  });

  readonly visibleGroups = computed(() => {
    const hidden = new Set(this.hiddenFeatureRefs());
    return this.matchingGroups().filter(group => !hidden.has(group.feature._ref ?? ''));
  });

  readonly allTeamMemberCards = computed(() => {
    const groups = this.matchingGroups();
    const order = new Map(this.memberCardOrder().map((id, index) => [id, index]));
    return (this.selectedTeam()?.people ?? [])
      .filter(person => person.rallyUserId)
      .map(person => ({
        id: person.rallyUserId,
        name: person.name,
        stories: groups.flatMap(group =>
          group.stories
            .filter(story => this.rallyAssigneeId(story) === person.rallyUserId)
            .map(story => ({ feature: group.feature, story }))
        ),
      }))
      .sort(
        (left, right) =>
          (order.get(left.id) ?? Number.MAX_SAFE_INTEGER) -
          (order.get(right.id) ?? Number.MAX_SAFE_INTEGER)
      );
  });

  readonly visibleTeamMemberCards = computed(() => {
    const hidden = new Set(this.hiddenMemberIds());
    return this.allTeamMemberCards().filter(card => !hidden.has(card.id));
  });

  readonly assignmentAssigneeOptions = computed(() => {
    const people = new Map<string, { id: string; name: string }>();
    for (const person of this.selectedTeam()?.people ?? this.roster().people) {
      if (person.rallyUserId) {
        people.set(person.rallyUserId, { id: person.rallyUserId, name: person.name });
      }
    }
    for (const { stories } of this.groups()) {
      for (const story of stories) {
        const id = this.rallyAssigneeId(story);
        const name = story.c_Assignee?._refObjectName;
        if (id && name && !people.has(id)) people.set(id, { id, name });
      }
    }
    return [...people.values()].sort((left, right) => left.name.localeCompare(right.name));
  });

  readonly allAssignmentCards = computed(() => {
    const groups = this.matchingGroups();
    const order = new Map(this.assignmentCardOrder().map((id, index) => [id, index]));
    return this.assignmentCards()
      .map(card => ({
        ...card,
        groups: groups.flatMap(({ feature, stories }) => {
          const assignedStories = stories.filter(
            story => this.rallyAssigneeId(story) === card.assigneeId
          );
          return assignedStories.length ? [{ feature, stories: assignedStories }] : [];
        }),
      }))
      .sort(
        (left, right) =>
          (order.get(left.id) ?? Number.MAX_SAFE_INTEGER) -
          (order.get(right.id) ?? Number.MAX_SAFE_INTEGER)
      );
  });

  readonly visibleAssignmentCards = computed(() => {
    const hidden = new Set(this.hiddenAssignmentCardIds());
    return this.allAssignmentCards().filter(card => !hidden.has(card.id));
  });

  readonly unassignedGroups = computed(() => {
    const query = this.search().trim().toLocaleLowerCase();
    const states = new Set(this.selectedStates());
    const assignees = new Set(this.selectedAssignees());
    const knownAssignees = new Set(
      (this.selectedTeam()?.people ?? []).map(person => person.rallyUserId).filter(Boolean)
    );

    return this.orderedGroups().flatMap(group => {
      const featureMatches = Boolean(query && this.searchable(group.feature).includes(query));
      if (!group.stories.length) {
        return !states.size && !assignees.size && (!query || featureMatches) ? [group] : [];
      }

      const stories = group.stories.filter(story => {
        if (story.ScheduleState?.trim().toLowerCase() === 'accepted') return false;
        const assigneeId = this.rallyAssigneeId(story);
        if (assigneeId && knownAssignees.has(assigneeId)) return false;

        const matchesState = !states.size || states.has(story.ScheduleState ?? 'New');
        const assigneeLabel = this.assigneeFilterLabel(story);
        const matchesAssignee =
          !assignees.size ||
          assignees.has(assigneeLabel) ||
          (assignees.has('Unassigned') && (!assigneeId || !knownAssignees.has(assigneeId)));
        const matchesSearch = !query || featureMatches || this.searchable(story).includes(query);
        return matchesState && matchesAssignee && matchesSearch;
      });

      return stories.length ? [{ ...group, stories }] : [];
    });
  });

  readonly unassignedStoryCount = computed(() =>
    this.unassignedGroups().reduce((count, group) => count + group.stories.length, 0)
  );

  readonly metrics = computed(() => {
    const stories = this.groups().flatMap(group => group.stories);
    return {
      total: stories.length,
      blocked: stories.filter(story => story.Blocked).length,
      accepted: stories.filter(story => story.ScheduleState?.toLowerCase() === 'accepted').length,
      stale: stories.filter(story => story.ScheduleState?.toLowerCase() === 'stale').length,
    };
  });

  readonly overviewMetrics = computed(() => {
    const stories = this.matchingGroups().flatMap(group => group.stories);
    const accepted = stories.filter(
      story => story.ScheduleState?.trim().toLowerCase() === 'accepted'
    ).length;
    const staleThreshold = 7 * 24 * 60 * 60 * 1000;
    return {
      open: stories.length - accepted,
      inProgress: stories.filter(
        story => story.ScheduleState?.trim().toLowerCase() === 'in-progress'
      ).length,
      blocked: stories.filter(story => story.Blocked).length,
      stale: stories.filter(story => {
        const dateValue = story.LastUpdateDate ?? story.CreationDate;
        if (!dateValue) return false;
        const changedAt = Date.parse(dateValue);
        return Number.isFinite(changedAt) && Date.now() - changedAt > staleThreshold;
      }).length,
      accepted,
    };
  });

  readonly stateSummary = computed(() => {
    const stories = this.matchingGroups().flatMap(group => group.stories);
    return this.stateOptions.map(state => ({
      state,
      count: stories.filter(story => (story.ScheduleState ?? 'New') === state).length,
    }));
  });

  readonly staleStoryEntries = computed(() => {
    const now = Date.now();
    const staleThreshold = 7 * 24 * 60 * 60 * 1000;
    return this.matchingGroups()
      .flatMap(group =>
        group.stories.flatMap(story => {
          const changedAt = this.storyLastChangedAt(story);
          if (changedAt === null || now - changedAt <= staleThreshold) return [];
          return [
            {
              feature: group.feature,
              story,
              changedAt,
              ageDays: Math.floor((now - changedAt) / (24 * 60 * 60 * 1000)),
            },
          ];
        })
      )
      .sort((left, right) => left.changedAt - right.changedAt);
  });

  readonly staleAssigneeOptions = computed(() =>
    [
      ...new Set(
        this.staleStoryEntries()
          .filter(({ story }) => !this.isAcceptedUnassignedStory(story))
          .map(({ story }) => this.assigneeFilterLabel(story))
      ),
    ].sort((left, right) => left.localeCompare(right))
  );

  readonly filteredStaleStories = computed(() => {
    const states = new Set(this.staleSelectedStates());
    const assignees = new Set(this.staleSelectedAssignees());
    return this.staleStoryEntries().filter(({ story }) => {
      const matchesState = !states.size || states.has(story.ScheduleState ?? 'New');
      const assignee = this.assigneeFilterLabel(story);
      const matchesAssignee =
        !assignees.size ||
        (assignees.has(assignee) &&
          !(assignee === 'Unassigned' && this.isAcceptedUnassignedStory(story)));
      return matchesState && matchesAssignee;
    });
  });

  ngOnInit(): void {
    void this.load();
  }

  async load(): Promise<void> {
    this.loading.set(true);
    this.error.set('');
    try {
      const [projects, roster] = await Promise.all([
        this.service.listProjects(),
        this.service.getTeams(),
      ]);
      this.projects.set(projects);
      this.roster.set(roster);

      const selectedId = projects.some(project => project.id === this.selectedProjectId())
        ? this.selectedProjectId()
        : (projects[0]?.id ?? '');
      this.selectedProjectId.set(selectedId);
      if (selectedId) await this.loadGroups(selectedId);
      else this.groups.set([]);
    } catch (error) {
      this.error.set(this.errorMessage(error));
    } finally {
      this.loading.set(false);
    }
  }

  async selectProject(projectId: string): Promise<void> {
    this.cancelEditing();
    this.pendingSave.set(null);
    this.expandedTaskStoryId.set(null);
    this.selectedTask.set(null);
    this.taskEditDraft.set(null);
    this.pendingTaskSave.set(null);
    this.selectedProjectId.set(projectId);
    this.storyMilestones.set({});
    this.search.set('');
    this.dashboardEditorOpen.set(false);
    if (projectId) await this.loadGroups(projectId);
    else {
      this.groups.set([]);
      this.restoreDashboardLayout('', []);
    }
  }

  moveFeatureCard(featureRef: string, offset: -1 | 1): void {
    const current = this.orderedGroups().map(group => group.feature._ref ?? '');
    const index = current.indexOf(featureRef);
    const targetIndex = index + offset;
    if (index < 0 || targetIndex < 0 || targetIndex >= current.length) return;
    [current[index], current[targetIndex]] = [current[targetIndex], current[index]];
    this.featureCardOrder.set(current);
    const group = this.groups().find(item => item.feature._ref === featureRef);
    this.persistDashboardLayout(
      this.translate.instant('rally.dashboard.cardMoved', {
        name: group ? this.featureCardLabel(group) : featureRef,
        position: targetIndex + 1,
      })
    );
  }

  toggleFeatureCard(featureRef: string): void {
    const wasHidden = this.hiddenFeatureRefs().includes(featureRef);
    this.hiddenFeatureRefs.update(hidden =>
      wasHidden ? hidden.filter(ref => ref !== featureRef) : [...hidden, featureRef]
    );
    const group = this.groups().find(item => item.feature._ref === featureRef);
    this.persistDashboardLayout(
      this.translate.instant(
        wasHidden ? 'rally.dashboard.cardShown' : 'rally.dashboard.cardHiddenAnnouncement',
        { name: group ? this.featureCardLabel(group) : featureRef }
      )
    );
  }

  moveMemberCard(memberId: string, offset: -1 | 1): void {
    const current = this.allTeamMemberCards().map(card => card.id);
    const index = current.indexOf(memberId);
    const targetIndex = index + offset;
    if (index < 0 || targetIndex < 0 || targetIndex >= current.length) return;
    [current[index], current[targetIndex]] = [current[targetIndex], current[index]];
    this.memberCardOrder.set(current);
    const member = this.allTeamMemberCards().find(card => card.id === memberId);
    this.persistDashboardLayout(
      this.translate.instant('rally.dashboard.memberCardMoved', {
        name: member?.name ?? memberId,
        position: targetIndex + 1,
      })
    );
  }

  toggleMemberCard(memberId: string): void {
    const wasHidden = this.hiddenMemberIds().includes(memberId);
    this.hiddenMemberIds.update(hidden =>
      wasHidden ? hidden.filter(id => id !== memberId) : [...hidden, memberId]
    );
    const member = this.allTeamMemberCards().find(card => card.id === memberId);
    this.persistDashboardLayout(
      this.translate.instant(
        wasHidden ? 'rally.dashboard.memberCardShown' : 'rally.dashboard.memberCardHidden',
        { name: member?.name ?? memberId }
      )
    );
  }

  cardPreference(key: string): DashboardCardPreferences {
    return (
      this.cardPreferences()[key] ?? {
        size: 'compact',
        showFeatureCount: true,
        showStoryCount: true,
        showFeatureList: true,
      }
    );
  }

  featureCardPreferenceKey(featureRef: string): string {
    return `feature:${featureRef}`;
  }

  memberCardPreferenceKey(memberId: string): string {
    return `member:${memberId}`;
  }

  assignmentCardPreferenceKey(cardId: string): string {
    return cardId;
  }

  setCardSize(key: string, size: string): void {
    if (size === 'compact' || size === 'wide' || size === 'full') {
      this.updateCardPreference(key, { size });
    }
  }

  updateCardPreference(key: string, patch: Partial<DashboardCardPreferences>): void {
    this.cardPreferences.update(current => ({
      ...current,
      [key]: { ...this.cardPreference(key), ...patch },
    }));
    this.persistDashboardLayout('');
  }

  addAssignmentCard(): void {
    const assignee = this.assignmentAssigneeOptions().find(
      person => person.id === this.assignmentAssigneeId()
    );
    if (!assignee) return;
    const card = {
      id: `assignment:${crypto.randomUUID()}`,
      assigneeId: assignee.id,
      assigneeName: assignee.name,
    };
    this.assignmentCards.update(cards => [...cards, card]);
    this.assignmentCardOrder.update(order => [...order, card.id]);
    this.assignmentAssigneeId.set('');
    this.persistDashboardLayout('');
  }

  removeAssignmentCard(cardId: string): void {
    this.assignmentCards.update(cards => cards.filter(card => card.id !== cardId));
    this.hiddenAssignmentCardIds.update(ids => ids.filter(id => id !== cardId));
    this.assignmentCardOrder.update(ids => ids.filter(id => id !== cardId));
    this.cardPreferences.update(preferences => {
      const { [cardId]: _removed, ...remaining } = preferences;
      return remaining;
    });
    this.persistDashboardLayout('');
  }

  toggleAssignmentCard(cardId: string): void {
    const hidden = this.hiddenAssignmentCardIds();
    this.hiddenAssignmentCardIds.set(
      hidden.includes(cardId) ? hidden.filter(id => id !== cardId) : [...hidden, cardId]
    );
    this.persistDashboardLayout('');
  }

  moveAssignmentCard(cardId: string, offset: -1 | 1): void {
    const current = this.allAssignmentCards().map(card => card.id);
    const index = current.indexOf(cardId);
    const targetIndex = index + offset;
    if (index < 0 || targetIndex < 0 || targetIndex >= current.length) return;
    [current[index], current[targetIndex]] = [current[targetIndex], current[index]];
    this.assignmentCardOrder.set(current);
    this.persistDashboardLayout('');
  }

  toggleUnassignedCard(): void {
    this.unassignedCardHidden.update(hidden => !hidden);
    this.persistDashboardLayout(
      this.translate.instant(
        this.unassignedCardHidden()
          ? 'rally.dashboard.unassignedCardHidden'
          : 'rally.dashboard.unassignedCardShown'
      )
    );
  }

  toggleOverviewCard(): void {
    this.overviewCardHidden.update(hidden => !hidden);
    this.persistDashboardLayout(
      this.translate.instant(
        this.overviewCardHidden()
          ? 'rally.dashboard.overviewCardHidden'
          : 'rally.dashboard.overviewCardShown'
      )
    );
  }

  toggleStateSummaryCard(): void {
    this.stateSummaryCardHidden.update(hidden => !hidden);
    this.persistDashboardLayout(
      this.translate.instant(
        this.stateSummaryCardHidden()
          ? 'rally.dashboard.stateSummaryCardHidden'
          : 'rally.dashboard.stateSummaryCardShown'
      )
    );
  }

  toggleStaleCard(): void {
    this.staleCardHidden.update(hidden => !hidden);
    this.persistDashboardLayout(
      this.translate.instant(
        this.staleCardHidden()
          ? 'rally.dashboard.staleCardHidden'
          : 'rally.dashboard.staleCardShown'
      )
    );
  }

  persistStaleFilters(): void {
    this.persistDashboardLayout('');
  }

  isMemberCardHidden(memberId: string): boolean {
    return this.hiddenMemberIds().includes(memberId);
  }

  isFeatureCardHidden(featureRef: string): boolean {
    return this.hiddenFeatureRefs().includes(featureRef);
  }

  toggleDashboardEditor(): void {
    this.dashboardEditorOpen.update(open => !open);
  }

  featureCardLabel(group: RallyFeatureGroup): string {
    return group.feature.Name ?? group.feature._refObjectName ?? group.feature._ref ?? '';
  }

  storyAssignee(story: RallyStory): string {
    return story.c_Assignee?._refObjectName ?? story.Owner?._refObjectName ?? '';
  }

  openStoryDetail(story: RallyStory, dialog: HTMLDialogElement): void {
    this.selectedStoryDetail.set(story);
    this.milestoneSearchRequest++;
    this.milestoneSearchBusy.set(false);
    this.milestoneSearchQuery.set('');
    this.milestoneSearchResults.set([]);
    this.milestoneError.set('');
    void this.loadStoryMilestones(story);
    if (!dialog.open) dialog.showModal();
  }

  closeStoryDetail(): void {
    this.selectedStoryDetail.set(null);
    this.milestoneLoadRequest++;
    this.milestoneSearchRequest++;
    this.milestoneSearchResults.set([]);
  }

  storyMilestoneItems(story: RallyStory): RallyMilestone[] {
    return this.storyMilestones()[this.storyId(story)] ?? [];
  }

  async loadStoryMilestones(story: RallyStory): Promise<void> {
    const projectId = this.selectedProjectId();
    const id = this.storyId(story);
    if (!projectId || !id) return;
    const requestId = ++this.milestoneLoadRequest;
    this.milestoneError.set('');
    try {
      const milestones = await this.service.getStoryMilestones(projectId, id);
      if (requestId !== this.milestoneLoadRequest) return;
      this.storyMilestones.update(current => ({ ...current, [id]: milestones }));
    } catch (error) {
      if (requestId === this.milestoneLoadRequest) {
        this.milestoneError.set(this.errorMessage(error));
      }
    }
  }

  async searchStoryMilestones(): Promise<void> {
    const projectId = this.selectedProjectId();
    const story = this.selectedStoryDetail();
    if (!projectId || !story) return;
    const id = this.storyId(story);
    const requestId = ++this.milestoneSearchRequest;
    this.milestoneSearchBusy.set(true);
    this.milestoneError.set('');
    try {
      const results = await this.service.searchMilestones(
        projectId,
        this.milestoneSearchQuery().trim()
      );
      if (requestId !== this.milestoneSearchRequest) return;
      const linked = new Set(this.storyMilestoneItems(story).map(item => item.FormattedID));
      this.milestoneSearchResults.set(
        results.filter(item => item.FormattedID && !linked.has(item.FormattedID))
      );
    } catch (error) {
      if (requestId === this.milestoneSearchRequest) {
        this.milestoneError.set(this.errorMessage(error));
      }
    } finally {
      if (requestId === this.milestoneSearchRequest) this.milestoneSearchBusy.set(false);
    }
  }

  toggleStoryMilestone(story: RallyStory, milestone: RallyMilestone): void {
    const storyId = this.storyId(story);
    const milestoneId = milestone.FormattedID;
    if (!storyId || !milestoneId) return;
    const current = this.storyMilestoneItems(story);
    if (current.some(item => item.FormattedID === milestoneId)) {
      this.storyMilestones.update(items => ({
        ...items,
        [storyId]: current.filter(item => item.FormattedID !== milestoneId),
      }));
      return;
    }
    this.storyMilestones.update(items => ({
      ...items,
      [storyId]: [...current, milestone],
    }));
    this.milestoneSearchResults.update(items =>
      items.filter(item => item.FormattedID !== milestoneId)
    );
  }

  async saveStoryMilestones(story: RallyStory): Promise<void> {
    const projectId = this.selectedProjectId();
    const id = this.storyId(story);
    if (!projectId || !id || this.milestoneSaveBusy()) return;
    this.milestoneSaveBusy.set(true);
    this.milestoneError.set('');
    try {
      const ids = this.storyMilestoneItems(story).flatMap(item =>
        item.FormattedID ? [item.FormattedID] : []
      );
      const updated = await this.service.updateStoryMilestones(projectId, id, ids);
      this.replaceStory({ ...story, ...updated });
      this.milestoneSearchResults.set([]);
      this.notice.set(
        this.translate.instant('rally.storyMilestones.saved', {
          id,
          count: ids.length,
        })
      );
    } catch (error) {
      this.milestoneError.set(this.errorMessage(error));
    } finally {
      this.milestoneSaveBusy.set(false);
    }
  }

  storyDetailDate(value: string | null | undefined): string {
    if (!value) return '—';
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? value : date.toLocaleString();
  }

  storyDetailValue(value: string | number | null | undefined): string | number {
    return value === null || value === undefined || value === '' ? '—' : value;
  }

  storyFeatureLabel(story: RallyStory): string {
    return [story.Feature?.FormattedID, story.Feature?._refObjectName]
      .filter((value): value is string => Boolean(value))
      .join(' ');
  }

  countUniqueFeatures(entries: { feature: RallyFeatureGroup['feature'] }[]): number {
    return new Set(entries.map(entry => entry.feature._ref ?? entry.feature.FormattedID)).size;
  }

  countStories(groups: RallyFeatureGroup[]): number {
    return groups.reduce((count, group) => count + group.stories.length, 0);
  }

  private assigneeFilterLabel(story: RallyStory): string {
    return story.c_Assignee?._refObjectName ?? 'Unassigned';
  }

  private isAcceptedUnassignedStory(story: RallyStory): boolean {
    return (
      this.assigneeFilterLabel(story) === 'Unassigned' &&
      story.ScheduleState?.trim().toLowerCase() === 'accepted'
    );
  }

  private storyLastChangedAt(story: RallyStory): number | null {
    const value = story.LastUpdateDate ?? story.CreationDate;
    if (!value) return null;
    const timestamp = Date.parse(value);
    return Number.isFinite(timestamp) ? timestamp : null;
  }

  private rallyAssigneeId(story: RallyStory): string {
    return story.c_Assignee?._ref?.match(/\/user\/(\d+)(?:[a-z])?$/i)?.[1] ?? '';
  }

  storyId(story: RallyStory): string {
    return story.FormattedID ?? (story.ObjectID ? `US${story.ObjectID}` : '');
  }

  isDeployed(story: RallyStory, environmentName: RallyStoryDeployment['environment']): boolean {
    return story.deployments?.some(item => item.environment === environmentName) ?? false;
  }

  async updateStoryDeployment(
    story: RallyStory,
    environmentName: RallyStoryDeployment['environment'],
    deployed: boolean
  ): Promise<void> {
    const projectId = this.selectedProjectId();
    const objectId = story.ObjectID;
    if (!projectId || !objectId || this.busyDeployment()) return;
    const storyId = String(objectId);
    this.busyDeployment.set(`${storyId}:${environmentName}`);
    this.writeError.set('');
    this.notice.set('');
    try {
      const deployments = await this.service.updateStoryDeployment(
        projectId,
        storyId,
        environmentName,
        deployed
      );
      const updated = { ...story, deployments };
      this.replaceStory(updated);
      this.notice.set(
        this.translate.instant(
          deployed ? 'rally.deployments.marked' : 'rally.deployments.unmarked',
          { id: this.storyId(story), environment: environmentName }
        )
      );
      if (deployed && environmentName === 'PRO' && story.ScheduleState !== 'Accepted') {
        this.pendingDeploymentAcceptance.set({ projectId, story: updated });
        queueMicrotask(() => {
          const dialog = this.deploymentAcceptanceDialog()?.nativeElement;
          if (dialog && !dialog.open) dialog.showModal();
        });
      }
    } catch (error) {
      this.writeError.set(this.errorMessage(error));
    } finally {
      this.busyDeployment.set('');
    }
  }

  async acceptStoryAfterProductionDeployment(): Promise<void> {
    const pending = this.pendingDeploymentAcceptance();
    if (!pending || this.busyDeployment()) return;
    const dialog = this.deploymentAcceptanceDialog()?.nativeElement;
    if (dialog?.open) dialog.close();
    this.pendingDeploymentAcceptance.set(null);
    this.busyDeployment.set(`${pending.story.ObjectID}:Accepted`);
    this.writeError.set('');
    try {
      const updated = await this.service.updateStory(pending.projectId, pending.story, {
        ScheduleState: 'Accepted',
      });
      this.replaceStory({ ...pending.story, ...updated, ScheduleState: 'Accepted' });
      this.notice.set(
        this.translate.instant('rally.deployments.accepted', {
          id: this.storyId(pending.story),
        })
      );
    } catch (error) {
      this.writeError.set(this.errorMessage(error));
    } finally {
      this.busyDeployment.set('');
    }
  }

  cancelDeploymentAcceptance(): void {
    const dialog = this.deploymentAcceptanceDialog()?.nativeElement;
    if (dialog?.open) dialog.close();
    this.pendingDeploymentAcceptance.set(null);
  }

  private replaceStory(updated: RallyStory): void {
    this.groups.update(groups =>
      groups.map(group => ({
        ...group,
        stories: group.stories.map(story =>
          story.ObjectID === updated.ObjectID ? updated : story
        ),
      }))
    );
    this.selectedStoryDetail.update(current =>
      current?.ObjectID === updated.ObjectID ? updated : current
    );
  }

  taskId(task: RallyTask): string {
    return task.FormattedID ?? (task.ObjectID ? `TA${task.ObjectID}` : '');
  }

  ownerId(owner: RallyReference | null | undefined): string {
    return owner?._ref?.match(/\/user\/(\d+)/i)?.[1] ?? '';
  }

  updateCount(updates: object): number {
    return Object.keys(updates).length;
  }

  isUnconfiguredOwner(ownerId: string | null | undefined): boolean {
    return !!ownerId && !this.roster().people.some(person => person.rallyUserId === ownerId);
  }

  startEditing(story: RallyStory): void {
    const ownerId = story.Owner?._ref?.match(/\/user\/(\d+)/i)?.[1] ?? '';
    this.notice.set('');
    this.writeError.set('');
    this.editingStoryId.set(this.storyId(story));
    this.editDraft.set({
      Name: story.Name ?? '',
      Description: story.Description ?? '',
      Notes: story.Notes ?? '',
      ScheduleState: story.ScheduleState ?? 'Defined',
      PlanEstimate:
        story.PlanEstimate === null || story.PlanEstimate === undefined
          ? ''
          : String(story.PlanEstimate),
      Blocked: story.Blocked ?? false,
      Ready: story.Ready ?? false,
      AcceptanceCriteria: story['c_CriteriosdeAceptación'] ?? story.AcceptanceCriteria ?? '',
      OwnerId: ownerId,
    });
  }

  updateDraft(changes: Partial<StoryEditDraft>): void {
    this.editDraft.update(draft => (draft ? { ...draft, ...changes } : draft));
    this.writeError.set('');
  }

  cancelEditing(): void {
    this.editingStoryId.set(null);
    this.editDraft.set(null);
    this.writeError.set('');
  }

  requestStorySave(story: RallyStory, dialog: HTMLDialogElement): void {
    const updates = this.buildStoryUpdates(story);
    if (!Object.keys(updates).length) {
      this.cancelEditing();
      return;
    }
    const projectId = this.selectedProjectId();
    if (!projectId) return;
    this.pendingTaskSave.set(null);
    this.pendingSave.set({ projectId, story, updates });
    dialog.showModal();
  }

  onSaveDialogClose(event: Event): void {
    const dialog = event.currentTarget;
    if (!(dialog instanceof HTMLDialogElement)) return;
    const confirmed = dialog.returnValue === 'confirm';
    dialog.returnValue = '';
    const pending = this.pendingSave();
    this.pendingSave.set(null);
    if (confirmed && pending) {
      void this.saveStory(pending.projectId, pending.story, pending.updates);
    }
    const pendingTask = this.pendingTaskSave();
    this.pendingTaskSave.set(null);
    if (confirmed && pendingTask) {
      void this.saveStoryTask(
        pendingTask.projectId,
        pendingTask.storyId,
        pendingTask.task,
        pendingTask.updates
      );
    }
  }

  async toggleStoryTasks(story: RallyStory): Promise<void> {
    const storyId = this.storyId(story);
    const projectId = this.selectedProjectId();
    if (!storyId || !projectId) return;
    if (this.expandedTaskStoryId() === storyId) {
      this.expandedTaskStoryId.set(null);
      this.selectedTask.set(null);
      this.taskEditDraft.set(null);
      return;
    }

    this.expandedTaskStoryId.set(storyId);
    this.selectedTask.set(null);
    this.taskEditDraft.set(null);
    await this.loadStoryTasks(projectId, storyId);
  }

  async reloadStoryTasks(story: RallyStory): Promise<void> {
    const storyId = this.storyId(story);
    const projectId = this.selectedProjectId();
    if (!storyId || !projectId) return;
    this.expandedTaskStoryId.set(storyId);
    await this.loadStoryTasks(projectId, storyId);
  }

  private async loadStoryTasks(projectId: string, storyId: string): Promise<void> {
    this.taskLoadError.set('');
    this.loadingTasksStoryId.set(storyId);
    try {
      const tasks = await this.service.getStoryTasks(projectId, storyId);
      if (this.selectedProjectId() === projectId && this.expandedTaskStoryId() === storyId) {
        this.storyTasks.update(current => ({ ...current, [storyId]: tasks }));
      }
    } catch (error) {
      if (this.selectedProjectId() === projectId && this.expandedTaskStoryId() === storyId) {
        this.taskLoadError.set(this.errorMessage(error));
      }
    } finally {
      if (this.loadingTasksStoryId() === storyId) this.loadingTasksStoryId.set(null);
    }
  }

  openTask(storyId: string, task: RallyTask): void {
    this.selectedTask.set({ storyId, task });
    this.taskEditDraft.set(null);
    this.taskWriteError.set('');
  }

  startEditingTask(task: RallyTask): void {
    this.taskWriteError.set('');
    this.taskEditDraft.set({
      Name: task.Name ?? '',
      Description: task.Description ?? '',
      Notes: task.Notes ?? '',
      State: task.State ?? 'Defined',
      OwnerId: task.Owner?._ref?.match(/\/user\/(\d+)/i)?.[1] ?? '',
    });
  }

  updateTaskDraft(changes: Partial<TaskEditDraft>): void {
    this.taskEditDraft.update(draft => (draft ? { ...draft, ...changes } : draft));
    this.taskWriteError.set('');
  }

  cancelTaskEditing(): void {
    this.taskEditDraft.set(null);
    this.taskWriteError.set('');
  }

  buildTaskUpdates(task: RallyTask): RallyTaskUpdate {
    const draft = this.taskEditDraft();
    if (!draft) return {};
    const updates: RallyTaskUpdate = {};
    if (draft.Name.trim() !== (task.Name ?? '')) updates.Name = draft.Name.trim();
    if (draft.Description !== (task.Description ?? '')) updates.Description = draft.Description;
    if (draft.Notes !== (task.Notes ?? '')) updates.Notes = draft.Notes;
    if (draft.State !== (task.State ?? 'Defined')) updates.State = draft.State;

    const originalOwnerId = task.Owner?._ref?.match(/\/user\/(\d+)/i)?.[1] ?? '';
    if (draft.OwnerId !== originalOwnerId) {
      updates.Owner = draft.OwnerId ? { _ref: `/user/${draft.OwnerId}` } : null;
    }
    return updates;
  }

  requestTaskSave(dialog: HTMLDialogElement): void {
    const selected = this.selectedTask();
    if (!selected) return;
    const updates = this.buildTaskUpdates(selected.task);
    if (!Object.keys(updates).length) {
      this.cancelTaskEditing();
      return;
    }
    const projectId = this.selectedProjectId();
    if (!projectId) return;
    this.pendingSave.set(null);
    this.pendingTaskSave.set({
      projectId,
      storyId: selected.storyId,
      task: selected.task,
      updates,
    });
    dialog.showModal();
  }

  private async loadGroups(projectId: string): Promise<void> {
    this.loadingGroups.set(true);
    this.error.set('');
    try {
      const groups = await this.service.getFeatureGroups(projectId);
      this.groups.set(groups);
      this.restoreDashboardLayout(projectId, groups);
    } catch (error) {
      this.groups.set([]);
      this.restoreDashboardLayout(projectId, []);
      this.error.set(this.errorMessage(error));
    } finally {
      this.loadingGroups.set(false);
    }
  }

  private restoreDashboardLayout(projectId: string, groups: RallyFeatureGroup[]): void {
    const featureRefs = groups.map(group => group.feature._ref ?? '').filter(ref => ref.length > 0);
    let stored: unknown;
    try {
      const raw = projectId ? localStorage.getItem(this.dashboardLayoutKey(projectId)) : null;
      stored = raw ? JSON.parse(raw) : null;
    } catch {
      stored = null;
    }

    const saved = this.isDashboardLayout(stored) ? stored : { order: [], hidden: [] };
    const validSavedOrder = saved.order.filter(ref => featureRefs.includes(ref));
    this.featureCardOrder.set([
      ...new Set([
        ...validSavedOrder,
        ...featureRefs.filter(ref => !validSavedOrder.includes(ref)),
      ]),
    ]);
    this.hiddenFeatureRefs.set(saved.hidden.filter(ref => featureRefs.includes(ref)));
    const memberIds = (this.selectedTeam()?.people ?? [])
      .map(person => person.rallyUserId)
      .filter(id => id.length > 0);
    const validMemberOrder = (saved.memberOrder ?? []).filter(id => memberIds.includes(id));
    this.memberCardOrder.set([
      ...new Set([...validMemberOrder, ...memberIds.filter(id => !validMemberOrder.includes(id))]),
    ]);
    this.hiddenMemberIds.set((saved.hiddenMembers ?? []).filter(id => memberIds.includes(id)));
    const savedAssignments = saved.assignmentCards ?? [];
    this.assignmentCards.set(savedAssignments);
    const validAssignmentIds = savedAssignments.map(card => card.id);
    const validAssignmentOrder = (saved.assignmentOrder ?? []).filter(id =>
      validAssignmentIds.includes(id)
    );
    this.assignmentCardOrder.set([
      ...new Set([
        ...validAssignmentOrder,
        ...validAssignmentIds.filter(id => !validAssignmentOrder.includes(id)),
      ]),
    ]);
    this.hiddenAssignmentCardIds.set(
      (saved.hiddenAssignments ?? []).filter(id => validAssignmentIds.includes(id))
    );
    this.cardPreferences.set(saved.cardPreferences ?? {});
    this.unassignedCardHidden.set(saved.unassignedHidden ?? false);
    this.overviewCardHidden.set(saved.overviewHidden ?? true);
    this.stateSummaryCardHidden.set(saved.stateSummaryHidden ?? true);
    this.staleCardHidden.set(saved.staleHidden ?? true);
    this.staleSelectedStates.set(saved.staleStates ?? []);
    this.staleSelectedAssignees.set(saved.staleAssignees ?? []);
    this.dashboardLayoutStatus.set('');
  }

  private persistDashboardLayout(statusMessage: string): void {
    const projectId = this.selectedProjectId();
    if (!projectId) return;
    const layout = {
      order: this.orderedGroups().map(group => group.feature._ref ?? ''),
      hidden: this.hiddenFeatureRefs(),
      memberOrder: this.allTeamMemberCards().map(card => card.id),
      hiddenMembers: this.hiddenMemberIds(),
      assignmentCards: this.assignmentCards(),
      assignmentOrder: this.allAssignmentCards().map(card => card.id),
      hiddenAssignments: this.hiddenAssignmentCardIds(),
      cardPreferences: this.cardPreferences(),
      unassignedHidden: this.unassignedCardHidden(),
      overviewHidden: this.overviewCardHidden(),
      stateSummaryHidden: this.stateSummaryCardHidden(),
      staleHidden: this.staleCardHidden(),
      staleStates: this.staleSelectedStates(),
      staleAssignees: this.staleSelectedAssignees(),
    };
    try {
      localStorage.setItem(this.dashboardLayoutKey(projectId), JSON.stringify(layout));
      this.dashboardLayoutStatus.set(statusMessage);
    } catch {
      this.dashboardLayoutStatus.set(this.translate.instant('rally.dashboard.layoutNotSaved'));
    }
  }

  private dashboardLayoutKey(projectId: string): string {
    return `silver2.rally-card-layout:${projectId}`;
  }

  private isDashboardLayout(value: unknown): value is {
    order: string[];
    hidden: string[];
    memberOrder?: string[];
    hiddenMembers?: string[];
    assignmentCards?: AssignmentDashboardCard[];
    assignmentOrder?: string[];
    hiddenAssignments?: string[];
    cardPreferences?: Record<string, DashboardCardPreferences>;
    unassignedHidden?: boolean;
    overviewHidden?: boolean;
    stateSummaryHidden?: boolean;
    staleHidden?: boolean;
    staleStates?: string[];
    staleAssignees?: string[];
  } {
    if (!value || typeof value !== 'object') return false;
    const layout = value as Record<string, unknown>;
    const isStringArray = (candidate: unknown): candidate is string[] =>
      Array.isArray(candidate) &&
      candidate.every((item): item is string => typeof item === 'string');
    const isAssignmentCard = (candidate: unknown): candidate is AssignmentDashboardCard =>
      !!candidate &&
      typeof candidate === 'object' &&
      typeof (candidate as AssignmentDashboardCard).id === 'string' &&
      typeof (candidate as AssignmentDashboardCard).assigneeId === 'string' &&
      typeof (candidate as AssignmentDashboardCard).assigneeName === 'string';
    const isCardPreferences = (
      candidate: unknown
    ): candidate is Record<string, DashboardCardPreferences> =>
      !!candidate &&
      typeof candidate === 'object' &&
      Object.values(candidate).every(value => {
        if (!value || typeof value !== 'object') return false;
        const preferences = value as DashboardCardPreferences;
        return (
          ['compact', 'wide', 'full'].includes(preferences.size) &&
          typeof preferences.showFeatureCount === 'boolean' &&
          typeof preferences.showStoryCount === 'boolean' &&
          typeof preferences.showFeatureList === 'boolean'
        );
      });
    return (
      isStringArray(layout['order']) &&
      isStringArray(layout['hidden']) &&
      (layout['memberOrder'] === undefined || isStringArray(layout['memberOrder'])) &&
      (layout['hiddenMembers'] === undefined || isStringArray(layout['hiddenMembers'])) &&
      (layout['assignmentCards'] === undefined ||
        (Array.isArray(layout['assignmentCards']) &&
          layout['assignmentCards'].every(isAssignmentCard))) &&
      (layout['assignmentOrder'] === undefined || isStringArray(layout['assignmentOrder'])) &&
      (layout['hiddenAssignments'] === undefined || isStringArray(layout['hiddenAssignments'])) &&
      (layout['cardPreferences'] === undefined || isCardPreferences(layout['cardPreferences'])) &&
      (layout['unassignedHidden'] === undefined ||
        typeof layout['unassignedHidden'] === 'boolean') &&
      (layout['overviewHidden'] === undefined || typeof layout['overviewHidden'] === 'boolean') &&
      (layout['stateSummaryHidden'] === undefined ||
        typeof layout['stateSummaryHidden'] === 'boolean') &&
      (layout['staleHidden'] === undefined || typeof layout['staleHidden'] === 'boolean') &&
      (layout['staleStates'] === undefined || isStringArray(layout['staleStates'])) &&
      (layout['staleAssignees'] === undefined || isStringArray(layout['staleAssignees']))
    );
  }

  private buildStoryUpdates(story: RallyStory): RallyStoryUpdate {
    const draft = this.editDraft();
    if (!draft) return {};
    const updates: RallyStoryUpdate = {};
    if (draft.Name !== (story.Name ?? '')) updates.Name = draft.Name.trim();
    if (draft.Description !== (story.Description ?? '')) updates.Description = draft.Description;
    if (draft.Notes !== (story.Notes ?? '')) updates.Notes = draft.Notes;
    if (draft.ScheduleState !== (story.ScheduleState ?? 'Defined')) {
      updates.ScheduleState = draft.ScheduleState;
    }

    const originalEstimate = story.PlanEstimate ?? null;
    const estimate = draft.PlanEstimate.trim() === '' ? null : Number(draft.PlanEstimate);
    if (estimate !== originalEstimate) updates.PlanEstimate = estimate;
    if (draft.Blocked !== (story.Blocked ?? false)) updates.Blocked = draft.Blocked;
    if (draft.Ready !== (story.Ready ?? false)) updates.Ready = draft.Ready;

    const originalCriteria = story['c_CriteriosdeAceptación'] ?? story.AcceptanceCriteria ?? '';
    if (draft.AcceptanceCriteria !== originalCriteria) {
      updates['c_CriteriosdeAceptación'] = draft.AcceptanceCriteria;
    }

    const originalOwnerId = story.Owner?._ref?.match(/\/user\/(\d+)/i)?.[1] ?? '';
    if (draft.OwnerId !== originalOwnerId) {
      updates.Owner = draft.OwnerId
        ? {
            _ref: `/user/${draft.OwnerId}`,
            _refObjectName: this.roster().people.find(
              person => person.rallyUserId === draft.OwnerId
            )?.name,
          }
        : null;
    }
    return updates;
  }

  private async saveStory(
    projectId: string,
    story: RallyStory,
    updates: RallyStoryUpdate
  ): Promise<void> {
    const storyId = this.storyId(story);
    if (!storyId || this.busyStoryId()) return;

    this.busyStoryId.set(storyId);
    this.writeError.set('');
    this.notice.set('');
    try {
      const updated = await this.service.updateStory(projectId, story, updates);
      if (this.selectedProjectId() === projectId) {
        this.groups.update(groups =>
          groups.map(group => ({
            ...group,
            stories: group.stories.map(item =>
              this.storyId(item) === storyId ? { ...item, ...updated, ...updates } : item
            ),
          }))
        );
      }
      this.editingStoryId.set(null);
      this.editDraft.set(null);
      this.notice.set(this.translate.instant('rally.storySaved', { id: storyId }));
    } catch (error) {
      this.writeError.set(this.errorMessage(error));
    } finally {
      this.busyStoryId.set(null);
    }
  }

  private async saveStoryTask(
    projectId: string,
    storyId: string,
    task: RallyTask,
    updates: RallyTaskUpdate
  ): Promise<void> {
    const taskId = this.taskId(task);
    if (!taskId || this.busyTaskId()) return;

    this.busyTaskId.set(taskId);
    this.taskWriteError.set('');
    try {
      const updated = await this.service.updateStoryTask(projectId, storyId, task, updates);
      if (this.selectedProjectId() === projectId && this.expandedTaskStoryId() === storyId) {
        const owner = Object.hasOwn(updates, 'Owner')
          ? updates.Owner
            ? {
                ...updates.Owner,
                _refObjectName: this.roster().people.find(
                  person => person.rallyUserId === this.ownerId(updates.Owner)
                )?.name,
              }
            : null
          : task.Owner;
        const savedTask = { ...task, ...updated, ...updates, Owner: owner };
        this.storyTasks.update(current => ({
          ...current,
          [storyId]: (current[storyId] ?? []).map(item =>
            this.taskId(item) === taskId ? savedTask : item
          ),
        }));
        this.selectedTask.set({ storyId, task: savedTask });
      }
      this.taskEditDraft.set(null);
      this.notice.set(this.translate.instant('rally.tasks.taskSaved', { id: this.taskId(task) }));
    } catch (error) {
      this.taskWriteError.set(this.errorMessage(error));
    } finally {
      this.busyTaskId.set(null);
    }
  }

  private searchable(value: RallyStory | RallyFeatureGroup['feature']): string {
    return [
      value.Name,
      value.FormattedID,
      'ScheduleState' in value ? value.ScheduleState : '',
      'c_Assignee' in value ? value.c_Assignee?._refObjectName : '',
      'Owner' in value ? value.Owner?._refObjectName : '',
    ]
      .filter(Boolean)
      .join(' ')
      .toLocaleLowerCase();
  }

  private errorMessage(error: unknown): string {
    if (error instanceof HttpErrorResponse) {
      const body = error.error as { message?: unknown } | null;
      if (typeof body?.message === 'string') return body.message;
      return this.translate.instant('rally.errors.request', { status: error.status });
    }
    return error instanceof Error ? error.message : this.translate.instant('rally.errors.load');
  }
}
