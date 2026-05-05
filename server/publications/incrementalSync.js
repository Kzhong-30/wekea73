// ============================================================================
// Incremental Sync Publication
// 
// This is the core of the new incremental sync system:
// 1. Initial full sync with sequence marker
// 2. Incremental updates via change log
// 3. Lightweight WebSocket notifications
// ============================================================================

import { Meteor } from 'meteor/meteor';
import { Match, check } from 'meteor/check';
import {
  Boards,
  Cards,
  Lists,
  Swimlanes,
  Activities,
  CardComments,
  Checklists,
  ChecklistItems,
  Users,
  ChangeLogs,
} from '/imports/startup/shared-models';

import {
  allowIsBoardMember,
} from '/server/lib/utils';

import {
  getChangesSince,
  getCurrentBoardSequence,
  CHANGE_LOG_CONFIG,
} from '/server/lib/changeLog';

// ============================================================================
// Sync Status Collection (client-side only, but published from server)
// ============================================================================

export const SyncStatus = new Mongo.Collection('sync_status');

// ============================================================================
// Incremental Board Sync Publication
// 
// This publication:
// 1. Sends initial full data if needed
// 2. Sends lightweight change notifications
// 3. Client pulls actual changes via method call
// ============================================================================

Meteor.publish('board-incremental', function(boardId, options = {}) {
  check(boardId, String);
  check(options, Match.Maybe(Object));
  
  const self = this;
  const userId = self.userId;
  
  if (!userId) {
    return self.ready();
  }
  
  const board = Boards.findOne(boardId);
  if (!board) {
    return self.ready();
  }
  
  if (!allowIsBoardMember(userId, board)) {
    return self.ready();
  }
  
  // Options
  const {
    initialSync = true,
    sinceSequence = 0,
    batchSize = CHANGE_LOG_CONFIG.batchSize,
  } = options;
  
  let currentSequence = sinceSequence;
  let initialSyncComplete = false;
  
  // ==========================================================================
  // Step 1: Initial Full Sync (if requested and first time)
  // ==========================================================================
  
  if (initialSync && sinceSequence === 0) {
    currentSequence = getCurrentBoardSequence(boardId);
    
    // Board itself
    const boardDoc = Boards.findOne(boardId);
    if (boardDoc) {
      self.added('boards', boardDoc._id, {
        ...boardDoc,
        lastChangeSequence: currentSequence,
      });
    }
    
    // Lists
    const lists = Lists.find({ boardId, archived: { $ne: true } }).fetch();
    lists.forEach(list => {
      self.added('lists', list._id, list);
    });
    
    // Swimlanes
    const swimlanes = Swimlanes.find({ boardId, archived: { $ne: true } }).fetch();
    swimlanes.forEach(swimlane => {
      self.added('swimlanes', swimlane._id, swimlane);
    });
    
    // Cards
    const cards = Cards.find({ boardId, archived: { $ne: true } }).fetch();
    cards.forEach(card => {
      self.added('cards', card._id, card);
    });
    
    // Card Comments
    const comments = CardComments.find({ boardId }).fetch();
    comments.forEach(comment => {
      self.added('card_comments', comment._id, comment);
    });
    
    // Checklists
    const checklists = Checklists.find({ boardId }).fetch();
    checklists.forEach(checklist => {
      self.added('checklists', checklist._id, checklist);
    });
    
    // Checklist Items
    const checklistItems = ChecklistItems.find({ boardId }).fetch();
    checklistItems.forEach(item => {
      self.added('checklist_items', item._id, item);
    });
    
    // Members
    const memberIds = board.members ? board.members.map(m => m.userId) : [];
    const members = Users.find(
      { _id: { $in: memberIds } },
      { 
        fields: { 
          username: 1, 
          'profile.name': 1, 
          'profile.initials': 1,
          'profile.avatarUrl': 1,
        } 
      }
    ).fetch();
    members.forEach(member => {
      self.added('users', member._id, member);
    });
    
    initialSyncComplete = true;
  }
  
  // ==========================================================================
  // Step 2: Catch up on missed changes
  // ==========================================================================
  
  if (sinceSequence > 0) {
    const changes = getChangesSince(boardId, sinceSequence, { limit: batchSize });
    
    changes.forEach(change => {
      applyChangeToSubscription(self, change);
      
      if (change.sequence > currentSequence) {
        currentSequence = change.sequence;
      }
    });
  }
  
  // ==========================================================================
  // Step 3: Send Sync Status
  // ==========================================================================
  
  self.added('sync_status', boardId, {
    _id: boardId,
    currentSequence,
    initialSyncComplete,
    incrementalSyncEnabled: true,
    boardId,
    batchSize,
  });
  
  // ==========================================================================
  // Step 4: Observe ChangeLogs for Real-time Notifications
  // ==========================================================================
  
  const changeLogHandle = ChangeLogs.find({
    boardId,
    sequence: { $gt: currentSequence },
  }).observe({
    added(change) {
      // Send lightweight notification (not full data)
      self.added('change_logs', change._id, {
        _id: change._id,
        sequence: change.sequence,
        collection: change.collection,
        documentId: change.documentId,
        operation: change.operation,
        boardId: change.boardId,
        userId: change.userId,
        createdAt: change.createdAt,
      });
      
      // Update current sequence
      if (change.sequence > currentSequence) {
        currentSequence = change.sequence;
      }
      
      // Update sync status
      self.changed('sync_status', boardId, {
        currentSequence,
      });
      
      // Also update board's lastChangeSequence
      self.changed('boards', boardId, {
        lastChangeSequence: currentSequence,
      });
    }
  });
  
  // ==========================================================================
  // Step 5: Also observe core collections for backward compatibility
  // ==========================================================================
  
  // Board changes
  const boardHandle = Boards.find({ _id: boardId }).observe({
    changed(newDoc, oldDoc) {
      self.changed('boards', boardId, newDoc);
    }
  });
  
  // Lists
  const listsHandle = Lists.find({ boardId }).observe({
    added(doc) {
      self.added('lists', doc._id, doc);
    },
    changed(newDoc, oldDoc) {
      self.changed('lists', newDoc._id, newDoc);
    },
    removed(doc) {
      self.removed('lists', doc._id);
    }
  });
  
  // Swimlanes
  const swimlanesHandle = Swimlanes.find({ boardId }).observe({
    added(doc) {
      self.added('swimlanes', doc._id, doc);
    },
    changed(newDoc, oldDoc) {
      self.changed('swimlanes', newDoc._id, newDoc);
    },
    removed(doc) {
      self.removed('swimlanes', doc._id);
    }
  });
  
  // Cards
  const cardsHandle = Cards.find({ boardId }).observe({
    added(doc) {
      self.added('cards', doc._id, doc);
    },
    changed(newDoc, oldDoc) {
      self.changed('cards', newDoc._id, newDoc);
    },
    removed(doc) {
      self.removed('cards', doc._id);
    }
  });
  
  // ==========================================================================
  // Ready
  // ==========================================================================
  
  self.ready();
  
  // ==========================================================================
  // Cleanup
  // ==========================================================================
  
  self.onStop(() => {
    if (changeLogHandle) changeLogHandle.stop();
    if (boardHandle) boardHandle.stop();
    if (listsHandle) listsHandle.stop();
    if (swimlanesHandle) swimlanesHandle.stop();
    if (cardsHandle) cardsHandle.stop();
  });
});

