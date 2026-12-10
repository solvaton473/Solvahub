# SolvaHub MVP implementation and release gates

## Current development scope
- Private merchant registration, storefront drafts, product drafts (XCD/USD integer minor units), support records, conversation titles, and read-only notifications are connected to the Appwrite client in the development branch.
- Public catalog uses separate public-read, server-write tables. Public content remains empty until moderated server-side publishing is deployed. Store slug uniqueness is enforced on the published table.
- PWA manifest and offline fallback are included. The service worker does not cache account data or OAuth callback URLs.
- Admin operations source is a deployment candidate, not a running endpoint. Use Appwrite Console for authorized administrative review in the interim.

## Admin / moderation
Deploy the admin source as a Node Appwrite Function only after tests. Configure authenticated execution (prefer an administrator label), server-only SOLVA_ADMIN_IDS, and least-privilege dynamic API key scopes for row reads/writes. Verify caller JWT and server-side allowlist independently. Confirm behavior for revoked sessions, forged identifiers, conflicting slugs, partial publishing, disabled accounts, rate limits, and attempts to publish other merchants' data. Add immutable audit events, moderation decisions, unpublishing, pagination and reconciliation before commercial launch. Never send API keys or admin allowlists to the browser.

## Notifications and communications
Notification and AI message tables deny client writes. A trusted service should create notifications with recipient-only read permission, handle read acknowledgement, and send email only after provider verification. Support records are private to their creator; no delivery, merchant inbox, staff response, reviews or chat has been enabled. Implement authenticated participants, server-derived identities, reporting, rate limits, blocking, moderation and consent before releasing customer-to-merchant messaging.

## W1 — live SolvaAI
Use an authenticated Appwrite Function as a gateway. Verify the user session and derive the account ID server-side. Authorize access to each conversation and use trusted writes for both message roles. Keep AI provider keys in function environment variables. Enforce input/output limits, per-user quotas, daily budget ceilings, abuse controls, safe tool allowlists, and user confirmation for consequential actions. Never let AI-generated code execute in the privileged backend or access credentials. Preserve existing sandbox preview. No AI provider is configured and no paid calls are enabled.

## Launch acceptance gates
1. Test Google login, persistence, signout, two independent test users and owner isolation, including files, drafts and parent IDs.
2. Test merchant/store/product create-edit, invalid prices, invalid slugs, and catalog guest access.
3. Test server publishing permissions and moderation, public read-only behavior, and no accidental publication of private contact data.
4. Test PWA install on Android and desktop, offline fallback and callback behavior.
5. Test support intake, notification delivery, audit logs, privacy deletion, quotas and incident response.
6. Confirm payment partner approvals, secure webhook reconciliation and applicable legal/privacy requirements before commerce.
7. Do not merge to production until acceptance tests pass.

## Known blockers
Current plan permits only one storage bucket; second merchant-assets bucket was rejected. Do not upgrade without separate cost decision. Merchant artwork uploads are not wired. Existing demo tools still use local browser storage and must remain clearly marked. Client-side parent checks are convenience, not a security boundary; trusted publishing revalidates ownership. Client-side records need server-enforced quotas and ownership integrity. No production admin UI, email service, live messaging, payment gateway or AI service exists yet.
