import {
  filterReleasePlanningStories,
  nextReleaseEnvironment,
  serializeReleasePackages,
} from './release-planning';

describe('release planning rules', () => {
  it('exports package planning data with project context and Story titles', () => {
    const json = serializeReleasePackages(
      [
        {
          id: 'package-1',
          name: 'Release 1',
          environment: 'TST',
          plannedAt: '2026-12-10',
          status: 'PLANNED',
          createdAt: '2026-12-01',
          deployedAt: null,
          stories: [
            {
              storyId: '123',
              formattedId: 'US123',
              component: 'DS',
            },
          ],
        },
      ],
      [
        {
          feature: { FormattedID: 'F1', Name: 'Feature' },
          stories: [{ ObjectID: 123, FormattedID: 'US123', Name: 'Story title' }],
        },
      ],
      { name: 'Silver', rallyProjectId: '987' }
    );

    expect(JSON.parse(json)).toEqual({
      schemaVersion: 1,
      project: { name: 'Silver', rallyProjectId: '987' },
      packages: [
        {
          name: 'Release 1',
          environment: 'TST',
          plannedAt: '2026-12-10',
          status: 'PLANNED',
          deployedAt: null,
          stories: [{ rallyId: 'US123', title: 'Story title' }],
        },
      ],
    });
  });

  it('selects the next undeployed environment and excludes Accepted or incomplete stories', () => {
    expect(nextReleaseEnvironment({ ScheduleState: 'Completed' })).toBe('TST');
    expect(
      nextReleaseEnvironment({
        ScheduleState: 'Completed',
        deployments: [{ environment: 'TST', deployedAt: '2026-01-01' }],
      })
    ).toBe('PRE');
    expect(
      nextReleaseEnvironment({
        ScheduleState: 'Completed',
        deployments: [
          { environment: 'TST', deployedAt: '2026-01-01' },
          { environment: 'PRE', deployedAt: '2026-01-02' },
          { environment: 'PRO', deployedAt: '2026-01-03' },
        ],
      })
    ).toBeNull();
    expect(nextReleaseEnvironment({ ScheduleState: 'Accepted' })).toBeNull();
    expect(nextReleaseEnvironment({})).toBeNull();
  });

  it('filters supported components, states, assignees and never includes Accepted stories', () => {
    const stories = [
      {
        FormattedID: 'US1',
        ScheduleState: 'New',
        c_APPGAR: 'SRV.DS.PDHINF',
        c_Assignee: { _refObjectName: 'Ada' },
      },
      {
        FormattedID: 'US2',
        ScheduleState: 'Completed',
        c_APPGAR: 'SRV.MS.PDHINFCore',
        c_Assignee: null,
      },
      {
        FormattedID: 'US3',
        ScheduleState: 'Accepted',
        c_APPGAR: 'SRV.DS.PDHINF',
        c_Assignee: { _refObjectName: 'Ada' },
      },
      { FormattedID: 'US4', ScheduleState: 'New', c_APPGAR: 'Unsupported' },
    ];

    expect(filterReleasePlanningStories(stories, ['New'], ['DS'], ['Ada'])).toEqual([stories[0]]);
    expect(filterReleasePlanningStories(stories, [], [], ['Unassigned'])).toEqual([stories[1]]);
    expect(filterReleasePlanningStories(stories, []).map(story => story.FormattedID)).toEqual([
      'US1',
      'US2',
    ]);
  });
});
