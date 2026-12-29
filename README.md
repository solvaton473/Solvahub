## Marketplace release candidate

See [Cash orders, listings and messages](MARKET.md) for setup, controls, tests and rollout. The preview notes below describe the previous release.

# SolvaHub — v0.4.0 Opportunity Connected (public preview)

**Imagine. Build. Earn. Grow.**  
Imagine. Build. Earn. Grow.  
Think Locally. Build Globally.

**We succeed by helping others succeed.** See [deployment guiding principle](GUIDING-PRINCIPLE.md).

### v0.3.0 release note
The current static preview includes Basic/Gold/Platinum/Diamond buyer membership comparisons, a merchant AI credit wallet, demo checkout and 3D Sera. Basic discovery remains free. Future live Sera requires active Platinum/Diamond; future live Auren requires merchant credits. The local demos are free in their respective modes: Auren for merchants and Sera for buyers. Actual upgrades, credit purchases, AI calls and payment processing are disabled. Test prices only: Gold EC$10, Platinum EC$25, Diamond EC$45 per month; 25/100/250 credits EC$5.10/17.90/38.51. Sign in with Google to switch account modes. Historical setup notes below describe earlier prototype behavior; see [W1](W1.md) for current limitations.


### v0.3.1 SolvaServices preview
A free, public service directory for Grenada, Carriacou and Petite Martinique. Navigate to #services, search published providers, filter by trade and parish, or contact a provider by telephone/email for a quote. The directory is intentionally empty until real listings are approved. Signed-in merchants can create, edit and delete their own private service listing drafts from Dashboard > Manage service listings or SolvaBusiness. Client-side role guards are UX controls, not production authorization; Appwrite row permissions isolate drafts, and public service rows are read-only for clients. 

Publication is manual for this preview. An authorized administrator should verify the listing, explicit yes publicationConsent, contact consent, and required fields, then copy only the public fields to public_service_providers (use the draft ID for the public row). Never copy internal consent, account IDs, or private records. Changes/deletions to private drafts do not automatically update public rows; administrators must handle changes, consent withdrawal and unpublishing. Do not advertise credentials as independently verified. No automated approvals, messaging, bookings, reviews, or payments are enabled. No service providers have been seeded. Server-side role enforcement, publication/revocation workflow and live browser testing are required before commercial launch.

### v0.4.0 brand refresh (public preview)
New geometric connection symbol, wordmark, SVG favicon candidate, responsive visual tokens, buyer and merchant homepages, and matching catalog/sign-in/offline styling. See [brand guidelines](BRAND-GUIDELINES.md). No payment or live AI activation; owner approved deployment of this static preview to main. Legacy PNG install icons remain as compatibility fallbacks pending refreshed binary assets and browser verification. SolvaConnect, SolvaLearn and SolvaRewards remain proposed future features.

## 1. Getting started

1. Extract the complete ZIP archive into a folder on your computer.
2. Open `index.html` in Chrome, Edge, Firefox or Safari.
3. Use the navigation to explore the homepage, marketplace, website builder, app builder, affiliates, pricing and contact page.
4. Click any of the ten tabs in the homepage laptop preview. Use arrow keys, Home or End to navigate the tabs by keyboard. Select **Open full workspace** to open the matching full dashboard section. Analytics offers 7-, 30- and 90-day illustrative data; Settings saves your local display name.
5. Select **Start Free** to enter the demonstration merchant workspace. No real registration or payment is required.

All website assets must stay in the same folder as `index.html`. No build tools, package installation, API keys or server are required for the basic demonstration. For a more consistent local testing origin, optionally run `python -m http.server 8000` from the extracted folder (requires Python 3), then open `http://localhost:8000`.

## 2. Package contents

| File | Purpose |
| --- | --- |
| `solvaai.js` | Studio and floating assistant interactions |
| `solvaai.css` | Studio and floating assistant styling |
| `index.html` | Complete responsive website, CSS and JavaScript |
| `solvahub-logo.webp` | Approved original crest, optimized for the website header and footer |
| `solvahub-logo.png` | Reusable 512px website crest; full-resolution master is in the brand kit |
| `favicon.ico` | Browser tab icon (ICO) |
| `favicon-16.png`, `favicon-32.png` | PNG browser icons |
| `apple-touch-icon.png` | Apple home-screen shortcut icon |
| `icon-192.png`, `icon-512.png` | Reusable larger icon assets |
| `README.md` | Setup, usage, maintenance and hosting guide |

The optional promotional banner is not embedded in this release.

## 3. Demonstration features

