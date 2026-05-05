// ============================================================================
// Translation Model - Re-export from shared-models for backward compatibility
// ============================================================================

import { Translation } from '/imports/startup/shared-models';

export default Translation;

// For CommonJS compatibility
if (typeof module !== 'undefined') {
  module.exports = Translation;
  module.exports.default = Translation;
}
