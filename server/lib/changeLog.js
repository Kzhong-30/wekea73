// ============================================================================
// Change Log - Incremental Sync Core
//
// This module tracks all data changes and records them in a ChangeLog collection
// for efficient incremental synchronization.
// ============================================================================

import { Meteor } from 'meteor/meteor';
import { Mongo } from 'meteor/mongo';
import { EJSON } from 'meteor/ejson';
import {
  Boards,
  Cards,
  Lists,
  Swimlanes,
  Activities,
  CardComments,
  CardCommentReactions,
  Checklists,
  ChecklistItems,
  CustomFields,
  ChangeLogs,
} from '/imports/startup/shared-models';

// ============================================================================
// Configuration
// ============================================================================

const CHANGE_LOG_CONFIG = {
  // Collections to track
  trackedCollections: {
    boards: { collection: Boards, name: 'boards' },
    cards: { collection: Cards, name: 'cards' },
    lists: { collection: Lists, name: 'lists' },
    swimlanes: { collection: Swimlanes, name: 'swimlanes' },
    activities: { collection: Activities, name: 'activities' },
    card_comments: { collection: CardComments, name: 'card_comments' },
    card_comment_reactions: {
      collection: CardCommentReactions,
      name: 'card_comment_reactions',
    },
    checklists: { collection: Checklists, name: 'checklists' },
    checklist_items: { collection: ChecklistItems, name: 'checklist_items' },
    custom_fields: { collection: CustomFields, name: 'custom_fields' },
  },

  // Maximum age of change logs (in seconds) - 7 days
  maxAge: 7 * 24 * 60 * 60,

  // Maximum number of change logs to keep per board
  maxPerBoard: 10000,

  // Batch size for incremental sync
  batchSize: 100,
};

// ============================================================================
// Sequence Counter
// ============================================================================

// Collection for tracking global sequence
const SequenceCounters = new Mongo.Collection('sequence_counters');

function getNextSequence(collectionName) {
  const result = SequenceCounters.upsert(
    { _id: collectionName },
    { $inc: { seq: 1 } },
  );

  if (result.insertedId) {
    // First time, initialize
    SequenceCounters.update({ _id: collectionName }, { $set: { seq: 1 } });
    return 1;
  }

  const counter = SequenceCounters.findOne({ _id: collectionName });
  return counter ? counter.seq : 1;
}

function getCurrentSequence(collectionName = 'global') {
  const counter = SequenceCounters.findOne({ _id: collectionName });
  return counter ? counter.seq : 0;
}

// ============================================================================
// Change Log Recorder
// ============================================================================

class ChangeLogRecorder {
  constructor() {
    this.enabled = true;
    this.batchOperations = new Map();
  }

  enable() {
    this.enabled = true;
  }

  disable() {
    this.enabled = false;
  }

  /**
   * Record a change to the change log
   * @param {Object} options - Change options
   * @param {string} options.collection - Collection name
   * @param {string} options.documentId - Document ID
   * @param {string} options.operation - Operation type: 'insert', 'update', 'remove', 'replace'
   * @param {Object} options.document - Full document (for insert/replace)
   * @param {Object} options.fields - Changed fields (for update)
   * @param {Array} options.removedFields - Removed fields (for update)
   * @param {string} options.boardId - Board ID for scoping
   * @param {string} options.userId - User ID who made the change
   */
  recordChange(options) {
    if (!this.enabled) return;

    const {
      collection,
      documentId,
      operation,
      document,
      fields,
      removedFields,
      boardId,
      userId = Meteor.userId(),
    } = options;

    if (!collection || !documentId || !operation) {
      console.warn('Invalid change log entry:', options);
      return;
    }

    // Get next sequence number
    const sequence = getNextSequence('global');

    // Build change log entry
    const changeLog = {
      sequence,
      collection,
      documentId,
      operation,
      boardId:
        boardId || this._extractBoardId(collection, document, documentId),
      userId,
      createdAt: new Date(),
    };

    // Add document data based on operation
    if (operation === 'insert' || operation === 'replace') {
      changeLog.document = this._sanitizeDocument(document);
    } else if (operation === 'update') {
      changeLog.fields = this._sanitizeFields(fields);
      if (removedFields && removedFields.length > 0) {
        changeLog.removedFields = removedFields;
      }
    }

    // Insert change log
    try {
      ChangeLogs.insert(changeLog);

      // Update board's last change sequence
      if (changeLog.boardId) {
        Boards.update(
          { _id: changeLog.boardId },
          { $set: { lastChangeSequence: sequence, modifiedAt: new Date() } },
        );
      }
    } catch (error) {
      console.error('Failed to record change log:', error);
    }
  }

