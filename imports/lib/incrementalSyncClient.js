// ============================================================================
// Client Incremental Sync Compatibility Layer
//
// This module provides backward compatibility for existing clients while
// enabling the new incremental sync system.
// ============================================================================

import { Meteor } from 'meteor/meteor';
import { Mongo } from 'meteor/mongo';
import { Tracker } from 'meteor/tracker';

// ============================================================================
// Client-side Sync Status Collection
// ============================================================================

export const SyncStatus = new Mongo.Collection('sync_status');
export const ChangeLogs = new Mongo.Collection('change_logs');

// ============================================================================
// Incremental Sync Manager (Client-side)
// ============================================================================

class IncrementalSyncManager {
  constructor() {
    this.subscriptions = new Map();
    this.syncStates = new Map();
    this.pendingChanges = new Map();
    this.isEnabled = true;
  }

  /**
   * Enable incremental sync
   */
  enable() {
    this.isEnabled = true;
  }

  /**
   * Disable incremental sync (fall back to traditional full sync)
   */
  disable() {
    this.isEnabled = false;
  }

  /**
   * Subscribe to a board with incremental sync
   * @param {string} boardId - Board ID
   * @param {Object} options - Subscription options
   * @returns {Object} Subscription handle
   */
  subscribe(boardId, options = {}) {
    const {
      useIncremental = true,
      skipActivities = false,
      sinceSequence = 0,
    } = options;

    // Check if incremental sync should be used
    if (!this.isEnabled || !useIncremental) {
      // Fall back to traditional subscription
      console.log('Using traditional full sync for board:', boardId);
      return Meteor.subscribe('board', boardId, skipActivities);
    }

    console.log('Using incremental sync for board:', boardId);

    // Check if we already have a subscription for this board
    const existingSub = this.subscriptions.get(boardId);
    if (existingSub) {
      return existingSub.handle;
    }

    // Get or create sync state
    let syncState = this.syncStates.get(boardId);
    if (!syncState) {
      syncState = {
        boardId,
        currentSequence: sinceSequence,
        lastSyncedAt: null,
        isInitialSyncComplete: false,
        pendingChanges: [],
      };
      this.syncStates.set(boardId, syncState);
    }

    // Subscribe to the incremental sync publication
    const handle = Meteor.subscribe('board-incremental', boardId, {
      initialSync: !syncState.isInitialSyncComplete,
      sinceSequence: syncState.currentSequence,
    });

    // Store subscription
    this.subscriptions.set(boardId, {
      handle,
      boardId,
      startTime: Date.now(),
    });

    return handle;
  }

  /**
   * Unsubscribe from a board
   * @param {string} boardId - Board ID
   */
  unsubscribe(boardId) {
    const sub = this.subscriptions.get(boardId);
    if (sub && sub.handle) {
      sub.handle.stop();
    }
    this.subscriptions.delete(boardId);
  }

  /**
   * Pull changes from server
   * @param {string} boardId - Board ID
   * @param {Object} options - Pull options
   * @returns {Promise<Object>} Pull result
   */
  async pullChanges(boardId, options = {}) {
    const syncState = this.syncStates.get(boardId);
    if (!syncState) {
      throw new Error('No sync state for board: ' + boardId);
    }

    const { limit = 100, includeTypes = null, excludeTypes = null } = options;

    return new Promise((resolve, reject) => {
      Meteor.call(
        'incrementalSync.getChanges',
        boardId,
        syncState.currentSequence,
        { limit, includeTypes, excludeTypes },
        (error, result) => {
          if (error) {
            reject(error);
            return;
          }

          // Apply changes
          if (result.changes && result.changes.length > 0) {
            this.applyChanges(boardId, result.changes);

            // Update sync state
            syncState.currentSequence = result.currentSequence;
            syncState.lastSyncedAt = new Date();
          }

          resolve(result);
        },
      );
    });
  }

  /**
   * Apply changes to local collections
   * @param {string} boardId - Board ID
   * @param {Array} changes - Changes to apply
   */
  applyChanges(boardId, changes) {
    const collectionMap = {
      boards: 'boards',
      cards: 'cards',
      lists: 'lists',
      swimlanes: 'swimlanes',
      activities: 'activities',
      card_comments: 'card_comments',
      card_comment_reactions: 'card_comment_reactions',
      checklists: 'checklists',
      checklist_items: 'checklist_items',
      custom_fields: 'custom_fields',
      users: 'users',
      settings: 'settings',
    };

    changes.forEach((change) => {
      try {
        const {
          collection,
          documentId,
          operation,
          document,
          fields,
          removedFields,
        } = change;

        const meteorCollection = collectionMap[collection];
        if (!meteorCollection) {
          console.warn('Unknown collection for change:', collection);
          return;
        }

        // Get the actual collection
        let collectionObj;
        try {
          collectionObj = Mongo.Collection.get(meteorCollection);
        } catch (e) {
          // Collection might not be defined yet
          return;
        }

        if (!collectionObj) {
          return;
        }

        switch (operation) {
          case 'insert':
          case 'replace':
            if (document) {
              // Check if document already exists
              const existing = collectionObj.findOne(documentId);
              if (!existing) {
                collectionObj.insert({ _id: documentId, ...document });
              } else {
                collectionObj.update(documentId, { $set: document });
              }
            }
            break;

          case 'update':
            if (fields) {
              collectionObj.update(documentId, { $set: fields });
            }
            if (removedFields && removedFields.length > 0) {
              const unsetModifier = {};
              removedFields.forEach((field) => {
                unsetModifier[field] = '';
              });
              collectionObj.update(documentId, { $unset: unsetModifier });
            }
            break;

          case 'remove':
            collectionObj.remove(documentId);
            break;
        }
      } catch (error) {
        console.error('Failed to apply change:', error, change);
      }
    });
  }

  /**
   * Get current sync state
   * @param {string} boardId - Board ID
   * @returns {Object} Sync state
   */
  getSyncState(boardId) {
    return this.syncStates.get(boardId);
  }

  /**
   * Check if subscription is ready
   * @param {string} boardId - Board ID
   * @returns {boolean} Ready status
   */
  isReady(boardId) {
    const sub = this.subscriptions.get(boardId);
    return sub && sub.handle && sub.handle.ready();
  }

  /**
   * Get stats
   * @returns {Object} Stats
   */
  getStats() {
    return {
      activeSubscriptions: this.subscriptions.size,
      trackedBoards: this.syncStates.size,
      isEnabled: this.isEnabled,
    };
  }
}

// Create singleton
export const incrementalSyncManager = new IncrementalSyncManager();

// ============================================================================
// Backward Compatibility: Override Meteor.subscribe for board subscriptions
// ============================================================================

const originalSubscribe = Meteor.subscribe;

Meteor.subscribe = function (name, ...args) {
  // Check if this is a board subscription and we should use incremental sync
  if (name === 'board' && incrementalSyncManager.isEnabled) {
    const boardId = args[0];
    const skipActivities = args[1] || false;

    // Use our incremental sync subscription instead
    return incrementalSyncManager.subscribe(boardId, { skipActivities });
  }

  // For other subscriptions, use original behavior
  return originalSubscribe.apply(this, arguments);
};

// ============================================================================
// Export for use in other files
// ============================================================================

if (typeof window !== 'undefined') {
  window.IncrementalSyncManager = IncrementalSyncManager;
  window.incrementalSyncManager = incrementalSyncManager;
}
