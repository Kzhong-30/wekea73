// ============================================================================
// Custom Fields Model - Re-export from shared-models for backward compatibility
// ============================================================================

import { CustomFields } from '/imports/startup/shared-models';

export default CustomFields;

// For CommonJS compatibility
if (typeof module !== 'undefined') {
  module.exports = CustomFields;
  module.exports.default = CustomFields;
}
