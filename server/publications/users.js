// ============================================================================
// Users Publications
// ============================================================================

import { Meteor } from 'meteor/meteor';
import { Match, check } from 'meteor/check';
import { Users, Boards } from '/imports/startup/shared-models';

import { allowIsBoardMember, isAdmin } from '/server/lib/utils';

// ============================================================================
// User Data Publication (for current user)
// ============================================================================

Meteor.publish('userData', function () {
  const userId = this.userId;

  if (!userId) {
    return this.ready();
  }

  return Meteor.users.find(
    { _id: userId },
    {
      fields: {
        username: 1,
        emails: 1,
        profile: 1,
        isAdmin: 1,
        createdAt: 1,
        services: 1,
      },
    },
  );
});

// ============================================================================
// Board Members Publication
// ============================================================================

Meteor.publish('boardMembers', function (boardId) {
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
        'profile.name': 1,
        'profile.initials': 1,
        'profile.avatarUrl': 1,
        'profile.isAdmin': 1,
      },
    },
  );
});

// ============================================================================
// Users for Admin Publication
// ============================================================================

Meteor.publish('allUsers', function (options = {}) {
  check(options, Match.Maybe(Object));

  const userId = this.userId;

  if (!userId || !isAdmin(userId)) {
    return this.ready();
  }

  const {
    search = '',
    limit = 50,
    skip = 0,
    sortField = 'createdAt',
    sortDirection = -1,
  } = options;

  const selector = {};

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
      emails: 1,
      profile: 1,
      isAdmin: 1,
      createdAt: 1,
      lastLogin: 1,
    },
    sort: { [sortField]: sortDirection },
    limit,
    skip,
  });
});

// ============================================================================
// User Profile Publication
// ============================================================================

Meteor.publish('userProfile', function (userId) {
  check(userId, String);

  const currentUserId = this.userId;

  if (!currentUserId) {
    return this.ready();
  }

  // Admin can see any profile
  if (isAdmin(currentUserId)) {
    return Users.find(
      { _id: userId },
      {
        fields: {
          username: 1,
          emails: 1,
          profile: 1,
          isAdmin: 1,
          createdAt: 1,
        },
      },
    );
  }

  // Regular users can see public profile info
  return Users.find(
    { _id: userId },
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
// Users for Board Selection Publication
// ============================================================================

Meteor.publish('usersForBoard', function (boardId) {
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

  // Get all users in the system (for adding members)
  // But limit to important fields
  return Users.find(
    {},
    {
      fields: {
        username: 1,
        'profile.name': 1,
        'profile.initials': 1,
        'profile.avatarUrl': 1,
      },
      limit: 100,
    },
  );
});
