import { systemPath } from '../../../constants.mjs';
import { DocumentSheetMixin } from '../../api/_module.mjs';

const { escapeHTML } = foundry.utils;

export default class HonorIntrigueItemSheet extends DocumentSheetMixin(foundry.applications.sheets.ItemSheetV2) {
  /** @inheritDoc */
  static DEFAULT_OPTIONS = {
    actions: {
      addChange: this.#onAddChange,
      createRule: this.#onCreateRule,
      cycleChangePhase: this.#onCycleChangePhase,
      deleteChange: this.#onDeleteChange,
      deleteRule: this.#onDeleteRule,
    },
    classes: ['item'],
    position: {
      height: 450,
      width: 900,
    },
  };

  /** @inheritDoc */
  static PARTS = {
    header: { template: systemPath('templates/sheets/item/base/header.hbs') },
    sidebar: { template: systemPath('templates/sheets/item/base/sidebar.hbs') },
    content: { template: 'templates/generic/tab-navigation.hbs' },
    description: { template: systemPath('templates/sheets/item/base/tabs/description.hbs') },
    rules: { template: systemPath('templates/sheets/item/shared/rules.hbs'), scrollable: ['.scrollable'] },
  };

  /** @inheritDoc */
  static TABS = {
    primary: {
      initial: 'description',
      labelPrefix: 'HONOR_INTRIGUE.Item.Sheet.Tabs',
      tabs: [{ id: 'description' }, { id: 'rules' }],
    },
  };

  /**
   * Add a new change to a rule.
   */
  static async #onAddChange(event, target) {
    await this.#updateChanges(target, (changes) => {
      changes.push({});
    });
  }

  /**
   * Handler for creating a new rule.
   */
  static async #onCreateRule() {
    const { id } = await ActiveEffect.implementation.create(
      { name: game.i18n.localize('HONOR_INTRIGUE.Item.Defaults.RuleName') },
      { parent: this.item },
    );
    await this.render({ parts: ['rules'] });

    const el = this.element.querySelector(`.effect-item[data-effect-id="${id}"]`);

    if (el) {
      el.scrollIntoView();
      el.querySelector('input[name="name"]')?.focus();
    }
  }

  /**
   * Cycle a rule change to the next application phase.
   */
  static async #onCycleChangePhase(event, target) {
    const phases = Object.keys(foundry.documents.ActiveEffect.CHANGE_PHASES);
    await this.#updateChange(target, (change) => {
      change.phase = phases[(phases.indexOf(change.phase) + 1) % phases.length];
    });
  }

  /**
   * Delete a change from a rule.
   */
  static async #onDeleteChange(event, target) {
    const index = Number(target.closest('li').dataset.index);
    await this.#updateChanges(target, (changes) => {
      changes.splice(index, 1);
    });
  }

  /**
   * Delete a rule.
   */
  static async #onDeleteRule(event, target) {
    const effect = this.#getEffect(target);
    if (!effect) return;

    await effect.delete();
    this.render({ parts: ['rules'] });
  }

  /**
   * Get the rule containing an element.
   * @param {HTMLElement} target Element within the rule.
   * @returns {ActiveEffect|undefined}
   */
  #getEffect(target) {
    return this.item.effects.get(target.closest('[data-effect-id]').dataset.effectId);
  }

  /**
   * Update the rule change containing an element.
   * @param {HTMLElement} target Element within the change.
   * @param {(change: object) => void} mutate Modifies the change in place.
   */
  async #updateChange(target, mutate) {
    const index = Number(target.closest('li').dataset.index);
    await this.#updateChanges(target, (changes) => {
      mutate(changes[index]);
    });
  }

  /**
   * Update the changes of the rule containing an element.
   * @param {HTMLElement} target Element within the rule.
   * @param {(changes: object[]) => void} mutate Modifies the changes in place.
   */
  async #updateChanges(target, mutate) {
    const effect = this.#getEffect(target);
    if (!effect) return;

    const { changes } = effect.system.toObject();
    mutate(changes);
    await effect.update({ 'system.changes': changes });
  }

  /** @inheritDoc */
  _configureRenderParts(options) {
    const parts = super._configureRenderParts(options);
    if (!this.document.isOwner) this._restrictLimited(parts);
    return parts;
  }

  /** @inheritDoc */
  async _onRender(context, options) {
    await super._onRender(context, options);

    const nameFields = this.element.querySelectorAll('.effect-item-name input[data-name="name"]');
    for (const field of nameFields) {
      field.addEventListener('change', this.onRuleNameChange.bind(this));
    }

    const changesFields = this.element.querySelectorAll('[data-changes] [data-name]');
    for (const field of changesFields) {
      field.addEventListener('change', this.onRuleChangesFieldChange.bind(this));
    }
  }

  /** @inheritDoc */
  async _prepareContext(options) {
    const context = await super._prepareContext(options);
    context.description = await hi.utils.enrichedFieldToContext(
      this.document,
      context.systemFields.description,
      this.document.system.description,
    );

    return context;
  }

  /** @inheritDoc */
  async _preparePartContext(partId, context, options) {
    context = await super._preparePartContext(partId, context, options);

    switch (partId) {
      case 'rules': {
        const changeTypes = Object.entries(foundry.documents.ActiveEffect.CHANGE_TYPES);
        context.changeTypes = Object.fromEntries(
          changeTypes.map(([type, cfg]) => [type, game.i18n.localize(cfg.label)]),
        );
        context.priorities = Object.fromEntries(changeTypes.map(([type, cfg]) => [type, cfg.defaultPriority]));
        const phaseIcons = { final: 'fa-hourglass-end', initial: 'fa-hourglass-start' };
        context.phases = Object.fromEntries(
          Object.entries(foundry.documents.ActiveEffect.CHANGE_PHASES).map(([phase, cfg]) => {
            const label = game.i18n.localize(cfg.label);
            const hint = game.i18n.localize(`HONOR_INTRIGUE.EFFECT.Phase.${phase}`);
            return [
              phase,
              {
                active: phase !== 'initial',
                icon: phaseIcons[phase],
                label,
                tooltip: `<strong>${escapeHTML(label)}</strong><br/>${escapeHTML(hint)}`,
              },
            ];
          }),
        );
        break;
      }
    }

    return context;
  }

  /** @inheritDoc */
  _prepareTabs(group) {
    const tabs = super._prepareTabs(group);
    if (!this.document.isOwner && group === 'primary') this._restrictLimited(tabs);
    return tabs;
  }

  /**
   * Removes tabs for viewers with limited permission.
   * @param {Record<string, any>} data The parts or tabs object to modify.
   */
  _restrictLimited(data) {
    for (const key in data) {
      if (!['header', 'sidebar', 'content', 'description'].includes(key)) delete data[key];
    }
  }

  /**
   * Handles the change of a field in the list of rule changes.
   */
  async onRuleChangesFieldChange(event) {
    const {
      dataset: { name },
      value,
    } = event.target;

    await this.#updateChange(event.target, (change) => {
      change[name] = value;
    });
    this.render({ parts: ['rules'] });
  }

  /**
   * Handles changing the name of an inline rule.
   */
  async onRuleNameChange(event) {
    await this.#getEffect(event.target)?.update({ name: event.target.value });
  }
}
