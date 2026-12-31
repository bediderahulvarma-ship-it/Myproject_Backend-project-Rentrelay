import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { equipmentApi } from '../services/api';
import EquipmentCard from '../components/EquipmentCard';
import FilterPanel from '../components/FilterPanel';
import EmptyState from '../components/EmptyState';
import LoadingState from '../components/LoadingState';
import ErrorState from '../components/ErrorState';
import Button from '../components/Button';

export default function EquipmentListPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialCategory = searchParams.get('category') || 'all';
  const initialSearch = searchParams.get('search') || '';

  const [filters, setFilters] = useState({
    search: initialSearch,
    category: initialCategory,
    brand: 'all',
    maxPrice: '',
    sort: 'newest',
    page: 1,
  });

  const [equipment, setEquipment] = useState([]);
  const [knownBrands, setKnownBrands] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, totalItems: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Keep filters synced when navigating via Footer/Home category or search links
  useEffect(() => {
    const paramCat = searchParams.get('category') || 'all';
    const paramSearch = searchParams.get('search') || '';
    setFilters((prev) => {
      if (prev.category === paramCat && prev.search === paramSearch) return prev;
      return { ...prev, category: paramCat, search: paramSearch, page: 1 };
    });
  }, [searchParams]);

  const fetchEquipment = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await equipmentApi.list({
        search: filters.search.trim(),
        category: filters.category,
        brand: filters.brand,
        maxPrice: filters.maxPrice,
        sort: filters.sort === 'featured' ? 'newest' : filters.sort,
        page: filters.page,
        limit: 9,
      });
      const fetched = res.data?.equipment || [];
      setEquipment(fetched);
      if (Array.isArray(res.data?.brands) && res.data.brands.length > 0) {
        setKnownBrands(res.data.brands);
      } else {
        setKnownBrands((prev) => {
          const merged = new Set(prev);
          for (const item of fetched) {
            if (item.brand) merged.add(item.brand);
          }
          return Array.from(merged).sort();
        });
      }
      setPagination(res.data?.pagination || { page: 1, totalPages: 1, totalItems: 0 });
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    fetchEquipment();
  }, [fetchEquipment]);

  const brands = useMemo(() => knownBrands, [knownBrands]);

  const handleFilterChange = (field, value) => {
    setFilters((prev) => ({ ...prev, [field]: value, page: 1 }));
  };

  const resetFilters = () => {
    setSearchParams({});
    setFilters({
      search: '',
      category: 'all',
      brand: 'all',
      maxPrice: '',
      sort: 'newest',
      page: 1,
    });
  };

  const itemCountLabel =
    pagination.totalItems === 1 ? '1 item available' : `${pagination.totalItems} items available`;

  return (
    <section className="section">
      <div className="container">
        <div className="section-header">
          <div>
            <h1 className="page-title">Explore Rental Equipment</h1>
            <p className="page-subtitle font-mono" style={{ fontSize: '0.86rem' }}>
              {itemCountLabel}
            </p>
          </div>
        </div>

        <FilterPanel
          filters={filters}
          brands={brands}
          onFilterChange={handleFilterChange}
          onReset={resetFilters}
        />

        {loading ? (
          <LoadingState message="Loading equipment catalog..." count={6} />
        ) : error ? (
          <ErrorState message={error} onRetry={fetchEquipment} />
        ) : equipment.length === 0 ? (
          <EmptyState
            title="No matching equipment found"
            message="Try adjusting your search keywords, category, brand, or maximum daily rate."
            action={
              <Button variant="primary" onClick={resetFilters}>
                Clear Filters
              </Button>
            }
          />
        ) : (
          <>
            <div className="grid-cards">
              {equipment.map((item) => (
                <EquipmentCard key={item._id} equipment={item} />
              ))}
            </div>

            {pagination.totalPages > 1 && (
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'center',
                  alignItems: 'center',
                  gap: 12,
                  marginTop: 32,
                }}
              >
                <Button
                  variant="outline"
                  size="sm"
                  disabled={pagination.page <= 1}
                  onClick={() => setFilters((p) => ({ ...p, page: p.page - 1 }))}
                >
                  Previous
                </Button>
                <span className="font-mono" style={{ fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
                  Page {pagination.page} of {pagination.totalPages}
                </span>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={pagination.page >= pagination.totalPages}
                  onClick={() => setFilters((p) => ({ ...p, page: p.page + 1 }))}
                >
                  Next
                </Button>
              </div>
            )}
          </>
        )}
      </div>
    </section>
  );
}
