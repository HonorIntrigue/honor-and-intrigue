import { valueFromFormulaField, valueToFormulaField } from '../../utils/dataUtils.mjs';

/**
 * A dice formula of the form `{numDice}d{dieSize}{+/-flatModifier}`.
 * Accepts a formula string (or an object with a `value` formula string) as input,
 * and exposes a derived `value` formula string once initialized.
 */
export default class FormulaField extends foundry.data.fields.SchemaField {
  /**
   * @param {{ initialDice?: { dieSize?: number, numDice?: number } } & DataFieldOptions} [options]
   * @param {DataFieldContext} [context]
   */
  constructor({ initialDice = {}, ...options } = {}, context = {}) {
    const fields = foundry.data.fields;

    super(
      {
        dieSize: new fields.NumberField({
          choices: hi.CONFIG.damageDiceValues,
          initial: initialDice.dieSize ?? null,
          integer: true,
          nullable: true,
        }),
        flatModifier: new fields.NumberField({ initial: 0, integer: true, nullable: false }),
        numDice: new fields.NumberField({ initial: initialDice.numDice ?? null, integer: true, min: 1 }),
      },
      options,
      context,
    );
  }

  /** @inheritDoc */
  _cast(value) {
    if (typeof value === 'string') return valueToFormulaField(value);
    if (foundry.utils.getType(value) === 'Object' && typeof value.value === 'string') {
      const { value: formula, ...rest } = value;
      return formula.trim() ? { ...rest, ...valueToFormulaField(formula) } : rest;
    }

    return super._cast(value);
  }

  /** @inheritDoc */
  _validateModel(data, options) {
    super._validateModel(data, options);

    if (data && (data.dieSize === null) !== (data.numDice === null)) {
      throw new Error('dieSize and numDice must both be set or both be null');
    }
  }

  /** @inheritDoc */
  initialize(value, model, options) {
    const data = super.initialize(value, model, options);

    if (data) {
      Object.defineProperty(data, 'value', {
        enumerable: true,
        get() {
          return valueFromFormulaField(this);
        },
      });
    }

    return data;
  }
}
