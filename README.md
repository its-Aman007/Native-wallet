# Native Wallet (AI Assistant)

Native Wallet is a personal expense-tracking app for recording income and expenses, reviewing recent transactions, and keeping track of your balance. The client is built with Expo and React Native for Android, iOS, and web. Clerk provides sign-in and sign-up, and an Express API stores transaction data in a Neon PostgreSQL database.

https://expo.dev/accounts/its-aman007s-team/projects/mobile/builds/e31cce3f-7407-4429-8e9d-2d769e3d2147 // Use it to install the app and test it on your device

## Features

- Sign up and sign in with Clerk
- Reset a forgotten password by verifying an emailed code and setting a new password
- Add income and expense transactions with categories
- View recent transactions and a balance, income, and expense summary
- Delete transactions
- Ask the AI wallet assistant about your balance, recent transactions, and spending by category
- A short animated welcome screen before authentication
- API request rate limiting with Upstash Redis

## Project structure

- `mobile/` — Expo Router application and shared React Native UI
- `backend/` — Express API, transaction routes, and database setup

## Requirements

- Node.js and npm
- A Clerk application
- A Neon PostgreSQL database
- Upstash Redis credentials
- A Groq API key for the AI assistant

## Setup

### Backend

1. Install the backend dependencies:

   ```sh
   cd backend
   npm install
   ```

2. Create `backend/.env` and provide:

   ```dotenv
   DATABASE_URL=your_neon_database_connection_string
   UPSTASH_REDIS_REST_URL=your_upstash_redis_rest_url
   UPSTASH_REDIS_REST_TOKEN=your_upstash_redis_rest_token
   CLERK_PUBLISHABLE_KEY=your_clerk_publishable_key
   CLERK_SECRET_KEY=your_clerk_secret_key
   GROQ_API_KEY=your_groq_api_key
   GROQ_MODEL=openai/gpt-oss-120b
   PORT=5000
   ```

   `GROQ_MODEL` is optional. The backend can use `EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY` instead of `CLERK_PUBLISHABLE_KEY` if that variable is already configured. Keep `CLERK_SECRET_KEY` and `GROQ_API_KEY` on the backend; do not put them in the mobile app or commit them to source control. `API_URL` can also be set to the backend's public URL for the production keep-alive job.

3. Start the API:

   ```sh
   npm run dev
   ```

The backend exposes a health check at `/api/health`, transaction endpoints under `/api/transactions`, and the AI assistant at `POST /api/assistant`.

The assistant uses the signed-in Clerk user to look up wallet data and answer finance questions. It does not create, edit, or delete transactions.

### Mobile app

1. Install the app dependencies:

   ```sh
   cd mobile
   npm install
   ```

2. Create `mobile/.env` and set your Clerk publishable key:

   ```dotenv
   EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY=your_clerk_publishable_key
   ```

3. Start Expo:

   ```sh
   npm start
   ```

Use `npm run android`, `npm run ios`, or `npm run web` to start the corresponding target. The API base URL is configured in `mobile/constants/api.js`; update it if you want the app to use a different backend.

## Scripts

### Mobile (`mobile/`)

- `npm start` — start the Expo development server
- `npm run android` — start Expo for Android
- `npm run ios` — start Expo for iOS
- `npm run web` — start Expo for web
- `npm run lint` — run Expo's lint checks

### Backend (`backend/`)

- `npm run dev` — start the API with Nodemon
