const Equipment = require('../models/Equipment');

const VALID_CONDITIONS = ['new', 'excellent', 'good', 'fair', 'maintenance'];
const VALID_STATUSES = ['available', 'unavailable', 'maintenance'];

function isValidImageUrl(url) {
  if (typeof url !== 'string' || !url.trim()) {
    return false;
  }
  const trimmed = url.trim();
  return (
    trimmed.startsWith('http://') ||
    trimmed.startsWith('https://') ||
    trimmed.startsWith('/uploads/')
  );
}

function validateCreateEquipment(body) {
  const errors = [];
  const {
    name,
    category,
    brand,
    model,
    description,
    pricePerDay,
    lateFeePerDay,
    quantity,
    condition,
    status,
    imageUrl,
  } = body;

  if (!name || typeof name !== 'string' || name.trim().length < 2) {
    errors.push({ field: 'name', message: 'Equipment name must be at least 2 characters.' });
  }

  if (!category || typeof category !== 'string' || !Equipment.EQUIPMENT_CATEGORIES.includes(category.trim())) {
    errors.push({
      field: 'category',
      message: `Category must be one of: ${Equipment.EQUIPMENT_CATEGORIES.join(', ')}.`,
    });
  }

  if (brand !== undefined && typeof brand !== 'string') {
    errors.push({ field: 'brand', message: 'Brand must be a text string.' });
  }

  if (model !== undefined && typeof model !== 'string') {
    errors.push({ field: 'model', message: 'Model must be a text string.' });
  }

  if (!description || typeof description !== 'string' || description.trim().length < 10) {
    errors.push({
      field: 'description',
      message: 'Description must be at least 10 characters.',
    });
  }

  const parsedPrice = Number(pricePerDay);
  if (Number.isNaN(parsedPrice) || parsedPrice < 1) {
    errors.push({ field: 'pricePerDay', message: 'Price per day must be at least 1.' });
  }

  if (lateFeePerDay !== undefined && lateFeePerDay !== '') {
    const parsedLate = Number(lateFeePerDay);
    if (Number.isNaN(parsedLate) || parsedLate < 0) {
      errors.push({ field: 'lateFeePerDay', message: 'Late fee per day must be 0 or greater.' });
    }
  }

  if (quantity !== undefined && quantity !== '') {
    const parsedQty = Number(quantity);
    if (!Number.isInteger(parsedQty) || parsedQty < 0) {
      errors.push({ field: 'quantity', message: 'Quantity must be a non-negative integer.' });
    }
  }

  if (condition !== undefined && !VALID_CONDITIONS.includes(condition)) {
    errors.push({ field: 'condition', message: 'Invalid condition value.' });
  }

  if (status !== undefined && !VALID_STATUSES.includes(status)) {
    errors.push({ field: 'status', message: 'Invalid equipment status value.' });
  }

  if (imageUrl !== undefined && imageUrl !== '' && !isValidImageUrl(imageUrl)) {
    errors.push({
      field: 'imageUrl',
      message: 'Image URL must start with http://, https://, or /uploads/.',
    });
  }

  return errors;
}

function validateUpdateEquipment(body) {
  const errors = [];
  const {
    name,
    category,
    brand,
    model,
    description,
    pricePerDay,
    lateFeePerDay,
    quantity,
    condition,
    status,
    imageUrl,
  } = body;

  if (name !== undefined && (typeof name !== 'string' || name.trim().length < 2)) {
    errors.push({ field: 'name', message: 'Equipment name must be at least 2 characters.' });
  }

  if (
    category !== undefined &&
    (typeof category !== 'string' || !Equipment.EQUIPMENT_CATEGORIES.includes(category.trim()))
  ) {
    errors.push({
      field: 'category',
      message: `Category must be one of: ${Equipment.EQUIPMENT_CATEGORIES.join(', ')}.`,
    });
  }

  if (brand !== undefined && typeof brand !== 'string') {
    errors.push({ field: 'brand', message: 'Brand must be a text string.' });
  }

  if (model !== undefined && typeof model !== 'string') {
    errors.push({ field: 'model', message: 'Model must be a text string.' });
  }

  if (
    description !== undefined &&
    (typeof description !== 'string' || description.trim().length < 10)
  ) {
    errors.push({
      field: 'description',
      message: 'Description must be at least 10 characters.',
    });
  }

  if (pricePerDay !== undefined) {
    const parsedPrice = Number(pricePerDay);
    if (Number.isNaN(parsedPrice) || parsedPrice < 1) {
      errors.push({ field: 'pricePerDay', message: 'Price per day must be at least 1.' });
    }
  }

  if (lateFeePerDay !== undefined && lateFeePerDay !== '') {
    const parsedLateFee = Number(lateFeePerDay);
    if (Number.isNaN(parsedLateFee) || parsedLateFee < 0) {
      errors.push({ field: 'lateFeePerDay', message: 'Late fee per day must be 0 or more.' });
    }
  }

  if (quantity !== undefined) {
    const parsedQty = Number(quantity);
    if (!Number.isInteger(parsedQty) || parsedQty < 0) {
      errors.push({ field: 'quantity', message: 'Quantity must be a non-negative integer.' });
    }
  }

  if (condition !== undefined && !VALID_CONDITIONS.includes(condition)) {
    errors.push({ field: 'condition', message: 'Invalid condition value.' });
  }

  if (status !== undefined && !VALID_STATUSES.includes(status)) {
    errors.push({ field: 'status', message: 'Invalid equipment status value.' });
  }

  if (imageUrl !== undefined && imageUrl !== '' && !isValidImageUrl(imageUrl)) {
    errors.push({
      field: 'imageUrl',
      message: 'Image URL must start with http://, https://, or /uploads/.',
    });
  }

  return errors;
}

module.exports = {
  validateCreateEquipment,
  validateUpdateEquipment,
};