  /**
   * Extract board ID from document or collection
   */
  _extractBoardId(collectionName, document, documentId) {
    // If document has boardId, use it
    if (document && document.boardId) {
      return document.boardId;
    }

    // For boards collection, the documentId is the boardId
    if (collectionName === 'boards') {
      return documentId;
    }

    // Try to find the board ID by looking up related documents
    try {
      switch (collectionName) {
        case 'cards': {
          const card = Cards.findOne(documentId, { fields: { boardId: 1 } });
          return card ? card.boardId : null;
        }
        case 'lists': {
          const list = Lists.findOne(documentId, { fields: { boardId: 1 } });
          return list ? list.boardId : null;
        }
        case 'swimlanes': {
          const swimlane = Swimlanes.findOne(documentId, {
            fields: { boardId: 1 },
          });
          return swimlane ? swimlane.boardId : null;
        }
        case 'activities': {
          const activity = Activities.findOne(documentId, {
            fields: { boardId: 1 },
          });
          return activity ? activity.boardId : null;
        }
        case 'card_comments': {
          const comment = CardComments.findOne(documentId, {
            fields: { boardId: 1 },
          });
          return comment ? comment.boardId : null;
        }
        case 'checklists': {
          const checklist = Checklists.findOne(documentId, {
            fields: { boardId: 1 },
          });
          return checklist ? checklist.boardId : null;
        }
        case 'checklist_items': {
          const item = ChecklistItems.findOne(documentId, {
            fields: { checklistId: 1 },
          });
          if (item && item.checklistId) {
            const checklist = Checklists.findOne(item.checklistId, {
              fields: { boardId: 1 },
            });
            return checklist ? checklist.boardId : null;
          }
          return null;
        }
        default:
          return null;
      }
    } catch (error) {
      console.warn('Failed to extract boardId:', error);
      return null;
    }
  }

  /**
   * Sanitize document for storage in change log
   */
  _sanitizeDocument(doc) {
    if (!doc) return null;

    // Clone the document
    const sanitized = EJSON.clone(doc);

    // Remove any sensitive fields
    delete sanitized._id;
    delete sanitized.createdAt;
    delete sanitized.modifiedAt;

    return sanitized;
  }

  /**
   * Sanitize fields for storage in change log
   */
  _sanitizeFields(fields) {
    if (!fields) return null;

    // Clone the fields
    const sanitized = EJSON.clone(fields);

    // Remove internal fields
    delete sanitized._id;
    delete sanitized.createdAt;
    delete sanitized.modifiedAt;

    return sanitized;
  }

  /**
   * Start a batch operation
   */
  startBatch(batchId) {
    this.batchOperations.set(batchId, []);
  }

  /**
   * Add to batch operation
   */
  addToBatch(batchId, change) {
    const batch = this.batchOperations.get(batchId);
    if (batch) {
      batch.push(change);
    }
  }

  /**
   * Commit batch operation
   */
  commitBatch(batchId) {
    const batch = this.batchOperations.get(batchId);
    if (batch && batch.length > 0) {
      // Record all changes in batch
      batch.forEach((change) => {
        this.recordChange({ ...change, batchId });
      });
    }
    this.batchOperations.delete(batchId);
  }

  /**
   * Rollback batch operation
   */
  rollbackBatch(batchId) {
    this.batchOperations.delete(batchId);
  }
}

