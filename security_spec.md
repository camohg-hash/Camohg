# Firestore Security Specification — Define A+ AI

## Data Invariants
1. **Strict Ownership**: Every document in `transactions`, `cases`, and `audit_logs` MUST declare `ownerId == request.auth.uid` on creation and preserve `ownerId` immutably on update.
2. **No Self-Privilege Escalation**: Operators creating their own `users/{uid}` profile MUST start with `role == 'analyst'` and `clearance <= 3` unless they are a bootstrapped verified administrator.
3. **Immutable Audit Trail**: Documents in `audit_logs` are strictly append-only (no client updates or deletes except by verified admins).
4. **Terminal Case Protection**: Once a case reaches `status == 'resolved'`, non-admin updates are blocked to preserve forensic chain of custody.
5. **Temporal Integrity**: `createdAt` and `updatedAt` timestamps MUST equal `request.time` on writes.

## Adversarial Payloads Rejected (`PERMISSION_DENIED`)
1. Unauthenticated read/write to any collection.
2. Cross-tenant `get` or `list` where `resource.data.ownerId != request.auth.uid`.
3. Self-assigned `role: 'administrator'` on `users/{uid}` create.
4. Spoofed admin email with `email_verified: false`.
5. Ghost/shadow field injection on any write (blocked by `hasOnly`).
6. Oversized string poisoning (`> 4000` chars in notes or `> 128` chars in IDs).
7. Mutating `ownerId` or `createdAt` during an update.
8. Updating a `resolved` case as a non-admin operator.
9. Client-forged `createdAt` or `updatedAt` timestamp != `request.time`.
10. Updating or deleting an immutable `audit_logs` record as a non-admin.
11. Invalid `status` enum value on `transactions` or `cases`.
12. Creating a document with an invalid path ID containing path traversal or special characters.
