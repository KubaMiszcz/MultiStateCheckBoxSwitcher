import { PluginSettingTab, App, Setting } from "obsidian";
import MultiStateCheckBoxSwitcherPlugin from "./main";

export interface IStateItem {
    value: string;
    isEnabled: boolean;
}

export interface MultiStateCheckBoxSwitcherSettings {
    AdditionalStates: IStateItem[];
    ClickCycle: "native" | "additional" | "all";
}

export const DEFAULT_SETTINGS: MultiStateCheckBoxSwitcherSettings = {
    ClickCycle: "native",
    AdditionalStates: [
        { value: '!', isEnabled: true },
        { value: '?', isEnabled: true },
        { value: 'i', isEnabled: true },
        { value: '>', isEnabled: true },
        { value: '<', isEnabled: true },
        { value: 'f', isEnabled: true },
        { value: 'I', isEnabled: true },
        { value: 'k', isEnabled: true },
        { value: 'u', isEnabled: true },
        { value: 'q', isEnabled: true },
        { value: '', isEnabled: false },
        { value: '', isEnabled: false },
    ],
};

export class SettingTab extends PluginSettingTab {
    plugin: MultiStateCheckBoxSwitcherPlugin;

    constructor(app: App, plugin: MultiStateCheckBoxSwitcherPlugin) {
        super(app, plugin);
        this.plugin = plugin;
    }

    async addState(): Promise<void> {
        this.plugin.settings.AdditionalStates.push({ value: "", isEnabled: false });
        await this.plugin.saveSettings();
    }

    async removeState(index: number): Promise<void> {
        if (index < 0 || index >= this.plugin.settings.AdditionalStates.length) return;
        this.plugin.settings.AdditionalStates.splice(index, 1);
        await this.plugin.saveSettings();
    }

    display(): void {
        const { containerEl } = this;

        containerEl.empty();
        const fragment = document.createDocumentFragment();
		// containerEl.createEl('h1', { text: 'Multi State CheckBox Switcher' });

		const descriptionEl = containerEl.createEl('div');
        descriptionEl.createEl("p").append(
            "Switch between primary, additional, or all checkbox states. Custom icons are provided by compatible themes, e.g. ",
            fragment.createEl('a', {
				href: 'https://github.com/colineckert/obsidian-things',
				text: 'Things',
			}),
        );

        ///primaryStatesDescEl
        const primaryStatesDescEl = descriptionEl.createEl('div', {
			cls: 'pattern-defaults',
		});
		primaryStatesDescEl.createEl('h3', { text: `Primary states` });

        const descriptionStatesEl = primaryStatesDescEl.createEl('ul');
		descriptionStatesEl.createEl("li").append('empty: "- [ ] " ');
		descriptionStatesEl.createEl("li").append('partial: "- [/] " ');
		descriptionStatesEl.createEl("li").append('checked: "- [x] " ');

        ///additionalStatesDescEl
        const additionalStatesDescEl = descriptionEl.createEl('div', {
			cls: 'pattern-defaults',
		});
		additionalStatesDescEl.createEl('h3', { text: `Additional states` });
        additionalStatesDescEl.createEl("p").append(
            fragment.createEl('a', {
				href: 'https://github.com/colineckert/obsidian-things/blob/main/assets/checkbox-styles.png',
				text: 'Quick reference',
			}),
        );

        new Setting(containerEl)
            .setName("Checkbox click behavior")
            .setDesc("Cycle states when clicking checkboxes in the editor. Reading view retains native behavior.")
            .addDropdown(dropdown => dropdown
                .addOption("native", "Native toggle")
                .addOption("additional", "Cycle additional states")
                .addOption("all", "Cycle all states")
                .setValue(this.plugin.settings.ClickCycle)
                .onChange(async value => {
                    this.plugin.settings.ClickCycle = value === "additional" || value === "all" ? value : "native";
                    await this.plugin.saveSettings();
                }));
        ///additionalStatesSettings
        this.plugin.settings.AdditionalStates.forEach((state, idx) => {
            new Setting(containerEl)
                .setName("Additional state #" + (idx + 1))
                // .setDesc("value")
                .addText((text) =>
                    text
                        .setPlaceholder("Enter single character")
                        .setValue(state.value)
                        .onChange(async (value) => {
                            state.value = value;
                            await this.plugin.saveSettings();
                        })
                )
                .addToggle((toggle) =>
                    toggle.setValue(state.isEnabled).onChange(async (value) => {
                        state.isEnabled = value;
                        await this.plugin.saveSettings();
                    })
                )
                .addButton(button => button.setButtonText("Remove").onClick(async () => {
                    await this.removeState(idx);
                    this.display();
                }));
        });
        new Setting(containerEl)
            .setName("Add additional state")
            .addButton(button => button.setButtonText("Add state").onClick(async () => {
                await this.addState();
                this.display();
            }));
    }
}
