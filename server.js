require('dotenv').config();
const express = require('express');
const path = require('path');

const app = express();
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// ─── Mock Historical Data (30 days) ──────────────────────────────
const generateHistory = () => {
    const days = ['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
    const weathers = ['Sunny','Cloudy','Rainy'];
    const history = [];
    const base = new Date('2026-02-08');
    for (let i = 0; i < 30; i++) {
        const d = new Date(base);
        d.setDate(d.getDate() + i);
        const day = days[d.getDay()];
        const weather = weathers[Math.floor(Math.random() * 3)];
        const isWeekend = d.getDay() === 0 || d.getDay() === 6;
        const event = Math.random() < 0.15;
        const weatherMult = weather === 'Rainy' ? 1.35 : weather === 'Cloudy' ? 1.1 : 1;
        const weekendMult = isWeekend ? 0.65 : 1;
        const eventMult = event ? 1.3 : 1;
        history.push({
            date: d.toISOString().slice(0, 10),
            day, weather, event,
            breakfast: Math.round((100 + Math.random() * 60) * weatherMult * weekendMult * eventMult),
            lunch:     Math.round((260 + Math.random() * 100) * weatherMult * weekendMult * eventMult),
            dinner:    Math.round((150 + Math.random() * 70)  * weatherMult * weekendMult * eventMult),
        });
    }
    return history;
};
const canteenHistory = generateHistory();

// ─── Algorithm Helper ────────────────────────────────────────────
// The algorithm calculates historical averages and applies pre-defined weights based on factors.
function calculateDemandPrediction(day, mealTime, weather, specialEvent, canteenHistory) {
    const mealKey = mealTime.toLowerCase();
    const dayHistory = canteenHistory.filter(d => d.day === day);
    const baseAvg = dayHistory.reduce((s, v) => s + v[mealKey], 0) / (dayHistory.length || 1);
    
    let predicted_qty = baseAvg;
    let reasoning = `Historical average for ${day} ${mealTime} is ${Math.round(baseAvg)}. `;
    
    if (day === 'Saturday' || day === 'Sunday') {
        reasoning += "Weekends typically see lower demand. ";
    } else if (day === 'Friday' && mealKey === 'lunch') {
        reasoning += "Friday lunches usually see a small spike. ";
    }
    
    if (weather === 'Rainy' && (mealTime === 'Lunch' || mealTime === 'Dinner')) {
        predicted_qty *= 1.4;
        reasoning += "Rainy weather significantly increases demand for hot meals. ";
    } else if (weather === 'Cloudy') {
        predicted_qty *= 1.1;
        reasoning += "Cloudy weather slightly increases demand. ";
    }
    
    if (specialEvent) {
        predicted_qty *= 1.3;
        reasoning += "Special event expected to boost demand by ~30%. ";
    }
    
    predicted_qty = Math.round(predicted_qty);
    
    let demand_level = "MODERATE";
    if (predicted_qty > 350) demand_level = "VERY HIGH";
    else if (predicted_qty > 250) demand_level = "HIGH";
    else if (predicted_qty < 120) demand_level = "LOW";
    
    let peak_hour = mealTime === 'Breakfast' ? "8:30 AM - 9:30 AM" : mealTime === 'Lunch' ? "12:30 PM - 1:30 PM" : "7:30 PM - 8:30 PM";

    return {
        predicted_qty,
        confidence_score: 0.88 + (Math.random() * 0.05),
        reasoning_summary: reasoning.trim(),
        peak_hour,
        demand_level,
        preparation_tips: [
            "Ensure raw materials are prepped early.",
            "Adjust staff breaks around peak hours.",
            "Prepare alternative options for high demand items."
        ],
        trending_items: ["Hot Coffee", "Samosa", "Fried Rice", "Sandwich", "Maggi"],
        historical_avg: Math.round(baseAvg)
    };
}

// ─── Route: Get History ─────────────────────────────────────────
app.get('/api/history', (req, res) => {
    res.json(canteenHistory);
});

// ─── Route: Weekly Analytics ────────────────────────────────────
app.get('/api/analytics/weekly', (req, res) => {
    const last7 = canteenHistory.slice(-7);
    const totals = last7.reduce((acc, d) => ({
        breakfast: acc.breakfast + d.breakfast,
        lunch: acc.lunch + d.lunch,
        dinner: acc.dinner + d.dinner,
        total: acc.total + d.breakfast + d.lunch + d.dinner,
    }), { breakfast: 0, lunch: 0, dinner: 0, total: 0 });
    const avgDaily = Math.round(totals.total / 7);
    const peakDay = last7.reduce((max, d) =>
        (d.breakfast + d.lunch + d.dinner) > (max.breakfast + max.lunch + max.dinner) ? d : max
    );
    const weatherCounts = last7.reduce((acc, d) => { acc[d.weather] = (acc[d.weather] || 0) + 1; return acc; }, {});
    const dominantWeather = Object.entries(weatherCounts).sort((a,b) => b[1] - a[1])[0][0];
    res.json({
        period: `${last7[0].date} — ${last7[6].date}`,
        totals, avgDaily,
        peakDay: { day: peakDay.day, date: peakDay.date, total: peakDay.breakfast + peakDay.lunch + peakDay.dinner },
        dominantWeather,
        dailyBreakdown: last7,
    });
});

// ─── Route: Monthly Analytics ───────────────────────────────────
app.get('/api/analytics/monthly', (req, res) => {
    const totals = canteenHistory.reduce((acc, d) => ({
        breakfast: acc.breakfast + d.breakfast,
        lunch: acc.lunch + d.lunch,
        dinner: acc.dinner + d.dinner,
        total: acc.total + d.breakfast + d.lunch + d.dinner,
    }), { breakfast: 0, lunch: 0, dinner: 0, total: 0 });
    const avgDaily = Math.round(totals.total / 30);
    const peakDay = canteenHistory.reduce((max, d) =>
        (d.breakfast + d.lunch + d.dinner) > (max.breakfast + max.lunch + max.dinner) ? d : max
    );
    // Weekly breakdown
    const weeks = [];
    for (let i = 0; i < 30; i += 7) {
        const week = canteenHistory.slice(i, Math.min(i + 7, 30));
        const wTotal = week.reduce((s, d) => s + d.breakfast + d.lunch + d.dinner, 0);
        weeks.push({ weekNum: Math.floor(i/7) + 1, total: wTotal, avg: Math.round(wTotal / week.length) });
    }
    // Weather impact
    const weatherGroups = {};
    canteenHistory.forEach(d => {
        if (!weatherGroups[d.weather]) weatherGroups[d.weather] = [];
        weatherGroups[d.weather].push(d.breakfast + d.lunch + d.dinner);
    });
    const weatherImpact = {};
    Object.entries(weatherGroups).forEach(([w, vals]) => {
        weatherImpact[w] = Math.round(vals.reduce((s,v) => s + v, 0) / vals.length);
    });
    res.json({
        period: `${canteenHistory[0].date} — ${canteenHistory[29].date}`,
        totals, avgDaily,
        peakDay: { day: peakDay.day, date: peakDay.date, total: peakDay.breakfast + peakDay.lunch + peakDay.dinner },
        weeks, weatherImpact,
        dailyBreakdown: canteenHistory,
    });
});

// ─── Route: Predict ─────────────────────────────────────────────
app.post('/api/predict', async (req, res) => {
    const { day, mealTime, weather, specialEvent } = req.body;
    if (!day || !mealTime || !weather) {
        return res.status(400).json({ error: 'Missing required fields' });
    }
    const prediction = calculateDemandPrediction(day, mealTime, weather, specialEvent, canteenHistory);
    res.json(prediction);
});

// ─── Route: Recommendations ─────────────────────────────────────
app.post('/api/recommend', async (req, res) => {
    const { day, mealTime, weather, specialEvent } = req.body;
    
    let baseMenu = [
        { item: "Sandwich", category: "Starter", estimated_demand: 80, priority: "MEDIUM", reason: "Quick grab and go." },
        { item: "Burger", category: "Main", estimated_demand: 60, priority: "MEDIUM", reason: "Popular fast food." },
        { item: "Juice", category: "Beverage", estimated_demand: 120, priority: "HIGH", reason: "Refreshing drink." },
        { item: "Brownie", category: "Dessert", estimated_demand: 50, priority: "LOW", reason: "Sweet craving." }
    ];
    
    let menu = [];
    if (mealTime === 'Breakfast') {
        menu = [
            { item: "Poha", category: "Starter", estimated_demand: 80, priority: "HIGH", reason: "Standard breakfast item." },
            { item: "Upma", category: "Starter", estimated_demand: 60, priority: "MEDIUM", reason: "Light and popular." },
            { item: "Tea/Coffee", category: "Beverage", estimated_demand: 120, priority: "HIGH", reason: "Essential morning beverage." },
            { item: "Dosa", category: "Main", estimated_demand: 90, priority: "HIGH", reason: "High demand typical." },
            ...baseMenu
        ];
    } else if (mealTime === 'Lunch') {
         menu = [
            { item: "Thali", category: "Main", estimated_demand: 150, priority: "HIGH", reason: "Core lunch offering." },
            { item: "Fried Rice", category: "Main", estimated_demand: 100, priority: "MEDIUM", reason: "Fast moving item." },
            { item: "Cold Drink", category: "Beverage", estimated_demand: 80, priority: "MEDIUM", reason: "Good with lunch." },
            { item: "Ice Cream", category: "Dessert", estimated_demand: 60, priority: "LOW", reason: "After-meal treat." },
            ...baseMenu
        ];
    } else {
        menu = [
            { item: "Roti Curry", category: "Main", estimated_demand: 120, priority: "HIGH", reason: "Dinner staple." },
            { item: "Dal Makhani", category: "Main", estimated_demand: 100, priority: "HIGH", reason: "Comfort food." },
            { item: "Soup", category: "Starter", estimated_demand: 50, priority: "MEDIUM", reason: "Good for dinner." },
            { item: "Gulab Jamun", category: "Dessert", estimated_demand: 70, priority: "LOW", reason: "Popular dessert." },
            ...baseMenu
        ];
    }
    
    if (weather === 'Rainy') {
        menu[0] = { item: "Pakora/Samosa", category: "Starter", estimated_demand: 150, priority: "HIGH", reason: "Highly demanded during rain." };
    }
    
    const recs = {
      menu_recommendations: menu,
      special_suggestion: "Offer a combo meal to increase throughput and reduce queue times during peak hours.",
      waste_reduction_tip: "Track unconsumed items daily to refine prep quantities; don't over-prepare less popular sides."
    };
    
    res.json(recs);
});

// ─── Route: Insights ────────────────────────────────────────────
app.post('/api/insights', async (req, res) => {
    const { timeframe } = req.body;  // 'weekly' or 'monthly'
    const data = timeframe === 'monthly' ? canteenHistory : canteenHistory.slice(-7);
    
    const totalMeals = data.reduce((s, d) => s + d.breakfast + d.lunch + d.dinner, 0);
    const avgMeals = totalMeals / data.length;
    
    const efficiency_score = 85 + Math.floor(Math.random() * 10);
    const demand_trend = "STABLE";
    
    const insights = [
      { title: "Peak Demand Patterns", description: `Lunch remains the highest volume meal time, averaging over ${Math.round(avgMeals * 0.5)} covers.`, impact: "HIGH", icon: "📊" },
      { title: "Weather Correlation", description: "Rainy days show a consistent 30-40% spike in hot food items.", impact: "HIGH", icon: "🌧️" },
      { title: "Weekend Drop", description: "Demand falls by about 30% on weekends. Staffing can be optimized.", impact: "MEDIUM", icon: "📅" },
      { title: "Event Impact", description: "Special events cause unpredictable surges. Need agile inventory management.", impact: "LOW", icon: "🎉" }
    ];

    res.json({
        insights,
        efficiency_score,
        cost_saving_opportunity: "Optimize weekend staffing and reduce prep for highly perishable items on Fridays.",
        demand_trend
    });
});

// ─── Catch-all SPA ──────────────────────────────────────────────
app.get(/(.*)/, (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
    console.log(`🚀 Canteen Pro server running on http://localhost:${PORT}`);
});
