import { Component, OnInit, computed, inject, signal, viewChild, ElementRef } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';

import {
  RallyFeatureGroup,
  RallyMilestone,
  RallyProjectConfiguration,
  RallyStory,
  WarrenRallyService,
} from '../rally/warren-rally.service';
import {
  FeatureStoryStatus,
  featureAssigneeOptions,
  featureStoryStates,
  featureStoryStatuses,
  featureStoryStatusTone,
  filterFeatureGroups,
  serializeFilteredFeatureGroups,
} from './feature-workspace';

@Component({
  selector: 'app-features',
  imports: [FormsModule, MatButtonModule, MatCardModule, TranslatePipe],
  templateUrl: './features.html',
  styleUrl: './features.scss',
})
export class Features implements OnInit {
  private readonly service = inject(WarrenRallyService);
  private readonly translate = inject(TranslateService);
  private readonly storyDialog = viewChild<ElementRef<HTMLDialogElement>>('storyDialog');

  readonly loadingProjects = signal(true);
  readonly loading = signal(false);
  readonly error = signal('');
  readonly notice = signal('');
  readonly projects = signal<RallyProjectConfiguration[]>([]);
  readonly selectedProjectId = signal('');
  readonly groups = signal<RallyFeatureGroup[]>([]);
  readonly milestones = signal<RallyMilestone[]>([]);
  readonly selectedMilestones = signal<string[]>([]);
  readonly milestoneStoryIds = signal<number[]>([]);
  readonly search = signal('');
  readonly selectedStates = signal<string[]>([]);
  readonly selectedAssignees = signal<string[]>([]);
  readonly selectedFeatureStatuses = signal<FeatureStoryStatus[]>([]);
  readonly boardView = signal(false);
  readonly expanded = signal<Set<string>>(new Set());
  readonly selectedStory = signal<RallyStory | null>(null);
  readonly pendingStateChange = signal<{ story: RallyStory; state: string } | null>(null);
  readonly savingState = signal(false);
  readonly draggedStoryId = signal<number | null>(null);

  readonly stateOptions = featureStoryStates;
  readonly featureStatusOptions = featureStoryStatuses;
  readonly selectedProject = computed(
    () => this.projects().find(project => project.id === this.selectedProjectId()) ?? null
  );
  readonly assigneeOptions = computed(() => featureAssigneeOptions(this.groups()));
  readonly filteredGroups = computed(() =>
    filterFeatureGroups(this.groups(), {
      query: this.search(),
      storyStates: this.selectedStates(),
      assignees: this.selectedAssignees(),
      featureStatuses: this.selectedFeatureStatuses(),
      milestoneStoryIds: this.milestoneStoryIds(),
      milestoneFilterActive: this.selectedMilestones().length > 0,
    })
  );
  readonly filteredStoryCount = computed(() =>
    this.filteredGroups().reduce((count, group) => count + group.stories.length, 0)
  );

  async ngOnInit(): Promise<void> {
    await this.loadProjects();
  }

  async loadProjects(): Promise<void> {
    this.loadingProjects.set(true);
    this.error.set('');
    try {
      const projects = await this.service.listProjects();
      this.projects.set(projects);
      const selectedId = this.selectedProjectId();
      const projectId = projects.some(project => project.id === selectedId)
        ? selectedId
        : (projects[0]?.id ?? '');
      this.selectedProjectId.set(projectId);
      if (projectId) await this.load();
    } catch (error) {
      this.error.set(this.errorMessage(error));
    } finally {
      this.loadingProjects.set(false);
    }
  }

  async selectProject(projectId: string): Promise<void> {
    if (projectId === this.selectedProjectId()) return;
    this.selectedProjectId.set(projectId);
    this.groups.set([]);
    this.selectedMilestones.set([]);
    this.milestoneStoryIds.set([]);
    this.expanded.set(new Set());
    await this.load();
  }

  async load(): Promise<void> {
    const projectId = this.selectedProjectId();
    if (!projectId || this.loading()) return;
    this.loading.set(true);
    this.error.set('');
    this.notice.set('');
    try {
      const [groups, milestones] = await Promise.all([
        this.service.getFeatureGroups(projectId),
        this.service.searchMilestones(projectId, ''),
      ]);
      this.groups.set(groups);
      this.milestones.set(milestones);
      this.expanded.set(new Set(groups.map(group => group.feature._ref ?? '').filter(Boolean)));
      if (this.selectedMilestones().length) await this.loadMilestoneStories(projectId);
    } catch (error) {
      this.error.set(this.errorMessage(error));
    } finally {
      this.loading.set(false);
    }
  }

  async toggleMilestone(milestoneId: string): Promise<void> {
    const selected = this.selectedMilestones();
    const next = selected.includes(milestoneId)
      ? selected.filter(id => id !== milestoneId)
      : [...selected, milestoneId];
    this.selectedMilestones.set(next);
    if (!next.length) {
      this.milestoneStoryIds.set([]);
      return;
    }
    const projectId = this.selectedProjectId();
    if (projectId) await this.loadMilestoneStories(projectId);
  }

  private async loadMilestoneStories(projectId: string): Promise<void> {
    const milestoneIds = this.selectedMilestones();
    if (!milestoneIds.length) {
      this.milestoneStoryIds.set([]);
      return;
    }
    this.error.set('');
    try {
      const results = await Promise.all(
        milestoneIds.map(id => this.service.getMilestoneStories(projectId, id))
      );
      this.milestoneStoryIds.set([
        ...new Set(
          results.flatMap(stories =>
            stories
              .map(story => story.ObjectID)
              .filter((objectId): objectId is number => objectId !== undefined)
          )
        ),
      ]);
    } catch (error) {
      this.milestoneStoryIds.set([]);
      this.error.set(this.errorMessage(error));
    }
  }

