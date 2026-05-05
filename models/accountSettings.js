// ============================================================================
// Account Settings Model - Re-export from shared-models for backward compatibility
// ============================================================================

import { AccountSettings } from '/imports/startup/shared-models';

export default AccountSettings;

// For CommonJS compatibility
if (typeof module !== 'undefined') {
  module.exports = AccountSettings;
  module.exports.default = AccountSettings;
}
