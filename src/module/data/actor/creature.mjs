import BaseActorModel from './base.mjs';

export default class CreatureModel extends BaseActorModel {
  /** @inheritDoc */
  static get metadata() {
    return {
      ...super.metadata,
      type: 'creature',
    };
  }

  /** @inheritDoc */
  static defineSchema() {
    const schema = super.defineSchema();

    // Creature Might is not subject to the standard quality cap
    schema.qualities.fields.might.max = undefined;

    return schema;
  }

  /** @inheritDoc */
  get defaultMightDamage() {
    return false;
  }

  /** @inheritDoc */
  get isLifebloodMightDerived() {
    return false;
  }

  /** @inheritDoc */
  getInitiativeFormula() {
    return '1d6 + @qualities.daring';
  }
}
