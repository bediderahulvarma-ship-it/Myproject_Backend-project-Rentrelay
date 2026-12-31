import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Bike, CalendarCheck, Camera, Car, Search, Sparkles } from 'lucide-react';
import { CATEGORIES, FALLBACK_IMAGES } from '../data/sampleData';
import { equipmentApi, resolveImageUrl } from '../services/api';
import useScrollReveal from '../hooks/useScrollReveal';
import CategoryCard from '../components/CategoryCard';
import EquipmentCard from '../components/EquipmentCard';
import Button from '../components/Button';
import LoadingState from '../components/LoadingState';
import ErrorState from '../components/ErrorState';
import EmptyState from '../components/EmptyState';
import { formatCurrency } from '../utils/formatters';

export default function HomePage() {
  const [heroSearch, setHeroSearch] = useState('');
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const navigate = useNavigate();

  const catReveal = useScrollReveal(0);
  const featuredReveal = useScrollReveal(60);
  const stepsReveal = useScrollReveal(80);

  const loadEquipment = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await equipmentApi.list({ status: 'available', limit: 6 });
      setItems(res.data?.equipment || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadEquipment();
  }, [loadEquipment]);

  const featuredItems = items.slice(0, 3);
  const popularItems = items.slice(3, 6);
  const spotlight = featuredItems[0];
  const showcaseImage = spotlight?.images?.[0]
    ? resolveImageUrl(spotlight.images[0])
    : FALLBACK_IMAGES.Cameras;

  const handleHeroSearch = (e) => {
    e.preventDefault();
    const query = heroSearch.trim();
    navigate(query ? `/equipment?search=${encodeURIComponent(query)}` : '/equipment');
  };

  return (
    <div>
      {/* Hero Section */}
      <section className="hero">
        <div className="hero-glow" aria-hidden="true" />
        <div className="container hero-grid">
          <div>
            <span className="hero-eyebrow">
              <Sparkles size={13} />
              <span>Local Rental Showroom</span>
            </span>
            <h1 className="hero-title">
              Rent Studio Cameras, Cars &amp; Bikes Near You.
            </h1>
            <p className="hero-text">
              Transparent daily rates, verified pickup hubs, and instant date-overlap checks—so the
              gear you book is ready the moment you arrive.
            </p>

            <form className="hero-search-form" onSubmit={handleHeroSearch}>
              <Search size={17} className="hero-search-icon" aria-hidden="true" />
              <input
                type="text"
                className="hero-search-input"
                placeholder="Search Canon EOS R6, Honda City, Himalayan 450..."
                value={heroSearch}
                onChange={(e) => setHeroSearch(e.target.value)}
                aria-label="Search rental equipment"
              />
              <Button type="submit" variant="primary">
                Search
              </Button>
            </form>

            <div className="hero-quick-chips" aria-label="Quick category shortcuts">
              <Link to="/equipment?category=Cameras" className="quick-chip quick-chip--Cameras">
                <Camera size={14} />
                <span>Cameras</span>
              </Link>
              <Link to="/equipment?category=Cars" className="quick-chip quick-chip--Cars">
                <Car size={14} />
                <span>Cars</span>
              </Link>
              <Link to="/equipment?category=Bikes" className="quick-chip quick-chip--Bikes">
                <Bike size={14} />
                <span>Bikes</span>
              </Link>
            </div>

            <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
              <Link to="/equipment" className="btn btn-primary btn-lg">
                <span>Explore Equipment</span>
                <ArrowRight size={16} />
              </Link>
              <Link to="/register" className="btn btn-outline btn-lg">
                Create Free Account
              </Link>
            </div>
          </div>

          {/* Right Visual Availability Showcase */}
          <div className="hero-showcase">
            <div className="hero-showcase-media">
              <img
                src={showcaseImage}
                alt={spotlight ? spotlight.name : 'Studio camera equipment showcase'}
              />
              <div className="hero-showcase-overlay">
                <span
                  style={{
                    fontSize: '0.72rem',
                    fontWeight: 600,
                    color: 'var(--accent)',
                    textTransform: 'uppercase',
                    letterSpacing: '0.08em',
                    marginBottom: 4,
                  }}
                >
                  {spotlight ? `${spotlight.category} • Ready to Book` : 'Live Date Availability'}
                </span>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 12 }}>
                  <strong style={{ fontSize: '1.08rem', color: 'var(--text-primary)' }}>
                    {spotlight ? spotlight.name : 'Verified Gear & Vehicles'}
                  </strong>
                  {spotlight && (
                    <span className="price-mono" style={{ fontSize: '0.95rem', color: 'var(--accent)' }}>
                      {formatCurrency(spotlight.pricePerDay)}/day
                    </span>
                  )}
                </div>
              </div>
            </div>

            <div className="hero-showcase-body">
              <div className="hero-slot-row">
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8, color: 'var(--text-secondary)' }}>
                  <CalendarCheck size={15} color="var(--accent)" />
                  <span>Dates locked at confirmation</span>
                </span>
                <span className="badge badge-green">
                  <span className="badge-dot" aria-hidden="true" />
                  <span>Live</span>
                </span>
              </div>
              <div className="hero-slot-row">
                <span style={{ color: 'var(--text-secondary)' }}>Optional Camera Lens Add-Ons</span>
                <span className="font-mono" style={{ color: 'var(--text-primary)', fontSize: '0.8rem' }}>
                  RF • FE • Z-Mount
                </span>
              </div>
              <div className="hero-slot-row">
                <span style={{ color: 'var(--text-secondary)' }}>Pickup &amp; Return Inspection</span>
                <span className="font-mono" style={{ color: 'var(--accent)', fontSize: '0.8rem' }}>
                  Documented
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Browse by Category (Varied Bento Layout) */}
      <section id="categories" className="section">
        <div ref={catReveal.ref} className={`container ${catReveal.className}`} style={catReveal.style}>
          <div className="section-header">
            <div>
              <h2 className="section-title">Browse by Category</h2>
              <p className="section-subtitle">
                Curated cameras with compatible lenses, self-drive cars, and touring motorcycles
              </p>
            </div>
            <Link to="/equipment" className="link-animated">
              <span>View Full Catalog</span>
              <ArrowRight size={15} />
            </Link>
          </div>
          <div className="category-bento">
            {CATEGORIES.map((cat) => (
              <CategoryCard key={cat.id} category={cat} />
            ))}
          </div>
        </div>
      </section>

      {/* Live Featured Equipment */}
      <section className="section section-muted">
        <div
          ref={featuredReveal.ref}
          className={`container ${featuredReveal.className}`}
          style={featuredReveal.style}
        >
          <div className="section-header">
            <div>
              <h2 className="section-title">Available Equipment</h2>
              <p className="section-subtitle">Ready for pickup across local rental hubs</p>
            </div>
            <Link to="/equipment" className="btn btn-outline btn-sm">
              See All Listings
            </Link>
          </div>

          {loading ? (
            <LoadingState message="Loading available equipment..." count={3} />
          ) : error ? (
            <ErrorState message={error} onRetry={loadEquipment} />
          ) : featuredItems.length === 0 ? (
            <EmptyState
              title="No equipment listed yet"
              message="The showroom catalog has no active listings yet. Check back soon or sign in to manage inventory."
              action={
                <Link to="/equipment" className="btn btn-primary btn-sm">
                  Open Catalog
                </Link>
              }
            />
          ) : (
            <div className="grid-3">
              {featuredItems.map((item) => (
                <EquipmentCard key={item._id} equipment={item} />
              ))}
            </div>
          )}
        </div>
      </section>

      {popularItems.length > 0 && (
        <section className="section">
          <div className="container">
            <div className="section-header">
              <div>
                <h2 className="section-title">More Ready to Rent</h2>
                <p className="section-subtitle">Explore additional vehicles and production kits</p>
              </div>
            </div>
            <div className="grid-3">
              {popularItems.map((item) => (
                <EquipmentCard key={item._id} equipment={item} />
              ))}
            </div>
          </div>
        </section>
      )}

      {/* How RentRelay Works & CTA */}
      <section className="section section-muted">
        <div
          ref={stepsReveal.ref}
          className={`container ${stepsReveal.className}`}
          style={stepsReveal.style}
        >
          <div className="section-header">
            <div>
              <h2 className="section-title">How RentRelay Works</h2>
              <p className="section-subtitle">Three straightforward steps from discovery to return</p>
            </div>
          </div>

          <div className="steps-grid">
            <div className="step-card step-card--lead">
              <span className="step-index">01 / DISCOVER &amp; MATCH</span>
              <h3 className="equipment-title">Book With Confidence</h3>
              <p className="equipment-desc">
                Filter by category, brand, and daily budget in ₹. When renting a camera, pair
                compatible lenses and audio or stabilization gear right on the item page.
              </p>
            </div>
            <div className="step-card">
              <span className="step-index">02 / LOCK DATES</span>
              <h3 className="equipment-title">Transparent Daily Pricing</h3>
              <p className="equipment-desc">
                Check real-time availability for your dates. Your rental total is locked accurately
                before pickup—no hidden surprises.
              </p>
            </div>
            <div className="step-card">
              <span className="step-index">03 / PICKUP &amp; RETURN</span>
              <h3 className="equipment-title">Verified Condition Log</h3>
              <p className="equipment-desc">
                Every pickup and return includes a structured condition check so both renter and
                hub share complete clarity.
              </p>
            </div>
          </div>

          <div className="cta-banner">
            <div>
              <h2 style={{ fontSize: '1.55rem', marginBottom: 6 }}>
                Ready for your next shoot or road trip?
              </h2>
              <p style={{ color: 'var(--text-secondary)' }}>
                Browse available Cameras, Cars, and Bikes or create an account to reserve dates.
              </p>
            </div>
            <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
              <Link to="/equipment" className="btn btn-primary btn-lg">
                Browse Catalog
              </Link>
              <Link to="/register" className="btn btn-outline btn-lg">
                Register Now
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
