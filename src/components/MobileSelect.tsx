"use client";
import React, { useState } from "react";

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
  const active = options.find((o) => o.value === value);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={`flex w-full items-center justify-between rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2.5 text-left text-sm font-medium text-slate-100 shadow-sm transition hover:border-slate-500 ${className}`}
      >
        <span className="truncate">{active ? active.label : placeholder}</span>
        <span className="ml-2 text-xs text-slate-400">▼</span>
      </button>

      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs"
          onClick={() => setOpen(false)}
        >
          <div
            className="w-full max-w-sm overflow-hidden rounded-2xl border border-slate-700 bg-slate-900 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-800 px-4 py-3">
              <span className="text-sm font-bold text-slate-100">{placeholder}</span>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="rounded-lg px-2 py-1 text-xs text-slate-400 hover:bg-slate-800 hover:text-white"
              >
                Tutup
              </button>
            </div>
            <div className="max-h-72 overflow-y-auto divide-y divide-slate-800/80">
              {options.map((opt) => {
                const isSelected = opt.value === value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => {
                      onChange(opt.value);
                      setOpen(false);
                    }}
                    className={`flex w-full items-center justify-between px-4 py-3 text-left text-sm transition ${
                      isSelected
                        ? "bg-amber-500/15 font-semibold text-amber-300"
                        : "text-slate-100 hover:bg-slate-800"
                    }`}
                  >
                    <span>{opt.label}</span>
                    {isSelected && <span className="text-amber-400">●</span>}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </>
  );
}