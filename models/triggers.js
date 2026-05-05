// ============================================================================
// Triggers Model - Re-export from shared-models for backward compatibility
// ============================================================================

import { Triggers } from '/imports/startup/shared-models';

export default Triggers;

// For CommonJS compatibility
if (typeof module !== 'undefined') {
  module.exports = Triggers;
  module.exports.default = Triggers;
}
