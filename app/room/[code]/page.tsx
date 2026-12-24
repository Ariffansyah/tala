import type { Metadata } from "next";
import { RoomsOffline } from "@/components/Notice";
import { RoomWorkspace } from "@/components/RoomWorkspace";
import { requirePlan } from "@/lib/rooms";

type Props = {
  params: Promise<{ code: string }>;
  searchParams: Promise<{ zone?: string | string[] }>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { code } = await params;
  return { title: `${code} | Tala`, robots: { index: false } };
}

export default async function RoomPage({ params, searchParams }: Props) {
  const { code } = await params;
  const { zone } = await searchParams;
  const plan = await requirePlan(code);
  if (!plan) return <RoomsOffline />;
  return (
    <RoomWorkspace
      code={code}
      plan={plan}
      zone={typeof zone === "string" ? zone : undefined}
      helper={Boolean(process.env.GROQ_API_KEY)}
    />
  );
}
