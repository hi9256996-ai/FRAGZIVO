import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const rulesPath = path.resolve(process.cwd(), 'firestore.rules');
const storageRulesPath = path.resolve(process.cwd(), 'storage.rules');
const blueprintPath = path.resolve(process.cwd(), 'firebase-blueprint.json');

test('firestore.rules exists and covers every collection declared in firebase-blueprint.json', () => {
  const rules = fs.readFileSync(rulesPath, 'utf8');
  const blueprint = JSON.parse(fs.readFileSync(blueprintPath, 'utf8')) as {
    firestore: Record<string, unknown>;
  };

  assert.match(rules, /rules_version = '2';/);
  assert.match(rules, /match \/\{document=\*\*\}\s*\{\s*allow read, write: if false;\s*\}/);

  const expectedMatches = [
    'match /users/{userId}',
    'match /sellerProfiles/{sellerId}',
    'match /portfolioItems/{itemId}',
    'match /categories/{categoryId}',
    'match /services/{serviceId}',
    'match /orders/{orderId}',
    'match /messages/{messageId}',
    'match /events/{eventId}',
    'match /reviews/{reviewId}',
    'match /disputes/{disputeId}',
    'match /announcements/{announcementId}',
    'match /notifications/{notificationId}',
    'match /supportTickets/{ticketId}',
    'match /platformConfig/{configId}',
    'match /auditLogs/{logId}',
    'match /admins/{userId}',
    'match /paymentTransactions/{txId}',
  ];

  assert.equal(Object.keys(blueprint.firestore).length, 17);
  for (const m of expectedMatches) {
    assert.ok(rules.includes(m), `Missing match block: ${m}`);
  }
});

test('Dirty Dozen security assertions and seller/portfolio/payment guards are enforced in firestore.rules', () => {
  const rules = fs.readFileSync(rulesPath, 'utf8');

  // 1. No self-assigned admin role or self-verification on user creation
  assert.match(rules, /incoming\(\)\.role in \['customer', 'seller'\]/);
  assert.match(rules, /incoming\(\)\.isVerified == false/);
  // 2. Email spoofing prevention + custom claim / registry verification for Super Admin
  assert.match(rules, /request\.auth\.token\.email_verified == true/);
  assert.match(rules, /request\.auth\.token\.superAdmin == true/);
  assert.match(rules, /ratankundu8654@gmail\.com/);
  // 3. PII isolation on users collection
  assert.match(rules, /allow get: if isValidId\(userId\) && \(isOwner\(userId\) \|\| isAdmin\(\)\);/);
  // 4. Registered seller check for service & portfolio publishing
  assert.match(rules, /function isRegisteredSeller\(\)/);
  assert.match(rules, /data\.pricingType in \['fixed', 'starting_from'\]/);
  assert.match(rules, /data\.mimeType in \['image\/jpeg', 'image\/png', 'image\/webp'\]/);
  assert.match(rules, /data\.fileSize <= 5242880/);
  assert.match(rules, /incoming\(\)\.storagePath\.split\('\/'\)\[1\] == request\.auth\.uid/);
  // 5. Master Gate parent lookup on order messages & events
  assert.match(rules, /get\(\/databases\/\$\(database\)\/documents\/orders\/\$\(orderId\)\)/);
  // 6. Prevent self-ordering and lock terminal order states
  assert.match(rules, /incoming\(\)\.customerId != incoming\(\)\.sellerId/);
  assert.match(rules, /!\(existing\(\)\.status in \['completed', 'cancelled', 'rejected'\]\)/);
  // 7. Immutable auditLogs & server-only payment ledger
  assert.match(rules, /match \/paymentTransactions\/\{txId\}[\s\S]*allow create, update, delete: if false;/);
  assert.match(rules, /allow update, delete: if false;/);
  // 8. Strict temporal integrity with request.time
  assert.match(rules, /incoming\(\)\.createdAt == request\.time/);
  assert.match(rules, /incoming\(\)\.updatedAt == request\.time/);
  // 9. ID poisoning regex guard
  assert.match(rules, /id\.matches\('\^\[a-zA-Z0-9_\\\\-\]\+\$'\)/);
});

test('storage.rules protects portfolio uploads by owner, MIME type, and 5MB cap', () => {
  const storageRules = fs.readFileSync(storageRulesPath, 'utf8');
  assert.match(storageRules, /rules_version = '2';/);
  assert.match(storageRules, /match \/portfolios\/\{sellerId\}\/\{fileName\}/);
  assert.match(storageRules, /request\.auth\.uid == sellerId/);
  assert.match(storageRules, /5 \* 1024 \* 1024/);
  assert.match(storageRules, /'image\/jpeg', 'image\/png', 'image\/webp'/);
});
