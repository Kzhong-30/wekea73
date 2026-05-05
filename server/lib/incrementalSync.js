// ============================================================================
// Incremental Sync Core Module
//
// This module provides:
// 1. Client-side incremental sync logic
// 2. Methods for pulling changes
// 3. Sync state management
// ============================================================================

import { Meteor } from 'meteor/meteor';
import { Match, check } from 'meteor/check';
import { Mongo } from 'meteor/mongo';
import { Random } from 'meteor/random';
import {
  Boards,
  Cards,
  Lists,
  Swimlanes,
  Activities,
  CardComments,
  Checklists,
  ChecklistItems,
  ChangeLogs,
} from '/imports/startup/shared-models';

import {
  getChangesSince,
  getCurrentBoardSequence,
  CHANGE_LOG_CONFIG,
} from '/server/lib/changeLog';

import { allowIsBoardMember } from '/server/lib/utils';

// ============================================================================
// Sync State Collection
// ============================================================================

export const SyncStates = new Mongo.Collection('sync_states');

// ============================================================================
// Incremental Sync Methods
// ============================================================================

Meteor.methods({
  /**
   * Get changes since a specific sequence number
   * @param {string} boardId - Board ID
   * @param {number} sinceSequence - Sequence to start from
   * @param {Object} options - Query options
   * @returns {Object} { changes, currentSequence }
   */
  'incrementalSync.getChanges'(boardId, sinceSequence, options = {}) {
    check(boardId, String);
    check(sinceSequence, Number);
    check(options, Match.Maybe(Object));

    const userId = this.userId;

    if (!userId) {
      throw new Meteor.Error('error-not-authorized', 'Not authorized');
    }

    const board = Boards.findOne(boardId);
    if (!board) {
      throw new Meteor.Error('error-board-not-found', 'Board not found');
    }

    if (!allowIsBoardMember(userId, board)) {
      throw new Meteor.Error('error-not-authorized', 'Not authorized');
    }

    const {
      limit = CHANGE_LOG_CONFIG.batchSize,
      includeTypes = null,
      excludeTypes = null,
    } = options;

    const changes = getChangesSince(boardId, sinceSequence, {
      limit,
      includeTypes,
      excludeTypes,
    });

    return {
      changes,
      currentSequence: getCurrentBoardSequence(boardId),
      hasMore: changes.length >= limit,
    };
  },

  /**
   * Get current sequence number for a board
   * @param {string} boardId - Board ID
   * @returns {number} Current sequence
   */
  'incrementalSync.getCurrentSequence'(boardId) {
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
      throw new Meteor.Error('error-not-authorized', 'Not authorized');
    }

    return getCurrentBoardSequence(boardId);
  },

  /**
   * Apply changes locally (for testing)
   * @param {string} boardId - Board ID
   * @param {Array} changes - Changes to apply
   * @returns {Object} Result
   */
  'incrementalSync.applyChanges'(boardId, changes) {
    check(boardId, String);
    check(changes, [Object]);

    const userId = this.userId;

    if (!userId) {
      throw new Meteor.Error('error-not-authorized', 'Not authorized');
    }

    // Only admin can call this method directly (for testing)
    const user = Meteor.users.findOne(userId);
    if (!user || !user.isAdmin) {
      throw new Meteor.Error('error-not-authorized', 'Not authorized');
    }

    let applied = 0;
    let failed = 0;

    changes.forEach((change) => {
      try {
        applyChange(change);
        applied++;
      } catch (error) {
        console.error('Failed to apply change:', error, change);
        failed++;
      }
    });

    return {
      applied,
      failed,
      total: changes.length,
    };
  },

  /**
   * Get sync stats for a board
   * @param {string} boardId - Board ID
   * @returns {Object} Stats
   */
  'incrementalSync.getStats'(boardId) {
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
      throw new Meteor.Error('error-not-authorized', 'Not authorized');
    }

    const totalChangeLogs = ChangeLogs.find({ boardId }).count();
    const currentSequence = getCurrentBoardSequence(boardId);

    // Get counts by operation type
    const insertCount = ChangeLogs.find({
      boardId,
      operation: 'insert',
    }).count();
    const updateCount = ChangeLogs.find({
      boardId,
      operation: 'update',
    }).count();
    const removeCount = ChangeLogs.find({
      boardId,
      operation: 'remove',
    }).count();

    // Get counts by collection
    const collectionCounts = {};
    ChangeLogs.find({ boardId }).forEach((log) => {
      if (!collectionCounts[log.collection]) {
        collectionCounts[log.collection] = 0;
      }
      collectionCounts[log.collection]++;
    });

    return {
      boardId,
      currentSequence,
      totalChangeLogs,
      operationCounts: {
        insert: insertCount,
        update: updateCount,
        remove: removeCount,
      },
      collectionCounts,
      config: {
        maxAge: CHANGE_LOG_CONFIG.maxAge,
        maxPerBoard: CHANGE_LOG_CONFIG.maxPerBoard,
        batchSize: CHANGE_LOG_CONFIG.batchSize,
      },
    };
  },

  /**
   * Start a new sync session
   * @param {string} boardId - Board ID
   * @returns {Object} Session info
   */
  'incrementalSync.startSession'(boardId) {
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
      throw new Meteor.Error('error-not-authorized', 'Not authorized');
    }

    const currentSequence = getCurrentBoardSequence(boardId);
    const sessionId = Random.id();

    // Record session
    SyncStates.upsert(
      { userId, boardId },
      {
        $set: {
          userId,
          boardId,
          sessionId,
          lastSequence: currentSequence,
          startedAt: new Date(),
          updatedAt: new Date(),
          status: 'active',
        },
      },
    );

    return {
      sessionId,
      boardId,
      currentSequence,
      incrementalSyncEnabled: true,
      batchSize: CHANGE_LOG_CONFIG.batchSize,
    };
  },

  /**
   * Pull changes in a session
   * @param {string} sessionId - Session ID
   * @param {Object} options - Options
   * @returns {Object} Changes
   */
  'incrementalSync.pullChanges'(sessionId, options = {}) {
    check(sessionId, String);
    check(options, Match.Maybe(Object));

    const userId = this.userId;

    if (!userId) {
      throw new Meteor.Error('error-not-authorized', 'Not authorized');
    }

    const syncState = SyncStates.findOne({ sessionId, userId });
    if (!syncState) {
      throw new Meteor.Error('error-session-not-found', 'Session not found');
    }

    const { limit = CHANGE_LOG_CONFIG.batchSize } = options;

    const changes = getChangesSince(syncState.boardId, syncState.lastSequence, {
      limit,
    });

    const newSequence =
      changes.length > 0
        ? changes[changes.length - 1].sequence
        : syncState.lastSequence;

    // Update sync state
    SyncStates.update(
      { _id: syncState._id },
      {
        $set: {
          lastSequence: newSequence,
          updatedAt: new Date(),
        },
      },
    );

    return {
      changes,
      currentSequence: newSequence,
      hasMore: changes.length >= limit,
      sessionId,
    };
  },

  /**
   * End a sync session
   * @param {string} sessionId - Session ID
   */
  'incrementalSync.endSession'(sessionId) {
    check(sessionId, String);

    const userId = this.userId;

    if (!userId) {
      throw new Meteor.Error('error-not-authorized', 'Not authorized');
    }

    SyncStates.remove({ sessionId, userId });

    return { success: true };
  },
});

