// ============================================================================
// Lists Model - Re-export from shared-models for backward compatibility
// ============================================================================

import { Lists } from '/imports/startup/shared-models';

export default Lists;

// For CommonJS compatibility
if (typeof module !== 'undefined') {
  module.exports = Lists;
  module.exports.default = Lists;
}
