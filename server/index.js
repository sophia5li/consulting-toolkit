const express = require('express');
const cors = require('cors');
const path = require('path');

require('dotenv').config({ path: path.join(__dirname, '../.env') });

const Anthropic = require('@anthropic-ai/sdk');

const app = express();
const PORT = 3001;

app.use(cors({ origin: /^http:\/\/localhost(:\d+)?$/ }));
app.use(express.json());

const SYSTEM_PROMPTS = {
  raid: `You are a consulting project manager. Extract all Risks, Actions, Issues, and Decisions from the meeting notes provided. Format the output as a structured table using plain text with clear column headers: Type | Description | Owner | Due Date | Priority. Type must be one of: Risk, Action, Issue, or Decision. Owner and Due Date should be extracted from the notes if mentioned, otherwise marked as TBD. Priority should be High, Medium, or Low based on context and urgency. Be concise, professional, and thorough — do not miss any items. Output only the table, no preamble.`,

  executive: `You are a senior consultant writing a weekly status update for an executive stakeholder. Based on the meeting notes provided, write a professional status summary structured as follows: First, state the overall RAG status (Red, Amber, or Green) with a one-sentence justification. Then write three clearly labelled paragraphs: Accomplishments (key progress made this period), Risks and Blockers (current issues threatening timeline or quality), and Next Steps (priorities and actions for the coming week). Tone should be confident, concise, and jargon-free. Write for a busy executive who needs the full picture in under one minute.`,

  memo: `You are a risk consultant writing a formal internal memo based on meeting notes. Structure the output as a professional memo with: a header section (To: Project Stakeholders, From: Risk Services Team, Date: [today's date], Re: Risk Observations — [infer a project name from the notes if possible]), followed by a one-sentence executive summary, followed by a numbered list of risk observations. Each observation must include three labelled sub-points: Observation (what was noted in the meeting), Risk (why this matters to the business, including potential impact), and Recommendation (one specific, actionable step to address it). Use formal consulting language throughout.`,
};

app.post('/api/transform', async (req, res) => {
  const { notes, outputType } = req.body;

  if (!notes || !outputType) {
    return res.status(400).json({ error: 'Missing required fields: notes and outputType.' });
  }

  if (!SYSTEM_PROMPTS[outputType]) {
    return res.status(400).json({
      error: `Invalid outputType. Must be one of: ${Object.keys(SYSTEM_PROMPTS).join(', ')}.`,
    });
  }

  if (!process.env.ANTHROPIC_API_KEY || process.env.ANTHROPIC_API_KEY === 'your_key_here') {
    return res.status(500).json({
      error: 'Server configuration error: ANTHROPIC_API_KEY is not set in .env.',
    });
  }

  try {
    const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

    const message = await client.messages.create({
      model: 'claude-sonnet-4-6',
      max_tokens: 2048,
      system: SYSTEM_PROMPTS[outputType],
      messages: [{ role: 'user', content: notes }],
    });

    const result = message.content[0].text;
    res.json({ result });
  } catch (err) {
    console.error('Anthropic API error:', err.message);
    res.status(500).json({
      error: err.message || 'Failed to generate output. Please try again.',
    });
  }
});

app.listen(PORT, () => {
  console.log(`Consulting Toolkit server running on http://localhost:${PORT}`);
});
