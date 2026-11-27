/**
 * Group membership helpers shared by the group routes and the per-project
 * member routes. A project can be shared before its backing group exists, so
 * both entry points must invite members with exactly the same rules.
 */
import { randomUUID } from 'node:crypto';
import { db, type GroupRecord, type GroupMembershipRecord, type UserRecord } from '../db/store.js';
import { AppError, badRequest, notFound } from '../lib/errors.js';
import type { GroupMember } from '../types/api.js';
import { now } from './board.service.js';

export function ownerOf(group: GroupRecord): UserRecord | undefined {
  return db.data.users.find((user) => user.id === group.ownerId);
}

export function toMember(user: UserRecord, role: GroupMember['role'], addedAt: string): GroupMember {
  return { userId: user.id, name: user.name, email: user.email, role, addedAt };
}

/** The group's members: owner first, then members by the date they were added. */
export function memberList(group: GroupRecord): GroupMember[] {
  const members: GroupMember[] = [];
  const owner = ownerOf(group);
  if (owner) members.push(toMember(owner, 'owner', group.createdAt));
  const memberships = db.data.memberships
    .filter((item) => item.groupId === group.id)
    .sort((a, b) => a.addedAt.localeCompare(b.addedAt));
  for (const membership of memberships) {
    const user = db.data.users.find((item) => item.id === membership.userId);
    if (user) members.push(toMember(user, 'member', membership.addedAt));
  }
  return members;
}

/** Adds an existing account to a group by email. */
export function inviteMember(group: GroupRecord, email: string): GroupMember {
  const invitee = db.data.users.find((item) => item.email === email);
  if (!invitee) {
    throw badRequest('No Kanbot account uses this email address.', 'email');
  }
  if (invitee.id === group.ownerId) {
    throw badRequest('You are already the owner of this group.', 'email');
  }
  if (db.data.memberships.some((item) => item.groupId === group.id && item.userId === invitee.id)) {
    throw new AppError(409, 'CONFLICT', `${invitee.name} is already a member of this group.`, [
      { path: 'email', message: 'This user is already a member' },
    ]);
  }
  const membership: GroupMembershipRecord = {
    groupId: group.id,
    userId: invitee.id,
    role: 'member',
    addedAt: now(),
  };
  db.write((data) => {
    data.memberships.push(membership);
    group.updatedAt = now();
  });
  return toMember(invitee, 'member', membership.addedAt);
}

/**
 * Removes a non-owner member from a group. Callers must authorize the action
 * first; the owner is a group field, not a membership, so it can never be
 * removed here. Presence eviction is the caller's responsibility.
 */
export function removeMember(group: GroupRecord, userId: string): void {
  if (userId === group.ownerId) {
    throw badRequest('The group owner cannot be removed.');
  }
  if (!db.data.memberships.some((item) => item.groupId === group.id && item.userId === userId)) {
    throw notFound('Member');
  }
  db.write((data) => {
    data.memberships = data.memberships.filter(
      (item) => !(item.groupId === group.id && item.userId === userId),
    );
    group.updatedAt = now();
  });
}

/**
 * Builds a group record without persisting it. Auto groups are created in the
 * same write as the project that owns them, so a crash can never leave an
 * orphaned empty group behind.
 */
export function newGroup(ownerId: string, name: string, auto = false): GroupRecord {
  return {
    id: randomUUID(),
    name,
    description: '',
    ownerId,
    ...(auto ? { auto: true } : {}),
    createdAt: now(),
    updatedAt: now(),
  };
}
