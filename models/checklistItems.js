// ============================================================================
// Checklist Items Model - Re-export from shared-models for backward compatibility
// ============================================================================

import { ChecklistItems } from '/imports/startup/shared-models';

export default ChecklistItems;

// For CommonJS compatibility
if (typeof module !== 'undefined') {
  module.exports = ChecklistItems;
  module.exports.default = ChecklistItems;
}
