# Native restore/adoption proof on isolated d047 candidate + engine repair

Command (cwd: .test-artifacts/engine-repair-isolate-d047):
```sh
ARONA_TEST_CHROME=/tmp/ac-night-architecture-browser-kit/extracted/chromium node node_modules/vitest/vitest.mjs run tests/engineering-modularization/adoption-indexeddb.test.ts --maxWorkers=1 --reporter=dot
```

Exit 0; 1 test file, 5 cases passed, 0 skips, 11.79 seconds. The test fixture itself verifies authority independently from a second IDB connection, then reloads browser page to check exact head, progress, rules, assets and receipt. Actual stdout summaries:
- native commit + cold reopen: head id 0fbbd77e-6f4b-46b2-8e6a-feba7fd4ab41, revision 2, frames 1, asset digest acbee41e8dbf618dc8ec1dad1a0e9d6924e6f48e0aef0a426ced3053325a838a.
- H07 abort, first receipt unreadable: operation 35601c53-4d99-46f4-a773-82212605e7c3, head revision 2, directory revision 1, frames 1, readwrite transaction abort, receiptReadAborted=true.
- H07 commit, first receipt unreadable: operation 647a3004-054d-4a24-a023-0ff4f9ea20d5, head revision 3, directory revision 2, frames 2, readwrite transaction complete, receiptReadAborted=true.
- H07 abort, first receipt readable: operation 0b52dcb8-e0a3-4f0a-be3a-71dede298249, head revision 2, directory revision 1, frames 1, readwrite transaction abort, receiptReadAborted=false.
- H07 commit, first receipt readable: operation 14b7fc92-a603-4e0c-858e-40cd4e8c4cf9, head revision 3, directory revision 2, frames 2, readwrite transaction complete, receiptReadAborted=false.
- Aborted scenario material digest a59edee210150b31113c20a09b686c86a249b4d5f4ece08365547766b330139a and asset digest f234c466057cabd1a22d6b1cbc72e7a8dfc295fedcd33f3d1279380c40da824c agree across both receipt modes. Committed scenario material e02904e2cbbea60c4ac0e85d77238a6f8a696e3a1b8fd364306823529e3cecdb and asset acbee41e8dbf618dc8ec1dad1a0e9d6924e6f48e0aef0a426ced3053325a838a agree across both receipt modes.

Original candidate in isolated d047 archive failed engine-repairs expected two public validation calls, observed one. Patched candidate passed 58/58 in engine-repairs (16), adoption-atomicity (26), story-completion (6), story-effect-handoff (4 independent fake IDB), story-recovery-golden (4), story-press-resume (2); native suite tested separately as above. Explicit patch .test-artifacts/engine-repair-restore-boundary.patch. No live product/test source touched by this isolated repair run.
