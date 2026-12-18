// Stands in for next/link inside screens shared with the website. The only
// links those screens have ("Exit", "Back to tests") lead to the home screen.
import type { ComponentProps } from "react";
import { navigate } from "../navigation";

export default function Link({ href, onClick, ...props }: ComponentProps<"a"> & { href: string }) {
  return (
    <a
      href={href}
      {...props}
      onClick={(event) => {
        onClick?.(event);
        event.preventDefault();
        navigate({ name: "home" });
      }}
    />
  );
}
