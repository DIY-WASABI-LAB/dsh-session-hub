import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { apply } from '../index.js';
import { isReceivedPeerMessage, receivedPeerMessagesOnSurface } from '../peer-context.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function createStorageDomain({ records = new Map(), openError, failPut } = {}) {
  return {
    records,
    async open(spec) {
      if (openError !== undefined) throw openError;
      assert.equal(spec.name, 'session_hub');
      assert.deepEqual(Object.keys(spec.tables), ['hubs']);
      const schema = spec.tables.hubs.valueSchema;
      assert.equal(typeof schema.parse, 'function');
      return {
        table(name) {
          assert.equal(name, 'hubs');
          return {
            entries() {
              return [...records.entries()].map(([key, value]) => [key, schema.parse(value)]).values();
            },
            async put(key, value) {
              if (failPut !== undefined) throw failPut;
              records.set(key, schema.parse(value));
            },
            async delete(key) {
              return records.delete(key);
            },
          };
        },
        async close() {},
      };
    },
  };
}

async function createHarness({
  workspaceDefs = [{ id: 'workspace-a', path: 'C:\\work\\a', title: 'Workspace A' }],
  sessionDefs = [
    { id: 'session-a', title: 'Alpha' },
    { id: 'session-b', title: 'Beta' },
    { id: 'session-c', title: 'Gamma' },
  ],
  archived = [],
  storage = createStorageDomain(),
  config = {},
} = {}) {
  const archivedSet = new Set(archived);
  const defaultWorkspaceId = workspaceDefs[0].id;
  const workspaces = workspaceDefs.map((definition) => {
    const entity = {
      id: definition.id,
      path: definition.path ?? '',
      title: definition.title ?? definition.id,
      sessionIds: sessionDefs
        .filter(session => (session.workspaceId ?? defaultWorkspaceId) === definition.id)
        .map(session => session.id),
      async setTitle(title) {
        entity.title = title;
      },
    };
    return entity;
  });
  const liveAgents = new Map(
    sessionDefs
      .filter(definition => definition.live === true)
      .map(definition => [definition.id, { id: definition.id, status: definition.running === true ? 'running' : 'idle' }]),
  );
  const followups = new Map(sessionDefs.map(definition => [definition.id, []]));
  const tools = new Map();
  const routes = new Map();
  const eventListeners = new Map();
  let promptSection;
  const summaries = sessionDefs.map(definition => ({
    sessionId: definition.id,
    blank: definition.blank === true,
    running: definition.running === true,
    agentAvailable: definition.live === true,
    ...(definition.origin === undefined ? {} : { origin: definition.origin }),
  }));

  const ctx = {
    storageDomain: storage,
    logger: { info() {}, warn() {}, error() {} },
    effect(fn) {
      const disposer = fn();
      assert.ok(disposer === undefined || typeof disposer === 'function');
      return disposer;
    },
    inject(services, callback) {
      if (services.includes('connection')) callback(ctx);
    },
    on(name, handler, options) {
      const entry = { handler, options };
      const list = eventListeners.get(name) ?? [];
      list.push(entry);
      eventListeners.set(name, list);
      return () => {
        const index = list.indexOf(entry);
        if (index !== -1) list.splice(index, 1);
      };
    },
    tools: {
      register(definition, options) {
        tools.set(definition.name, { definition, options });
        return () => {};
      },
    },
    systemPrompt: {
      section(section) {
        promptSection = section;
        return () => {};
      },
    },
    agents: {
      get(id) {
        return liveAgents.get(id);
      },
    },
    workspaceRegistry: {
      list: () => workspaces,
      get: id => workspaces.find(workspace => workspace.id === id),
      get archivedSessionIds() {
        return [...archivedSet];
      },
    },
    sessionController: {
      // SessionListValue wraps rows in `items`; keep the mock on the real contract.
      list: async () => ({ items: summaries }),
      resolveAgent: async (id) => {
        if (!followups.has(id)) {
          return { error: { code: 'session/not-found', message: `session ${id} not found` } };
        }
        return {
          agent: {
            id,
            followup(message) {
              followups.get(id).push(message);
            },
          },
        };
      },
    },
    sessionQuery: {
      readTitleSnapshots: async ids => ids.map((id) => {
        const definition = sessionDefs.find(candidate => candidate.id === id);
        if (definition === undefined) return { sessionId: id, status: 'rejected', reason: 'missing' };
        return {
          sessionId: id,
          status: 'fulfilled',
          value: {
            session: { id },
            ...(definition.title === undefined ? {} : { title: { title: definition.title } }),
          },
        };
      }),
    },
    connection: {
      fetch: {
        register(route) {
          routes.set(route.path, route);
          return () => {};
        },
      },
    },
  };

  await apply(ctx, config);
  return {
    ctx,
    tools,
    routes,
    followups,
    listeners: name => eventListeners.get(name) ?? [],
    workspaces: new Map(workspaces.map(workspace => [workspace.id, workspace])),
    workspace: id => workspaces.find(workspace => workspace.id === id),
    archived: archivedSet,
    promptFor: (agentId) => promptSection?.text?.({ agent: { id: agentId } }) ?? '',
    when: agentId => tools.get('session_hub')?.options?.when?.({ agent: { id: agentId } }) === true,
  };
}

function createFakeSession() {
  const events = new Map();
  const surface = { nodes: [] };
  let sequence = 0;
  return {
    events,
    surface,
    append(type, data, options = {}) {
      const seq = sequence;
      sequence += 1;
      const event = { seq, type, time: Date.now(), data };
      if (options.surfaceOp !== undefined) event.surfaceOp = options.surfaceOp;
      if (options.sourceEventSeqs !== undefined) event.sourceEventSeqs = options.sourceEventSeqs;
      events.set(seq, event);
      if (options.surfaceOp === 'append') {
        surface.nodes.push(seq);
      } else if (options.surfaceOp?.op === 'replace') {
        const start = surface.nodes.indexOf(options.surfaceOp.startSeq);
        const end = surface.nodes.indexOf(options.surfaceOp.endSeq);
        if (start === -1 || end === -1 || start > end) throw new Error('invalid fake replacement range');
        surface.nodes.splice(start, end - start + 1, seq);
      }
      return event;
    },
    eventAt(seq) {
      return events.get(seq);
    },
  };
}