// ============================================================================
// Helper: Apply Change to Subscription
// ============================================================================

function applyChangeToSubscription(subscription, change) {
  const { collection, documentId, operation, document, fields, removedFields } = change;
  
  const collectionMap = {
    'boards': 'boards',
    'cards': 'cards',
    'lists': 'lists',
    'swimlanes': 'swimlanes',
    'activities': 'activities',
    'card_comments': 'card_comments',
    'card_comment_reactions': 'card_comment_reactions',
    'checklists': 'checklists',
    'checklist_items': 'checklist_items',
    'custom_fields': 'custom_fields',
    'users': 'users',
    'settings': 'settings',
  };
  
  const meteorCollection = collectionMap[collection];
  if (!meteorCollection) {
    return;
  }
  
  switch (operation) {
    case 'insert':
    case 'replace':
      if (document) {
        subscription.added(meteorCollection, documentId, document);
      }
      break;
      
    case 'update':
      if (fields) {
        subscription.changed(meteorCollection, documentId, fields);
      }
      if (removedFields && removedFields.length > 0) {
        const unsetFields = {};
        removedFields.forEach(field => {
          unsetFields[field] = undefined;
        });
        subscription.changed(meteorCollection, documentId, unsetFields);
      }
      break;
      
    case 'remove':
      subscription.removed(meteorCollection, documentId);
      break;
  }
}

// ============================================================================
// Sync Status Publication
// ============================================================================

Meteor.publish('sync-status', function(boardId) {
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
  
  const currentSequence = getCurrentBoardSequence(boardId);
  
  this.added('sync_status', boardId, {
    _id: boardId,
    currentSequence,
    boardId,
    incrementalSyncEnabled: true,
  });
  
  // Observe for changes
  const handle = Boards.find({ _id: boardId }, { fields: { lastChangeSequence: 1 } }).observe({
    changed(newDoc) {
      this.changed('sync_status', boardId, {
        currentSequence: newDoc.lastChangeSequence,
      });
    }.bind(this)
  });
  
  this.ready();
  
  this.onStop(() => {
    if (handle) handle.stop();
  });
});

// ============================================================================
// Multiple Boards Incremental Sync
// ============================================================================

Meteor.publish('boards-incremental', function(boardIds) {
  check(boardIds, [String]);
  
  const userId = this.userId;
  
  if (!userId) {
    return this.ready();
  }
  
  const handles = [];
  
  boardIds.forEach(boardId => {
    const handle = Meteor.subscribe('board-incremental', boardId);
    handles.push(handle);
  });
  
  this.ready();
  
  this.onStop(() => {
    handles.forEach(handle => {
      if (handle && handle.stop) {
        handle.stop();
      }
    });
  });
});

// ============================================================================
// Export for use in other files
// ============================================================================

export {
  applyChangeToSubscription,
};