- Marketplace search, categories and local product drafts.
- Interactive homepage laptop with nine distinct tabs, keyboard navigation, responsive mobile layout, sample analytics period filters, local settings and links into the full workspace.
- Merchant dashboard with illustrative business metrics and separate storefront and analytics views.
- Configurable website and app template previews, with local draft saving.
- Affiliate campaign and demo link generation.
- Simulated SpotPay, local bank, card and payment-link checkout.
- Four proposed subscription tiers in Eastern Caribbean dollars (XCD).
- Contact page and demo-request links.

| Plan | Monthly price | Platform sales fee |
| --- | ---: | ---: |
| Starter | EC$0 | 5% |
| Essential | EC$15 | 4% |
| Professional | EC$49 | 3% |
| Enterprise | EC$149 | 1.5% |

Pricing is proposed; payment processing fees would be separate. Plan selection is simulated.

## 4. Contact information

- WhatsApp: +1 (473) 458-4043 — https://wa.me/14734584043
- Email: solvaton473@gmail.com
- Facebook: https://www.facebook.com/solvaton473
- Instagram: https://www.instagram.com/solvaton473/

Contact links open external services or your email application. Internet access is required for those links. Social account ownership has not been independently verified.

## 5. Editing and hosting

Open `index.html` in a code editor such as VS Code. Core styles, page markup and demonstration logic are contained in that file. Auren uses the separate solvaai.css and solvaai.js files. Keep a backup before making changes. The pricing configuration is in the JavaScript `planData` array; other displayed plan limits may also need to be updated if pricing changes. Replace logo/icon files with matching filenames to revise branding.

To publish a demonstration, upload all extracted files to a static web host, with `index.html` at the site root. Use HTTPS, retain the prototype notices and test navigation, contact links, images, favicon and mobile layouts on the actual domain. The hash-based routes are handled by the page itself. A cached browser favicon may require a refresh or clearing the site cache. The website is not currently deployed by this package. Larger icons are supplied as assets; this is not an installable PWA and no service worker or web manifest is included.

## 6. Important limitations and production roadmap

This is a front-end proof of concept, not a production commerce or financial service. No real account authentication, subscription billing, money transfer, affiliate payout, live AI generation or digital delivery occurs. Business statistics are examples. Drafts and demo transactions are stored in browser local storage where available, not a secure server; do not enter sensitive information. Local data may be lost when browser storage is cleared or the site origin changes. Use the workspace reset control to remove demo data.

Before a real launch, implement secure authentication, server-side authorization, a production database, payment partner agreements and approved APIs, transaction reconciliation, real affiliate tracking, AI service integrations, security testing and applicable legal/regulatory review. SpotPay and bank integrations are planned, not confirmed. Never put private API keys or payment credentials in this static HTML file.

## 7. Version notes

v0.1.2 adds the SolvaHub crest, browser icons and reusable mobile icon assets while retaining the v0.1.1 contact page and interactive prototype. This bundle includes an expanded README and complete local website assets.


v0.1.3 makes the homepage laptop interactive, adds nine distinct views and preserves the original logo, icons, pricing, contact information and prototype workflows. Local demo listings, drafts, campaigns, orders and settings are reflected in the preview. No live services were added.


## 8. Auren Studio and floating assistant (v0.1.4)

- Click Auren on any page to open the floating assistant. Drag the launcher or open panel header using a mouse or touch; focus either drag handle and use arrow keys to move it by keyboard. The panel stays within the viewport.
- Minimize (−) returns to the floating launcher; Hide (×) removes the launcher and panel. Select Show assistant at the bottom right to restore it. Reset position in the open panel returns it to its default corner. Visibility and position are saved locally when storage is available.
- Use the assistant's quick commands or type a request such as “Create a website called Island Studio.” Template generation opens AI Studio; save your current project before replacing it. The chat is session-only.
- Studio includes seven configurable template types, desktop/mobile sandboxed previews, an editable HTML source view, HTML downloads, local saved projects and version restoration. Template revisions support theme changes, testimonials, FAQ, names, headlines and calls to action; revisions regenerate template HTML and can overwrite manual edits. Use version history to restore previous code.
- Live AI is not connected. The assistant uses rules and templates, not a language model; it does not send prompts to any provider. A secure authenticated backend, model API credentials, usage quotas, moderation and billing controls are required for actual model integration. Do not store sensitive data or API keys in browser storage.
- Deploy index.html, solvaai.js, solvaai.css and all included assets together at the GitHub Pages site root. Generated HTML files are separate local prototypes, not published websites or functional payment systems. Review all generated/edited code before deploying.


## 3D Auren mascot

