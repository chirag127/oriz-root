import Ajv2020 from 'ajv/dist/2020.js';
import addFormats from 'ajv-formats';
import cardSchema from './schema/card.schema.json' with { type: 'json' };
import { ATTRIBUTE_KEYS } from './derive-compare.ts';
import type { CardRecord } from './types.ts';

const ajv = new Ajv2020({ allErrors: true, strict: false });
addFormats(ajv);

const validateSchema = ajv.compile<CardRecord>(cardSchema);

export interface ValidationResult {
  valid: boolean;
  errors: string[];
}

export function validateCardRecord(record: unknown): ValidationResult {
  const valid = validateSchema(record);
  const errors: string[] = [];

  if (!valid && validateSchema.errors) {
    for (const err of validateSchema.errors) {
      errors.push(`${err.instancePath || '/'} ${err.message ?? 'invalid'}`);
    }
  }

  if (
    record &&
    typeof record === 'object' &&
    'compare' in record &&
    record.compare &&
    typeof record.compare === 'object'
  ) {
    const compareObj = record.compare as Record<string, unknown>;
    const missing = ATTRIBUTE_KEYS.filter(k => !(k in compareObj));
    if (missing.length > 0) {
      errors.push(`/compare missing ${missing.length} required attribute key(s): ${missing.slice(0, 5).join(', ')}`);
    }
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}
