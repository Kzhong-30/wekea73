// ============================================================================
// People Publications
// ============================================================================

import { Meteor } from 'meteor/meteor';
import { Match, check } from 'meteor/check';
import { Users, Boards } from '/imports/startup/shared-models';

import {
  allowIsBoardMember,
  allowIsBoardAdmin,
  isAdmin,
} from '/server/lib/utils';

// ============================================================================
// People on Board Publication
// ============================================================================

Meteor.publish('people', function (boardId) {
  check(boardId, String);

  const userId = this.userId;

  if (!userId) {
    return this.ready();
  }

  const board = Boards.findOne(boardId);
  if (!board) {
    return this.ready();
  }

  if (!allowIsBoardMember(userId, board)) {
    return this.ready();
  }

  const memberIds = board.members ? board.members.map((m) => m.userId) : [];

  return Users.find(
    { _id: { $in: memberIds } },
    {
      fields: {
        username: 1,
        emails: 1,
        profile: 1,
        isAdmin: 1,
        createdAt: 1,
        lastLogin: 1,
      },
    },
  );
});

// ============================================================================
// Active Members Publication
// ============================================================================

Meteor.publish('activeMembers', function (boardId) {
  check(boardId, String);

  const userId = this.userId;

  if (!userId) {
    return this.ready();
  }

  const board = Boards.findOne(boardId);
  if (!board) {
    return this.ready();
  }

  if (!allowIsBoardMember(userId, board)) {
    return this.ready();
  }

  const activeMemberIds = board.members
    ? board.members.filter((m) => m.isActive !== false).map((m) => m.userId)
    : [];

  return Users.find(
    { _id: { $in: activeMemberIds } },
    {
      fields: {
        username: 1,
        'profile.name': 1,
        'profile.initials': 1,
        'profile.avatarUrl': 1,
      },
    },
  );
});

// ============================================================================
// Board Admins Publication
// ============================================================================

Meteor.publish('boardAdmins', function (boardId) {
  check(boardId, String);

  const userId = this.userId;

  if (!userId) {
    return this.ready();
  }

  const board = Boards.findOne(boardId);
  if (!board) {
    return this.ready();
  }

  if (!allowIsBoardMember(userId, board)) {
    return this.ready();
  }

  const adminIds = board.members
    ? board.members
        .filter((m) => m.isAdmin === true && m.isActive !== false)
        .map((m) => m.userId)
    : [];

  return Users.find(
    { _id: { $in: adminIds } },
    {
      fields: {
        username: 1,
        'profile.name': 1,
        'profile.initials': 1,
        'profile.avatarUrl': 1,
      },
    },
  );
});

// ============================================================================
// Users to Invite Publication
// ============================================================================

Meteor.publish('usersToInvite', function (boardId, search = '') {
  check(boardId, String);
  check(search, Match.Maybe(String));

  const userId = this.userId;

  if (!userId) {
    return this.ready();
  }

  const board = Boards.findOne(boardId);
  if (!board) {
    return this.ready();
  }

  if (!allowIsBoardAdmin(userId, board)) {
    return this.ready();
  }

  const currentMemberIds = board.members
    ? board.members.map((m) => m.userId)
    : [];

  const selector = {
    _id: { $nin: currentMemberIds },
  };

  if (search) {
    selector.$or = [
      { username: { $regex: search, $options: 'i' } },
      { 'profile.name': { $regex: search, $options: 'i' } },
      { 'emails.address': { $regex: search, $options: 'i' } },
    ];
  }

  return Users.find(selector, {
    fields: {
      username: 1,
      'profile.name': 1,
      'profile.initials': 1,
      'profile.avatarUrl': 1,
      emails: 1,
    },
    limit: 50,
  });
});
