import { Component, ElementRef, OnInit, computed, inject, signal, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';

import {
  RallyFeatureGroup,
  RallyProjectConfiguration,
  RallyStory,
  ReleaseComponent,
  ReleaseEnvironment,
  ReleasePackage,
  ReleasePackageStory,
  WarrenRallyService,
} from '../rally/warren-rally.service';
import {
  filterReleasePlanningStories,
  nextReleaseEnvironment,
  releaseEnvironments,
  releasePlanningStates,
  releaseComponentFromAppgar,
  serializeReleasePackages,
} from '../rally/release-planning';

@Component({
  selector: 'app-release-planning',
  imports: [FormsModule, MatButtonModule, MatCardModule, TranslatePipe],
  templateUrl: './release-planning.html',
  styleUrl: './release-planning.scss',
})
export class ReleasePlanning implements OnInit {
  readonly confirmDialog = viewChild<ElementRef<HTMLDialogElement>>('confirmDialog');
  private readonly service = inject(WarrenRallyService);
  private readonly translate = inject(TranslateService);
  private requestId = 0;

  readonly projects = signal<RallyProjectConfiguration[]>([]);
  readonly selectedProjectId = signal('');
  readonly groups = signal<RallyFeatureGroup[]>([]);
  readonly packages = signal<ReleasePackage[]>([]);
  readonly packageName = signal('');
  readonly packageDate = signal('');
  readonly packageEnvironment = signal<ReleaseEnvironment>('TST');
  readonly selectedPackageId = signal('');
  readonly selectedStates = signal<string[]>([...releasePlanningStates]);
  readonly selectedComponents = signal<ReleaseComponent[]>([]);
  readonly selectedAssignees = signal<string[]>([]);
  readonly filterStates = [...releasePlanningStates];
  readonly environments = releaseEnvironments;
  readonly components: ReleaseComponent[] = ['DS', 'CORE', 'ADAPTER'];
  readonly loading = signal(true);
  readonly loadingPlan = signal(false);
  readonly busy = signal(false);
  readonly error = signal('');
  readonly notice = signal('');
  readonly confirmation = signal<{
    action: 'deploy' | 'delete' | 'accept-stories';
    item: ReleasePackage;
  } | null>(null);

  readonly selectedProject = computed(
    () => this.projects().find(project => project.id === this.selectedProjectId()) ?? null
  );

  readonly selectedPackage = computed(
    () => this.packages().find(item => item.id === this.selectedPackageId()) ?? null
  );

  readonly candidateStories = computed(() => {
    const packages = this.packages();
    const plannedIds = new Set(
      packages
        .filter(item => item.status === 'PLANNED')
        .flatMap(item => item.stories.map(story => story.storyId))
    );
    return this.groups().flatMap(({ feature, stories }) =>
      filterReleasePlanningStories(
        stories,
        this.selectedStates(),
        this.selectedComponents(),
        this.selectedAssignees()
      )
        .filter(story => nextReleaseEnvironment(story) !== null)
        .filter(story => !plannedIds.has(String(story.ObjectID)))
        .map(story => ({ feature, story, environment: nextReleaseEnvironment(story) }))
    );
  });

  readonly assigneeOptions = computed(() =>
    [
      ...new Set(
        this.groups().flatMap(group =>
          group.stories.map(story => story.c_Assignee?._refObjectName ?? 'Unassigned')
        )
      ),
    ].sort((left, right) => left.localeCompare(right))
  );

  ngOnInit(): void {
    void this.loadProjects();
  }

  async loadProjects(): Promise<void> {
    this.loading.set(true);
    this.error.set('');
    try {
      const projects = await this.service.listProjects();
      this.projects.set(projects);
      this.selectedProjectId.set(projects[0]?.id ?? '');
      if (projects[0]) await this.refresh();
    } catch (error) {
      this.error.set(this.errorMessage(error));
    } finally {
      this.loading.set(false);
    }
  }

  async refresh(): Promise<void> {
    const projectId = this.selectedProjectId();
    if (!projectId) return;
    const requestId = ++this.requestId;
    this.loadingPlan.set(true);
    this.error.set('');
    this.notice.set('');
    try {
      const [groups, packages] = await Promise.all([
        this.service.getReleasePlanningStories(projectId),
        this.service.getReleasePackages(projectId),
      ]);
      if (requestId !== this.requestId) return;
      this.groups.set(groups);
      this.packages.set(packages);
      if (!packages.some(item => item.id === this.selectedPackageId())) {
        this.selectedPackageId.set(packages.find(item => item.status === 'PLANNED')?.id ?? '');
      }
    } catch (error) {
      if (requestId === this.requestId) this.error.set(this.errorMessage(error));
    } finally {
      if (requestId === this.requestId) this.loadingPlan.set(false);
    }
  }

  async selectProject(projectId: string): Promise<void> {
    if (projectId === this.selectedProjectId()) return;
    this.selectedProjectId.set(projectId);
    this.groups.set([]);
    this.packages.set([]);
    this.selectedPackageId.set('');
    this.requestId++;
    await this.refresh();
  }

  toggleState(state: string): void {
    this.selectedStates.update(current =>
      current.includes(state) ? current.filter(item => item !== state) : [...current, state]
    );
  }

  toggleComponent(component: ReleaseComponent): void {
    this.selectedComponents.update(current =>
      current.includes(component)
        ? current.filter(item => item !== component)
        : [...current, component]
    );
  }

  toggleAssignee(assignee: string): void {
    this.selectedAssignees.update(current =>
      current.includes(assignee)
        ? current.filter(item => item !== assignee)
        : [...current, assignee]
    );
  }

  async createPackage(): Promise<void> {
    const projectId = this.selectedProjectId();
    const name = this.packageName().trim();
    if (!projectId || !name || this.busy()) return;
    this.busy.set(true);
    this.error.set('');
    try {
      const created = await this.service.createReleasePackage(
        projectId,
        name,
        this.packageEnvironment(),
        this.packageDate()
      );
      this.packages.update(current => [created, ...current]);
      this.selectedPackageId.set(created.id);
      this.packageName.set('');
      this.packageDate.set('');
      this.notice.set(this.translate.instant('releasePlanning.packageCreated'));
    } catch (error) {
      this.error.set(this.errorMessage(error));
    } finally {
      this.busy.set(false);
    }
  }

  exportPackages(): void {
    const project = this.selectedProject();
    const packages = this.packages();
    if (!project || !packages.length || this.loadingPlan()) return;
    const json = serializeReleasePackages(packages, this.groups(), {
      name: project.name,
      rallyProjectId: project.rallyProject,
    });
    const slug =
      (project.name || project.rallyProject || project.id)
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '') || 'project';
    const objectUrl = URL.createObjectURL(
      new Blob([json], { type: 'application/json;charset=utf-8' })
    );
    const link = document.createElement('a');
    link.href = objectUrl;
    link.download = `warren-release-packages-${slug}.json`;
    document.body.append(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(objectUrl), 0);
  }

  async addStory(story: RallyStory): Promise<void> {
    const releasePackage = this.selectedPackage();
    if (!releasePackage || releasePackage.status !== 'PLANNED' || !story.ObjectID) return;
    const component = releaseComponentFromAppgar(story.c_APPGAR);
    if (!component) return;
    const packageStory: ReleasePackageStory = {
      storyId: String(story.ObjectID),
      formattedId: story.FormattedID ?? `US${story.ObjectID}`,
      component,
      scheduleState: story.ScheduleState ?? 'New',
      planEstimate: story.PlanEstimate,
      assigneeName: story.c_Assignee?._refObjectName ?? 'Unassigned',
      ready: story.Ready,
      blocked: story.Blocked,
      displayColor: story.DisplayColor,
    };
    await this.savePackageStories(releasePackage, [...releasePackage.stories, packageStory]);
  }

  async removeStory(releasePackage: ReleasePackage, storyId: string): Promise<void> {
    await this.savePackageStories(
      releasePackage,
      releasePackage.stories.filter(story => story.storyId !== storyId)
    );
  }

  async transferStory(
    source: ReleasePackage,
    storyId: string,
    targetPackageId: string
  ): Promise<void> {
    const projectId = this.selectedProjectId();
    if (!projectId || !targetPackageId || targetPackageId === source.id || this.busy()) return;
    this.busy.set(true);
    this.error.set('');
    try {
      const moved = await this.service.transferReleasePackageStory(
        projectId,
        source.id,
        storyId,
        targetPackageId
      );
      this.packages.update(current =>
        current.map(item =>
          item.id === moved.source.id
            ? moved.source
            : item.id === moved.target.id
              ? moved.target
              : item
        )
      );
      this.notice.set(this.translate.instant('releasePlanning.storyTransferred'));
    } catch (error) {
      this.error.set(this.errorMessage(error));
    } finally {
      this.busy.set(false);
    }
  }

  requestConfirmation(action: 'deploy' | 'delete' | 'accept-stories', item: ReleasePackage): void {
    this.confirmation.set({ action, item });
    queueMicrotask(() => {
      const dialog = this.confirmDialog()?.nativeElement;
      if (dialog && !dialog.open) dialog.showModal();
    });
  }

  cancelConfirmation(): void {
    this.confirmDialog()?.nativeElement.close();
    this.confirmation.set(null);
  }

  async confirmAction(): Promise<void> {
    const pending = this.confirmation();
    const projectId = this.selectedProjectId();
    if (!pending || !projectId || this.busy()) return;
    this.confirmDialog()?.nativeElement.close();
    this.confirmation.set(null);
    this.busy.set(true);
    this.error.set('');
    try {
      if (pending.action === 'deploy') {
        const updated = await this.service.deployReleasePackage(projectId, pending.item.id);
        this.packages.update(current =>
          current.map(item => (item.id === updated.id ? updated : item))
        );
        this.notice.set(this.translate.instant('releasePlanning.packageDeployed'));
        if (updated.environment === 'PRO') {
          this.requestConfirmation('accept-stories', updated);
        }
        await this.refresh();
      } else if (pending.action === 'delete') {
        await this.service.deleteReleasePackage(projectId, pending.item.id);
        this.packages.update(current => current.filter(item => item.id !== pending.item.id));
        if (this.selectedPackageId() === pending.item.id) {
          this.selectedPackageId.set(
            this.packages().find(item => item.status === 'PLANNED')?.id ?? ''
          );
        }
        this.notice.set(this.translate.instant('releasePlanning.packageDeleted'));
      } else {
        await this.acceptStories(projectId, pending.item);
      }
    } catch (error) {
      this.error.set(this.errorMessage(error));
    } finally {
      this.busy.set(false);
    }
  }

  private async acceptStories(projectId: string, releasePackage: ReleasePackage): Promise<void> {
    const acceptedIds = new Set<string>();
    const failures: string[] = [];
    for (const packageStory of releasePackage.stories) {
      const story = this.groups()
        .flatMap(group => group.stories)
        .find(item => String(item.ObjectID) === packageStory.storyId);
      if (!story || story.ScheduleState === 'Accepted') continue;
      try {
        await this.service.updateStory(projectId, story, { ScheduleState: 'Accepted' });
        acceptedIds.add(packageStory.storyId);
      } catch (error) {
        const detail = this.errorMessage(error);
        failures.push(`${packageStory.formattedId}: ${detail}`);
      }
    }
    if (acceptedIds.size) {
      this.groups.update(groups =>
        groups.map(group => ({
          ...group,
          stories: group.stories.map(story =>
            acceptedIds.has(String(story.ObjectID))
              ? { ...story, ScheduleState: 'Accepted' }
              : story
          ),
        }))
      );
    }
    if (failures.length) {
      this.error.set(
        this.translate.instant('releasePlanning.acceptStoriesPartial', {
          accepted: acceptedIds.size,
          failed: failures.join(' '),
        })
      );
    } else {
      this.notice.set(
        this.translate.instant('releasePlanning.acceptStoriesComplete', {
          count: acceptedIds.size,
        })
      );
    }
    await this.refresh();
  }

  private async savePackageStories(
    releasePackage: ReleasePackage,
    stories: ReleasePackageStory[]
  ): Promise<void> {
    const projectId = this.selectedProjectId();
    if (!projectId || releasePackage.status !== 'PLANNED' || this.busy()) return;
    this.busy.set(true);
    this.error.set('');
    try {
      const updated = await this.service.updateReleasePackageStories(
        projectId,
        releasePackage.id,
        stories
      );
      this.packages.update(current =>
        current.map(item => (item.id === updated.id ? updated : item))
      );
      this.notice.set(this.translate.instant('releasePlanning.packageUpdated'));
    } catch (error) {
      this.error.set(this.errorMessage(error));
    } finally {
      this.busy.set(false);
    }
  }

  private errorMessage(error: unknown): string {
    return error instanceof Error
      ? error.message
      : this.translate.instant('releasePlanning.errors.load');
  }
}
