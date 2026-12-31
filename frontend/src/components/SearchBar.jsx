import { Search, X } from 'lucide-react';

export default function SearchBar({
  value,
  onChange,
  placeholder = 'Search by name, brand, or model...',
}) {
  return (
    <div className="form-group" style={{ marginBottom: 0 }}>
      <label htmlFor="equipment-search" className="form-label">
        Search Equipment
      </label>
      <div className="input-with-toggle">
        <span className="input-prefix-icon" aria-hidden="true">
          <Search size={15} />
        </span>
        <input
          id="equipment-search"
          type="text"
          className="form-control has-prefix-icon has-suffix-btn"
          placeholder={placeholder}
          value={value}
          onChange={(e) => onChange(e.target.value)}
        />
        {value && (
          <button
            type="button"
            className="password-toggle-btn"
            aria-label="Clear search"
            onClick={() => onChange('')}
          >
            <X size={15} />
          </button>
        )}
      </div>
    </div>
  );
}