function userMessage(text, sourceKind) {
  return {
    role: 'user',
    content: [{ type: 'text', text }],
    source: { kind: sourceKind },
  };
}

async function runPreStep(harness, session, messages) {
  const listener = harness.listeners('agent/pre-step').find(entry => entry.options?.prepend === true);
  assert.ok(listener, 'Session Hub should register a prepended agent/pre-step listener');
  let beforeNext;
  let beforeNextPeerCount;
  const decision = await listener.handler({
    agent: { session },
    messages,
    turn: 7,
    step: 2,
    signal: new AbortController().signal,
  }, async () => {
    beforeNext = true;
    beforeNextPeerCount = receivedPeerMessagesOnSurface(session).length;
    return { kind: 'enter', messages };
  });
  assert.equal(beforeNext, true);
  return { decision, beforeNextPeerCount };
}

async function callRoute(routes, routePath, { method = 'GET', body, signal } = {}) {
  const init = { method, signal };
  if (body !== undefined) {
    init.headers = { 'content-type': 'application/json' };
    init.body = JSON.stringify(body);
  }
  const response = await routes.get(routePath).fetch(new Request(`http://localhost${routePath}`, init));
  const text = await response.text();
  let payload;
  try {
    payload = text.length === 0 ? undefined : JSON.parse(text);
  } catch {
    payload = text;
  }
  return { response, status: response.status, payload };
}

async function getState(routes) {
  const result = await callRoute(routes, '/api/session-hub/state');
  assert.equal(result.status, 200);
  return result.payload.state;
}

function roomOf(state, roomId) {
  return state.rooms.find(room => room.id === roomId);
}

async function select(routes, roomId, sessionId, selected) {
  return callRoute(routes, '/api/session-hub/select', {
    method: 'POST',
    body: { roomId, sessionId, selected },
  });
}

async function createRoom(routes, title) {
  return callRoute(routes, '/api/session-hub/room-create', {
    method: 'POST',
    body: { title },
  });
}

async function renameRoom(routes, roomId, title) {
  return callRoute(routes, '/api/session-hub/room-rename', {
    method: 'POST',
    body: { roomId, title },
  });
}

async function deleteRoom(routes, roomId) {
  return callRoute(routes, '/api/session-hub/room-delete', {
    method: 'POST',
    body: { roomId },
  });
}

async function runTool(harness, senderId, args) {
  const definition = harness.tools.get('session_hub').definition;
  const controller = new AbortController();
  return definition.execute(args, { agent: { id: senderId }, signal: controller.signal });
}

const TWO_WORKSPACES = {
  workspaceDefs: [
    { id: 'workspace-a', title: 'Workspace A', path: 'C:\\work\\a' },
    { id: 'workspace-b', title: 'Workspace B', path: 'C:\\work\\b' },
  ],
  sessionDefs: [
    { id: 'session-a', title: 'Alpha', workspaceId: 'workspace-a' },
    { id: 'session-b', title: 'Beta', workspaceId: 'workspace-a' },
    { id: 'session-c', title: 'Gamma', workspaceId: 'workspace-b' },
  ],
};

