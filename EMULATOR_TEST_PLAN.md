# Firebase Emulator Test Plan

`functions/firestore.rules.test.js` covers anonymous users, normal users,
business ownership, cross-owner access, custom-claim administrators, OTP
protection, and administrator writes.

The current checkout does not contain the rules-unit-testing SDK, Firebase
client test SDK, Mocha, or Firebase CLI dependencies in the project manifests.
No packages were installed. Run the test after installing approved test-only
dependencies in an isolated development environment:

```powershell
mocha functions/firestore.rules.test.js
```

The test must run against the Firestore Emulator, never production.
