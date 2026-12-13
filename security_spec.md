# Security Specification: Define A+ AI

## 1. Data Invariants
- Analysts can only edit their own profiles.
- Transactions are globally readable by authenticated analysts for forensic investigation but only system-writeable in production (though for this app, we'll allow creation).
- Cases can be updated by the assigned analyst or administrators.
- PII (email) is stored in the `analysts` collection and must only be readable by the owner.

## 2. The "Dirty Dozen" Payloads
1. **Analyst Spoofing**: Attempting to create an analyst profile with a DIFFERENT `id` than `request.auth.uid`.
2. **Role Escalation**: An `analyst` attempting to update their `role` to `administrator`.
3. **Ghost Transactions**: Writing a transaction document with extra unvetted fields.
4. **Unauthorized Case Access**: Deleting a case assigned to someone else.
5. **PII Leakage**: Reading another analyst's document to extract their email.
6. **Stat Tampering**: Overwriting a transaction's `score` after creation.
7. **Orphaned Case**: Creating a case for a non-existent `transactionId`.
8. **Malicious Transaction ID**: Injecting a 1.5KB string as a transaction ID.
9. **Creation Timestamp Override**: Setting a `timestamp` in the future for a transaction.
10. **System Field Injection**: Injecting analytic metadata fields into a user profile.
11. **Session Hijacking**: Updating a `sessionToken` on a different analyst's profile.
12. **Mass Data Deletion**: Attempting to delete the entire `transactions` collection.

## 3. Test Runner Concept
(Implicitly handled by the rules logic)
