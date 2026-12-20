import { cx } from '../lib/format';

/** Compact label + control + hint/error block used across forms. */
export default function TextField({
  id,
  label,
  error,
  hint,
  className,
  as = 'input',
  required,
  children,
  ...rest
}) {
  const Tag = as;
  const describedBy =
    [error ? `${id}-error` : null, hint ? `${id}-hint` : null].filter(Boolean).join(' ') || undefined;
  const controlClass = cx(
    'input',
    as === 'select' && 'pr-8',
    as === 'textarea' && 'min-h-[88px]',
    error && 'input-invalid'
  );

  return (
    <div className={className}>
      <label htmlFor={id} className="label">
        {label}
        {required && (
          <span className="text-danger" aria-hidden="true">
            {' '}
            *
          </span>
        )}
      </label>
      <Tag
        id={id}
        aria-invalid={error ? 'true' : undefined}
        aria-describedby={describedBy}
        aria-required={required ? 'true' : undefined}
        className={controlClass}
        {...rest}
      >
        {children}
      </Tag>
      {hint && !error && (
        <p id={`${id}-hint`} className="hint">
          {hint}
        </p>
      )}
      {error && (
        <p id={`${id}-error`} className="field-error">
          {error}
        </p>
      )}
    </div>
  );
}
