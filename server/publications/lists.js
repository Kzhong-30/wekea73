// ============================================================================
// Lists Publications
// ============================================================================

import { Meteor } from 'meteor/meteor';
import { Match, check } from 'meteor/check';
import { Lists, Boards, Cards } from '/imports/startup/shared-models';

import {
  allowIsBoardMember,
  allowIsBoardMemberWithWriteAccess,
} from '/server/lib/utils';

// ============================================================================
// Lists by Board Publication
// ============================================================================

Meteor.publish('lists', function (boardId, options = {}) {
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

  const { includeArchived = false, swimlaneId = null } = options;

  const selector = {
    boardId,
  };

  if (!includeArchived) {
    selector.archived = { $ne: true };
  }

  if (swimlaneId) {
    selector.swimlaneId = swimlaneId;
  }

  return Lists.find(selector, { sort: { sort: 1 } });
});

// ============================================================================
// Single List Publication
// ============================================================================

Meteor.publish('list', function (listId) {
  check(listId, String);

  const userId = this.userId;

  if (!userId) {
    return this.ready();
  }

  const list = Lists.findOne(listId);
  if (!list) {
    return this.ready();
  }

  const board = Boards.findOne(list.boardId);
  if (!board) {
    return this.ready();
  }

  if (!allowIsBoardMember(userId, board)) {
    return this.ready();
  }

  // List itself
  const listCursor = Lists.find({ _id: listId });

  // Cards in this list
  const cardsCursor = Cards.find(
    {
      listId,
      archived: { $ne: true },
    },
    { sort: { sort: 1 } },
  );

  return [listCursor, cardsCursor];
});

// ============================================================================
// Archived Lists Publication
// ============================================================================

Meteor.publish('archivedLists', function (boardId) {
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

  return Lists.find(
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
// Lists with WIP Limit
// ============================================================================

Meteor.publish('listsWithWipLimit', function (boardId) {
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

  return Lists.find(
    {
      boardId,
      archived: { $ne: true },
      wipLimit: { $exists: true, $ne: null },
    },
    {
      sort: { sort: 1 },
    },
  );
});
