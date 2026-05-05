// ============================================================================
// Settings Methods
// ============================================================================

import { Meteor } from 'meteor/meteor';
import { check } from 'meteor/check';
import { Settings } from '/imports/startup/shared-models';
import { isAdmin } from '/server/lib/utils';

// ============================================================================
// Settings Methods
// ============================================================================

Meteor.methods({
  // ==========================================================================
  // Get Settings
  // ==========================================================================

  'settings.get'(key) {
    check(key, String);

    const userId = this.userId;

    const setting = Settings.findOne({ key });

    if (!setting) {
      return null;
    }

    // Only admin can see all settings
    if (!userId || !isAdmin(userId)) {
      if (
        setting.isPublic !== true &&
        ![
          'siteName',
          'siteDescription',
          'allowRegistration',
          'defaultBoardPermission',
        ].includes(key)
      ) {
        throw new Meteor.Error('error-not-authorized', 'Not authorized');
      }
    }

    return setting.value;
  },

  // ==========================================================================
  // Update Settings
  // ============================================================================

  'settings.update'(key, value) {
    check(key, String);
    // value can be any type

    const userId = this.userId;

    if (!userId || !isAdmin(userId)) {
      throw new Meteor.Error('error-not-authorized', 'Not authorized');
    }

    Settings.upsert(
      { key },
      {
        $set: {
          key,
          value,
          updatedAt: new Date(),
          updatedBy: userId,
        },
        $setOnInsert: {
          createdAt: new Date(),
          createdBy: userId,
        },
      },
    );
  },

  // ==========================================================================
  // Get All Settings
  // ============================================================================

  'settings.getAll'() {
    const userId = this.userId;

    if (!userId || !isAdmin(userId)) {
      throw new Meteor.Error('error-not-authorized', 'Not authorized');
    }

    return Settings.find().fetch();
  },

  // ==========================================================================
  // Get Public Settings
  // ============================================================================

  'settings.getPublic'() {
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
    }).fetch();
  },

  // ==========================================================================
  // Delete Setting
  // ============================================================================

  'settings.remove'(key) {
    check(key, String);

    const userId = this.userId;

    if (!userId || !isAdmin(userId)) {
      throw new Meteor.Error('error-not-authorized', 'Not authorized');
    }

    Settings.remove({ key });
  },
});
