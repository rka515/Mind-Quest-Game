import React, { useRef, useState } from 'react';
import { Delete, Grid3X3, SendHorizontal } from 'lucide-react';
import { soundController } from '../utils/sound';

interface NumberInputProps {
  min: number;
  max: number;
  disabled: boolean;
  isSubmitting: boolean;
  existingGuesses: number[];
  externalError?: string | null;
  onClearExternalError?: () => void;
  onSubmitGuess: (value: number) => Promise<void>;
}

export const NumberInput: React.FC<NumberInputProps> = ({
  min,
  max,
  disabled,
  isSubmitting,
  existingGuesses,
  externalError = null,
  onClearExternalError,
  onSubmitGuess,
}) => {
  const [rawValue, setRawValue] = useState('');
  const [validationError, setValidationError] = useState<string | null>(null);
  const [showKeypad, setShowKeypad] = useState(false);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const submitLockRef = useRef(false);

  const maxDigits = String(max).length;

  const submitCurrentValue = async () => {
    if (disabled || isSubmitting || submitLockRef.current) return;

    const trimmed = rawValue.trim();
    if (!trimmed) {
      setValidationError(`Enter a number between ${min} and ${max}.`);
      inputRef.current?.focus();
      return;
    }

    if (!/^\d+$/.test(trimmed)) {
      setValidationError('Enter a valid whole number.');
      return;
    }

    const num = Number(trimmed);
    if (!Number.isInteger(num) || num < min || num > max) {
      setValidationError(`Number must be between ${min} and ${max}.`);
      return;
    }

    if (existingGuesses.includes(num)) {
      setValidationError(`You already tried ${num}. Pick another number.`);
      return;
    }

    setValidationError(null);
    onClearExternalError?.();
    submitLockRef.current = true;
    try {
      soundController.play('submit');
      await onSubmitGuess(num);
      setRawValue('');
      if (document.activeElement === inputRef.current) {
        inputRef.current?.focus();
      }
    } finally {
      submitLockRef.current = false;
    }
  };

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void submitCurrentValue();
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      void submitCurrentValue();
    }
  };

  const handleTextChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const cleaned = e.target.value.replace(/[^\d]/g, '').slice(0, maxDigits);
    setRawValue(cleaned);
    if (validationError) setValidationError(null);
    if (externalError) onClearExternalError?.();
  };

  const handleDigit = (digit: string) => {
    if (disabled || isSubmitting) return;
    soundController.play('click');
    setValidationError(null);
    onClearExternalError?.();
    setRawValue((prev) => {
      if (prev.length >= maxDigits) return prev;
      return prev === '0' ? digit : prev + digit;
    });
  };

  const handleBackspace = () => {
    if (disabled || isSubmitting) return;
    soundController.play('click');
    setValidationError(null);
    setRawValue((prev) => prev.slice(0, -1));
  };

  const handleClear = () => {
    if (disabled || isSubmitting) return;
    soundController.play('click');
    setValidationError(null);
    setRawValue('');
    inputRef.current?.focus();
  };

  const displayedError = validationError ?? externalError;

  return (
    <form onSubmit={handleFormSubmit} className="space-y-2.5" noValidate>
      <div className="flex items-stretch gap-2 sm:gap-2.5">
        <div className="relative min-w-0 flex-1">
          <label htmlFor="mindquest-guess-input" className="sr-only">
            Enter a number between {min} and {max}
          </label>
          <input
            ref={inputRef}
            id="mindquest-guess-input"
            type="text"
            inputMode="numeric"
            pattern="[0-9]*"
            autoComplete="off"
            disabled={disabled || isSubmitting}
            value={rawValue}
            onChange={handleTextChange}
            onKeyDown={handleKeyDown}
            placeholder={`${min}–${max}`}
            aria-invalid={Boolean(displayedError)}
            aria-describedby={displayedError ? 'guess-validation-error' : undefined}
            className="font-mono-num h-14 w-full min-w-0 rounded-xl border border-[var(--border-strong)] bg-[#070707] px-3 sm:px-4 text-center text-2xl sm:text-3xl font-bold tracking-wider text-[var(--text-primary)] placeholder:text-white/25 focus:border-[var(--accent-warm)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-orange)]/40 disabled:opacity-50"
          />
        </div>

        <button
          type="submit"
          disabled={disabled || isSubmitting}
          className="flex min-h-[56px] min-w-[96px] sm:min-w-[136px] shrink-0 items-center justify-center gap-2 rounded-xl px-4 sm:px-5 font-display text-base font-bold text-[#050505] transition-transform active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-warm)]"
          style={{
            background: 'linear-gradient(135deg, var(--accent-warm) 0%, var(--accent-orange) 100%)',
          }}
        >
          <span>{isSubmitting ? 'Checking…' : 'Guess'}</span>
          <SendHorizontal className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      <div className="flex items-center justify-between gap-2 min-h-[24px]">
        <div className="flex-1">
          {displayedError ? (
            <p
              id="guess-validation-error"
              role="alert"
              className="text-xs sm:text-sm font-medium text-[#FFB347]"
            >
              {displayedError}
            </p>
          ) : (
            <p className="text-xs text-[var(--text-muted)]">
              Type {min}–{max} and press Enter or tap Guess
            </p>
          )}
        </div>

        <button
          type="button"
          onClick={() => setShowKeypad((v) => !v)}
          className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-white/10 bg-[#0B0B0B] px-2.5 text-xs font-medium text-[var(--text-muted)] hover:border-[var(--border-strong)] hover:text-[var(--accent-warm)] shrink-0"
        >
          <Grid3X3 className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{showKeypad ? 'Hide Pad' : 'Keypad'}</span>
        </button>
      </div>

      {showKeypad && (
        <div className="grid grid-cols-3 gap-1.5 pt-1" role="group" aria-label="Numeric keypad">
          {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((digit) => (
            <button
              key={digit}
              type="button"
              disabled={disabled || isSubmitting}
              onClick={() => handleDigit(digit)}
              className="font-mono-num flex min-h-[44px] items-center justify-center rounded-xl border border-white/10 bg-[#0B0B0B] text-base font-semibold text-[var(--text-primary)] hover:border-[var(--border-strong)] active:scale-[0.97] disabled:opacity-45"
            >
              {digit}
            </button>
          ))}
          <button
            type="button"
            disabled={disabled || isSubmitting}
            onClick={handleClear}
            className="flex min-h-[44px] items-center justify-center rounded-xl border border-white/10 bg-[#0B0B0B] text-xs font-semibold text-[var(--text-muted)] hover:text-white active:scale-[0.97] disabled:opacity-45"
          >
            Clear
          </button>
          <button
            type="button"
            disabled={disabled || isSubmitting}
            onClick={() => handleDigit('0')}
            className="font-mono-num flex min-h-[44px] items-center justify-center rounded-xl border border-white/10 bg-[#0B0B0B] text-base font-semibold text-[var(--text-primary)] hover:border-[var(--border-strong)] active:scale-[0.97] disabled:opacity-45"
          >
            0
          </button>
          <button
            type="button"
            disabled={disabled || isSubmitting}
            onClick={handleBackspace}
            aria-label="Backspace"
            className="flex min-h-[44px] items-center justify-center rounded-xl border border-white/10 bg-[#0B0B0B] text-[var(--text-muted)] hover:text-white active:scale-[0.97] disabled:opacity-45"
          >
            <Delete className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      )}
    </form>
  );
};
