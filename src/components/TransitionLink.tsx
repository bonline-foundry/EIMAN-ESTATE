"use client";

import React from "react";
import Link, { LinkProps } from "next/link";
import { useRouter, usePathname } from "next/navigation";
import { useTransition } from "./TransitionProvider";

interface TransitionLinkProps extends LinkProps {
  children: React.ReactNode;
  className?: string;
  direction?: "forward" | "backward";
  onClick?: React.MouseEventHandler<HTMLAnchorElement>;
  onMouseEnter?: React.MouseEventHandler<HTMLAnchorElement>;
  onMouseLeave?: React.MouseEventHandler<HTMLAnchorElement>;
}

export default function TransitionLink({ 
  children, 
  href, 
  className, 
  direction = "forward", 
  onClick, 
  onMouseEnter,
  onMouseLeave,
  ...props 
}: TransitionLinkProps) {
  const router = useRouter();
  const pathname = usePathname();
  const { startTransition } = useTransition();

  const handleTransition = (e: React.MouseEvent<HTMLAnchorElement, MouseEvent>) => {
    if (onClick) {
      onClick(e);
    }

    // Let the browser handle new-tab / new-window clicks and handlers that already cancelled.
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) {
      return;
    }
    // Object hrefs (UrlObject) go through plain Link navigation.
    if (typeof href !== "string") {
      return;
    }

    const hrefStr = href;
    const isHash = hrefStr.startsWith("#");
    // Any scheme (http:, mailto:, tel:, javascript:) or protocol-relative URL.
    const isExternal = /^[a-z][a-z\d+.-]*:/i.test(hrefStr) || hrefStr.startsWith("//");
    if (isHash || isExternal) {
      return;
    }

    // Same path with only a different ?query or #hash: the pathname never changes,
    // so a transition would have nothing to end it. Use a plain Link navigation.
    let targetPath: string;
    try {
      targetPath = new URL(hrefStr, window.location.href).pathname;
    } catch {
      return;
    }
    if (targetPath === pathname) {
      return;
    }

    e.preventDefault();
    // Fetch the next page now, while the cover animation runs, not after it.
    router.prefetch(hrefStr);
    startTransition(() => {
      router.push(hrefStr);
    }, direction);
  };

  return (
    <Link 
      href={href} 
      onClick={handleTransition} 
      onMouseEnter={onMouseEnter}
      onMouseLeave={onMouseLeave}
      className={className} 
      {...props}
    >
      {children}
    </Link>
  );
}
