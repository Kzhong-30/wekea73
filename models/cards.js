// ============================================================================
// Cards Model - Re-export from shared-models for backward compatibility
// ============================================================================

import { Cards } from '/imports/startup/shared-models';

export default Cards;

// For CommonJS compatibility
if (typeof module !== 'undefined') {
  module.exports = Cards;
  module.exports.default = Cards;
}
