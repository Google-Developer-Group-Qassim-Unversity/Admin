"use client";

import * as React from "react";

import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

const SIZE = { default: "icon", sm: "icon-sm", xs: "icon-xs" } as const;

/**
 * A button that is only an icon. `label` is read out, and shown on hover and
 * keyboard focus, so nobody has to guess what the icon means.
 */
export function IconButton({
  label,
  size = "default",
  variant = "ghost",
  tip = true,
  ...props
}: Omit<React.ComponentProps<typeof Button>, "size" | "aria-label" | "title"> & {
  label: string;
  size?: keyof typeof SIZE;
  /** Off where the words are already beside it (a dialog's close). */
  tip?: boolean;
}) {
  const button = <Button type={props.asChild ? undefined : "button"} variant={variant} size={SIZE[size]} aria-label={label} {...props} />;
  if (!tip) return button;
  return (
    <Tooltip>
      <TooltipTrigger
        asChild
        // Focus that comes back when a menu closes is not a reason to show the name.
        onFocus={(e) => {
          if (!e.currentTarget.matches(":focus-visible")) e.preventDefault();
        }}
      >
        {button}
      </TooltipTrigger>
      <TooltipContent sideOffset={6}>{label}</TooltipContent>
    </Tooltip>
  );
}
