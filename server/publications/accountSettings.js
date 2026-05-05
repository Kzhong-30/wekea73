// ============================================================================
// Account Settings Publications
// ============================================================================

import { Meteor } from 'meteor/meteor';
import { check } from 'meteor/check';
import { AccountSettings } from '/imports/startup/shared-models';

// ============================================================================
// User Account Settings Publication
// ============================================================================

Meteor.publish('accountSettings', function () {
  const userId = this.userId;

  if (!userId) {
    return this.ready();
  }

  return AccountSettings.find({ userId });
});

// ============================================================================
// Single Account Setting Publication
// ============================================================================

Meteor.publish('accountSetting', function (key) {
  check(key, String);

  const userId = this.userId;

  if (!userId) {
    return this.ready();
  }

  return AccountSettings.find({ userId, key });
});
