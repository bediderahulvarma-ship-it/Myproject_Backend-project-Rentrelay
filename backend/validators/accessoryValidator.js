const Accessory = require('../models/Accessory');

function validateCreateAccessory(body) {
  const errors = [];
  const {
    name,
    type,
    brand,
    model,
    description,
    pricePerDay,
    compatibleBrands,
    compatibleModels,
    compatibilityLabel,
    status,
  } = body;

  if (!name || typeof name !== 'string' || name.trim().length < 2) {
    errors.push({ field: 'name', message: 'Accessory name must be at least 2 characters.' });
  }

  if (type !== undefined && !Accessory.ACCESSORY_TYPES.includes(type)) {
    errors.push({
      field: 'type',
      message: `Type must be one of: ${Accessory.ACCESSORY_TYPES.join(', ')}.`,
    });
  }

  if (brand !== undefined && typeof brand !== 'string') {
    errors.push({ field: 'brand', message: 'Brand must be a text string.' });
  }

  if (model !== undefined && typeof model !== 'string') {
    errors.push({ field: 'model', message: 'Model must be a text string.' });
  }

  if (!description || typeof description !== 'string' || description.trim().length < 10) {
    errors.push({ field: 'description', message: 'Description must be at least 10 characters.' });
  }

  const parsedPrice = Number(pricePerDay);
  if (Number.isNaN(parsedPrice) || parsedPrice < 0) {
    errors.push({ field: 'pricePerDay', message: 'Price per day must be 0 or greater.' });
  }

  if (compatibleBrands !== undefined && !Array.isArray(compatibleBrands)) {
    errors.push({ field: 'compatibleBrands', message: 'compatibleBrands must be an array.' });
  }

  if (compatibleModels !== undefined && !Array.isArray(compatibleModels)) {
    errors.push({ field: 'compatibleModels', message: 'compatibleModels must be an array.' });
  }

  if (compatibilityLabel !== undefined && typeof compatibilityLabel !== 'string') {
    errors.push({ field: 'compatibilityLabel', message: 'compatibilityLabel must be a string.' });
  }

  if (status !== undefined && !Accessory.ACCESSORY_STATUSES.includes(status)) {
    errors.push({ field: 'status', message: 'Invalid accessory status.' });
  }

  return errors;
}

function validateUpdateAccessory(body) {
  const errors = [];
  const { name, type, description, pricePerDay, compatibleBrands, compatibleModels, status } = body;

  if (name !== undefined && (typeof name !== 'string' || name.trim().length < 2)) {
    errors.push({ field: 'name', message: 'Accessory name must be at least 2 characters.' });
  }

  if (type !== undefined && !Accessory.ACCESSORY_TYPES.includes(type)) {
    errors.push({ field: 'type', message: 'Invalid accessory type.' });
  }

  if (description !== undefined && (typeof description !== 'string' || description.trim().length < 10)) {
    errors.push({ field: 'description', message: 'Description must be at least 10 characters.' });
  }

  if (pricePerDay !== undefined) {
    const parsedPrice = Number(pricePerDay);
    if (Number.isNaN(parsedPrice) || parsedPrice < 0) {
      errors.push({ field: 'pricePerDay', message: 'Price per day must be 0 or greater.' });
    }
  }

  if (compatibleBrands !== undefined && !Array.isArray(compatibleBrands)) {
    errors.push({ field: 'compatibleBrands', message: 'compatibleBrands must be an array.' });
  }

  if (compatibleModels !== undefined && !Array.isArray(compatibleModels)) {
    errors.push({ field: 'compatibleModels', message: 'compatibleModels must be an array.' });
  }

  if (status !== undefined && !Accessory.ACCESSORY_STATUSES.includes(status)) {
    errors.push({ field: 'status', message: 'Invalid accessory status.' });
  }

  return errors;
}

module.exports = {
  validateCreateAccessory,
  validateUpdateAccessory,
};
