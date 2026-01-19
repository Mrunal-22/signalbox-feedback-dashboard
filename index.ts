// index.ts — Cloudflare Worker backend for Feedback Prototype

export default {
	async fetch(request: Request, env: any) {
	  const url = new URL(request.url);
  
	  // CORS headers for cross-origin requests
	  const CORS_HEADERS = {
		"Content-Type": "application/json",
		"Access-Control-Allow-Origin": "*",
		"Access-Control-Allow-Methods": "GET, POST, OPTIONS",
		"Access-Control-Allow-Headers": "Content-Type",
	  };
  
	  // Handle preflight OPTIONS request
	  if (request.method === "OPTIONS") {
		return new Response(null, { headers: CORS_HEADERS });
	  }
  
	  // ---------------------------
	  // POST /feedback
	  // ---------------------------
	  if (request.method === "POST" && url.pathname === "/feedback") {
		const body = await request.json();
  
		// Determine sentiment using simple AI/mock function
		const sentiment = detectSentiment(body.text);
  
		// Determine theme
		const theme = detectTheme(body.text);
  
		// Determine urgency
		const urgency = detectUrgency(body.text);
  
		// Insert into D1 database
		try {
		  await env.feedback_db.prepare(
			`INSERT INTO feedback (source, text, sentiment, theme, urgency, timestamp)
			 VALUES (?, ?, ?, ?, ?, ?)`
		  )
		  .bind(
			body.source,
			body.text,
			sentiment,
			theme,
			urgency,
			new Date().toISOString()
		  )
		  .run();
  
		  return new Response(JSON.stringify({ success: true }), { headers: CORS_HEADERS });
		} catch(err) {
		  console.error(err);
		  return new Response(JSON.stringify({ success: false, error: err.message }), { headers: CORS_HEADERS, status: 500 });
		}
	  }
  
	  // ---------------------------
	  // GET /summary
	  // ---------------------------
	  if (request.method === "GET" && url.pathname === "/summary") {
		try {
		  const res = await env.feedback_db.prepare(`SELECT * FROM feedback ORDER BY timestamp DESC LIMIT 100`).all();
		  const feedbackDB = res.results || [];
  
		  const summary: any = {
			totalFeedback: feedbackDB.length,
			bySource: {},
			topThemes: {},
			sentimentCounts: { positive: 0, neutral: 0, negative: 0 },
			urgentItems: [],
		  };
  
		  // Populate counts
		  for (const f of feedbackDB) {
			summary.bySource[f.source] = (summary.bySource[f.source] || 0) + 1;
			summary.topThemes[f.theme] = (summary.topThemes[f.theme] || 0) + 1;
			summary.sentimentCounts[f.sentiment]++;
			if (f.urgency === "High") summary.urgentItems.push(f);
		  }
  
		  // Add theme insights
		  const themeInsights: Record<string, { summary: string; action: string }> = {};
		  for (const theme of Object.keys(summary.topThemes)) {
			switch(theme){
			  case "Documentation":
				themeInsights[theme] = {
				  summary: "Users find the documentation confusing and unclear",
				  action: "Update guides with clearer examples",
				};
				break;
			  case "Rate Limits":
				themeInsights[theme] = {
				  summary: "Some users hit rate limits frequently",
				  action: "Consider increasing limits for small teams",
				};
				break;
			  case "Performance":
				themeInsights[theme] = {
				  summary: "Performance is generally good, but slow API responses reported",
				  action: "Investigate API latency and optimize endpoints",
				};
				break;
			  default:
				themeInsights[theme] = {
				  summary: "General feedback collected",
				  action: "Review feedback and prioritize accordingly",
				};
			}
		  }
  
		  summary.themeInsights = themeInsights;
		  summary.topUrgent = summary.urgentItems;
		  summary.recentFeedback = feedbackDB.slice(0, 5); // last 5 feedbacks
  
		  return new Response(JSON.stringify(summary, null, 2), { headers: CORS_HEADERS });
		} catch(err){
		  console.error(err);
		  return new Response(JSON.stringify({ error: err.message }), { headers: CORS_HEADERS, status: 500 });
		}
	  }
  
	  // ---------------------------
	  // Not found
	  // ---------------------------
	  return new Response("Not found", { status: 404, headers: CORS_HEADERS });
	},
  };
  
  // ---------------------------
  // Mock AI functions
  // ---------------------------
  function detectSentiment(text: string): "positive" | "neutral" | "negative" {
	const t = text.toLowerCase();
	const negativeKeywords = ["not clear", "confusing", "hard to use", "poor", "incorrect", "frustrating", "difficult"];
	const positiveKeywords = ["excellent", "good", "clear", "easy", "great", "smooth", "intuitive"];
  
	if(negativeKeywords.some(k => t.includes(k))) return "negative";
	if(positiveKeywords.some(k => t.includes(k))) return "positive";
	return "neutral";
  }
  
  function detectTheme(text: string): string {
	const t = text.toLowerCase();
	if(t.includes("docs") || t.includes("documentation")) return "Documentation";
	if(t.includes("rate limit") || t.includes("limit")) return "Rate Limits";
	if(t.includes("performance") || t.includes("slow")) return "Performance";
	return "General";
  }
  
  function detectUrgency(text: string): "High" | "Medium" {
	return text.toLowerCase().includes("unclear") ? "High" : "Medium";
  }
  