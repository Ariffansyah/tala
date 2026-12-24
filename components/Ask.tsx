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

async function askTala(code: string, body: Record<string, unknown>): Promise<Answer | string> {
  try {
    const response = await fetch(`/api/rooms/${code}/ask`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    });
    const answer: Answer & { error?: string } = await response.json();
    return response.ok ? answer : (answer.error ?? UNREACHABLE);
  } catch {
    return UNREACHABLE;
  }
}

function Result({ done, order }: { done: Done; order: number }) {
  const [pressed, setPressed] = useState<string | null>(null);
  const { text, note, state, press } = done;
  const run = async () => {
    const said = await press?.run();
    if (said) setPressed(said);
  };
  return (
    <li
      className="ask-step flex min-h-13 items-center gap-3 border-t border-line py-2"
      style={{ animationDelay: `${order * 110}ms` }}
    >
      {state ? (
        <StateMark state={state} plain />
      ) : (
        <span aria-hidden="true" className="mx-0.75 size-1.5 shrink-0 rounded-full bg-accent" />
      )}
      <span className="min-w-0 flex-1" role={pressed ? "status" : undefined}>
        {pressed ?? text}
        {note && !pressed && <span className="block text-sm text-muted">{note}</span>}
      </span>
      {press && !pressed && (
        <button type="button" className="btn shrink-0" onClick={() => void run()}>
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

  useEffect(() => {
    carryOut.current = onSteps;
  });

  const close = () => {
    setOpen(false);
    setAnswer(null);
    setProblem(null);
  };

  const ask = async (question: string) => {
    if (asking || !question.trim()) return;
    setOpen(true);
    setProblem(null);
    setAsking(question);
    const reply = await askTala(code, {
      question,
      before: answer && { question: answer.question, say: answer.say },
      readings: Object.values(known),
      seat,
      timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    });
    setAsking(null);
    if (typeof reply === "string") {
      setText(question);
      return setProblem(reply);
    }
    setText("");
    setAnswer({ question, say: reply.say, done: carryOut.current(reply.steps) });
  };

  return (
    <section
      aria-label="Ask Tala"
      aria-busy={asking !== null}
      className="ask brand"
      onKeyDown={(event) => {
        if (event.key === "Escape") close();
      }}
    >
      {open && (
        <div className="ask-panel">
          <div className="flex items-start justify-between gap-4">
            <div role="status" className="min-w-0 flex-1">
              {asking ? (
                <p className="text-xl leading-snug text-muted title">{asking}</p>
              ) : problem ? (
                <p className="font-medium">{problem}</p>
              ) : answer ? (
                <>
                  <p className="text-sm text-muted">{answer.question}</p>
                  <p className="mt-1 text-xl leading-snug title sm:text-2xl">{answer.say}</p>
                </>
              ) : (
                <p className="text-xl leading-snug title sm:text-2xl">
                  Say what you need. Tala does it on the map.
                </p>
              )}
            </div>
            <button type="button" className="link -my-2 min-h-11 text-sm" onClick={close}>
              Close
            </button>
          </div>
          {answer && !asking && !problem && answer.done.length > 0 && (
            <ul className="mt-3 border-b border-line">
              {answer.done.map((done, order) => (
                <Result key={order} done={done} order={order} />
              ))}
            </ul>
          )}
          {!answer && !asking && !problem && (
            <ul className="mt-3 border-b border-line">
              {ideas.map((idea) => (
                <li key={idea} className="border-t border-line">
                  <button
                    type="button"
                    className="min-h-11 w-full py-2 text-left hover:underline"
                    onClick={() => void ask(idea)}
                  >
                    {idea}
                  </button>
                </li>
              ))}
            </ul>
          )}
          <p className="mt-3 text-sm text-muted">
            Your words, your seat, the zone names and their loudness go to Groq, an AI service.
            Sound never does.
          </p>
        </div>
      )}
      <form
        className="flex items-center gap-3 p-2 pl-4"
        onSubmit={(event) => {
          event.preventDefault();
          void ask(text);
        }}
      >
        <LogoMark className="ask-mark h-6" />
        <input
          type="text"
          aria-label="Ask Tala"
          className="min-h-11 min-w-0 flex-1 bg-transparent placeholder:text-muted"
          placeholder={noisy ? "Too loud there? Ask Tala" : "Tell Tala what you need"}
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
      </form>
    </section>
  );
}
