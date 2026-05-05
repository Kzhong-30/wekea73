// ============================================================================
// Avatars Model - Re-export from shared-models for backward compatibility
// ============================================================================

import { Avatars } from '/imports/startup/shared-models';

export default Avatars;

// For CommonJS compatibility
if (typeof module !== 'undefined') {
  module.exports = Avatars;
  module.exports.default = Avatars;
}
