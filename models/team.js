// ============================================================================
// Team Model - Re-export from shared-models for backward compatibility
// ============================================================================

import { Team } from '/imports/startup/shared-models';

export default Team;

// For CommonJS compatibility
if (typeof module !== 'undefined') {
  module.exports = Team;
  module.exports.default = Team;
}