test('workspace rooms support cross-joining and deliver messages in the chosen room', async () => {
  const storage = createStorageDomain();
  const harness = await createHarness({ ...TWO_WORKSPACES, storage });

  let state = await getState(harness.routes);
  assert.equal(state.persistent, true);
  assert.equal(state.maxParticipants, 8);
  assert.equal(state.rooms.length, 2);
  assert.deepEqual(state.sessions.map(session => session.id), ['session-a', 'session-b', 'session-c']);
  assert.equal(state.sessions.find(session => session.id === 'session-c').workspaceId, 'workspace-b');
  assert.equal(roomOf(state, 'workspace-a').kind, 'workspace');
  assert.equal(roomOf(state, 'workspace-a').path, 'C:\\work\\a');
  assert.equal(roomOf(state, 'workspace-a').active, false);
  assert.equal(roomOf(state, 'workspace-a').selectedCount, 0);
  assert.equal(harness.when('session-a'), false);
  assert.equal(harness.promptFor('session-a'), '');

  let result = await select(harness.routes, 'workspace-a', 'session-a', true);
  assert.equal(result.status, 200);
  result = await select(harness.routes, 'workspace-a', 'session-b', true);
  assert.equal(result.status, 200);
  result = await select(harness.routes, 'workspace-b', 'session-b', true);
  assert.equal(result.status, 200);
  result = await select(harness.routes, 'workspace-b', 'session-c', true);
  assert.equal(result.status, 200);
  state = result.payload.state;

  assert.deepEqual(roomOf(state, 'workspace-a').memberIds, ['session-a', 'session-b']);
  assert.deepEqual(roomOf(state, 'workspace-b').memberIds, ['session-b', 'session-c']);
  assert.equal(roomOf(state, 'workspace-a').active, true);
  assert.equal(roomOf(state, 'workspace-b').active, true);
  assert.equal(harness.when('session-a'), true);
  assert.equal(harness.when('session-b'), true);
  assert.equal(harness.when('session-c'), true);

  const promptA = harness.promptFor('session-a');
  assert.match(promptA, /Workspace A/);
  assert.match(promptA, /2 members/);
  assert.match(promptA, /session_hub/);
  assert.doesNotMatch(promptA, /Workspace B/);

  const promptB = harness.promptFor('session-b');
  assert.match(promptB, /2 active Session Hub rooms/);
  assert.match(promptB, /Workspace A/);
  assert.match(promptB, /Workspace B/);
  assert.match(promptB, /Because you belong to multiple rooms/);

  const listedA = await runTool(harness, 'session-a', { action: 'list' });
  assert.equal(listedA.ok, true);
  assert.match(listedA.message, /Room "Workspace A"/);
  assert.match(listedA.message, /Beta/);
  assert.doesNotMatch(listedA.message, /Room "Workspace B"/);

  const listedB = await runTool(harness, 'session-b', { action: 'list' });
  assert.match(listedB.message, /Room "Workspace A"/);
  assert.match(listedB.message, /Room "Workspace B"/);
  assert.match(listedB.message, /Alpha/);
  assert.match(listedB.message, /Gamma/);
  assert.match(listedB.message, /always pass "room"/);

  await assert.rejects(
    runTool(harness, 'session-b', { action: 'send', to: 'Alpha', message: 'Which room?' }),
    /multiple active Session Hub rooms/,
  );
  await assert.rejects(
    runTool(harness, 'session-b', { action: 'broadcast', message: 'Which room?' }),
    /multiple active Session Hub rooms/,
  );

  const direct = await runTool(harness, 'session-a', { action: 'send', to: 'Beta', message: 'Can you review this?' });
  assert.equal(direct.ok, true);
  assert.match(direct.message, /Workspace A/);
  assert.equal(harness.followups.get('session-b').length, 1);
  const bFollowup = harness.followups.get('session-b')[0];
  assert.equal(bFollowup.role, 'user');
  assert.equal(bFollowup.source.kind, 'session-hub');
  assert.match(bFollowup.content[0].text, /\[Session Hub\] Message from session "Alpha" \(id: session-a\) in room "Workspace A" \(id: workspace-a\)/);
  assert.match(bFollowup.content[0].text, /Can you review this\?/);
  assert.match(bFollowup.content[0].text, /room: "workspace-a", to: "session-a"/);

  const cross = await runTool(harness, 'session-b', {
    action: 'send', room: 'Workspace B', to: 'Gamma', message: 'Cross-room hello.',
  });
  assert.equal(cross.ok, true);
  assert.match(cross.message, /Workspace B/);
  assert.equal(harness.followups.get('session-c').length, 1);
  assert.match(harness.followups.get('session-c')[0].content[0].text, /Message from session "Beta" \(id: session-b\) in room "Workspace B" \(id: workspace-b\)/);

  await assert.rejects(
    runTool(harness, 'session-b', { action: 'send', room: 'Workspace B', to: 'Alpha', message: 'Wrong room.' }),
    /No member of this room matches "Alpha"/,
  );

  const broadcast = await runTool(harness, 'session-b', { action: 'broadcast', room: 'workspace-a', message: 'Room A sync.' });
  assert.equal(broadcast.ok, true);
  assert.match(broadcast.message, /1 of 1 peers/);
  assert.equal(harness.followups.get('session-a').length, 1);
  assert.match(harness.followups.get('session-a')[0].content[0].text, /Broadcast from session "Beta" \(id: session-b\) in room "Workspace A"/);

  const cBroadcast = await runTool(harness, 'session-c', { action: 'broadcast', message: 'Room B sync.' });
  assert.equal(cBroadcast.ok, true);
  assert.match(cBroadcast.message, /1 of 1 peers/);
  assert.equal(harness.followups.get('session-b').length, 2);
  assert.match(harness.followups.get('session-b')[1].content[0].text, /room "Workspace B" \(id: workspace-b\)/);

  state = await getState(harness.routes);
  const roomA = roomOf(state, 'workspace-a');
  const roomB = roomOf(state, 'workspace-b');
  assert.equal(roomA.messages.length, 2);
  assert.equal(roomB.messages.length, 2);
  assert.equal(roomA.messages[0].kind, 'broadcast');
  assert.equal(roomA.messages[1].kind, 'send');
  assert.deepEqual(roomA.messages[1].toTitles, ['Beta']);
  assert.equal(roomB.messages[0].kind, 'broadcast');
  assert.equal(roomB.messages[1].kind, 'send');
  assert.equal(roomB.messages[1].fromTitle, 'Beta');
  assert.deepEqual(roomB.messages[1].toTitles, ['Gamma']);

  const storedA = storage.records.get('workspace-a');
  const storedB = storage.records.get('workspace-b');
  assert.deepEqual(storedA.sessionIds, ['session-a', 'session-b']);
  assert.deepEqual(storedB.sessionIds, ['session-b', 'session-c']);
  assert.equal(storedA.messages.length, 2);
  assert.equal(storedB.messages.length, 2);

  await assert.rejects(
    runTool(harness, 'session-a', { action: 'send', to: 'Beta', message: '   ' }),
    /must be non-empty/,
  );
  await assert.rejects(
    runTool(harness, 'session-a', { action: 'send', to: 'Gamma', message: 'Wrong room.' }),
    /No member of this room matches "Gamma"/,
  );

  const reloaded = await createHarness({ ...TWO_WORKSPACES, storage });
  assert.equal(reloaded.when('session-b'), true);
  const reloadedState = await getState(reloaded.routes);
  assert.deepEqual(roomOf(reloadedState, 'workspace-a').memberIds, ['session-a', 'session-b']);
  assert.deepEqual(roomOf(reloadedState, 'workspace-b').memberIds, ['session-b', 'session-c']);
  assert.equal(roomOf(reloadedState, 'workspace-a').messages.length, 2);
  assert.equal(roomOf(reloadedState, 'workspace-b').messages.length, 2);
  assert.match(reloaded.promptFor('session-b'), /Workspace A/);
  assert.match(reloaded.promptFor('session-b'), /Workspace B/);

  result = await select(reloaded.routes, 'workspace-a', 'session-a', false);
  assert.equal(result.status, 200);
  state = result.payload.state;
  assert.equal(roomOf(state, 'workspace-a').selectedCount, 1);
  assert.equal(roomOf(state, 'workspace-a').active, false);
  assert.equal(roomOf(state, 'workspace-b').active, true);
  assert.equal(reloaded.when('session-a'), false);
  assert.equal(reloaded.when('session-b'), true);
  const reducedPromptB = reloaded.promptFor('session-b');
  assert.match(reducedPromptB, /Workspace B/);
  assert.doesNotMatch(reducedPromptB, /Workspace A/);
  assert.equal(reloaded.promptFor('session-a'), '');
});

