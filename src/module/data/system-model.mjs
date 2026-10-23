/**
 * Applies the system's shared model behaviour to a core data model class.
 * @param {typeof foundry.abstract.TypeDataModel} Base The core model to extend.
 */
export function HonorIntrigueSystemMixin(Base) {
  return class HonorIntrigueSystemModel extends Base {
    /**
     * Document metadata.
     */
    static get metadata() {
      return {};
    }
  };
}

export default HonorIntrigueSystemMixin(foundry.abstract.TypeDataModel);
