// ============================================================================
// Board Publications
// 
// Supports both traditional full sync and new incremental sync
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
} from '/imports/startup/shared-models';

import {
  allowIsBoardMember,
  allowIsBoardAdmin,
} from '/server/lib/utils';

import {
  getChangesSince,
  getCurrentBoardSequence,
  CHANGE_LOG_CONFIG,
} from '/server/lib/changeLog';

// ============================================================================
// Traditional Full Sync Publication (for backward compatibility)
// ============================================================================

Meteor.publish('board', function(boardId, skipActivities = false, options = {}) {
  check(boardId, String);
  check(skipActivities, Match.Maybe(Boolean));
  check(options, Match.Maybe(Object));
  
  const userId = this.userId;
  
  if (!userId) {
    return this.ready();
  }
  
  const board = Boards.findOne(boardId);
  if (!board) {
    return this.ready();
  }
  
  // Check permissions
  if (!allowIsBoardMember(userId, board)) {
    return this.ready();
  }
  
  // Board itself
  const boardCursor = Boards.find({ _id: boardId });
  
  // Lists in this board
  const listsCursor = Lists.find({ boardId, archived: { $ne: true } });
  
  // Swimlanes in this board
  const swimlanesCursor = Swimlanes.find({ boardId, archived: { $ne: true } });
  
  // Cards in this board
  const cardsCursor = Cards.find({ boardId, archived: { $ne: true } });
  
  // Activities (optional)
  let activitiesCursor = null;
  if (!skipActivities) {
    activitiesCursor = Activities.find(
      { boardId },
      { sort: { createdAt: -1 }, limit: 100 }
    );
  }
  
  // Card Comments
  const cardCommentsCursor = CardComments.find({ boardId });
  
  // Checklists
  const checklistsCursor = Checklists.find({ boardId });
  
  // Checklist Items
  const checklistItemsCursor = ChecklistItems.find({ boardId });
  
  // Board members (mini profiles)
  const memberIds = board.members ? board.members.map(m => m.userId) : [];
  const membersCursor = Users.find(
    { _id: { $in: memberIds } },
    { 
      fields: { 
        username: 1, 
        'profile.name': 1, 
        'profile.initials': 1,
        'profile.avatarUrl': 1,
      } 
    }
  );
  
  // Return all cursors for composite publish
  const cursors = [
    boardCursor,
    listsCursor,
    swimlanesCursor,
    cardsCursor,
    cardCommentsCursor,
    checklistsCursor,
    checklistItemsCursor,
    membersCursor,
  ];
  
  if (activitiesCursor) {
    cursors.push(activitiesCursor);
  }
  
  return cursors;
});

// ============================================================================
// Archived Boards Publication
// ============================================================================

Meteor.publish('archivedBoards', function() {
  const userId = this.userId;
  
  if (!userId) {
    return this.ready();
  }
  
  return Boards.find({
    $and: [
      { archived: true },
      {
        $or: [
          { permission: 'public' },
          { members: { $elemMatch: { userId, isActive: { $ne: false } } } }
        ]
      }
    ]
  });
});

// ============================================================================
// Board List Publication (for home page)
// ============================================================================

Meteor.publish('boards', function() {
  const userId = this.userId;
  
  if (!userId) {
    return this.ready();
  }
  
  // Get all boards where user is a member or board is public
  return Boards.find({
    $and: [
      { archived: { $ne: true } },
      {
        $or: [
          { permission: 'public' },
          { members: { $elemMatch: { userId, isActive: { $ne: false } } } }
        ]
      }
    ]
  }, {
    fields: {
      title: 1,
      slug: 1,
      color: 1,
      members: 1,
      permission: 1,
      stars: 1,
      labels: 1,
      sort: 1,
      type: 1,
      createdAt: 1,
      modifiedAt: 1,
      lastChangeSequence: 1,
    }
  });
});

// ============================================================================
// Incremental Sync Publication
// 
// This is the new optimized publication for incremental sync:
// 1. Initial full sync (if first time)
// 2. Subsequent incremental updates via change log
// 3. Lightweight WebSocket notifications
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
    initialSync = true,           // Whether to do initial full sync
    sinceSequence = 0,            // Sequence number to start from
    batchSize = CHANGE_LOG_CONFIG.batchSize,
  } = options;
  
  // Track subscription state
  let currentSequence = sinceSequence;
  let isReady = false;
  
  // ==========================================================================
  // Step 1: Initial Full Sync (if requested)
  // ==========================================================================
  
  if (initialSync && sinceSequence === 0) {
    // Get current sequence
    currentSequence = getCurrentBoardSequence(boardId);
    
    // Publish board data
    // Using low-level added/changed/removed for better control
    
    // Board
    const boardDoc = Boards.findOne(boardId);
    if (boardDoc) {
      self.added('boards', boardDoc._id, boardDoc);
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
  }
  
  // ==========================================================================
  // Step 2: Catch up on missed changes (if sinceSequence > 0)
  // ==========================================================================
  
  if (sinceSequence > 0) {
    const changes = getChangesSince(boardId, sinceSequence, { limit: batchSize });
    
    changes.forEach(change => {
      applyChangeToSubscription(self, change);
      
      // Update current sequence
      if (change.sequence > currentSequence) {
        currentSequence = change.sequence;
      }
    });
  }
  
  // ==========================================================================
  // Step 3: Real-time Change Notifications
  // ==========================================================================
  
  // Observe change logs for real-time updates
  const changeLogHandle = ChangeLogs.find({
    boardId,
    sequence: { $gt: currentSequence },
  }).observe({
    added(change) {
      // Only send lightweight notification, not full data
      // Client will pull the actual data via method call
      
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
      
      // Also send current sequence as a special document
      self.changed('boards', boardId, {
        lastChangeSequence: currentSequence,
      });
    }
  });
  
  // ==========================================================================
  // Step 4: Observe core collections for backward compatibility
  // ==========================================================================
  
  // Also observe core collections for changes, but use lightweight updates
  // This ensures compatibility with existing clients
  
  // Board
  const boardHandle = Boards.find({ _id: boardId }).observe({
    changed(newDoc, oldDoc) {
      // Only update if not already recorded in change log
      // (change log hooks should handle this, but just in case)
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
  // Step 5: Ready State
  // ==========================================================================
  
  // Send initial sync info
  self.added('sync_status', boardId, {
    _id: boardId,
    currentSequence,
    initialSyncComplete: true,
    incrementalSyncEnabled: true,
    boardId,
  });
  
  isReady = true;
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
  
  // Map collection names to Meteor collection names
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
  };
  
  const meteorCollection = collectionMap[collection];
  if (!meteorCollection) {
    console.warn(`Unknown collection for change: ${collection}`);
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
        // For removed fields, we need to send undefined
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
      
    default:
      console.warn(`Unknown operation: ${operation}`);
  }
}

// ============================================================================
// Board Sync Status Publication
// ============================================================================

Meteor.publish('board-sync-status', function(boardId) {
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
  
  // Return sync status
  this.added('sync_status', boardId, {
    _id: boardId,
    currentSequence: getCurrentBoardSequence(boardId),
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
