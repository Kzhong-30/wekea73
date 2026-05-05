// ============================================================================
// Boards Methods
// ============================================================================

import { Meteor } from 'meteor/meteor';
import { Match, check } from 'meteor/check';
import {
  Boards,
  Cards,
  Lists,
  Swimlanes,
  Activities,
  Users,
} from '/imports/startup/shared-models';

import {
  allowIsBoardMember,
  allowIsBoardAdmin,
  isAdmin,
} from '/server/lib/utils';

// ============================================================================
// Create Board
// ============================================================================

Meteor.methods({
  'boards.create'(title, options = {}) {
    check(title, String);
    check(options, Match.Maybe(Object));

    const userId = this.userId;

    if (!userId) {
      throw new Meteor.Error('error-not-authorized', 'Not authorized');
    }

    const { color = null, permission = 'private' } = options;

    // Generate slug from title
    const slug = title
      .toLowerCase()
      .replace(/\s+/g, '-')
      .replace(/[^\w-]/g, '');

    const boardId = Boards.insert({
      title,
      slug,
      color,
      permission,
      members: [
        {
          userId,
          isAdmin: true,
          isActive: true,
        },
      ],
      labels: [],
      stars: [],
      createdAt: new Date(),
      modifiedAt: new Date(),
      lastChangeSequence: 0,
    });

    // Create default swimlane
    Swimlanes.insert({
      boardId,
      title: 'Default Swimlane',
      sort: 0,
      createdAt: new Date(),
      modifiedAt: new Date(),
    });

    // Create default lists
    const defaultLists = ['To Do', 'In Progress', 'Done'];
    defaultLists.forEach((listTitle, index) => {
      Lists.insert({
        boardId,
        title: listTitle,
        sort: index * 1,
        createdAt: new Date(),
        modifiedAt: new Date(),
      });
    });

    // Create activity
    Activities.insert({
      activityType: 'createBoard',
      boardId,
      userId,
      createdAt: new Date(),
    });

    return boardId;
  },

  // ==========================================================================
  // Update Board
  // ==========================================================================

  'boards.update'(boardId, updates) {
    check(boardId, String);
    check(updates, Object);

    const userId = this.userId;

    if (!userId) {
      throw new Meteor.Error('error-not-authorized', 'Not authorized');
    }

    const board = Boards.findOne(boardId);
    if (!board) {
      throw new Meteor.Error('error-board-not-found', 'Board not found');
    }

    // Only admin can update board
    if (!allowIsBoardAdmin(userId, board) && !isAdmin(userId)) {
      throw new Meteor.Error('error-not-allowed', 'Not allowed');
    }

    // Filter allowed updates
    const allowedUpdates = {};
    const allowedFields = [
      'title',
      'slug',
      'color',
      'description',
      'permission',
      'labels',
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

    Boards.update(boardId, { $set: allowedUpdates });

    // Create activity
    Activities.insert({
      activityType: 'updateBoard',
      boardId,
      userId,
      details: { fields: Object.keys(allowedUpdates) },
      createdAt: new Date(),
    });
  },

  // ==========================================================================
  // Archive Board
  // ==========================================================================

  'boards.archive'(boardId) {
    check(boardId, String);

    const userId = this.userId;

    if (!userId) {
      throw new Meteor.Error('error-not-authorized', 'Not authorized');
    }

    const board = Boards.findOne(boardId);
    if (!board) {
      throw new Meteor.Error('error-board-not-found', 'Board not found');
    }

    if (!allowIsBoardAdmin(userId, board) && !isAdmin(userId)) {
      throw new Meteor.Error('error-not-allowed', 'Not allowed');
    }

    Boards.update(boardId, {
      $set: {
        archived: true,
        modifiedAt: new Date(),
      },
    });

    // Archive all lists
    Lists.update(
      { boardId },
      {
        $set: {
          archived: true,
          modifiedAt: new Date(),
        },
      },
      { multi: true },
    );

    // Archive all swimlanes
    Swimlanes.update(
      { boardId },
      {
        $set: {
          archived: true,
          modifiedAt: new Date(),
        },
      },
      { multi: true },
    );

    // Archive all cards
    Cards.update(
      { boardId },
      {
        $set: {
          archived: true,
          modifiedAt: new Date(),
        },
      },
      { multi: true },
    );

    Activities.insert({
      activityType: 'archiveBoard',
      boardId,
      userId,
      createdAt: new Date(),
    });
  },

  // ==========================================================================
  // Restore Board
  // ==========================================================================

  'boards.restore'(boardId) {
    check(boardId, String);

    const userId = this.userId;

    if (!userId) {
      throw new Meteor.Error('error-not-authorized', 'Not authorized');
    }

    const board = Boards.findOne(boardId);
    if (!board) {
      throw new Meteor.Error('error-board-not-found', 'Board not found');
    }

    if (!allowIsBoardAdmin(userId, board) && !isAdmin(userId)) {
      throw new Meteor.Error('error-not-allowed', 'Not allowed');
    }

    Boards.update(boardId, {
      $set: {
        archived: false,
        modifiedAt: new Date(),
      },
    });

    Activities.insert({
      activityType: 'restoreBoard',
      boardId,
      userId,
      createdAt: new Date(),
    });
  },

  // ==========================================================================
  // Delete Board
  // ==========================================================================

  'boards.remove'(boardId) {
    check(boardId, String);

    const userId = this.userId;

    if (!userId) {
      throw new Meteor.Error('error-not-authorized', 'Not authorized');
    }

    const board = Boards.findOne(boardId);
    if (!board) {
      throw new Meteor.Error('error-board-not-found', 'Board not found');
    }

    if (!allowIsBoardAdmin(userId, board) && !isAdmin(userId)) {
      throw new Meteor.Error('error-not-allowed', 'Not allowed');
    }

    // Remove all related data
    Cards.remove({ boardId });
    Lists.remove({ boardId });
    Swimlanes.remove({ boardId });
    Activities.remove({ boardId });

    // Remove the board
    Boards.remove(boardId);
  },

  // ==========================================================================
  // Star/Unstar Board
  // ==========================================================================

  'boards.toggleStar'(boardId) {
    check(boardId, String);

    const userId = this.userId;

    if (!userId) {
      throw new Meteor.Error('error-not-authorized', 'Not authorized');
    }

    const board = Boards.findOne(boardId);
    if (!board) {
      throw new Meteor.Error('error-board-not-found', 'Board not found');
    }

    if (!allowIsBoardMember(userId, board)) {
      throw new Meteor.Error('error-not-allowed', 'Not allowed');
    }

    const isStarred = board.stars && board.stars.includes(userId);

    if (isStarred) {
      Boards.update(boardId, {
        $pull: { stars: userId },
        $set: { modifiedAt: new Date() },
      });
    } else {
      Boards.update(boardId, {
        $addToSet: { stars: userId },
        $set: { modifiedAt: new Date() },
      });
    }

    return !isStarred;
  },

  // ==========================================================================
  // Add Member
  // ==========================================================================

  'boards.addMember'(boardId, userIdToAdd, options = {}) {
    check(boardId, String);
    check(userIdToAdd, String);
    check(options, Match.Maybe(Object));

    const userId = this.userId;

    if (!userId) {
      throw new Meteor.Error('error-not-authorized', 'Not authorized');
    }

    const board = Boards.findOne(boardId);
    if (!board) {
      throw new Meteor.Error('error-board-not-found', 'Board not found');
    }

    if (!allowIsBoardAdmin(userId, board) && !isAdmin(userId)) {
      throw new Meteor.Error('error-not-allowed', 'Not allowed');
    }

    const { isAdmin = false, isCommentOnly = false } = options;

    // Check if user is already a member
    const existingMember =
      board.members && board.members.find((m) => m.userId === userIdToAdd);

    if (existingMember) {
      // Update existing member
      Boards.update(
        { _id: boardId, 'members.userId': userIdToAdd },
        {
          $set: {
            'members.$.isAdmin': isAdmin,
            'members.$.isCommentOnly': isCommentOnly,
            'members.$.isActive': true,
            modifiedAt: new Date(),
          },
        },
      );
    } else {
      // Add new member
      Boards.update(boardId, {
        $push: {
          members: {
            userId: userIdToAdd,
            isAdmin,
            isCommentOnly,
            isActive: true,
          },
        },
        $set: { modifiedAt: new Date() },
      });
    }

    Activities.insert({
      activityType: 'addMember',
      boardId,
      userId,
      targetUserId: userIdToAdd,
      createdAt: new Date(),
    });
  },

  // ==========================================================================
  // Remove Member
  // ==========================================================================

  'boards.removeMember'(boardId, userIdToRemove) {
    check(boardId, String);
    check(userIdToRemove, String);

    const userId = this.userId;

    if (!userId) {
      throw new Meteor.Error('error-not-authorized', 'Not authorized');
    }

    const board = Boards.findOne(boardId);
    if (!board) {
      throw new Meteor.Error('error-board-not-found', 'Board not found');
    }

    if (!allowIsBoardAdmin(userId, board) && !isAdmin(userId)) {
      throw new Meteor.Error('error-not-allowed', 'Not allowed');
    }

    // Cannot remove last admin
    const adminMembers = board.members.filter((m) => m.isAdmin && m.isActive);
    if (adminMembers.length <= 1 && adminMembers[0].userId === userIdToRemove) {
      throw new Meteor.Error(
        'error-cannot-remove-last-admin',
        'Cannot remove last admin',
      );
    }

    Boards.update(boardId, {
      $pull: { members: { userId: userIdToRemove } },
      $set: { modifiedAt: new Date() },
    });

    Activities.insert({
      activityType: 'removeMember',
      boardId,
      userId,
      targetUserId: userIdToRemove,
      createdAt: new Date(),
    });
  },

  // ==========================================================================
  // Get Board Stats
  // ==========================================================================

  'boards.getStats'(boardId) {
    check(boardId, String);

    const userId = this.userId;

    if (!userId) {
      throw new Meteor.Error('error-not-authorized', 'Not authorized');
    }

    const board = Boards.findOne(boardId);
    if (!board) {
      throw new Meteor.Error('error-board-not-found', 'Board not found');
    }

    if (!allowIsBoardMember(userId, board)) {
      throw new Meteor.Error('error-not-allowed', 'Not allowed');
    }

    const totalCards = Cards.find({ boardId }).count();
    const activeCards = Cards.find({
      boardId,
      archived: { $ne: true },
    }).count();
    const archivedCards = totalCards - activeCards;

    const totalLists = Lists.find({ boardId }).count();
    const activeLists = Lists.find({
      boardId,
      archived: { $ne: true },
    }).count();

    const totalSwimlanes = Swimlanes.find({ boardId }).count();
    const activeSwimlanes = Swimlanes.find({
      boardId,
      archived: { $ne: true },
    }).count();

    const members = board.members || [];
    const activeMembers = members.filter((m) => m.isActive !== false).length;

    return {
      totalCards,
      activeCards,
      archivedCards,
      totalLists,
      activeLists,
      totalSwimlanes,
      activeSwimlanes,
      totalMembers: members.length,
      activeMembers,
      createdAt: board.createdAt,
      modifiedAt: board.modifiedAt,
    };
  },
});
