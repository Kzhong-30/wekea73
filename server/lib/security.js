// ============================================================================
// Server Security - Allow/Deny rules
// ============================================================================

import { Meteor } from 'meteor/meteor';
import { Mongo } from 'meteor/mongo';
import { check } from 'meteor/check';
import { Match } from 'meteor/check';
import {
  Boards,
  Cards,
  Lists,
  Swimlanes,
  Activities,
  CardComments,
  Checklists,
  ChecklistItems,
  CustomFields,
  Settings,
} from '/imports/startup/shared-models';

import {
  allowIsBoardMember,
  allowIsBoardAdmin,
  allowIsBoardMemberWithWriteAccess,
  isAdmin,
} from '/server/lib/utils';

// ============================================================================
// Boards
// ============================================================================

Boards.allow({
  insert(userId, doc) {
    // Only logged in users can create boards
    if (!userId) return false;
    return true;
  },

  update(userId, doc, fieldNames, modifier) {
    if (!userId) return false;

    // Admin can update any board
    if (isAdmin(userId)) return true;

    // Board admin can update
    if (allowIsBoardAdmin(userId, doc)) return true;

    // Board member with write access can update certain fields
    if (allowIsBoardMemberWithWriteAccess(userId, doc)) {
      // Only allow certain fields for non-admin members
      const allowedFields = ['stars', 'modifiedAt'];
      return fieldNames.every((field) => allowedFields.includes(field));
    }

    return false;
  },

  remove(userId, doc) {
    if (!userId) return false;

    // Admin can remove any board
    if (isAdmin(userId)) return true;

    // Only board admin can remove
    return allowIsBoardAdmin(userId, doc);
  },

  fetch: ['_id', 'members', 'permission'],
});

// ============================================================================
// Lists
// ============================================================================

Lists.allow({
  insert(userId, doc) {
    if (!userId) return false;

    const board = Boards.findOne(doc.boardId);
    if (!board) return false;

    return allowIsBoardMemberWithWriteAccess(userId, board);
  },

  update(userId, doc, fieldNames, modifier) {
    if (!userId) return false;

    const board = Boards.findOne(doc.boardId);
    if (!board) return false;

    // Admin can update any list
    if (isAdmin(userId)) return true;

    return allowIsBoardMemberWithWriteAccess(userId, board);
  },

  remove(userId, doc) {
    if (!userId) return false;

    const board = Boards.findOne(doc.boardId);
    if (!board) return false;

    // Admin can remove any list
    if (isAdmin(userId)) return true;

    return allowIsBoardMemberWithWriteAccess(userId, board);
  },

  fetch: ['boardId'],
});

// ============================================================================
// Swimlanes
// ============================================================================

Swimlanes.allow({
  insert(userId, doc) {
    if (!userId) return false;

    const board = Boards.findOne(doc.boardId);
    if (!board) return false;

    return allowIsBoardMemberWithWriteAccess(userId, board);
  },

  update(userId, doc, fieldNames, modifier) {
    if (!userId) return false;

    const board = Boards.findOne(doc.boardId);
    if (!board) return false;

    // Admin can update any swimlane
    if (isAdmin(userId)) return true;

    return allowIsBoardMemberWithWriteAccess(userId, board);
  },

  remove(userId, doc) {
    if (!userId) return false;

    const board = Boards.findOne(doc.boardId);
    if (!board) return false;

    // Admin can remove any swimlane
    if (isAdmin(userId)) return true;

    return allowIsBoardMemberWithWriteAccess(userId, board);
  },

  fetch: ['boardId'],
});

// ============================================================================
// Cards
// ============================================================================

Cards.allow({
  insert(userId, doc) {
    if (!userId) return false;

    const board = Boards.findOne(doc.boardId);
    if (!board) return false;

    return allowIsBoardMemberWithWriteAccess(userId, board);
  },

  update(userId, doc, fieldNames, modifier) {
    if (!userId) return false;

    const board = Boards.findOne(doc.boardId);
    if (!board) return false;

    // Admin can update any card
    if (isAdmin(userId)) return true;

    return allowIsBoardMemberWithWriteAccess(userId, board);
  },

  remove(userId, doc) {
    if (!userId) return false;

    const board = Boards.findOne(doc.boardId);
    if (!board) return false;

    // Admin can remove any card
    if (isAdmin(userId)) return true;

    return allowIsBoardMemberWithWriteAccess(userId, board);
  },

  fetch: ['boardId'],
});

// ============================================================================
// Activities
// ============================================================================

