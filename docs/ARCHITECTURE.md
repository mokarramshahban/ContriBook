# ContriBook Architecture & API Reference

## 1. Monorepo Structure

```text
ContriBook/
├── client/                 # React (Vite) + Tailwind CSS SPA
│   ├── src/
│   │   ├── api/            # Fetch client using VITE_API_URL & JWT
│   │   ├── components/     # Navbar, modals, UpdatePrompt, WakeupBanner
│   │   ├── context/        # AuthContext (JWT, user, mustChangePassword)
│   │   ├── pages/          # LoginPage, ChangePasswordPage, RoomsPage, RoomDashboardPage
│   │   └── utils/          # Currency & date formatting
│   ├── .env.example
│   └── vercel.json         # SPA fallback rewrite -> /index.html
├── server/                 # Node.js (ESM) + Express + Mongoose API
│   ├── src/
│   │   ├── config/         # Env validation & MongoDB connection
│   │   ├── middleware/     # JWT auth, room guards, rate limiter, error handler
│   │   ├── models/         # User, Room, Expense, Settlement
│   │   ├── routes/         # health, auth, rooms, expenses, settlements, activity
│   │   ├── scripts/        # CLI password reset script
│   │   ├── services/       # Integer minor-unit splits & greedy debt simplification
│   │   └── validators/     # Zod request schemas
│   └── .env.example
├── docs/
│   └── ARCHITECTURE.md     # This file
└── README.md               # Self-hosting guide (MongoDB Atlas + Render + Vercel)
```

---

## 2. Database Models (Mongoose)

- **`User`**: `name`, `email` (unique), `passwordHash` (`select: false`), `mustChangePassword`, `recoveryKeyHash` (`select: false`), `hasRecoveryKey`.
- **`Room`**: `name`, `description`, `location`, `currency` (`INR`, `USD`, etc.), `createdBy`, `members: [{ user, role: 'admin' | 'member', joinedAt }]`, `deletionRequest: { requestedBy, requestedAt, approvals }`.
- **`Expense`**: `room`, `description`, `category`, `amount`, `date`, `paidBy` (locked to `req.user._id`), `splitType` (`equal` | `custom` | `exact`), `splits: [{ user, amount }]`, `createdBy`.
- **`Settlement`**: `room`, `fromUser`, `toUser`, `amount`, `note`, `status` (`recorded` | `confirmed`), `recordedBy`, `confirmedBy`, `confirmedAt`, `settledAt`.

---

## 3. Core Algorithms & Security

- **Integer Minor-Unit Math**: All split and balance calculations run in integer minor units (`Math.round(amount * 100)`) inside `server/src/services/balanceService.js` to avoid floating-point drift.
- **Greedy Debt Simplification**: Net balances (`paid - share + settlementsPaid - settlementsReceived`) are partitioned into creditors and debtors and matched greedily, minimizing transfers to at most `N - 1`.
- **Auth & Recovery**:
  - Passwords and 16-character secret recovery keys are hashed with `bcryptjs` (never stored in plaintext).
  - `/api/auth/login`, `/api/auth/register`, and `/api/auth/reset-with-key` are rate-limited (5 attempts/minute per IP with remaining-attempt feedback).
  - Solo admin CLI fallback: `npm run reset-password -- <email>` in `/server`.

---

## 4. REST API Endpoints

- **Health**: `GET /api/health` (returns `{ status, version, timestamp, db }`)
- **Auth**:
  - `POST /api/auth/register`
  - `POST /api/auth/login`
  - `GET /api/auth/me`
  - `POST /api/auth/change-password`
  - `POST /api/auth/recovery-key`
  - `POST /api/auth/reset-with-key`
- **Rooms**:
  - `GET /api/rooms`, `POST /api/rooms`
  - `GET /api/rooms/:roomId`, `PATCH /api/rooms/:roomId`, `DELETE /api/rooms/:roomId`
  - `POST /api/rooms/:roomId/deletion-request`, `POST /api/rooms/:roomId/deletion-request/approve`, `DELETE /api/rooms/:roomId/deletion-request`
  - `POST /api/rooms/:roomId/participants`, `DELETE /api/rooms/:roomId/participants/:userId`
  - `PATCH /api/rooms/:roomId/participants/:userId/role`
  - `POST /api/rooms/:roomId/participants/:userId/reset-password`
- **Expenses, Settlements & Activity**:
  - `GET / POST /api/rooms/:roomId/expenses`, `PATCH / DELETE /api/rooms/:roomId/expenses/:expenseId`
  - `GET / POST /api/rooms/:roomId/settlements`, `PATCH /api/rooms/:roomId/settlements/:settlementId/confirm`
  - `GET /api/rooms/:roomId/activity`