test('custom workspaces can be created, renamed, cross-joined, reloaded, and deleted', async () => {
  const storage = createStorageDomain();
  const setup = { ...TWO_WORKSPACES };
  const harness = await createHarness({ ...setup, storage });

  let state = await getState(harness.routes);
  assert.equal(state.rooms.length, 2);
  assert.ok(state.rooms.every(room => room.kind === 'workspace'));

  let result = await createRoom(harness.routes, '  Cross   Team  ');
  assert.equal(result.status, 200);
  const roomId = result.payload.roomId;
  assert.match(roomId, /^room-/);
  assert.equal(result.payload.state.rooms.length, 3);
  assert.equal(result.payload.state.rooms[2].id, roomId);
  let custom = roomOf(result.payload.state, roomId);
  assert.equal(custom.kind, 'custom');
  assert.equal(custom.title, 'Cross Team');
  assert.equal(custom.active, false);
  const createdRecord = storage.records.get(roomId);
  assert.equal(createdRecord.custom, true);
  assert.equal(createdRecord.title, 'Cross Team');
  assert.ok(createdRecord.createdAt > 0);
  assert.deepEqual(createdRecord.sessionIds, []);

  result = await createRoom(harness.routes, '   ');
  assert.equal(result.status, 400);
  result = await createRoom(harness.routes, 'x'.repeat(121));
  assert.equal(result.status, 400);

  result = await select(harness.routes, roomId, 'session-a', true);
  assert.equal(result.status, 200);
  result = await select(harness.routes, roomId, 'session-c', true);
  assert.equal(result.status, 200);
  state = result.payload.state;
  custom = roomOf(state, roomId);
  assert.deepEqual(custom.memberIds, ['session-a', 'session-c']);
  assert.equal(custom.active, true);
  assert.equal(harness.when('session-a'), true);
  assert.match(harness.promptFor('session-a'), /Cross Team/);

  const sent = await runTool(harness, 'session-a', {
    action: 'send', to: 'Gamma', message: 'Join the cross-room review.',
  });
  assert.equal(sent.ok, true);
  assert.equal(harness.followups.get('session-c').length, 1);
  const crossText = harness.followups.get('session-c')[0].content[0].text;
  assert.match(crossText, /in room "Cross Team"/);
  assert.match(crossText, new RegExp(roomId));

  result = await renameRoom(harness.routes, roomId, 'Review Room');
  assert.equal(result.status, 200);
  custom = roomOf(result.payload.state, roomId);
  assert.equal(custom.title, 'Review Room');
  assert.equal(custom.messages.length, 1);
  assert.equal(storage.records.get(roomId).title, 'Review Room');
  assert.equal(storage.records.get(roomId).custom, true);
  assert.ok(storage.records.get(roomId).createdAt > 0);
  assert.match(harness.promptFor('session-a'), /Review Room/);

  result = await renameRoom(harness.routes, 'workspace-a', 'Renamed DSH Workspace');
  assert.equal(result.status, 200);
  assert.equal(harness.workspace('workspace-a').title, 'Renamed DSH Workspace');
  assert.equal(roomOf(result.payload.state, 'workspace-a').title, 'Renamed DSH Workspace');
  assert.equal(roomOf(result.payload.state, 'workspace-a').path, 'C:\\work\\a');

  result = await renameRoom(harness.routes, roomId, '   ');
  assert.equal(result.status, 400);
  result = await renameRoom(harness.routes, 'workspace-unknown', 'Nope');
  assert.equal(result.status, 404);

  const reloaded = await createHarness({ ...setup, storage });
  state = await getState(reloaded.routes);
  const reloadedCustom = roomOf(state, roomId);
  assert.ok(reloadedCustom !== undefined);
  assert.equal(reloadedCustom.kind, 'custom');
  assert.equal(reloadedCustom.title, 'Review Room');
  assert.deepEqual(reloadedCustom.memberIds, ['session-a', 'session-c']);
  assert.equal(reloadedCustom.active, true);
  assert.equal(reloadedCustom.messages.length, 1);
  assert.equal(reloaded.when('session-a'), true);

  result = await deleteRoom(reloaded.routes, roomId);
  assert.equal(result.status, 200);
  assert.equal(roomOf(result.payload.state, roomId), undefined);
  assert.equal(storage.records.has(roomId), false);
  assert.equal(reloaded.when('session-a'), false);
  assert.equal(reloaded.promptFor('session-a'), '');

  result = await deleteRoom(reloaded.routes, 'workspace-a');
  assert.equal(result.status, 409);
  assert.match(result.payload.error, /cannot be deleted/);

  result = await deleteRoom(reloaded.routes, 'room-missing');
  assert.equal(result.status, 404);

  result = await renameRoom(reloaded.routes, roomId, 'After delete');
  assert.equal(result.status, 404);
});

test('selection respects per-room limits and hides blank, archived, and subagent rows', async () => {
  const harness = await createHarness({
    sessionDefs: [
      { id: 'session-a', title: 'Alpha' },
      { id: 'session-b', title: 'Beta' },
      { id: 'session-c', title: 'Gamma' },
      { id: 'session-blank', title: 'Blank', blank: true },
      { id: 'session-archived', title: 'Old' },
      { id: 'session-child', title: 'Child', origin: 'subagent' },
    ],
    archived: ['session-archived'],
    config: { maxParticipants: 2 },
  });

  let state = await getState(harness.routes);
  assert.deepEqual(state.sessions.map(session => session.id), ['session-a', 'session-b', 'session-c']);
  assert.deepEqual(state.archivedSessionIds, ['session-archived']);
  assert.deepEqual(roomOf(state, 'workspace-a').memberIds, []);

  let result = await select(harness.routes, 'workspace-a', 'session-a', true);
  assert.equal(result.status, 200);
  result = await select(harness.routes, 'workspace-a', 'session-b', true);
  assert.equal(result.status, 200);
  assert.equal(result.payload.state.rooms[0].active, true);

  result = await select(harness.routes, 'workspace-a', 'session-c', true);
  assert.equal(result.status, 409);
  assert.match(result.payload.error, /at most 2 sessions/);

  result = await select(harness.routes, 'workspace-a', 'session-archived', true);
  assert.equal(result.status, 409);
  assert.match(result.payload.error, /Archived sessions cannot join/);

  result = await select(harness.routes, 'workspace-a', 'session-blank', true);
  assert.equal(result.status, 400);
  result = await select(harness.routes, 'workspace-a', 'session-child', true);
  assert.equal(result.status, 400);
  result = await select(harness.routes, 'workspace-a', 'session-unknown', true);
  assert.equal(result.status, 400);
  result = await select(harness.routes, 'workspace-unknown', 'session-a', true);
  assert.equal(result.status, 404);

  result = await select(harness.routes, 'workspace-a', 'session-a', false);
  assert.equal(result.status, 200);
  result = await select(harness.routes, 'workspace-a', 'session-c', true);
  assert.equal(result.status, 200);
  state = result.payload.state;
  assert.deepEqual(roomOf(state, 'workspace-a').memberIds, ['session-b', 'session-c']);

  // Each room owns its own participant budget; a session can appear in both.
  result = await createRoom(harness.routes, 'Second Room');
  const secondRoomId = result.payload.roomId;
  result = await select(harness.routes, secondRoomId, 'session-b', true);
  assert.equal(result.status, 200);
  result = await select(harness.routes, secondRoomId, 'session-a', true);
  assert.equal(result.status, 200);
  state = result.payload.state;
  assert.deepEqual(roomOf(state, 'workspace-a').memberIds, ['session-b', 'session-c']);
  assert.deepEqual(roomOf(state, secondRoomId).memberIds, ['session-b', 'session-a']);
  assert.equal(harness.when('session-b'), true);
  assert.match(harness.promptFor('session-b'), /Second Room/);
});

