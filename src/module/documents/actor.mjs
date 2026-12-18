export default class HonorIntrigueActor extends foundry.documents.Actor {
  /**
   * Keys of the actor's resources whose value may not exceed their prepared max. Static, since data preparation runs
   * during construction, before instance private methods are installed.
   * @param {BaseActorModel} system The actor's system data.
   * @returns {string[]}
   */
  static #cappedResources(system) {
    const keys = [];
    if (system.hasArcanePower) keys.push('arcanePower');
    if (system.lifeblood) keys.push('lifeblood');
    return keys;
  }

  /** @inheritDoc */
  static async createDialog(data = {}, createOptions = {}, dialogOptions = {}) {
    return super.createDialog(data, createOptions, {
      types: ['hero', 'pawn', 'retainer', 'villain', 'creature', 'ship'],
      ...dialogOptions,
    });
  }

  /** @inheritDoc */
  static migrateData(data) {
    return super.migrateData(data);
  }

  /**
   * Get an active GM or a player who can update this actor.
   */
  get legalUpdater() {
    const { activeGM } = game.users;
    if (activeGM) return activeGM;

    const activeUsers = game.users.filter((u) => u.active);
    const playerOwner = activeUsers.find((u) => u.character?.id === this.id);
    if (playerOwner) return playerOwner;

    const firstUpdater = game.users
      .filter((u) => this.canUserModify(u, 'update'))
      .sort((a, b) => (a.id > b.id ? 1 : -1))
      .shift();
    return firstUpdater ?? null;
  }

  /**
   * Lower stored resource values above their prepared max, which embedded documents such as effects and careers may
   * have lowered. Only the user who changed them saves the result.
   * @param {string} userId The ID of the user who changed the embedded documents.
   */
  #saveCappedResources(userId) {
    if (userId !== game.user.id) return;
    const update = {};
    for (const key of HonorIntrigueActor.#cappedResources(this.system)) {
      const { max } = this.system[key];
      if (this._source.system[key].value > max) update[`system.${key}.value`] = max;
    }
    if (!foundry.utils.isEmpty(update)) this.update(update);
  }

  /** @inheritDoc */
  _onCreateDescendantDocuments(parent, collection, documents, data, options, userId) {
    super._onCreateDescendantDocuments(parent, collection, documents, data, options, userId);
    this.#saveCappedResources(userId);
  }

  /** @inheritDoc */
  _onDeleteDescendantDocuments(parent, collection, documents, ids, options, userId) {
    super._onDeleteDescendantDocuments(parent, collection, documents, ids, options, userId);
    this.#saveCappedResources(userId);
  }

  /** @inheritDoc */
  _onEmbeddedDocumentChange() {
    super._onEmbeddedDocumentChange();

    this.system.party?.parent.sheet?.render();
  }

  /** @inheritDoc */
  _onUpdateDescendantDocuments(parent, collection, documents, changes, options, userId) {
    super._onUpdateDescendantDocuments(parent, collection, documents, changes, options, userId);
    this.#saveCappedResources(userId);
  }

  /** @inheritDoc */
  getRollData() {
    const rollData = {
      ...super.getRollData(),
      flags: this.flags,
      name: this.name,
    };

    if (this.system.modifyRollData instanceof Function) {
      this.system.modifyRollData(rollData);
    }

    return rollData;
  }

  /**
   * Single values shown as token bars are reported as bars by the token HUD, but are stored directly rather than under
   * a value key, so they are updated as values, clamped to their field's bounds.
   * @inheritDoc
   */
  async modifyTokenAttribute(attribute, value, isDelta = false, isBar = true) {
    const current = foundry.utils.getProperty(this.system, attribute);
    if (!isBar || !Number.isNumeric(current)) return super.modifyTokenAttribute(attribute, value, isDelta, isBar);

    const { max = Infinity, min = -Infinity } = this.system.getFieldForProperty(attribute) ?? {};
    const update = Math.clamp(isDelta ? current + value : value, min, max);
    return super.modifyTokenAttribute(attribute, update, false, false);
  }

  /** @inheritDoc */
  prepareData() {
    super.prepareData();

    // Until a lowered max is saved to the stored value, display the value within it
    for (const key of HonorIntrigueActor.#cappedResources(this.system)) {
      const resource = this.system[key];
      resource.value = Math.min(resource.value, resource.max);
    }
  }

  /**
   * Rolls a characteristic for this actor.
   * @param {String} characteristic
   * @param {Object} [options] Options passed through to the roll.
   */
  async rollCharacteristic(characteristic, options) {
    return this.system.rollCharacteristic(characteristic, options);
  }

  /** @inheritDoc */
  async toggleStatusEffect(statusId, { active, overlay = false } = {}) {
    if (statusId === 'dead' || statusId === 'defeated') {
      overlay = true;
    }

    super.toggleStatusEffect(statusId, { active, overlay });
  }
}
