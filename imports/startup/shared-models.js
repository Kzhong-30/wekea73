// ============================================================================
// Shared Models - Loaded by both client and server
// ============================================================================

import { Mongo } from 'meteor/mongo';
import { SimpleSchema } from '/imports/simpleSchema';

// Export all collections
export const Boards = new Mongo.Collection('boards');
export const Cards = new Mongo.Collection('cards');
export const Lists = new Mongo.Collection('lists');
export const Swimlanes = new Mongo.Collection('swimlanes');
export const Users = Meteor.users;
export const Settings = new Mongo.Collection('settings');
export const Activities = new Mongo.Collection('activities');
export const CardComments = new Mongo.Collection('card_comments');
export const CardCommentReactions = new Mongo.Collection(
  'card_comment_reactions',
);
export const Checklists = new Mongo.Collection('checklists');
export const ChecklistItems = new Mongo.Collection('checklist_items');
export const CustomFields = new Mongo.Collection('custom_fields');
export const Integrations = new Mongo.Collection('integrations');
export const InvitationCodes = new Mongo.Collection('invitation_codes');
export const Org = new Mongo.Collection('org');
export const Team = new Mongo.Collection('team');
export const Translation = new Mongo.Collection('translation');
export const Rules = new Mongo.Collection('rules');
export const Actions = new Mongo.Collection('actions');
export const Triggers = new Mongo.Collection('triggers');
export const ImpersonatedUsers = new Mongo.Collection('impersonated_users');
export const SessionData = new Mongo.Collection('session_data');
export const Avatars = new Mongo.Collection('avatars');
export const AccountSettings = new Mongo.Collection('account_settings');
export const UnsavedEdits = new Mongo.Collection('unsaved_edits');
export const Announcements = new Mongo.Collection('announcements');
export const Attachments = new Mongo.Collection('attachments');

// ============================================================================
// Incremental Sync - ChangeLog Collection
// ============================================================================
export const ChangeLogs = new Mongo.Collection('change_logs');

// ============================================================================
// Schemas
// ============================================================================

// Board Schema
Boards.attachSchema(
  new SimpleSchema({
    title: {
      type: String,
      optional: true,
    },
    slug: {
      type: String,
      optional: true,
    },
    description: {
      type: String,
      optional: true,
    },
    color: {
      type: String,
      optional: true,
    },
    members: {
      type: Array,
      optional: true,
      defaultValue: [],
    },
    'members.$': {
      type: Object,
    },
    'members.$.userId': {
      type: String,
    },
    'members.$.isAdmin': {
      type: Boolean,
      optional: true,
      defaultValue: false,
    },
    'members.$.isActive': {
      type: Boolean,
      optional: true,
      defaultValue: true,
    },
    'members.$.isCommentOnly': {
      type: Boolean,
      optional: true,
      defaultValue: false,
    },
    'members.$.isNoComments': {
      type: Boolean,
      optional: true,
      defaultValue: false,
    },
    permission: {
      type: String,
      allowedValues: ['private', 'public'],
      defaultValue: 'private',
    },
    stars: {
      type: Array,
      optional: true,
      defaultValue: [],
    },
    'stars.$': {
      type: String,
    },
    labels: {
      type: Array,
      optional: true,
      defaultValue: [],
    },
    'labels.$': {
      type: Object,
    },
    'labels.$._id': {
      type: String,
    },
    'labels.$.name': {
      type: String,
    },
    'labels.$.color': {
      type: String,
      optional: true,
    },
    archived: {
      type: Boolean,
      optional: true,
      defaultValue: false,
    },
    createdAt: {
      type: Date,
      optional: true,
      autoValue() {
        if (this.isInsert) {
          return new Date();
        }
        if (this.isUpsert) {
          return { $setOnInsert: new Date() };
        }
        this.unset();
      },
    },
    modifiedAt: {
      type: Date,
      optional: true,
      autoValue() {
        return new Date();
      },
    },
    sort: {
      type: Number,
      decimal: true,
      optional: true,
    },
    type: {
      type: String,
      optional: true,
      defaultValue: 'board',
    },
    // For incremental sync
    lastChangeSequence: {
      type: Number,
      optional: true,
      defaultValue: 0,
    },
  }),
);

