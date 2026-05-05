// ============================================================================
// Settings Model - Re-export from shared-models for backward compatibility
// ============================================================================

import { Settings } from '/imports/startup/shared-models';

export default Settings;

// For CommonJS compatibility
if (typeof module !== 'undefined') {
  module.exports = Settings;
  module.exports.default = Settings;
}
