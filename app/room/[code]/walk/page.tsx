import type { Metadata } from "next";
import { RoomWalk } from "@/components/RoomWalk";
import { RoomsOffline } from "@/components/Notice";
import { requirePlan } from "@/lib/rooms";

type Props = { params: Promise<{ code: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { code } = await params;
  return { title: `${code} walk | Tala`, robots: { index: false } };
}

export default async function Page({ params }: Props) {
  const { code } = await params;
  const plan = await requirePlan(code);
  return plan ? <RoomWalk code={code} plan={plan} /> : <RoomsOffline />;
}
