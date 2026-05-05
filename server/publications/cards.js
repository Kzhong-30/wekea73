// ============================================================================
// Cards Publications
// ============================================================================

import { Meteor } from 'meteor/meteor';
import { Match, check } from 'meteor/check';
import {
  Cards,
  Lists,
  Boards,
  CardComments,
  Checklists,
  ChecklistItems,
} from '/imports/startup/shared-models';

import { allowIsBoardMember } from '/server/lib/utils';

// ============================================================================
// Card Publication
// ============================================================================

Meteor.publish('card', function (cardId) {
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

  // Card itself
  const cardCursor = Cards.find({ _id: cardId });

  // Card comments
  const commentsCursor = CardComments.find({ cardId });

  // Checklists
  const checklistsCursor = Checklists.find({ cardId });

  // Checklist items
  const checklistIds = Checklists.find({ cardId }).map((c) => c._id);
  const checklistItemsCursor = ChecklistItems.find({
    checklistId: { $in: checklistIds },
  });

  return [cardCursor, commentsCursor, checklistsCursor, checklistItemsCursor];
});

// ============================================================================
// Cards by Board Publication
// ============================================================================

Meteor.publish('cards', function (boardId, options = {}) {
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

  const { includeArchived = false, swimlaneId = null, listId = null } = options;

  const selector = {
    boardId,
  };

  if (!includeArchived) {
    selector.archived = { $ne: true };
  }

  if (swimlaneId) {
    selector.swimlaneId = swimlaneId;
  }

  if (listId) {
    selector.listId = listId;
  }

  return Cards.find(selector, { sort: { sort: 1 } });
});

// ============================================================================
// Archived Cards Publication
// ============================================================================

Meteor.publish('archivedCards', function (boardId) {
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

  return Cards.find(
    {
      boardId,
      archived: true,
    },
    {
      sort: { modifiedAt: -1 },
    },
  );
});

// ============================================================================
// Subtasks Publication
// ============================================================================

Meteor.publish('subtasks', function (parentCardId) {
  check(parentCardId, String);

  const userId = this.userId;

  if (!userId) {
    return this.ready();
  }

  const parentCard = Cards.findOne(parentCardId);
  if (!parentCard) {
    return this.ready();
  }

  const board = Boards.findOne(parentCard.boardId);
  if (!board) {
    return this.ready();
  }

  if (!allowIsBoardMember(userId, board)) {
    return this.ready();
  }

  return Cards.find(
    {
      parentId: parentCardId,
      archived: { $ne: true },
    },
    {
      sort: { sortOfSubtask: 1 },
    },
  );
});

// ============================================================================
// Cards with Due Dates Publication
// ============================================================================

Meteor.publish('cardsDueSoon', function (boardId, days = 7) {
  check(boardId, String);
  check(days, Match.Maybe(Number));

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

  const now = new Date();
  const future = new Date(now.getTime() + days * 24 * 60 * 60 * 1000);

  return Cards.find(
    {
      boardId,
      archived: { $ne: true },
      dueAt: {
        $gte: now,
        $lte: future,
      },
    },
    {
      sort: { dueAt: 1 },
    },
  );
});

// ============================================================================
// My Cards Publication (cards assigned to current user)
// ============================================================================

Meteor.publish('myCards', function (boardId) {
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

  return Cards.find(
    {
      boardId,
      archived: { $ne: true },
      members: userId,
    },
    {
      sort: { modifiedAt: -1 },
    },
  );
});
