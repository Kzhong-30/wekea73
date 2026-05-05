// ============================================================================
// Users Model - Re-export from shared-models for backward compatibility
// ============================================================================

import { Users } from '/imports/startup/shared-models';

export default Users;

// For CommonJS compatibility
if (typeof module !== 'undefined') {
  module.exports = Users;
  module.exports.default = Users;
}
