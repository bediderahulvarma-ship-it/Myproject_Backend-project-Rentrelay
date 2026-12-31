import { Link } from 'react-router-dom';
import { ArrowUpRight, MapPin } from 'lucide-react';
import StatusBadge from './StatusBadge';
import { FALLBACK_IMAGES, OFFLINE_FALLBACK_IMAGE } from '../data/sampleData';
import { resolveImageUrl } from '../services/api';
import { formatCurrency } from '../utils/formatters';

export default function EquipmentCard({ equipment }) {
  const categoryFallback = FALLBACK_IMAGES[equipment.category] || FALLBACK_IMAGES.Cameras;
  const rawImg = equipment.images?.[0];
  const primaryImg = rawImg ? resolveImageUrl(rawImg) : categoryFallback;

  return (
    <article className="equipment-card">
      <Link to={`/equipment/${equipment._id}`} className="equipment-img-wrap" aria-label={equipment.name}>
        <img
          src={primaryImg}
          alt={equipment.name}
          loading="lazy"
          onError={(e) => {
            const img = e.currentTarget;
            if (img.dataset.fallbackStep === '1') {
              img.onerror = null;
              img.src = OFFLINE_FALLBACK_IMAGE;
              return;
            }
            img.dataset.fallbackStep = '1';
            img.src = img.src === categoryFallback ? OFFLINE_FALLBACK_IMAGE : categoryFallback;
          }}
        />
        <span className="equipment-card-cta-chip" aria-hidden="true">
          <span>View details</span>
          <ArrowUpRight size={13} />
        </span>
      </Link>

      <div className="equipment-card-body">
        <div className="equipment-meta-row">
          <span className={`equipment-category-tag equipment-category-tag--${equipment.category}`}>
            {equipment.category}
          </span>
          <StatusBadge status={equipment.status} />
        </div>

        <div>
          <h3 className="equipment-title">{equipment.name}</h3>
          {(equipment.brand || equipment.model) && (
            <div className="equipment-brand-line">
              {equipment.brand} {equipment.model}
            </div>
          )}
        </div>

        <p className="equipment-desc">
          {equipment.description?.slice(0, 92)}
          {equipment.description?.length > 92 ? '...' : ''}
        </p>

        <div className="equipment-location">
          <MapPin size={14} />
          <span>{equipment.location || 'Local Rental Hub'}</span>
        </div>

        <div className="equipment-card-footer">
          <div>
            <span className="price-mono" style={{ fontSize: '1.05rem' }}>
              {formatCurrency(equipment.pricePerDay)}
            </span>
            <span className="price-unit"> / day</span>
          </div>
          <Link to={`/equipment/${equipment._id}`} className="btn btn-outline btn-sm">
            View Details
          </Link>
        </div>
      </div>
    </article>
  );
}