// Create singleton instance
export const changeLogRecorder = new ChangeLogRecorder();

// ============================================================================
// Collection Hooks
// ============================================================================

function setupCollectionHooks() {
  if (!Meteor.isServer) return;

  Object.entries(CHANGE_LOG_CONFIG.trackedCollections).forEach(
    ([key, config]) => {
      const { collection, name } = config;

      // Skip if collection doesn't support hooks
      if (!collection.before || !collection.after) {
        console.warn(`Collection ${name} does not support hooks`);
        return;
      }

      // Before insert - capture document
      collection.before.insert((userId, doc) => {
        doc._original = EJSON.clone(doc);
      });

      // After insert - record change
      collection.after.insert((userId, doc) => {
        changeLogRecorder.recordChange({
          collection: name,
          documentId: doc._id,
          operation: 'insert',
          document: doc,
          userId,
        });
      });

      // Before update - capture original document
      collection.before.update((userId, doc, fieldNames, modifier, options) => {
        doc._original = EJSON.clone(doc);
      });

      // After update - record change
      collection.after.update((userId, doc, fieldNames, modifier, options) => {
        // Calculate changed fields
        const fields = {};
        const removedFields = [];

        if (modifier.$set) {
          Object.assign(fields, modifier.$set);
        }

        if (modifier.$unset) {
          Object.keys(modifier.$unset).forEach((key) => {
            removedFields.push(key);
          });
        }

        if (modifier.$push) {
          Object.assign(fields, modifier.$push);
        }

        if (modifier.$pull) {
          Object.assign(fields, modifier.$pull);
        }

        if (modifier.$addToSet) {
          Object.assign(fields, modifier.$addToSet);
        }

        changeLogRecorder.recordChange({
          collection: name,
          documentId: doc._id,
          operation: 'update',
          document: doc,
          fields,
          removedFields: removedFields.length > 0 ? removedFields : undefined,
          userId,
        });
      });

      // Before remove - capture document
      collection.before.remove((userId, doc) => {
        doc._original = EJSON.clone(doc);
      });

      // After remove - record change
      collection.after.remove((userId, doc) => {
        changeLogRecorder.recordChange({
          collection: name,
          documentId: doc._id,
          operation: 'remove',
          document: doc._original || doc,
          userId,
        });
      });
    },
  );
}

// ============================================================================
// Cleanup Job
// ============================================================================

function cleanupOldChangeLogs() {
  const cutoffDate = new Date(Date.now() - CHANGE_LOG_CONFIG.maxAge * 1000);

  // Remove old change logs
  const removed = ChangeLogs.remove({
    createdAt: { $lt: cutoffDate },
  });

  if (removed > 0) {
    console.log(`Cleaned up ${removed} old change logs`);
  }

  // Limit change logs per board
  const boards = Boards.find({}, { fields: { _id: 1 } }).fetch();

  boards.forEach((board) => {
    const count = ChangeLogs.find({ boardId: board._id }).count();

    if (count > CHANGE_LOG_CONFIG.maxPerBoard) {
      // Find the oldest entries to remove
      const oldestToKeep = ChangeLogs.findOne(
        { boardId: board._id },
        { sort: { sequence: -1 }, skip: CHANGE_LOG_CONFIG.maxPerBoard - 1 },
      );

      if (oldestToKeep) {
        ChangeLogs.remove({
          boardId: board._id,
          sequence: { $lt: oldestToKeep.sequence },
        });
      }
    }
  });
}

// ============================================================================
// Incremental Sync Helpers
// ============================================================================

/**
 * Get changes since a specific sequence number
 * @param {string} boardId - Board ID
 * @param {number} sinceSequence - Sequence number to start from
 * @param {Object} options - Query options
 * @returns {Array} Array of change log entries
 */