test('pausing keeps membership while disabling tools, prompts, and group delivery', async () => {
  const storage = createStorageDomain();
  const harness = await createHarness({ storage, config: { maxParticipants: 2 } });
  await select(harness.routes, 'workspace-a', 'session-a', true);
  await select(harness.routes, 'workspace-a', 'session-b', true);
  assert.equal(harness.when('session-a'), true);
  assert.match(harness.promptFor('session-a'), /Session Hub/);

  let result = await callRoute(harness.routes, '/api/session-hub/pause', {
    method: 'POST',
    body: { roomId: 'workspace-a', paused: true },
  });
  assert.equal(result.status, 200);
  assert.equal(result.payload.state.rooms[0].paused, true);
  assert.equal(result.payload.state.rooms[0].active, false);
  assert.equal(result.payload.state.rooms[0].selectedCount, 2);
  assert.equal(harness.when('session-a'), false);
  assert.equal(harness.promptFor('session-a'), '');

  await assert.rejects(
    runTool(harness, 'session-a', { action: 'list' }),
    /not in an active Session Hub/,
  );
  result = await callRoute(harness.routes, '/api/session-hub/say', {
    method: 'POST',
    body: { roomId: 'workspace-a', text: 'Hello while paused.' },
  });
  assert.equal(result.status, 409);
  assert.match(result.payload.error, /paused/);
  assert.equal(harness.followups.get('session-b').length, 0);

  // A paused room still counts its members for the participant limit.
  result = await select(harness.routes, 'workspace-a', 'session-c', true);
  assert.equal(result.status, 409);
  assert.match(result.payload.error, /at most 2 sessions/);

  const stored = storage.records.get('workspace-a');
  assert.deepEqual(stored.sessionIds, ['session-a', 'session-b']);
  assert.equal(stored.paused, true);
  assert.equal(stored.custom, false);

  result = await callRoute(harness.routes, '/api/session-hub/pause', {
    method: 'POST',
    body: { roomId: 'workspace-a', paused: false },
  });
  assert.equal(result.status, 200);
  assert.equal(result.payload.state.rooms[0].active, true);
  assert.equal(harness.when('session-a'), true);
  assert.match(harness.promptFor('session-a'), /Session Hub/);

  result = await callRoute(harness.routes, '/api/session-hub/pause', {
    method: 'POST',
    body: { roomId: 'workspace-a', paused: 'no' },
  });
  assert.equal(result.status, 400);
  result = await callRoute(harness.routes, '/api/session-hub/pause', {
    method: 'POST',
    body: { roomId: 'workspace-unknown', paused: true },
  });
  assert.equal(result.status, 404);
});

test('a user group message reaches room members and the store falls back to memory', async () => {
  const storage = createStorageDomain();
  const harness = await createHarness({ storage, config: { maxParticipants: 6 } });
  await select(harness.routes, 'workspace-a', 'session-a', true);
  await select(harness.routes, 'workspace-a', 'session-b', true);

  let result = await callRoute(harness.routes, '/api/session-hub/say', {
    method: 'POST',
    body: { roomId: 'workspace-a', text: 'Please compare notes.' },
  });
  assert.equal(result.status, 200);
  assert.equal(result.payload.delivered, 2);
  assert.deepEqual(result.payload.failed, []);
  for (const id of ['session-a', 'session-b']) {
    assert.equal(harness.followups.get(id).length, 1);
    assert.equal(harness.followups.get(id)[0].source.kind, 'user');
    assert.match(harness.followups.get(id)[0].content[0].text, /The user sent this group message/);
    assert.match(harness.followups.get(id)[0].content[0].text, /Session Hub room "Workspace A" \(id: workspace-a\)/);
    assert.match(harness.followups.get(id)[0].content[0].text, /Please compare notes\./);
  }
  assert.equal(result.payload.state.rooms[0].messages[0].kind, 'user');
  assert.equal(result.payload.state.rooms[0].messages[0].fromTitle, null);
  assert.deepEqual(result.payload.state.rooms[0].messages[0].toTitles, ['Alpha', 'Beta']);

  result = await callRoute(harness.routes, '/api/session-hub/say', {
    method: 'POST',
    body: { roomId: 'workspace-a', text: '   ' },
  });
  assert.equal(result.status, 400);

  const memoryOnly = await createHarness({
    storage: createStorageDomain({ openError: new Error('backend off') }),
  });
  const state = await getState(memoryOnly.routes);
  assert.equal(state.persistent, false);
  assert.match(state.storageWarning, /Persistent storage is unavailable/);
  assert.equal(state.rooms[0].active, false);
  const selected = await select(memoryOnly.routes, 'workspace-a', 'session-a', true);
  assert.equal(selected.status, 200);
  const selectedB = await select(memoryOnly.routes, 'workspace-a', 'session-b', true);
  assert.equal(selectedB.status, 200);
  assert.equal(selectedB.payload.state.rooms[0].active, true);
  assert.equal(memoryOnly.when('session-a'), true);
});

