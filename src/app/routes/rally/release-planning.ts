import {
  RallyStory,
  RallyFeatureGroup,
  ReleaseComponent,
  ReleaseEnvironment,
  ReleasePackage,
} from './warren-rally.service';

export const releaseEnvironments: ReleaseEnvironment[] = ['TST', 'PRE', 'PRO'];
export const releasePlanningStates = ['New', 'Defined', 'In-Progress', 'Completed'] as const;

export function nextReleaseEnvironment(
  story: Pick<RallyStory, 'ScheduleState' | 'deployments'>
): ReleaseEnvironment | null {
  if (!story.ScheduleState || story.ScheduleState === 'Accepted') return null;
  const deployed = new Set((story.deployments ?? []).map(({ environment }) => environment));
  return releaseEnvironments.find(environment => !deployed.has(environment)) ?? null;
}

export function releaseComponentFromAppgar(
  appgar: string | null | undefined
): ReleaseComponent | null {
  if (appgar === 'SRV.DS.PDHINF') return 'DS';
  if (appgar === 'SRV.MS.PDHINFAdapter') return 'ADAPTER';
  if (appgar === 'SRV.MS.PDHINFCore') return 'CORE';
  return null;
}

export function filterReleasePlanningStories<T extends RallyStory>(
  stories: readonly T[],
  selectedStates: readonly string[],
  selectedComponents: readonly string[] = [],
  selectedAssignees: readonly string[] = []
): T[] {
  return stories.filter(story => {
    const component = releaseComponentFromAppgar(story.c_APPGAR);
    return (
      component !== null &&
      (story.ScheduleState ?? 'New') !== 'Accepted' &&
      (selectedStates.length === 0 || selectedStates.includes(story.ScheduleState ?? 'New')) &&
      (selectedComponents.length === 0 || selectedComponents.includes(component)) &&
      (selectedAssignees.length === 0 ||
        selectedAssignees.includes(story.c_Assignee?._refObjectName ?? 'Unassigned'))
    );
  });
}

export function serializeReleasePackages(
  packages: readonly ReleasePackage[],
  groups: readonly RallyFeatureGroup[],
  project: { name: string; rallyProjectId: string }
): string {
  const storyTitles = new Map<string, string>();
  for (const { stories } of groups) {
    for (const story of stories) {
      if (story.ObjectID !== undefined) {
        storyTitles.set(String(story.ObjectID), story.Name ?? '');
      }
    }
  }
  return JSON.stringify(
    {
      schemaVersion: 1,
      project,
      packages: packages.map(releasePackage => ({
        name: releasePackage.name,
        environment: releasePackage.environment,
        plannedAt: releasePackage.plannedAt,
        status: releasePackage.status,
        deployedAt: releasePackage.deployedAt,
        stories: releasePackage.stories.map(story => ({
          rallyId: story.formattedId,
          title: storyTitles.get(story.storyId) ?? '',
        })),
      })),
    },
    null,
    2
  );
}
