import { systemID } from '../../constants.mjs';
import { HonorIntrigueProtectionRoll, HonorIntrigueRoll } from '../../rolls/_module.mjs';
import { determineManeuverOutcome } from '../../utils/rollUtils.mjs';
import HonorIntrigueSystemModel from '../system-model.mjs';

const fields = foundry.data.fields;
const { deepClone, getProperty, hasProperty, setProperty } = foundry.utils;

export default class BaseActorModel extends HonorIntrigueSystemModel {
  /** @inheritDoc **/
  static defineSchema() {
    const schema = {};

    const quality = { min: -1, max: 6, initial: 0, integer: true, nullable: false };
    schema.qualities = new fields.SchemaField(
      Object.fromEntries(
        Object.values(hi.CONFIG.qualities)
          .filter(({ types }) => {
            if (!types) return true;
            return types.some((t) => this.metadata.type === t);
          })
          .map(({ label, rollKey }) => [rollKey, new fields.NumberField({ ...quality, label })]),
      ),
    );

    const combatAbility = { min: -1, max: 5, initial: 0, integer: true, nullable: false };
    schema.combatAbilities = new fields.SchemaField(
      Object.fromEntries(
        Object.values(hi.CONFIG.combatAbilities).map(({ label, rollKey }) => [
          rollKey,
          new fields.NumberField({ ...combatAbility, label }),
        ]),
      ),
    );

    // For types that derive lifeblood.max from Might, the stored max is ignored and recomputed in prepareBaseData; the
    // field remains so effects targeting system.lifeblood.max are validated against it.
    schema.lifeblood = new fields.SchemaField({
      max: new fields.NumberField({ min: 1, initial: 1, integer: true, nullable: false }),
      min: new fields.NumberField({ initial: 0, integer: true, nullable: false }),
      value: new fields.NumberField({ min: -6, initial: 1, integer: true, nullable: false, required: true }),
    });

    schema.arcanePower = new fields.SchemaField({
      adjustment: new fields.NumberField({ initial: 0, integer: true }),
      value: new fields.NumberField({ min: 0, initial: 0, integer: true }),
    });
    schema.notes = new fields.HTMLField({ textSearch: true });

    schema.elementOverrides = new fields.TypedObjectField(new fields.TypedObjectField(new fields.StringField()), {
      required: false,
    });

    return schema;
  }

  /**
   * A reference to the actor's party, if it exists.
   * @type {PartyModel}
   */
  party;

  /**
   * Get the base value for computing lifeblood.
   */
  get baseLifeblood() {
    return 10;
  }

  /**
   * Flag that indicates if Might is added to this actor's damage rolls by default, driving the initial state of the
   * damage dialog's Might toggle.
   */
  get defaultMightDamage() {
    return true;
  }

  /** @inheritDoc */
  get derivedInputs() {
    const inputs = { 'system.arcanePower.max': ['system.arcanePower.adjustment'] };
    if (this.isLifebloodMightDerived) inputs['system.lifeblood.max'] = ['system.qualities.might'];
    return inputs;
  }

  /**
   * Flag that indicates if the actor has an arcane career, and with it Arcane Power.
   */
  get hasArcanePower() {
    return this.arcanePower.base !== undefined;
  }

  /**
   * Flag that indicates if the max value of lifeblood should be derived from Might.
   */
  get isLifebloodMightDerived() {
    return true;
  }

  /**
   * Flag that indicates if a chat message should be posted when Lifeblood changes.
   */
  get messageOnLifebloodChange() {
    return this.parent.inCombat;
  }

  /**
   * Clamp a resource value in an update to the max that results from the update, including effects.
   * @param {object} changes The candidate changes, modified in place.
   * @param {string} key The resource key.
   * @param {string[]} maxPaths Paths of the stored values the resource's max derives from.
   * @returns {number|undefined} The clamped value, or undefined if the update changes neither the value nor its max.
   */
  #clampResourceUpdate(changes, key, maxPaths) {
    const valuePath = `system.${key}.value`;
    // Sheets submit unchanged values too, so compare against the stored ones
    const changesMax = maxPaths.some(
      (path) => hasProperty(changes, path) && getProperty(changes, path) !== getProperty(this.parent._source, path),
    );
    if (!changesMax && !hasProperty(changes, valuePath)) return undefined;

