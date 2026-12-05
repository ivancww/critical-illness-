# Recruit return navigation — v0.6.18

2026-12-06. Front End navigation only. The existing engine, Official data, GAS, authorization and User storage are unchanged. Version/cache tags advance through the existing independent release mechanism.

A Recruit launch uses the exact production App path with `avaEntry=frontend&avaFrom=recruit&avaRecruitPage=ava-method`. The context is not authentication. Only the fixed AVA origin and four exact App paths resolve; the return destination is constructed locally, never copied from a URL parameter. No candidate or financial data is transmitted.

The header shows 返回 Recruit for this context. Normal Platform, User, Admin and standalone entry retain their existing behavior. Same-tab launch avoids duplicates and supports installed shells. A valid existing Recruit opener is focused where allowed; otherwise the fixed Recruit deep link restores the active local candidate. Missing sessions safely show the module presentation without deleting existing storage.

Validation: `node --test tests/recruit-return.test.cjs` and `node tests/recruit-return.browser.cjs`. The latter isolates the navigation module; the coordinated Recruit PR runs all five actual App sources at production origins. Cloud endpoints are blocked in integration QA. Physical Safari/Chrome/PWA and post-deployment verification remain separate checks.
