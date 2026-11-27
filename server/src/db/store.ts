import { existsSync, mkdirSync, readFileSync, statSync } from 'node:fs';
import { rename, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { env } from '../config/env.js';
import type {
  GroupRole,
  ProjectIcon,
  ProjectStatus,
  SprintStats,
  SprintStatus,
  SprintSummary,
  StoryPoints,
  TodoPriority,
  TodoStatus,
  TodoSubtask,
  TodoType,
} from '../types/api.js';
import { DEFAULT_PROJECT_STATUSES } from '../types/api.js';

// ── Records (internal shapes — convert with serializers before sending) ──

export interface UserRecord {
  id: string;
  name: string;
  email: string;
  passwordHash: string;
  createdAt: string;
}

export interface GroupRecord {
  id: string;
  name: string;
  description: string;
  /** The Group Owner. Owners are not duplicated in `memberships`. */
  ownerId: string;
  /**
   * True for the group Kanbot creates automatically for a project. Its name
   * follows the project, it is removed with its last project, and it is not
   * exposed as a manually managed group.
   */
  auto?: boolean;
  createdAt: string;
  updatedAt: string;
}

/** A non-owner member of a group. The owner is derived from `GroupRecord.ownerId`. */
export interface GroupMembershipRecord {
  groupId: string;
  userId: string;
  role: GroupRole;
  addedAt: string;
}

export interface ProjectRecord {
  id: string;
  userId: string;
  /** null = personal project. Otherwise every member of this group can access it. */
  groupId: string | null;
  name: string;
  key: string;
  description: string;
  /** Background image id from the shipped assets, or null. */
  background: string | null;
  /** Icon key rendered by the frontend. */
  icon: ProjectIcon;
  /** Ordered board columns owned by this project. */
  statuses: ProjectStatus[];
  /** Next number for todo keys (KAN-<n>). */
  nextTodoNumber: number;
  /** Next number for default sprint names (Sprint <n>). */
  nextSprintNumber: number;
  createdAt: string;
  updatedAt: string;
}

export interface SprintRecord {
  id: string;
  projectId: string;
  name: string;
  goal: string;
  startDate: string | null;
  endDate: string | null;
  status: SprintStatus;
  startedAt: string | null;
  completedAt: string | null;
  /** Snapshot taken when the sprint is completed. */
  completedStats: (SprintStats & { carriedOver: number }) | null;
  summary: SprintSummary | null;
  createdAt: string;
  updatedAt: string;
}

export interface TodoRecord {
  id: string;
  projectId: string;
  sprintId: string | null;
  key: string;
  title: string;
  description: string;
  type: TodoType;
  status: TodoStatus;
  priority: TodoPriority;
  storyPoints: StoryPoints | null;
  labels: string[];
  subtasks: TodoSubtask[];
  dueDate: string | null;
  order: number;
  createdAt: string;
  updatedAt: string;
  completedAt: string | null;
}

export interface Data {
  users: UserRecord[];
  groups: GroupRecord[];
  memberships: GroupMembershipRecord[];
  projects: ProjectRecord[];
  sprints: SprintRecord[];
  todos: TodoRecord[];
}

const empty = (): Data => ({
  users: [],
  groups: [],
  memberships: [],
  projects: [],
  sprints: [],
  todos: [],
});

/**
 * A tiny JSON-file database. All reads/writes happen in memory; every
 * `write()` schedules an atomic flush to disk (write temp file → rename).
 *
 * The Express API and the standalone MCP server are separate processes sharing
 * one file. `syncFromDisk()` makes the API notice writes made by the MCP
 * process (and `write()` calls it first, so an API write never reverts them).
 */
class JsonStore {
  private readonly file = resolve(env.DATA_FILE);
  private flushing: Promise<void> = Promise.resolve();
  private dirty = false;
  /** True while a flush loop is writing the current snapshot. */
  private inFlight = false;
  /** mtime/size of the file version this snapshot was loaded from or wrote. */
  private signature: string | null = null;
  data: Data;

  constructor() {
    mkdirSync(dirname(this.file), { recursive: true });
    this.data = empty();
    this.reload();
  }

  /** Absolute path of the backing JSON file. */
  get filePath(): string {
    return this.file;
  }

  /** mtime + size of the file, or null when it does not exist yet. */
  private diskSignature(): string | null {
    try {
      const info = statSync(this.file);
      return `${info.mtimeMs}:${info.size}`;
    } catch {
      return null;
    }
  }

  /**
   * Refresh the snapshot when another process (the standalone MCP server)
   * wrote the file after this process last read or wrote it.
   *
   * The API server keeps the data in memory, so without this an MCP-created
   * project/todo stays invisible until a restart — and the next API write
   * would overwrite it. Skipped while this process has pending writes, since
   * those changes are newer than what is on disk.
   *
   * Returns true when the snapshot was replaced.
   */
  syncFromDisk(): boolean {
    if (this.inFlight || this.dirty) return false;
    const signature = this.diskSignature();
    if (signature === this.signature) return false;
    this.reload();
    return true;
  }

  /**
   * Replace the in-memory snapshot with the current contents of the file.
   *
   * Used by the standalone MCP process so it never serves (or writes) an
   * hours-old snapshot. Call `await db.flush()` first when this process has
   * pending writes, otherwise an in-flight flush could race with the reload.
   */
  reload(): void {
    if (!existsSync(this.file)) {
      this.data = empty();
      this.migrate();
      this.signature = null;
      return;
    }
    let parsed: unknown;
    try {
      parsed = JSON.parse(readFileSync(this.file, 'utf8'));
    } catch (err) {
      const reason = err instanceof Error ? err.message : String(err);
      throw new Error(`Cannot read the Kanbot database (${this.file}): invalid JSON. ${reason}`);
    }
    if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) {
      throw new Error(`Cannot read the Kanbot database (${this.file}): expected a JSON object.`);
    }
    this.data = { ...empty(), ...(parsed as Partial<Data>) };
    this.migrate();
    this.signature = this.diskSignature();
  }

  /**
   * Older data files predate configurable statuses, backgrounds and icons.
   * Fill sensible defaults in memory so every request sees a complete project.
   */
  private migrate() {
    if (!Array.isArray(this.data.groups)) this.data.groups = [];
    if (!Array.isArray(this.data.memberships)) this.data.memberships = [];
    for (const project of this.data.projects) {
      if (!Array.isArray(project.statuses) || project.statuses.length === 0) {
        project.statuses = DEFAULT_PROJECT_STATUSES.map((status) => ({ ...status }));
      } else {
        project.statuses = [...project.statuses].sort((a, b) => a.order - b.order);
      }
      if (project.background === undefined) project.background = null;
      if (!project.icon) project.icon = 'layers';
      // Data files written before v1.2 have no groups; every project is personal.
      if (project.groupId === undefined) project.groupId = null;
    }
    // Data files written before subtasks existed get an empty checklist.
    for (const todo of this.data.todos) {
      if (!Array.isArray(todo.subtasks)) todo.subtasks = [];
    }
  }

  /** Mutate data, then persist. Returns whatever the mutator returns. */
  write<T>(mutate: (data: Data) => T): T {
    // Pick up MCP changes before mutating, so this write does not write our
    // older snapshot back over them.
    this.syncFromDisk();
    const result = mutate(this.data);
    this.scheduleFlush();
    return result;
  }

  /** Replace everything (used by the seed script). */
  reset(data: Data = empty()) {
    this.data = data;
    this.scheduleFlush();
  }

  /** Resolves once everything written so far is on disk. */
  async flush(): Promise<void> {
    await this.flushing;
  }

  private scheduleFlush() {
    this.dirty = true;
    if (this.inFlight) return;
    this.inFlight = true;
    this.flushing = this.flushing.then(async () => {
      try {
        // Writes that arrive while a flush is in progress just set `dirty`
        // again, and this loop persists the newest snapshot on the next pass.
        while (this.dirty) {
          this.dirty = false;
          const tmp = `${this.file}.tmp`;
          await writeFile(tmp, JSON.stringify(this.data, null, 2));
          await rename(tmp, this.file);
          this.signature = this.diskSignature();
        }
      } finally {
        this.inFlight = false;
      }
    });
  }
}

export const db = new JsonStore();
