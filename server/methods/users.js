// ============================================================================
// Users Methods
// ============================================================================

import { Meteor } from 'meteor/meteor';
import { Match, check } from 'meteor/check';
import { Accounts } from 'meteor/accounts-base';
import { Users, Boards, Activities } from '/imports/startup/shared-models';
import { isAdmin } from '/server/lib/utils';

// ============================================================================
// User Profile Methods
// ============================================================================

Meteor.methods({
  // ==========================================================================
  // Update Profile
  // ==========================================================================

  'users.updateProfile'(profile) {
    check(profile, Object);

    const userId = this.userId;

    if (!userId) {
      throw new Meteor.Error('error-not-authorized', 'Not authorized');
    }

    const allowedFields = [
      'name',
      'initials',
      'avatarUrl',
      'language',
      'timezone',
      'dateFormat',
      'emailNotifications',
    ];

    const updates = {};

    Object.keys(profile).forEach((key) => {
      if (allowedFields.includes(key)) {
        updates[`profile.${key}`] = profile[key];
      }
    });

    if (Object.keys(updates).length === 0) {
      return;
    }

    Users.update(userId, { $set: updates });
  },

  // ==========================================================================
  // Change Username
  // ==========================================================================

  'users.changeUsername'(newUsername) {
    check(newUsername, String);

    const userId = this.userId;

    if (!userId) {
      throw new Meteor.Error('error-not-authorized', 'Not authorized');
    }

    // Check if username is already taken
    const existingUser = Users.findOne({ username: newUsername });
    if (existingUser && existingUser._id !== userId) {
      throw new Meteor.Error('error-username-taken', 'Username already taken');
    }

    Users.update(userId, {
      $set: { username: newUsername },
    });
  },

  // ==========================================================================
  // Admin: Create User
  // ==========================================================================

  'users.create'(email, password, profile = {}) {
    check(email, String);
    check(password, String);
    check(profile, Match.Maybe(Object));

    const userId = this.userId;

    if (!userId || !isAdmin(userId)) {
      throw new Meteor.Error('error-not-authorized', 'Not authorized');
    }

    // Check if email is already registered
    const existingUser = Users.findOne({ 'emails.address': email });
    if (existingUser) {
      throw new Meteor.Error('error-email-taken', 'Email already registered');
    }

    const newUserId = Accounts.createUser({
      email,
      password,
      profile: {
        name: profile.name || email.split('@')[0],
        initials: profile.initials || email.substring(0, 2).toUpperCase(),
        ...profile,
      },
    });

    return newUserId;
  },

  // ==========================================================================
  // Admin: Update User
  // ==========================================================================

  'users.updateUser'(targetUserId, updates) {
    check(targetUserId, String);
    check(updates, Object);

    const userId = this.userId;

    if (!userId || !isAdmin(userId)) {
      throw new Meteor.Error('error-not-authorized', 'Not authorized');
    }

    const allowedFields = ['username', 'profile', 'isAdmin'];
    const filteredUpdates = {};

    Object.keys(updates).forEach((key) => {
      if (allowedFields.includes(key)) {
        filteredUpdates[key] = updates[key];
      }
    });

    if (Object.keys(filteredUpdates).length === 0) {
      return;
    }

    Users.update(targetUserId, { $set: filteredUpdates });
  },

  // ==========================================================================
  // Admin: Disable User
  // ==========================================================================

  'users.disable'(targetUserId) {
    check(targetUserId, String);

    const userId = this.userId;

    if (!userId || !isAdmin(userId)) {
      throw new Meteor.Error('error-not-authorized', 'Not authorized');
    }

    // Cannot disable self
    if (targetUserId === userId) {
      throw new Meteor.Error(
        'error-cannot-disable-self',
        'Cannot disable yourself',
      );
    }

    Users.update(targetUserId, {
      $set: { 'services.disabled': true },
    });
  },

  // ==========================================================================
  // Admin: Enable User
  // ============================================================================

  'users.enable'(targetUserId) {
    check(targetUserId, String);

    const userId = this.userId;

    if (!userId || !isAdmin(userId)) {
      throw new Meteor.Error('error-not-authorized', 'Not authorized');
    }

    Users.update(targetUserId, {
      $unset: { 'services.disabled': '' },
    });
  },

  // ==========================================================================
  // Admin: Remove User
  // ============================================================================

  'users.remove'(targetUserId) {
    check(targetUserId, String);

    const userId = this.userId;

    if (!userId || !isAdmin(userId)) {
      throw new Meteor.Error('error-not-authorized', 'Not authorized');
    }

    // Cannot remove self
    if (targetUserId === userId) {
      throw new Meteor.Error(
        'error-cannot-remove-self',
        'Cannot remove yourself',
      );
    }

    // Remove user from all boards
    Boards.update(
      { 'members.userId': targetUserId },
      {
        $pull: { members: { userId: targetUserId } },
      },
      { multi: true },
    );

    // Remove the user
    Users.remove(targetUserId);
  },

  // ==========================================================================
  // Admin: Set Admin
  // ============================================================================

  'users.setAdmin'(targetUserId, isAdminValue) {
    check(targetUserId, String);
    check(isAdminValue, Boolean);

    const userId = this.userId;

    if (!userId || !isAdmin(userId)) {
      throw new Meteor.Error('error-not-authorized', 'Not authorized');
    }

    Users.update(targetUserId, {
      $set: { isAdmin: isAdminValue },
    });
  },

  // ==========================================================================
  // Get Current User Info
  // ============================================================================

  'users.getCurrent'() {
    const userId = this.userId;

    if (!userId) {
      return null;
    }

    return Users.findOne(userId, {
      fields: {
        username: 1,
        emails: 1,
        profile: 1,
        isAdmin: 1,
        createdAt: 1,
      },
    });
  },

  // ==========================================================================
  // Get User Boards
  // ============================================================================

  'users.getBoards'(targetUserId) {
    check(targetUserId, String);

    const userId = this.userId;

    if (!userId) {
      throw new Meteor.Error('error-not-authorized', 'Not authorized');
    }

    // Only admin or self can get user's boards
    if (userId !== targetUserId && !isAdmin(userId)) {
      throw new Meteor.Error('error-not-authorized', 'Not authorized');
    }

    return Boards.find({
      $or: [
        { permission: 'public' },
        {
          members: {
            $elemMatch: { userId: targetUserId, isActive: { $ne: false } },
          },
        },
      ],
      archived: { $ne: true },
    }).fetch();
  },
});
