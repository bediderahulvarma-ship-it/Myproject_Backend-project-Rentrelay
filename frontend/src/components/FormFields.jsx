import { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown } from 'lucide-react';

export function FormInput({ label, id, error, className = '', ...props }) {
  return (
    <div className="form-group">
      {label && (
        <label htmlFor={id} className="form-label">
          {label}
        </label>
      )}
      <input
        id={id}
        className={`form-control ${error ? 'is-invalid' : ''} ${className}`.trim()}
        {...props}
      />
      {error && <span className="form-error">{error}</span>}
    </div>
  );
}

/**
 * Custom dark-themed select control that preserves standard onChange({ target: { value } }) compatibility.
 */
export function CustomSelect({
  id,
  value,
  options = [],
  onChange,
  disabled = false,
  ariaLabel,
}) {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef(null);

  const selectedOption =
    options.find((opt) => String(opt.value) === String(value)) || options[0] || { label: '', value: '' };

  useEffect(() => {
    if (!open) return undefined;
    const handleOutside = (event) => {
      if (wrapRef.current && !wrapRef.current.contains(event.target)) {
        setOpen(false);
      }
    };
    const handleEscape = (event) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [open]);

  const handleSelect = (optValue) => {
    setOpen(false);
    if (onChange) {
      onChange({ target: { value: optValue, id } });
    }
  };

  return (
    <div className="custom-select-wrap" ref={wrapRef}>
      <button
        id={id}
        type="button"
        className="custom-select-trigger"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={ariaLabel}
        disabled={disabled}
        onClick={() => setOpen((prev) => !prev)}
      >
        <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
          {selectedOption.label}
        </span>
        <ChevronDown size={15} />
      </button>

      {open && (
        <div className="custom-select-menu" role="listbox" aria-labelledby={id}>
          {options.map((opt) => {
            const isSelected = String(opt.value) === String(value);
            return (
              <button
                key={opt.value}
                type="button"
                role="option"
                aria-selected={isSelected}
                className={`custom-select-option ${isSelected ? 'is-selected' : ''}`}
                onClick={() => handleSelect(opt.value)}
              >
                <span>{opt.label}</span>
                {isSelected && <Check size={14} />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function FormSelect({ label, id, options = [], error, value, onChange, disabled }) {
  return (
    <div className="form-group">
      {label && (
        <label htmlFor={id} className="form-label">
          {label}
        </label>
      )}
      <CustomSelect
        id={id}
        value={value}
        options={options}
        onChange={onChange}
        disabled={disabled}
        ariaLabel={label}
      />
      {error && <span className="form-error">{error}</span>}
    </div>
  );
}

export function FormTextarea({ label, id, error, rows = 3, className = '', ...props }) {
  return (
    <div className="form-group">
      {label && (
        <label htmlFor={id} className="form-label">
          {label}
        </label>
      )}
      <textarea
        id={id}
        className={`form-control ${error ? 'is-invalid' : ''} ${className}`.trim()}
        rows={rows}
        {...props}
      />
      {error && <span className="form-error">{error}</span>}
    </div>
  );
}
