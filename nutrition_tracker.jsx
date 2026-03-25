import React, { useState, useEffect } from 'react';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';

/**
 * ARCHITECTURE EXPLANATION:
 * 
 * This component uses React hooks for state management:
 * - useState: manages component state (meals, form inputs, AI responses)
 * - useEffect: handles side effects (loading/saving data, API calls)
 * 
 * Data flow:
 * 1. User logs meal → updates state
 * 2. State changes → saves to localStorage (persistence)
 * 3. User requests analysis → sends data to Anthropic API
 * 4. API returns recommendations → displays to user
 */

export default function NutritionTracker() {
  // STATE MANAGEMENT
  // Each piece of state represents a specific concern
  const [meals, setMeals] = useState([]); // Array of all logged meals
  const [currentMeal, setCurrentMeal] = useState({ // Form state for new meal
    name: '',
    protein: '',
    carbs: '',
    fats: '',
    calories: ''
  });
  const [aiAnalysis, setAiAnalysis] = useState(''); // AI recommendation text
  const [loading, setLoading] = useState(false); // Loading state for API calls
  const [dailyGoals, setDailyGoals] = useState({ // User's macro targets
    protein: 160,
    carbs: 300,
    fats: 65,
    calories: 2500
  });

  // EFFECT HOOK: Load saved data when component mounts
  // This runs once when the page loads
  useEffect(() => {
    const savedMeals = localStorage.getItem('nutritionMeals');
    const savedGoals = localStorage.getItem('nutritionGoals');
    
    if (savedMeals) {
      setMeals(JSON.parse(savedMeals));
    }
    if (savedGoals) {
      setDailyGoals(JSON.parse(savedGoals));
    }
  }, []); // Empty dependency array = run only once

  // EFFECT HOOK: Save data whenever meals or goals change
  // This creates auto-save functionality
  useEffect(() => {
    localStorage.setItem('nutritionMeals', JSON.stringify(meals));
    localStorage.setItem('nutritionGoals', JSON.stringify(dailyGoals));
  }, [meals, dailyGoals]); // Runs whenever these values change

  // COMPUTED VALUES
  // These calculate derived data from our state
  const today = new Date().toLocaleDateString();
  
  // Filter meals to only today's entries
  const todaysMeals = meals.filter(meal => meal.date === today);
  
  // Calculate total macros for today
  const todaysTotals = todaysMeals.reduce((acc, meal) => ({
    protein: acc.protein + parseFloat(meal.protein || 0),
    carbs: acc.carbs + parseFloat(meal.carbs || 0),
    fats: acc.fats + parseFloat(meal.fats || 0),
    calories: acc.calories + parseFloat(meal.calories || 0)
  }), { protein: 0, carbs: 0, fats: 0, calories: 0 });

  // EVENT HANDLERS
  // These functions handle user interactions

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setCurrentMeal(prev => ({
      ...prev,
      [name]: value
    }));
  };

  const addMeal = () => {
    // Validation: ensure required fields are filled
    if (!currentMeal.name || !currentMeal.protein) {
      alert('Please enter at least meal name and protein');
      return;
    }

    // Create new meal object with timestamp
    const newMeal = {
      ...currentMeal,
      id: Date.now(), // Unique ID for each meal
      date: today,
      timestamp: new Date().toISOString()
    };

    // Update state immutably (React best practice)
    setMeals(prev => [...prev, newMeal]);
    
    // Reset form
    setCurrentMeal({
      name: '',
      protein: '',
      carbs: '',
      fats: '',
      calories: ''
    });
  };

  const deleteMeal = (id) => {
    setMeals(prev => prev.filter(meal => meal.id !== id));
  };

  // AI ANALYSIS FUNCTION
  // This is where we integrate the Anthropic API
  const analyzeNutrition = async () => {
    setLoading(true);
    setAiAnalysis('');

    try {
      /**
       * API CALL EXPLANATION:
       * 
       * We're sending a POST request to Anthropic's /v1/messages endpoint
       * The body contains:
       * - model: which Claude model to use
       * - max_tokens: response length limit
       * - messages: the conversation (our nutrition data + question)
       * 
       * We structure the prompt to give Claude context about:
       * - Your daily goals
       * - What you've eaten today
       * - Your gym schedule (5-6:30pm)
       * 
       * Claude then acts as a nutrition expert and analyzes the data
       */
      const response = await fetch('https://api.anthropic.com/v1/messages', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model: 'claude-sonnet-4-20250514', // Always use Sonnet 4 for AI-powered artifacts
          max_tokens: 1000,
          messages: [{
            role: 'user',
            content: `You are an expert nutrition coach. Analyze this user's nutrition data and provide specific recommendations.

DAILY GOALS:
- Protein: ${dailyGoals.protein}g
- Carbs: ${dailyGoals.carbs}g
- Fats: ${dailyGoals.fats}g
- Calories: ${dailyGoals.calories}

CURRENT PROGRESS (Today):
- Protein: ${todaysTotals.protein}g
- Carbs: ${todaysTotals.carbs}g
- Fats: ${todaysTotals.fats}g
- Calories: ${todaysTotals.calories}

MEALS LOGGED TODAY:
${todaysMeals.map(m => `- ${m.name}: ${m.protein}g protein, ${m.carbs}g carbs, ${m.fats}g fats`).join('\n')}

CONTEXT:
- User goes to gym from 5-6:30pm
- They meal prep in advance
- Current time: ${new Date().toLocaleTimeString()}

Provide:
1. How they're tracking vs goals (with percentages)
2. Specific suggestions for remaining meals today
3. Pre/post workout nutrition tips
4. Meal prep recommendations for tomorrow

Be concise and actionable.`
          }]
        })
      });

      const data = await response.json();
      
      /**
       * RESPONSE HANDLING:
       * 
       * The API returns a 'content' array that can contain multiple blocks
       * We filter for text blocks and join them together
       * This handles cases where Claude might use multiple content blocks
       */
      const analysisText = data.content
        .filter(item => item.type === 'text')
        .map(item => item.text)
        .join('\n');

      setAiAnalysis(analysisText);

    } catch (error) {
      console.error('AI Analysis Error:', error);
      setAiAnalysis('Error analyzing nutrition. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  // CHART DATA PREPARATION
  // Transform our meals data into format Chart.js expects
  const getLast7DaysData = () => {
    const days = [];
    for (let i = 6; i >= 0; i--) {
      const date = new Date();
      date.setDate(date.getDate() - i);
      const dateStr = date.toLocaleDateString();
      
      const dayMeals = meals.filter(m => m.date === dateStr);
      const dayTotals = dayMeals.reduce((acc, meal) => ({
        protein: acc.protein + parseFloat(meal.protein || 0),
        carbs: acc.carbs + parseFloat(meal.carbs || 0),
        fats: acc.fats + parseFloat(meal.fats || 0),
      }), { protein: 0, carbs: 0, fats: 0 });

      days.push({
        date: dateStr,
        ...dayTotals
      });
    }
    return days;
  };

  const chartData = getLast7DaysData();

  // RENDER UI
  return (
    <div style={{ 
      maxWidth: '1200px', 
      margin: '0 auto', 
      padding: '20px',
      fontFamily: 'system-ui, -apple-system, sans-serif'
    }}>
      <h1 style={{ color: '#2563eb', marginBottom: '10px' }}>🍽️ AI Nutrition Tracker</h1>
      <p style={{ color: '#64748b', marginBottom: '30px' }}>
        Track meals, analyze macros, get AI-powered recommendations
      </p>

      {/* DAILY GOALS SECTION */}
      <div style={{
        background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
        borderRadius: '12px',
        padding: '20px',
        color: 'white',
        marginBottom: '20px'
      }}>
        <h2 style={{ margin: '0 0 15px 0', fontSize: '18px' }}>Daily Goals</h2>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '15px' }}>
          {Object.entries(dailyGoals).map(([key, value]) => (
            <div key={key}>
              <div style={{ fontSize: '12px', opacity: 0.9, textTransform: 'capitalize' }}>
                {key}
              </div>
              <input
                type="number"
                value={value}
                onChange={(e) => setDailyGoals(prev => ({
                  ...prev,
                  [key]: parseFloat(e.target.value) || 0
                }))}
                style={{
                  width: '100%',
                  padding: '8px',
                  borderRadius: '6px',
                  border: 'none',
                  fontSize: '16px',
                  fontWeight: 'bold',
                  marginTop: '5px'
                }}
              />
            </div>
          ))}
        </div>
      </div>

      {/* TODAY'S PROGRESS */}
      <div style={{
        background: 'white',
        borderRadius: '12px',
        padding: '20px',
        marginBottom: '20px',
        boxShadow: '0 1px 3px rgba(0,0,0,0.1)'
      }}>
        <h2 style={{ margin: '0 0 15px 0', fontSize: '18px' }}>Today's Progress</h2>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '15px' }}>
          {Object.entries(todaysTotals).map(([key, value]) => {
            const goal = dailyGoals[key];
            const percentage = ((value / goal) * 100).toFixed(0);
            const isComplete = value >= goal;
            
            return (
              <div key={key}>
                <div style={{ fontSize: '12px', color: '#64748b', textTransform: 'capitalize' }}>
                  {key}
                </div>
                <div style={{ fontSize: '24px', fontWeight: 'bold', color: isComplete ? '#10b981' : '#2563eb' }}>
                  {value.toFixed(0)}
                </div>
                <div style={{ fontSize: '12px', color: '#64748b' }}>
                  of {goal} ({percentage}%)
                </div>
                <div style={{
                  height: '4px',
                  background: '#e2e8f0',
                  borderRadius: '2px',
                  marginTop: '8px',
                  overflow: 'hidden'
                }}>
                  <div style={{
                    height: '100%',
                    width: `${Math.min(percentage, 100)}%`,
                    background: isComplete ? '#10b981' : '#2563eb',
                    transition: 'width 0.3s'
                  }} />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* LOG MEAL SECTION */}
      <div style={{
        background: 'white',
        borderRadius: '12px',
        padding: '20px',
        marginBottom: '20px',
        boxShadow: '0 1px 3px rgba(0,0,0,0.1)'
      }}>
        <h2 style={{ margin: '0 0 15px 0', fontSize: '18px' }}>Log New Meal</h2>
        <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr 1fr 1fr 1fr', gap: '10px', marginBottom: '15px' }}>
          <input
            type="text"
            name="name"
            value={currentMeal.name}
            onChange={handleInputChange}
            placeholder="Meal name (e.g., Chicken & Rice)"
            style={{
              padding: '10px',
              borderRadius: '6px',
              border: '1px solid #e2e8f0',
              fontSize: '14px'
            }}
          />
          <input
            type="number"
            name="protein"
            value={currentMeal.protein}
            onChange={handleInputChange}
            placeholder="Protein (g)"
            style={{
              padding: '10px',
              borderRadius: '6px',
              border: '1px solid #e2e8f0',
              fontSize: '14px'
            }}
          />
          <input
            type="number"
            name="carbs"
            value={currentMeal.carbs}
            onChange={handleInputChange}
            placeholder="Carbs (g)"
            style={{
              padding: '10px',
              borderRadius: '6px',
              border: '1px solid #e2e8f0',
              fontSize: '14px'
            }}
          />
          <input
            type="number"
            name="fats"
            value={currentMeal.fats}
            onChange={handleInputChange}
            placeholder="Fats (g)"
            style={{
              padding: '10px',
              borderRadius: '6px',
              border: '1px solid #e2e8f0',
              fontSize: '14px'
            }}
          />
          <input
            type="number"
            name="calories"
            value={currentMeal.calories}
            onChange={handleInputChange}
            placeholder="Calories"
            style={{
              padding: '10px',
              borderRadius: '6px',
              border: '1px solid #e2e8f0',
              fontSize: '14px'
            }}
          />
        </div>
        <button
          onClick={addMeal}
          style={{
            background: '#2563eb',
            color: 'white',
            padding: '10px 20px',
            borderRadius: '6px',
            border: 'none',
            cursor: 'pointer',
            fontSize: '14px',
            fontWeight: '600'
          }}
        >
          Add Meal
        </button>
      </div>

      {/* TODAY'S MEALS LIST */}
      {todaysMeals.length > 0 && (
        <div style={{
          background: 'white',
          borderRadius: '12px',
          padding: '20px',
          marginBottom: '20px',
          boxShadow: '0 1px 3px rgba(0,0,0,0.1)'
        }}>
          <h2 style={{ margin: '0 0 15px 0', fontSize: '18px' }}>Today's Meals</h2>
          {todaysMeals.map(meal => (
            <div key={meal.id} style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              padding: '12px',
              background: '#f8fafc',
              borderRadius: '6px',
              marginBottom: '8px'
            }}>
              <div>
                <div style={{ fontWeight: '600', marginBottom: '4px' }}>{meal.name}</div>
                <div style={{ fontSize: '13px', color: '#64748b' }}>
                  P: {meal.protein}g | C: {meal.carbs}g | F: {meal.fats}g | {meal.calories} cal
                </div>
              </div>
              <button
                onClick={() => deleteMeal(meal.id)}
                style={{
                  background: '#ef4444',
                  color: 'white',
                  padding: '6px 12px',
                  borderRadius: '4px',
                  border: 'none',
                  cursor: 'pointer',
                  fontSize: '12px'
                }}
              >
                Delete
              </button>
            </div>
          ))}
        </div>
      )}

      {/* AI ANALYSIS SECTION */}
      <div style={{
        background: 'white',
        borderRadius: '12px',
        padding: '20px',
        marginBottom: '20px',
        boxShadow: '0 1px 3px rgba(0,0,0,0.1)'
      }}>
        <h2 style={{ margin: '0 0 15px 0', fontSize: '18px' }}>🤖 AI Analysis</h2>
        <button
          onClick={analyzeNutrition}
          disabled={loading || todaysMeals.length === 0}
          style={{
            background: loading ? '#94a3b8' : '#8b5cf6',
            color: 'white',
            padding: '12px 24px',
            borderRadius: '6px',
            border: 'none',
            cursor: loading ? 'not-allowed' : 'pointer',
            fontSize: '14px',
            fontWeight: '600',
            marginBottom: '15px'
          }}
        >
          {loading ? 'Analyzing...' : 'Get AI Recommendations'}
        </button>
        
        {aiAnalysis && (
          <div style={{
            background: '#f0fdf4',
            border: '1px solid #86efac',
            borderRadius: '6px',
            padding: '15px',
            whiteSpace: 'pre-wrap',
            fontSize: '14px',
            lineHeight: '1.6'
          }}>
            {aiAnalysis}
          </div>
        )}
      </div>

      {/* 7-DAY TREND CHART */}
      {meals.length > 0 && (
        <div style={{
          background: 'white',
          borderRadius: '12px',
          padding: '20px',
          boxShadow: '0 1px 3px rgba(0,0,0,0.1)'
        }}>
          <h2 style={{ margin: '0 0 15px 0', fontSize: '18px' }}>7-Day Macro Trends</h2>
          <ResponsiveContainer width="100%" height={300}>
            <LineChart data={chartData}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="date" />
              <YAxis />
              <Tooltip />
              <Legend />
              <Line type="monotone" dataKey="protein" stroke="#2563eb" strokeWidth={2} />
              <Line type="monotone" dataKey="carbs" stroke="#10b981" strokeWidth={2} />
              <Line type="monotone" dataKey="fats" stroke="#f59e0b" strokeWidth={2} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
}
