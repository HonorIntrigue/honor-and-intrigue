import { FormulaField } from '../fields/_module.mjs';
import EquipmentModel from './equipment.mjs';

export default class ArmorModel extends EquipmentModel {
  /** @inheritDoc */
  static DEFAULT_ICON = 'icons/svg/ice-shield.svg';

  /** @inheritDoc */
  static get metadata() {
    return { ...super.metadata, type: 'armor' };
  }

  /** @inheritDoc */
  static defineSchema() {
    const schema = super.defineSchema();

    schema.protection = new FormulaField({ initialDice: { dieSize: 6, numDice: 1 } });

    return schema;
  }
}
