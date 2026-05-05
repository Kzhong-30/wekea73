// ============================================================================
// Cards Methods
// ============================================================================

import { Meteor } from 'meteor/meteor';
import { Match, check } from 'meteor/check';
import {
  Cards,
  Boards,
  Lists,
  Swimlanes,
  Activities,
} from '/imports/startup/shared-models';

import {
  allowIsBoardMember,
  allowIsBoardMemberWithWriteAccess,
} from '/server/lib/utils';

// ============================================================================
// Create Card
// ============================================================================

Meteor.methods({
  'cards.create'(boardId, listId, options = {}) {
    check(boardId, String);
    check(listId, String);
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

    const list = Lists.findOne(listId);
    if (!list) {
      throw new Meteor.Error('error-list-not-found', 'List not found');
    }

    const {
      title = '',
      description = '',
      swimlaneId = null,
      sort = null,
      members = [],
      labelIds = [],
      startAt = null,
      dueAt = null,
      endAt = null,
      color = null,
    } = options;

    // Calculate sort if not provided
    let cardSort = sort;
    if (cardSort === null) {
      const lastCard = Cards.findOne(
        { boardId, listId, archived: { $ne: true } },
        { sort: { sort: -1 } },
      );
      cardSort = lastCard ? lastCard.sort + 1 : 1;
    }

    const cardId = Cards.insert({
      boardId,
      listId,
      swimlaneId: swimlaneId || list.swimlaneId,
      title,
      description,
      sort: cardSort,
      authorId: userId,
      members,
      labelIds,
      startAt,
      dueAt,
      endAt,
      color,
      createdAt: new Date(),
      modifiedAt: new Date(),
    });

    Activities.insert({
      activityType: 'createCard',
      boardId,
      cardId,
      listId,
      userId,
      createdAt: new Date(),
    });

    return cardId;
  },

  // ==========================================================================
  // Update Card
  // ==========================================================================

  'cards.update'(cardId, updates) {
    check(cardId, String);
    check(updates, Object);

    const userId = this.userId;

    if (!userId) {
      throw new Meteor.Error('error-not-authorized', 'Not authorized');
    }

    const card = Cards.findOne(cardId);
    if (!card) {
      throw new Meteor.Error('error-card-not-found', 'Card not found');
    }

    const board = Boards.findOne(card.boardId);
    if (!board) {
      throw new Meteor.Error('error-board-not-found', 'Board not found');
    }

    if (!allowIsBoardMemberWithWriteAccess(userId, board)) {
      throw new Meteor.Error('error-not-allowed', 'Not allowed');
    }

    // Filter allowed updates
    const allowedUpdates = {};
    const allowedFields = [
      'title',
      'description',
      'sort',
      'members',
      'labelIds',
      'startAt',
      'dueAt',
      'endAt',
      'color',
      'parentId',
      'sortOfSubtask',
      'coverId',
      'cardType',
      'spentTime',
      'isOverdue',
    ];

    Object.keys(updates).forEach((key) => {
      if (allowedFields.includes(key)) {
        allowedUpdates[key] = updates[key];
      }
    });

    if (Object.keys(allowedUpdates).length === 0) {
      return;
    }

    allowedUpdates.modifiedAt = new Date();

    Cards.update(cardId, { $set: allowedUpdates });

    Activities.insert({
      activityType: 'updateCard',
      boardId: card.boardId,
      cardId,
      userId,
      details: { fields: Object.keys(allowedUpdates) },
      createdAt: new Date(),
    });
  },

  // ==========================================================================
  // Move Card
  // ============================================================================

  'cards.move'(cardId, newListId, newSort, newSwimlaneId) {
    check(cardId, String);
    check(newListId, String);
    check(newSort, Match.Maybe(Number));
    check(newSwimlaneId, Match.Maybe(String));

    const userId = this.userId;

    if (!userId) {
      throw new Meteor.Error('error-not-authorized', 'Not authorized');
    }

    const card = Cards.findOne(cardId);
    if (!card) {
      throw new Meteor.Error('error-card-not-found', 'Card not found');
    }

    const board = Boards.findOne(card.boardId);
    if (!board) {
      throw new Meteor.Error('error-board-not-found', 'Board not found');
    }

    if (!allowIsBoardMemberWithWriteAccess(userId, board)) {
      throw new Meteor.Error('error-not-allowed', 'Not allowed');
    }

    const newList = Lists.findOne(newListId);
    if (!newList) {
      throw new Meteor.Error('error-list-not-found', 'List not found');
    }

    const oldListId = card.listId;
    const oldSwimlaneId = card.swimlaneId;

    const updates = {
      listId: newListId,
      modifiedAt: new Date(),
    };

    if (newSort !== null && newSort !== undefined) {
      updates.sort = newSort;
    }

    if (newSwimlaneId) {
      updates.swimlaneId = newSwimlaneId;
    } else if (newList.swimlaneId) {
      updates.swimlaneId = newList.swimlaneId;
    }

    Cards.update(cardId, { $set: updates });

    Activities.insert({
      activityType: 'moveCard',
      boardId: card.boardId,
      cardId,
      listId: oldListId,
      newListId,
      swimlaneId: oldSwimlaneId,
      newSwimlaneId: updates.swimlaneId,
      userId,
      createdAt: new Date(),
    });
  },

  // ==========================================================================
  // Archive Card
  // ============================================================================

  'cards.archive'(cardId) {
    check(cardId, String);

    const userId = this.userId;

    if (!userId) {
      throw new Meteor.Error('error-not-authorized', 'Not authorized');
    }

    const card = Cards.findOne(cardId);
    if (!card) {
      throw new Meteor.Error('error-card-not-found', 'Card not found');
    }

    const board = Boards.findOne(card.boardId);
    if (!board) {
      throw new Meteor.Error('error-board-not-found', 'Board not found');
    }

    if (!allowIsBoardMemberWithWriteAccess(userId, board)) {
      throw new Meteor.Error('error-not-allowed', 'Not allowed');
    }

    Cards.update(cardId, {
      $set: {
        archived: true,
        modifiedAt: new Date(),
      },
    });

    Activities.insert({
      activityType: 'archiveCard',
      boardId: card.boardId,
      cardId,
      listId: card.listId,
      userId,
      createdAt: new Date(),
    });
  },

  // ==========================================================================
  // Restore Card
  // ============================================================================

  'cards.restore'(cardId) {
    check(cardId, String);

    const userId = this.userId;

    if (!userId) {
      throw new Meteor.Error('error-not-authorized', 'Not authorized');
    }

    const card = Cards.findOne(cardId);
    if (!card) {
      throw new Meteor.Error('error-card-not-found', 'Card not found');
    }

    const board = Boards.findOne(card.boardId);
    if (!board) {
      throw new Meteor.Error('error-board-not-found', 'Board not found');
    }

    if (!allowIsBoardMemberWithWriteAccess(userId, board)) {
      throw new Meteor.Error('error-not-allowed', 'Not allowed');
    }

    Cards.update(cardId, {
      $set: {
        archived: false,
        modifiedAt: new Date(),
      },
    });

    Activities.insert({
      activityType: 'restoreCard',
      boardId: card.boardId,
      cardId,
      listId: card.listId,
      userId,
      createdAt: new Date(),
    });
  },

  // ==========================================================================
  // Delete Card
  // ============================================================================

  'cards.remove'(cardId) {
    check(cardId, String);

    const userId = this.userId;

    if (!userId) {
      throw new Meteor.Error('error-not-authorized', 'Not authorized');
    }

    const card = Cards.findOne(cardId);
    if (!card) {
      throw new Meteor.Error('error-card-not-found', 'Card not found');
    }

    const board = Boards.findOne(card.boardId);
    if (!board) {
      throw new Meteor.Error('error-board-not-found', 'Board not found');
    }

    if (!allowIsBoardMemberWithWriteAccess(userId, board)) {
      throw new Meteor.Error('error-not-allowed', 'Not allowed');
    }

    // Remove related data
    Activities.remove({ cardId });

    // Remove the card
    Cards.remove(cardId);

    Activities.insert({
      activityType: 'removeCard',
      boardId: card.boardId,
      cardId,
      listId: card.listId,
      userId,
      createdAt: new Date(),
    });
  },

  // ==========================================================================
  // Add/Remove Member
  // ============================================================================

  'cards.addMember'(cardId, userIdToAdd) {
    check(cardId, String);
    check(userIdToAdd, String);

    const userId = this.userId;

    if (!userId) {
      throw new Meteor.Error('error-not-authorized', 'Not authorized');
    }

    const card = Cards.findOne(cardId);
    if (!card) {
      throw new Meteor.Error('error-card-not-found', 'Card not found');
    }

    const board = Boards.findOne(card.boardId);
    if (!board) {
      throw new Meteor.Error('error-board-not-found', 'Board not found');
    }

    if (!allowIsBoardMemberWithWriteAccess(userId, board)) {
      throw new Meteor.Error('error-not-allowed', 'Not allowed');
    }

    Cards.update(cardId, {
      $addToSet: { members: userIdToAdd },
      $set: { modifiedAt: new Date() },
    });

    Activities.insert({
      activityType: 'addMemberToCard',
      boardId: card.boardId,
      cardId,
      userId,
      targetUserId: userIdToAdd,
      createdAt: new Date(),
    });
  },

  'cards.removeMember'(cardId, userIdToRemove) {
    check(cardId, String);
    check(userIdToRemove, String);

    const userId = this.userId;

    if (!userId) {
      throw new Meteor.Error('error-not-authorized', 'Not authorized');
    }

    const card = Cards.findOne(cardId);
    if (!card) {
      throw new Meteor.Error('error-card-not-found', 'Card not found');
    }

    const board = Boards.findOne(card.boardId);
    if (!board) {
      throw new Meteor.Error('error-board-not-found', 'Board not found');
    }

    if (!allowIsBoardMemberWithWriteAccess(userId, board)) {
      throw new Meteor.Error('error-not-allowed', 'Not allowed');
    }

    Cards.update(cardId, {
      $pull: { members: userIdToRemove },
      $set: { modifiedAt: new Date() },
    });

    Activities.insert({
      activityType: 'removeMemberFromCard',
      boardId: card.boardId,
      cardId,
      userId,
      targetUserId: userIdToRemove,
      createdAt: new Date(),
    });
  },

  // ==========================================================================
  // Add/Remove Label
  // ============================================================================

  'cards.addLabel'(cardId, labelId) {
    check(cardId, String);
    check(labelId, String);

    const userId = this.userId;

    if (!userId) {
      throw new Meteor.Error('error-not-authorized', 'Not authorized');
    }

    const card = Cards.findOne(cardId);
    if (!card) {
      throw new Meteor.Error('error-card-not-found', 'Card not found');
    }

    const board = Boards.findOne(card.boardId);
    if (!board) {
      throw new Meteor.Error('error-board-not-found', 'Board not found');
    }

    if (!allowIsBoardMemberWithWriteAccess(userId, board)) {
      throw new Meteor.Error('error-not-allowed', 'Not allowed');
    }

    Cards.update(cardId, {
      $addToSet: { labelIds: labelId },
      $set: { modifiedAt: new Date() },
    });

    Activities.insert({
      activityType: 'addLabelToCard',
      boardId: card.boardId,
      cardId,
      userId,
      details: { labelId },
      createdAt: new Date(),
    });
  },

  'cards.removeLabel'(cardId, labelId) {
    check(cardId, String);
    check(labelId, String);

    const userId = this.userId;

    if (!userId) {
      throw new Meteor.Error('error-not-authorized', 'Not authorized');
    }

    const card = Cards.findOne(cardId);
    if (!card) {
      throw new Meteor.Error('error-card-not-found', 'Card not found');
    }

    const board = Boards.findOne(card.boardId);
    if (!board) {
      throw new Meteor.Error('error-board-not-found', 'Board not found');
    }

    if (!allowIsBoardMemberWithWriteAccess(userId, board)) {
      throw new Meteor.Error('error-not-allowed', 'Not allowed');
    }

    Cards.update(cardId, {
      $pull: { labelIds: labelId },
      $set: { modifiedAt: new Date() },
    });

    Activities.insert({
      activityType: 'removeLabelFromCard',
      boardId: card.boardId,
      cardId,
      userId,
      details: { labelId },
      createdAt: new Date(),
    });
  },
});