// List Schema
Lists.attachSchema(
  new SimpleSchema({
    title: {
      type: String,
      optional: true,
    },
    boardId: {
      type: String,
    },
    swimlaneId: {
      type: String,
      optional: true,
    },
    sort: {
      type: Number,
      decimal: true,
      optional: true,
    },
    archived: {
      type: Boolean,
      optional: true,
      defaultValue: false,
    },
    createdAt: {
      type: Date,
      optional: true,
      autoValue() {
        if (this.isInsert) {
          return new Date();
        }
        if (this.isUpsert) {
          return { $setOnInsert: new Date() };
        }
        this.unset();
      },
    },
    modifiedAt: {
      type: Date,
      optional: true,
      autoValue() {
        return new Date();
      },
    },
    wipLimit: {
      type: Object,
      optional: true,
    },
  }),
);

// Swimlane Schema
Swimlanes.attachSchema(
  new SimpleSchema({
    title: {
      type: String,
      optional: true,
    },
    boardId: {
      type: String,
    },
    sort: {
      type: Number,
      decimal: true,
      optional: true,
    },
    archived: {
      type: Boolean,
      optional: true,
      defaultValue: false,
    },
    createdAt: {
      type: Date,
      optional: true,
      autoValue() {
        if (this.isInsert) {
          return new Date();
        }
        if (this.isUpsert) {
          return { $setOnInsert: new Date() };
        }
        this.unset();
      },
    },
    modifiedAt: {
      type: Date,
      optional: true,
      autoValue() {
        return new Date();
      },
    },
  }),
);

// Card Schema
Cards.attachSchema(
  new SimpleSchema({
    title: {
      type: String,
      optional: true,
    },
    description: {
      type: String,
      optional: true,
    },
    boardId: {
      type: String,
    },
    listId: {
      type: String,
    },
    swimlaneId: {
      type: String,
      optional: true,
    },
    sort: {
      type: Number,
      decimal: true,
      optional: true,
    },
    archived: {
      type: Boolean,
      optional: true,
      defaultValue: false,
    },
    createdAt: {
      type: Date,
      optional: true,
      autoValue() {
        if (this.isInsert) {
          return new Date();
        }
        if (this.isUpsert) {
          return { $setOnInsert: new Date() };
        }
        this.unset();
      },
    },
    modifiedAt: {
      type: Date,
      optional: true,
      autoValue() {
        return new Date();
      },
    },
    authorId: {
      type: String,
      optional: true,
    },
    members: {
      type: Array,
      optional: true,
      defaultValue: [],
    },
    'members.$': {
      type: String,
    },
    labelIds: {
      type: Array,
      optional: true,
      defaultValue: [],
    },
    'labelIds.$': {
      type: String,
    },
    color: {
      type: String,
      optional: true,
    },
    startAt: {
      type: Date,
      optional: true,
    },
    dueAt: {
      type: Date,
      optional: true,
    },
    endAt: {
      type: Date,
      optional: true,
    },
    spentTime: {
      type: Number,
      decimal: true,
      optional: true,
      defaultValue: 0,
    },
    isOverdue: {
      type: Boolean,
      optional: true,
      defaultValue: false,
    },
    linkedId: {
      type: String,
      optional: true,
    },
    cardType: {
      type: String,
      optional: true,
      defaultValue: 'cardType-card',
    },
    customFields: {
      type: Array,
      optional: true,
      defaultValue: [],
    },
    'customFields.$': {
      type: Object,
      blackbox: true,
    },
    parentId: {
      type: String,
      optional: true,
    },
    sortOfSubtask: {
      type: Number,
      optional: true,
    },
    receivedAt: {
      type: Date,
      optional: true,
    },
    coverId: {
      type: String,
      optional: true,
    },
  }),
);

