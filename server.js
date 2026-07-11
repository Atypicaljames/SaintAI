require("dotenv").config();

const express = require("express");
const path = require("path");
const { createServer: createViteServer } = require("vite");
const OpenAI = require("openai");
const { OpenRouter } = require("@openrouter/sdk");

const openaiApiKey = process.env.OPENAI_API_KEY?.trim();
const openrouterApiKey = process.env.OPENROUTER_API_KEY?.trim();
const openaiModel = process.env.OPENAI_MODEL || "gpt-4o-mini";
const openrouterModel = process.env.OPENROUTER_MODEL || "openai/gpt-4o-mini";
const openai = openaiApiKey
  ? new OpenAI({
      apiKey: openaiApiKey,
      baseURL: process.env.OPENAI_BASE_URL || undefined,
    })
  : null;
const openrouter = openrouterApiKey
  ? new OpenRouter({
      apiKey: openrouterApiKey,
      httpReferer: process.env.SITE_URL || "http://localhost:3000",
      appTitle: process.env.APP_TITLE || "SaintAI",
    })
  : null;

function generateLocalAssistantResponse(query) {
  const lowered = query.toLowerCase();

  if (
    lowered.includes("hello") ||
    lowered.includes("hi") ||
    lowered.includes("hey")
  ) {
    return {
      answer:
        "Hello! I can help with calculations, reminders, planning, summaries, and more advanced tasks too.",
      title: "Greeting",
      tone: "Creative",
      focus: "Focus Mode",
      confidence: "94%",
      speed: "Instant",
    };
  }

  if (lowered.includes("what can you do") || lowered.includes("help")) {
    return {
      answer:
        "I can do arithmetic, generate plans, summarize text, draft messages, compare options, and support advanced planning tasks.",
      title: "Capabilities",
      tone: "Professional",
      focus: "Focus Mode",
      confidence: "95%",
      speed: "Live",
    };
  }

  const mathMatch = query.match(
    /(-?\d+(?:\.\d+)?)\s*([+\-*/])\s*(-?\d+(?:\.\d+)?)/,
  );
  if (mathMatch) {
    const left = parseFloat(mathMatch[1]);
    const operator = mathMatch[2];
    const right = parseFloat(mathMatch[3]);
    let result;

    if (operator === "+") result = left + right;
    else if (operator === "-") result = left - right;
    else if (operator === "*") result = left * right;
    else result = right === 0 ? "undefined" : left / right;

    return {
      answer: `Result: ${result}`,
      title: "Calculation complete",
      tone: "Bold",
      focus: "Launch Ready",
      confidence: "96%",
      speed: "Live",
    };
  }

  if (lowered.includes("summarize") || lowered.includes("summary")) {
    return {
      answer: `Summary:
- Identify the main idea.
- Highlight the key points.
- Keep it clear and concise.`,
      title: "Summarization",
      tone: "Professional",
      focus: "Focus Mode",
      confidence: "93%",
      speed: "Live",
    };
  }

  if (
    lowered.includes("draft") ||
    lowered.includes("email") ||
    (lowered.includes("write") && lowered.includes("email"))
  ) {
    return {
      answer: `Here is a polished draft:
Dear [Name],

I hope you are doing well. I wanted to follow up on [topic] and share the latest status. Please let me know your thoughts or if you would like to schedule a time to review this together.

Best regards,
[Your Name]`,
      title: "Email draft",
      tone: "Professional",
      focus: "Growth Mode",
      confidence: "92%",
      speed: "Live",
    };
  }

  if (lowered.includes("compare") || lowered.includes("pros and cons")) {
    return {
      answer: `Comparison:
- Option A: strengths, ease of use, faster implementation.
- Option B: strengths, better flexibility, more long-term value.
- Recommendation: choose the option that fits your timeline and risk profile.`,
      title: "Comparison",
      tone: "Professional",
      focus: "Focus Mode",
      confidence: "91%",
      speed: "Live",
    };
  }

  if (
    lowered.includes("plan") ||
    lowered.includes("todo") ||
    lowered.includes("task") ||
    lowered.includes("checklist")
  ) {
    return {
      answer: `Plan:
1) Define the goal clearly.
2) Break the work into manageable steps.
3) Set deadlines for each step.
4) Review progress daily.
5) Adjust as needed to stay on track.`,
      title: "Action plan",
      tone: "Creative",
      focus: "Growth Mode",
      confidence: "94%",
      speed: "Live",
    };
  }

  if (
    lowered.includes("rewrite") ||
    lowered.includes("improve") ||
    lowered.includes("edit")
  ) {
    return {
      answer: `Improved wording:
Make your message clearer by focusing on the main idea, using active language, and removing excess words.`,
      title: "Rewrite",
      tone: "Professional",
      focus: "Focus Mode",
      confidence: "92%",
      speed: "Live",
    };
  }

  if (
    lowered.includes("analyze") ||
    lowered.includes("insight") ||
    lowered.includes("review")
  ) {
    return {
      answer: `Analysis:
- Identify what is working.
- Note any risks or gaps.
- Suggest the next best step to improve the outcome.`,
      title: "Analysis",
      tone: "Professional",
      focus: "Focus Mode",
      confidence: "91%",
      speed: "Live",
    };
  }

  return {
    answer:
      "I can assist with advanced planning, summaries, comparisons, email drafts, and more. Try asking me to summarize text or create a step-by-step plan.",
    title: "Assistant reply",
    tone: "Professional",
    focus: "Focus Mode",
    confidence: "90%",
    speed: "Live",
  };
}

