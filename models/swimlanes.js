// ============================================================================
// Swimlanes Model - Re-export from shared-models for backward compatibility
// ============================================================================

import { Swimlanes } from '/imports/startup/shared-models';

export default Swimlanes;

// For CommonJS compatibility
if (typeof module !== 'undefined') {
  module.exports = Swimlanes;
  module.exports.default = Swimlanes;
}