test('broadcast reaches every peer in a room and the outbound guard bounds message bursts', async () => {
  const harness = await createHarness({
    config: { maxParticipants: 5, maxSendsPerMinute: 1, maxSendsPerSessionPerMinute: 1 },
  });
  for (const id of ['session-a', 'session-b', 'session-c']) {
    const result = await select(harness.routes, 'workspace-a', id, true);
    assert.equal(result.status, 200);
  }

  const broadcast = await runTool(harness, 'session-a', { action: 'broadcast', message: 'Status check.' });
  assert.equal(broadcast.ok, true);
  assert.match(broadcast.message, /delivered asynchronously to 2 of 2 peers/);
  assert.match(broadcast.message, /Workspace A/);
  assert.equal(harness.followups.get('session-a').length, 0);
  for (const id of ['session-b', 'session-c']) {
    assert.equal(harness.followups.get(id).length, 1);
    assert.equal(harness.followups.get(id)[0].source.kind, 'session-hub');
    assert.match(harness.followups.get(id)[0].content[0].text, /Broadcast from session "Alpha"/);
    assert.match(harness.followups.get(id)[0].content[0].text, /in room "Workspace A"/);
  }

  let state = await getState(harness.routes);
  assert.equal(state.rooms[0].messages.length, 1);
  assert.equal(state.rooms[0].messages[0].kind, 'broadcast');
  assert.deepEqual(state.rooms[0].messages[0].toTitles, ['Beta', 'Gamma']);
  assert.equal(state.rooms[0].messages[0].status, 'delivered');

  await assert.rejects(
    runTool(harness, 'session-a', { action: 'send', to: 'Beta', message: 'One more.' }),
    /rate limit reached/,
  );
  await assert.rejects(
    runTool(harness, 'session-b', { action: 'send', to: 'Alpha', message: 'Reply.' }),
    /rate limit reached/,
  );
  assert.equal(harness.followups.get('session-b').length, 1);
});

