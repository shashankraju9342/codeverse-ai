import Link from "next/link";
import { Orbit } from "lucide-react";
export function Brand() {
  return (
    <Link href="/" className="brand" aria-label="Codeverse AI home">
      <span className="brand-mark">
        <Orbit size={23} />
      </span>
      <span>
        codeverse<span>AI</span>
      </span>
    </Link>
  );
}
