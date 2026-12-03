# GlowUp Beauty Community

A deployable Node/Express website for a Text Analytics assignment. Includes sign-up/login, CSV registration storage (opens in Excel), review sentiment demo, About/contact, and Razorpay order creation + signature verification.

## Run locally
1. Install Node.js 18+.
2. Run `npm install`.
3. Copy `.env.example` to `.env`; set a long random `SESSION_SECRET`, your `ADMIN_EMAIL`, and Razorpay test keys.
4. Run `npm start` and open http://localhost:3000.

## Excel sign-up records
Registrations are appended to `data/users.csv`; open it in Excel. Passwords are stored as bcrypt hashes, never plain text. Set `ADMIN_EMAIL` to the account email that should be allowed to download `/api/users-export` after logging in.

## Payments
Create a Razorpay account and configure `RAZORPAY_KEY_ID` and `RAZORPAY_KEY_SECRET`. Use test keys for demonstration first. The site creates a minimum ₹1 order and verifies the returned signature server-side. Live payments require Razorpay account activation/KYC and live keys.

## Publish with persistent data
Deploy this repository to Render as a Node web service. Keep the persistent disk mounted at `/opt/render/project/src/data` so CSV registrations survive redeploys. Add all `.env.example` variables in Render's Environment settings. Use a strong random session secret. Set `NODE_ENV=production`.

This starter uses Express's in-memory session store, suitable only for a small classroom demo; use a persistent session store for production-scale use. Never commit `.env` or payment secrets.
