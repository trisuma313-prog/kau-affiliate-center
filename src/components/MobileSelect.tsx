"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";

export interface MobileSelectOption {
  value: string;
  label: string;
}

interface MobileSelectProps {
  value: string;
  onChange: (value: string) => void;
  options: MobileSelectOption[];
  placeholder?: string;
  className?: string;
}

export function MobileSelect({
  value,
  onChange,
  options,
  placeholder = "Pilih...",
  className = "",
}: MobileSelectProps) {
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [open]);

  const selected = options.find((o) => o.value === value);

  return (
    <>
      <button
        type="button"
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          setOpen(true);
        }}
        style={{ backgroundColor: "#ffffff", color: "#0f172a" }}
        className={`flex w-full items-center justify-between rounded-xl border border-slate-300 px-3.5 py-2.5 text-left text-sm font-medium shadow-sm active:scale-[0.99] ${className}`}
      >
        <span className="truncate" style={{ color: "#0f172a" }}>
          {selected ? selected.label : placeholder}
        </span>
        <span className="ml-2 text-xs" style={{ color: "#475569" }}>▼</span>
      </button>

      {mounted &&
        open &&
        createPortal(
          <div
            className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/50 p-4 backdrop-blur-[2px]"
            onClick={() => setOpen(false)}
          >
            <div
              style={{ backgroundColor: "#ffffff", color: "#0f172a" }}
              className="w-full max-w-sm overflow-hidden rounded-2xl border border-slate-200 shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
                <span className="text-sm font-bold" style={{ color: "#0f172a" }}>
                  {placeholder}
                </span>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  style={{ color: "#334155" }}
                  className="rounded-lg px-2 py-1 text-xs font-semibold hover:bg-slate-100"
                >
                  Tutup
                </button>
              </div>
              <div className="max-h-[60vh] overflow-y-auto divide-y divide-slate-100">
                {options.map((opt) => {
                  const active = opt.value === value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => {
                        onChange(opt.value);
                        setOpen(false);
                      }}
                      style={{
                        backgroundColor: active ? "#fef3c7" : "#ffffff",
                        color: active ? "#78350f" : "#0f172a",
                      }}
                      className={`flex w-full items-center justify-between px-4 py-3 text-left text-sm transition ${
                        active ? "font-bold" : "font-medium hover:bg-slate-50"
                      }`}
                    >
                      <span className="truncate">{opt.label}</span>
                      {active && <span className="ml-2 text-amber-600">●</span>}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>,
          document.body
        )}
    </>
  );
}