The floating assistant now uses an original procedural 3D model (43 mesh components) in `solva-mascot-model.js`. `solva-mascot.js` provides WebGL rendering and a depth-buffered software fallback; `solva-mascot.css` styles the responsive launcher. The mascot gently floats and turns, supports reduced-motion settings, and retains the original click, drag, hide, minimize, restore and reset-position controls. No external renderer, CDN, or AI API is required. Keep these three files at the site root alongside `index.html` and the original Auren files. The builder remains a local-template demonstration, not a connected language model.

## Google sign-in (test release)

Google OAuth is configured through the SolvaHub Appwrite project. Public project configuration lives in `auth-config.js`; provider credentials stay in Appwrite. Apple is deferred. The token callback verifies the browser's OAuth state, removes callback parameters, creates the Appwrite session, and verifies the account. Test sign-in, account display, refresh and sign-out using an authorized Google test account. Guest access remains available. Existing workspace data is shared local demo data, not private account storage. Never enter confidential information there. For production, evaluate a same-site Appwrite custom domain, strengthen frontend script security, and implement per-account storage permissions.


## Phase 2 development branch

Appwrite database `solvahub` contains `profiles` and `workspace_drafts`. Both tables enable row security and grant only create to authenticated users at table level. The browser creates records with explicit owner-only read/update/delete permissions. Profile IDs match authenticated account IDs; normal concurrent first logins retry after a conflict. Client-side permissions cannot enforce that an arbitrary row ID belongs to its creator; production profile provisioning should move to a trusted backend to prevent ID squatting. No privileged credentials belong in the frontend.

The account dialog saves profile details and uploads JPG/JPEG/PNG/WebP images up to 2 MiB to the private `profile-images` bucket. The avatarUrl field stores a file ID rather than a public URL. Images are fetched using a short-lived Appwrite JWT and displayed as revocable object URLs. Previous uploads are retained until safe cleanup is implemented. The private workspace supports text drafts of products, websites, apps and workspace settings. Existing demo builder, marketplace, settings and checkout data remain local and shared on the browser; private drafts are not automatically published or imported.

Before deployment test Google login, reload, two simultaneous sessions, saving and reopening profile details, image upload and retrieval, image replacement, logout, cross-account access denial, draft CRUD, multiple tabs, unavailable backend, and mobile layouts. Verify demo functionality remains intact. Test limits and browser cookie/fallback-session behavior. A backend must enforce ownership and quotas for production. No live commerce, payments or AI are enabled by this change.

### v0.3.2 assistant experience
Auren (formerly SolvaAI) is the merchant business assistant; Sera (formerly Scout) is the buyer shopping companion. Internal routes, storage keys and gateway IDs remain compatible. Sera supports pointer/touch drag, arrow-key movement, minimize/hide/restore/reset and saved device position. Paid access rules are unchanged. The AI gateway and real payments remain disabled.

### Product photo preview
Merchant photo limits per product: Starter 3, Essential 5, Professional 7, Enterprise 10. Select Product photos in SolvaBusiness > Products to prepare private device-only previews. See [product photo implementation notes](PRODUCT-PHOTOS.md) for the storage plan blocker and server-side launch gates.

### v0.4.0 free assistant demo update
Auren is available only in signed-in Merchant mode; Sera is available only in Buyer mode, including signed-out browsing. No credits or memberships are required for these local demos. Auren opens the local template studio; Sera searches only published catalog data and links to SolvaServices. Both use their original animated 3D mascot models as the floating launcher, with mobile sizes, reduced-motion support, move, minimize, hide and restore controls. Switching modes hides the other assistant and closes its open chat. Save an Auren project before changing modes; unsaved edits are cleared. No live AI requests, payments, paid entitlements, or credit debits are enabled. Local project drafts are browser-only and not private account storage. Browser interaction testing remains required.

### Humanoid assistant artwork update
Auren and Sera now use optimized, transparent WebP renders based on the new humanoid character concepts. The floating buttons use CSS levitation animation, responsive size, and reduced-motion support; the existing interactive controls and role separation are unchanged. The images are rendered artwork, not new rigged 3D models. The original procedural 3D model and renderer scripts are preserved and are loaded if the new image fails. No paid AI or payment changes. Browser and account-mode acceptance testing still required.


### Branding refresh · 28 December 2026
The original royal blue/gold crest is the primary public brand, without a parent-company endorsement. Website, install icons, catalog, offline fallback and portfolio assets were refreshed. Solva Pay uses its approved teal/gold identity; its linked sandbox preview is offline-only and moves no real money. No authentication or checkout behavior was changed.
