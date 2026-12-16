import { Slot } from "@radix-ui/react-slot";
import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

type ButtonProps = ComponentProps<"button"> & {
  asChild?: boolean;
  variant?: "primary" | "outline" | "ghost";
};

export function Button({ asChild, variant = "outline", className, type, ...props }: ButtonProps) {
  const Comp = asChild ? Slot : "button";
  return <Comp className={cn("ui-button", `ui-button-${variant}`, className)} {...(!asChild && {type: type ?? "button"})} {...props} />;
}
