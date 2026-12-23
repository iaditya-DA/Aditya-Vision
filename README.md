# Aditya Vision Portal

Internal operations, delivery dispatch, fleet driver, payment ledger, VAN item code lookup, and Display/Defective bin management portal for **Aditya Vision** — built as an installable **React + Vite + Firebase Progressive Web App (PWA)** with a responsive desktop UI and a native-app-like mobile UI (`< 768px`).

**Live App:** [https://aditya-vision-gules.vercel.app](https://aditya-vision-gules.vercel.app)

---

## Features

- **Phone Number + Password Authentication:** Secure `+91` 10-digit mobile number login with persistent sessions, role-based access control, and Super Admin staff provisioning.
- **Dashboard:** Live delivery, active driver, payment due, and payout metrics, quick actions, recent deliveries, and in-app notifications.
- **Display / Defective Bin Update:** Staff request workflow with brand/model autocomplete, per-unit serial number tracking (`binSerials`), atomic admin approval/rejection transactions, and branch-level stock tracking.
- **Deliveries Management:** 3-step mobile / full desktop delivery creation, driver assignment, status updates (`Created` → `Assigned` → `Picked Up` → `In Transit` → `Delivered`), product photo upload with mobile full-screen preview, and Super Admin cleanup.
- **Fleet Drivers:** Driver onboarding, approval workflow, vehicle tracking, and Super-Admin-protected bank details.
- **Payments:** Driver payout requests, approval workflow, payment disbursement recording, and per-driver financial ledger.
- **VAN Item Code Lookup:** Multi-brand catalog search by model, item code, or storage variant, plus PDF catalog extraction and upload management.
- **Reports & Analytics:** Standard operational reports and a Custom Report Builder with saved templates and CSV, Excel (`.xlsx`), PDF, and print exports.
- **Users, Roles & Settings:** Granular module permissions, custom role presets, store/system configuration, and Data Management.
- **Installable PWA & Offline Support:** App-shell caching via Workbox, offline indicator with write-action protection, manual update prompt, and stale-while-revalidate caching.

---

## Tech Stack

- **Frontend:** React 19, Vite 8, Tailwind CSS v4, React Router v7, Lucide React, Recharts
- **Backend & Auth:** Firebase v13 (Authentication, Cloud Firestore with `persistentLocalCache`, Storage)
- **PWA:** `vite-plugin-pwa`, `workbox-build`, `workbox-window`
- **Documents & Exports:** `pdfjs-dist`, `xlsx`, `jspdf`, `jspdf-autotable`
- **Testing & Tooling:** Vitest, `@firebase/rules-unit-testing`, ESLint, Prettier

---

## Screenshots (Demo Data)

> All screenshots below were captured against local Firebase emulators using synthetic demo data.

| Screen | Web (`1440×900`) | Mobile App (`390×844`) |
| :--- | :---: | :---: |
| **Login** | ![Login Web](docs/screenshots/login-web.png) | ![Login Mobile](docs/screenshots/login-mobile.png) |
| **Dashboard** | ![Dashboard Web](docs/screenshots/dashboard-web.png) | ![Dashboard Mobile](docs/screenshots/dashboard-mobile.png) |
| **Bin Update** | ![Bin Update Web](docs/screenshots/bin-update-web.png) | ![Bin Update Mobile](docs/screenshots/bin-update-mobile.png) |
| **Deliveries** | ![Deliveries Web](docs/screenshots/deliveries-web.png) | ![Deliveries Mobile](docs/screenshots/deliveries-mobile.png) |
| **Drivers** | ![Drivers Web](docs/screenshots/drivers-web.png) | ![Drivers Mobile](docs/screenshots/drivers-mobile.png) |
| **Payment Requests** | ![Payment Requests Web](docs/screenshots/payment-requests-web.png) | ![Payment Requests Mobile](docs/screenshots/payment-requests-mobile.png) |
| **Payment History** | ![Payment History Web](docs/screenshots/payment-history-web.png) | ![Payment History Mobile](docs/screenshots/payment-history-mobile.png) |
| **VAN Lookup** | ![VAN Lookup Web](docs/screenshots/van-lookup-web.png) | ![VAN Lookup Mobile](docs/screenshots/van-lookup-mobile.png) |
| **Reports** | ![Reports Web](docs/screenshots/reports-web.png) | ![Reports Mobile](docs/screenshots/reports-mobile.png) |

---

## Install as a Mobile App (PWA)

### Android (Chrome)
1. Open [https://aditya-vision-gules.vercel.app](https://aditya-vision-gules.vercel.app) in **Google Chrome**.
2. Tap **Install** on the bottom sheet popup (or open **More → Install App**, or Chrome menu **⋮ → Install app**).
3. Confirm **Install** to add **Aditya Vision** to your home screen.

### iPhone / iPad (Safari)
1. Open [https://aditya-vision-gules.vercel.app](https://aditya-vision-gules.vercel.app) in **Safari**.
2. Tap the **Share** button at the bottom of Safari.
3. Scroll down, tap **Add to Home Screen**, and then tap **Add**.

---

## Local Setup

### 1. Install Dependencies
```bash
npm install
```

### 2. Environment Variables
Copy `.env.example` to `.env` and fill in your values. Required variable names from `.env.example`:

- `VITE_FIREBASE_API_KEY`
- `VITE_FIREBASE_AUTH_DOMAIN`
- `VITE_FIREBASE_PROJECT_ID`
- `VITE_FIREBASE_STORAGE_BUCKET`
- `VITE_FIREBASE_MESSAGING_SENDER_ID`
- `VITE_FIREBASE_APP_ID`
- `VITE_CLOUDINARY_CLOUD_NAME`
- `VITE_CLOUDINARY_UPLOAD_PRESET`

### 3. Available Scripts

| Command | Description |
| :--- | :--- |
| `npm run dev` | Start Vite development server |
| `npm run build` | Build production bundle and PWA service worker into `dist/` |
| `npm run preview` | Preview production `dist/` build locally |
| `npm run lint` | Run ESLint across the codebase |
| `npm run format` | Format source files with Prettier |
| `npm test` | Run Vitest test suite (Firestore rules & transaction tests) |

### 4. Firebase Deploy Steps
Deploy Firestore security rules and composite indexes using the Firebase CLI:

```bash
firebase deploy --only firestore:rules,firestore:indexes
```

To run the Firestore emulator tests locally:

```bash
npx firebase emulators:exec --project aditya-vision-bin-test --only firestore "npm test"
```
