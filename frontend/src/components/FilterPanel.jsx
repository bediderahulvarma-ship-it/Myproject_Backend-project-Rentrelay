import SearchBar from './SearchBar';
import { CustomSelect } from './FormFields';

export default function FilterPanel({
  filters,
  brands = [],
  onFilterChange,
  onReset,
}) {
  const categoryOptions = [
    { value: 'all', label: 'All Categories' },
    { value: 'Cameras', label: 'Cameras' },
    { value: 'Cars', label: 'Cars' },
    { value: 'Bikes', label: 'Bikes' },
  ];

  const brandOptions = [
    { value: 'all', label: 'All Brands' },
    ...brands.map((brand) => ({ value: brand, label: brand })),
  ];

  const sortOptions = [
    { value: 'featured', label: 'Featured' },
    { value: 'price_asc', label: 'Price: Low to High' },
    { value: 'price_desc', label: 'Price: High to Low' },
    { value: 'name_asc', label: 'Name (A–Z)' },
  ];

  return (
    <div className="filter-bar">
      <div className="filter-grid">
        <SearchBar
          value={filters.search}
          onChange={(val) => onFilterChange('search', val)}
        />

        <div className="form-group" style={{ marginBottom: 0 }}>
          <label htmlFor="filter-category" className="form-label">
            Category
          </label>
          <CustomSelect
            id="filter-category"
            ariaLabel="Filter by category"
            value={filters.category}
            options={categoryOptions}
            onChange={(e) => onFilterChange('category', e.target.value)}
          />
        </div>

        <div className="form-group" style={{ marginBottom: 0 }}>
          <label htmlFor="filter-brand" className="form-label">
            Brand
          </label>
          <CustomSelect
            id="filter-brand"
            ariaLabel="Filter by brand"
            value={filters.brand}
            options={brandOptions}
            onChange={(e) => onFilterChange('brand', e.target.value)}
          />
        </div>

        <div className="form-group" style={{ marginBottom: 0 }}>
          <label htmlFor="filter-max-price" className="form-label">
            Max Price
          </label>
          <div className="input-with-toggle">
            <span className="input-affix-text" aria-hidden="true">
              Rs/d
            </span>
            <input
              id="filter-max-price"
              type="number"
              min="0"
              className="form-control has-prefix-affix"
              placeholder="2500"
              value={filters.maxPrice}
              onChange={(e) => onFilterChange('maxPrice', e.target.value)}
            />
          </div>
        </div>

        <div className="form-group" style={{ marginBottom: 0 }}>
          <label htmlFor="filter-sort" className="form-label">
            Sort By
          </label>
          <CustomSelect
            id="filter-sort"
            ariaLabel="Sort equipment"
            value={filters.sort}
            options={sortOptions}
            onChange={(e) => onFilterChange('sort', e.target.value)}
          />
        </div>

        <button type="button" className="btn btn-ghost btn-sm" onClick={onReset} style={{ height: 40 }}>
          Reset
        </button>
      </div>
    </div>
  );
}
