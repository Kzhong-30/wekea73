// ============================================================================
// Server Migrations
// ============================================================================

import { Meteor } from 'meteor/meteor';
import { Mongo } from 'meteor/mongo';
import { Accounts } from 'meteor/accounts-base';

// ============================================================================
// Migrations Collection
// ============================================================================

const Migrations = new Mongo.Collection('migrations');

// ============================================================================
// Migration Runner
// ============================================================================

class MigrationRunner {
  constructor() {
    this.migrations = [];
    this.version = 0;
  }

  add(version, up, down) {
    this.migrations.push({ version, up, down });
    if (version > this.version) {
      this.version = version;
    }
  }

  getCurrentVersion() {
    const migration = Migrations.findOne({ _id: 'control' });
    return migration ? migration.version : 0;
  }

  setCurrentVersion(version) {
    Migrations.upsert(
      { _id: 'control' },
      { $set: { version, updatedAt: new Date() } },
    );
  }

  migrateTo(targetVersion) {
    const currentVersion = this.getCurrentVersion();

    if (targetVersion === undefined) {
      targetVersion = this.version;
    }

    if (targetVersion === currentVersion) {
      console.log(`Already at version ${currentVersion}`);
      return;
    }

    // Sort migrations by version
    const sortedMigrations = [...this.migrations].sort(
      (a, b) => a.version - b.version,
    );

    if (targetVersion > currentVersion) {
      // Migrate up
      const migrationsToRun = sortedMigrations.filter(
        (m) => m.version > currentVersion && m.version <= targetVersion,
      );

      console.log(`Migrating up from ${currentVersion} to ${targetVersion}`);

      migrationsToRun.forEach((migration) => {
        console.log(`  Running migration ${migration.version}`);
        try {
          migration.up();
          this.setCurrentVersion(migration.version);
          console.log(`  Completed migration ${migration.version}`);
        } catch (error) {
          console.error(`  Failed migration ${migration.version}:`, error);
          throw error;
        }
      });
    } else {
      // Migrate down
      const migrationsToRun = sortedMigrations
        .filter((m) => m.version <= currentVersion && m.version > targetVersion)
        .reverse();

      console.log(`Migrating down from ${currentVersion} to ${targetVersion}`);

      migrationsToRun.forEach((migration) => {
        if (migration.down) {
          console.log(`  Rolling back migration ${migration.version}`);
          try {
            migration.down();
            this.setCurrentVersion(migration.version - 1);
            console.log(
              `  Completed rollback of migration ${migration.version}`,
            );
          } catch (error) {
            console.error(
              `  Failed rollback of migration ${migration.version}:`,
              error,
            );
            throw error;
          }
        }
      });
    }

    console.log(
      `Migration complete. Current version: ${this.getCurrentVersion()}`,
    );
  }

  reset() {
    Migrations.remove({});
    console.log('Migrations reset');
  }
}

// Create singleton
export const migrationRunner = new MigrationRunner();

// ============================================================================
// Define Migrations
// ============================================================================

// Migration 1: Initial setup
migrationRunner.add(
  1,
  function up() {
    console.log('Running migration 1: Initial setup');
    // Create default admin user if none exists
    const adminEmail = process.env.ADMIN_EMAIL || 'admin@wekan.local';
    const adminPassword = process.env.ADMIN_PASSWORD || 'admin123';

    const existingAdmin = Meteor.users.findOne({
      'emails.address': adminEmail,
    });

    if (!existingAdmin) {
      console.log('Creating default admin user...');

      const userId = Accounts.createUser({
        email: adminEmail,
        password: adminPassword,
        profile: {
          name: 'Admin',
          initials: 'AD',
        },
      });

      // Make admin
      Meteor.users.update(userId, {
        $set: { isAdmin: true },
      });

      console.log(`Default admin created: ${adminEmail} / ${adminPassword}`);
    }
  },
  function down() {
    console.log('Rolling back migration 1');
    // Note: We don't delete the admin user on rollback
  },
);

