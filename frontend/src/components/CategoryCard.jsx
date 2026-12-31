import { Link } from 'react-router-dom';
import { ArrowRight, Bike, Camera, Car } from 'lucide-react';
import { FALLBACK_IMAGES, OFFLINE_FALLBACK_IMAGE } from '../data/sampleData';

const ICON_MAP = {
  Cameras: Camera,
  Cars: Car,
  Bikes: Bike,
};

export default function CategoryCard({ category }) {
  const Icon = ICON_MAP[category.id] || Camera;
  const photoUrl = category.image || FALLBACK_IMAGES[category.id] || FALLBACK_IMAGES.Cameras;

  return (
    <Link
      to={`/equipment?category=${encodeURIComponent(category.id)}`}
      className={`category-tile category-tile--${category.id}`}
    >
      <img
        src={photoUrl}
        alt={category.title}
        className="category-tile-bg"
        loading="lazy"
        onError={(e) => {
          e.currentTarget.onerror = null;
          e.currentTarget.src = OFFLINE_FALLBACK_IMAGE;
        }}
      />
      <div className="category-tile-scrim" aria-hidden="true" />
      <div className="category-tile-content">
        <div>
          <div className={`category-tile-badge category-tile-badge--${category.id}`}>
            <Icon size={14} />
            <span>Category</span>
          </div>
          <h3 style={{ fontSize: '1.35rem', fontWeight: 700, marginBottom: 4 }}>{category.title}</h3>
          <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', maxWidth: 320 }}>
            {category.subtitle}
          </p>
        </div>
        <span className="category-tile-arrow" aria-hidden="true">
          <ArrowRight size={16} />
        </span>
      </div>
    </Link>
  );
}
