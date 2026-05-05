// ============================================================================
// Server Utils - Permission and utility functions
// ============================================================================

import { Meteor } from 'meteor/meteor';
import { check, Match } from 'meteor/check';
import { Random } from 'meteor/random';
import { Boards } from '/imports/startup/shared-models';

// ============================================================================
// Permission Helpers
// ============================================================================

export function allowIsBoardMember(userId, board) {
  if (!userId) return false;
  if (!board) return false;

  if (board.permission === 'public') return true;

  if (!board.members) return false;

  return board.members.some(
    (member) => member.userId === userId && member.isActive !== false,
  );
}

export function allowIsBoardAdmin(userId, board) {
  if (!userId) return false;
  if (!board) return false;

  if (!board.members) return false;

  return board.members.some(
    (member) =>
      member.userId === userId &&
      member.isAdmin === true &&
      member.isActive !== false,
  );
}

export function allowIsBoardMemberWithWriteAccess(userId, board) {
  if (!userId) return false;
  if (!board) return false;

  if (board.permission === 'public') {
    if (!board.members) return false;
    return board.members.some(
      (member) => member.userId === userId && member.isActive !== false,
    );
  }

  if (!board.members) return false;

  return board.members.some(
    (member) =>
      member.userId === userId &&
      member.isActive !== false &&
      member.isCommentOnly !== true,
  );
}

export function allowIsBoardCommentOnly(userId, board) {
  if (!userId) return false;
  if (!board) return false;

  if (!board.members) return false;

  return board.members.some(
    (member) =>
      member.userId === userId &&
      member.isActive !== false &&
      member.isCommentOnly === true,
  );
}

export function allowIsBoardNoComments(userId, board) {
  if (!userId) return false;
  if (!board) return false;

  if (!board.members) return false;

  return board.members.some(
    (member) =>
      member.userId === userId &&
      member.isActive !== false &&
      member.isNoComments === true,
  );
}

export function isAdmin(userId) {
  if (!userId) return false;

  const user = Meteor.users.findOne(userId);
  if (!user) return false;

  return (
    user.isAdmin === true || (user.profile && user.profile.isAdmin === true)
  );
}

// ============================================================================
// Board Access Helpers
// ============================================================================

export function getBoard(boardId) {
  check(boardId, String);
  return Boards.findOne(boardId);
}

export function getBoardWithPermission(boardId, userId, permission = 'read') {
  check(boardId, String);
  check(userId, Match.Maybe(String));

  const board = Boards.findOne(boardId);
  if (!board) return null;

  if (permission === 'read') {
    if (!allowIsBoardMember(userId, board)) {
      throw new Meteor.Error('error-not-allowed', 'Not allowed');
    }
  } else if (permission === 'write') {
    if (!allowIsBoardMemberWithWriteAccess(userId, board)) {
      throw new Meteor.Error('error-not-allowed', 'Not allowed');
    }
  } else if (permission === 'admin') {
    if (!allowIsBoardAdmin(userId, board)) {
      throw new Meteor.Error('error-not-allowed', 'Not allowed');
    }
  }

  return board;
}

// ============================================================================
// Utility Functions
// ============================================================================

export function generateId() {
  return Random.id();
}

export function normalizeSort(collection, selector, sortField = 'sort') {
  const items = collection.find(selector, { sort: { [sortField]: 1 } }).fetch();

  if (items.length <= 1) return;

  let needsNormalization = false;
  for (let i = 1; i < items.length; i++) {
    const diff = items[i][sortField] - items[i - 1][sortField];
    if (diff < 0.0001) {
      needsNormalization = true;
      break;
    }
  }

  if (!needsNormalization) return;

  items.forEach((item, index) => {
    collection.update(item._id, {
      $set: { [sortField]: (index + 1) * 1 },
    });
  });
}

// ============================================================================
// Export for use in other files
// ============================================================================
if (Meteor.isServer) {
  global.allowIsBoardMember = allowIsBoardMember;
  global.allowIsBoardAdmin = allowIsBoardAdmin;
  global.allowIsBoardMemberWithWriteAccess = allowIsBoardMemberWithWriteAccess;
  global.isAdmin = isAdmin;
}
