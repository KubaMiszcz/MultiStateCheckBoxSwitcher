import { PluginSettingTab, App, Setting } from "obsidian";
import MultiStateCheckBoxSwitcherPlugin from "./main";

export interface IStateItem {
    value: string;
    isEnabled: boolean;
    color?: string;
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

    async moveState(index: number, direction: -1 | 1): Promise<void> {
        const states = this.plugin.settings.AdditionalStates;
        const destination = index + direction;
        if (index < 0 || index >= states.length || destination < 0 || destination >= states.length) return;
        [states[index], states[destination]] = [states[destination], states[index]];
        await this.plugin.saveSettings();
    }

    display(): void {
        const { containerEl } = this;

        containerEl.empty();
        const description = containerEl.createDiv();
        description.createEl("p", {text: "Switch between primary, additional, or all checkbox states. Custom icons are provided by compatible themes."});
        description.createEl("a", {href: "https://github.com/colineckert/obsidian-things", text: "Things theme"});
        new Setting(containerEl).setName("Primary states").setHeading().setDesc("Unchecked [ ], partial [/], checked [x].");
        new Setting(containerEl).setName("Additional states").setHeading().setDesc("Use the arrows to change cycling order. Optional colors override the checkbox background in compatible themes.");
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
                .addColorPicker(picker => picker.setValue(state.color || "#808080").onChange(async value => {
                    state.color = value;
                    await this.plugin.saveSettings();
                    this.display();
                }))
                .addButton(button => button.setButtonText("Reset color").setDisabled(!state.color).onClick(async () => {
                    delete state.color;
                    await this.plugin.saveSettings();
                    this.display();
                }))
                .addButton(button => button.setButtonText("↑").setTooltip("Move up").setDisabled(idx === 0).onClick(async () => {
                    await this.moveState(idx, -1);
                    this.display();
                }))
                .addButton(button => button.setButtonText("↓").setTooltip("Move down").setDisabled(idx === this.plugin.settings.AdditionalStates.length - 1).onClick(async () => {
                    await this.moveState(idx, 1);
                    this.display();
                }))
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