// ============================================================================
// ChangeLog Schema - For Incremental Sync
// ============================================================================
ChangeLogs.attachSchema(
  new SimpleSchema({
    // Unique sequence number for ordering
    sequence: {
      type: Number,
      index: true,
    },

    // Board ID - for scoping changes to a specific board
    boardId: {
      type: String,
      optional: true,
      index: true,
    },

    // Collection name: 'boards', 'cards', 'lists', 'swimlanes', etc.
    collection: {
      type: String,
      allowedValues: [
        'boards',
        'cards',
        'lists',
        'swimlanes',
        'activities',
        'card_comments',
        'checklists',
        'checklist_items',
        'custom_fields',
        'users',
        'settings',
      ],
      index: true,
    },

    // Document ID that was changed
    documentId: {
      type: String,
      index: true,
    },

    // Operation type
    operation: {
      type: String,
      allowedValues: ['insert', 'update', 'remove', 'replace'],
      index: true,
    },

    // Full document (for insert/replace)
    document: {
      type: Object,
      optional: true,
      blackbox: true,
    },

    // Changed fields (for update)
    fields: {
      type: Object,
      optional: true,
      blackbox: true,
    },

    // Removed fields (for update)
    removedFields: {
      type: Array,
      optional: true,
    },
    'removedFields.$': {
      type: String,
    },

    // User who made the change
    userId: {
      type: String,
      optional: true,
      index: true,
    },

    // Timestamp
    createdAt: {
      type: Date,
      autoValue() {
        if (this.isInsert) {
          return new Date();
        }
        if (this.isUpsert) {
          return { $setOnInsert: new Date() };
        }
        this.unset();
      },
    },

    // For batch processing
    batchId: {
      type: String,
      optional: true,
      index: true,
    },
  }),
);

// Create indexes for performance
if (Meteor.isServer) {
  // Compound index for board + sequence (most common query)
  ChangeLogs._ensureIndex({ boardId: 1, sequence: 1 });

  // Index for cleanup by age
  ChangeLogs._ensureIndex(
    { createdAt: 1 },
    { expireAfterSeconds: 7 * 24 * 60 * 60 },
  ); // 7 days
}

// ============================================================================
// Helpers
// ============================================================================

Boards.helpers({
  lists() {
    return Lists.find(
      { boardId: this._id, archived: { $ne: true } },
      { sort: { sort: 1 } },
    ).fetch();
  },

  allLists() {
    return Lists.find({ boardId: this._id }, { sort: { sort: 1 } }).fetch();
  },

  swimlanes() {
    return Swimlanes.find(
      { boardId: this._id, archived: { $ne: true } },
      { sort: { sort: 1 } },
    ).fetch();
  },

  allSwimlanes() {
    return Swimlanes.find({ boardId: this._id }, { sort: { sort: 1 } }).fetch();
  },

  cards(selector = {}, options = {}) {
    const defaultSelector = {
      boardId: this._id,
      archived: { $ne: true },
    };
    return Cards.find(
      { ...defaultSelector, ...selector },
      { sort: { sort: 1 }, ...options },
    ).fetch();
  },

  allCards(selector = {}, options = {}) {
    return Cards.find(
      { boardId: this._id, ...selector },
      { sort: { sort: 1 }, ...options },
    ).fetch();
  },

  activities() {
    return Activities.find(
      { boardId: this._id },
      { sort: { createdAt: -1 } },
    ).fetch();
  },

  nullSortSwimlanes() {
    return Swimlanes.find({ boardId: this._id, sort: null }).fetch();
  },

  nullSortLists() {
    return Lists.find({ boardId: this._id, sort: null }).fetch();
  },

  draggableLists() {
    return Lists.find(
      { boardId: this._id, archived: { $ne: true } },
      { sort: { sort: 1 } },
    ).fetch();
  },

  isStarredBy(userId) {
    return this.stars && this.stars.includes(userId);
  },

  isMember(userId) {
    if (!this.members) return false;
    return this.members.some(
      (m) => m.userId === userId && m.isActive !== false,
    );
  },

  isAdmin(userId) {
    if (!this.members) return false;
    return this.members.some((m) => m.userId === userId && m.isAdmin === true);
  },

  hasMember(userId) {
    return this.isMember(userId);
  },

  cardsInInterval(start, end) {
    return Cards.find({
      boardId: this._id,
      archived: { $ne: true },
      startAt: { $lte: end },
      $or: [{ endAt: { $gte: start } }, { endAt: { $exists: false } }],
    }).fetch();
  },

  cardsDueInBetween(start, end) {
    return Cards.find({
      boardId: this._id,
      archived: { $ne: true },
      dueAt: { $gte: start, $lte: end },
    }).fetch();
  },
});

