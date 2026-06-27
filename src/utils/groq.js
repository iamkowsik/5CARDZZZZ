export async function getGroqAnalysis(players, history, eliminationScore, analyticsData) {
  let apiKey = import.meta.env.VITE_OPENROUTER_API_KEY || import.meta.env.VITE_GROQ_API_KEY || '';

  const isGroq = apiKey.startsWith('gsk_');
  const endpoint = isGroq 
    ? "https://api.groq.com/openai/v1/chat/completions" 
    : "https://openrouter.ai/api/v1/chat/completions";
  
  const model = isGroq ? "llama-3.1-8b-instant" : "openai/gpt-4o-mini";

  const gameStateSummary = {
    eliminationScore,
    roundsPlayed: history.length,
    activePlayers: players.filter(p => !p.eliminated).map(p => {
      const pAnalytics = analyticsData[p.id] || {};
      return {
        id: p.id,
        name: p.name,
        score: p.score,
        avgPointsPerRound: pAnalytics.avg || 0,
        winProbability: pAnalytics.winProb || 'N/A',
        riskLevel: pAnalytics.risk || 'Low Risk',
        playStyle: pAnalytics.pType || 'Consistent Player',
        recentRoundScores: (p.roundScores || []).slice(-3)
      };
    }),
    eliminatedPlayers: players.filter(p => p.eliminated).map(p => p.name),
    history: history.slice(-5).map(h => ({
      round: h.round,
      scores: h.scores
    }))
  };

  const systemMessage = `You are an expert card game coach and dynamic commentator for '5 Cardzz' (a card game tracker where players accumulate points and try NOT to reach the elimination score. Lowest score wins).
Analyze the current game state and return a JSON object with:
1. "commentary": A witty, engaging, and hype-filled summary (max 3 sentences) of the match status (pointing out close races, hot streaks, critical players, etc.).
2. "playerTips": An object where the keys are the player IDs (as strings) and the values are brief, direct, tactical coaching tips (1 sentence max) for each active player.

You must respond with a valid JSON object matching this schema:
{
  "commentary": "Engaging commentary text...",
  "playerTips": {
    "1": "Coaching tip for player 1...",
    "2": "Coaching tip for player 2..."
  }
}
Do not write any markdown wrappers or text outside the JSON object.`;

  const headers = {
    "Authorization": `Bearer ${apiKey}`,
    "Content-Type": "application/json"
  };

  if (!isGroq) {
    headers["HTTP-Referer"] = window.location.origin || "http://localhost:5173";
    headers["X-Title"] = "5Cardzz";
  }

  const response = await fetch(endpoint, {
    method: "POST",
    headers,
    body: JSON.stringify({
      model,
      messages: [
        { role: "system", content: systemMessage },
        { role: "user", content: `Here is the current game state: ${JSON.stringify(gameStateSummary)}` }
      ],
      response_format: { type: "json_object" },
      temperature: 0.7,
      max_tokens: 600
    })
  });

  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`AI API Error: ${response.status} - ${errText}`);
  }

  const data = await response.json();
  const content = data.choices[0].message.content;
  
  try {
    return JSON.parse(content);
  } catch (e) {
    console.error("Failed to parse AI JSON response", content);
    throw new Error("AI returned invalid JSON format.");
  }
}
