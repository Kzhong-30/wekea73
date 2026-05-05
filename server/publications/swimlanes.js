// ============================================================================
// Swimlanes Publications
// ============================================================================

import { Meteor } from 'meteor/meteor';
import { Match, check } from 'meteor/check';
import {
  Swimlanes,
  Boards,
  Lists,
  Cards,
} from '/imports/startup/shared-models';

import { allowIsBoardMember } from '/server/lib/utils';

// ============================================================================
// Swimlanes by Board Publication
// ============================================================================

Meteor.publish('swimlanes', function (boardId, options = {}) {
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

  const { includeArchived = false } = options;

  const selector = {
    boardId,
  };

  if (!includeArchived) {
    selector.archived = { $ne: true };
  }

  return Swimlanes.find(selector, { sort: { sort: 1 } });
});

// ============================================================================
// Single Swimlane Publication
// ============================================================================

Meteor.publish('swimlane', function (swimlaneId) {
  check(swimlaneId, String);

  const userId = this.userId;

  if (!userId) {
    return this.ready();
  }

  const swimlane = Swimlanes.findOne(swimlaneId);
  if (!swimlane) {
    return this.ready();
  }

  const board = Boards.findOne(swimlane.boardId);
  if (!board) {
    return this.ready();
  }

  if (!allowIsBoardMember(userId, board)) {
    return this.ready();
  }

  // Swimlane itself
  const swimlaneCursor = Swimlanes.find({ _id: swimlaneId });

  // Lists in this swimlane
  const listsCursor = Lists.find(
    {
      swimlaneId,
      archived: { $ne: true },
    },
    { sort: { sort: 1 } },
  );

  // Cards in this swimlane
  const cardsCursor = Cards.find(
    {
      swimlaneId,
      archived: { $ne: true },
    },
    { sort: { sort: 1 } },
  );

  return [swimlaneCursor, listsCursor, cardsCursor];
});

// ============================================================================
// Archived Swimlanes Publication
// ============================================================================

Meteor.publish('archivedSwimlanes', function (boardId) {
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

  return Swimlanes.find(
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
// Default Swimlane Publication
// ============================================================================

Meteor.publish('defaultSwimlane', function (boardId) {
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

  // Find the first swimlane (usually the default one)
  return Swimlanes.find(
    {
      boardId,
      archived: { $ne: true },
    },
    {
      sort: { sort: 1 },
      limit: 1,
    },
  );
});
