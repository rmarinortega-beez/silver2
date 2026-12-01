import {
  featureAssigneeOptions,
  featureStoryStatusTone,
  filterFeatureGroups,
  serializeFilteredFeatureGroups,
} from './feature-workspace';

describe('feature workspace rules', () => {
  const groups = [
    {
      feature: { _ref: '/feature/1', FormattedID: 'F1', Name: 'Payments' },
      stories: [
        {
          ObjectID: 11,
          FormattedID: 'US11',
          Name: 'Add card',
          ScheduleState: 'In-Progress',
          c_Assignee: { _refObjectName: 'Alex' },
        },
        {
          ObjectID: 12,
          FormattedID: 'US12',
          Name: 'Wallet',
          ScheduleState: 'Accepted',
          c_Assignee: null,
        },
      ],
    },
    {
      feature: { _ref: '/feature/2', FormattedID: 'F2', Name: 'Reports' },
      stories: [{ ObjectID: 21, FormattedID: 'US21', Name: 'Export report', ScheduleState: 'New' }],
    },
    { feature: { _ref: '/feature/3', FormattedID: 'F3', Name: 'Empty' }, stories: [] },
  ];

  it('classifies Feature progress with Warren status rules', () => {
    expect(featureStoryStatusTone(groups[0].stories)).toBe('active');
    expect(featureStoryStatusTone([{ ScheduleState: 'Accepted' }])).toBe('accepted');
    expect(featureStoryStatusTone([{ ScheduleState: 'New' }])).toBe('none');
    expect(featureStoryStatusTone([])).toBe('none');
  });

  it('combines text, Story-state, assignee and Feature-progress filters', () => {
    const filtered = filterFeatureGroups(groups, {
      query: 'card',
      storyStates: ['In-Progress'],
      assignees: ['Alex'],
      featureStatuses: ['active'],
    });

    expect(filtered.map(group => group.feature.FormattedID)).toEqual(['F1']);
    expect(filtered[0].stories.map(story => story.FormattedID)).toEqual(['US11']);
  });

  it('does not retain Features whose Stories fail active state filters', () => {
    const filtered = filterFeatureGroups(groups, {
      query: 'reports',
      storyStates: ['Accepted'],
      assignees: [],
      featureStatuses: [],
    });

    expect(filtered).toEqual([]);
  });

  it('filters to Stories linked to any selected milestone', () => {
    const filtered = filterFeatureGroups(groups, {
      query: '',
      storyStates: [],
      assignees: [],
      featureStatuses: [],
      milestoneStoryIds: [12, 21],
      milestoneFilterActive: true,
    });

    expect(filtered.map(group => group.feature.FormattedID)).toEqual(['F1', 'F2']);
    expect(filtered.flatMap(group => group.stories.map(story => story.FormattedID))).toEqual([
      'US12',
      'US21',
    ]);
  });

  it('provides stable assignee options and exports filtered Story details', () => {
    expect(featureAssigneeOptions(groups)).toEqual(['Alex', 'Unassigned']);
    const result = JSON.parse(
      serializeFilteredFeatureGroups(groups.slice(0, 1), {
        project: { name: 'Silver', rallyProjectId: '123' },
        filters: { search: '', storyStates: [], assignees: [], featureStatuses: [] },
      })
    );
    expect(result.features[0].stories[0].rallyId).toBe('US11');
    expect(result.features[0].stories[0].title).toBe('Add card');
    expect(result.features[0].stories[0].state).toBe('In-Progress');
    expect(result.features[0].stories[0].assignee).toBe('Alex');
  });
});
