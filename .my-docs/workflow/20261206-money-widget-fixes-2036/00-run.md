# Run card

- **Slug:** 20261206-money-widget-fixes-2036
- **Mode:** full
- **Review profile:** lite
- **Has UI / API / DB / auth/PII/schema:** yes | yes | no | no
- **Status:** running
- **Last stage:** test-lite
- **Next:** gate-c
- **Gate B settle gen:** 1
- **Gate B approved:** yes — gen:1
- **Build armed:** none
- **Gate C approved:** none
- **Last Verify:** verify-pass
- **Last verify-pass at:** 2026-12-06T06:03:46+0700
- **Last verify settle-gen:** 1
- **Lens plan:** api
- **Pending parallel:** none
- **Notes:** ideation-confirmed
- **Provenance:** ideation-confirmed (user: "Use the existing Money dashboard’s 2036 style"); gate-b-approved (user: "I approve building the Money changes.")
- **Test path last run:** lite

## Run log

- API lens and merged result clean
- Test-lite: 74 pass, 1 skip; browser blocked by expired Pocket ID session
- Browser resumed; 9 layouts passed, 6 workflow cases need fixes
- Fix-tests verify-pass; all six previously failing browser checks passed
- Test-lite success — 17 authenticated browser checks passed
