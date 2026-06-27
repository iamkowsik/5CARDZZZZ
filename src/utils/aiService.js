const OPENAI_API_KEY = import.meta.env.VITE_OPENROUTER_API_KEY || import.meta.env.VITE_GROQ_API_KEY || '';
const OPENAI_BASE_URL = 'https://openrouter.ai/api/v1';

export async function getAIInsight(players, history, eliminationScore, guestName) {
  if (players.length === 0) return null;

  const activePlayers = players.filter(p => !p.eliminated);
  const roundsPlayed = history.length;
  
  const playersInfo = activePlayers.map(p => ({
    name: p.name,
    avatar: p.avatar,
    score: p.score,
    eliminated: p.eliminated,
    roundScores: p.roundScores || []
  })).sort((a, b) => a.score - b.score);

  const systemPrompt = `You are an expert card game analyst for a game called "5Cardzz". 
In this game, players accumulate points across rounds, and the player who reaches ${eliminationScore} points first gets eliminated.
The game continues until only one player remains.

You analyze the game state and provide strategic insights. Be concise, witty, and helpful.
Use simple HTML formatting (<strong> for names/important info).

Current game state:
- ${roundsPlayed} rounds played
- ${activePlayers.length} players remaining
- Elimination score: ${eliminationScore} points

Players (sorted by score lowest to highest):
${playersInfo.map((p, i) => `#${i + 1} ${p.name} (${p.avatar}) - ${p.score} pts${p.score > 0 && p.roundScores?.length ? ` | recent: ${p.roundScores.slice(-3).join(', ')}` : ''}`).join('\n')}

Provide 2-3 strategic insights as a JSON array with this exact format:
[{"icon": "🎯", "type": "tip", "msg": "Your message here"}, ...]

Rules:
- Use "danger" type for critical warnings (player within 15 pts of elimination)
- Use "warning" type for alerts (within 35 pts)
- Use "tip" type for strategic advice
- Use "info" type for general observations
- Icons should match the sentiment: 🚨/⚠️ for danger, 💡/🎯 for tips, 📈/📉 for trends, 🔥 for highlights
- Keep messages under 100 characters
- Always include type field`;

  try {
    const response = await fetch(`${OPENAI_BASE_URL}/chat/completions`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${OPENAI_API_KEY}`,
        'Content-Type': 'application/json',
        'HTTP-Referer': window.location.origin,
        'X-Title': '5Cardzz'
      },
      body: JSON.stringify({
        model: 'openai/gpt-4o-mini',
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: 'Analyze the current game state and provide strategic insights.' }
        ],
        max_tokens: 500,
        temperature: 0.7
      })
    });

    if (!response.ok) {
      console.error('AI API error:', response.status);
      return getFallbackInsights(playersInfo, roundsPlayed, eliminationScore);
    }

    const data = await response.json();
    const content = data.choices?.[0]?.message?.content?.trim();
    
    if (!content) {
      return getFallbackInsights(playersInfo, roundsPlayed, eliminationScore);
    }

    // Try to parse JSON from response
    const jsonMatch = content.match(/\[[\s\S]*\]/);
    if (jsonMatch) {
      try {
        return JSON.parse(jsonMatch[0]);
      } catch (e) {
        console.error('Failed to parse AI response:', e);
      }
    }

    return getFallbackInsights(playersInfo, roundsPlayed, eliminationScore);
  } catch (error) {
    console.error('AI service error:', error);
    return getFallbackInsights(playersInfo, roundsPlayed, eliminationScore);
  }
}

function getFallbackInsights(playersInfo, roundsPlayed, eliminationScore) {
  const insights = [];
  const leader = playersInfo[0];
  const lastPlace = playersInfo[playersInfo.length - 1];
  
  if (roundsPlayed === 0) {
    insights.push({ icon: '🎲', type: 'info', msg: 'Game is live! Good luck!' });
  } else {
    const leaderDist = eliminationScore - leader.score;
    const lastDist = eliminationScore - lastPlace.score;
    
    if (lastDist <= 15) {
      insights.push({ icon: '🚨', type: 'danger', msg: `<strong>${lastPlace.name}</strong> is in critical danger!` });
    } else if (lastDist <= 35) {
      insights.push({ icon: '⚠️', type: 'warning', msg: `<strong>${lastPlace.name}</strong> is in the danger zone!` });
    }
    
    if (leaderDist >= 60) {
      insights.push({ icon: '👑', type: 'tip', msg: `<strong>${leader.name}</strong> is dominating! Target them!` });
    }
    
    if (playersInfo.length >= 2) {
      const spread = leader.score - lastPlace.score;
      if (spread <= 10) {
        insights.push({ icon: '⚡', type: 'info', msg: 'Close game! Any round could change the leader.' });
      }
    }
  }
  
  return insights.slice(0, 3);
}

