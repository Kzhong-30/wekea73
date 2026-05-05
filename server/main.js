// ============================================================================
// WeKan Server Entry Point
// ============================================================================

import { Meteor } from 'meteor/meteor';
import { Mongo } from 'meteor/mongo';

// 1. Bootstrap — helpers polyfill (SimpleSchema)
import '/imports/collectionHelpers';
import '/imports/simpleSchema';

// 2. Load all models
import '/imports/startup/shared-models';

// 3. Load reactive cache
import '/imports/reactiveCache';

// 4. Config (server-side only)
import '/config/const';
import '/config/models';

// 5. Server lib
import '/server/lib/utils';
import '/server/lib/security';

// 6. Server publications
import '/server/publications/boards';
import '/server/publications/cards';
import '/server/publications/lists';
import '/server/publications/swimlanes';
import '/server/publications/activities';
import '/server/publications/settings';
import '/server/publications/users';
import '/server/publications/accountSettings';
import '/server/publications/avatars';
import '/server/publications/people';
import '/server/publications/incrementalSync';

// 7. Server methods
import '/server/methods/boards';
import '/server/methods/cards';
import '/server/methods/lists';
import '/server/methods/swimlanes';
import '/server/methods/users';
import '/server/methods/settings';

// 8. Change log and incremental sync
import '/server/lib/changeLog';
import '/server/lib/incrementalSync';

// 9. Migrations
import '/server/migrations';

Meteor.startup(() => {
  console.log('========================================');
  console.log('Wekan Server Started');
  console.log('========================================');
  console.log('Incremental Sync System: Enabled');
  console.log('Change Log Tracking: Active');
  console.log('========================================');
});
