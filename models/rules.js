// ============================================================================
// Rules Model - Re-export from shared-models for backward compatibility
// ============================================================================

import { Rules } from '/imports/startup/shared-models';

export default Rules;

// For CommonJS compatibility
if (typeof module !== 'undefined') {
  module.exports = Rules;
  module.exports.default = Rules;
}