export async function getAIChatResponse(message, gameContext) {
  const { players, history, eliminationScore, guestName } = gameContext;
  
  const activePlayers = players.filter(p => !p.eliminated);
  const playersInfo = activePlayers.map(p => ({
    name: p.name,
    score: p.score,
    roundScores: p.roundScores || []
  })).sort((a, b) => a.score - b.score);

  const systemPrompt = `You are a friendly game analyst assistant for "5Cardzz" - a multiplayer card game where players accumulate points and whoever reaches ${eliminationScore} points first gets eliminated.

Current game state:
- ${history.length} rounds played
- ${activePlayers.length} players remaining

Players (lowest to highest score):
${playersInfo.map((p, i) => `${p.name}: ${p.score} pts`).join(', ')}

You should:
- Answer questions about the game
- Give strategic advice
- Be friendly and conversational
- Keep responses short and helpful (max 2-3 sentences)
- Never mention that you're an AI if possible`;

  try {
    const response = await fetch(`${OPENAI_BASE_URL}/chat/completions`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${OPENAI_API_KEY}`,
        'Content-Type': 'application/json',
        'HTTP-Referer': window.location.origin,
        'X-Title': '5Cardzz'
      },
      body: JSON.stringify({
        model: 'openai/gpt-4o-mini',
        messages: [
          { role: 'system', content: systemPrompt },
          ...gameContext.chatHistory?.slice(-6) || [],
          { role: 'user', content: message }
        ],
        max_tokens: 300,
        temperature: 0.7
      })
    });

    if (!response.ok) {
      return "Sorry, I'm having trouble thinking right now. Try again!";
    }

    const data = await response.json();
    return data.choices?.[0]?.message?.content?.trim() || "I'm thinking... Ask me again!";
  } catch (error) {
    console.error('Chat error:', error);
    return "Oops! Something went wrong. Try again!";
  }
}

export async function getAIAnalysis(players, history, eliminationScore) {
  const activePlayers = players.filter(p => !p.eliminated);
  
  const playersInfo = activePlayers.map(p => ({
    name: p.name,
    avatar: p.avatar,
    score: p.score,
    roundScores: p.roundScores || [],
    avg: p.roundScores?.length ? (p.score / p.roundScores.length).toFixed(1) : '0'
  }));

  const systemPrompt = `You are a game analyst for "5Cardzz". Provide a brief analysis of the current game state.

Players:
${playersInfo.map(p => `${p.name} (${p.avatar}): ${p.score} pts, avg ${p.avg} pts/round`).join('\n')}

Elimination threshold: ${eliminationScore} points
Rounds played: ${history.length}

Provide a JSON object with:
{
  "prediction": "Brief prediction of who will win (1-2 sentences)",
  "strategy": "Strategic advice for the leading player (1 sentence)",
  "underdog": "Advice for the player in last place (1 sentence)",
  "winProbability": array of {name: string, percent: number} for each player
}

Return ONLY valid JSON.`;

  try {
    const response = await fetch(`${OPENAI_BASE_URL}/chat/completions`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${OPENAI_API_KEY}`,
        'Content-Type': 'application/json',
        'HTTP-Referer': window.location.origin,
        'X-Title': '5Cardzz'
      },
      body: JSON.stringify({
        model: 'openai/gpt-4o-mini',
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: 'Analyze this game.' }
        ],
        max_tokens: 600,
        temperature: 0.5
      })
    });

    if (!response.ok) {
      return getFallbackAnalysis(playersInfo, eliminationScore);
    }

    const data = await response.json();
    const content = data.choices?.[0]?.message?.content?.trim();
    
    if (content) {
      const jsonMatch = content.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        try {
          return JSON.parse(jsonMatch[0]);
        } catch (e) {}
      }
    }
    
    return getFallbackAnalysis(playersInfo, eliminationScore);
  } catch (error) {
    console.error('Analysis error:', error);
    return getFallbackAnalysis(playersInfo, eliminationScore);
  }
}

function getFallbackAnalysis(playersInfo, eliminationScore) {
  const totalScore = playersInfo.reduce((sum, p) => sum + p.score, 0);
  const winProb = playersInfo.map(p => ({
    name: p.name,
    percent: totalScore > 0 ? Math.round((1 - p.score / eliminationScore) * 100 / playersInfo.length * 2) : Math.round(100 / playersInfo.length)
  }));
  
  return {
    prediction: `${playersInfo[0].name} is in the lead!`,
    strategy: 'Keep playing smart and avoid unnecessary risks.',
    underdog: 'Focus on the leading player - tag team to eliminate them!',
    winProbability: winProb
  };
}