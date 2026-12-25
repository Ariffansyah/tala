import type { Metadata } from "next";
import { RoomWorkspace } from "@/components/RoomWorkspace";
import { DEFAULT_PLAN } from "@/lib/plan";
import { SAMPLE_CODE } from "@/lib/readings";

export const metadata: Metadata = {
  title: "A sample room | Tala",
  description: "Try a whole room with made-up readings. No code, spare phone or microphone needed.",
};

type Props = { searchParams: Promise<{ zone?: string | string[] }> };

export default async function SamplePage({ searchParams }: Props) {
  const { zone } = await searchParams;
  return (
    <RoomWorkspace
      code={SAMPLE_CODE}
      plan={DEFAULT_PLAN}
      zone={typeof zone === "string" ? zone : undefined}
      helper={Boolean(process.env.GROQ_API_KEY)}
    />
  );
}
