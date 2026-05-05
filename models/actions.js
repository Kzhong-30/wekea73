// ============================================================================
// Actions Model - Re-export from shared-models for backward compatibility
// ============================================================================

import { Actions } from '/imports/startup/shared-models';

export default Actions;

// For CommonJS compatibility
if (typeof module !== 'undefined') {
  module.exports = Actions;
  module.exports.default = Actions;
}
