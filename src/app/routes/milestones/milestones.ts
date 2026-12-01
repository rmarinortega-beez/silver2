import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';

import {
  RallyMilestone,
  RallyProjectConfiguration,
  RallyStory,
  WarrenRallyService,
} from '../rally/warren-rally.service';

@Component({
  selector: 'app-milestones',
  imports: [FormsModule, MatButtonModule, MatCardModule, TranslatePipe],
  templateUrl: './milestones.html',
  styleUrl: './milestones.scss',
})
export class Milestones implements OnInit {
  private readonly service = inject(WarrenRallyService);
  private readonly translate = inject(TranslateService);
  private searchRequest = 0;
  private storiesRequest = 0;
  private storySearchRequest = 0;

  readonly projects = signal<RallyProjectConfiguration[]>([]);
  readonly selectedProjectId = signal('');
  readonly query = signal('');
  readonly milestones = signal<RallyMilestone[]>([]);
  readonly selectedMilestone = signal<RallyMilestone | null>(null);
  readonly stories = signal<RallyStory[]>([]);
  readonly storyQuery = signal('');
  readonly storyResults = signal<RallyStory[]>([]);
  readonly loadingProjects = signal(true);
  readonly searching = signal(false);
  readonly loadingStories = signal(false);
  readonly searchingStories = signal(false);
  readonly busyAssociationId = signal<string | null>(null);
  readonly pendingAssociation = signal<{
    projectId: string;
    story: RallyStory;
    action: 'link' | 'unlink';
  } | null>(null);
  readonly error = signal('');

  ngOnInit(): void {
    void this.loadProjects();
  }

  async loadProjects(): Promise<void> {
    this.loadingProjects.set(true);
    this.error.set('');
    try {
      const projects = await this.service.listProjects();
      this.projects.set(projects);
      this.selectedProjectId.set(projects[0]?.id ?? '');
    } catch (error) {
      this.error.set(this.errorMessage(error));
    } finally {
      this.loadingProjects.set(false);
    }
  }

  selectProject(projectId: string): void {
    if (projectId === this.selectedProjectId()) return;
    this.selectedProjectId.set(projectId);
    this.milestones.set([]);
    this.selectedMilestone.set(null);
    this.stories.set([]);
    this.storyResults.set([]);
    this.storyQuery.set('');
    this.error.set('');
    this.searchRequest++;
    this.storiesRequest++;
    this.storySearchRequest++;
    this.searching.set(false);
    this.loadingStories.set(false);
    this.searchingStories.set(false);
  }

  async searchMilestones(): Promise<void> {
    const projectId = this.selectedProjectId();
    if (!projectId) return;
    const requestId = ++this.searchRequest;
    this.searching.set(true);
    this.error.set('');
    this.selectedMilestone.set(null);
    this.stories.set([]);
    this.storyResults.set([]);
    this.storiesRequest++;
    try {
      const milestones = await this.service.searchMilestones(projectId, this.query().trim());
      if (requestId === this.searchRequest) this.milestones.set(milestones);
    } catch (error) {
      if (requestId === this.searchRequest) this.error.set(this.errorMessage(error));
    } finally {
      if (requestId === this.searchRequest) this.searching.set(false);
    }
  }

  async selectMilestone(milestone: RallyMilestone): Promise<void> {
    const formattedId = milestone.FormattedID;
    if (!formattedId) {
      this.error.set(this.translate.instant('milestones.errors.invalidMilestone'));
      return;
    }
    this.selectedMilestone.set(milestone);
    this.stories.set([]);
    this.storyResults.set([]);
    this.storyQuery.set('');
    this.error.set('');
    const requestId = ++this.storiesRequest;
    this.loadingStories.set(true);
    try {
      const stories = await this.service.getMilestoneStories(this.selectedProjectId(), formattedId);
      if (requestId === this.storiesRequest) this.stories.set(stories);
    } catch (error) {
      if (requestId === this.storiesRequest) this.error.set(this.errorMessage(error));
    } finally {
      if (requestId === this.storiesRequest) this.loadingStories.set(false);
    }
  }

  async searchStories(): Promise<void> {
    const projectId = this.selectedProjectId();
    if (!projectId || !this.selectedMilestone()) return;
    const requestId = ++this.storySearchRequest;
    this.searchingStories.set(true);
    this.error.set('');
    try {
      const results = await this.service.searchProjectStories(projectId, this.storyQuery().trim());
      if (requestId === this.storySearchRequest) {
        const linkedIds = new Set(this.stories().map(story => story.FormattedID));
        this.storyResults.set(results.filter(story => !linkedIds.has(story.FormattedID)));
      }
    } catch (error) {
      if (requestId === this.storySearchRequest) this.error.set(this.errorMessage(error));
    } finally {
      if (requestId === this.storySearchRequest) this.searchingStories.set(false);
    }
  }

  requestAssociationChange(
    story: RallyStory,
    action: 'link' | 'unlink',
    dialog: HTMLDialogElement
  ): void {
    const projectId = this.selectedProjectId();
    if (!projectId || !this.selectedMilestone() || !this.storyId(story)) return;
    this.pendingAssociation.set({ projectId, story, action });
    dialog.showModal();
  }

  onAssociationDialogClose(event: Event): void {
    const dialog = event.currentTarget;
    if (!(dialog instanceof HTMLDialogElement)) return;
    const confirmed = dialog.returnValue === 'confirm';
    dialog.returnValue = '';
    const pending = this.pendingAssociation();
    this.pendingAssociation.set(null);
    if (confirmed && pending) void this.applyAssociationChange(pending);
  }

  retry(): void {
    if (this.loadingProjects()) {
      void this.loadProjects();
    } else if (this.selectedMilestone()) {
      void this.selectMilestone(this.selectedMilestone()!);
    } else {
      void this.searchMilestones();
    }
  }

  storyId(story: RallyStory): string {
    return story.FormattedID ?? (story.ObjectID ? `US${story.ObjectID}` : '');
  }

  private async applyAssociationChange(pending: {
    projectId: string;
    story: RallyStory;
    action: 'link' | 'unlink';
  }): Promise<void> {
    const milestoneId = this.selectedMilestone()?.FormattedID;
    const storyId = this.storyId(pending.story);
    if (!milestoneId || !storyId) return;
    this.busyAssociationId.set(storyId);
    this.error.set('');
    try {
      const current = await this.service.getStoryMilestones(pending.projectId, storyId);
      const currentIds = current.flatMap(milestone =>
        milestone.FormattedID ? [milestone.FormattedID] : []
      );
      const nextIds =
        pending.action === 'link'
          ? [...new Set([...currentIds, milestoneId])]
          : currentIds.filter(id => id !== milestoneId);
      await this.service.updateStoryMilestones(pending.projectId, storyId, nextIds);
      const updatedStories = await this.service.getMilestoneStories(pending.projectId, milestoneId);
      this.stories.set(updatedStories);
      this.storyResults.update(results =>
        results.filter(story => story.FormattedID !== this.storyId(pending.story))
      );
    } catch (error) {
      this.error.set(this.errorMessage(error));
    } finally {
      this.busyAssociationId.set(null);
    }
  }

  private errorMessage(error: unknown): string {
    if (error instanceof HttpErrorResponse) {
      return error.status === 0
        ? this.translate.instant('milestones.errors.connection')
        : this.translate.instant('milestones.errors.request', { status: error.status });
    }
    return error instanceof Error
      ? error.message
      : this.translate.instant('milestones.errors.request', { status: '' });
  }
}
