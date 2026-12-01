import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';

import { environment } from '@env/environment';
import { WarrenRallyService } from './warren-rally.service';

describe('WarrenRallyService', () => {
  let service: WarrenRallyService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(WarrenRallyService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpMock.verify());

  it('loads only configured Rally projects, teams and Feature groups using GET', async () => {
    const projectsPromise = service.listProjects();
    const teamsPromise = service.getTeams();
    const groupsPromise = service.getFeatureGroups('project/1');

    const projectsRequest = httpMock.expectOne(
      `${environment.warrenApiUrl}/api/organization/projects`
    );
    const teamsRequest = httpMock.expectOne(`${environment.warrenApiUrl}/api/organization/teams`);
    const groupsRequest = httpMock.expectOne(
      `${environment.warrenApiUrl}/api/portfolio/projects/project%2F1/feature-groups`
    );

    for (const request of [projectsRequest, teamsRequest, groupsRequest]) {
      expect(request.request.method).toBe('GET');
    }

    projectsRequest.flush([{ id: 'project-1', name: 'Silver', teamId: 'team-1' }]);
    teamsRequest.flush({ teams: [{ id: 'team-1', name: 'Core', people: [] }], people: [] });
    groupsRequest.flush([{ feature: { FormattedID: 'F1', Name: 'Feature' }, stories: [] }]);

    expect((await projectsPromise)[0].id).toBe('project-1');
    expect((await teamsPromise).teams[0].id).toBe('team-1');
    expect((await groupsPromise)[0].feature.FormattedID).toBe('F1');
  });

  it('patches only the selected story route with the caller-supplied field updates', async () => {
    const story = {
      ObjectID: 123,
      _ref: 'https://rally.example.test/slm/webservice/v2.0/hierarchicalrequirement/123',
      Name: 'Old title',
    };
    const updates = { Name: 'Updated title', ScheduleState: 'In-Progress' };
    const resultPromise = service.updateStory('project/1', story, updates);
    const request = httpMock.expectOne(
      `${environment.warrenApiUrl}/api/portfolio/projects/project%2F1/stories/123`
    );

    expect(request.request.method).toBe('PATCH');
    expect(request.request.body).toEqual(updates);
    request.flush({ HierarchicalRequirement: { ...story, ...updates } });

    expect(await resultPromise).toEqual({ ...story, ...updates });
  });

  it('does not send an update when the story has no Rally ObjectID', async () => {
    let message = '';
    try {
      await service.updateStory('project-1', { Name: 'Missing ID' }, { Name: 'Changed' });
    } catch (error) {
      message = error instanceof Error ? error.message : '';
    }
    expect(message).toBe('Rally story reference did not contain its ObjectID.');
  });

  it('loads Tasks for the encoded project and User Story', async () => {
    const resultPromise = service.getStoryTasks('project/1', 'US123');
    const request = httpMock.expectOne(
      `${environment.warrenApiUrl}/api/portfolio/projects/project%2F1/stories/US123/tasks`
    );

    expect(request.request.method).toBe('GET');
    request.flush([{ ObjectID: 456, FormattedID: 'TA456', Name: 'Add coverage' }]);

    expect((await resultPromise)[0].FormattedID).toBe('TA456');
  });

  it('searches Milestones using GET and the supplied search query', async () => {
    const resultPromise = service.searchMilestones('project/1', 'Release 1');
    const request = httpMock.expectOne(
      `${environment.warrenApiUrl}/api/portfolio/projects/project%2F1/milestones?search=Release%201`
    );

    expect(request.request.method).toBe('GET');
    request.flush([{ FormattedID: 'MI123', Name: 'Release 1' }]);
    expect((await resultPromise)[0].FormattedID).toBe('MI123');
  });

  it('loads stories linked to the selected Milestone using GET', async () => {
    const resultPromise = service.getMilestoneStories('project/1', 'MI123');
    const request = httpMock.expectOne(
      `${environment.warrenApiUrl}/api/portfolio/projects/project%2F1/milestones/MI123/stories`
    );

    expect(request.request.method).toBe('GET');
    request.flush([{ FormattedID: 'US123', Name: 'Implement release' }]);
    expect((await resultPromise)[0].FormattedID).toBe('US123');
  });

  it('searches configured-project User Stories with GET', async () => {
    const resultPromise = service.searchProjectStories('project/1', 'US123');
    const request = httpMock.expectOne(
      `${environment.warrenApiUrl}/api/portfolio/projects/project%2F1/stories?search=US123`
    );

    expect(request.request.method).toBe('GET');
    request.flush([{ FormattedID: 'US123', Name: 'Implement release' }]);
    expect((await resultPromise)[0].FormattedID).toBe('US123');
  });

  it('loads a User Story current Milestone associations using GET', async () => {
    const resultPromise = service.getStoryMilestones('project/1', 'US123');
    const request = httpMock.expectOne(
      `${environment.warrenApiUrl}/api/portfolio/projects/project%2F1/stories/US123/milestones`
    );

    expect(request.request.method).toBe('GET');
    request.flush([{ FormattedID: 'MI123', Name: 'Release 1' }]);
    expect((await resultPromise)[0].FormattedID).toBe('MI123');
  });

  it('replaces Story Milestone associations only through the dedicated PUT endpoint', async () => {
    const milestones = ['MI123', 'MI456'];
    const resultPromise = service.updateStoryMilestones('project/1', 'US123', milestones);
    const request = httpMock.expectOne(
      `${environment.warrenApiUrl}/api/portfolio/projects/project%2F1/stories/US123/milestones`
    );

    expect(request.request.method).toBe('PUT');
    expect(request.request.body).toEqual({ milestones });
    request.flush({ FormattedID: 'US123', Name: 'Implement release' });
    expect((await resultPromise).FormattedID).toBe('US123');
  });

  it('patches only the selected child Task with the supplied changed fields', async () => {
    const task = { ObjectID: 456, FormattedID: 'TA456', Name: 'Original task' };
    const updates = { Name: 'Updated task' };
    const resultPromise = service.updateStoryTask('project/1', 'US123', task, updates);
    const request = httpMock.expectOne(
      `${environment.warrenApiUrl}/api/portfolio/projects/project%2F1/stories/US123/tasks/456`
    );

    expect(request.request.method).toBe('PATCH');
    expect(request.request.body).toEqual(updates);
    request.flush({ ...task, ...updates });

    expect(await resultPromise).toEqual({ ...task, ...updates });
  });

  it('does not patch a Task without a Rally ObjectID', async () => {
    let message = '';
    try {
      await service.updateStoryTask(
        'project-1',
        'US123',
        { Name: 'Missing ID' },
        { Name: 'Changed' }
      );
    } catch (error) {
      message = error instanceof Error ? error.message : '';
    }
    expect(message).toBe('Rally Task reference did not contain its ObjectID.');
  });
});
