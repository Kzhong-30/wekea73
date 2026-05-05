// ============================================================================
// Card Comment Reactions Model - Re-export from shared-models for backward compatibility
// ============================================================================

import { CardCommentReactions } from '/imports/startup/shared-models';

export default CardCommentReactions;

// For CommonJS compatibility
if (typeof module !== 'undefined') {
  module.exports = CardCommentReactions;
  module.exports.default = CardCommentReactions;
}
