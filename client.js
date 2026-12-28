window.__ModuleLoader__.load({
  id: '@local/dsh-session-hub',
  factory(require) {
    const React = require('react');
    const h = React.createElement;
    const { useEffect, useRef, useState, useSyncExternalStore } = React;

    const NS = 'dsh-session-hub';
    const ROUTE_STATE = 'api/session-hub/state';
    const ROUTE_SELECT = 'api/session-hub/select';
    const ROUTE_PAUSE = 'api/session-hub/pause';
    const ROUTE_SAY = 'api/session-hub/say';
    const ROUTE_ROOM_CREATE = 'api/session-hub/room-create';
    const ROUTE_ROOM_RENAME = 'api/session-hub/room-rename';
    const ROUTE_ROOM_DELETE = 'api/session-hub/room-delete';
    const POLL_MS = 5000;
    const BACKGROUND_POLL_MS = 60000;

    const zh = {
      'row.open': '会话互通',
      'row.openNamed': '打开「{name}」的会话互通',
      'menu.open': '会话互通…',
      'badge': '已加入会话互通',
      'panel.title': '会话互通',
      'panel.close': '关闭',
      'panel.loading': '正在读取工作区…',
      'panel.retry': '重试',
      'panel.loadError': '读取失败：{message}',
      'panel.unknownError': '未知错误',
      'panel.refreshFailed': '刷新失败：{message}',
      'panel.empty': '还没有可用的工作区。',
      'panel.help': '展开工作区后可查看并添加成员；同一会话可以同时加入多个工作区。至少两个会话才会开启互通，成员会获得 session_hub 工具；收到消息的会话会被唤醒，可能消耗 Token。每个工作区最多 {max} 个会话。',
      'error.network': '网络请求失败：{detail}',
      'error.http': '请求失败（HTTP {status}）。',
      'error.emptyResponse': '会话互通没有返回数据。',
      'error.invalidState': '会话互通返回了无法识别的数据。',
      'storage.warning': '当前选择无法持久化，重启 DSH 后可能丢失。',
      'action.error': '操作失败：{message}',
      'room.create': '新建工作区',
      'room.createPlaceholder': '工作区名称',
      'room.createAria': '新工作区名称',
      'room.createSubmit': '创建',
      'room.cancel': '取消',
      'room.untitled': '未命名工作区',
      'room.kind.workspace': '工作区',
      'room.kind.custom': '自定义',
      'room.rename': '改名',
      'room.renameAria': '重命名工作区「{title}」',
      'room.save': '保存',
      'room.renameHintWorkspace': '改名会同时更新 DSH 侧边栏中的工作区名称。',
      'room.delete': '删除',
      'room.deleteAria': '删除工作区「{title}」',
      'room.confirmDelete': '确认删除',
      'room.deleteConfirm': '删除工作区「{title}」？成员和最近消息记录也会一并移除。',
      'room.members': '已加入会话（{n}）',
      'room.available': '可添加会话（{n}）',
      'room.noMembers': '还没有会话加入。',
      'room.noAvailable': '没有其他可添加的会话。',
      'room.add': '添加会话',
      'room.hideAdd': '收起添加',
      'group.activeCount': '已开启 · {n}/{max}',
      'group.pausedCount': '已暂停 · {n}/{max}',
      'group.needMoreCount': '再选 {n} 个 · {selected}/{max}',
      'group.pause': '暂停',
      'group.resume': '启用',
      'group.pauseAria': '暂停「{name}」的会话互通',
      'group.resumeAria': '启用「{name}」的会话互通',
      'group.pausedNote': '互通已暂停，选择会保留；成员暂时没有 session_hub 工具，也不会收到互通消息。',
      'group.limitReached': '每个工作区最多选择 {max} 个会话',
      'group.limitNotice': '已达到上限：已选 {n}/{max} 个会话。',
      'session.untitled': '未命名会话',
      'session.selectAria': '选择会话「{name}」（{workspace}，{status}）',
      'status.running': '运行中',
      'status.idle': '空闲',
      'status.cold': '待唤醒',
      'history.title': '最近消息',
      'history.you': '你',
      'history.failedCount': '{n} 个未送达',
      'compose.note': '发送会唤醒这些会话，可能消耗 Token。',
      'compose.placeholder': '给成员发一条群消息，让它们开始协作…',
      'compose.send': '发送给 {n} 个会话',
      'compose.sending': '发送中…',
      'compose.sent': '已发送给 {n} 个会话。',
      'compose.partial': '已发送给 {n} 个会话，未送达：{names}。草稿已保留；再次发送会重新发给已送达的会话。',
      'compose.failedAll': '发送失败，未送达：{names}。草稿已保留。',
      'compose.failed': '发送失败：{message}',
    };

    const en = {
      'row.open': 'Session Hub',
      'row.openNamed': 'Open Session Hub for "{name}"',
      'menu.open': 'Session Hub…',
      'badge': 'In Session Hub',
      'panel.title': 'Session Hub',
      'panel.close': 'Close',
      'panel.loading': 'Reading workspaces…',
      'panel.retry': 'Retry',
      'panel.loadError': 'Could not load: {message}',
      'panel.unknownError': 'Unknown error',
      'panel.refreshFailed': 'Refresh failed: {message}',
      'panel.empty': 'No workspaces are available yet.',
      'panel.help': 'Expand a workspace to view and add members; one session can join several workspaces at once. A workspace turns on with at least two sessions, whose members get the session_hub tool; incoming messages wake recipients and may consume tokens. Up to {max} sessions per workspace.',
      'error.network': 'Network request failed: {detail}',
      'error.http': 'Request failed (HTTP {status}).',
      'error.emptyResponse': 'Session Hub returned an empty response.',
      'error.invalidState': 'Session Hub returned unrecognized data.',
      'storage.warning': 'Selections cannot be persisted right now and may be lost after DSH restarts.',
      'action.error': 'Action failed: {message}',
      'room.create': 'New workspace',
      'room.createPlaceholder': 'Workspace name',
      'room.createAria': 'New workspace name',
      'room.createSubmit': 'Create',
      'room.cancel': 'Cancel',
      'room.untitled': 'Untitled workspace',
      'room.kind.workspace': 'Workspace',
      'room.kind.custom': 'Custom',
      'room.rename': 'Rename',
      'room.renameAria': 'Rename workspace "{title}"',
      'room.save': 'Save',
      'room.renameHintWorkspace': 'Renaming also updates the workspace name in the DSH sidebar.',
      'room.delete': 'Delete',
      'room.deleteAria': 'Delete workspace "{title}"',
      'room.confirmDelete': 'Confirm delete',
      'room.deleteConfirm': 'Delete workspace "{title}"? Its members and recent message history will also be removed.',
      'room.members': 'Joined sessions ({n})',
      'room.available': 'Available sessions ({n})',
      'room.noMembers': 'No sessions have joined yet.',
      'room.noAvailable': 'There are no other sessions to add.',
      'room.add': 'Add sessions',
      'room.hideAdd': 'Hide available',
      'group.activeCount': 'Active · {n}/{max}',
      'group.pausedCount': 'Paused · {n}/{max}',
      'group.needMoreCount': 'Select {n} more · {selected}/{max}',
      'group.pause': 'Pause',
      'group.resume': 'Resume',
      'group.pauseAria': 'Pause Session Hub for "{name}"',
      'group.resumeAria': 'Resume Session Hub for "{name}"',
      'group.pausedNote': 'The hub is paused. Selections are kept, but members have no session_hub tool and receive no hub messages.',
      'group.limitReached': 'A workspace can select at most {max} sessions',
      'group.limitNotice': 'Limit reached: {n}/{max} sessions selected.',
      'session.untitled': 'Untitled session',
      'session.selectAria': 'Select session "{name}" ({workspace}, {status})',
      'status.running': 'Running',
      'status.idle': 'Idle',
      'status.cold': 'Asleep',
      'history.title': 'Recent messages',
      'history.you': 'You',
      'history.failedCount': '{n} not delivered',
      'compose.note': 'Sending wakes these sessions and may consume tokens.',
      'compose.placeholder': 'Send a group message to start collaborating…',
      'compose.send': 'Send to {n} sessions',
      'compose.sending': 'Sending…',
      'compose.sent': 'Sent to {n} sessions.',
      'compose.partial': 'Sent to {n} sessions; not delivered: {names}. The draft is preserved; sending again will also reach sessions that already received it.',
      'compose.failedAll': 'Send failed; not delivered: {names}. The draft is preserved.',
      'compose.failed': 'Send failed: {message}',
    };

    const CSS = `
.dsh-sh-row-action {
  flex: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 24px;
  height: 24px;
  margin: -4px;
  padding: 0;
  border: none;
  border-radius: 6px;
  background: transparent;
  color: var(--dsw-alias-label-secondary);
  opacity: 0.86;
  cursor: pointer;
}
.dsh-sh-row-action:hover {
  color: var(--dsw-alias-label-primary);
}
.dsh-sh-row-action:focus-visible {
  outline: 2px solid var(--dsw-alias-brand-primary);
  outline-offset: -2px;
}
.dsh-sh-panel button:focus-visible,
.dsh-sh-panel textarea:focus-visible {
  outline: 2px solid var(--dsw-alias-brand-primary);
  outline-offset: 1px;
}
.dsh-sh-badge {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 14px;
  height: 16px;
  color: var(--dsw-alias-brand-primary);
}
.dsh-sh-panel {
  position: fixed;
  z-index: 70;
  display: flex;
  flex-direction: column;
  width: 400px;
  max-width: calc(100vw - 24px);
  max-height: min(74vh, 720px);
  overflow: hidden;
  box-sizing: border-box;
  border: 1px solid var(--dsw-alias-border-l2);
  border-radius: 14px;
  background: var(--dsw-alias-bg-overlay);
  color: var(--dsw-alias-label-primary);
  box-shadow: 0 12px 36px color-mix(in srgb, var(--dsw-alias-label-primary) 22%, transparent);
  outline: none;
  font-family: inherit;
}
.dsh-sh-panel * {
  box-sizing: border-box;
}
.dsh-sh-header {
  flex: none;
  display: flex;
  align-items: center;
  gap: 8px;
  min-height: 44px;
  padding: 9px 10px 9px 14px;
  border-bottom: 1px solid var(--dsw-alias-border-l1);
}
.dsh-sh-header-icon {
  flex: none;
  display: inline-flex;
  color: var(--dsw-alias-brand-primary);
}
.dsh-sh-title {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  font-size: 14px;
  font-weight: 600;
  line-height: 20px;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.dsh-sh-close {
  flex: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  padding: 0;
  border: none;
  border-radius: 999px;
  background: transparent;
  color: var(--dsw-alias-label-secondary);
  cursor: pointer;
}
.dsh-sh-close:hover {
  color: var(--dsw-alias-label-primary);
  background: color-mix(in srgb, var(--dsw-alias-brand-primary) 9%, transparent);
}
.dsh-sh-body {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 12px 14px 14px;
}
.dsh-sh-help {
  margin: 0;
  font-size: 12px;
  line-height: 18px;
  color: var(--dsw-alias-label-secondary);
}
.dsh-sh-warning,
.dsh-sh-error,
.dsh-sh-notice {
  margin: 0;
  padding: 8px 9px;
  border: 1px solid var(--dsw-alias-border-l1);
  border-radius: 10px;
  background: color-mix(in srgb, var(--dsw-alias-bg-layer-2) 70%, transparent);
  font-size: 12px;
  line-height: 17px;
  color: var(--dsw-alias-label-secondary);
  overflow-wrap: anywhere;
}
.dsh-sh-warning {
  border-color: color-mix(in srgb, var(--dsw-alias-state-warn-primary) 42%, transparent);
  background: color-mix(in srgb, var(--dsw-alias-state-warn-primary) 11%, transparent);
  color: var(--dsw-alias-state-warn-primary);
}
.dsh-sh-error {
  border-color: color-mix(in srgb, var(--dsw-alias-state-error-primary) 42%, transparent);
  background: color-mix(in srgb, var(--dsw-alias-state-error-primary) 10%, transparent);
  color: var(--dsw-alias-state-error-primary);
}
.dsh-sh-action-error {
  flex: none;
  margin: 8px 14px 0;
  border-radius: 10px;
}
.dsh-sh-warning-detail {
  display: block;
  margin-top: 3px;
  font-size: 11px;
  line-height: 16px;
  color: var(--dsw-alias-label-secondary);
  overflow-wrap: anywhere;
}
.dsh-sh-error-row {
  display: flex;
  align-items: center;
  gap: 8px;
}
.dsh-sh-error-row > :first-child {
  flex: 1;
  min-width: 0;
}
.dsh-sh-button {
  flex: none;
  height: 28px;
  padding: 0 10px;
  border: 1px solid var(--dsw-alias-border-l2);
  border-radius: 8px;
  background: transparent;
  color: var(--dsw-alias-label-primary);
  font: inherit;
  font-size: 12px;
  cursor: pointer;
}
.dsh-sh-button:hover:not(:disabled) {
  background: color-mix(in srgb, var(--dsw-alias-brand-primary) 9%, transparent);
}
.dsh-sh-button:disabled {
  opacity: 0.5;
  cursor: default;
}
.dsh-sh-new {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  align-self: flex-start;
}
.dsh-sh-loading,
.dsh-sh-empty {
  margin: 0;
  padding: 20px 8px;
  text-align: center;
  font-size: 12px;
  line-height: 18px;
  color: var(--dsw-alias-label-secondary);
}
.dsh-sh-toolbar {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}
.dsh-sh-inline-form {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
  min-width: 0;
}
.dsh-sh-inline-input {
  flex: 1 1 160px;
  min-width: 0;
  height: 28px;
  padding: 0 8px;
  border: 1px solid var(--dsw-alias-border-l2);
  border-radius: 7px;
  background: var(--dsw-alias-bg-base);
  color: var(--dsw-alias-label-primary);
  font: inherit;
  font-size: 12px;
  line-height: 18px;
}
.dsh-sh-inline-input::placeholder {
  color: var(--dsw-alias-label-secondary);
  opacity: 0.7;
}
.dsh-sh-inline-input:focus {
  outline: none;
  border-color: var(--dsw-alias-brand-primary);
  box-shadow: 0 0 0 2px color-mix(in srgb, var(--dsw-alias-brand-primary) 18%, transparent);
}
.dsh-sh-hint {
  margin: 4px 0 0;
  font-size: 11px;
  line-height: 16px;
  color: var(--dsw-alias-label-secondary);
  overflow-wrap: anywhere;
}
.dsh-sh-mini {
  flex: none;
  height: 24px;
  padding: 0 8px;
  border: 1px solid var(--dsw-alias-border-l2);
  border-radius: 7px;
  background: transparent;
  color: var(--dsw-alias-label-secondary);
  font: inherit;
  font-size: 11px;
  line-height: 16px;
  white-space: nowrap;
  cursor: pointer;
}
.dsh-sh-mini:hover:not(:disabled) {
  color: var(--dsw-alias-label-primary);
  background: color-mix(in srgb, var(--dsw-alias-brand-primary) 9%, transparent);
}
.dsh-sh-mini:disabled {
  opacity: 0.5;
  cursor: default;
}
.dsh-sh-danger {
  color: var(--dsw-alias-state-error-primary);
  border-color: color-mix(in srgb, var(--dsw-alias-state-error-primary) 35%, transparent);
}
.dsh-sh-danger:hover:not(:disabled) {
  color: var(--dsw-alias-state-error-primary);
  background: color-mix(in srgb, var(--dsw-alias-state-error-primary) 10%, transparent);
}
.dsh-sh-group {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 10px;
  border: 1px solid var(--dsw-alias-border-l1);
  border-radius: 12px;
  background: color-mix(in srgb, var(--dsw-alias-bg-layer-1) 55%, transparent);
}
.dsh-sh-group-head {
  display: flex;
  align-items: center;
  min-width: 0;
}
.dsh-sh-room-toggle {
  flex: 1;
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  min-width: 0;
  margin: -3px -5px;
  padding: 3px 5px;
  border: none;
  border-radius: 8px;
  background: transparent;
  color: inherit;
  font: inherit;
  text-align: left;
  cursor: pointer;
}
.dsh-sh-room-toggle:hover {
  background: color-mix(in srgb, var(--dsw-alias-brand-primary) 6%, transparent);
}
.dsh-sh-chevron {
  flex: none;
  display: inline-flex;
  color: var(--dsw-alias-label-secondary);
}
.dsh-sh-group-title {
  flex: 1;
  min-width: 0;
  margin: 0;
  overflow: hidden;
  color: var(--dsw-alias-label-primary);
  font: inherit;
  font-size: 13px;
  font-weight: 600;
  line-height: 20px;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.dsh-sh-kind {
  flex: none;
  padding: 1px 5px;
  border: 1px solid var(--dsw-alias-border-l1);
  border-radius: 5px;
  color: var(--dsw-alias-label-secondary);
  font-size: 10px;
  line-height: 15px;
  white-space: nowrap;
}
.dsh-sh-state {
  flex: none;
  padding: 1px 7px;
  border-radius: 999px;
  background: var(--dsw-alias-bg-layer-2);
  color: var(--dsw-alias-label-secondary);
  font-size: 11px;
  line-height: 16px;
  white-space: nowrap;
}
.dsh-sh-state-on {
  background: color-mix(in srgb, var(--dsw-alias-brand-primary) 14%, transparent);
  color: var(--dsw-alias-brand-primary);
}
.dsh-sh-state-paused {
  background: color-mix(in srgb, var(--dsw-alias-state-warn-primary) 13%, transparent);
  color: var(--dsw-alias-state-warn-primary);
}
.dsh-sh-room-body {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding-top: 7px;
  border-top: 1px solid var(--dsw-alias-border-l1);
}
.dsh-sh-room-body .dsh-sh-path {
  margin: 0;
}
.dsh-sh-room-actions {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
}
.dsh-sh-confirm {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 8px 9px;
  border: 1px solid color-mix(in srgb, var(--dsw-alias-state-error-primary) 35%, transparent);
  border-radius: 10px;
  background: color-mix(in srgb, var(--dsw-alias-state-error-primary) 8%, transparent);
  color: var(--dsw-alias-label-primary);
  font-size: 12px;
  line-height: 17px;
  overflow-wrap: anywhere;
}
.dsh-sh-confirm p {
  margin: 0;
}
.dsh-sh-inline-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.dsh-sh-room-section {
  display: flex;
  flex-direction: column;
  gap: 3px;
  min-width: 0;
}
.dsh-sh-section-label {
  color: var(--dsw-alias-label-secondary);
  font-size: 11px;
  font-weight: 500;
  line-height: 16px;
  letter-spacing: 0.02em;
}
.dsh-sh-room-empty {
  margin: 0;
  padding: 3px 2px;
  color: var(--dsw-alias-label-secondary);
  font-size: 12px;
  line-height: 17px;
}
.dsh-sh-path {
  margin: 0;
  overflow: hidden;
  color: var(--dsw-alias-label-secondary);
  font-size: 11px;
  line-height: 16px;
  opacity: 0.78;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.dsh-sh-sessions {
  display: flex;
  flex-direction: column;
  gap: 1px;
  margin: 0;
  padding: 0;
  list-style: none;
}
.dsh-sh-session {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
  padding: 5px 6px;
  border-radius: 8px;
  cursor: pointer;
}
.dsh-sh-session:hover {
  background: color-mix(in srgb, var(--dsw-alias-brand-primary) 7%, transparent);
}
.dsh-sh-session[dsh-disabled] {
  cursor: default;
  opacity: 0.55;
}
.dsh-sh-session[dsh-disabled]:hover {
  background: transparent;
}
.dsh-sh-session[dsh-pending] {
  opacity: 0.72;
  cursor: progress;
}
.dsh-sh-session-focused {
  background: color-mix(in srgb, var(--dsw-alias-brand-primary) 8%, transparent);
  box-shadow: inset 2px 0 0 var(--dsw-alias-brand-primary);
}
.dsh-sh-session input {
  flex: none;
  width: 15px;
  height: 15px;
  margin: 0;
  accent-color: var(--dsw-alias-brand-primary);
  cursor: inherit;
}
.dsh-sh-dot {
  flex: none;
  width: 7px;
  height: 7px;
  border-radius: 999px;
  background: var(--dsw-alias-state-idle-primary);
}
.dsh-sh-dot[dsh-state="running"] {
  background: var(--dsw-alias-brand-primary);
}
.dsh-sh-dot[dsh-state="idle"] {
  background: var(--dsw-alias-state-success-primary);
}
.dsh-sh-session-main {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 1px;
}
.dsh-sh-session-title {
  display: block;
  min-width: 0;
  overflow: hidden;
  font-size: 13px;
  line-height: 18px;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.dsh-sh-session-source {
  display: block;
  min-width: 0;
  overflow: hidden;
  color: var(--dsw-alias-label-secondary);
  font-size: 10.5px;
  line-height: 14px;
  opacity: 0.8;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.dsh-sh-session-status {
  flex: none;
  color: var(--dsw-alias-label-secondary);
  font-size: 11px;
  line-height: 16px;
  white-space: nowrap;
}
.dsh-sh-add-group {
  display: flex;
  flex-direction: column;
  gap: 1px;
  margin-top: 2px;
}
.dsh-sh-add-workspace {
  margin: 2px 2px 0;
  overflow: hidden;
  color: var(--dsw-alias-label-secondary);
  font-size: 11px;
  font-weight: 500;
  line-height: 16px;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.dsh-sh-limit,
.dsh-sh-paused-note,
.dsh-sh-compose-note {
  margin: 0;
  color: var(--dsw-alias-label-secondary);
  font-size: 11px;
  line-height: 16px;
  overflow-wrap: anywhere;
}
.dsh-sh-paused-note {
  padding: 6px 8px;
  border: 1px solid color-mix(in srgb, var(--dsw-alias-state-warn-primary) 36%, transparent);
  border-radius: 8px;
  background: color-mix(in srgb, var(--dsw-alias-state-warn-primary) 9%, transparent);
}
.dsh-sh-history {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding-top: 8px;
  border-top: 1px solid var(--dsw-alias-border-l1);
}
.dsh-sh-history-item {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 6px 8px;
  border-radius: 8px;
  background: var(--dsw-alias-bg-layer-1);
}
.dsh-sh-history-head {
  display: flex;
  align-items: center;
  gap: 5px;
  min-width: 0;
  color: var(--dsw-alias-label-secondary);
  font-size: 11px;
  line-height: 16px;
}
.dsh-sh-history-from,
.dsh-sh-history-to {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.dsh-sh-history-to {
  flex: 1;
}
.dsh-sh-history-arrow {
  flex: none;
  opacity: 0.65;
}
.dsh-sh-history-time {
  flex: none;
  opacity: 0.7;
  font-variant-numeric: tabular-nums;
}
.dsh-sh-preview {
  display: -webkit-box;
  overflow: hidden;
  color: var(--dsw-alias-label-primary);
  font-size: 12px;
  line-height: 17px;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
}
.dsh-sh-history-status {
  color: var(--dsw-alias-state-error-primary);
  font-size: 11px;
  line-height: 15px;
}
.dsh-sh-compose {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.dsh-sh-compose textarea {
  width: 100%;
  min-height: 56px;
  max-height: 160px;
  resize: vertical;
  padding: 8px 9px;
  border: 1px solid var(--dsw-alias-border-l2);
  border-radius: 10px;
  background: var(--dsw-alias-bg-base);
  color: var(--dsw-alias-label-primary);
  font: inherit;
  font-size: 13px;
  line-height: 19px;
}
.dsh-sh-compose textarea::placeholder {
  color: var(--dsw-alias-label-secondary);
  opacity: 0.7;
}
.dsh-sh-compose textarea:focus {
  outline: none;
  border-color: var(--dsw-alias-brand-primary);
  box-shadow: 0 0 0 2px color-mix(in srgb, var(--dsw-alias-brand-primary) 18%, transparent);
}
.dsh-sh-compose-row {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}
.dsh-sh-count {
  flex: 1;
  min-width: 0;
  color: var(--dsw-alias-label-secondary);
  font-size: 11px;
  line-height: 16px;
  font-variant-numeric: tabular-nums;
}
.dsh-sh-send {
  flex: none;
  height: 30px;
  max-width: 70%;
  padding: 0 12px;
  overflow: hidden;
  border: none;
  border-radius: 8px;
  background: var(--dsw-alias-brand-primary);
  color: var(--dsw-alias-bg-base);
  font: inherit;
  font-size: 12px;
  font-weight: 500;
  text-overflow: ellipsis;
  white-space: nowrap;
  cursor: pointer;
}
.dsh-sh-send:hover:not(:disabled) {
  background: color-mix(in srgb, var(--dsw-alias-brand-primary) 86%, var(--dsw-alias-label-primary));
}
.dsh-sh-send:disabled {
  opacity: 0.48;
  cursor: default;
}
.dsh-sh-result {
  margin: 0;
  font-size: 12px;
  line-height: 17px;
  color: var(--dsw-alias-label-secondary);
  overflow-wrap: anywhere;
}
.dsh-sh-result[dsh-tone="success"] {
  color: var(--dsw-alias-state-success-primary);
}
.dsh-sh-result[dsh-tone="warning"] {
  color: var(--dsw-alias-state-warn-primary);
}
.dsh-sh-result[dsh-tone="error"] {
  color: var(--dsw-alias-state-error-primary);
}
`;

    function isRecord(value) {
      return typeof value === 'object' && value !== null && !Array.isArray(value);
    }

    function stringOf(value) {
      return typeof value === 'string' ? value : '';
    }

    function errorMessage(error) {
      return error instanceof Error ? error.message : String(error);
    }

    function createStore(initial) {
      let value = initial;
      const listeners = new Set();
      function get() { return value; }
      function set(next) {
        if (Object.is(value, next)) return;
        value = next;
        for (const listener of [...listeners]) {
          try { listener(); } catch (error) { console.error('[session-hub] store listener failed', error); }
        }
      }
      function update(updater) { set(updater(value)); }
      function subscribe(listener) {
        listeners.add(listener);
        return () => { listeners.delete(listener); };
      }
      return { get, getSnapshot: get, set, update, subscribe };
    }

    function normaliseMessage(message) {
      return {
        at: Number.isFinite(message.at) ? message.at : 0,
        kind: message.kind === 'user' ? 'user' : message.kind === 'broadcast' ? 'broadcast' : 'send',
        fromTitle: typeof message.fromTitle === 'string' ? message.fromTitle : null,
        toTitles: Array.isArray(message.toTitles) ? message.toTitles.filter(title => typeof title === 'string') : [],
        preview: stringOf(message.preview),
        status: message.status === 'partial' || message.status === 'failed' ? message.status : 'delivered',
        failedCount: Number.isInteger(message.failedCount) && message.failedCount > 0 ? message.failedCount : 0,
      };
    }

    function normaliseState(raw, translate) {
      if (!isRecord(raw) || !Array.isArray(raw.rooms) || !Array.isArray(raw.sessions)) {
        throw new Error(typeof translate === 'function' ? translate('error.invalidState') : 'Invalid Session Hub state.');
      }
      const maxParticipants = Number.isInteger(raw.maxParticipants) && raw.maxParticipants > 0 ? raw.maxParticipants : 8;
      const maxMessageChars = Number.isInteger(raw.maxMessageChars) && raw.maxMessageChars > 0 ? raw.maxMessageChars : 4000;

      const sessions = [];
      const sessionIds = new Set();
      for (const candidate of raw.sessions) {
        if (!isRecord(candidate)) continue;
        const id = stringOf(candidate.id);
        if (id.length === 0 || sessionIds.has(id)) continue;
        sessionIds.add(id);
        sessions.push({
          id,
          title: stringOf(candidate.title),
          workspaceId: stringOf(candidate.workspaceId),
          workspaceTitle: stringOf(candidate.workspaceTitle) || stringOf(candidate.workspaceId),
          live: candidate.live === true,
          running: candidate.running === true,
        });
      }

      const rooms = [];
      const roomIds = new Set();
      for (const candidate of raw.rooms) {
        if (!isRecord(candidate)) continue;
        const id = stringOf(candidate.id);
        if (id.length === 0 || roomIds.has(id)) continue;
        roomIds.add(id);
        const kind = candidate.kind === 'custom' ? 'custom' : 'workspace';
        const paused = candidate.paused === true;
        const memberIds = [];
        const seenMembers = new Set();
        if (Array.isArray(candidate.memberIds)) {
          for (const memberId of candidate.memberIds) {
            if (typeof memberId !== 'string' || seenMembers.has(memberId) || !sessionIds.has(memberId)) continue;
            seenMembers.add(memberId);
            memberIds.push(memberId);
          }
        }
        const messages = [];
        if (Array.isArray(candidate.messages)) {
          for (const message of candidate.messages) {
            if (isRecord(message)) messages.push(normaliseMessage(message));
          }
        }
        const selectedCount = memberIds.length;
        rooms.push({
          id,
          kind,
          title: stringOf(candidate.title) || stringOf(candidate.path) || id,
          path: stringOf(candidate.path),
          paused,
          selectedCount,
          active: selectedCount >= 2 && !paused,
          memberIds,
          messages,
        });
      }

      return {
        maxParticipants,
        maxMessageChars,
        persistent: raw.persistent !== false,
        storageWarning: typeof raw.storageWarning === 'string' ? raw.storageWarning : null,
        archivedSessionIds: Array.isArray(raw.archivedSessionIds)
          ? raw.archivedSessionIds.filter(sessionId => typeof sessionId === 'string')
          : [],
        sessions,
        rooms,
      };
    }

    function createApi(store, translate) {
      const lifetime = new AbortController();
      let disposed = false;
      let loadingPromise;
      let stateEpoch = 0;
      let mutationTail = Promise.resolve();

      /** Queue mutations in click order so responses cannot overtake each other. */
      function enqueueMutation(task) {
        const run = mutationTail.then(task, task);
        mutationTail = run.then(() => undefined, () => undefined);
        return run;
      }

      async function request(path, options = {}) {
        const method = options.method || 'GET';
        const headers = { ...(options.headers || {}) };
        if (options.body !== undefined) headers['content-type'] = 'application/json';
        let response;
        try {
          response = await fetch(new URL(path, document.baseURI).href, {
            method,
            headers,
            body: options.body,
            signal: lifetime.signal,
          });
        } catch (error) {
          if (lifetime.signal.aborted) throw error;
          throw new Error(translate('error.network', { detail: errorMessage(error) }));
        }
        let payload = null;
        const text = await response.text();
        if (text.length > 0) {
          try {
            payload = JSON.parse(text);
          } catch {
            payload = null;
          }
        }
        if (!response.ok) {
          const message = isRecord(payload) && typeof payload.error === 'string'
            ? payload.error
            : translate('error.http', { status: response.status });
          throw new Error(message);
        }
        if (payload === null) throw new Error(translate('error.emptyResponse'));
        return payload;
      }

      function refresh() {
        if (disposed) return Promise.resolve();
        if (loadingPromise !== undefined) return loadingPromise;
        store.update(snapshot => ({ ...snapshot, loading: snapshot.data === null }));
        const epochAtStart = stateEpoch;
        const run = (async () => {
          try {
            const payload = await request(ROUTE_STATE);
            if (disposed || stateEpoch !== epochAtStart) return;
            const state = normaliseState(payload.state, translate);
            store.update(snapshot => ({
              ...snapshot,
              data: state,
              loading: false,
              error: null,
            }));
          } catch (error) {
            if (disposed || lifetime.signal.aborted || stateEpoch !== epochAtStart) return;
            store.update(snapshot => ({
              ...snapshot,
              loading: false,
              error: errorMessage(error),
            }));
          }
        })();
        loadingPromise = run;
        void run.finally(() => {
          if (loadingPromise === run) loadingPromise = undefined;
        });
        return run;
      }

      function pendingKey(roomId, sessionId) {
        return `${roomId}|${sessionId}`;
      }

      function withoutPending(pending, key) {
        const next = { ...pending };
        delete next[key];
        return next;
      }

      async function select(roomId, sessionId, selected) {
        const key = pendingKey(roomId, sessionId);
        store.update(snapshot => ({
          ...snapshot,
          pending: { ...snapshot.pending, [key]: true },
          actionError: null,
        }));
        return enqueueMutation(async () => {
          try {
            const payload = await request(ROUTE_SELECT, {
              method: 'POST',
              body: JSON.stringify({ roomId, sessionId, selected }),
            });
            const state = normaliseState(payload.state, translate);
            stateEpoch += 1;
            store.update(snapshot => ({
              ...snapshot,
              data: state,
              pending: withoutPending(snapshot.pending, key),
              actionError: null,
              error: null,
            }));
          } catch (error) {
            store.update(snapshot => ({
              ...snapshot,
              pending: withoutPending(snapshot.pending, key),
              actionError: errorMessage(error),
            }));
          }
        });
      }

      async function pause(roomId, paused) {
        const key = `pause|${roomId}`;
        store.update(snapshot => ({
          ...snapshot,
          pending: { ...snapshot.pending, [key]: true },
          actionError: null,
        }));
        return enqueueMutation(async () => {
          try {
            const payload = await request(ROUTE_PAUSE, {
              method: 'POST',
              body: JSON.stringify({ roomId, paused }),
            });
            const state = normaliseState(payload.state, translate);
            stateEpoch += 1;
            store.update(snapshot => ({
              ...snapshot,
              data: state,
              pending: withoutPending(snapshot.pending, key),
              actionError: null,
              error: null,
            }));
          } catch (error) {
            store.update(snapshot => ({
              ...snapshot,
              pending: withoutPending(snapshot.pending, key),
              actionError: errorMessage(error),
            }));
          }
        });
      }

      async function createRoom(title) {
        const key = 'room-create';
        store.update(snapshot => ({
          ...snapshot,
          pending: { ...snapshot.pending, [key]: true },
          actionError: null,
        }));
        return enqueueMutation(async () => {
          try {
            const payload = await request(ROUTE_ROOM_CREATE, {
              method: 'POST',
              body: JSON.stringify({ title }),
            });
            const state = normaliseState(payload.state, translate);
            stateEpoch += 1;
            store.update(snapshot => ({
              ...snapshot,
              data: state,
              pending: withoutPending(snapshot.pending, key),
              actionError: null,
              error: null,
            }));
            return typeof payload.roomId === 'string' ? payload.roomId : null;
          } catch (error) {
            store.update(snapshot => ({
              ...snapshot,
              pending: withoutPending(snapshot.pending, key),
              actionError: errorMessage(error),
            }));
            return null;
          }
        });
      }

      async function roomMutation(path, body, key) {
        store.update(snapshot => ({
          ...snapshot,
          pending: { ...snapshot.pending, [key]: true },
          actionError: null,
        }));
        return enqueueMutation(async () => {
          try {
            const payload = await request(path, {
              method: 'POST',
              body: JSON.stringify(body),
            });
            const state = normaliseState(payload.state, translate);
            stateEpoch += 1;
            store.update(snapshot => ({
              ...snapshot,
              data: state,
              pending: withoutPending(snapshot.pending, key),
              actionError: null,
              error: null,
            }));
            return true;
          } catch (error) {
            store.update(snapshot => ({
              ...snapshot,
              pending: withoutPending(snapshot.pending, key),
              actionError: errorMessage(error),
            }));
            return false;
          }
        });
      }

      async function renameRoom(roomId, title) {
        return roomMutation(ROUTE_ROOM_RENAME, { roomId, title }, `room-rename|${roomId}`);
      }

      async function deleteRoom(roomId) {
        return roomMutation(ROUTE_ROOM_DELETE, { roomId }, `room-delete|${roomId}`);
      }

      async function say(roomId, text) {
        return enqueueMutation(async () => {
          const payload = await request(ROUTE_SAY, {
            method: 'POST',
            body: JSON.stringify({ roomId, text }),
          });
          const state = normaliseState(payload.state, translate);
          stateEpoch += 1;
          store.update(snapshot => ({ ...snapshot, data: state, actionError: null, error: null }));
          return {
            delivered: Number.isInteger(payload.delivered) ? payload.delivered : 0,
            failed: Array.isArray(payload.failed)
              ? payload.failed
                .filter(item => isRecord(item) && typeof item.id === 'string')
                .map(item => ({
                  id: item.id,
                  error: typeof item.error === 'string' ? item.error : '',
                }))
              : [],
          };
        });
      }

      function openPanel(anchor, focusSessionId) {
        let resolvedAnchor = anchor || null;
        if (resolvedAnchor === null) {
          const viewportWidth = window.innerWidth;
          const viewportHeight = window.innerHeight;
          const maxPanelHeight = Math.min(viewportHeight * 0.74, 720);
          const panelWidth = Math.min(400, viewportWidth - 24);
          resolvedAnchor = {
            left: Math.max(12, (viewportWidth - panelWidth) / 2),
            top: Math.max(12, (viewportHeight - maxPanelHeight) / 2),
          };
        }
        store.update(snapshot => ({
          ...snapshot,
          open: true,
          anchor: resolvedAnchor,
          focusSessionId: typeof focusSessionId === 'string' ? focusSessionId : null,
          actionError: null,
        }));
        void refresh();
      }

      function closePanel() {
        store.update(snapshot => ({
          ...snapshot,
          open: false,
          anchor: null,
          focusSessionId: null,
          actionError: null,
        }));
      }

      function dispose() {
        disposed = true;
        lifetime.abort();
      }

      return {
        refresh, select, pause, createRoom, renameRoom, deleteRoom, say, openPanel, closePanel, dispose,
      };
    }

    function svgIcon(size, children) {
      return h('svg', {
        width: size,
        height: size,
        viewBox: '0 0 24 24',
        fill: 'none',
        stroke: 'currentColor',
        strokeWidth: 1.8,
        strokeLinecap: 'round',
        strokeLinejoin: 'round',
        'aria-hidden': 'true',
        focusable: 'false',
      }, children);
    }

    function LinkIcon({ size = 14 }) {
      return svgIcon(size, [
        h('path', { key: 'link-a', d: 'M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71' }),
        h('path', { key: 'link-b', d: 'M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71' }),
      ]);
    }

    function CloseIcon({ size = 14 }) {
      return svgIcon(size, h('path', { d: 'M6 6l12 12M18 6L6 18' }));
    }

    function PlusIcon({ size = 14 }) {
      return svgIcon(size, [
        h('path', { key: 'plus-v', d: 'M12 5v14' }),
        h('path', { key: 'plus-h', d: 'M5 12h14' }),
      ]);
    }

    function ChevronIcon({ size = 14, open = false }) {
      return svgIcon(size, h('path', { d: open ? 'M6 9l6 6 6-6' : 'M9 6l6 6-6 6' }));
    }

    function SessionHubRowButton({ sessionId, displayTitle, store, openPanel, closePanel, t }) {
      const snapshot = useSyncExternalStore(store.subscribe, store.get);
      const archived = snapshot.data !== null && snapshot.data.archivedSessionIds.includes(sessionId);
      if (archived) return null;
      const expanded = snapshot.open && snapshot.focusSessionId === sessionId;
      return h('button', {
        type: 'button',
        className: 'dsh-sh-row-action',
        title: t('row.open'),
        'aria-label': t('row.openNamed', { name: displayTitle || t('session.untitled') }),
        'aria-haspopup': 'dialog',
        'aria-expanded': expanded ? 'true' : 'false',
        'data-session-hub-trigger': 'true',
        onClick: (event) => {
          const current = store.get();
          if (current.open && current.focusSessionId === sessionId) {
            closePanel();
            return;
          }
          const rect = event.currentTarget.getBoundingClientRect();
          const viewportWidth = window.innerWidth;
          const viewportHeight = window.innerHeight;
          const maxPanelHeight = Math.min(viewportHeight * 0.74, 720);
          const left = Math.min(Math.max(12, rect.right + 12), Math.max(12, viewportWidth - 412));
          const top = Math.min(Math.max(12, rect.top - 8), Math.max(12, viewportHeight - maxPanelHeight - 12));
          openPanel({ left, top }, sessionId);
        },
      }, h(LinkIcon, { size: 14 }));
    }

    function SessionHubBadge({ sessionId, store, t }) {
      const snapshot = useSyncExternalStore(store.subscribe, store.get);
      if (snapshot.data === null) return null;
      const activeMember = snapshot.data.rooms.some(room => room.active && room.memberIds.includes(sessionId));
      if (!activeMember) return null;
      return h('span', {
        className: 'dsh-sh-badge',
        role: 'img',
        'aria-label': t('badge'),
        title: t('badge'),
      }, h(LinkIcon, { size: 13 }));
    }

    function SessionHubMenuIcon() {
      return h(LinkIcon, { size: 16 });
    }

    function historyTime(at) {
      if (!Number.isFinite(at) || at <= 0) return '';
      try {
        const date = new Date(at);
        const sameDay = date.toDateString() === new Date().toDateString();
        return new Intl.DateTimeFormat(undefined, sameDay
          ? { hour: '2-digit', minute: '2-digit' }
          : { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' }).format(date);
      } catch {
        return '';
      }
    }

    function History({ room, t }) {
      const messages = room.messages.slice(0, 3);
      if (messages.length === 0) return null;
      return h('div', { className: 'dsh-sh-history' }, [
        h('div', { className: 'dsh-sh-section-label', key: 'label' }, t('history.title')),
        ...messages.map((message, index) => {
          const recipients = (message.toTitles.length > 0 ? message.toTitles : [t('session.untitled')]).join(', ');
          const from = message.kind === 'user' ? t('history.you') : (message.fromTitle || t('session.untitled'));
          return h('div', { className: 'dsh-sh-history-item', key: `${message.at}:${index}` }, [
            h('div', { className: 'dsh-sh-history-head', key: 'head' }, [
              h('span', { className: 'dsh-sh-history-from', key: 'from', title: from }, from),
              h('span', { className: 'dsh-sh-history-arrow', key: 'arrow', 'aria-hidden': 'true' }, '→'),
              h('span', { className: 'dsh-sh-history-to', key: 'to', title: recipients }, recipients),
              historyTime(message.at) === ''
                ? null
                : h('span', { className: 'dsh-sh-history-time', key: 'time' }, historyTime(message.at)),
            ]),
            h('div', { className: 'dsh-sh-preview', key: 'preview' }, message.preview),
            message.failedCount > 0
              ? h('div', { className: 'dsh-sh-history-status', key: 'status' }, t('history.failedCount', { n: message.failedCount }))
              : null,
          ]);
        }),
      ]);
    }

    function Composer({ room, sessionMap, maxChars, draft, onDraftChange, say, t }) {
      const [sending, setSending] = useState(false);
      const [result, setResult] = useState(null);
      const trimmed = draft.trim();
      const canSend = !sending && trimmed.length > 0;

      async function submit() {
        if (!canSend) return;
        setSending(true);
        setResult(null);
        try {
          const response = await say(room.id, trimmed);
          const failed = response.failed;
          if (failed.length === 0) onDraftChange('');
          if (failed.length > 0) {
            const names = failed.map((item) => {
              const session = sessionMap.get(item.id);
              return session === undefined ? item.id : (session.title || t('session.untitled'));
            }).join(', ');
            setResult({
              tone: response.delivered > 0 ? 'warning' : 'error',
              text: response.delivered > 0
                ? t('compose.partial', { n: response.delivered, names })
                : t('compose.failedAll', { names }),
            });
          } else {
            setResult({ tone: 'success', text: t('compose.sent', { n: response.delivered }) });
          }
        } catch (error) {
          setResult({ tone: 'error', text: t('compose.failed', { message: errorMessage(error) }) });
        } finally {
          setSending(false);
        }
      }

      return h('div', { className: 'dsh-sh-compose' }, [
        h('p', { className: 'dsh-sh-compose-note', key: 'note' }, t('compose.note')),
        h('textarea', {
          key: 'input',
          value: draft,
          maxLength: maxChars,
          rows: 2,
          placeholder: t('compose.placeholder'),
          'aria-label': t('compose.placeholder'),
          onChange: (event) => {
            onDraftChange(event.currentTarget.value);
            if (result !== null) setResult(null);
          },
          onKeyDown: (event) => {
            if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
              event.preventDefault();
              void submit();
            }
          },
        }),
        h('div', { className: 'dsh-sh-compose-row', key: 'row' }, [
          h('span', { className: 'dsh-sh-count', key: 'count' }, draft.length > 0 ? `${draft.length}/${maxChars}` : ''),
          h('button', {
            key: 'send',
            type: 'button',
            className: 'dsh-sh-send',
            disabled: !canSend,
            onClick: () => { void submit(); },
          }, sending ? t('compose.sending') : t('compose.send', { n: room.selectedCount })),
        ]),
        result === null
          ? null
          : h('p', {
            key: 'result',
            className: 'dsh-sh-result',
            'dsh-tone': result.tone,
            role: result.tone === 'error' ? 'alert' : 'status',
          }, result.text),
      ]);
    }

    function SessionOption({
      session, checked, pending, unavailable, reason, describedBy, highlight, showWorkspace, onToggle, t,
    }) {
      const title = session.title || t('session.untitled');
      const status = session.running ? 'running' : session.live ? 'idle' : 'cold';
      return h('li', {
        'data-session-hub-session': session.id,
        'data-session-hub-member': checked ? session.id : undefined,
      }, h('label', {
        className: highlight ? 'dsh-sh-session dsh-sh-session-focused' : 'dsh-sh-session',
        title: reason,
        'dsh-disabled': unavailable ? 'true' : undefined,
        'dsh-pending': pending ? 'true' : undefined,
      }, [
        h('input', {
          key: 'checkbox',
          type: 'checkbox',
          checked,
          disabled: unavailable,
          'aria-disabled': pending ? 'true' : undefined,
          'aria-busy': pending ? 'true' : undefined,
          'aria-label': t('session.selectAria', {
            name: title,
            workspace: session.workspaceTitle,
            status: t(`status.${status}`),
          }),
          'aria-describedby': describedBy,
          onClick: (event) => { if (pending) event.preventDefault(); },
          onChange: (event) => {
            if (pending || unavailable) return;
            onToggle(event.currentTarget.checked);
          },
        }),
        h('span', { key: 'dot', className: 'dsh-sh-dot', 'dsh-state': status, 'aria-hidden': 'true' }),
        h('span', { className: 'dsh-sh-session-main', key: 'main' }, [
          h('span', { key: 'title', className: 'dsh-sh-session-title' }, title),
          showWorkspace
            ? h('span', { key: 'source', className: 'dsh-sh-session-source' }, session.workspaceTitle)
            : null,
        ]),
        h('span', { key: 'status', className: 'dsh-sh-session-status' }, t(`status.${status}`)),
      ]));
    }

    function RoomCard({
      room, index, sessions, sessionMap, expanded, onToggle, pending, select, pause, renameRoom, deleteRoom,
      say, draft, onDraftChange, focusSessionId, maxParticipants, maxMessageChars, t,
    }) {
      const [renaming, setRenaming] = useState(false);
      const [renameDraft, setRenameDraft] = useState(room.title);
      const [confirmDelete, setConfirmDelete] = useState(false);
      const [addOpen, setAddOpen] = useState(room.memberIds.length === 0);

      const memberSet = new Set(room.memberIds);
      const members = room.memberIds.map(id => sessionMap.get(id)).filter(Boolean);
      const available = sessions.filter(session => !memberSet.has(session.id));
      const availableGroups = [];
      const groupByWorkspace = new Map();
      for (const session of available) {
        let group = groupByWorkspace.get(session.workspaceId);
        if (group === undefined) {
          group = { workspaceId: session.workspaceId, workspaceTitle: session.workspaceTitle, sessions: [] };
          groupByWorkspace.set(session.workspaceId, group);
          availableGroups.push(group);
        }
        group.sessions.push(session);
      }

      const titleId = `dsh-sh-room-title-${index}`;
      const bodyId = `dsh-sh-room-body-${index}`;
      const limitId = `dsh-sh-limit-${index}`;
      const pausePending = pending[`pause|${room.id}`] === true;
      const renamePending = pending[`room-rename|${room.id}`] === true;
      const deletePending = pending[`room-delete|${room.id}`] === true;
      const atLimit = room.selectedCount >= maxParticipants;
      const stateText = room.paused
        ? t('group.pausedCount', { n: room.selectedCount, max: maxParticipants })
        : room.active
          ? t('group.activeCount', { n: room.selectedCount, max: maxParticipants })
          : t('group.needMoreCount', {
            n: Math.max(0, 2 - room.selectedCount),
            selected: room.selectedCount,
            max: maxParticipants,
          });
      const stateClass = room.active
        ? 'dsh-sh-state dsh-sh-state-on'
        : room.paused
          ? 'dsh-sh-state dsh-sh-state-paused'
          : 'dsh-sh-state';

      const children = [
        h('div', { className: 'dsh-sh-group-head', key: 'head' }, h('button', {
          type: 'button',
          className: 'dsh-sh-room-toggle',
          'aria-expanded': expanded ? 'true' : 'false',
          'aria-controls': expanded ? bodyId : undefined,
          onClick: onToggle,
        }, [
          h('span', { className: 'dsh-sh-chevron', key: 'chevron', 'aria-hidden': 'true' }, h(ChevronIcon, { size: 14, open: expanded })),
          h('span', { className: 'dsh-sh-group-title', id: titleId, key: 'title', title: room.title },
            room.title || t('room.untitled')),
          h('span', { className: 'dsh-sh-kind', key: 'kind' },
            room.kind === 'custom' ? t('room.kind.custom') : t('room.kind.workspace')),
          h('span', { className: stateClass, key: 'state' }, stateText),
        ])),
      ];

      if (expanded) {
        const body = [];
        if (room.path.length > 0) {
          body.push(h('p', { className: 'dsh-sh-path', key: 'path', title: room.path }, room.path));
        }

        const actions = [];
        if (room.paused || room.selectedCount >= 2) {
          actions.push(h('button', {
            key: 'pause',
            type: 'button',
            className: 'dsh-sh-mini',
            disabled: pausePending,
            'aria-label': room.paused
              ? t('group.resumeAria', { name: room.title })
              : t('group.pauseAria', { name: room.title }),
            onClick: () => { void pause(room.id, !room.paused); },
          }, room.paused ? t('group.resume') : t('group.pause')));
        }
        if (available.length > 0) {
          actions.push(h('button', {
            key: 'available',
            type: 'button',
            className: 'dsh-sh-mini',
            onClick: () => { setAddOpen(open => !open); },
          }, addOpen ? t('room.hideAdd') : t('room.add')));
        }
        actions.push(h('button', {
          key: 'rename',
          type: 'button',
          className: 'dsh-sh-mini',
          'aria-label': t('room.renameAria', { title: room.title }),
          onClick: () => {
            setRenameDraft(room.title);
            setRenaming(true);
            setConfirmDelete(false);
          },
        }, t('room.rename')));
        if (room.kind === 'custom') {
          actions.push(h('button', {
            key: 'delete',
            type: 'button',
            className: 'dsh-sh-mini dsh-sh-danger',
            'aria-label': t('room.deleteAria', { title: room.title }),
            onClick: () => {
              setConfirmDelete(true);
              setRenaming(false);
            },
          }, t('room.delete')));
        }
        body.push(h('div', { className: 'dsh-sh-room-actions', key: 'actions' }, actions));

        if (renaming) {
          body.push(h('form', {
            className: 'dsh-sh-inline-form',
            key: 'rename-form',
            onSubmit: async (event) => {
              event.preventDefault();
              const title = renameDraft.trim();
              if (title.length === 0) return;
              const ok = await renameRoom(room.id, title);
              if (ok) setRenaming(false);
            },
          }, [
            h('input', {
              key: 'rename-input',
              className: 'dsh-sh-inline-input',
              type: 'text',
              value: renameDraft,
              maxLength: 120,
              placeholder: t('room.createPlaceholder'),
              'aria-label': t('room.renameAria', { title: room.title }),
              onChange: (event) => { setRenameDraft(event.currentTarget.value); },
              autoFocus: true,
            }),
            h('button', {
              key: 'rename-save',
              type: 'submit',
              className: 'dsh-sh-mini',
              disabled: renamePending || renameDraft.trim().length === 0,
            }, t('room.save')),
            h('button', {
              key: 'rename-cancel',
              type: 'button',
              className: 'dsh-sh-mini',
              onClick: () => { setRenaming(false); },
            }, t('room.cancel')),
          ]));
          if (room.kind === 'workspace') {
            body.push(h('p', { className: 'dsh-sh-hint', key: 'rename-hint' }, t('room.renameHintWorkspace')));
          }
        }

        if (confirmDelete) {
          body.push(h('div', { className: 'dsh-sh-confirm', key: 'delete-confirm' }, [
            h('p', { key: 'text' }, t('room.deleteConfirm', { title: room.title })),
            h('div', { className: 'dsh-sh-inline-actions', key: 'buttons' }, [
              h('button', {
                key: 'confirm',
                type: 'button',
                className: 'dsh-sh-mini dsh-sh-danger',
                disabled: deletePending,
                onClick: () => { void deleteRoom(room.id); },
              }, t('room.confirmDelete')),
              h('button', {
                key: 'cancel',
                type: 'button',
                className: 'dsh-sh-mini',
                onClick: () => { setConfirmDelete(false); },
              }, t('room.cancel')),
            ]),
          ]));
        }

        const memberChildren = members.length === 0
          ? [h('p', { className: 'dsh-sh-room-empty', key: 'empty' }, t('room.noMembers'))]
          : [h('ul', { className: 'dsh-sh-sessions', key: 'members' }, members.map(session => h(SessionOption, {
            key: session.id,
            session,
            checked: true,
            pending: pending[`${room.id}|${session.id}`] === true,
            unavailable: false,
            highlight: focusSessionId !== null && focusSessionId === session.id,
            showWorkspace: true,
            onToggle: (next) => {
              if (!next) void select(room.id, session.id, false);
            },
            t,
          })))];
        body.push(h('div', { className: 'dsh-sh-room-section', key: 'members-section' }, [
          h('div', { className: 'dsh-sh-section-label', key: 'label' }, t('room.members', { n: members.length })),
          ...memberChildren,
        ]));

        if (addOpen) {
          const addChildren = [];
          if (atLimit) {
            addChildren.push(h('p', { className: 'dsh-sh-limit', id: limitId, key: 'limit' },
              t('group.limitNotice', { n: room.selectedCount, max: maxParticipants })));
          }
          if (available.length === 0) {
            addChildren.push(h('p', { className: 'dsh-sh-room-empty', key: 'empty' }, t('room.noAvailable')));
          } else {
            for (const group of availableGroups) {
              addChildren.push(h('div', { className: 'dsh-sh-add-group', key: group.workspaceId }, [
                h('div', { className: 'dsh-sh-add-workspace', title: group.workspaceTitle }, group.workspaceTitle),
                h('ul', { className: 'dsh-sh-sessions' }, group.sessions.map(session => h(SessionOption, {
                  key: session.id,
                  session,
                  checked: false,
                  pending: pending[`${room.id}|${session.id}`] === true,
                  unavailable: atLimit,
                  reason: atLimit ? t('group.limitReached', { max: maxParticipants }) : undefined,
                  describedBy: atLimit ? limitId : undefined,
                  highlight: false,
                  showWorkspace: false,
                  onToggle: (next) => {
                    if (next) void select(room.id, session.id, true);
                  },
                  t,
                }))),
              ]));
            }
          }
          body.push(h('div', { className: 'dsh-sh-room-section', key: 'available-section' }, [
            h('div', { className: 'dsh-sh-section-label', key: 'label' }, t('room.available', { n: available.length })),
            ...addChildren,
          ]));
        }

        if (room.paused) {
          body.push(h('p', { className: 'dsh-sh-paused-note', key: 'paused' }, t('group.pausedNote')));
        }
        body.push(h(History, { key: 'history', room, t }));
        if (room.active) {
          body.push(h(Composer, {
            key: 'composer',
            room,
            sessionMap,
            maxChars: maxMessageChars,
            draft,
            onDraftChange,
            say,
            t,
          }));
        }
        children.push(h('div', { className: 'dsh-sh-room-body', id: bodyId, key: 'body' }, body));
      }

      return h('section', {
        className: 'dsh-sh-group',
        key: room.id,
        'aria-labelledby': titleId,
      }, children);
    }

    function Panel({ snapshot, store, select, pause, say, createRoom, renameRoom, deleteRoom, closePanel, refresh, t }) {
      const panelRef = useRef(null);
      const closeButtonRef = useRef(null);
      const previousFocus = useRef(null);
      const scrolledFocus = useRef(null);
      const [drafts, setDrafts] = useState({});
      const [expandedRooms, setExpandedRooms] = useState({});
      const [creating, setCreating] = useState(false);
      const [createDraft, setCreateDraft] = useState('');
      const open = snapshot.open;

      useEffect(() => {
        if (!open) return undefined;
        previousFocus.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
        const target = closeButtonRef.current || panelRef.current;
        if (target !== null) target.focus({ preventScroll: true });
        return () => { previousFocus.current = null; };
      }, [open]);

      useEffect(() => {
        if (!open || snapshot.focusSessionId === null) return;
        const panel = panelRef.current;
        const active = document.activeElement;
        if (panel === null || (active instanceof Node && panel.contains(active))) return;
        previousFocus.current = active instanceof HTMLElement ? active : null;
        const target = closeButtonRef.current || panel;
        target.focus({ preventScroll: true });
      }, [open, snapshot.focusSessionId]);

      function dismiss() {
        const previous = previousFocus.current;
        closePanel();
        if (previous !== null && previous.isConnected) {
          try { previous.focus({ preventScroll: true }); } catch { /* focus is best effort after dismissal */ }
        }
      }

      useEffect(() => {
        if (!open) return undefined;
        const onPointerDown = (event) => {
          const target = event.target;
          if (target instanceof Element && target.closest('[data-session-hub-trigger]') !== null) return;
          if (panelRef.current !== null && !panelRef.current.contains(target)) closePanel();
        };
        const onKeyDown = (event) => {
          if (event.key === 'Escape') {
            event.preventDefault();
            dismiss();
          }
        };
        document.addEventListener('pointerdown', onPointerDown, true);
        document.addEventListener('keydown', onKeyDown);
        return () => {
          document.removeEventListener('pointerdown', onPointerDown, true);
          document.removeEventListener('keydown', onKeyDown);
        };
      }, [open, closePanel]);

      useEffect(() => {
        if (!open) {
          scrolledFocus.current = null;
          return;
        }
        if (snapshot.data === null || snapshot.focusSessionId === null || scrolledFocus.current === snapshot.focusSessionId) return;
        const panel = panelRef.current;
        if (panel === null) return;
        const target = [...panel.querySelectorAll('[data-session-hub-member]')]
          .find(element => element.getAttribute('data-session-hub-member') === snapshot.focusSessionId);
        if (target !== undefined) {
          target.scrollIntoView({ block: 'nearest', inline: 'nearest' });
          scrolledFocus.current = snapshot.focusSessionId;
        }
      }, [open, snapshot.data, snapshot.focusSessionId, expandedRooms]);

      if (!open) return null;

      const { data, loading, error, pending, actionError, anchor, focusSessionId } = snapshot;
      const style = { left: anchor && Number.isFinite(anchor.left) ? anchor.left : 12 };
      if (anchor && Number.isFinite(anchor.top)) style.top = anchor.top;
      else style.bottom = anchor && Number.isFinite(anchor.bottom) ? anchor.bottom : 12;

      const children = [];
      const actionBanner = actionError === null
        ? null
        : h('p', {
          className: 'dsh-sh-error dsh-sh-action-error',
          key: 'action-error',
          role: 'alert',
        }, t('action.error', { message: actionError }));

      if (data === null) {
        if (loading) {
          children.push(h('p', { className: 'dsh-sh-loading', key: 'loading' }, t('panel.loading')));
        } else {
          children.push(h('div', { className: 'dsh-sh-error-row dsh-sh-error', key: 'load-error', role: 'alert' }, [
            h('span', { key: 'text' }, t('panel.loadError', { message: error || t('panel.unknownError') })),
            h('button', {
              key: 'retry',
              type: 'button',
              className: 'dsh-sh-button',
              onClick: () => { void refresh(); },
            }, t('panel.retry')),
          ]));
        }
      } else {
        if (error !== null) {
          children.push(h('div', { className: 'dsh-sh-error-row dsh-sh-error', key: 'refresh-error', role: 'status' }, [
            h('span', { key: 'text' }, t('panel.refreshFailed', { message: error })),
            h('button', {
              key: 'retry',
              type: 'button',
              className: 'dsh-sh-button',
              onClick: () => { void refresh(); },
            }, t('panel.retry')),
          ]));
        }
        if (data.storageWarning !== null) {
          children.push(h('div', { className: 'dsh-sh-warning', key: 'storage-warning', role: 'status' }, [
            h('span', { key: 'text' }, t('storage.warning')),
            h('span', { className: 'dsh-sh-warning-detail', key: 'detail' }, data.storageWarning),
          ]));
        }
        children.push(h('p', { className: 'dsh-sh-help', key: 'help' }, t('panel.help', { max: data.maxParticipants })));

        if (creating) {
          children.push(h('form', {
            className: 'dsh-sh-inline-form',
            key: 'create-form',
            onSubmit: async (event) => {
              event.preventDefault();
              const title = createDraft.trim();
              if (title.length === 0) return;
              const roomId = await createRoom(title);
              if (roomId !== null) {
                setExpandedRooms(current => ({ ...current, [roomId]: true }));
                setCreateDraft('');
                setCreating(false);
              }
            },
          }, [
            h('input', {
              key: 'create-input',
              className: 'dsh-sh-inline-input',
              type: 'text',
              value: createDraft,
              maxLength: 120,
              placeholder: t('room.createPlaceholder'),
              'aria-label': t('room.createAria'),
              onChange: (event) => { setCreateDraft(event.currentTarget.value); },
              autoFocus: true,
            }),
            h('button', {
              key: 'create-submit',
              type: 'submit',
              className: 'dsh-sh-mini',
              disabled: pending['room-create'] === true || createDraft.trim().length === 0,
            }, t('room.createSubmit')),
            h('button', {
              key: 'create-cancel',
              type: 'button',
              className: 'dsh-sh-mini',
              onClick: () => {
                setCreating(false);
                setCreateDraft('');
              },
            }, t('room.cancel')),
          ]));
        } else {
          children.push(h('div', { className: 'dsh-sh-toolbar', key: 'toolbar' }, h('button', {
            type: 'button',
            className: 'dsh-sh-button dsh-sh-new',
            onClick: () => {
              setCreateDraft('');
              setCreating(true);
            },
          }, [
            h(PlusIcon, { key: 'icon', size: 14 }),
            h('span', { key: 'label' }, t('room.create')),
          ])));
        }

        const sessionMap = new Map(data.sessions.map(session => [session.id, session]));
        if (data.rooms.length === 0) {
          children.push(h('p', { className: 'dsh-sh-empty', key: 'empty' }, t('panel.empty')));
        } else {
          data.rooms.forEach((room, index) => {
            const defaultExpanded = focusSessionId !== null && room.memberIds.includes(focusSessionId);
            const expanded = expandedRooms[room.id] !== undefined ? expandedRooms[room.id] : defaultExpanded;
            children.push(h(RoomCard, {
              key: room.id,
              room,
              index,
              sessions: data.sessions,
              sessionMap,
              expanded,
              onToggle: () => {
                setExpandedRooms(current => ({ ...current, [room.id]: !expanded }));
              },
              pending,
              select,
              pause,
              renameRoom,
              deleteRoom,
              say,
              draft: drafts[room.id] || '',
              onDraftChange: (next) => {
                setDrafts(current => ({ ...current, [room.id]: next }));
              },
              focusSessionId,
              maxParticipants: data.maxParticipants,
              maxMessageChars: data.maxMessageChars,
              t,
            }));
          });
        }
      }

      return h('aside', {
        ref: panelRef,
        className: 'dsh-sh-panel',
        style,
        role: 'dialog',
        'aria-modal': 'false',
        'aria-label': t('panel.title'),
        tabIndex: -1,
      }, [
        h('header', { className: 'dsh-sh-header', key: 'header' }, [
          h('span', { className: 'dsh-sh-header-icon', key: 'icon', 'aria-hidden': 'true' }, h(LinkIcon, { size: 17 })),
          h('span', { className: 'dsh-sh-title', key: 'title' }, t('panel.title')),
          h('button', {
            key: 'close',
            ref: closeButtonRef,
            type: 'button',
            className: 'dsh-sh-close',
            'aria-label': t('panel.close'),
            title: t('panel.close'),
            onClick: dismiss,
          }, h(CloseIcon, { size: 14 })),
        ]),
        actionBanner,
        h('div', { className: 'dsh-sh-body', key: 'body' }, children),
      ]);
    }

    function SessionHubOverlay(props) {
      const snapshot = useSyncExternalStore(props.store.subscribe, props.store.get);
      return h(React.Fragment, null,
        h('style', { 'data-session-hub-style': '' }, CSS),
        h(Panel, { ...props, snapshot }));
    }

    function apply(ctx) {
      ctx.effect(() => ctx.locale.register(NS, { zh, en }), 'session-hub: locale');
      const translate = ctx.locale.bind(NS);

      const store = createStore({
        data: null,
        loading: true,
        error: null,
        actionError: null,
        pending: {},
        open: false,
        anchor: null,
        focusSessionId: null,
      });
      const api = createApi(store, translate);
      ctx.effect(() => () => { api.dispose(); }, 'session-hub: client lifetime');

      ctx.effect(() => {
        let lastBackgroundRefresh = 0;
        void api.refresh();
        const timer = window.setInterval(() => {
          if (document.visibilityState === 'hidden') return;
          const now = Date.now();
          if (store.get().open || now - lastBackgroundRefresh >= BACKGROUND_POLL_MS) {
            lastBackgroundRefresh = now;
            void api.refresh();
          }
        }, POLL_MS);
        const onFocus = () => { void api.refresh(); };
        window.addEventListener('focus', onFocus);
        return () => {
          window.clearInterval(timer);
          window.removeEventListener('focus', onFocus);
        };
      }, 'session-hub: state refresh');

      ctx.slots.inject('sidebar.workspaces.session.row.action', () => ctx.slots.register({
        name: 'sidebar.workspaces.session.row.action',
        id: 'session-hub-open',
        order: 300,
        locale: NS,
        inject: () => ({
          store,
          openPanel: api.openPanel,
          closePanel: api.closePanel,
        }),
      }, SessionHubRowButton));

      ctx.slots.inject('sidebar.session.row.trailing', () => ctx.slots.register({
        name: 'sidebar.session.row.trailing',
        id: 'session-hub-badge',
        order: 10,
        locale: NS,
        inject: () => ({ store }),
      }, SessionHubBadge));

      ctx.slots.inject('shell.overlay', () => ctx.slots.register({
        name: 'shell.overlay',
        id: 'session-hub-panel',
        locale: NS,
        inject: () => ({
          store,
          select: api.select,
          pause: api.pause,
          say: api.say,
          createRoom: api.createRoom,
          renameRoom: api.renameRoom,
          deleteRoom: api.deleteRoom,
          closePanel: api.closePanel,
          refresh: api.refresh,
        }),
      }, SessionHubOverlay));

      ctx.inject(['contextMenus'], (scope) => {
        scope.slots.inject('contextMenu.icon', () => scope.slots.register({
          name: 'contextMenu.icon',
          key: 'session-hub',
        }, SessionHubMenuIcon));

        scope.effect(() => scope.contextMenus.register({
          id: 'session.session-hub',
          target: 'session',
          order: 500,
          observe: () => [scope.locale, store],
          resolve: (target) => {
            const snapshot = store.get();
            if (snapshot.data !== null && snapshot.data.archivedSessionIds.includes(target.sessionId)) return [];
            return [{
              id: 'session-hub.open',
              label: scope.locale.bind(NS)('menu.open'),
              icon: { key: 'session-hub' },
              run: () => { api.openPanel(undefined, target.sessionId); },
            }];
          },
        }), 'session-hub: session menu');
      });
    }

    return {
      inject: ['slots', 'locale'],
      apply,
    };
  },
});
