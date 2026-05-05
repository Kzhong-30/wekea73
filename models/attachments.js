// ============================================================================
// Attachments Model
// ============================================================================

import { Mongo } from 'meteor/mongo';
import { SimpleSchema } from '/imports/simpleSchema';

// Attachments collection
export const Attachments = new Mongo.Collection('attachments');

// Schema
Attachments.attachSchema(
  new SimpleSchema({
    name: {
      type: String,
      optional: true,
    },
    boardId: {
      type: String,
      index: true,
    },
    cardId: {
      type: String,
      index: true,
      optional: true,
    },
    userId: {
      type: String,
      optional: true,
    },
    size: {
      type: Number,
      optional: true,
    },
    type: {
      type: String,
      optional: true,
    },
    description: {
      type: String,
      optional: true,
    },
    meta: {
      type: Object,
      optional: true,
      blackbox: true,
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

// Helper methods for backward compatibility
Attachments.getAttachmentWithBackwardCompatibility = async function (id) {
  return this.findOne(id);
};

Attachments.getAttachmentsWithBackwardCompatibility = async function (
  selector,
) {
  return this.find(selector).fetch();
};

export default Attachments;

// For CommonJS compatibility
if (typeof module !== 'undefined') {
  module.exports = Attachments;
  module.exports.default = Attachments;
}