Lists.helpers({
  board() {
    return Boards.findOne(this.boardId);
  },

  swimlane() {
    if (this.swimlaneId) {
      return Swimlanes.findOne(this.swimlaneId);
    }
    return null;
  },

  cards() {
    return Cards.find(
      { listId: this._id, archived: { $ne: true } },
      { sort: { sort: 1 } },
    ).fetch();
  },

  allCards() {
    return Cards.find({ listId: this._id }, { sort: { sort: 1 } }).fetch();
  },
});

Swimlanes.helpers({
  board() {
    return Boards.findOne(this.boardId);
  },

  lists() {
    return Lists.find(
      { swimlaneId: this._id, archived: { $ne: true } },
      { sort: { sort: 1 } },
    ).fetch();
  },

  allLists() {
    return Lists.find({ swimlaneId: this._id }, { sort: { sort: 1 } }).fetch();
  },
});

Cards.helpers({
  board() {
    return Boards.findOne(this.boardId);
  },

  list() {
    return Lists.findOne(this.listId);
  },

  swimlane() {
    if (this.swimlaneId) {
      return Swimlanes.findOne(this.swimlaneId);
    }
    return null;
  },

  checklists() {
    return Checklists.find({ cardId: this._id }).fetch();
  },

  comments() {
    return CardComments.find(
      { cardId: this._id },
      { sort: { createdAt: 1 } },
    ).fetch();
  },

  activities() {
    return Activities.find(
      { cardId: this._id },
      { sort: { createdAt: -1 } },
    ).fetch();
  },

  isAssigned(userId) {
    return this.members && this.members.includes(userId);
  },

  hasSubtasks() {
    return (
      Cards.find({ parentId: this._id, archived: { $ne: true } }).count() > 0
    );
  },

  subtasks() {
    return Cards.find(
      { parentId: this._id, archived: { $ne: true } },
      { sort: { sortOfSubtask: 1 } },
    ).fetch();
  },
});

// Export for reactiveCache
if (typeof module !== 'undefined') {
  module.exports = {
    Boards,
    Cards,
    Lists,
    Swimlanes,
    Users,
    Settings,
    Activities,
    CardComments,
    CardCommentReactions,
    Checklists,
    ChecklistItems,
    CustomFields,
    Integrations,
    InvitationCodes,
    Org,
    Team,
    Translation,
    Rules,
    Actions,
    Triggers,
    ImpersonatedUsers,
    SessionData,
    Avatars,
    AccountSettings,
    UnsavedEdits,
    Announcements,
    Attachments,
    ChangeLogs,
  };
}

// Make available globally for compatibility with old code
if (typeof window !== 'undefined') {
  window.Boards = Boards;
  window.Cards = Cards;
  window.Lists = Lists;
  window.Swimlanes = Swimlanes;
  window.Users = Users;
  window.Settings = Settings;
  window.Activities = Activities;
  window.CardComments = CardComments;
  window.CardCommentReactions = CardCommentReactions;
  window.Checklists = Checklists;
  window.ChecklistItems = ChecklistItems;
  window.CustomFields = CustomFields;
  window.Integrations = Integrations;
  window.InvitationCodes = InvitationCodes;
  window.Org = Org;
  window.Team = Team;
  window.Translation = Translation;
  window.Rules = Rules;
  window.Actions = Actions;
  window.Triggers = Triggers;
  window.ImpersonatedUsers = ImpersonatedUsers;
  window.SessionData = SessionData;
  window.Avatars = Avatars;
  window.AccountSettings = AccountSettings;
  window.UnsavedEdits = UnsavedEdits;
  window.Announcements = Announcements;
  window.ChangeLogs = ChangeLogs;
}
