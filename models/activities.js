// ============================================================================
// Activities Model - Re-export from shared-models for backward compatibility
// ============================================================================

import { Activities } from '/imports/startup/shared-models';

export default Activities;

// For CommonJS compatibility
if (typeof module !== 'undefined') {
  module.exports = Activities;
  module.exports.default = Activities;
}
