// ============================================================================
// Card Comments Model - Re-export from shared-models for backward compatibility
// ============================================================================

import { CardComments } from '/imports/startup/shared-models';

export default CardComments;

// For CommonJS compatibility
if (typeof module !== 'undefined') {
  module.exports = CardComments;
  module.exports.default = CardComments;
}
