import type { Metadata } from "next";
import { Signs } from "@/components/Signs";
import { RoomsOffline } from "@/components/Notice";
import { requirePlan } from "@/lib/rooms";

type Props = { params: Promise<{ code: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { code } = await params;
  return { title: `${code} signs | Tala`, robots: { index: false } };
}

export default async function Page({ params }: Props) {
  const { code } = await params;
  const plan = await requirePlan(code);
  return plan ? <Signs code={code} plan={plan} /> : <RoomsOffline />;
}
