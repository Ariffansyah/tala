import type { Metadata } from "next";
import { Kiosk } from "@/components/Kiosk";
import { DEFAULT_PLAN } from "@/lib/plan";
import { SAMPLE_CODE } from "@/lib/readings";

export const metadata: Metadata = {
  title: "A sample room screen | Tala",
  description: "The screen for a projector or an old tablet, with made-up readings.",
};

export default function SampleKioskPage() {
  return <Kiosk code={SAMPLE_CODE} plan={DEFAULT_PLAN} />;
}
