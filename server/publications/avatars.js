// ============================================================================
// Avatars Publications
// ============================================================================

import { Meteor } from 'meteor/meteor';
import { Match, check } from 'meteor/check';
import { Avatars, Users } from '/imports/startup/shared-models';

import { isAdmin } from '/server/lib/utils';

// ============================================================================
// User Avatar Publication
// ============================================================================

Meteor.publish('userAvatar', function (userId) {
  check(userId, String);

  const currentUserId = this.userId;

  if (!currentUserId) {
    return this.ready();
  }

  return Avatars.find({ userId });
});

// ============================================================================
// Multiple Avatars Publication
// ============================================================================

Meteor.publish('avatars', function (userIds) {
  check(userIds, [String]);

  const currentUserId = this.userId;

  if (!currentUserId) {
    return this.ready();
  }

  return Avatars.find({ userId: { $in: userIds } });
});

// ============================================================================
// All Avatars for Admin Publication
// ============================================================================

Meteor.publish('allAvatars', function (options = {}) {
  check(options, Match.Maybe(Object));

  const userId = this.userId;

  if (!userId || !isAdmin(userId)) {
    return this.ready();
  }

  const { limit = 50, skip = 0 } = options;

  return Avatars.find(
    {},
    {
      sort: { createdAt: -1 },
      limit,
      skip,
    },
  );
});
