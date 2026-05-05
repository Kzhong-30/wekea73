// ============================================================================
// Impersonated Users Model - Re-export from shared-models for backward compatibility
// ============================================================================

import { ImpersonatedUsers } from '/imports/startup/shared-models';

export default ImpersonatedUsers;

// For CommonJS compatibility
if (typeof module !== 'undefined') {
  module.exports = ImpersonatedUsers;
  module.exports.default = ImpersonatedUsers;
}
