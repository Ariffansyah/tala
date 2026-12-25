import { answerSchema, briefing, parseAnswer, parseQuestion, type Question } from "@/lib/ask";
import { DEFAULT_PLAN, type Plan } from "@/lib/plan";
import { SAMPLE_CODE } from "@/lib/readings";
import { fail, requirePlan } from "@/lib/rooms";
import { rulesNow } from "@/lib/rules";

const GROQ_URL = "https://api.groq.com/openai/v1/chat/completions";
// Groq counts its limits per model, so the second one still answers when the first has run out.
const MODELS = ["openai/gpt-oss-120b", "openai/gpt-oss-20b"];
const WAIT_MS = 8000;

async function think(model: string, plan: Plan, asked: Question) {
  const response = await fetch(GROQ_URL, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      authorization: `Bearer ${process.env.GROQ_API_KEY}`,
    },
    body: JSON.stringify({
      model,
      messages: [
        { role: "system", content: briefing(plan, asked, Date.now()) },
        ...(asked.before
          ? [
              { role: "user", content: asked.before.question },
              { role: "assistant", content: JSON.stringify({ say: asked.before.say, steps: [] }) },
            ]
          : []),
        { role: "user", content: asked.question },
      ],
      reasoning_effort: "low",
      max_completion_tokens: 1200,
      response_format: {
        type: "json_schema",
        json_schema: { name: "answer", strict: true, schema: answerSchema(plan) },
      },
    }),
    signal: AbortSignal.timeout(WAIT_MS),
  });
  if (!response.ok) throw new Error(`${response.status} ${(await response.text()).slice(0, 300)}`);
  const body = await response.json();
  return parseAnswer(body.choices?.[0]?.message?.content, plan);
}

export async function POST(request: Request, { params }: { params: Promise<{ code: string }> }) {
  if (!process.env.GROQ_API_KEY) return fail(503, "This server has no helper set up.");
  const { code } = await params;
  const saved = code === SAMPLE_CODE ? DEFAULT_PLAN : await requirePlan(code);
  if (!saved) return fail(503, "The room could not be loaded.");
  const { plan } = rulesNow(saved, Date.now());
  const asked = parseQuestion(await request.json().catch(() => null), plan);
  if (!asked) return fail(400, "That question is not valid.");

  for (const model of MODELS) {
    try {
      const answer = await think(model, plan, asked);
      if (answer) return Response.json(answer);
      console.error(`${model} gave an answer that could not be read`);
    } catch (error) {
      console.error(`${model} failed`, error instanceof Error ? error.message : error);
    }
  }
  return fail(502, "Tala can’t answer right now. Try again in a minute. The map still works.");
}
