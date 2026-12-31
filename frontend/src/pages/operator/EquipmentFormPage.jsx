import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import useAuth from '../../hooks/useAuth';
import { equipmentApi } from '../../services/api';
import DashboardHeader from '../../components/DashboardHeader';
import FormInput from '../../components/FormInput';
import { FormSelect, FormTextarea } from '../../components/FormFields';
import Button from '../../components/Button';
import LoadingState from '../../components/LoadingState';

export default function EquipmentFormPage() {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const navigate = useNavigate();
  const { user } = useAuth();
  const inventoryBackPath = user?.role === 'admin' ? '/admin/equipment' : '/operator/equipment';

  const [form, setForm] = useState({
    name: '',
    category: 'Cameras',
    brand: '',
    model: '',
    pricePerDay: '',
    quantity: '1',
    condition: 'good',
    status: 'available',
    location: 'Local Rental Hub',
    imageUrl: '',
    description: '',
  });
  const [files, setFiles] = useState([]);
  const [loading, setLoading] = useState(isEdit);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!isEdit) return;
    equipmentApi
      .getById(id)
      .then((res) => {
        const eq = res.data?.equipment;
        if (eq) {
          setForm({
            name: eq.name || '',
            category: eq.category || 'Cameras',
            brand: eq.brand || '',
            model: eq.model || '',
            pricePerDay: String(eq.pricePerDay || ''),
            quantity: String(eq.quantity ?? 1),
            condition: eq.condition || 'good',
            status: eq.status || 'available',
            location: eq.location || 'Local Rental Hub',
            imageUrl: '',
            description: eq.description || '',
          });
        }
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [id, isEdit]);

  const handleChange = (field, value) => {
    setForm((prev) => ({ ...prev, [field]: value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const formData = new FormData();
      Object.entries(form).forEach(([key, val]) => {
        if (key === 'imageUrl' && !val.trim()) return;
        formData.append(key, val);
      });
      for (const file of files) {
        formData.append('images', file);
      }

      if (isEdit) {
        await equipmentApi.update(id, formData);
      } else {
        await equipmentApi.create(formData);
      }
      navigate(inventoryBackPath);
    } catch (err) {
      if (err.errors?.length) {
        setError(err.errors.map((item) => item.message).join(' '));
      } else {
        setError(err.message);
      }
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <LoadingState message="Loading equipment details..." />;

  return (
    <div style={{ maxWidth: 680 }}>
      <DashboardHeader
        title={isEdit ? 'Edit Equipment' : 'Add Equipment'}
        subtitle="Manage equipment specifications, daily rates, and product photography."
      />

      <div className="card card-body">
        {error && <div className="alert alert-error">{error}</div>}

        <form onSubmit={handleSubmit}>
          <FormInput
            id="eq-name"
            label="Equipment Name"
            placeholder="e.g. Canon EOS R6 Mark II"
            value={form.name}
            onChange={(e) => handleChange('name', e.target.value)}
            required
          />

          <div className="form-row">
            <FormSelect
              id="eq-category"
              label="Category"
              value={form.category}
              onChange={(e) => handleChange('category', e.target.value)}
              options={[
                { value: 'Cameras', label: 'Cameras' },
                { value: 'Cars', label: 'Cars' },
                { value: 'Bikes', label: 'Bikes' },
              ]}
            />
            <FormInput
              id="eq-brand"
              label="Brand"
              placeholder="e.g. Canon, Honda, Yamaha"
              value={form.brand}
              onChange={(e) => handleChange('brand', e.target.value)}
            />
            <FormInput
              id="eq-model"
              label="Model"
              placeholder="e.g. EOS R6 II"
              value={form.model}
              onChange={(e) => handleChange('model', e.target.value)}
            />
          </div>

          <div className="form-row">
            <FormInput
              id="eq-price"
              label="Daily Rental Price (₹)"
              type="number"
              min="1"
              value={form.pricePerDay}
              onChange={(e) => handleChange('pricePerDay', e.target.value)}
              required
            />
            <FormInput
              id="eq-qty"
              label="Quantity"
              type="number"
              min="0"
              value={form.quantity}
              onChange={(e) => handleChange('quantity', e.target.value)}
              required
            />
            <FormInput
              id="eq-location"
              label="Pickup Location"
              value={form.location}
              onChange={(e) => handleChange('location', e.target.value)}
            />
          </div>

          <div className="form-row">
            <FormSelect
              id="eq-condition"
              label="Condition"
              value={form.condition}
              onChange={(e) => handleChange('condition', e.target.value)}
              options={[
                { value: 'new', label: 'New' },
                { value: 'excellent', label: 'Excellent' },
                { value: 'good', label: 'Good' },
                { value: 'fair', label: 'Fair' },
                { value: 'maintenance', label: 'Maintenance' },
              ]}
            />
            <FormSelect
              id="eq-status"
              label="Availability Status"
              value={form.status}
              onChange={(e) => handleChange('status', e.target.value)}
              options={[
                { value: 'available', label: 'Available' },
                { value: 'unavailable', label: 'Unavailable' },
                { value: 'maintenance', label: 'Maintenance' },
              ]}
            />
          </div>

          <FormInput
            id="eq-img"
            label="Image URL (Optional)"
            placeholder="https://example.com/photo.jpg"
            value={form.imageUrl}
            onChange={(e) => handleChange('imageUrl', e.target.value)}
          />

          <div className="form-group">
            <label htmlFor="eq-files" className="form-label">
              Or Upload Equipment Photos (JPG, PNG, WEBP — max 5 files)
            </label>
            <input
              id="eq-files"
              type="file"
              className="form-control"
              multiple
              accept="image/png,image/jpeg,image/webp"
              onChange={(e) => setFiles(Array.from(e.target.files || []))}
            />
          </div>

          <FormTextarea
            id="eq-desc"
            label="Description"
            rows={4}
            value={form.description}
            onChange={(e) => handleChange('description', e.target.value)}
            required
          />

          <div style={{ display: 'flex', gap: 10 }}>
            <Button type="submit" variant="primary" loading={submitting}>
              {isEdit ? 'Save Changes' : 'Create Equipment'}
            </Button>
            <Button variant="outline" onClick={() => navigate(inventoryBackPath)}>
              Cancel
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
