# 🍽️ AI Nutrition Tracker

A React-based macro and calorie tracking app with AI-powered nutrition analysis via the Anthropic Claude API. Log your meals, track daily progress against your goals, and get personalized recommendations based on what you've eaten and your upcoming workout.

## Features

- **Meal logging** — track protein, carbs, fats, and calories per meal
- **Daily progress** — visual progress bars showing how you're tracking against your macro goals
- **Configurable goals** — set your own daily targets for each macro
- **AI analysis** — Claude analyzes your day's intake and gives specific, actionable recommendations including pre/post workout nutrition tips and meal prep ideas
- **7-day trend chart** — Recharts line graph showing macro trends over the past week
- **Persistent storage** — meals and goals saved to `localStorage` so your data survives page refreshes

## Tech Stack

| Layer | Technology |
|---|---|
| UI framework | React 18 (hooks: `useState`, `useEffect`) |
| Charts | [Recharts](https://recharts.org/) |
| AI | [Anthropic Claude API](https://docs.anthropic.com/) (`claude-sonnet-4`) |
| Persistence | `localStorage` (browser-native, no backend required) |
| Styling | Inline styles / CSS-in-JS |

## Getting Started

**Requirements:** Node.js 18+

```bash
git clone https://github.com/yourusername/nutrition-tracker.git
cd nutrition-tracker
npm install
npm run dev
```

### Anthropic API Key

This app calls the Anthropic API directly from the browser for the AI analysis feature. Create a `.env` file in the project root:

```
VITE_ANTHROPIC_API_KEY=your_api_key_here
```

Then update the fetch call in `nutrition_tracker.jsx` to include the header:

```js
headers: {
  'Content-Type': 'application/json',
  'x-api-key': import.meta.env.VITE_ANTHROPIC_API_KEY,
  'anthropic-version': '2023-06-01',
  'anthropic-dangerous-direct-browser-access': 'true',
}
```

> **Note:** For a production app, API calls should go through a backend to keep your key private. This setup is intentional for a demo/portfolio project.

## How It Works

### State Management

The component uses two `useState` hooks for core data (`meals`, `dailyGoals`) and two `useEffect` hooks to sync that data to `localStorage` — one to load on mount, one to save on every change. This creates seamless auto-save without any external library.

### AI Analysis

When the user clicks "Get AI Recommendations", the app packages the daily goals, current macro totals, and a list of logged meals into a structured prompt and sends it to Claude. The response is streamed back and displayed in the UI. Claude acts as a nutrition coach, giving percentage-based progress breakdowns and meal-specific suggestions for hitting remaining goals.

### Chart Data

`getLast7DaysData()` iterates over the past 7 days, filters the `meals` array by date string, and aggregates macro totals per day — transforming raw meal logs into the `[{ date, protein, carbs, fats }]` shape that Recharts expects.

## Project Structure

```
nutrition-tracker/
├── nutrition_tracker.jsx   # Main component (all logic and UI)
├── package.json
├── vite.config.js          # or your bundler config
└── .env                    # API key (never committed)
```

## Customization

The `dailyGoals` state can be edited directly in the UI. To change the default starting values, update the initial state in the `useState` call at the top of the component:

```js
const [dailyGoals, setDailyGoals] = useState({
  protein: 160,
  carbs: 300,
  fats: 65,
  calories: 2500
});
```

## License

MIT
