import type { ComponentPropsWithoutRef, ElementType, ReactNode } from "react";
import { cx } from "./cx";

/**
 * Permukaan kartu: satu radius, satu bayangan, satu garis. `interactive`
 * menambah efek angkat halus saat hover (`.card-lift` di globals.css).
 * Kartu yang seluruhnya tautan sebaiknya memakai `as={Link}`.
 */
export function Card<T extends ElementType = "div">({
  as,
  interactive,
  className,
  children,
  ...rest
}: {
  as?: T;
  interactive?: boolean;
  className?: string;
  children: ReactNode;
} & Omit<ComponentPropsWithoutRef<T>, "className" | "children">) {
  const Tag = (as ?? "div") as ElementType;
  return (
    <Tag
      {...rest}
      className={cx(
        "flex h-full flex-col overflow-hidden rounded-card border border-line bg-white shadow-card",
        interactive && "card-lift",
        className,
      )}
    >
      {children}
    </Tag>
  );
}
