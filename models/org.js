// ============================================================================
// Org Model - Re-export from shared-models for backward compatibility
// ============================================================================

import { Org } from '/imports/startup/shared-models';

export default Org;

// For CommonJS compatibility
if (typeof module !== 'undefined') {
  module.exports = Org;
  module.exports.default = Org;
}