// Migration 2: Add ChangeLogs collection indexes
migrationRunner.add(
  2,
  function up() {
    console.log('Running migration 2: Add ChangeLogs collection indexes');

    const { ChangeLogs } = require('/imports/startup/shared-models');

    // Ensure indexes
    if (Meteor.isServer) {
      // Compound index for board + sequence
      ChangeLogs._ensureIndex({ boardId: 1, sequence: 1 });

      // Index for sequence
      ChangeLogs._ensureIndex({ sequence: 1 });

      // Index for collection
      ChangeLogs._ensureIndex({ collection: 1 });

      // Index for documentId
      ChangeLogs._ensureIndex({ documentId: 1 });

      // TTL index for cleanup
      ChangeLogs._ensureIndex(
        { createdAt: 1 },
        { expireAfterSeconds: 7 * 24 * 60 * 60 },
      );

      console.log('ChangeLogs indexes created');
    }
  },
  function down() {
    console.log('Rolling back migration 2');
    // Note: We don't drop indexes on rollback
  },
);

// Migration 3: Add lastChangeSequence to Boards
migrationRunner.add(
  3,
  function up() {
    console.log('Running migration 3: Add lastChangeSequence to Boards');

    const { Boards, ChangeLogs } = require('/imports/startup/shared-models');

    // Add lastChangeSequence field to all boards
    const boards = Boards.find({}).fetch();

    boards.forEach((board) => {
      // Find the highest sequence for this board
      const latestChange = ChangeLogs.findOne(
        { boardId: board._id },
        { sort: { sequence: -1 } },
      );

      const sequence = latestChange ? latestChange.sequence : 0;

      Boards.update(board._id, {
        $set: { lastChangeSequence: sequence },
      });
    });

    console.log(`Updated ${boards.length} boards with lastChangeSequence`);
  },
  function down() {
    console.log('Rolling back migration 3');
    const { Boards } = require('/imports/startup/shared-models');
    Boards.update({}, { $unset: { lastChangeSequence: '' } }, { multi: true });
  },
);

// Migration 4: Create SequenceCounters collection
migrationRunner.add(
  4,
  function up() {
    console.log('Running migration 4: Create SequenceCounters collection');

    const SequenceCounters = new Mongo.Collection('sequence_counters');

    // Initialize global sequence if not exists
    if (!SequenceCounters.findOne({ _id: 'global' })) {
      SequenceCounters.insert({ _id: 'global', seq: 0 });
      console.log('SequenceCounters initialized');
    }
  },
  function down() {
    console.log('Rolling back migration 4');
    // Note: We don't drop the collection on rollback
  },
);

// ============================================================================
// Meteor Methods
// ============================================================================

Meteor.methods({
  'migrations.getVersion'() {
    const userId = this.userId;
    if (!userId) {
      throw new Meteor.Error('error-not-authorized', 'Not authorized');
    }

    // Only admin can check migrations
    const user = Meteor.users.findOne(userId);
    if (!user || !user.isAdmin) {
      throw new Meteor.Error('error-not-authorized', 'Not authorized');
    }

    return {
      current: migrationRunner.getCurrentVersion(),
      latest: migrationRunner.version,
    };
  },

  'migrations.run'(targetVersion) {
    const userId = this.userId;
    if (!userId) {
      throw new Meteor.Error('error-not-authorized', 'Not authorized');
    }

    const user = Meteor.users.findOne(userId);
    if (!user || !user.isAdmin) {
      throw new Meteor.Error('error-not-authorized', 'Not authorized');
    }

    migrationRunner.migrateTo(targetVersion);

    return {
      current: migrationRunner.getCurrentVersion(),
    };
  },

  'migrations.reset'() {
    const userId = this.userId;
    if (!userId) {
      throw new Meteor.Error('error-not-authorized', 'Not authorized');
    }

    const user = Meteor.users.findOne(userId);
    if (!user || !user.isAdmin) {
      throw new Meteor.Error('error-not-authorized', 'Not authorized');
    }

    migrationRunner.reset();

    return { success: true };
  },
});

// ============================================================================
// Run Migrations on Startup
// ============================================================================

Meteor.startup(() => {
  console.log('Checking migrations...');

  const currentVersion = migrationRunner.getCurrentVersion();
  const latestVersion = migrationRunner.version;

  if (currentVersion < latestVersion) {
    console.log(
      `Migrations needed: current=${currentVersion}, latest=${latestVersion}`,
    );

    try {
      migrationRunner.migrateTo(latestVersion);
      console.log('Migrations completed successfully');
    } catch (error) {
      console.error('Migrations failed:', error);
    }
  } else {
    console.log(`No migrations needed. Current version: ${currentVersion}`);
  }
});

// ============================================================================
// Export
// ============================================================================

export { Migrations, MigrationRunner };
