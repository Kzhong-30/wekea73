// ============================================================================
// Activities Publications
// ============================================================================

import { Meteor } from 'meteor/meteor';
import { Match, check } from 'meteor/check';
import { Activities, Boards, Cards } from '/imports/startup/shared-models';

import { allowIsBoardMember } from '/server/lib/utils';

// ============================================================================
// Activities by Board Publication
// ============================================================================

Meteor.publish('activities', function (boardId, options = {}) {
  check(boardId, String);
  check(options, Match.Maybe(Object));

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

  const { limit = 100, cardId = null, activityType = null } = options;

  const selector = {
    boardId,
  };

  if (cardId) {
    selector.cardId = cardId;
  }

  if (activityType) {
    selector.activityType = activityType;
  }

  return Activities.find(selector, {
    sort: { createdAt: -1 },
    limit,
  });
});

// ============================================================================
// Recent Activities Publication
// ============================================================================

Meteor.publish('recentActivities', function (boardId, hours = 24) {
  check(boardId, String);
  check(hours, Match.Maybe(Number));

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

  const since = new Date(Date.now() - hours * 60 * 60 * 1000);

  return Activities.find(
    {
      boardId,
      createdAt: { $gte: since },
    },
    {
      sort: { createdAt: -1 },
    },
  );
});

// ============================================================================
// User Activities Publication
// ============================================================================

Meteor.publish('userActivities', function (userId) {
  check(userId, String);

  const currentUserId = this.userId;

  if (!currentUserId) {
    return this.ready();
  }

  // Get all boards the current user is a member of
  const boards = Boards.find({
    $or: [
      { permission: 'public' },
      {
        members: {
          $elemMatch: { userId: currentUserId, isActive: { $ne: false } },
        },
      },
    ],
  }).fetch();

  const boardIds = boards.map((b) => b._id);

  return Activities.find(
    {
      userId,
      boardId: { $in: boardIds },
    },
    {
      sort: { createdAt: -1 },
      limit: 50,
    },
  );
});

// ============================================================================
// Activities by Card Publication
// ============================================================================

Meteor.publish('cardActivities', function (cardId) {
  check(cardId, String);

  const userId = this.userId;

  if (!userId) {
    return this.ready();
  }

  const card = Cards.findOne(cardId);
  if (!card) {
    return this.ready();
  }

  const board = Boards.findOne(card.boardId);
  if (!board) {
    return this.ready();
  }

  if (!allowIsBoardMember(userId, board)) {
    return this.ready();
  }

  return Activities.find(
    {
      cardId,
    },
    {
      sort: { createdAt: -1 },
    },
  );
});