    // Prepare the updated actor to clamp against the max that results from the update
    const { min = -Infinity, max } = changesMax
      ? this.parent.clone(deepClone(changes), { keepId: true }).system[key]
      : this[key];
    const current = this._source[key].value;
    const value = Math.clamp(getProperty(changes, valuePath) ?? current, min, max);
    if (value !== current || hasProperty(changes, valuePath)) setProperty(changes, valuePath, value);
    return value;
  }

  /** @inheritDoc */
  _onDelete(options, userId) {
    super._onDelete(options, userId);

    if (this.party) {
      if (game.user === this.party.parent.legalUpdater) {
        this.party.removeMembers(this.parent);
      }
    }
  }

  /** @inheritDoc */
  _onUpdate(changed, options, userId) {
    super._onUpdate(changed, options, userId);

    if (userId === game.user.id && hasProperty(changed, 'system.lifeblood.value')) {
      if (changed.system.lifeblood.value === this.lifeblood.min) {
        this.parent.toggleStatusEffect('dead', { active: true });
        this.parent.toggleStatusEffect('dying', { active: false });
      } else if (changed.system.lifeblood.value <= 0) {
        this.parent.toggleStatusEffect('dead', { active: false });
        this.parent.toggleStatusEffect('dying', { active: true });
      } else {
        this.parent.toggleStatusEffect('dead', { active: false });
        this.parent.toggleStatusEffect('dying', { active: false });
      }
    }

    this.party?.parent.sheet?.render();
  }

  /** @inheritDoc */
  async _preCreate(data, options, user) {
    const allowed = await super._preCreate(data, options, user);
    if (allowed === false) return false;

    const changes = { prototypeToken: { disposition: CONST.TOKEN_DISPOSITIONS.HOSTILE } };

    if (this.isLifebloodMightDerived && !hasProperty(data, 'system.lifeblood.value')) {
      changes.system = { lifeblood: { value: this.storedValue('system.lifeblood.max') } };
    }

    this.parent.updateSource(changes);
    return true;
  }

  /** @inheritDoc */
  async _preUpdate(changes, options, user) {
    const allowed = await super._preUpdate(changes, options, user);
    if (allowed === false) return false;

    const lifeblood = this.#clampResourceUpdate(changes, 'lifeblood', [
      'system.lifeblood.max',
      'system.qualities.might',
    ]);
    if (lifeblood !== undefined) {
      // Report the change from the displayed value, which effects may have lowered below the stored one
      const change = lifeblood - this.lifeblood.value;
      const diff = Math.abs(change);
      if (diff !== 0) {
        const tokens = this.parent.getActiveTokens();
        for (const token of tokens) {
          canvas.interface
            .createScrollingText(token.getCenterPoint(), change.signedString(), {
              fill: change > 0 ? 'green' : 'red',
            })
            .catch();
        }

        if (this.messageOnLifebloodChange) {
          let messageKey = '';

          if (change > 0) messageKey = 'HONOR_INTRIGUE.Chat.Result.LifebloodGain';
          else if (change < 0) messageKey = 'HONOR_INTRIGUE.Chat.Result.LifebloodLoss';

          await ChatMessage.create({
            content: game.i18n.format(messageKey, { amount: diff, name: this.parent.name }),
            speaker: ChatMessage.getSpeaker({ actor: this.parent }),
          });
        }
      }
    }

    if (hasProperty(changes, 'system.arcanePower.adjustment') && this.hasArcanePower) {
      changes.system.arcanePower.adjustment -= this.arcanePower.base;
    }
    this.#clampResourceUpdate(changes, 'arcanePower', ['system.arcanePower.adjustment']);

    return true;
  }

  /**
   * Apply an amount of damage to this actor, optionally rolling for protection first.
   */
  async applyDamage({ amount, withProtection }) {
    if (withProtection) {
      const result = await HonorIntrigueProtectionRoll.prompt({ actor: this.parent });
      if (!result) return; // prompt cancelled

      const { protectionItems, rollMode, rolls } = result;
      // v14 ChatMessage creation replaces the Roll instances in `rolls` with serialized JSON, so pull it out early
      const protection = rolls[0].total;
      const { id } = await ChatMessage.create(
        {
          flavor: game.i18n.localize('HONOR_INTRIGUE.Chat.Roll.Flavor.Protection'),
          rolls,
          sound: CONFIG.sounds.dice,
          speaker: ChatMessage.getSpeaker({ actor: this.parent }),
          system: {
            protectionItems,
            total: amount,
          },
          type: 'damageResult',
        },
        { rollMode },
      );

      if (game.dice3d?.waitFor3DAnimationByMessageID instanceof Function) {
        await game.dice3d.waitFor3DAnimationByMessageID(id);
      }

      amount = Math.max(1, amount - protection);
    }

    return this.parent.update({ 'system.lifeblood.value': this.lifeblood.value - amount });
  }

  /**
   * Adjust roll data for the actor subtype.
   * @param rollData
   */
  modifyRollData(rollData) {
    for (const [key, val] of Object.entries(this.qualities)) {
      rollData[hi.CONFIG.qualities[key].rollKey] = val;
    }

    for (const [key, val] of Object.entries(this.combatAbilities)) {
      rollData[hi.CONFIG.combatAbilities[key].rollKey] = val;
    }
  }

  /** @inheritDoc */
  prepareBaseData() {
    super.prepareBaseData();
    this.party ??= game.actors?.find((a) => a.type === 'party' && a.system.members.has(this.parent.uuid))?.system;
    // Derived maxima are computed from stored values here so initial phase effects apply to the whole value; effects on
    // the values they derive from are added in prepareDerivedData
    if (this.isLifebloodMightDerived) this.lifeblood.max = this.storedValue('system.lifeblood.max');

    const arcaneCareer = this.parent.itemTypes.career
      .filter((c) => c.system.isArcane)
      .sort((a, b) => a.system.rank - b.system.rank)
      .at(-1);
    if (arcaneCareer) {
      this.arcanePower.career = arcaneCareer.id;
      // Max Arcane Power before the stored adjustment, which the sheet edits as the max
      this.arcanePower.base = 10 + arcaneCareer.system.rank;
      this.arcanePower.max = this.storedValue('system.arcanePower.max');
    } else {
      this.arcanePower.max = 0;
    }
  }

  /** @inheritDoc */
  prepareData() {
    super.prepareData();
    this.party?.reset();
  }

  /** @inheritDoc */
  prepareDerivedData() {
    super.prepareDerivedData();

    const atALoss = this.parent.statuses.has('at-a-loss');
    if (atALoss) {
      this.combatAbilities.defense -= 2;
    }

    // Effects on the values the maxima derive from were applied after prepareBaseData computed them
    if (this.isLifebloodMightDerived) {
      this.lifeblood.max += this.qualities.might - this._source.qualities.might;
    }

    if (this.hasArcanePower) {
      this.arcanePower.max += (this.arcanePower.adjustment ?? 0) - (this._source.arcanePower.adjustment ?? 0);
    }
  }

  /**
   * Prompt the user to roll a characteristic.
   * @param characteristic
   * @param options
   * @returns {Promise<ChatMessage|undefined>}
   */
  async rollCharacteristic(characteristic, options = {}) {
    const data = this.parent.getRollData();
    const flavor = game.i18n.localize(foundry.utils.getProperty(hi.CONFIG, characteristic)?.label);
    const value = foundry.utils.getProperty(this, characteristic) ?? 0;

    options.system ??= {};
    options.system.quality = { key: foundry.utils.getProperty(hi.CONFIG, characteristic).rollKey, value };
    options.system.modifiers ??= {};
    options.type ??= 'quality';

    // TODO enrich header with:
    // speakerActor.img
    // user.name

    const result = await HonorIntrigueRoll.prompt({
      ...options,
      actor: this.parent,
      quality: value,
      characteristic,
      data,
      flavor,
      title: options.title ?? flavor,
    });

    if (!result) return;

    const { modifiers, rollMode, rolls } = result;

    if (modifiers.combatAbility && modifiers.combatAbility !== 'none') {
      options.system.modifiers.combatAbility = {
        key: hi.CONFIG.combatAbilities[modifiers.combatAbility].rollKey,
        value: this.parent.system.combatAbilities[modifiers.combatAbility],
      };
    }

    if (modifiers.career && modifiers.career !== 'none') {
      const career = await this.parent.getEmbeddedDocument('Item', modifiers.career);
      options.system.modifiers.career = {
        key: career.name,
        value: career.system.rank,
      };
    }

    options.system.modifiers.difficulty = modifiers.difficulty;
    options.system.modifiers.bonuses = modifiers.bonuses;
    options.system.modifiers.penalties = modifiers.penalties;
    options.system.modifiers.flatModifier = modifiers.flat;

    return ChatMessage.create(
      {
        flags: { core: { canPopout: true }, [systemID]: options.flags || {} },
        flavor: options.title ?? flavor,
        rolls,
        sound: CONFIG.sounds.dice,
        speaker: ChatMessage.getSpeaker({ actor: this.parent }),
        system: options.system,
        title: options.title ?? flavor,
        type: options.type,
      },
      { rollMode },
    );
  }

  /**
   * Roll a maneuver item.
   * @param {ManeuverModel} maneuver Reference to the maneuver data.
   * @param {Object} [options] Options passed to the roll interface.
   * @returns {Promise<ChatMessage|undefined>} The generated message, if the roll was completed.
   */
  async rollManeuver(maneuver, options = {}) {
    const { abilityCheck } = maneuver.system;
    options.modifiers ??= {};
    options.system ??= {};
    options.system.maneuver = maneuver.uuid;
    options.title ??= game.i18n.format('HONOR_INTRIGUE.Chat.Roll.Flavor.Maneuver', { maneuver: maneuver.name });
    options.type = 'maneuver';

    if (abilityCheck.combatAbility) options.modifiers.combatAbility = abilityCheck.combatAbility;
    if (abilityCheck.flatModifier) options.modifiers.flat = abilityCheck.flatModifier;

    if (maneuver.system.isMastered && /^bonus die/i.test(maneuver.system.mastery)) options.modifiers.bonuses = 1;

    const message = await this.rollCharacteristic(`qualities.${abilityCheck.quality}`, options);
    if (message && maneuver.system.requiresOpposedCheck) {
      await message.update({ 'system.outcome': determineManeuverOutcome(message.rolls[0]) });
    }

    return message;
  }

  /**
   * Performs updates or other tasks at the start of a combat involving this actor.
   * @param {Combatant} combatant
   */
  async startCombat(combatant) {}

  /** @inheritDoc */
  storedValue(path) {
    switch (path) {
      case 'system.arcanePower.max':
        if (this.hasArcanePower) return this.arcanePower.base + (this._source.arcanePower.adjustment ?? 0);
        break;
      case 'system.lifeblood.max':
        if (this.isLifebloodMightDerived) return this.baseLifeblood + this._source.qualities.might;
        break;
    }
    return super.storedValue(path);
  }
}
