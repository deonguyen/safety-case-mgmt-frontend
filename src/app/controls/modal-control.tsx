"use client";

import React, { useEffect } from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faXmark } from "@fortawesome/free-solid-svg-icons";

export interface ModalControlProps {
  isOpen: boolean;
  onClose: () => void;
  title?: React.ReactNode;
  icon?: React.ReactNode;
  headerRight?: React.ReactNode;
  children?: React.ReactNode;
  footer?: React.ReactNode;
  maxWidth?: string;
  className?: string;
  closeOnBackdropClick?: boolean;
  closeOnEscape?: boolean;
  showCloseButton?: boolean;
  disabled?: boolean;
}

export function ModalControl({
  isOpen,
  onClose,
  title,
  icon,
  headerRight,
  children,
  footer,
  maxWidth = "max-w-md",
  className = "",
  closeOnBackdropClick = true,
  closeOnEscape = true,
  showCloseButton = true,
  disabled = false,
}: ModalControlProps) {
  useEffect(() => {
    if (!isOpen || !closeOnEscape) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !disabled) {
        onClose();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, closeOnEscape, disabled, onClose]);

  useEffect(() => {
    if (!isOpen) return;
    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = originalOverflow;
    };
  }, [isOpen]);

  if (!isOpen) return null;

  const handleBackdropMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    if (e.target === e.currentTarget && closeOnBackdropClick && !disabled) {
      onClose();
    }
  };

  const hasHeader = Boolean(title || icon || showCloseButton || headerRight);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
      onMouseDown={handleBackdropMouseDown}
      role="dialog"
      aria-modal="true"
    >
      <div
        className={`w-full ${maxWidth} bg-card text-card-foreground border rounded-lg p-5 shadow-lg space-y-4 ${className}`}
      >
        {hasHeader && (
          <div className="flex items-center justify-between border-b pb-2">
            <div className="flex items-center gap-2 min-w-0">
              {icon && <span className="shrink-0">{icon}</span>}
              {typeof title === "string" ? (
                <h3 className="font-bold text-sm text-foreground truncate">{title}</h3>
              ) : (
                title
              )}
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {headerRight}
              {showCloseButton && (
                <button
                  type="button"
                  onClick={onClose}
                  disabled={disabled}
                  className="text-muted-foreground hover:text-foreground transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                  aria-label="Close dialog"
                >
                  <FontAwesomeIcon icon={faXmark} className="h-4 w-4" />
                </button>
              )}
            </div>
          </div>
        )}
        {children && <div className="text-xs text-muted-foreground leading-relaxed space-y-2">{children}</div>}
        {footer && <div className="flex items-center justify-end gap-2 pt-2 border-t">{footer}</div>}
      </div>
    </div>
  );
}

export default ModalControl;