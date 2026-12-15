# FRAGZIVO Firestore Security Specification (Phase 0 TDD)

## 1. Core Data Invariants
1. **PII Isolation**: `/users/{userId}` stores email and private preferences; only the owning user or a verified Super Admin may read it. Public creator info lives strictly in `/sellerProfiles/{sellerId}`.
2. **No Self-Assigned Admin or Verification**: Users creating `/users/{userId}` can only choose `role in ['customer', 'seller']` with `isSuspended == false`. Sellers cannot set `isVerified == true` or `isFeatured == true` on services.
3. **Master Gate Subcollections**: Access to `/orders/{orderId}/messages/{messageId}` and `/orders/{orderId}/events/{eventId}` is gated via `get(/databases/$(database)/documents/orders/$(orderId))` checking `customerId == request.auth.uid || sellerId == request.auth.uid || isAdmin()`.
4. **Terminal Order Locking & Immutable Snapshots**: Once an order reaches `completed`, `cancelled`, or `rejected`, non-admin writes are denied. `commissionSnapshot`, `agreedPrice`, `customerId`, `sellerId`, and `createdAt` are immutable after creation.
5. **Immutable Audit Trail**: `/auditLogs/{logId}` is append-only by Super Admins; `update` and `delete` are permanently denied (`if false`).
6. **Verified Email Gate**: Every write and every bootstrapped admin check requires `request.auth.token.email_verified == true`.

## 2. The "Dirty Dozen" Adversarial Payloads (Must All Be Denied)
1. **Privilege Escalation on Registration**: Creating `/users/{uid}` with `role: "super_admin"`.
2. **Shadow Field Injection (Ghost Field)**: Updating `/sellerProfiles/{uid}` with `{ bio: "ok", isVerified: true }`.
3. **Unverified Admin Email Spoof**: Accessing `/platformConfig/controls` with `email: "ratankundu8654@gmail.com"` and `email_verified: false`.
4. **PII Horizontal Snooping**: Reading `/users/{otherUserId}` as a regular signed-in user.
5. **Client-Delegated Order Scraping**: Running an unscoped `list` on `/orders` as a regular customer.
6. **Cross-Order Message Injection**: Creating `/orders/{otherOrderId}/messages/{msgId}` by a user who is neither customer nor seller of that order.
7. **Terminal Order Tampering**: Updating `/orders/{completedOrderId}` status from `completed` back to `in_progress` as a seller.
8. **Commission Snapshot Forgery**: Updating `commissionSnapshot` or `agreedPrice` on an existing order.
9. **ID Poisoning / Resource Exhaustion**: Writing to `/services/<1500-char-invalid-id>` or injecting a 50KB `title` string.
10. **Fake Verified Review**: Creating `/reviews/{revId}` for a `pending` order or an order belonging to another customer.
11. **Audit Log Erasure**: Attempting `delete` or `update` on `/auditLogs/{logId}` even as an admin.
12. **Self-Featuring a Service**: Seller updating `/services/{svcId}` with `isFeatured: true`.
