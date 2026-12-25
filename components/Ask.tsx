"use client";

import { useEffect, useRef, useState } from "react";
import { MAX_QUESTION, type Answer, type Step, type Turn } from "@/lib/ask";
import type { RoomState } from "@/lib/classifier";
import { UNREACHABLE } from "@/lib/link";
import type { ZoneReadings } from "@/lib/readings";
import { LogoMark } from "./Logo";
import { StateMark } from "./StateMark";

export type Done = {
  text: string;
  note?: string;
  state?: RoomState;
  press?: { label: string; run: () => void | Promise<string> };
};

async function askTala(
  code: string,
  body: Record<string, unknown>,
  signal: AbortSignal
): Promise<Answer | string> {
  try {
    const response = await fetch(`/api/rooms/${code}/ask`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
      signal,
    });
    const answer: Answer & { error?: string } = await response.json();
    return response.ok ? answer : (answer.error ?? UNREACHABLE);
  } catch {
    return UNREACHABLE;
  }
}

function Result({ done, order }: { done: Done; order: number }) {
  const [pressed, setPressed] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const { text, note, state, press } = done;
  const run = async () => {
    setBusy(true);
    const said = await press?.run();
    if (said) setPressed(said);
    setBusy(false);
  };
  return (
    <li
      className="ask-step flex min-h-14 items-center gap-3 rounded-md bg-surface px-4 py-2.5"
      style={{ animationDelay: `${order * 110}ms` }}
    >
      {state && <StateMark state={state} />}
      <span className="min-w-0 flex-1" role={pressed ? "status" : undefined}>
        <span className="font-bold">{pressed ?? text}</span>
        {note && !pressed && <span className="block text-sm text-muted">{note}</span>}
      </span>
      {press && !pressed && (
        <button type="button" className="btn shrink-0" disabled={busy} onClick={() => void run()}>
          {press.label}
        </button>
      )}
    </li>
  );
}

type Props = {
  code: string;
  known: ZoneReadings;
  seat: string | null;
  noisy: boolean;
  ideas: readonly string[];
  onSteps: (steps: readonly Step[]) => Done[];
};

export function Ask({ code, known, seat, noisy, ideas, onSteps }: Props) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [asking, setAsking] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [answer, setAnswer] = useState<(Turn & { done: Done[] }) | null>(null);
  const carryOut = useRef(onSteps);
  const request = useRef<AbortController | null>(null);

  useEffect(() => {
    carryOut.current = onSteps;
  });

  // An answer starts timers and sound, so it must not arrive after the person has left.
  useEffect(() => () => request.current?.abort(), []);

  const clear = () => {
    request.current?.abort();
    setAsking(null);
    setOpen(false);
    setAnswer(null);
    setProblem(null);
  };

  const ask = async (question: string) => {
    if (asking || !question.trim()) return;
    setOpen(true);
    setProblem(null);
    setAsking(question);
    const { signal } = (request.current = new AbortController());
    const reply = await askTala(
      code,
      {
        question,
        before: answer && { question: answer.question, say: answer.say },
        readings: Object.values(known),
        seat,
        timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      },
      signal
    );
    if (signal.aborted) return;
    setAsking(null);
    if (typeof reply === "string") {
      setText((typed) => typed || question);
      return setProblem(reply);
    }
    setText((typed) => (typed === question ? "" : typed));
    setAnswer({ question, say: reply.say, done: carryOut.current(reply.steps) });
  };

  return (
    <section
      aria-labelledby="ask-title"
      aria-busy={asking !== null}
      className="room-ask ask grid gap-4"
      onKeyDown={(event) => {
        if (event.key === "Escape") clear();
      }}
    >
      <h2
        id="ask-title"
        className="title flex items-center gap-2.5 text-2xl leading-tight"
      >
        <LogoMark className="ask-mark h-6" />
        Ask Tala
      </h2>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          void ask(text);
        }}
      >
        <label htmlFor="ask-text" className="mb-1.5 block text-sm font-bold">
          {noisy ? "Too loud there? Say what you need" : "Say what you need, and Tala does it"}
        </label>
        <div className="flex gap-2">
          <input
            id="ask-text"
            type="text"
            className="field min-w-0 flex-1"
            placeholder="Two quiet hours tomorrow"
            maxLength={MAX_QUESTION}
            autoComplete="off"
            enterKeyHint="send"
            value={text}
            onFocus={() => setOpen(true)}
            onChange={(event) => setText(event.target.value)}
          />
          <button type="submit" className="btn btn-primary" disabled={asking !== null}>
            {asking ? "Asking" : "Ask"}
          </button>
        </div>
      </form>

      <div role="status" className="empty:hidden">
        {asking ? (
          <p className="text-lg text-muted">Thinking about “{asking}”</p>
        ) : problem ? (
          <p className="note mood-murmur">{problem}</p>
        ) : answer ? (
          <>
            <p className="text-sm text-muted">{answer.question}</p>
            <p className="mt-1 text-xl leading-snug font-bold">{answer.say}</p>
          </>
        ) : null}
      </div>
      {answer && !asking && !problem && (
        <>
          {answer.done.length > 0 && (
            <ul className="grid gap-2">
              {answer.done.map((done, order) => (
                <Result key={order} done={done} order={order} />
              ))}
            </ul>
          )}
          <button type="button" className="link min-h-11 justify-self-start" onClick={clear}>
            Clear the answer
          </button>
        </>
      )}
      {!answer && !asking && (
        <ul className={`grid gap-2 ${open ? "" : "sm:hidden"}`}>
          {ideas.map((idea) => (
            <li key={idea}>
              <button
                type="button"
                className="btn w-full justify-start text-left"
                onClick={() => void ask(idea)}
              >
                {idea}
              </button>
            </li>
          ))}
        </ul>
      )}
      <p className={`text-sm text-muted ${open ? "" : "sm:hidden"}`}>
        Your words, your seat, the zone names and their loudness go to Groq, an AI service. Sound
        never does.
      </p>
    </section>
  );
}
