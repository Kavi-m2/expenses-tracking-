# 💰 Expense Tracker (Standalone Web & Android)

A beautifully simple, lighting-fast expense tracker completely decoupled from heavy backends! Track your daily expenditures natively on your device without setting up databases.

## Features
- **Offline First**: All your data is stored locally in your browser/device `localStorage`. It is incredibly lightweight and zero-latency.
- **Envelope Budgeting**: Configure specific custom line items to allocate your monthly money dynamically!
- **Data Export**: Need a backup? Export everything effortlessly to a pure CSV sheet. 
- **Cross-Platform**: 100% responsive interface mapping identically onto computers, tablets, and native mobile Android.
- **Automated Capacitor Ready**: Configured perfectly to immediately extract via Node environments to raw `.apk` logic.

## Usage

### 🌐 Deploy on Vercel or Netlify
Because this application is 100% driven via local JS states, this code is completely static.
Simply push this repository to your GitHub and connect it to a free Host like [Vercel](https://vercel.com/) or [Netlify](https://netlify.com/)!
- The configuration files (`vercel.json` and `netlify.toml`) are already mapped to cleanly deploy the root folders for you automatically.

### 📱 Android Application 
A pre-built native Android `.apk` is available in the `android apk/` folder! Just send `ExpenseTracker.apk` to your smartphone and install it!

If you want to manually rebuild the Android logic from scratch:
1. Have Android Studio and Node.JS installed.
2. Run `npm install` inside this root folder.
3. Run `npx cap sync` to populate Android modules.
4. Execute `gradlew assembleDebug` inside the `./android` folder!

Enjoy zero-wait, incredibly fast financial logic!
