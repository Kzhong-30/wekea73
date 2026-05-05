// ============================================================================
// Lists Methods
// ============================================================================

import { Meteor } from 'meteor/meteor';
import { Match, check } from 'meteor/check';
import {
  Lists,
  Boards,
  Cards,
  Activities,
} from '/imports/startup/shared-models';

import { allowIsBoardMemberWithWriteAccess } from '/server/lib/utils';

// ============================================================================
// Create List
// ============================================================================

Meteor.methods({
  'lists.create'(boardId, title, options = {}) {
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

    const { swimlaneId = null, sort = null } = options;

    // Calculate sort if not provided
    let listSort = sort;
    if (listSort === null) {
      const query = { boardId, archived: { $ne: true } };
      if (swimlaneId) {
        query.swimlaneId = swimlaneId;
      }

      const lastList = Lists.findOne(query, { sort: { sort: -1 } });
      listSort = lastList ? lastList.sort + 1 : 1;
    }

    const listId = Lists.insert({
      boardId,
      swimlaneId,
      title,
      sort: listSort,
      createdAt: new Date(),
      modifiedAt: new Date(),
    });

    Activities.insert({
      activityType: 'createList',
      boardId,
      listId,
      userId,
      createdAt: new Date(),
    });

    return listId;
  },

  // ==========================================================================
  // Update List
  // ==========================================================================

  'lists.update'(listId, updates) {
    check(listId, String);
    check(updates, Object);

    const userId = this.userId;

    if (!userId) {
      throw new Meteor.Error('error-not-authorized', 'Not authorized');
    }

    const list = Lists.findOne(listId);
    if (!list) {
      throw new Meteor.Error('error-list-not-found', 'List not found');
    }

    const board = Boards.findOne(list.boardId);
    if (!board) {
      throw new Meteor.Error('error-board-not-found', 'Board not found');
    }

    if (!allowIsBoardMemberWithWriteAccess(userId, board)) {
      throw new Meteor.Error('error-not-allowed', 'Not allowed');
    }

    const allowedUpdates = {};
    const allowedFields = ['title', 'sort', 'wipLimit'];

    Object.keys(updates).forEach((key) => {
      if (allowedFields.includes(key)) {
        allowedUpdates[key] = updates[key];
      }
    });

    if (Object.keys(allowedUpdates).length === 0) {
      return;
    }

    allowedUpdates.modifiedAt = new Date();

    Lists.update(listId, { $set: allowedUpdates });

    Activities.insert({
      activityType: 'updateList',
      boardId: list.boardId,
      listId,
      userId,
      details: { fields: Object.keys(allowedUpdates) },
      createdAt: new Date(),
    });
  },

  // ==========================================================================
  // Move List
  // ==========================================================================

  'lists.move'(listId, newSort, newSwimlaneId) {
    check(listId, String);
    check(newSort, Number);
    check(newSwimlaneId, Match.Maybe(String));

    const userId = this.userId;

    if (!userId) {
      throw new Meteor.Error('error-not-authorized', 'Not authorized');
    }

    const list = Lists.findOne(listId);
    if (!list) {
      throw new Meteor.Error('error-list-not-found', 'List not found');
    }

    const board = Boards.findOne(list.boardId);
    if (!board) {
      throw new Meteor.Error('error-board-not-found', 'Board not found');
    }

    if (!allowIsBoardMemberWithWriteAccess(userId, board)) {
      throw new Meteor.Error('error-not-allowed', 'Not allowed');
    }

    const updates = {
      sort: newSort,
      modifiedAt: new Date(),
    };

    if (newSwimlaneId) {
      updates.swimlaneId = newSwimlaneId;
    }

    Lists.update(listId, { $set: updates });

    Activities.insert({
      activityType: 'moveList',
      boardId: list.boardId,
      listId,
      userId,
      details: { newSort, newSwimlaneId },
      createdAt: new Date(),
    });
  },

  // ==========================================================================
  // Archive List
  // ==========================================================================

  'lists.archive'(listId) {
    check(listId, String);

    const userId = this.userId;

    if (!userId) {
      throw new Meteor.Error('error-not-authorized', 'Not authorized');
    }

    const list = Lists.findOne(listId);
    if (!list) {
      throw new Meteor.Error('error-list-not-found', 'List not found');
    }

    const board = Boards.findOne(list.boardId);
    if (!board) {
      throw new Meteor.Error('error-board-not-found', 'Board not found');
    }

    if (!allowIsBoardMemberWithWriteAccess(userId, board)) {
      throw new Meteor.Error('error-not-allowed', 'Not allowed');
    }

    Lists.update(listId, {
      $set: {
        archived: true,
        modifiedAt: new Date(),
      },
    });

    // Archive all cards in this list
    Cards.update(
      { listId },
      {
        $set: {
          archived: true,
          modifiedAt: new Date(),
        },
      },
      { multi: true },
    );

    Activities.insert({
      activityType: 'archiveList',
      boardId: list.boardId,
      listId,
      userId,
      createdAt: new Date(),
    });
  },

  // ==========================================================================
  // Restore List
  // ==========================================================================

  'lists.restore'(listId) {
    check(listId, String);

    const userId = this.userId;

    if (!userId) {
      throw new Meteor.Error('error-not-authorized', 'Not authorized');
    }

    const list = Lists.findOne(listId);
    if (!list) {
      throw new Meteor.Error('error-list-not-found', 'List not found');
    }

    const board = Boards.findOne(list.boardId);
    if (!board) {
      throw new Meteor.Error('error-board-not-found', 'Board not found');
    }

    if (!allowIsBoardMemberWithWriteAccess(userId, board)) {
      throw new Meteor.Error('error-not-allowed', 'Not allowed');
    }

    Lists.update(listId, {
      $set: {
        archived: false,
        modifiedAt: new Date(),
      },
    });

    Activities.insert({
      activityType: 'restoreList',
      boardId: list.boardId,
      listId,
      userId,
      createdAt: new Date(),
    });
  },

  // ==========================================================================
  // Delete List
  // ==========================================================================

  'lists.remove'(listId) {
    check(listId, String);

    const userId = this.userId;

    if (!userId) {
      throw new Meteor.Error('error-not-authorized', 'Not authorized');
    }

    const list = Lists.findOne(listId);
    if (!list) {
      throw new Meteor.Error('error-list-not-found', 'List not found');
    }

    const board = Boards.findOne(list.boardId);
    if (!board) {
      throw new Meteor.Error('error-board-not-found', 'Board not found');
    }

    if (!allowIsBoardMemberWithWriteAccess(userId, board)) {
      throw new Meteor.Error('error-not-allowed', 'Not allowed');
    }

    // Remove all cards in this list
    Cards.remove({ listId });

    // Remove related activities
    Activities.remove({ listId });

    // Remove the list
    Lists.remove(listId);

    Activities.insert({
      activityType: 'removeList',
      boardId: list.boardId,
      listId,
      userId,
      createdAt: new Date(),
    });
  },

  // ==========================================================================
  // Reorder Lists
  // ==========================================================================

  'lists.reorder'(boardId, listIds) {
    check(boardId, String);
    check(listIds, [String]);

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

    // Update each list's sort order
    listIds.forEach((listId, index) => {
      Lists.update(listId, {
        $set: {
          sort: index + 1,
          modifiedAt: new Date(),
        },
      });
    });

    Activities.insert({
      activityType: 'reorderLists',
      boardId,
      userId,
      details: { listIds },
      createdAt: new Date(),
    });
  },
});
