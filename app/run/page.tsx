import { PLATFORMS } from "@/lib/runner";
import Control from "./control";

export const dynamic = "force-dynamic";

export default function RunPage() {
  const platforms = Object.entries(PLATFORMS).map(([key, p]) => ({ key, label: p.label, hint: p.hint, target: !!p.target }));
  return (
    <>
      <h1>Apply now</h1>
      <p className="sub">
        Ek click me bot start. Chrome hidden chalega (koi window nahi khulegi). Ek Chrome profile par ek time pe ek hi run chalega.
      </p>
      <Control platforms={platforms} />
    </>
  );
}
