# SolvaHub — interactive founder prototype v0.1.1

Open `index.html` in a current web browser. No installation, API keys or external dependencies are needed for the prototype. Internet access is required to open external contact links. For local development, run `python -m http.server 8000` from this directory and open `http://localhost:8000`.

## What works
- Responsive homepage, merchant showcase, pricing and navigation.
- Marketplace search and category filtering; locally created product drafts.
- Demo merchant workspace, pricing selection and dashboard tabs.
- Configurable website and app template previews; save and reopen drafts.
- Twelve affiliate link categories; example-domain URL generation and copy.
- Simulated checkout with SpotPay, bank transfer, card and payment link choices.
- Browser-local storage for demo data; reset in Dashboard > Settings.
- Contact page with WhatsApp, email, Facebook and Instagram links supplied by the founder; Book a demo routes to contact. Email and WhatsApp messages are sent by the user outside SolvaHub. Social handle destinations are constructed from the supplied handles and have not been independently verified.

## Boundaries
This is a front-end proof of concept, not a production application. It does not connect to SpotPay, banks, a payment gateway, an AI model, authentication, a database, a deployment service or an email provider. It does not accept payments, deliver products, track real referrals, generate QR codes, schedule meetings or publish apps/websites. Revenue and commission figures are illustrative. No actual accounts or subscriptions are created. Do not enter sensitive personal or financial data. The browser local storage is not secure storage and may be cleared.

The four-tier pricing and commission rates are planning assumptions: Starter EC$0 / 5%; Essential EC$15 / 4%; Professional EC$49 / 3%; Enterprise EC$149 / 1.5%. Payment processing, taxes and overages excluded. Pricing selection and product limits are for demonstration only.

## Production development path
1. Confirm brand/domain and partner authorization, legal/regulatory requirements and merchant settlement model.
2. Port the UI to a maintained web framework with typed APIs, PostgreSQL, real authentication and role-based authorization.
3. Implement merchant onboarding, order lifecycle, immutable audit logs, access controls and reconciliation.
4. Integrate a contracted payment partner in its sandbox with signed webhooks, idempotency, refunds and reconciliation; never store raw card details.
5. Build server-side affiliate attribution, eligibility, fraud controls and approved payout workflows.
6. Connect an AI provider through server-side credentials, usage quotas, content controls, sandboxed code generation and human review; add a secure deployment pipeline.
7. Run accessibility, security, privacy and financial integration testing before any pilot or public launch.

Design: royal blue, navy, white and gold, based on the supplied SolvaHub concept. The hero uses a lightweight gradient rather than a photographic harbor backdrop so the prototype works offline. All merchant listings are examples, not actual offers.
