import type { Metadata } from "next";
import { Kiosk } from "@/components/Kiosk";
import { RoomsOffline } from "@/components/Notice";
import { requirePlan } from "@/lib/rooms";

type Props = { params: Promise<{ code: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { code } = await params;
  return { title: `${code} room screen | Tala`, robots: { index: false } };
}

export default async function KioskPage({ params }: Props) {
  const { code } = await params;
  const plan = await requirePlan(code);
  return plan ? <Kiosk code={code} plan={plan} /> : <RoomsOffline />;
}