async function createApp() {
  const app = express();
  app.use(express.json());

  app.post("/api/assistant", async (req, res) => {
    const query = (req.body?.query || "").trim();
    const provider = (req.body?.provider || "local").toLowerCase();

    if (!query) {
      return res.json({
        answer: "Please ask for a calculation, reminder, or simple plan.",
        title: "Assistant ready",
        tone: "Professional",
        focus: "Focus Mode",
        confidence: "88%",
        speed: "Instant",
      });
    }

    if (provider === "openai") {
      if (!openaiApiKey) {
        return res.json({
          answer:
            "Add OPENAI_API_KEY to your environment to use the real OpenAI API. Local fallback is active for now.",
          title: "OpenAI setup needed",
          tone: "Professional",
          focus: "Focus Mode",
          confidence: "88%",
          speed: "Live",
        });
      }

      try {
        const completion = await openai.chat.completions.create({
          model: openaiModel,
          messages: [
            {
              role: "system",
              content:
                "You are a polished assistant for calculations, reminders, and planning.",
            },
            { role: "user", content: query },
          ],
        });
        return res.json({
          answer:
            completion.choices?.[0]?.message?.content ||
            "OpenAI response unavailable.",
          title: "OpenAI response",
          tone: "Professional",
          focus: "Launch Ready",
          confidence: "96%",
          speed: "Live",
        });
      } catch (error) {
        const message =
          error?.status === 401 || error?.code === "invalid_api_key"
            ? "Your OpenAI key appears invalid or expired. Create a fresh key in the OpenAI dashboard and update the value in .env."
            : "The OpenAI API request failed. Please check your API key, account access, and network connection.";

        console.error("OpenAI request failed:", error?.message || error);

        return res.json({
          answer: message,
          title: "OpenAI error",
          tone: "Professional",
          focus: "Focus Mode",
          confidence: "84%",
          speed: "Live",
        });
      }
    }

    if (provider === "openrouter") {
      if (!openrouterApiKey) {
        return res.json({
          answer:
            "Add OPENROUTER_API_KEY to your environment to use OpenRouter. Local fallback is active for now.",
          title: "OpenRouter setup needed",
          tone: "Professional",
          focus: "Focus Mode",
          confidence: "88%",
          speed: "Live",
        });
      }

      try {
        const completion = await openrouter.chat.completions.create({
          model: openrouterModel,
          messages: [
            {
              role: "system",
              content:
                "You are a polished assistant for calculations, reminders, and planning.",
            },
            { role: "user", content: query },
          ],
        });
        return res.json({
          answer:
            completion.choices?.[0]?.message?.content ||
            "OpenRouter response unavailable.",
          title: "OpenRouter response",
          tone: "Professional",
          focus: "Launch Ready",
          confidence: "96%",
          speed: "Live",
        });
      } catch (error) {
        const message =
          error?.status === 401 || error?.code === "invalid_api_key"
            ? "Your OpenRouter key appears invalid or expired. Create a fresh key in the OpenRouter dashboard and update the value in .env."
            : "The OpenRouter API request failed. Please check your API key and network connection.";

        console.error("OpenRouter request failed:", error?.message || error);

        return res.json({
          answer: message,
          title: "OpenRouter error",
          tone: "Professional",
          focus: "Focus Mode",
          confidence: "84%",
          speed: "Live",
        });
      }
    }

    if (provider === "local") {
      const response = generateLocalAssistantResponse(query);
      return res.json(response);
    }

    if (query.includes("what can you do") || query.includes("help")) {
      return res.json({
        answer:
          "I can do basic arithmetic, create simple to-do lists, and help with scheduling reminders.",
        title: "Capabilities",
        tone: "Professional",
        focus: "Focus Mode",
        confidence: "95%",
        speed: "Live",
      });
    }

    const mathMatch = query.match(
      /(-?\d+(?:\.\d+)?)\s*([+\-*/])\s*(-?\d+(?:\.\d+)?)/,
    );
    if (mathMatch) {
      const left = parseFloat(mathMatch[1]);
      const operator = mathMatch[2];
      const right = parseFloat(mathMatch[3]);
      let result;

      if (operator === "+") result = left + right;
      else if (operator === "-") result = left - right;
      else if (operator === "*") result = left * right;
      else result = right === 0 ? "undefined" : left / right;

      return res.json({
        answer: `Result: ${result}`,
        title: "Calculation complete",
        tone: "Bold",
        focus: "Launch Ready",
        confidence: "96%",
        speed: "Live",
      });
    }

    if (
      query.includes("remind") ||
      query.includes("remember") ||
      query.includes("todo") ||
      query.includes("task") ||
      query.includes("plan")
    ) {
      return res.json({
        answer:
          "I can help structure a simple plan: 1) define the task, 2) set a deadline, 3) check progress.",
        title: "Task planning",
        tone: "Creative",
        focus: "Growth Mode",
        confidence: "94%",
        speed: "Live",
      });
    }

    return res.json({
      answer:
        "I can assist with simple calculations, reminders, and brief task planning.",
      title: "Assistant reply",
      tone: "Professional",
      focus: "Focus Mode",
      confidence: "90%",
      speed: "Live",
    });
  });

  if (process.env.NODE_ENV === "production") {
    app.use(express.static(path.join(__dirname, "dist")));
    app.get("*", (_req, res) => {
      res.sendFile(path.join(__dirname, "dist", "index.html"));
    });
  } else {
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false },
      appType: "spa",
    });
    app.use(vite.middlewares);
  }

  return app;
}

createApp().then((app) => {
  const startServer = (port) => {
    const server = app.listen(port, "0.0.0.0", () => {
      console.log(`SaintAI app running on http://localhost:${port}`);
    });

    server.on("error", (error) => {
      if (error.code === "EADDRINUSE") {
        console.error(
          `Port ${port} is already in use. SaintAI requires a single fixed port (set PORT env to change). Exiting.`,
        );
        process.exit(1);
      } else {
        throw error;
      }
    });
  };

  startServer(process.env.PORT || 3001);
});
