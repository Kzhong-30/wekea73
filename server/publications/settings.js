// ============================================================================
// Settings Publications
// ============================================================================

import { Meteor } from 'meteor/meteor';
import { check } from 'meteor/check';
import { Settings, Users } from '/imports/startup/shared-models';

import { isAdmin } from '/server/lib/utils';

// ============================================================================
// Settings Publication
// ============================================================================

Meteor.publish('settings', function () {
  const userId = this.userId;

  if (!userId) {
    return this.ready();
  }

  // Only admin can see all settings
  if (isAdmin(userId)) {
    return Settings.find();
  }

  // Regular users can only see public settings
  return Settings.find({
    $or: [
      { isPublic: true },
      {
        key: {
          $in: [
            'siteName',
            'siteDescription',
            'allowRegistration',
            'defaultBoardPermission',
          ],
        },
      },
    ],
  });
});

// ============================================================================
// Admin Settings Publication
// ============================================================================

Meteor.publish('adminSettings', function () {
  const userId = this.userId;

  if (!userId || !isAdmin(userId)) {
    return this.ready();
  }

  return Settings.find();
});

// ============================================================================
// Current Settings Publication
// ============================================================================

Meteor.publish('currentSettings', function () {
  // Always return at least the default settings
  return Settings.find({}, { limit: 1 });
});