  toggleValue<T extends string>(values: T[], value: T, update: (next: T[]) => void): void {
    update(values.includes(value) ? values.filter(item => item !== value) : [...values, value]);
  }

  toggleStoryState(state: string): void {
    this.toggleValue(this.selectedStates(), state, value => this.selectedStates.set(value));
  }

  toggleAssignee(assignee: string): void {
    this.toggleValue(this.selectedAssignees(), assignee, value =>
      this.selectedAssignees.set(value)
    );
  }

  toggleFeatureStatus(status: FeatureStoryStatus): void {
    this.toggleValue(this.selectedFeatureStatuses(), status, value =>
      this.selectedFeatureStatuses.set(value)
    );
  }

  toggleFeature(featureRef: string): void {
    this.expanded.update(current => {
      const next = new Set(current);
      if (next.has(featureRef)) next.delete(featureRef);
      else next.add(featureRef);
      return next;
    });
  }

  toggleAll(): void {
    const groups = this.filteredGroups();
    const expanded = this.expanded();
    const allOpen =
      groups.length > 0 && groups.every(group => expanded.has(group.feature._ref ?? ''));
    this.expanded.update(current => {
      const next = new Set(current);
      for (const group of groups) {
        const ref = group.feature._ref;
        if (!ref) continue;
        if (allOpen) next.delete(ref);
        else next.add(ref);
      }
      return next;
    });
  }

  statusLabel(status: FeatureStoryStatus): string {
    return this.translate.instant(`features.status.${status}`);
  }

  statusTone(group: RallyFeatureGroup): FeatureStoryStatus {
    return featureStoryStatusTone(group.stories);
  }

  milestoneId(milestone: RallyMilestone): string {
    return String(milestone.ObjectID ?? '');
  }

  openStory(story: RallyStory, dialog: HTMLDialogElement): void {
    this.selectedStory.set(story);
    if (!dialog.open) dialog.showModal();
  }

  closeStory(): void {
    this.selectedStory.set(null);
  }

  requestStateChange(story: RallyStory, state: string, select?: HTMLSelectElement): void {
    if (select) select.value = story.ScheduleState ?? 'New';
    if (state === (story.ScheduleState ?? 'New')) return;
    this.pendingStateChange.set({ story, state });
    const dialog = this.storyDialog()?.nativeElement;
    if (dialog && !dialog.open) dialog.showModal();
  }

  startStoryDrag(event: DragEvent, story: RallyStory): void {
    if (story.ObjectID === undefined || !event.dataTransfer) {
      event.preventDefault();
      return;
    }
    this.draggedStoryId.set(story.ObjectID);
    event.dataTransfer.effectAllowed = 'move';
    event.dataTransfer.setData('text/plain', String(story.ObjectID));
  }

  endStoryDrag(): void {
    this.draggedStoryId.set(null);
  }

  allowStoryDrop(event: DragEvent): void {
    if (this.draggedStoryId() === null) return;
    event.preventDefault();
    if (event.dataTransfer) event.dataTransfer.dropEffect = 'move';
  }

  dropStory(event: DragEvent, state: string): void {
    event.preventDefault();
    const storyId = this.draggedStoryId();
    this.endStoryDrag();
    if (storyId === null) return;
    const story = this.groups()
      .flatMap(group => group.stories)
      .find(candidate => candidate.ObjectID === storyId);
    if (story) this.requestStateChange(story, state);
  }

  cancelStateChange(): void {
    this.pendingStateChange.set(null);
    const dialog = this.storyDialog()?.nativeElement;
    if (dialog?.open) dialog.close();
  }

  async confirmStateChange(): Promise<void> {
    const pending = this.pendingStateChange();
    const projectId = this.selectedProjectId();
    if (!pending || !projectId || this.savingState()) return;
    this.savingState.set(true);
    this.error.set('');
    try {
      const updated = await this.service.updateStory(projectId, pending.story, {
        ScheduleState: pending.state,
      });
      this.replaceStory({ ...pending.story, ...updated, ScheduleState: pending.state });
      this.notice.set(
        this.translate.instant('features.storyStateUpdated', {
          id: pending.story.FormattedID ?? '',
          state: pending.state,
        })
      );
      this.cancelStateChange();
    } catch (error) {
      this.error.set(this.errorMessage(error));
    } finally {
      this.savingState.set(false);
    }
  }

  exportFiltered(): void {
    const project = this.selectedProject();
    if (!project || this.loading()) return;
    const json = serializeFilteredFeatureGroups(this.filteredGroups(), {
      project: { name: project.name, rallyProjectId: project.rallyProject },
      filters: {
        search: this.search().trim(),
        storyStates: this.selectedStates(),
        assignees: this.selectedAssignees(),
        featureStatuses: this.selectedFeatureStatuses(),
        milestones: this.selectedMilestones(),
      },
    });
    const slug =
      (project.name || project.rallyProject || project.id)
        .trim()
        .toLocaleLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '') || 'project';
    const url = URL.createObjectURL(new Blob([json], { type: 'application/json;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = `warren-features-${slug}.json`;
    document.body.append(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 0);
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
    this.selectedStory.update(story => (story?.ObjectID === updated.ObjectID ? updated : story));
  }

  private errorMessage(error: unknown): string {
    return error instanceof Error ? error.message : this.translate.instant('features.errors.load');
  }
}
