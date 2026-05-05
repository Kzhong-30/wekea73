// ============================================================================
// Session Data Model - Re-export from shared-models for backward compatibility
// ============================================================================

import { SessionData } from '/imports/startup/shared-models';

export default SessionData;

// For CommonJS compatibility
if (typeof module !== 'undefined') {
  module.exports = SessionData;
  module.exports.default = SessionData;
}