export function getChangesSince(boardId, sinceSequence, options = {}) {
  const {
    limit = CHANGE_LOG_CONFIG.batchSize,
    includeTypes = null,
    excludeTypes = null,
  } = options;

  const query = {
    boardId,
    sequence: { $gt: sinceSequence },
  };

  if (includeTypes && includeTypes.length > 0) {
    query.collection = { $in: includeTypes };
  }

  if (excludeTypes && excludeTypes.length > 0) {
    query.collection = { $nin: excludeTypes };
  }

  return ChangeLogs.find(query, {
    sort: { sequence: 1 },
    limit,
  }).fetch();
}

/**
 * Get current sequence number for a board
 * @param {string} boardId - Board ID
 * @returns {number} Current sequence number
 */
export function getCurrentBoardSequence(boardId) {
  const board = Boards.findOne(boardId, { fields: { lastChangeSequence: 1 } });
  return board ? board.lastChangeSequence || 0 : 0;
}

/**
 * Apply a change to a collection
 * @param {Object} change - Change log entry
 */
export function applyChange(change) {
  const { collection, documentId, operation, document, fields, removedFields } =
    change;

  const collectionConfig = CHANGE_LOG_CONFIG.trackedCollections[collection];
  if (!collectionConfig) {
    console.warn(`Unknown collection: ${collection}`);
    return;
  }

  const targetCollection = collectionConfig.collection;

  switch (operation) {
    case 'insert':
      // Check if document already exists
      const existing = targetCollection.findOne(documentId);
      if (!existing && document) {
        targetCollection.insert({ _id: documentId, ...document });
      } else if (existing) {
        // Update if exists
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

    default:
      console.warn(`Unknown operation: ${operation}`);
  }
}

/**
 * Apply multiple changes
 * @param {Array} changes - Array of change log entries
 */
export function applyChanges(changes) {
  changes.forEach((change) => {
    try {
      applyChange(change);
    } catch (error) {
      console.error('Failed to apply change:', error, change);
    }
  });
}

// ============================================================================
// Meteor Methods
// ============================================================================

Meteor.methods({
  /**
   * Get changes since a sequence number
   */
  'incrementalSync.getChanges'(boardId, sinceSequence, options) {
    check(boardId, String);
    check(sinceSequence, Number);
    check(options, Match.Maybe(Object));

    if (!this.userId) {
      throw new Meteor.Error('error-not-authorized', 'Not authorized');
    }

    // Verify user has access to the board
    const board = Boards.findOne(boardId);
    if (!board) {
      throw new Meteor.Error('error-board-not-found', 'Board not found');
    }

    // Import permission helper
    const { allowIsBoardMember } = require('/server/lib/utils');
    if (!allowIsBoardMember(this.userId, board)) {
      throw new Meteor.Error('error-not-authorized', 'Not authorized');
    }

    return {
      changes: getChangesSince(boardId, sinceSequence, options),
      currentSequence: getCurrentBoardSequence(boardId),
    };
  },

  /**
   * Get current sequence for a board
   */
  'incrementalSync.getCurrentSequence'(boardId) {
    check(boardId, String);

    if (!this.userId) {
      throw new Meteor.Error('error-not-authorized', 'Not authorized');
    }

    const board = Boards.findOne(boardId);
    if (!board) {
      throw new Meteor.Error('error-board-not-found', 'Board not found');
    }

    const { allowIsBoardMember } = require('/server/lib/utils');
    if (!allowIsBoardMember(this.userId, board)) {
      throw new Meteor.Error('error-not-authorized', 'Not authorized');
    }

    return getCurrentBoardSequence(boardId);
  },
});

// ============================================================================
// Initialize
// ============================================================================

Meteor.startup(() => {
  // Setup collection hooks
  setupCollectionHooks();

  // Ensure sequence counter exists
  if (!SequenceCounters.findOne({ _id: 'global' })) {
    SequenceCounters.insert({ _id: 'global', seq: 0 });
  }

  console.log('Change Log Recorder initialized');
  console.log('Incremental Sync System ready');
});

// Export for use in other files
export {
  CHANGE_LOG_CONFIG,
  getNextSequence,
  getCurrentSequence,
  cleanupOldChangeLogs,
};
