import { RallyFeatureGroup, RallyStory } from '../rally/warren-rally.service';

export type FeatureStoryStatus = 'accepted' | 'active' | 'none';

export const featureStoryStatuses: FeatureStoryStatus[] = ['accepted', 'active', 'none'];
export const featureStoryStates = ['New', 'Defined', 'In-Progress', 'Completed', 'Accepted'];

export function featureStoryStatusTone(
  stories: readonly Pick<RallyStory, 'ScheduleState'>[]
): FeatureStoryStatus {
  if (stories.length === 0) return 'none';
  if (stories.every(story => story.ScheduleState === 'Accepted')) return 'accepted';
  if (
    stories.some(story =>
      ['Defined', 'In-Progress', 'Completed'].includes(story.ScheduleState ?? 'New')
    )
  ) {
    return 'active';
  }
  return 'none';
}

export function filterFeatureGroups<T extends RallyFeatureGroup>(
  groups: readonly T[],
  filters: {
    query: string;
    storyStates: readonly string[];
    assignees: readonly string[];
    featureStatuses: readonly FeatureStoryStatus[];
    milestoneStoryIds?: readonly number[];
    milestoneFilterActive?: boolean;
  }
): T[] {
  const query = filters.query.trim().toLocaleLowerCase();
  return groups
    .filter(
      group =>
        filters.featureStatuses.length === 0 ||
        filters.featureStatuses.includes(featureStoryStatusTone(group.stories))
    )
    .map(group => ({
      ...group,
      stories: group.stories.filter(story => {
        const assignee = story.c_Assignee?._refObjectName ?? story.Owner?._refObjectName ?? '';
        const matchesQuery =
          !query ||
          `${story.FormattedID ?? ''} ${story.Name ?? ''} ${story.Description ?? ''} ${assignee}`
            .toLocaleLowerCase()
            .includes(query);
        const matchesState =
          filters.storyStates.length === 0 ||
          filters.storyStates.includes(story.ScheduleState ?? 'New');
        const matchesAssignee =
          filters.assignees.length === 0 || filters.assignees.includes(assignee || 'Unassigned');
        const matchesMilestone =
          !filters.milestoneFilterActive ||
          filters.milestoneStoryIds?.includes(story.ObjectID ?? -1) === true;
        return matchesQuery && matchesState && matchesAssignee && matchesMilestone;
      }),
    }))
    .filter(group => {
      const featureText =
        `${group.feature.FormattedID ?? ''} ${group.feature.Name ?? ''}`.toLocaleLowerCase();
      const featureMatchesQuery = !query || featureText.includes(query);
      const hasStoryFilters =
        filters.storyStates.length > 0 ||
        filters.assignees.length > 0 ||
        filters.milestoneFilterActive === true;
      return (
        (featureMatchesQuery || group.stories.length > 0) &&
        (!hasStoryFilters || group.stories.length > 0)
      );
    });
}

export function featureAssigneeOptions(groups: readonly RallyFeatureGroup[]): string[] {
  const assignees = new Set<string>();
  for (const { stories } of groups) {
    for (const story of stories) {
      assignees.add(
        story.c_Assignee?._refObjectName ?? story.Owner?._refObjectName ?? 'Unassigned'
      );
    }
  }
  return [...assignees].sort((a, b) => a.localeCompare(b));
}

export function serializeFilteredFeatureGroups(
  groups: readonly RallyFeatureGroup[],
  context: {
    project: { name: string; rallyProjectId: string };
    filters: {
      search: string;
      storyStates: readonly string[];
      assignees: readonly string[];
      featureStatuses: readonly FeatureStoryStatus[];
      milestones?: readonly string[];
    };
  }
): string {
  return JSON.stringify(
    {
      schemaVersion: 1,
      project: context.project,
      filters: context.filters,
      features: groups.map(({ feature, stories }) => ({
        rallyId: feature.FormattedID ?? '',
        name: feature.Name ?? '',
        stories: stories.map(story => ({
          rallyId: story.FormattedID ?? '',
          title: story.Name ?? '',
          state: story.ScheduleState ?? 'New',
          assignee: story.c_Assignee?._refObjectName ?? story.Owner?._refObjectName ?? 'Unassigned',
          planEstimate: story.PlanEstimate ?? null,
          blocked: story.Blocked ?? false,
          ready: story.Ready ?? false,
        })),
      })),
    },
    null,
    2
  );
}
