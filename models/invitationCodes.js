// ============================================================================
// Invitation Codes Model - Re-export from shared-models for backward compatibility
// ============================================================================

import { InvitationCodes } from '/imports/startup/shared-models';

export default InvitationCodes;

// For CommonJS compatibility
if (typeof module !== 'undefined') {
  module.exports = InvitationCodes;
  module.exports.default = InvitationCodes;
}