// ============================================================================
// Helper: Apply Change to Collection
// ============================================================================

function applyChange(change) {
  const { collection, documentId, operation, document, fields, removedFields } =
    change;

  const collectionMap = {
    boards: Boards,
    cards: Cards,
    lists: Lists,
    swimlanes: Swimlanes,
    activities: Activities,
    card_comments: CardComments,
    checklists: Checklists,
    checklist_items: ChecklistItems,
  };

  const targetCollection = collectionMap[collection];
  if (!targetCollection) {
    console.warn(`Unknown collection: ${collection}`);
    return;
  }

  switch (operation) {
    case 'insert':
      const existing = targetCollection.findOne(documentId);
      if (!existing && document) {
        targetCollection.insert({ _id: documentId, ...document });
      } else if (existing && document) {
        targetCollection.update(documentId, { $set: document });
      }
      break;

    case 'update':
      if (fields) {
        const modifier = { $set: fields };
        if (removedFields && removedFields.length > 0) {
          const unsetModifier = {};
          removedFields.forEach((field) => {
            unsetModifier[field] = '';
          });
          modifier.$unset = unsetModifier;
        }
        targetCollection.update(documentId, modifier);
      }
      break;

    case 'replace':
      if (document) {
        targetCollection.upsert({ _id: documentId }, { $set: document });
      }
      break;

    case 'remove':
      targetCollection.remove(documentId);
      break;
  }
}

// ============================================================================
// Export
// ============================================================================

export { applyChange };
