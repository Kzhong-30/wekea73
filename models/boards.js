// ============================================================================
// Boards Model - Re-export from shared-models for backward compatibility
// ============================================================================

import { Boards } from '/imports/startup/shared-models';

export default Boards;

// For CommonJS compatibility
if (typeof module !== 'undefined') {
  module.exports = Boards;
  module.exports.default = Boards;
}
