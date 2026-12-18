export default class HonorIntrigueTokenDocument extends foundry.documents.TokenDocument {
  /**
   * Single values are given a max so the token draws them as a bar: their field's max, such as composure's, or else
   * their configured token bar max, such as advantage's.
   * @inheritDoc
   */
  getBarAttribute(barName, options) {
    const data = super.getBarAttribute(barName, options);
    if (data?.type !== 'value') return data;

    const max = this.actor.system.getFieldForProperty(data.attribute)?.max ?? hi.CONFIG.tokenBarMax[data.attribute];
    if (Number.isFinite(max)) data.max = max;
    return data;
  }
}
