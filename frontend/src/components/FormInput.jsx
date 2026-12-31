import { useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';

export default function FormInput({
  label,
  id,
  type = 'text',
  error,
  prefixIcon = null,
  prefixText = '',
  className = '',
  ...props
}) {
  const [showPassword, setShowPassword] = useState(false);
  const isPassword = type === 'password';
  const inputType = isPassword ? (showPassword ? 'text' : 'password') : type;

  const controlClasses = [
    'form-control',
    prefixIcon ? 'has-prefix-icon' : '',
    prefixText ? 'has-prefix-affix' : '',
    isPassword ? 'has-suffix-btn' : '',
    error ? 'is-invalid' : '',
    className,
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div className="form-group">
      {label && (
        <label htmlFor={id} className="form-label">
          {label}
        </label>
      )}
      <div className="input-with-toggle">
        {prefixIcon && (
          <span className="input-prefix-icon" aria-hidden="true">
            {prefixIcon}
          </span>
        )}
        {prefixText && (
          <span className="input-affix-text" aria-hidden="true">
            {prefixText}
          </span>
        )}
        <input id={id} type={inputType} className={controlClasses} {...props} />
        {isPassword && (
          <button
            type="button"
            className="password-toggle-btn"
            aria-label={showPassword ? 'Hide password' : 'Show password'}
            onClick={() => setShowPassword((prev) => !prev)}
          >
            {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
          </button>
        )}
      </div>
      {error && <span className="form-error">{error}</span>}
    </div>
  );
}
