// ============================================================================
// Swimlanes Methods
// ============================================================================

import { Meteor } from 'meteor/meteor';
import { Match, check } from 'meteor/check';
import {
  Swimlanes,
  Boards,
  Lists,
  Cards,
  Activities,
} from '/imports/startup/shared-models';

import { allowIsBoardMemberWithWriteAccess } from '/server/lib/utils';

// ============================================================================
// Create Swimlane
// ============================================================================

Meteor.methods({
  'swimlanes.create'(boardId, title, options = {}) {
    check(boardId, String);
    check(title, String);
    check(options, Match.Maybe(Object));

    const userId = this.userId;

    if (!userId) {
      throw new Meteor.Error('error-not-authorized', 'Not authorized');
    }

    const board = Boards.findOne(boardId);
    if (!board) {
      throw new Meteor.Error('error-board-not-found', 'Board not found');
    }

    if (!allowIsBoardMemberWithWriteAccess(userId, board)) {
      throw new Meteor.Error('error-not-allowed', 'Not allowed');
    }

    const { sort = null } = options;

    // Calculate sort if not provided
    let swimlaneSort = sort;
    if (swimlaneSort === null) {
      const lastSwimlane = Swimlanes.findOne(
        { boardId, archived: { $ne: true } },
        { sort: { sort: -1 } },
      );
      swimlaneSort = lastSwimlane ? lastSwimlane.sort + 1 : 1;
    }

    const swimlaneId = Swimlanes.insert({
      boardId,
      title,
      sort: swimlaneSort,
      createdAt: new Date(),
      modifiedAt: new Date(),
    });

    Activities.insert({
      activityType: 'createSwimlane',
      boardId,
      swimlaneId,
      userId,
      createdAt: new Date(),
    });

    return swimlaneId;
  },

  // ==========================================================================
  // Update Swimlane
  // ==========================================================================

  'swimlanes.update'(swimlaneId, updates) {
    check(swimlaneId, String);
    check(updates, Object);

    const userId = this.userId;

    if (!userId) {
      throw new Meteor.Error('error-not-authorized', 'Not authorized');
    }

    const swimlane = Swimlanes.findOne(swimlaneId);
    if (!swimlane) {
      throw new Meteor.Error('error-swimlane-not-found', 'Swimlane not found');
    }

    const board = Boards.findOne(swimlane.boardId);
    if (!board) {
      throw new Meteor.Error('error-board-not-found', 'Board not found');
    }

    if (!allowIsBoardMemberWithWriteAccess(userId, board)) {
      throw new Meteor.Error('error-not-allowed', 'Not allowed');
    }

    const allowedUpdates = {};
    const allowedFields = ['title', 'sort'];

    Object.keys(updates).forEach((key) => {
      if (allowedFields.includes(key)) {
        allowedUpdates[key] = updates[key];
      }
    });

    if (Object.keys(allowedUpdates).length === 0) {
      return;
    }

    allowedUpdates.modifiedAt = new Date();

    Swimlanes.update(swimlaneId, { $set: allowedUpdates });

    Activities.insert({
      activityType: 'updateSwimlane',
      boardId: swimlane.boardId,
      swimlaneId,
      userId,
      details: { fields: Object.keys(allowedUpdates) },
      createdAt: new Date(),
    });
  },

  // ==========================================================================
  // Move Swimlane
  // ==========================================================================

  'swimlanes.move'(swimlaneId, newSort) {
    check(swimlaneId, String);
    check(newSort, Number);

    const userId = this.userId;

    if (!userId) {
      throw new Meteor.Error('error-not-authorized', 'Not authorized');
    }

    const swimlane = Swimlanes.findOne(swimlaneId);
    if (!swimlane) {
      throw new Meteor.Error('error-swimlane-not-found', 'Swimlane not found');
    }

    const board = Boards.findOne(swimlane.boardId);
    if (!board) {
      throw new Meteor.Error('error-board-not-found', 'Board not found');
    }

    if (!allowIsBoardMemberWithWriteAccess(userId, board)) {
      throw new Meteor.Error('error-not-allowed', 'Not allowed');
    }

    Swimlanes.update(swimlaneId, {
      $set: {
        sort: newSort,
        modifiedAt: new Date(),
      },
    });

    Activities.insert({
      activityType: 'moveSwimlane',
      boardId: swimlane.boardId,
      swimlaneId,
      userId,
      details: { newSort },
      createdAt: new Date(),
    });
  },

  // ==========================================================================
  // Archive Swimlane
  // ==========================================================================

  'swimlanes.archive'(swimlaneId) {
    check(swimlaneId, String);

    const userId = this.userId;

    if (!userId) {
      throw new Meteor.Error('error-not-authorized', 'Not authorized');
    }

    const swimlane = Swimlanes.findOne(swimlaneId);
    if (!swimlane) {
      throw new Meteor.Error('error-swimlane-not-found', 'Swimlane not found');
    }

    const board = Boards.findOne(swimlane.boardId);
    if (!board) {
      throw new Meteor.Error('error-board-not-found', 'Board not found');
    }

    if (!allowIsBoardMemberWithWriteAccess(userId, board)) {
      throw new Meteor.Error('error-not-allowed', 'Not allowed');
    }

    Swimlanes.update(swimlaneId, {
      $set: {
        archived: true,
        modifiedAt: new Date(),
      },
    });

    // Archive all lists in this swimlane
    Lists.update(
      { swimlaneId },
      {
        $set: {
          archived: true,
          modifiedAt: new Date(),
        },
      },
      { multi: true },
    );

    // Archive all cards in this swimlane
    Cards.update(
      { swimlaneId },
      {
        $set: {
          archived: true,
          modifiedAt: new Date(),
        },
      },
      { multi: true },
    );

    Activities.insert({
      activityType: 'archiveSwimlane',
      boardId: swimlane.boardId,
      swimlaneId,
      userId,
      createdAt: new Date(),
    });
  },

  // ==========================================================================
  // Restore Swimlane
  // ==========================================================================

  'swimlanes.restore'(swimlaneId) {
    check(swimlaneId, String);

    const userId = this.userId;

    if (!userId) {
      throw new Meteor.Error('error-not-authorized', 'Not authorized');
    }

    const swimlane = Swimlanes.findOne(swimlaneId);
    if (!swimlane) {
      throw new Meteor.Error('error-swimlane-not-found', 'Swimlane not found');
    }

    const board = Boards.findOne(swimlane.boardId);
    if (!board) {
      throw new Meteor.Error('error-board-not-found', 'Board not found');
    }

    if (!allowIsBoardMemberWithWriteAccess(userId, board)) {
      throw new Meteor.Error('error-not-allowed', 'Not allowed');
    }

    Swimlanes.update(swimlaneId, {
      $set: {
        archived: false,
        modifiedAt: new Date(),
      },
    });

    Activities.insert({
      activityType: 'restoreSwimlane',
      boardId: swimlane.boardId,
      swimlaneId,
      userId,
      createdAt: new Date(),
    });
  },

  // ==========================================================================
  // Delete Swimlane
  // ==========================================================================

  'swimlanes.remove'(swimlaneId) {
    check(swimlaneId, String);

    const userId = this.userId;

    if (!userId) {
      throw new Meteor.Error('error-not-authorized', 'Not authorized');
    }

    const swimlane = Swimlanes.findOne(swimlaneId);
    if (!swimlane) {
      throw new Meteor.Error('error-swimlane-not-found', 'Swimlane not found');
    }

    const board = Boards.findOne(swimlane.boardId);
    if (!board) {
      throw new Meteor.Error('error-board-not-found', 'Board not found');
    }

    if (!allowIsBoardMemberWithWriteAccess(userId, board)) {
      throw new Meteor.Error('error-not-allowed', 'Not allowed');
    }

    // Remove all cards in this swimlane
    Cards.remove({ swimlaneId });

    // Remove all lists in this swimlane
    Lists.remove({ swimlaneId });

    // Remove related activities
    Activities.remove({ swimlaneId });

    // Remove the swimlane
    Swimlanes.remove(swimlaneId);

    Activities.insert({
      activityType: 'removeSwimlane',
      boardId: swimlane.boardId,
      swimlaneId,
      userId,
      createdAt: new Date(),
    });
  },

  // ==========================================================================
  // Reorder Swimlanes
  // ==========================================================================

  'swimlanes.reorder'(boardId, swimlaneIds) {
    check(boardId, String);
    check(swimlaneIds, [String]);

    const userId = this.userId;

    if (!userId) {
      throw new Meteor.Error('error-not-authorized', 'Not authorized');
    }

    const board = Boards.findOne(boardId);
    if (!board) {
      throw new Meteor.Error('error-board-not-found', 'Board not found');
    }

    if (!allowIsBoardMemberWithWriteAccess(userId, board)) {
      throw new Meteor.Error('error-not-allowed', 'Not allowed');
    }

    // Update each swimlane's sort order
    swimlaneIds.forEach((swimlaneId, index) => {
      Swimlanes.update(swimlaneId, {
        $set: {
          sort: index + 1,
          modifiedAt: new Date(),
        },
      });
    });

    Activities.insert({
      activityType: 'reorderSwimlanes',
      boardId,
      userId,
      details: { swimlaneIds },
      createdAt: new Date(),
    });
  },
});