test('client bundle has matching dictionaries, theme-only CSS tokens, and no feature-package imports', () => {
  const source = fs.readFileSync(path.join(root, 'client.js'), 'utf8');
  let loaded;
  vm.runInNewContext(source, {
    window: { __ModuleLoader__: { load(definition) { loaded = definition; } } },
    console,
  });
  assert.equal(loaded.id, '@local/dsh-session-hub');
  const factory = loaded.factory;
  const ReactStub = {
    createElement() { return null; },
    Fragment: 'Fragment',
    useEffect() {},
    useRef() {},
    useState() {},
    useSyncExternalStore() {},
  };
  const plugin = factory((id) => {
    if (id === 'react') return ReactStub;
    throw new Error(`unexpected runtime import: ${id}`);
  });
  assert.deepEqual([...plugin.inject], ['slots', 'locale']);
  assert.equal(typeof plugin.apply, 'function');

  const requirements = [...source.matchAll(/require\('([^']+)'\)/g)].map(match => match[1]);
  assert.deepEqual([...new Set(requirements)], ['react']);

  const zhStart = source.indexOf('    const zh = {');
  const enStart = source.indexOf('    const en = {');
  const cssStart = source.indexOf('    const CSS = `');
  assert.ok(zhStart >= 0 && enStart > zhStart && cssStart > enStart);
  const keysOf = (text) => [...text.matchAll(/'([a-z][A-Za-z0-9]*(?:\.[A-Za-z0-9]+)*)':/g)].map(match => match[1]).sort();
  const zhKeys = keysOf(source.slice(zhStart, enStart));
  const enKeys = keysOf(source.slice(enStart, cssStart));
  assert.deepEqual(zhKeys, enKeys);

  const code = source.slice(source.indexOf('    function isRecord'), source.indexOf('    return {\n      inject: ['));
  const usedLiteralKeys = new Set([...code.matchAll(/\bt\('([^']+)'/g)].map(match => match[1]));
  for (const key of usedLiteralKeys) assert.ok(zhKeys.includes(key), `missing zh key: ${key}`);
  for (const key of ['status.running', 'status.idle', 'status.cold']) assert.ok(zhKeys.includes(key), `missing dynamic key: ${key}`);

  const css = source.slice(cssStart, source.indexOf('`;\n\n    function isRecord'));
  const customProperties = [...css.matchAll(/--dsw-[a-z0-9-]+/g)].map(match => match[0]);
  const allowed = new Set([
    '--dsw-alias-bg-base', '--dsw-alias-bg-layer-1', '--dsw-alias-bg-layer-2', '--dsw-alias-bg-overlay',
    '--dsw-alias-border-l1', '--dsw-alias-border-l2', '--dsw-alias-brand-primary',
    '--dsw-alias-label-primary', '--dsw-alias-label-secondary',
    '--dsw-alias-state-error-primary', '--dsw-alias-state-idle-primary',
    '--dsw-alias-state-success-primary', '--dsw-alias-state-warn-primary',
  ]);
  for (const property of customProperties) assert.ok(allowed.has(property), `unexpected theme token: ${property}`);
  assert.doesNotMatch(css, /#[0-9a-f]{3,8}\b|rgba?\(|hsla?\(/i);
});

test('client apply wires the room API, entry points, and session menu', async () => {
  const source = fs.readFileSync(path.join(root, 'client.js'), 'utf8');
  const registrations = { locales: [], slots: [], menus: [] };
  let loaded;
  const fetchCalls = [];
  const makeState = () => ({
    maxParticipants: 2,
    maxMessageChars: 100,
    persistent: true,
    archivedSessionIds: ['session-archived'],
    sessions: [
      { id: 'session-a', title: 'Alpha', workspaceId: 'workspace-a', workspaceTitle: 'Workspace A', live: true, running: false },
      { id: 'session-b', title: 'Beta', workspaceId: 'workspace-a', workspaceTitle: 'Workspace A', live: false, running: false },
      { id: 'session-c', title: 'Gamma', workspaceId: 'workspace-b', workspaceTitle: 'Workspace B', live: false, running: false },
    ],
    rooms: [
      {
        id: 'workspace-a', kind: 'workspace', title: 'Workspace A', path: 'C:\\work\\a', paused: false,
        memberIds: ['session-a', 'session-archived'], selectedCount: 2, active: true, messages: [],
      },
      {
        id: 'room-custom', kind: 'custom', title: 'Review Room', path: '', paused: false,
        memberIds: ['session-a', 'session-c'], selectedCount: 2, active: true, messages: [],
      },
    ],
  });
  const vmContext = {
    console,
    AbortController,
    URL,
    window: {
      __ModuleLoader__: { load(definition) { loaded = definition; } },
      innerWidth: 1200,
      innerHeight: 800,
      setInterval() { return 1; },
      clearInterval() {},
      addEventListener() {},
      removeEventListener() {},
    },
    document: { baseURI: 'http://localhost/', visibilityState: 'visible' },
    fetch: async (url, init) => {
      fetchCalls.push({ url, method: init?.method || 'GET' });
      const isCreate = String(url).endsWith('/room-create');
      return {
        ok: true,
        status: 200,
        async text() {
          return JSON.stringify({
            state: makeState(),
            ...(isCreate ? { roomId: 'room-new' } : {}),
          });
        },
      };
    },
  };
  vm.runInNewContext(source, vmContext);

  const ReactStub = {
    createElement() { return null; },
    Fragment: 'Fragment',
    useEffect() {},
    useRef() {},
    useState() {},
    useSyncExternalStore() {},
  };
  const plugin = loaded.factory((id) => {
    if (id === 'react') return ReactStub;
    throw new Error(`unexpected runtime import: ${id}`);
  });

  const locale = {
    register(ns, dicts) { registrations.locales.push({ ns, dicts }); return () => {}; },
    bind(ns) { return key => `${ns}:${key}`; },
    getSnapshot() { return { active: 'zh', locales: [], revision: 1 }; },
    subscribe() { return () => {}; },
  };
  const slots = {
    inject(_name, callback) {
      const disposer = callback();
      assert.ok(disposer === undefined || typeof disposer === 'function');
    },
    register(options, component) {
      registrations.slots.push({ options, component });
      return () => {};
    },
  };
  const contextMenus = {
    register(contribution) {
      registrations.menus.push(contribution);
      return () => {};
    },
  };
  const ctx = {
    locale,
    slots,
    contextMenus,
    effect(fn) {
      const disposer = fn();
      assert.ok(disposer === undefined || typeof disposer === 'function');
      return disposer;
    },
    inject(services, callback) {
      if (services.includes('contextMenus')) callback(ctx);
    },
  };

  plugin.apply(ctx);
  await new Promise(resolve => setTimeout(resolve, 20));

  assert.equal(registrations.locales.length, 1);
  assert.equal(registrations.locales[0].ns, 'dsh-session-hub');
  assert.equal(typeof registrations.locales[0].dicts.zh['panel.title'], 'string');
  assert.equal(typeof registrations.locales[0].dicts.en['panel.title'], 'string');

  const slotByName = name => registrations.slots.find(entry => entry.options.name === name);
  const rowAction = slotByName('sidebar.workspaces.session.row.action');
  const trailing = slotByName('sidebar.session.row.trailing');
  const overlay = slotByName('shell.overlay');
  const icon = slotByName('contextMenu.icon');
  assert.equal(rowAction.options.id, 'session-hub-open');
  assert.equal(trailing.options.id, 'session-hub-badge');
  assert.equal(overlay.options.id, 'session-hub-panel');
  assert.equal(icon.options.key, 'session-hub');

  const rowFace = rowAction.options.inject();
  const overlayFace = overlay.options.inject();
  assert.ok(rowFace.store.getSnapshot());
  assert.equal(typeof rowFace.openPanel, 'function');
  assert.equal(typeof rowFace.closePanel, 'function');
  for (const name of ['select', 'pause', 'say', 'createRoom', 'renameRoom', 'deleteRoom', 'closePanel', 'refresh']) {
    assert.equal(typeof overlayFace[name], 'function', `missing overlay action: ${name}`);
  }

  assert.equal(fetchCalls.length >= 1, true);
  assert.equal(fetchCalls[0].method, 'GET');
  assert.match(String(fetchCalls[0].url), /api\/session-hub\/state$/);
  const storeSnapshot = rowFace.store.getSnapshot();
  assert.equal(storeSnapshot.error, null);
  assert.equal(storeSnapshot.data.rooms.length, 2);
  assert.equal(storeSnapshot.data.sessions.length, 3);
  assert.deepEqual(Array.from(storeSnapshot.data.archivedSessionIds), ['session-archived']);
  assert.deepEqual(Array.from(storeSnapshot.data.rooms[0].memberIds), ['session-a']);
  assert.equal(storeSnapshot.data.rooms[0].active, false);
  assert.equal(storeSnapshot.data.rooms[1].kind, 'custom');
  assert.equal(storeSnapshot.data.rooms[1].active, true);

  assert.equal(await overlayFace.createRoom('Fresh Room'), 'room-new');
  assert.ok(fetchCalls.some(call => String(call.url).endsWith('/api/session-hub/room-create') && call.method === 'POST'));
  assert.equal(await overlayFace.renameRoom('room-custom', 'Renamed Room'), true);
  assert.ok(fetchCalls.some(call => String(call.url).endsWith('/api/session-hub/room-rename') && call.method === 'POST'));
  assert.equal(await overlayFace.deleteRoom('room-custom'), true);
  assert.ok(fetchCalls.some(call => String(call.url).endsWith('/api/session-hub/room-delete') && call.method === 'POST'));

  assert.equal(registrations.menus.length, 1);
  const menu = registrations.menus[0];
  assert.equal(menu.id, 'session.session-hub');
  assert.equal(menu.target, 'session');
  const observed = menu.observe({ sessionId: 'session-a', displayTitle: 'Alpha' });
  assert.equal(observed.length, 2);
  assert.equal(typeof observed[1].getSnapshot, 'function');
  const actions = menu.resolve({ sessionId: 'session-a', displayTitle: 'Alpha' }, new AbortController().signal);
  assert.equal(actions.length, 1);
  assert.equal(actions[0].id, 'session-hub.open');
  assert.equal(actions[0].label, 'dsh-session-hub:menu.open');
  assert.equal(actions[0].icon.key, 'session-hub');
  assert.equal(menu.resolve({ sessionId: 'session-archived', displayTitle: 'Old' }, new AbortController().signal).length, 0);
});

test('received peer messages beyond the context limit are removed from the model surface without summaries', async () => {
  const harness = await createHarness();
  const session = createFakeSession();
  for (let index = 1; index <= 5; index += 1) {
    session.append('user/message', userMessage(`peer ${index}`, 'session-hub'), { surfaceOp: 'append' });
  }
  session.append('user/message', userMessage('human group message', 'user'), { surfaceOp: 'append' });
  session.append('user/message', userMessage('other agent message', 'agent-message'), { surfaceOp: 'append' });

  const { decision, beforeNextPeerCount } = await runPreStep(harness, session, []);
  assert.equal(decision.kind, 'enter');
  assert.equal(beforeNextPeerCount, 3);
  assert.deepEqual(
    receivedPeerMessagesOnSurface(session).map(entry => entry.event.data.content[0].text),
    ['peer 3', 'peer 4', 'peer 5'],
  );

  const visibleTexts = session.surface.nodes
    .map(seq => session.eventAt(seq))
    .filter(event => event?.type === 'user/message')
    .map(event => event.data.content[0].text);
  assert.ok(visibleTexts.includes('human group message'));
  assert.ok(visibleTexts.includes('other agent message'));
  assert.equal(visibleTexts.includes('peer 1'), false);
  assert.equal(visibleTexts.includes('peer 2'), false);

  const replacements = [...session.events.values()].filter(event => event.type === 'developer/message');
  assert.equal(replacements.length, 2);
  for (const replacement of replacements) {
    assert.deepEqual(replacement.data.message.content, []);
    assert.equal(replacement.data.message.role, 'developer');
    assert.equal(replacement.data.message.source.kind, 'tool-registry');
    assert.equal(replacement.data.turn, 7);
    assert.equal(replacement.data.step, 2);
  }

  // The durable log is append-only: the original text is still recorded.
  assert.ok([...session.events.values()].some(event => event.type === 'user/message'
    && event.data.content[0].text === 'peer 1'));
  // Removal never fabricates a summary or another compaction record.
  assert.equal([...session.events.values()].some(event => event.type.startsWith('compaction/')), false);
});

test('the peer context limit reserves room for incoming peers and trims an oversized incoming batch', async () => {
  const harness = await createHarness();
  const session = createFakeSession();
  for (let index = 1; index <= 3; index += 1) {
    session.append('user/message', userMessage(`old ${index}`, 'session-hub'), { surfaceOp: 'append' });
  }
  const incoming = [
    userMessage('new 1', 'session-hub'),
    userMessage('human note', 'user'),
    userMessage('new 2', 'session-hub'),
  ];
  const first = await runPreStep(harness, session, incoming);
  assert.equal(first.beforeNextPeerCount, 1, 'one old peer message should remain for the two incoming peers');
  assert.equal(first.decision.kind, 'enter');
  assert.deepEqual(
    first.decision.messages.map(message => message.content[0].text),
    ['new 1', 'human note', 'new 2'],
  );

  const burstHarness = await createHarness();
  const burstSession = createFakeSession();
  for (let index = 1; index <= 3; index += 1) {
    burstSession.append('user/message', userMessage(`burst old ${index}`, 'session-hub'), { surfaceOp: 'append' });
  }
  const burstIncoming = [
    userMessage('burst 1', 'session-hub'),
    userMessage('burst 2', 'session-hub'),
    userMessage('burst 3', 'session-hub'),
    userMessage('burst 4', 'session-hub'),
    userMessage('keep this note', 'user'),
  ];
  const burst = await runPreStep(burstHarness, burstSession, burstIncoming);
  assert.equal(burst.beforeNextPeerCount, 0, 'the burst leaves no room for prior peer messages');
  assert.equal(burst.decision.kind, 'enter');
  assert.deepEqual(
    burst.decision.messages.filter(isReceivedPeerMessage).map(message => message.content[0].text),
    ['burst 2', 'burst 3', 'burst 4'],
  );
  assert.ok(burst.decision.messages.some(message => message.content[0].text === 'keep this note'));
});

test('manifest declares the bundle, client half, localized display metadata, and a small icon', () => {
  const manifest = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
  assert.equal(manifest.name, '@local/dsh-session-hub');
  assert.equal(manifest.homepage, 'https://jiemoai.work/');
  assert.equal(manifest.author, '芥末实验室');
  assert.match(manifest.description, /Official site: https:\/\/jiemoai\.work\/ \(Jiemo Lab\)/);
  assert.match(manifest.description, /multiple renameable workspaces/);
  assert.equal(manifest.dsh.bundle.patch, './cordis.patch.yml');
  assert.equal(manifest.dsh.client.platform, 'web');
  assert.equal(manifest.exports['.'], './index.js');
  assert.equal(manifest.exports['./client'], './client.js');
  assert.equal(manifest.exports['./icon'], './icon.png');
  assert.ok(manifest.files.includes('peer-context.js'));
  for (const file of ['index.js', 'peer-context.js', 'client.js', 'cordis.patch.yml', 'README.md', 'icon.png']) {
    assert.ok(fs.existsSync(path.join(root, file)), `missing ${file}`);
  }
  assert.ok(fs.statSync(path.join(root, 'icon.png')).size < 256 * 1024);
  const readme = fs.readFileSync(path.join(root, 'README.md'), 'utf8');
  assert.match(readme, /官网：https:\/\/jiemoai\.work\/ — 芥末实验室出品/);
  assert.match(readme, /交叉加入/);
  assert.match(readme, /工作区改名/);
  for (const locale of ['en', 'zh']) {
    const metadata = JSON.parse(fs.readFileSync(path.join(root, 'locale', `${locale}.json`), 'utf8'));
    assert.equal(typeof metadata.meta.title, 'string');
    assert.ok(metadata.meta.title.length > 0);
    assert.equal(typeof metadata.meta.description, 'string');
    assert.ok(metadata.meta.description.length > 40);
    assert.equal(metadata.meta.detail, undefined);
    assert.match(metadata.meta.description, /jiemoai\.work/);
    if (locale === 'zh') {
      assert.ok(metadata.meta.description.startsWith('官网：https://jiemoai.work/，由芥末实验室出品：'));
    } else {
      assert.ok(metadata.meta.description.startsWith('Official site: https://jiemoai.work/ (Jiemo Lab)'));
    }
  }
});
