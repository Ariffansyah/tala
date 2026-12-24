import type { Metadata } from "next";
import { Desk } from "@/components/Desk";
import { RoomsOffline } from "@/components/Notice";
import { requirePlan } from "@/lib/rooms";

type Props = { params: Promise<{ code: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { code } = await params;
  return { title: `${code} front desk | Tala`, robots: { index: false } };
}

export default async function Page({ params }: Props) {
  const { code } = await params;
  const plan = await requirePlan(code);
  return plan ? <Desk code={code} plan={plan} /> : <RoomsOffline />;
}
