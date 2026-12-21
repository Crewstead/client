import type { MachineView, ProjectRules } from '@crewstead/core/protocol';
import { request } from '#lib/api.ts';
import { ago } from '#lib/components/plan-usage.ts';

/** Computers connected through the Crewstead app on them. The token is returned only once. */
export const machines = {
  list: () => request<MachineView[]>('/machines'),
  create: (name: string) =>
    request<{ machine: MachineView; token: string }>('/machines', {
      method: 'POST',
      body: JSON.stringify({ name }),
    }),
  remove: (id: string) => request(`/machines/${id}`, { method: 'DELETE' }),
};

/** Projects on one computer: added there, restricted or removed from here. */
export const computerProjects = {
  update: (machineId: string, projectId: string, patch: { rules?: Partial<ProjectRules> }) =>
    request(`/machines/${machineId}/projects/${projectId}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    }),
  remove: (machineId: string, projectId: string) =>
    request(`/machines/${machineId}/projects/${projectId}`, { method: 'DELETE' }),
  /** "<machine id>:<project id>" → workspace, for projects not in Personal. */
  workspaces: () => request<Record<string, string>>('/machines/project-workspaces'),
  /** Moves a project to another workspace: only that workspace's chats can use it. */
  move: (machineId: string, projectId: string, context: string) =>
    request(`/machines/${machineId}/projects/${projectId}/workspace`, {
      method: 'PUT',
      body: JSON.stringify({ context }),
    }),
  /** Narrows or turns off whole-computer chats; turning them on happens at the computer. */
  computer: (
    machineId: string,
    patch: { enabled?: false; commands?: boolean; browser?: boolean; terminals?: false },
  ) => request(`/machines/${machineId}/computer`, { method: 'PATCH', body: JSON.stringify(patch) }),
};

/** Claude Code accounts on one computer. Signing in happens in that computer's browser. */
export const claudeAccounts = {
  add: (machineId: string, name: string, mode: 'usual' | 'new') =>
    request(`/machines/${machineId}/claude-accounts`, {
      method: 'POST',
      body: JSON.stringify({ name, mode }),
    }),
  login: (machineId: string, account: string) =>
    request(`/machines/${machineId}/claude-accounts/${account}/login`, { method: 'POST' }),
  /** The code Anthropic's page showed, for the hub's own service's waiting sign-in. */
  code: (machineId: string, account: string, code: string) =>
    request(`/machines/${machineId}/claude-accounts/${account}/code`, {
      method: 'POST',
      body: JSON.stringify({ code }),
    }),
  rename: (machineId: string, account: string, name: string) =>
    request(`/machines/${machineId}/claude-accounts/${account}`, {
      method: 'PATCH',
      body: JSON.stringify({ name }),
    }),
  remove: (machineId: string, account: string) =>
    request(`/machines/${machineId}/claude-accounts/${account}`, { method: 'DELETE' }),
};

/** Antigravity accounts on one computer: each signs in by pasting the code from Google's page. */
export const agyAccounts = {
  add: (machineId: string, name: string) =>
    request(`/machines/${machineId}/agy-accounts`, {
      method: 'POST',
      body: JSON.stringify({ name }),
    }),
  login: (machineId: string, account: string) =>
    request(`/machines/${machineId}/agy-accounts/${account}/login`, { method: 'POST' }),
  code: (machineId: string, account: string, code: string) =>
    request(`/machines/${machineId}/agy-accounts/${account}/code`, {
      method: 'POST',
      body: JSON.stringify({ code }),
    }),
  rename: (machineId: string, account: string, name: string) =>
    request(`/machines/${machineId}/agy-accounts/${account}`, {
      method: 'PATCH',
      body: JSON.stringify({ name }),
    }),
  remove: (machineId: string, account: string) =>
    request(`/machines/${machineId}/agy-accounts/${account}`, { method: 'DELETE' }),
};

/** A computer's state in a few words: "Online", or "Offline · last seen 3 h ago". */
export function machineState(machine: MachineView, now = new Date()) {
  if (machine.online) return 'Online';
  return machine.lastSeen
    ? `Offline · last seen ${ago(machine.lastSeen, now)}`
    : 'Offline · never connected';
}
