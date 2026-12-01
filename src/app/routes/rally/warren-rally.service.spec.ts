import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';

import { environment } from '@env/environment';
import { ReleasePackage, WarrenRallyService } from './warren-rally.service';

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

  it('uses Warren organization endpoints for Rally configuration and administration', async () => {
    const config = {
      rallyUrl: 'https://rally.example.test',
      workspace: 'Workspace',
      apiKeyConfigured: '',
      initiative: '',
      track: '',
      ag: '',
      defaultOwner: '',
    };
    const snapshotPromise = service.getOrganization();
    const savePromise = service.saveOrganization(config, 'test-secret');
    const testPromise = service.testConnection();
    const discoverProjectsPromise = service.discoverProjects();
    const saveTeamsPromise = service.saveTeams([{ id: 'team-1', name: 'Core' }]);
    const peoplePromise = service.getPeople();

    const organizationRequests = httpMock.match(`${environment.warrenApiUrl}/api/organization`);
    expect(organizationRequests.length).toBe(2);
    const snapshotRequest = organizationRequests.find(request => request.request.method === 'GET')!;
    const saveRequest = organizationRequests.find(request => request.request.method === 'PUT')!;
    const testRequest = httpMock.expectOne(
      `${environment.warrenApiUrl}/api/organization/rally/test-connection`
    );
    const projectsRequest = httpMock.expectOne(
      `${environment.warrenApiUrl}/api/organization/projects/discover`
    );
    const teamsRequest = httpMock.expectOne(`${environment.warrenApiUrl}/api/organization/teams`);
    const peopleRequest = httpMock.expectOne(`${environment.warrenApiUrl}/api/organization/people`);

    expect(snapshotRequest.request.method).toBe('GET');
    expect(saveRequest.request.method).toBe('PUT');
    expect(saveRequest.request.body).toEqual({ configuration: config, apiKey: 'test-secret' });
    expect(testRequest.request.method).toBe('POST');
    expect(projectsRequest.request.method).toBe('POST');
    expect(teamsRequest.request.method).toBe('PUT');
    expect(teamsRequest.request.body).toEqual({ teams: [{ id: 'team-1', name: 'Core' }] });
    expect(peopleRequest.request.method).toBe('GET');

    snapshotRequest.flush({
      configuration: { ...config, apiKeyConfigured: 'configured' },
      encryptionConfigured: true,
      apiKeyConfigured: true,
    });
    saveRequest.flush({
      configuration: { ...config, apiKeyConfigured: 'configured' },
      encryptionConfigured: true,
      apiKeyConfigured: true,
    });
    testRequest.flush({ status: 'connected' });
    projectsRequest.flush([{ id: 'project-1', name: 'Silver', rallyProject: '123', teamId: null }]);
    teamsRequest.flush({ teams: [{ id: 'team-1', name: 'Core', people: [] }], people: [] });
    peopleRequest.flush([]);

    expect((await snapshotPromise).apiKeyConfigured).toBe(true);
    expect((await savePromise).encryptionConfigured).toBe(true);
    expect((await testPromise).status).toBe('connected');
    expect((await discoverProjectsPromise)[0].rallyProject).toBe('123');
    expect((await saveTeamsPromise).teams[0].id).toBe('team-1');
    expect(await peoplePromise).toEqual([]);
  });

  it('uses the dedicated project, people, and key-management endpoints', async () => {
    const project = {
      id: 'project-1',
      name: 'Silver',
      rallyProject: '12345',
      initiative: '',
      track: '',
      ag: '',
      teamId: 'team-1',
    };
    const person = {
      id: 'person-1',
      name: 'Alex',
      rallyUserId: '456',
      teamIds: ['team-1'],
    };
    const saveProjectsPromise = service.saveProjects([project]);
    const deleteProjectPromise = service.deleteProject(project.id);
    const savePeoplePromise = service.savePeople([person]);
    const discoverPeoplePromise = service.discoverPeople();
    const clearKeyPromise = service.clearApiKey();
    const rotateKeyPromise = service.rotateEncryptionKey('old-key', 'new-key');

    const projectSave = httpMock.expectOne(`${environment.warrenApiUrl}/api/organization/projects`);
    const projectDelete = httpMock.expectOne(
      `${environment.warrenApiUrl}/api/organization/projects/project-1`
    );
    const peopleSave = httpMock.expectOne(`${environment.warrenApiUrl}/api/organization/people`);
    const peopleDiscover = httpMock.expectOne(
      `${environment.warrenApiUrl}/api/organization/people/discover`
    );
    const clearKey = httpMock.expectOne(
      `${environment.warrenApiUrl}/api/organization/api-key/clear`
    );
    const rotateKey = httpMock.expectOne(
      `${environment.warrenApiUrl}/api/organization/api-key/rotate`
    );

    expect(projectSave.request.method).toBe('PUT');
    expect(projectSave.request.body).toEqual([project]);
    expect(projectDelete.request.method).toBe('DELETE');
    expect(peopleSave.request.method).toBe('PUT');
    expect(peopleSave.request.body).toEqual([person]);
    expect(peopleDiscover.request.method).toBe('POST');
    expect(clearKey.request.method).toBe('POST');
    expect(rotateKey.request.method).toBe('POST');
    expect(rotateKey.request.body).toEqual({ currentKey: 'old-key', newKey: 'new-key' });

    projectSave.flush([project]);
    projectDelete.flush([]);
    peopleSave.flush([person]);
    peopleDiscover.flush([{ name: 'Ada', rallyUserId: '789' }]);
    clearKey.flush({ status: 'cleared' });
    rotateKey.flush({ status: 'rotated', newKey: 'new-key', restartRequired: 'true' });

    expect(await saveProjectsPromise).toEqual([project]);
    expect(await deleteProjectPromise).toEqual([]);
    expect(await savePeoplePromise).toEqual([person]);
    expect(await discoverPeoplePromise).toEqual([{ name: 'Ada', rallyUserId: '789' }]);
    expect((await clearKeyPromise).status).toBe('cleared');
    expect((await rotateKeyPromise).restartRequired).toBe('true');
  });

  it('uses the Warren inbox and separate create/update publication endpoints', async () => {
    const definition = {
      schemaVersion: 1 as const,
      operation: 'CREATE' as const,
      type: 'USER_STORY' as const,
      component: 'CORE' as const,
      category: 'BACKEND' as const,
      title: 'Imported story',
      feature: 'F123',
      rallyId: null,
      description: 'Como usuario quiero importar una historia para probarla.',
      notes: '',
      acceptanceCriteria: [{ id: 'CA-01', description: 'It works.' }],
      tasks: [],
      milestones: [],
      owner: null,
    };
    const importsPromise = service.listImports();
    const addPromise = service.addMarkdownImport('story.md', '# story');
    const savePromise = service.saveImportDefinition('import-1', definition);
    const publishPromise = service.publishImport('import-1', 'project-1', definition);
    const updatePromise = service.updateStoryContent('project-1', 'US123', {
      ...definition,
      operation: 'UPDATE',
      rallyId: 'US123',
    });

    const imports = httpMock.expectOne(
      request =>
        request.url === `${environment.warrenApiUrl}/api/imports` && request.method === 'GET'
    );
    const add = httpMock.expectOne(
      request =>
        request.url === `${environment.warrenApiUrl}/api/imports` && request.method === 'POST'
    );
    const save = httpMock.expectOne(`${environment.warrenApiUrl}/api/imports/import-1/definition`);
    const publish = httpMock.expectOne(`${environment.warrenApiUrl}/api/imports/import-1/publish`);
    const update = httpMock.expectOne(
      `${environment.warrenApiUrl}/api/portfolio/projects/project-1/stories/US123/content`
    );

    expect(imports.request.method).toBe('GET');
    expect(add.request.method).toBe('POST');
    expect(add.request.body).toEqual({ fileName: 'story.md', markdown: '# story' });
    expect(save.request.method).toBe('PUT');
    expect(save.request.body).toEqual(definition);
    expect(publish.request.method).toBe('POST');
    expect(publish.request.body).toEqual({ projectId: 'project-1', definition });
    expect(update.request.method).toBe('PUT');
    expect(update.request.body).toEqual({
      definition: { ...definition, operation: 'UPDATE', rallyId: 'US123' },
    });

    imports.flush([]);
    add.flush({ id: 'import-1', fileName: 'story.md', status: 'PENDING', markdown: '# story' });
    save.flush(null);
    publish.flush({
      rallyId: 'US456',
      rallyObjectId: '456',
      rallyUrl: 'https://rally.test/US456',
      warnings: [],
    });
    update.flush({ FormattedID: 'US123', ObjectID: 123, RallyUrl: 'https://rally.test/US123' });

    expect(await importsPromise).toEqual([]);
    expect((await addPromise).id).toBe('import-1');
    await savePromise;
    expect((await publishPromise).rallyId).toBe('US456');
    expect((await updatePromise).FormattedID).toBe('US123');
  });

  it('updates Warren story deployment tracking through the dedicated environment route', async () => {
    const addPromise = service.updateStoryDeployment('project/1', '123', 'TST', true);
    const removePromise = service.updateStoryDeployment('project/1', '123', 'TST', false);
    const url = `${environment.warrenApiUrl}/api/portfolio/projects/project%2F1/stories/123/deployments/TST`;
    const add = httpMock.expectOne(request => request.url === url && request.method === 'PUT');
    const remove = httpMock.expectOne(
      request => request.url === url && request.method === 'DELETE'
    );

    expect(add.request.method).toBe('PUT');
    expect(remove.request.method).toBe('DELETE');
    add.flush([{ environment: 'TST', deployedAt: '2026-12-01T10:00:00Z' }]);
    remove.flush([]);

    expect((await addPromise)[0].environment).toBe('TST');
    expect(await removePromise).toEqual([]);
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

  it('uses the dedicated Warren release-planning and package endpoints', async () => {
    const pkg: ReleasePackage = {
      id: 'package-1',
      name: 'Release 1',
      environment: 'TST',
      plannedAt: null,
      status: 'PLANNED',
      createdAt: '2026-01-01',
      deployedAt: null,
      stories: [],
    };
    const groupsPromise = service.getReleasePlanningStories('project/1');
    const packagesPromise = service.getReleasePackages('project/1');
    const createPromise = service.createReleasePackage('project/1', 'Release 1', 'TST', '');
    const groupsRequest = httpMock.expectOne(
      `${environment.warrenApiUrl}/api/portfolio/projects/project%2F1/release-planning/stories`
    );
    const packageRequests = httpMock.match(
      `${environment.warrenApiUrl}/api/portfolio/projects/project%2F1/release-packages`
    );
    const packagesRequest = packageRequests.find(request => request.request.method === 'GET');
    const createRequest = packageRequests.find(request => request.request.method === 'POST');
    if (!packagesRequest || !createRequest) throw new Error('Expected release package requests.');

    expect(groupsRequest.request.method).toBe('GET');
    expect(packagesRequest.request.method).toBe('GET');
    expect(createRequest.request.method).toBe('POST');
    expect(createRequest.request.body).toEqual({
      name: 'Release 1',
      environment: 'TST',
      plannedAt: null,
    });
    groupsRequest.flush([]);
    packagesRequest.flush([]);
    createRequest.flush(pkg);
    expect(await groupsPromise).toEqual([]);
    expect(await packagesPromise).toEqual([]);
    expect(await createPromise).toEqual(pkg);
  });
});
