import type { ButtonHTMLAttributes, ReactNode } from "react";
import { Link } from "react-router-dom";

import styles from "./Button.module.css";

type Variant = "primary" | "secondary" | "ghost";

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  block?: boolean;
  children: ReactNode;
}

interface ButtonLinkProps {
  to: string;
  variant?: Variant;
  block?: boolean;
  className?: string;
  children: ReactNode;
}

export function Button({ variant = "primary", block, className, ...rest }: ButtonProps) {
  const cx = [
    styles.button,
    styles[variant],
    block ? styles.block : "",
    className,
  ]
    .filter(Boolean)
    .join(" ");

  return <button className={cx} {...rest} />;
}

export function ButtonLink({ to, variant = "primary", block, className, children }: ButtonLinkProps) {
  const cx = [
    styles.button,
    styles[variant],
    block ? styles.block : "",
    className,
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <Link to={to} className={cx}>
      {children}
    </Link>
  );
}