Activities.allow({
  insert(userId, doc) {
    if (!userId) return false;

    // Users can only create their own activities
    return doc.userId === userId;
  },

  update(userId, doc, fieldNames, modifier) {
    // Activities should not be updated
    return false;
  },

  remove(userId, doc) {
    if (!userId) return false;

    // Admin can remove any activity
    if (isAdmin(userId)) return true;

    // Users can only remove their own activities
    return doc.userId === userId;
  },

  fetch: ['userId'],
});

// ============================================================================
// Card Comments
// ============================================================================

CardComments.allow({
  insert(userId, doc) {
    if (!userId) return false;

    const board = Boards.findOne(doc.boardId);
    if (!board) return false;

    return allowIsBoardMember(userId, board);
  },

  update(userId, doc, fieldNames, modifier) {
    if (!userId) return false;

    // Users can only update their own comments
    return doc.userId === userId;
  },

  remove(userId, doc) {
    if (!userId) return false;

    // Admin can remove any comment
    if (isAdmin(userId)) return true;

    const board = Boards.findOne(doc.boardId);
    if (!board) return false;

    // Board admin can remove any comment
    if (allowIsBoardAdmin(userId, board)) return true;

    // Users can only remove their own comments
    return doc.userId === userId;
  },

  fetch: ['userId', 'boardId'],
});

// ============================================================================
// Checklists
// ============================================================================

Checklists.allow({
  insert(userId, doc) {
    if (!userId) return false;

    const board = Boards.findOne(doc.boardId);
    if (!board) return false;

    return allowIsBoardMemberWithWriteAccess(userId, board);
  },

  update(userId, doc, fieldNames, modifier) {
    if (!userId) return false;

    const board = Boards.findOne(doc.boardId);
    if (!board) return false;

    return allowIsBoardMemberWithWriteAccess(userId, board);
  },

  remove(userId, doc) {
    if (!userId) return false;

    const board = Boards.findOne(doc.boardId);
    if (!board) return false;

    return allowIsBoardMemberWithWriteAccess(userId, board);
  },

  fetch: ['boardId'],
});

// ============================================================================
// Checklist Items
// ============================================================================

ChecklistItems.allow({
  insert(userId, doc) {
    if (!userId) return false;

    const checklist = Checklists.findOne(doc.checklistId);
    if (!checklist) return false;

    const board = Boards.findOne(checklist.boardId);
    if (!board) return false;

    return allowIsBoardMemberWithWriteAccess(userId, board);
  },

  update(userId, doc, fieldNames, modifier) {
    if (!userId) return false;

    const checklist = Checklists.findOne(doc.checklistId);
    if (!checklist) return false;

    const board = Boards.findOne(checklist.boardId);
    if (!board) return false;

    return allowIsBoardMemberWithWriteAccess(userId, board);
  },

  remove(userId, doc) {
    if (!userId) return false;

    const checklist = Checklists.findOne(doc.checklistId);
    if (!checklist) return false;

    const board = Boards.findOne(checklist.boardId);
    if (!board) return false;

    return allowIsBoardMemberWithWriteAccess(userId, board);
  },

  fetch: ['checklistId'],
});

// ============================================================================
// Custom Fields
// ============================================================================

CustomFields.allow({
  insert(userId, doc) {
    if (!userId) return false;

    const board = Boards.findOne(doc.boardIds && doc.boardIds[0]);
    if (!board) {
      // Global custom field - only admin can create
      return isAdmin(userId);
    }

    return allowIsBoardAdmin(userId, board);
  },

  update(userId, doc, fieldNames, modifier) {
    if (!userId) return false;

    // Admin can update any custom field
    if (isAdmin(userId)) return true;

    const board = Boards.findOne(doc.boardIds && doc.boardIds[0]);
    if (!board) return false;

    return allowIsBoardAdmin(userId, board);
  },

  remove(userId, doc) {
    if (!userId) return false;

    // Admin can remove any custom field
    if (isAdmin(userId)) return true;

    const board = Boards.findOne(doc.boardIds && doc.boardIds[0]);
    if (!board) return false;

    return allowIsBoardAdmin(userId, board);
  },

  fetch: ['boardIds'],
});

// ============================================================================
// Settings
// ============================================================================

Settings.allow({
  insert(userId, doc) {
    // Only admin can insert settings
    return isAdmin(userId);
  },

  update(userId, doc, fieldNames, modifier) {
    // Only admin can update settings
    return isAdmin(userId);
  },

  remove(userId, doc) {
    // Only admin can remove settings
    return isAdmin(userId);
  },
});
