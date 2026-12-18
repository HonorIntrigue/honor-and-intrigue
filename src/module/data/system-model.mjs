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

    /**
     * Property paths of stored values whose effects count toward a derived value, keyed by the derived value's path.
     * @type {Record<string, string[]>}
     */
    get derivedInputs() {
      return {};
    }

    /**
     * Get the stored value of a property, before any effects apply. A derived value has no stored field, so its stored
     * value is computed from the stored values it derives from.
     * @param {string} path Property path, relative to the document.
     * @returns {*}
     */
    storedValue(path) {
      return foundry.utils.getProperty(this.parent._source, path);
    }
  };
}

export default HonorIntrigueSystemMixin(foundry.abstract.TypeDataModel);
