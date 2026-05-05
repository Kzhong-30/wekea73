// ============================================================================
// Checklists Model - Re-export from shared-models for backward compatibility
// ============================================================================

import { Checklists } from '/imports/startup/shared-models';

export default Checklists;

// For CommonJS compatibility
if (typeof module !== 'undefined') {
  module.exports = Checklists;
  module.exports.default = Checklists;
}
