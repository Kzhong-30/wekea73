// ============================================================================
// Integrations Model - Re-export from shared-models for backward compatibility
// ============================================================================

import { Integrations } from '/imports/startup/shared-models';

export default Integrations;

// For CommonJS compatibility
if (typeof module !== 'undefined') {
  module.exports = Integrations;
  module.exports.default = Integrations;
}
